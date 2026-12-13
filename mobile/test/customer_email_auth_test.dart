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
      expect(api.calls.where((c) => c.path == '/auth/signup'), isEmpty);
      await tap(tester, find.byType(Checkbox));
      await tap(tester, find.widgetWithText(FilledButton, 'Create account'));
      final request = api.calls.singleWhere((c) => c.path == '/auth/signup');
      expect(request.body, containsPair('email', 'ava@example.test'));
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
    await tester.runAsync(() async {
      final root = Platform.environment['FLUTTER_ROOT']!;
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
