import 'dart:convert';
import 'dart:io';
import 'dart:ui' as ui;
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:selfx_customer/src/auth/customer_controller.dart';
import 'package:selfx_customer/src/customer_app.dart';
import 'fakes.dart';
import 'customer_code_test.dart' show FakePhone;

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpAll(() async {
    // Use the SDK's real fonts for viewport measurements instead of test Ahem.
    final config =
        jsonDecode(File('.dart_tool/package_config.json').readAsStringSync())
            as Map;
    final flutter = (config['packages'] as List).cast<Map>().singleWhere(
      (p) => p['name'] == 'flutter',
    );
    final root = Directory(
      Uri.parse(flutter['rootUri'] as String).toFilePath(),
    ).parent.parent.path;
    for (final entry in {
      'Roboto': ['roboto-regular.ttf', 'roboto-bold.ttf'],
      'MaterialIcons': ['materialicons-regular.otf'],
    }.entries) {
      final loader = FontLoader(entry.key);
      for (final file in entry.value) {
        loader.addFont(
          File(
            '$root/bin/cache/artifacts/material_fonts/$file',
          ).readAsBytes().then((bytes) => ByteData.sublistView(bytes)),
        );
      }
      await loader.load();
    }
  });
  late FakeCustomerApi api;
  late CustomerController auth;
  late FakePhone phone;
  final boundary = GlobalKey();

  Future<void> mount(WidgetTester tester) async {
    tester.view.physicalSize = const Size(390, 844);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
    api = FakeCustomerApi()..phoneAvailable = true;
    phone = FakePhone();
    auth = CustomerController(
      api: api,
      store: MemorySessionStore(),
      identity: FakeIdentity(),
      phone: phone,
    );
    addTearDown(auth.dispose);
    await auth.initialize();
    await tester.pumpWidget(
      RepaintBoundary(
        key: boundary,
        child: CustomerApp(controller: auth),
      ),
    );
    await tester.pumpAndSettle();
  }

  Future<void> tap(WidgetTester tester, Finder target) async {
    await tester.ensureVisible(target);
    await tester.tap(target);
    await tester.pumpAndSettle();
  }

  testWidgets(
    'login offers email and Google even when an older API advertises phone',
    (tester) async {
      await mount(tester);
      expect(find.text('Welcome back'), findsOneWidget);
      expect(find.byType(TextFormField), findsNWidgets(2));
      expect(find.text('Email address'), findsOneWidget);
      expect(find.text('Password'), findsOneWidget);
      expect(find.text('Continue with Google'), findsOneWidget);
      expect(find.text('Mobile (OTP)'), findsNothing);
      expect(find.text('SMS details'), findsNothing);
      await tester.enterText(
        find.byType(TextFormField).first,
        'customer@example.test',
      );
      await tester.enterText(
        find.byType(TextFormField).last,
        'secure-password',
      );
      await tap(tester, find.widgetWithText(FilledButton, 'Sign in'));
      expect(auth.stage, CustomerStage.ready);
      expect(
        api.calls.where(
          (c) => c.path.contains('/phone') || c.path.contains('email-code'),
        ),
        isEmpty,
      );
      expect(phone.sent, isEmpty);
    },
  );

  testWidgets(
    'signup collects no phone and verifies email with its bound code',
    (tester) async {
      await mount(tester);
      await tap(tester, find.text('Create an account'));
      expect(find.byType(TextFormField), findsNWidgets(3));
      expect(find.text('Phone number'), findsNothing);
      expect(find.text('Email or mobile number'), findsNothing);
      await tester.enterText(find.byType(TextFormField).at(0), 'Ava');
      await tester.enterText(
        find.byType(TextFormField).at(1),
        'ava@example.test',
      );
      await tester.enterText(
        find.byType(TextFormField).at(2),
        'secure-password',
      );
      await tap(tester, find.widgetWithText(FilledButton, 'Create account'));
      expect(find.byType(Checkbox), findsNothing);
      final request = api.calls.singleWhere((c) => c.path == '/auth/signup');
      expect(request.body, containsPair('email', 'ava@example.test'));
      expect(request.body, containsPair('acceptTerms', true));
      expect(
        request.body,
        containsPair('termsVersion', auth.capabilities.termsVersion),
      );
      expect(request.body!.containsKey('phoneNumber'), false);
      expect(find.text('Check your inbox.'), findsOneWidget);
      await tester.enterText(find.byType(TextFormField).last, '123456');
      await tap(tester, find.widgetWithText(FilledButton, 'Verify email'));
      expect(
        api.calls.singleWhere((c) => c.path == '/auth/verify-email').body,
        containsPair('signupProof', 'a' * 43),
      );
      expect(phone.sent, isEmpty);
      await tester.pumpWidget(const SizedBox());
    },
  );

  testWidgets(
    'signup fits a normal phone without scrolling and has no decorative bag',
    (tester) async {
      await mount(tester);
      addTearDown(tester.view.resetPadding);
      tester.view.padding = const FakeViewPadding(top: 28, bottom: 24);
      await tap(tester, find.text('Create an account'));
      for (final size in [const Size(390, 844), const Size(360, 800)]) {
        tester.view.physicalSize = size;
        await tester.pumpAndSettle();
        final scroll = tester
            .widget<SingleChildScrollView>(
              find.byType(SingleChildScrollView).first,
            )
            .controller!;
        expect(
          scroll.position.maxScrollExtent,
          0,
          reason: 'Signup must fit $size',
        );
        expect(find.byIcon(Icons.shopping_bag_outlined), findsNothing);
        expect(find.byType(Checkbox), findsNothing);
        final footer = find.widgetWithText(TextButton, 'Sign in');
        expect(footer.hitTestable(), findsOneWidget);
        expect(
          tester.getBottomRight(footer).dy,
          lessThanOrEqualTo(size.height - 24),
        );
        expect(tester.takeException(), isNull);
      }
    },
  );

  testWidgets('Google signup sends terms acceptance without a checkbox', (
    tester,
  ) async {
    await mount(tester);
    await tap(tester, find.text('Create an account'));
    expect(find.byType(Checkbox), findsNothing);
    await tap(tester, find.text('Continue with Google'));
    final request = api.calls.singleWhere((c) => c.path == '/auth/oauth');
    expect(request.body, containsPair('acceptTerms', true));
    expect(
      request.body,
      containsPair('termsVersion', auth.capabilities.termsVersion),
    );
    expect(auth.stage, CustomerStage.ready);
  });

  testWidgets(
    'login and signup use one inline policy sentence with working links',
    (tester) async {
      final opened = <String>[];
      const channel = MethodChannel('plugins.flutter.io/url_launcher');
      TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
          .setMockMethodCallHandler(channel, (call) async {
            if (call.method == 'launch') {
              opened.add((call.arguments as Map)['url'] as String);
            }
            return true;
          });
      addTearDown(
        () => TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
            .setMockMethodCallHandler(channel, null),
      );
      await mount(tester);
      for (final signup in [false, true]) {
        if (signup) await tap(tester, find.text('Create an account'));
        final policy = find.byWidgetPredicate(
          (w) =>
              w is Text &&
              (w.textSpan?.toPlainText() ?? w.data ?? '').startsWith(
                'By continuing, you agree',
              ),
        );
        expect(policy, findsOneWidget);
        expect(
          tester.widget<Text>(policy).textSpan?.toPlainText(),
          'By continuing, you agree to our Terms & Conditions and Privacy Policy.',
        );
        await tester.ensureVisible(policy);
        await tester.tapOnText(
          find.textRange.ofSubstring('Terms & Conditions'),
        );
        await tester.pumpAndSettle();
        await tester.tapOnText(find.textRange.ofSubstring('Privacy Policy'));
        await tester.pumpAndSettle();
        expect(find.byType(Checkbox), findsNothing);
      }
      expect(opened, [
        'https://selfx.in/fashion/terms',
        'https://selfx.in/fashion/privacy',
        'https://selfx.in/fashion/terms',
        'https://selfx.in/fashion/privacy',
      ]);
    },
  );

  testWidgets('profile has no phone linking or phone contact fields', (
    tester,
  ) async {
    await mount(tester);
    api.profile = {...api.profile, 'phoneNumber': '+919876543210'};
    await auth.signIn('customer@example.test', 'secure-password');
    await tester.pumpAndSettle();
    await tap(tester, find.text('Me'));
    await tap(tester, find.text('Profile'));
    expect(find.text('Phone number'), findsNothing);
    expect(find.text('+919876543210'), findsNothing);
    expect(find.text('Account security'), findsOneWidget);
  });
  testWidgets(
    'auth actions stay reachable with a keyboard, large text and landscape',
    (tester) async {
      await mount(tester);
      tester.platformDispatcher.textScaleFactorTestValue = 1.8;
      addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
      addTearDown(tester.view.resetViewInsets);
      for (final size in [const Size(320, 740), const Size(740, 320)]) {
        tester.view.physicalSize = size;
        tester.view.viewInsets = const FakeViewPadding(bottom: 220);
        await tester.pumpAndSettle();
        await tester.ensureVisible(
          find.widgetWithText(FilledButton, 'Sign in'),
        );
        expect(tester.takeException(), isNull);
        await tap(tester, find.text('Create an account'));
        await tester.ensureVisible(
          find.widgetWithText(FilledButton, 'Create account'),
        );
        expect(tester.takeException(), isNull);
        await tap(tester, find.widgetWithText(TextButton, 'Sign in'));
      }
      await tester.pumpWidget(const SizedBox());
    },
  );

  testWidgets('renders the actual email login and signup screens for review', (
    tester,
  ) async {
    if (!const bool.fromEnvironment('CUSTOMER_AUTH_REVIEW')) return;
    await mount(tester);
    Future<void> capture(String name) async {
      await tester.runAsync(() async {
        await precacheImage(
          const AssetImage('assets/branding/selfx-logo.png'),
          boundary.currentContext!,
        );
      });
      await tester.pumpAndSettle();
      (boundary.currentContext!.findRenderObject()! as RenderRepaintBoundary)
          .markNeedsPaint();
      await tester.pump();
      await tester.runAsync(() async {
        final image =
            await (boundary.currentContext!.findRenderObject()!
                    as RenderRepaintBoundary)
                .toImage(pixelRatio: 2);
        final data = await image.toByteData(format: ui.ImageByteFormat.png);
        final file = File('../tmp/customer-email-auth/$name.png');
        await file.parent.create(recursive: true);
        await file.writeAsBytes(data!.buffer.asUint8List());
        image.dispose();
      });
    }

    await capture('sign-in');
    await tap(tester, find.text('Create an account'));
    await capture('sign-up');
    await tester.ensureVisible(
      find.widgetWithText(FilledButton, 'Create account'),
    );
    await capture('sign-up-actions');
    expect(tester.takeException(), isNull);
    await tester.pumpWidget(const SizedBox());
  });
}
