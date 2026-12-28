import 'dart:io';
import 'dart:ui' as ui;

import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:selfx_kiosk/src/catalog/kiosk_catalog_models.dart';
import 'package:selfx_kiosk/src/config/kiosk_runtime_configuration.dart';
import 'package:selfx_kiosk/src/config/kiosk_runtime_configuration_controller.dart';
import 'package:selfx_kiosk/src/device/kiosk_device_session_controller.dart';
import 'package:selfx_kiosk/src/theme/selfx_kiosk_theme.dart';
import 'package:selfx_kiosk/src/tryon/kiosk_garment_input.dart';
import 'package:selfx_kiosk/src/tryon/kiosk_try_on_session_controller.dart';
import 'package:selfx_kiosk/src/tryon/kiosk_try_on_models.dart';
import 'package:selfx_kiosk/src/ui/kiosk_home_screen.dart';
import 'package:selfx_kiosk/src/ui/try_on_generation_screen.dart';
import 'package:selfx_kiosk/src/ui/try_on_result_screen.dart';

import 'kiosk_camera_foundation_test.dart' as fixtures;

void main() {
  testWidgets(
    'Windows shows selected Live Try-On and asks for consent',
    (tester) async {
      tester.view.devicePixelRatio = 1;
      tester.view.physicalSize = const Size(630, 1365);
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);
      final capture = fixtures.testController();
      final tryOn = KioskTryOnSessionController(
        gateway: fixtures.FakeKioskTryOnGateway(),
      );
      final uploads = fixtures.testUploadController(capture.captureStore);
      final device = KioskDeviceSessionController(
        gateway: fixtures.FakeKioskDeviceGateway(),
        store: fixtures.InMemoryKioskDeviceCredentialStore(),
      );
      final config =
          KioskRuntimeConfigurationController(
              gateway: fixtures.FakeKioskDeviceGateway(),
              deviceController: device,
              cache: fixtures.InMemoryKioskRuntimeConfigurationCache(),
            )
            ..configuration = KioskRuntimeConfiguration.fromJson({
              'experience': {
                'selectedModules': ['LIVE_TRY_ON'],
              },
            });
      addTearDown(() {
        uploads.dispose();
        tryOn.dispose();
        capture.dispose();
        config.dispose();
        device.dispose();
      });
      await tester.pumpWidget(
        MaterialApp(
          theme: buildSelfxKioskTheme(),
          home: KioskHomeScreen(
            controller: capture,
            tryOnController: tryOn,
            uploadController: uploads,
            operatorAccessController: fixtures.testOperatorAccessController(),
            configurationController: config,
          ),
        ),
      );
      expect(
        find.byKey(const Key('home-live-try-on-category')),
        findsOneWidget,
      );
      await tester.tap(find.byKey(const Key('home-live-try-on-category')));
      await fixtures.pumpKioskUi(tester);
      expect(
        find.text('Allow live camera processing for your try-on?'),
        findsOneWidget,
      );
      await tester.tap(find.text('Cancel'));
      await fixtures.pumpKioskUi(tester);
      expect(
        find.text('Allow live camera processing for your try-on?'),
        findsNothing,
      );
    },
    skip: !Platform.isWindows,
  );

  for (final replaceRoute in [false, true]) {
    testWidgets(
      'returning home clears picks ${replaceRoute ? 'after a screen replacement' : 'from the catalog'}',
      (tester) async {
        tester.view.devicePixelRatio = 1;
        tester.view.physicalSize = const Size(630, 1365);
        addTearDown(tester.view.resetPhysicalSize);
        addTearDown(tester.view.resetDevicePixelRatio);
        final capture = fixtures.testController();
        final gateway = fixtures.FakeKioskTryOnGateway();
        final tryOn = KioskTryOnSessionController(gateway: gateway);
        final uploads = fixtures.testUploadController(capture.captureStore);
        final navigator = GlobalKey<NavigatorState>();
        final product = fixtures.testCatalogProduct(
          id: 'pick-1',
          name: 'Blue top',
        );
        addTearDown(() {
          uploads.dispose();
          tryOn.dispose();
          capture.dispose();
        });
        await tester.pumpWidget(
          MaterialApp(
            navigatorKey: navigator,
            theme: buildSelfxKioskTheme(),
            home: KioskHomeScreen(
              controller: capture,
              tryOnController: tryOn,
              uploadController: uploads,
              presentation: fixtures.testIdlePresentation,
              operatorAccessController: fixtures.testOperatorAccessController(),
              catalogGateway: fixtures.FakeKioskCatalogGateway(
                products: [product],
              ),
            ),
          ),
        );
        await tester.tap(find.byKey(const Key('home-garments-category')));
        await fixtures.pumpKioskUi(tester);
        await tester.tap(find.byKey(const Key('garment-catalog-start')));
        await fixtures.pumpKioskUi(tester);
        await tester.tap(find.byKey(const Key('customer-consent-ok')));
        await fixtures.pumpKioskUi(tester);
        await tester.tap(find.byKey(const Key('catalog-product-pick-1')));
        await fixtures.pumpKioskUi(tester);
        expect(tryOn.garmentPicks, hasLength(1));
        final sessionId = tryOn.activeSessionId;

        // An in-session screen must preserve picks. Replacing the original
        // route also exercises the case where its push future completes early.
        final next = MaterialPageRoute<void>(
          builder: (_) => const Scaffold(body: Text('Next step')),
        );
        if (replaceRoute) {
          navigator.currentState!.pushReplacement(next);
        } else {
          navigator.currentState!.push(next);
        }
        await fixtures.pumpKioskUi(tester);
        expect(tryOn.garmentPicks, hasLength(1));
        navigator.currentState!.pop();
        await fixtures.pumpKioskUi(tester);
        if (!replaceRoute) {
          expect(tryOn.garmentPicks, hasLength(1));
          await tester.tap(find.byKey(const Key('catalog-back')));
          await fixtures.pumpKioskUi(tester);
        }
        expect(tryOn.garmentPicks, isEmpty);
        expect(tryOn.activeGarmentPickId, isNull);
        expect(tryOn.customerSessionActive, isFalse);
        expect(gateway.completedSessionIds, contains(sessionId));
        expect(find.byKey(const Key('home-garments-category')), findsOneWidget);
        await tester.pumpWidget(const SizedBox.shrink());
      },
    );
  }

  for (final (resultScreen, phoneSource) in [
    (false, false),
    (true, false),
    (false, true),
    (true, true),
  ]) {
    testWidgets(
      'jewellery photo replacement from ${resultScreen ? 'result' : 'generation error'} keeps the item and opens ${phoneSource ? 'phone upload' : 'live capture'}',
      (tester) async {
        tester.view.devicePixelRatio = 1;
        tester.view.physicalSize = const Size(630, 1365);
        addTearDown(tester.view.resetPhysicalSize);
        addTearDown(tester.view.resetDevicePixelRatio);
        final capture = fixtures.testController();
        final uploads = fixtures.testUploadController(capture.captureStore);
        final tryOn = KioskTryOnSessionController(
          gateway: fixtures.FakeKioskTryOnGateway(),
        );
        final product = fixtures.testCatalogProduct(
          id: 'ring-1',
          name: 'Golden ring',
          productVertical: KioskProductVertical.jewellery,
          jewelleryType: KioskJewelleryType.ring,
        );
        final catalog = fixtures.FakeKioskCatalogGateway(products: [product]);
        tryOn.selectJewelleryProduct(
          product.toGarmentInput(),
          await catalog.getJewelleryCaptureRequirements(product.id),
        );
        if (resultScreen) {
          tryOn.result = KioskTryOnResult(
            run: const KioskTryOnRun(
              id: 'run-1',
              status: KioskTryOnStatus.succeeded,
            ),
            generatedImage:
                'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/p9sAAAAASUVORK5CYII=',
          );
        }
        addTearDown(() {
          uploads.dispose();
          tryOn.dispose();
          capture.dispose();
        });
        await tester.pumpWidget(
          MaterialApp(
            theme: buildSelfxKioskTheme(),
            home: resultScreen
                ? TryOnResultScreen(
                    captureController: capture,
                    tryOnController: tryOn,
                    uploadController: uploads,
                    catalogGateway: catalog,
                  )
                : TryOnGenerationScreen(
                    captureController: capture,
                    tryOnController: tryOn,
                    uploadController: uploads,
                    catalogGateway: catalog,
                  ),
          ),
        );
        await tester.pump();
        await tester.pump(const Duration(milliseconds: 400));
        if (phoneSource) {
          await capture.acceptMobileUpload(
            originalPath: 'uploaded-person.jpg',
            width: 1024,
            height: 1536,
          );
        }
        final replacement = find.byKey(
          Key(resultScreen ? 'result-retake-photo' : 'try-on-retake-photo'),
        );
        await tester.ensureVisible(replacement);
        await tester.tap(replacement);
        await tester.pump();
        await tester.pump(const Duration(milliseconds: 400));
        expect(
          find.byKey(const Key('mobile-upload-qr')),
          phoneSource ? findsOneWidget : findsNothing,
        );
        expect(
          find.byKey(const Key('capture-photo')),
          phoneSource ? findsNothing : findsOneWidget,
        );
        expect(tryOn.garmentInput?.productId, 'ring-1');
        expect(tryOn.jewelleryCaptureRequirements?.productId, 'ring-1');
        await tester.pumpWidget(const SizedBox.shrink());
        await uploads.cancel();
      },
    );
  }
  for (final entry in [
    'start-jewellery-try-on',
    'upload-jewellery-from-mobile-start',
  ]) {
    testWidgets('$entry follows its distinct jewellery acquisition route', (
      tester,
    ) async {
      tester.view.devicePixelRatio = 1;
      tester.view.physicalSize = const Size(630, 1365);
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);
      final capture = fixtures.testController();
      final tryOn = KioskTryOnSessionController(
        gateway: fixtures.FakeKioskTryOnGateway(),
      );
      final uploads = fixtures.testUploadController(capture.captureStore);
      final device = KioskDeviceSessionController(
        gateway: fixtures.FakeKioskDeviceGateway(),
        store: fixtures.InMemoryKioskDeviceCredentialStore(),
      );
      final config = KioskRuntimeConfigurationController(
        gateway: fixtures.FakeKioskDeviceGateway(),
        deviceController: device,
        cache: fixtures.InMemoryKioskRuntimeConfigurationCache(),
      );
      addTearDown(() {
        uploads.dispose();
        tryOn.dispose();
        capture.dispose();
        config.dispose();
        device.dispose();
      });
      await tester.pumpWidget(
        MaterialApp(
          theme: buildSelfxKioskTheme(),
          home: KioskHomeScreen(
            controller: capture,
            tryOnController: tryOn,
            uploadController: uploads,
            operatorAccessController: fixtures.testOperatorAccessController(),
            configurationController: config,
            catalogGateway: fixtures.FakeKioskCatalogGateway(
              products: [
                fixtures.testCatalogProduct(
                  id: 'ring-1',
                  name: 'Golden ring',
                  productVertical: KioskProductVertical.jewellery,
                  jewelleryType: KioskJewelleryType.ring,
                ),
              ],
            ),
          ),
        ),
      );
      await tester.tap(find.byKey(const Key('home-jewellery-category')));
      await fixtures.pumpKioskUi(tester);
      expect(tryOn.customerSessionActive, isFalse);
      await tester.tap(find.byKey(Key(entry)));
      await fixtures.pumpKioskUi(tester);
      expect(find.byKey(const Key('mobile-upload-qr')), findsNothing);
      await tester.tap(find.byKey(const Key('customer-consent-ok')));
      await fixtures.pumpKioskUi(tester);
      if (entry == 'upload-jewellery-from-mobile-start') {
        expect(find.byKey(const Key('mobile-upload-qr')), findsOneWidget);
        expect(find.text('Choose Jewellery'), findsNothing);
        expect(tryOn.garmentInput, isNull);
        await tester.tap(find.byKey(const Key('cancel-mobile-upload')));
        await fixtures.pumpKioskUi(tester);
        expect(
          find.byKey(const Key('home-jewellery-category')),
          findsOneWidget,
        );
        expect(uploads.hasActivePoller, isFalse);
        await tester.pumpWidget(const SizedBox.shrink());
        return;
      }
      expect(find.text('Choose Jewellery'), findsOneWidget);
      expect(uploads.session, isNull);
      await tester.tap(find.text('Golden ring'));
      await tester.pump();
      await tester.tap(find.byKey(const Key('continue-selected-product')));
      await fixtures.pumpKioskUi(tester);
      expect(find.byKey(const Key('mobile-upload-qr')), findsNothing);
      expect(find.byKey(const Key('capture-photo')), findsOneWidget);
      expect(tryOn.garmentInput?.productId, 'ring-1');
      expect(
        tryOn.jewelleryCaptureRequirements?.jewelleryType,
        KioskJewelleryType.ring,
      );
      expect(
        find.text('Keep your hand open and visible inside the guide.'),
        findsOneWidget,
      );
      await tester.tap(find.byKey(const Key('camera-back')));
      await fixtures.pumpKioskUi(tester);
      expect(find.text('Choose Jewellery'), findsOneWidget);
      expect(uploads.hasActivePoller, isFalse);
      expect(find.byKey(const Key('capture-photo')), findsNothing);
      await tester.pumpWidget(const SizedBox.shrink());
    });
  }

  for (final size in [
    const Size(320, 568),
    const Size(390, 844),
    const Size(900, 1600),
    const Size(1080, 1920),
    const Size(1280, 720),
    const Size(800, 480),
  ]) {
    testWidgets('home and both menus fit $size', (tester) async {
      tester.view.devicePixelRatio = 1;
      tester.view.physicalSize = size;
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);
      final capture = fixtures.testController();
      final tryOn = KioskTryOnSessionController(
        gateway: fixtures.FakeKioskTryOnGateway(),
      );
      final uploads = fixtures.testUploadController(capture.captureStore);
      final device = KioskDeviceSessionController(
        gateway: fixtures.FakeKioskDeviceGateway(),
        store: fixtures.InMemoryKioskDeviceCredentialStore(),
      );
      final config = KioskRuntimeConfigurationController(
        gateway: fixtures.FakeKioskDeviceGateway(),
        deviceController: device,
        cache: fixtures.InMemoryKioskRuntimeConfigurationCache(),
      );
      addTearDown(() {
        uploads.dispose();
        tryOn.dispose();
        capture.dispose();
        config.dispose();
        device.dispose();
      });
      await tester.pumpWidget(
        MaterialApp(
          theme: buildSelfxKioskTheme(),
          home: KioskHomeScreen(
            controller: capture,
            tryOnController: tryOn,
            uploadController: uploads,
            operatorAccessController: fixtures.testOperatorAccessController(),
            configurationController: config,
          ),
        ),
      );
      await fixtures.pumpKioskUi(tester);
      expect(tester.takeException(), isNull);
      for (final key in ['home-garments-category', 'home-jewellery-category']) {
        final card = find.byKey(Key(key));
        final jewellery = key == 'home-jewellery-category';
        final rect = tester.getRect(card);
        final compact = rect.width < 440 || size.height < 720;
        expect(rect.height, closeTo(compact ? 80 : 100, 0.01));
        final ink = tester.widget<Ink>(
          find.descendant(of: card, matching: find.byType(Ink)),
        );
        final decoration = ink.decoration as BoxDecoration;
        expect(
          (decoration.gradient as LinearGradient).colors,
          jewellery
              ? [const Color(0xFFFFFCF8), const Color(0xFFFFF0DF)]
              : [
                  SelfxKioskTokens.homeOrangeStart,
                  SelfxKioskTokens.homeOrangeEnd,
                ],
        );
        for (final text in tester.widgetList<Text>(
          find.descendant(of: card, matching: find.byType(Text)),
        )) {
          expect(
            text.style!.color,
            jewellery
                ? text.data == 'Try On Jewellery'
                      ? SelfxKioskTokens.homeNavy
                      : SelfxKioskTokens.textSecondary
                : Colors.white,
          );
        }
        for (final circleKey in [
          'home-category-icon-circle',
          'home-category-arrow-circle',
        ]) {
          final circle = find.descendant(
            of: card,
            matching: find.byKey(Key(circleKey)),
          );
          final surface =
              tester.widget<DecoratedBox>(circle).decoration as BoxDecoration;
          expect(
            surface.color,
            jewellery
                ? circleKey == 'home-category-icon-circle'
                      ? const Color(0xFFFBE8D2)
                      : SelfxKioskTokens.homeOrange
                : Colors.white,
          );
          expect(surface.shape, BoxShape.circle);
          final circleRect = tester.getRect(circle);
          expect(circleRect.top, greaterThanOrEqualTo(rect.top));
          expect(circleRect.bottom, lessThanOrEqualTo(rect.bottom));
        }
        final arrow = find.descendant(
          of: find.descendant(
            of: card,
            matching: find.byKey(const Key('home-category-arrow-circle')),
          ),
          matching: find.byType(Icon),
        );
        expect(
          tester.widget<Icon>(arrow).color,
          jewellery ? Colors.white : SelfxKioskTokens.homeOrange,
        );
      }
      for (final key in ['home-garments-category', 'home-jewellery-category']) {
        await tester.ensureVisible(find.byKey(Key(key)));
        await tester.tap(find.byKey(Key(key)));
        await fixtures.pumpKioskUi(tester);
        expect(tester.takeException(), isNull);
        await tester.ensureVisible(find.byKey(const Key('home-menu-back')));
        await tester.tap(find.byKey(const Key('home-menu-back')));
        await fixtures.pumpKioskUi(tester);
        expect(tester.takeException(), isNull);
      }
      await tester.pumpWidget(const SizedBox.shrink());
    });
  }

  testWidgets('a jewellery-only Store exposes no garment category', (
    tester,
  ) async {
    final capture = fixtures.testController();
    final tryOn = KioskTryOnSessionController(
      gateway: fixtures.FakeKioskTryOnGateway(),
    );
    final uploads = fixtures.testUploadController(capture.captureStore);
    final device = KioskDeviceSessionController(
      gateway: fixtures.FakeKioskDeviceGateway(),
      store: fixtures.InMemoryKioskDeviceCredentialStore(),
    );
    final config =
        KioskRuntimeConfigurationController(
            gateway: fixtures.FakeKioskDeviceGateway(),
            deviceController: device,
            cache: fixtures.InMemoryKioskRuntimeConfigurationCache(),
          )
          ..configuration = KioskRuntimeConfiguration.fromJson({
            'experience': {
              'enabledTryOnCapabilities': ['JEWELLERY_TRY_ON'],
            },
          });
    addTearDown(() {
      uploads.dispose();
      tryOn.dispose();
      capture.dispose();
      config.dispose();
      device.dispose();
    });
    await tester.pumpWidget(
      MaterialApp(
        home: KioskHomeScreen(
          controller: capture,
          tryOnController: tryOn,
          uploadController: uploads,
          operatorAccessController: fixtures.testOperatorAccessController(),
          configurationController: config,
        ),
      ),
    );
    expect(find.byKey(const Key('home-garments-category')), findsNothing);
    expect(find.byKey(const Key('home-jewellery-category')), findsOneWidget);
    await tester.tap(find.byKey(const Key('home-jewellery-category')));
    await fixtures.pumpKioskUi(tester);
    expect(find.text('Virtual Try-On'), findsNothing);
    await tester.pumpWidget(const SizedBox.shrink());
  });

  if (const bool.fromEnvironment('SELFX_CAPTURE_HOME_PREVIEWS')) {
    testWidgets('render customer home previews', (tester) async {
      await tester.runAsync(() async {
        final file = File(
          '${Platform.environment['FLUTTER_ROOT']}/bin/cache/artifacts/material_fonts/MaterialIcons-Regular.otf',
        );
        final loader = FontLoader('MaterialIcons')
          ..addFont(
            file.readAsBytes().then((bytes) => ByteData.sublistView(bytes)),
          );
        await loader.load();
      });
      for (final font in {
        'Manrope': 'assets/fonts/Manrope[wght].ttf',
        'Inter': 'assets/fonts/InterVariable.ttf',
      }.entries) {
        await tester.runAsync(() async {
          final loader = FontLoader(font.key)
            ..addFont(rootBundle.load(font.value));
          await loader.load();
        });
      }
      tester.view.devicePixelRatio = 1;
      tester.view.physicalSize = const Size(900, 1600);
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);
      final capture = fixtures.testController();
      final tryOn = KioskTryOnSessionController(
        gateway: fixtures.FakeKioskTryOnGateway(),
      );
      final uploads = fixtures.testUploadController(capture.captureStore);
      final device = KioskDeviceSessionController(
        gateway: fixtures.FakeKioskDeviceGateway(),
        store: fixtures.InMemoryKioskDeviceCredentialStore(),
      );
      final config = KioskRuntimeConfigurationController(
        gateway: fixtures.FakeKioskDeviceGateway(),
        deviceController: device,
        cache: fixtures.InMemoryKioskRuntimeConfigurationCache(),
      );
      addTearDown(() {
        uploads.dispose();
        tryOn.dispose();
        capture.dispose();
        config.dispose();
        device.dispose();
      });
      final boundaryKey = GlobalKey();
      await tester.pumpWidget(
        MaterialApp(
          theme: buildSelfxKioskTheme(),
          home: RepaintBoundary(
            key: boundaryKey,
            child: KioskHomeScreen(
              controller: capture,
              tryOnController: tryOn,
              uploadController: uploads,
              operatorAccessController: fixtures.testOperatorAccessController(),
              configurationController: config,
            ),
          ),
        ),
      );
      await tester.runAsync(() async {
        await precacheImage(
          const AssetImage(
            'assets/wallpapers/selfx-default-kiosk-wallpaper.png',
          ),
          boundaryKey.currentContext!,
        );
      });
      await fixtures.pumpKioskUi(tester);
      Future<void> save(String name) async {
        final boundary =
            boundaryKey.currentContext!.findRenderObject()!
                as RenderRepaintBoundary;
        await tester.runAsync(() async {
          final image = await boundary.toImage();
          final bytes = await image.toByteData(format: ui.ImageByteFormat.png);
          final dir = Directory('output/kiosk-preview')
            ..createSync(recursive: true);
          await File(
            '${dir.path}/$name.png',
          ).writeAsBytes(bytes!.buffer.asUint8List());
          image.dispose();
        });
      }

      tester.view.physicalSize = const Size(1280, 720);
      await fixtures.pumpKioskUi(tester);
      expect(
        tester.getTopLeft(find.byKey(const Key('home-brand-logo'))).dx,
        lessThan(100),
      );
      await save('landing-landscape');
      tester.view.physicalSize = const Size(900, 1600);
      await fixtures.pumpKioskUi(tester);
      await save('landing');
      await tester.tap(find.byKey(const Key('home-garments-category')));
      await fixtures.pumpKioskUi(tester);
      await save('garments-menu');
      await tester.tap(find.byKey(const Key('home-menu-back')));
      await fixtures.pumpKioskUi(tester);
      await tester.tap(find.byKey(const Key('home-jewellery-category')));
      await fixtures.pumpKioskUi(tester);
      await save('jewellery-menu');
      await tester.pumpWidget(const SizedBox.shrink());
    });
  }
}
