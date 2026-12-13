import 'dart:io';
import 'dart:ui' as ui;
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:selfx_customer/src/auth/customer_api.dart';
import 'package:selfx_customer/src/auth/customer_controller.dart';
import 'package:selfx_customer/src/experience/customer_experience.dart';
import 'package:selfx_customer/src/services/customer_push.dart';
import 'package:selfx_customer/src/ui/customer_service_screens.dart';
import 'package:selfx_customer/src/ui/customer_theme.dart';
import 'fakes.dart';

class LaunchPush implements CustomerPush {
  void Function(Map<String, dynamic>)? opened, received;
  @override
  Future<bool> configured() async => true;
  @override
  Future<void> disable() async {}
  @override
  Future<bool> enable({
    required bool requestPermission,
    required Future<void> Function(String) onToken,
    required void Function(Map<String, dynamic>) onNotification,
    required void Function(Map<String, dynamic>) onOpened,
  }) async {
    opened = onOpened;
    received = onNotification;
    await onToken('synthetic-registration-for-test');
    return true;
  }
}

void main() {
  setUpAll(() async {
    if (!const bool.fromEnvironment('SELFX_LAUNCH_REVIEW')) return;
    final sdk = Platform.environment['FLUTTER_ROOT']!;
    for (final entry in {
      'Roboto': ['roboto-regular.ttf', 'roboto-bold.ttf'],
      'MaterialIcons': ['materialicons-regular.otf'],
    }.entries) {
      final loader = FontLoader(entry.key);
      for (final file in entry.value) {
        loader.addFont(
          File(
            '$sdk/bin/cache/artifacts/material_fonts/$file',
          ).readAsBytes().then(ByteData.sublistView),
        );
      }
      await loader.load();
    }
  });
  const id = '01a2548b-fc4d-74a3-8a17-445075ceaea9';
  late FakeCustomerApi api;
  late CustomerController auth;
  late CustomerExperience exp;
  setUp(() async {
    SharedPreferences.setMockInitialValues({});
    api = FakeCustomerApi();
    auth = CustomerController(
      api: api,
      store: MemorySessionStore(token: 'refresh'),
      identity: FakeIdentity(),
    );
    await auth.initialize();
    exp = CustomerExperience(auth);
  });
  tearDown(() {
    exp.dispose();
    auth.dispose();
  });
  for (final type in ['PRODUCT', 'STORE']) {
    testWidgets(
      'opens an owned $type launch target without starting a Try-On or visit',
      (tester) async {
        late BuildContext context;
        await tester.pumpWidget(
          MaterialApp(
            home: Builder(
              builder: (value) {
                context = value;
                return const Scaffold();
              },
            ),
          ),
        );
        final targets = <Json>[];
        api.handler = (path, method, body) async => method == 'POST'
            ? {}
            : {
                'id': id,
                'kind': 'STORE_LAUNCH',
                'target': {
                  'type': type,
                  'storeId': 'store',
                  if (type == 'PRODUCT') 'productId': 'product',
                },
              };
        await openCustomerNotification(
          context,
          exp,
          id,
          onLaunch: (target) async {
            targets.add(target);
          },
        );
        expect(targets.single['type'], type);
        expect(
          api.calls.where(
            (c) =>
                c.path.contains('try-on/sessions') ||
                c.path.contains('store-visits'),
          ),
          isEmpty,
        );
        expect(exp.session, isNull);
      },
    );
  }
  testWidgets(
    'rejects unavailable or other-account notification IDs before navigation',
    (tester) async {
      late BuildContext context;
      await tester.pumpWidget(
        MaterialApp(
          home: Builder(
            builder: (value) {
              context = value;
              return const Scaffold();
            },
          ),
        ),
      );
      api.handler = (path, method, body) async =>
          throw const CustomerApiException(
            'CUSTOMER_NOTIFICATION_NOT_FOUND',
            'This notification is no longer available.',
            404,
          );
      await expectLater(
        openCustomerNotification(
          context,
          exp,
          id,
          onLaunch: (_) async {
            fail('Must not navigate');
          },
        ),
        throwsA(isA<CustomerApiException>()),
      );
      await expectLater(
        openCustomerNotification(
          context,
          exp,
          '../other',
          onLaunch: (_) async {
            fail('Must not navigate');
          },
        ),
        throwsA(isA<CustomerApiException>()),
      );
      expect(api.calls.where((c) => c.path.endsWith('/read')), isEmpty);
    },
  );
  for (final rtl in [false, true]) {
    testWidgets(
      'inbox launch tap uses server lookup rather than cached target content (RTL: $rtl)',
      (tester) async {
        tester.view.physicalSize = Size(rtl ? 320 : 390, 844);
        tester.view.devicePixelRatio = 1;
        addTearDown(tester.view.resetPhysicalSize);
        addTearDown(tester.view.resetDevicePixelRatio);
        final boundary = GlobalKey();
        final targets = <Json>[];
        final registration = CustomerPushRegistration(auth, LaunchPush());
        addTearDown(registration.dispose);
        api.handler = (path, method, body) async {
          if (path == '/app/config') return {'pushAvailable': false};
          if (path.startsWith('/notifications?')) {
            return {
              'data': [
                {
                  'id': id,
                  'kind': 'STORE_LAUNCH',
                  'title': 'New product from Linen House',
                  'body': 'Summer shirt',
                  'target': {'type': 'STORE', 'storeId': 'stale'},
                },
              ],
              'nextCursor': null,
            };
          }
          if (method == 'POST') return {};
          return {
            'id': id,
            'kind': 'STORE_LAUNCH',
            'target': {
              'type': 'PRODUCT',
              'productId': 'fresh',
              'storeId': 'store',
            },
          };
        };
        await tester.pumpWidget(
          MaterialApp(
            theme: customerTheme(),
            home: RepaintBoundary(
              key: boundary,
              child: ColoredBox(
                color: CustomerColors.canvas,
                child: Directionality(
                  textDirection: rtl ? TextDirection.rtl : TextDirection.ltr,
                  child: MediaQuery(
                    data: MediaQueryData(
                      size: Size(rtl ? 320 : 390, 844),
                      textScaler: TextScaler.linear(rtl ? 1.8 : 1),
                    ),
                    child: CustomerNotificationsScreen(
                      auth: auth,
                      experience: exp,
                      registration: registration,
                      onOpenLaunch: (target) async {
                        targets.add(target);
                      },
                    ),
                  ),
                ),
              ),
            ),
          ),
        );
        await tester.pumpAndSettle();
        expect(tester.takeException(), isNull);
        if (const bool.fromEnvironment('SELFX_LAUNCH_REVIEW')) {
          await tester.runAsync(() async {
            final rendered =
                await (boundary.currentContext!.findRenderObject()!
                        as RenderRepaintBoundary)
                    .toImage(pixelRatio: 1.5);
            final bytes = await rendered.toByteData(
              format: ui.ImageByteFormat.png,
            );
            final file = File(
              '../tmp/customer-launch-review/inbox-${rtl ? 'rtl' : 'normal'}.png',
            );
            await file.parent.create(recursive: true);
            await file.writeAsBytes(bytes!.buffer.asUint8List());
            rendered.dispose();
          });
        }
        await tester.scrollUntilVisible(
          find.text('Summer shirt'),
          200,
          scrollable: find.byType(Scrollable).first,
        );
        await tester.pumpAndSettle();
        await tester.tap(find.text('Summer shirt'));
        await tester.pumpAndSettle();
        expect(targets.single['productId'], 'fresh');
        expect(
          api.calls
              .where((c) => c.path.startsWith('/notifications?'))
              .first
              .path,
          contains('includeStoreLaunches=true'),
        );
      },
    );
  }
  testWidgets(
    'existing look alerts still fetch the owned run and report expired results',
    (tester) async {
      late BuildContext context;
      await tester.pumpWidget(
        MaterialApp(
          home: Builder(
            builder: (value) {
              context = value;
              return const Scaffold();
            },
          ),
        ),
      );
      api.handler = (path, method, body) async {
        if (path == '/notifications/$id') {
          return {'id': id, 'kind': 'TRY_ON_READY', 'runId': 'owned-run'};
        }
        return {};
      };
      await expectLater(
        openCustomerNotification(context, exp, id),
        throwsA(
          isA<CustomerApiException>().having(
            (e) => e.code,
            'code',
            'LOOK_UNAVAILABLE',
          ),
        ),
      );
      expect(api.calls.any((c) => c.path == '/try-on/runs/owned-run'), true);
    },
  );
  test(
    'push registration advertises launch support and suppresses callbacks after account change',
    () async {
      final push = LaunchPush(), opened = <Json>[];
      final registration = CustomerPushRegistration(
        auth,
        push,
        onOpened: opened.add,
      );
      addTearDown(registration.dispose);
      api.handler = (path, method, body) async =>
          path == '/app/config' ? {'pushAvailable': true} : {};
      await registration.enable(
        requestPermission: false,
        onNotification: () {},
      );
      expect(
        api.calls
            .firstWhere((c) => c.path == '/push-devices')
            .body?['supportsStoreLaunches'],
        true,
      );
      push.opened!({'notificationId': id});
      expect(opened, hasLength(1));
      await auth.signOut();
      push.opened!({'notificationId': id});
      expect(opened, hasLength(1));
    },
  );
}
