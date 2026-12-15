import 'package:selfx_customer/src/services/customer_store_links.dart';
import 'package:selfx_customer/src/ui/customer_discovery_catalog.dart';
import 'dart:io';
import 'dart:async';
import 'dart:ui' as ui;
import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:package_info_plus/package_info_plus.dart';
import 'package:selfx_customer/src/auth/customer_api.dart';
import 'package:selfx_customer/src/auth/customer_controller.dart';
import 'package:selfx_customer/src/customer_app.dart';
import 'package:selfx_customer/src/ui/customer_skeleton.dart';
import 'package:selfx_customer/src/ui/customer_theme.dart';
import 'package:selfx_customer/src/ui/customer_experience_screens.dart';
import 'fakes.dart';

void main() {
  setUpAll(() async {
    if (!const bool.fromEnvironment('CUSTOMER_REVIEW')) {
      return;
    }
    final sdk = Platform.environment['FLUTTER_ROOT'];
    if (sdk == null) {
      throw StateError('FLUTTER_ROOT is required for rendered reviews');
    }
    Future<void> font(String family, List<String> files) async {
      final loader = FontLoader(family);
      for (final file in files) {
        loader.addFont(
          File(file).readAsBytes().then((bytes) => ByteData.sublistView(bytes)),
        );
      }
      await loader.load();
    }

    final fonts = '$sdk/bin/cache/artifacts/material_fonts';
    await font('Roboto', [
      '$fonts/roboto-regular.ttf',
      '$fonts/roboto-bold.ttf',
    ]);
    await font('MaterialIcons', ['$fonts/materialicons-regular.otf']);
    if (Platform.isWindows) {
      await font('serif', [
        '${Platform.environment['WINDIR']}/Fonts/georgia.ttf',
      ]);
    }
  });
  late FakeCustomerApi api;
  late MemorySessionStore store;
  late CustomerController controller;
  setUp(() {
    api = FakeCustomerApi();
    store = MemorySessionStore();
    controller = CustomerController(
      api: api,
      store: store,
      identity: FakeIdentity(),
    );
  });
  tearDown(() => controller.dispose());
  Future<void> mount(
    WidgetTester tester, {
    Size size = const Size(390, 844),
  }) async {
    tester.view.physicalSize = size;
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
    await tester.pumpWidget(CustomerApp(controller: controller));
    await controller.initialize();
    await tester.pumpAndSettle();
  }

  Future<void> tap(WidgetTester tester, Finder finder) async {
    if (finder.evaluate().isEmpty) {
      await tester.scrollUntilVisible(
        finder,
        220,
        scrollable: find.byType(Scrollable).last,
      );
    }
    await Scrollable.ensureVisible(tester.element(finder), alignment: .3);
    await tester.pumpAndSettle();
    await tester.tap(finder);
    await tester.pumpAndSettle();
  }

  Future<void> login(WidgetTester tester) async {
    await tester.enterText(
      find.byType(TextFormField).at(0),
      'customer@example.test',
    );
    await tester.enterText(
      find.byType(TextFormField).at(1),
      'a-secure-password',
    );
    await tap(tester, find.widgetWithText(FilledButton, 'Sign in'));
  }

  testWidgets('uses the official packaged logo and accessible brand label', (
    tester,
  ) async {
    await mount(tester);
    final image = tester.widget<Image>(
      find.descendant(
        of: find.byType(CustomerBrand),
        matching: find.byType(Image),
      ),
    );
    expect(
      image.image,
      isA<AssetImage>().having(
        (value) => value.assetName,
        'asset name',
        CustomerBrand.asset,
      ),
    );
    expect(find.bySemanticsLabel('SelfX'), findsOneWidget);
    expect(find.text('selfx'), findsNothing);
    expect(tester.takeException(), isNull);
  });

  testWidgets(
    'shows sign-in skeleton only while capabilities are pending and removes it on failure',
    (tester) async {
      final response = Completer<Map<String, dynamic>>();
      api.handler = (path, method, body) => response.future;
      await tester.pumpWidget(CustomerApp(controller: controller));
      final initialization = controller.initialize();
      await tester.pump();
      expect(find.byType(CustomerContentSkeleton), findsOneWidget);
      expect(find.bySemanticsLabel('Loading sign-in'), findsOneWidget);
      expect(find.byType(TextFormField), findsNothing);
      response.completeError(
        const CustomerApiException(
          'CONNECTION_UNAVAILABLE',
          'Check your connection.',
        ),
      );
      await initialization;
      await tester.pumpAndSettle();
      expect(find.byType(CustomerSkeleton), findsNothing);
      expect(find.text('Check your connection.'), findsOneWidget);
      expect(find.text('Try again'), findsOneWidget);
    },
  );

  testWidgets(
    'shows Home skeleton during secure session restoration then genuine content',
    (tester) async {
      store.token = 'restoring-refresh';
      final response = Completer<Map<String, dynamic>>();
      api.handler = (path, method, body) async {
        if (path == '/auth/capabilities') {
          return {
            'enabled': true,
            'providers': {},
            'termsVersion': '2026-10-25',
          };
        }
        if (path == '/auth/refresh') return response.future;
        return api.profile;
      };
      await tester.pumpWidget(CustomerApp(controller: controller));
      final initialization = controller.initialize();
      await tester.pump();
      expect(find.bySemanticsLabel('Restoring your account'), findsOneWidget);
      expect(find.text('Ava Morgan'), findsNothing);
      response.complete(api.bundle());
      await initialization;
      await tester.pumpAndSettle();
      expect(find.byType(CustomerSkeleton), findsNothing);
      expect(find.text('Explore outfits'), findsOneWidget);
    },
  );

  testWidgets(
    'replaces profile details with skeleton during fetch and clears it after an error',
    (tester) async {
      await mount(tester);
      await login(tester);
      await tap(tester, find.text('Me'));
      final response = Completer<Map<String, dynamic>>();
      api.handler = (path, method, body) => response.future;
      final loading = controller.loadProfile();
      final result = expectLater(loading, throwsA(isA<CustomerApiException>()));
      await tester.pump();
      expect(find.bySemanticsLabel('Loading your account'), findsOneWidget);
      expect(find.text('Ava Morgan'), findsNothing);
      response.completeError(
        const CustomerApiException(
          'CONNECTION_UNAVAILABLE',
          'Check your connection.',
        ),
      );
      await result;
      await tester.pumpAndSettle();
      expect(controller.profileLoading, isFalse);
      expect(find.byType(CustomerSkeleton), findsNothing);
      expect(find.text('Ava Morgan'), findsOneWidget);
    },
  );

  testWidgets(
    'keeps skeletons still for reduced motion and fits narrow screens',
    (tester) async {
      tester.view.physicalSize = const Size(320, 700);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);
      await tester.pumpWidget(
        MaterialApp(
          theme: customerTheme(),
          home: const MediaQuery(
            data: MediaQueryData(
              disableAnimations: true,
              textScaler: TextScaler.linear(1.5),
            ),
            child: CustomerLoadingScreen(restoringSession: true),
          ),
        ),
      );
      await tester.pumpAndSettle();
      final transition = tester.widget<FadeTransition>(
        find.descendant(
          of: find.byType(CustomerSkeleton),
          matching: find.byType(FadeTransition),
        ),
      );
      expect(transition.opacity.value, 1);
      expect(tester.binding.hasScheduledFrame, isFalse);
      expect(tester.takeException(), isNull);
    },
  );

  testWidgets(
    'shows welcome then three information screens and persists Skip',
    (tester) async {
      store.complete = false;
      await mount(tester);
      expect(find.text('See yourself\nin something new.'), findsOneWidget);
      expect(find.byType(TextFormField), findsNothing);
      expect(store.complete, isFalse);
      await tap(tester, find.byKey(const ValueKey('welcome-start')));
      expect(find.text('From a photo\nto your next look.'), findsOneWidget);
      await tap(tester, find.widgetWithText(FilledButton, 'Continue'));
      expect(find.text('Scan. Discover.\nMake it yours.'), findsOneWidget);
      await tap(tester, find.widgetWithText(FilledButton, 'Continue'));
      expect(find.text('Keep the looks\nyou love.'), findsOneWidget);
      await tap(tester, find.text('Skip'));
      expect(store.complete, isTrue);
      expect(find.text('Welcome back'), findsOneWidget);
    },
  );
  testWidgets(
    'keeps sign-in and signup separate with validation and password visibility',
    (tester) async {
      await mount(tester);
      expect(find.text('Continue with Google'), findsOneWidget);
      await tap(tester, find.widgetWithText(FilledButton, 'Sign in'));
      expect(find.text('Enter a valid email address.'), findsOneWidget);
      expect(api.calls.where((call) => call.path == '/auth/login'), isEmpty);
      await tap(
        tester,
        find.text('Show password').evaluate().isEmpty
            ? find.byTooltip('Show password')
            : find.text('Show password'),
      );
      expect(find.byTooltip('Hide password'), findsOneWidget);
      await tap(tester, find.text('Create an account'));
      expect(find.text('Your name'), findsOneWidget);
      await tester.enterText(find.byType(TextFormField).at(0), 'Ava');
      await tester.enterText(
        find.byType(TextFormField).at(1),
        'customer@example.test',
      );
      await tester.enterText(
        find.byType(TextFormField).at(2),
        'a-secure-password',
      );
      await tap(tester, find.widgetWithText(FilledButton, 'Create account'));
      expect(find.byType(CheckboxListTile), findsNothing);
      expect(
        api.calls
            .singleWhere((call) => call.path == '/auth/signup')
            .body?['acceptTerms'],
        isTrue,
      );
    },
  );
  testWidgets(
    'requires eight characters for signup, verifies its bound code and returns to sign in',
    (tester) async {
      await mount(tester);
      await tap(tester, find.text('Create an account'));
      await tester.enterText(find.byType(TextFormField).at(0), 'Ava');
      await tester.enterText(
        find.byType(TextFormField).at(1),
        'customer@example.test',
      );
      await tester.enterText(find.byType(TextFormField).at(2), 'Abcd123');
      await tap(tester, find.widgetWithText(FilledButton, 'Create account'));
      expect(find.text('Use at least 8 characters.'), findsOneWidget);
      expect(api.calls.where((call) => call.path == '/auth/signup'), isEmpty);
      await tester.enterText(find.byType(TextFormField).at(2), 'Abcd1234');
      await tap(tester, find.widgetWithText(FilledButton, 'Create account'));
      expect(
        api.calls
            .firstWhere((call) => call.path == '/auth/signup')
            .body?['password'],
        'Abcd1234',
      );
      expect(find.text('Check your inbox.'), findsOneWidget);
      await tester.enterText(find.byType(TextFormField).at(1), '123456');
      await tap(tester, find.widgetWithText(FilledButton, 'Verify email'));
      expect(
        api.calls
            .firstWhere((call) => call.path == '/auth/verify-email')
            .body?['signupProof'],
        'a' * 43,
      );
      expect(find.text('Email verified. You can now sign in.'), findsOneWidget);
      expect(store.saved, isEmpty);
    },
  );
  testWidgets(
    'existing signup offers sign in and password recovery without opening verification',
    (tester) async {
      await mount(tester, size: const Size(320, 700));
      await tap(tester, find.text('Create an account'));
      await tester.enterText(find.byType(TextFormField).at(0), 'Ava');
      await tester.enterText(
        find.byType(TextFormField).at(1),
        'customer@example.test',
      );
      await tester.enterText(find.byType(TextFormField).at(2), 'Abcd1234');
      api.handler = (path, method, body) async => throw const CustomerApiException(
        'CUSTOMER_ACCOUNT_EXISTS',
        'An account already exists with this email. Please sign in or reset your password.',
        409,
      );
      await tap(tester, find.widgetWithText(FilledButton, 'Create account'));
      expect(find.text('Check your inbox.'), findsNothing);
      expect(
        find.text(
          'An account already exists with this email. Please sign in or reset your password.',
        ),
        findsOneWidget,
      );
      expect(tester.takeException(), isNull);
      await tap(tester, find.widgetWithText(TextButton, 'Forgot password?'));
      expect(
        find.widgetWithText(FilledButton, 'Send reset code'),
        findsOneWidget,
      );
      expect(
        tester
            .widget<TextFormField>(find.byType(TextFormField).first)
            .controller!
            .text,
        'customer@example.test',
      );
    },
  );
  testWidgets(
    'missing password-reset account stays on request screen and offers create account',
    (tester) async {
      await mount(tester);
      await tap(tester, find.text('Forgot password?'));
      await tester.enterText(
        find.byType(TextFormField).first,
        'unknown@example.test',
      );
      api.handler = (path, method, body) async => throw const CustomerApiException(
        'CUSTOMER_ACCOUNT_NOT_FOUND',
        'No SelfX customer account was found with this email. Please check the address or create an account.',
        404,
      );
      await tap(tester, find.widgetWithText(FilledButton, 'Send reset code'));
      expect(find.text('A fresh start.'), findsNothing);
      expect(
        find.widgetWithText(FilledButton, 'Send reset code'),
        findsOneWidget,
      );
      await tap(tester, find.widgetWithText(TextButton, 'Create account'));
      expect(
        find.widgetWithText(FilledButton, 'Create account'),
        findsOneWidget,
      );
      expect(
        tester
            .widget<TextFormField>(find.byType(TextFormField).at(1))
            .controller!
            .text,
        'unknown@example.test',
      );
    },
  );
  testWidgets(
    'blocked resend shows the rate error and retry timer while preserving entered code',
    (tester) async {
      await mount(tester);
      await tap(tester, find.text('Forgot password?'));
      await tester.enterText(
        find.byType(TextFormField).first,
        'customer@example.test',
      );
      await tap(tester, find.widgetWithText(FilledButton, 'Send reset code'));
      await tester.enterText(find.byType(TextFormField).at(1), '123456');
      await tester.pump(const Duration(seconds: 61));
      api.handler = (path, method, body) async =>
          throw const CustomerApiException(
            'CUSTOMER_CODE_RATE_LIMITED',
            'Too many code requests. Please try again in 15 minutes.',
            429,
            900,
          );
      await tap(tester, find.widgetWithText(TextButton, 'Send a new code'));
      expect(
        find.text('Too many code requests. Please try again in 15 minutes.'),
        findsOneWidget,
      );
      expect(
        tester
            .widget<TextFormField>(find.byType(TextFormField).at(1))
            .controller!
            .text,
        '123456',
      );
      final resend = tester.widget<TextButton>(
        find.widgetWithText(TextButton, 'Resend in 900s'),
      );
      expect(resend.onPressed, isNull);
      expect(find.textContaining('If this address is eligible'), findsNothing);
    },
  );
  testWidgets(
    'requires eight characters for password recovery without creating an authenticated session',
    (tester) async {
      await mount(tester);
      await tap(tester, find.text('Forgot password?'));
      await tester.enterText(
        find.byType(TextFormField).first,
        'customer@example.test',
      );
      await tap(tester, find.widgetWithText(FilledButton, 'Send reset code'));
      expect(find.text('A fresh start.'), findsOneWidget);
      await tester.enterText(find.byType(TextFormField).at(1), '123456');
      await tester.enterText(find.byType(TextFormField).at(2), 'Abcd123');
      await tap(tester, find.widgetWithText(FilledButton, 'Reset password'));
      expect(find.text('Use at least 8 characters.'), findsOneWidget);
      expect(
        api.calls.where((call) => call.path == '/auth/reset-password'),
        isEmpty,
      );
      await tester.enterText(find.byType(TextFormField).at(2), 'Abcd1234');
      await tap(tester, find.widgetWithText(FilledButton, 'Reset password'));
      expect(
        api.calls.where((call) => call.path == '/auth/reset-password'),
        hasLength(1),
      );
      expect(
        api.calls
            .firstWhere((call) => call.path == '/auth/reset-password')
            .body?['password'],
        'Abcd1234',
      );
      expect(controller.profile, isNull);
    },
  );
  testWidgets(
    'signs in to the shell with scanner, language and balance in the header',
    (tester) async {
      await mount(tester);
      await login(tester);
      expect(
        find.byTooltip('Scan Store QR or product barcode'),
        findsOneWidget,
      );
      expect(find.text('Plans'), findsNothing);
      expect(find.text('EN'), findsOneWidget);
      expect(
        tester
            .getTopLeft(find.byTooltip('Scan Store QR or product barcode'))
            .dx,
        lessThan(tester.getTopLeft(find.text('EN')).dx),
      );
      expect(find.text('10'), findsOneWidget);
      await tap(tester, find.text('My Looks'));
      expect(find.text('Your first look\nis yet to come.'), findsOneWidget);
      await tap(tester, find.text('Me'));
      expect(find.text('Ava Morgan'), findsOneWidget);
      await tester.scrollUntilVisible(
        find.text('Privacy Policy'),
        200,
        scrollable: find.byType(Scrollable).last,
      );
      expect(find.text('Privacy Policy'), findsOneWidget);
      expect(store.token, 'synthetic-refresh');
      expect(store.saved, isNot(contains('synthetic-access')));
      expect(tester.takeException(), isNull);
    },
  );
  testWidgets(
    'shared Store links wait for sign-in and open the Store without a QR visit',
    (tester) async {
      const id = '12345678-1234-4234-8234-123456789abc';
      final fallback = FakeCustomerApi();
      api.handler = (path, method, body) async {
        if (path == '/discovery/stores/$id') {
          return {'id': id, 'name': 'Shared Store', 'logoUrl': null};
        }
        return fallback.request(path, method: method, body: body);
      };
      await mount(tester);
      await tester.binding.handlePushRoute('selfx://app/stores/$id');
      await tester.pumpAndSettle();
      expect(CustomerStoreLinks.pending.value, id);
      expect(find.byType(CustomerDiscoveryStoreScreen), findsNothing);
      await login(tester);
      expect(find.byType(CustomerDiscoveryStoreScreen), findsOneWidget);
      expect(find.text('Shared Store'), findsOneWidget);
      expect(CustomerStoreLinks.pending.value, isNull);
      expect(
        api.calls.where((call) => call.path.contains('store-visits')),
        isEmpty,
      );
    },
  );

  testWidgets(
    'Back returns tabs to Home and pushed pages to the previous tab',
    (tester) async {
      await mount(tester);
      expect(
        tester.widget<MaterialApp>(find.byType(MaterialApp)).title,
        'SelfX Tryon',
      );
      await login(tester);
      await tap(tester, find.text('My Looks'));
      expect(find.text('Your first look\nis yet to come.'), findsOneWidget);

      await tester.binding.handlePopRoute();
      await tester.pumpAndSettle();
      expect(
        find.byTooltip('Scan Store QR or product barcode'),
        findsOneWidget,
      );
      expect(find.text('Your first look\nis yet to come.'), findsNothing);

      await tap(tester, find.text('Me'));
      await tap(tester, find.text('Profile'));
      expect(find.text('Profile'), findsOneWidget);
      await tap(tester, find.byType(BackButton));
      expect(find.text('Ava Morgan'), findsOneWidget);
      await tester.binding.handlePopRoute();
      await tester.pumpAndSettle();
      expect(
        find.byTooltip('Scan Store QR or product barcode'),
        findsOneWidget,
      );
      expect(find.text('Profile'), findsNothing);

      await tap(tester, find.text('Me'));
      await tap(tester, find.text('Profile'));
      expect(find.text('Phone number'), findsNothing);
      await tap(tester, find.byType(BackButton));
      await tester.binding.handlePopRoute();
      await tester.pumpAndSettle();

      await tap(tester, find.byKey(const ValueKey('header-credits')));
      expect(find.byType(CustomerPlansScreen), findsOneWidget);
      unawaited(
        showDialog<void>(
          context: tester.element(find.byType(CustomerPlansScreen)),
          builder: (_) => const AlertDialog(title: Text('Open dialog')),
        ),
      );
      await tester.pumpAndSettle();
      await tester.binding.handlePopRoute();
      await tester.pumpAndSettle();
      expect(find.text('Open dialog'), findsNothing);
      expect(find.byType(CustomerPlansScreen), findsOneWidget);

      unawaited(
        Navigator.of(
          tester.element(find.byType(CustomerPlansScreen)),
        ).push<void>(
          MaterialPageRoute(
            builder: (_) => const PopScope(
              canPop: false,
              child: Scaffold(body: Text('Protected page')),
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();
      await tester.binding.handlePopRoute();
      await tester.pumpAndSettle();
      expect(find.text('Protected page'), findsOneWidget);
      Navigator.of(tester.element(find.text('Protected page'))).pop();
      await tester.pumpAndSettle();

      await tester.binding.handlePopRoute();
      await tester.pumpAndSettle();
      expect(
        find.byTooltip('Scan Store QR or product barcode'),
        findsOneWidget,
      );
      expect(find.byType(CustomerPlansScreen), findsNothing);
    },
  );
  testWidgets('clears account routes and local credentials on logout', (
    tester,
  ) async {
    await mount(tester);
    await login(tester);
    await tap(tester, find.text('Me'));
    await tap(tester, find.text('Log out'));
    expect(find.text('Welcome back'), findsOneWidget);
    expect(find.text('Ava Morgan'), findsNothing);
    expect(store.token, isNull);
  });
  testWidgets('shows incorrect-password feedback without opening signup', (
    tester,
  ) async {
    await mount(tester);
    api.handler = (path, method, body) async =>
        throw const CustomerApiException(
          'CUSTOMER_INVALID_CREDENTIALS',
          'Incorrect password. Try again or reset your password.',
          401,
        );
    await login(tester);
    expect(
      find.text('Incorrect password. Try again or reset your password.'),
      findsOneWidget,
    );
    expect(find.widgetWithText(TextButton, 'Reset password'), findsOneWidget);
    expect(controller.profile, isNull);
    expect(find.text('Your name'), findsNothing);
  });
  testWidgets(
    'has no layout overflow on a small phone or larger accessibility text',
    (tester) async {
      await mount(tester, size: const Size(320, 700));
      await login(tester);
      expect(tester.takeException(), isNull);
      tester.platformDispatcher.textScaleFactorTestValue = 1.35;
      addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
      await tester.pumpWidget(CustomerApp(controller: controller));
      await tester.pumpAndSettle();
      await tap(tester, find.text('My Looks'));
      await tap(tester, find.text('Me'));
      expect(tester.takeException(), isNull);
    },
  );
  testWidgets('does not delete an account without explicit confirmation', (
    tester,
  ) async {
    await mount(tester);
    await login(tester);
    await tap(tester, find.text('Me'));
    await tap(tester, find.text('Delete account'));
    await tap(tester, find.text('Permanently delete account'));
    expect(find.text('Type DELETE to confirm.'), findsOneWidget);
    expect(api.calls.where((call) => call.method == 'DELETE'), isEmpty);
  });
  testWidgets(
    'renders actual onboarding, auth and Home/Saved/Me review screenshots',
    (tester) async {
      const enabled = bool.fromEnvironment('CUSTOMER_REVIEW');
      if (!enabled) return;
      PackageInfo.setMockInitialValues(
        appName: 'SelfX',
        packageName: 'com.selfx.selfx_customer',
        version: '0.8.0',
        buildNumber: '9',
        buildSignature: '',
      );
      tester.view.physicalSize = const Size(390, 844);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);
      final boundary = GlobalKey();
      Future<void> capture(String name) async {
        (boundary.currentContext!.findRenderObject()! as RenderRepaintBoundary)
            .markNeedsPaint();
        await tester.pump();
        await tester.runAsync(() async {
          final image =
              await (boundary.currentContext!.findRenderObject()!
                      as RenderRepaintBoundary)
                  .toImage();
          final data = await image.toByteData(format: ui.ImageByteFormat.png);
          final file = File('../tmp/customer-mobile-review/$name.png');
          await file.parent.create(recursive: true);
          await file.writeAsBytes(data!.buffer.asUint8List());
          image.dispose();
        });
      }

      await tester.pumpWidget(
        RepaintBoundary(
          key: boundary,
          child: MaterialApp(
            debugShowCheckedModeBanner: false,
            theme: customerTheme(),
            home: const CustomerLoadingScreen(restoringSession: true),
          ),
        ),
      );
      await tester.runAsync(
        () => precacheImage(
          const AssetImage(CustomerBrand.asset),
          boundary.currentContext!,
        ),
      );
      await tester.pump(const Duration(milliseconds: 300));
      await capture('loading');
      await tester.pumpWidget(const SizedBox());
      store.complete = false;
      await tester.pumpWidget(
        RepaintBoundary(
          key: boundary,
          child: CustomerApp(controller: controller),
        ),
      );
      await controller.initialize();
      await tester.pumpAndSettle();

      await tester.runAsync(
        () => Future.wait([
          precacheImage(
            const AssetImage('assets/branding/google-g.png'),
            boundary.currentContext!,
          ),
          for (final asset in [
            'style-muse',
            'style-tailored',
            'style-atelier',
            'welcome-tryon-v4',
            'welcome-tryon-v6',
          ])
            precacheImage(
              AssetImage('assets/editorial/$asset.webp'),
              boundary.currentContext!,
            ),
        ]),
      );
      await tester.pump();
      await capture('welcome');
      await tap(tester, find.byKey(const ValueKey('welcome-start')));
      await capture('onboarding');
      for (var slide = 2; slide <= 3; slide++) {
        await tap(tester, find.text('Continue'));
        await capture('onboarding-$slide');
      }
      await tap(tester, find.text('Skip'));
      await capture('sign-in');
      await tap(tester, find.text('Create an account'));
      expect(
        tester.getTopLeft(find.byType(CustomerBrand)).dy,
        greaterThanOrEqualTo(0),
      );
      await capture('sign-up');
      await tap(tester, find.widgetWithText(TextButton, 'Sign in'));
      await login(tester);
      await capture('home');
      await tap(tester, find.byKey(const ValueKey('header-language')));
      await capture('language-menu');
      await tester.tapAt(const Offset(10, 150));
      await tester.pumpAndSettle();
      await tap(tester, find.byKey(const ValueKey('header-credits')));
      final creditsExperience = tester
          .widget<CustomerPlansScreen>(find.byType(CustomerPlansScreen))
          .experience;
      api.trialRemaining = 0;
      await creditsExperience.refresh();
      await tap(tester, find.byType(BackButton));
      await capture('home-zero-credits');
      api.trialRemaining = 10;
      await creditsExperience.refresh();
      await tap(tester, find.text('My Looks'));
      await capture('saved');
      await tap(tester, find.text('Me'));
      await capture('account');
      await tap(tester, find.text('Profile'));
      await capture('profile');
      await tap(tester, find.byKey(const ValueKey('profile-photo-action')));
      await capture('profile-photo-consent');
      await tap(tester, find.text('Cancel'));
      await tap(tester, find.text('Your name'));
      await capture('profile-edit');
      await tap(tester, find.text('Cancel'));
      await tap(tester, find.byType(BackButton));
      final about = find.text('About SelfX');
      await tester.scrollUntilVisible(
        about,
        300,
        scrollable: find.byType(Scrollable).last,
      );
      await tap(tester, about);
      await capture('about');
      await tap(tester, find.byType(BackButton));
      await tester.scrollUntilVisible(
        find.text('Log out'),
        220,
        scrollable: find.byType(Scrollable).last,
      );
      await tester.pumpAndSettle();
      await capture('account-actions');
    },
  );
}
