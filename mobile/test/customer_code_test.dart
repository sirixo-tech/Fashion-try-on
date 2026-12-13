import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:selfx_customer/src/auth/customer_api.dart';
import 'package:selfx_customer/src/auth/customer_controller.dart';
import 'package:selfx_customer/src/auth/customer_phone.dart';
import 'package:selfx_customer/src/customer_app.dart';
import 'package:selfx_customer/src/ui/customer_code_screen.dart';
import 'fakes.dart';
import 'customer_languages_test.dart' show MemoryLanguageStore, settleLocale;

class FakePhone implements CustomerPhone {
  final sent = <String>[];
  bool enabled = true;
  @override
  Future<bool> configured() async => enabled;
  @override
  Future<CustomerPhoneChallenge> send(String phone, String projectId) async {
    sent.add(phone);
    expect(projectId, 'synthetic-project');
    return const CustomerPhoneChallenge(verificationId: 'synthetic-challenge');
  }

  @override
  Future<String> verify(CustomerPhoneChallenge challenge, String code) async {
    if (code != '123456') {
      throw const CustomerApiException(
        'INVALID',
        'Enter the correct 6-digit code.',
      );
    }
    return 'synthetic-firebase-id-token';
  }

  @override
  void cancel() {}
}

void main() {
  late FakeCustomerApi api;
  late FakePhone phone;
  late CustomerController auth;
  setUp(() {
    api = FakeCustomerApi();
    phone = FakePhone();
    auth = CustomerController(
      api: api,
      store: MemorySessionStore(),
      identity: FakeIdentity(),
      phone: phone,
      languageStore: MemoryLanguageStore(),
    );
  });
  tearDown(() => auth.dispose());
  Future<void> mount(WidgetTester tester) async {
    tester.view.physicalSize = const Size(390, 844);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
    await auth.initialize();
    await tester.pumpWidget(CustomerApp(controller: auth));
    await settleLocale(tester);
  }

  Future<void> tap(WidgetTester tester, Finder finder) async {
    await tester.ensureVisible(finder);
    await tester.tap(finder);
    await tester.pumpAndSettle();
  }

  testWidgets(
    'Account security uses six-digit reset codes and an eight-character password minimum',
    (tester) async {
      await mount(tester);
      await auth.signIn('customer@example.test', 'synthetic-password');
      await tester.pumpAndSettle();
      await tap(tester, find.text('Me'));
      await tap(tester, find.text('Profile'));
      await tap(tester, find.text('Account security'));
      await tap(
        tester,
        find.widgetWithText(FilledButton, 'Send verification code'),
      );
      await tester.enterText(find.byType(TextFormField).first, '123456');
      await tester.enterText(find.byType(TextFormField).last, 'Abcd123');
      await tap(tester, find.widgetWithText(FilledButton, 'Update password'));
      expect(api.calls.where((c) => c.path == '/auth/reset-password'), isEmpty);
      await tester.enterText(find.byType(TextFormField).last, 'Abcd1234');
      await tap(tester, find.widgetWithText(FilledButton, 'Update password'));
      expect(
        api.calls.singleWhere((c) => c.path == '/auth/reset-password').body,
        containsPair('password', 'Abcd1234'),
      );
      expect(auth.stage, CustomerStage.authentication);
    },
  );
  testWidgets('stale phone screens cannot send SMS even with server support', (
    tester,
  ) async {
    api.phoneAvailable = true;
    await mount(tester);
    await tester.pumpWidget(
      MaterialApp(home: CustomerCodeScreen(auth: auth, linkPhone: true)),
    );
    await tester.pumpAndSettle();
    expect(find.byType(TextFormField), findsNothing);
    expect(find.widgetWithText(FilledButton, 'Send code'), findsNothing);
    expect(phone.sent, isEmpty);
    expect(api.calls.where((c) => c.path.contains('/phone')), isEmpty);
  });
  test(
    'a Firebase token cannot create a phone login or link from dormant code',
    () async {
      for (final link in [false, true]) {
        await expectLater(
          auth.finishPhone('synthetic-firebase-id-token', link: link),
          throwsA(
            isA<CustomerApiException>().having(
              (e) => e.code,
              'code',
              'CUSTOMER_PHONE_DISABLED',
            ),
          ),
        );
      }
      expect(api.calls, isEmpty);
    },
  );
}
