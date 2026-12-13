import 'dart:async';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:selfx_customer/src/auth/customer_controller.dart';
import 'package:selfx_customer/src/auth/customer_phone.dart';
import 'package:selfx_customer/src/customer_app.dart';
import 'fakes.dart';
import 'customer_code_test.dart' show FakePhone;

void main() {
  late FakeCustomerApi api;
  late CustomerController auth;
  Future<void> mount(WidgetTester tester, {CustomerPhone? phone}) async {
    tester.view.physicalSize = const Size(390, 844);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
    api = FakeCustomerApi()..phoneAvailable = true;
    auth = CustomerController(
      api: api,
      store: MemorySessionStore(),
      identity: FakeIdentity(),
      phone: phone ?? FakePhone(),
    );
    addTearDown(auth.dispose);
    await auth.initialize();
    await tester.pumpWidget(CustomerApp(controller: auth));
    await tester.pumpAndSettle();
  }

  Future<void> tap(WidgetTester tester, Finder target) async {
    await tester.ensureVisible(target);
    await tester.tap(target);
    await tester.pumpAndSettle();
  }

  test(
    'Firebase callback errors keep their original safe code across normalization and omit raw details',
    () {
      final phone = FirebaseCustomerPhone();
      final error = phone.failure(
        FirebaseAuthException(
          code: 'billing-not-enabled',
          message: 'private phone/token details',
        ),
      );
      expect(error, isA<CustomerPhoneException>());
      expect(
        (error as CustomerPhoneException).diagnosticCode,
        'billing-not-enabled',
      );
      expect(phone.failure(error), same(error));
      expect(error.toString(), isNot(contains('private')));
      expect(
        (phone.failure(TimeoutException('raw')) as CustomerPhoneException)
            .diagnosticCode,
        'timeout',
      );
      expect(
        (phone.failure(FirebaseAuthException(code: 'unexpected-private-value'))
                as CustomerPhoneException)
            .diagnosticCode,
        'verification-failed',
      );
    },
  );

  testWidgets('phone numbers cannot be used as email password identifiers', (
    tester,
  ) async {
    final phone = FakePhone();
    await mount(tester, phone: phone);
    await tester.enterText(find.byType(TextFormField).first, '+919876543210');
    await tester.enterText(find.byType(TextFormField).last, 'secure-password');
    await tap(tester, find.widgetWithText(FilledButton, 'Sign in'));
    expect(find.text('Enter a valid email address.'), findsOneWidget);
    expect(api.calls.where((c) => c.path == '/auth/login'), isEmpty);
    expect(phone.sent, isEmpty);
  });

  testWidgets(
    'Google login continues directly and existing users can explicitly link it',
    (tester) async {
      await mount(tester);
      await tap(tester, find.text('Continue with Google'));
      expect(
        api.calls
            .singleWhere((c) => c.path == '/auth/oauth')
            .body?['acceptTerms'],
        true,
      );
      final owner = auth.profile!.id;
      await tap(tester, find.text('Me'));
      await tap(tester, find.text('Profile'));
      await tap(tester, find.text('Link Google'));
      expect(
        api.calls.singleWhere((c) => c.path == '/me/oauth').body?['provider'],
        'GOOGLE',
      );
      expect(auth.profile!.id, owner);
      expect(find.text('Google linked'), findsOneWidget);
    },
  );
}
