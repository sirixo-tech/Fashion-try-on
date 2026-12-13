import 'dart:async';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:selfx_customer/src/auth/customer_api.dart';
import 'package:selfx_customer/src/auth/customer_controller.dart';
import 'package:selfx_customer/src/experience/customer_experience.dart';
import 'package:selfx_customer/src/ui/customer_discovery_product.dart';
import 'package:selfx_customer/src/ui/customer_store_follow.dart';
import 'package:selfx_customer/src/ui/customer_theme.dart';
import 'package:selfx_customer/src/ui/customer_experience_screens.dart';
import 'fakes.dart';

void main() {
  late FakeCustomerApi api;
  late CustomerController auth;
  late CustomerExperience exp;
  const product = <String, dynamic>{
    'id': 'product',
    'name': 'Shirt',
    'source': 'STORE',
    'tryOnAvailable': false,
    'storeId': 'store',
    'store': {'id': 'store', 'name': 'Store'},
  };
  setUp(() async {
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
  test(
    'favourites ignore stale refresh, suppress duplicate mutations and retain full products',
    () async {
      final refresh = Completer<Json>(), save = Completer<Json>();
      var writes = 0;
      api.handler = (path, method, body) {
        if (method == 'GET') return refresh.future;
        writes++;
        return save.future;
      };
      final loading = exp.loadSavedGarments();
      final pending = exp.toggleSavedGarment(
        'STORE',
        'product',
        selectedProduct: product,
      );
      await exp.toggleSavedGarment(
        'STORE',
        'product',
        selectedProduct: product,
      );
      expect(writes, 1);
      save.complete({
        'saved': true,
        'item': {'source': 'STORE', 'id': 'product', 'product': product},
      });
      await pending;
      refresh.complete({'items': []});
      await loading;
      expect(exp.savedGarments.single['product'], product);
      expect(exp.isGarmentSaved('STORE', 'product'), isTrue);
    },
  );
  test(
    'failed favourite mutation preserves state and can be retried',
    () async {
      exp.savedGarments = [
        {'source': 'STORE', 'id': 'product', 'product': product},
      ];
      api.handler = (path, method, body) async =>
          throw const CustomerApiException('OFFLINE', 'Try again.');
      await expectLater(
        exp.toggleSavedGarment('STORE', 'product'),
        throwsA(isA<CustomerApiException>()),
      );
      expect(exp.isGarmentSaved('STORE', 'product'), isTrue);
      expect(exp.isGarmentSaving('STORE', 'product'), isFalse);
      api.handler = (path, method, body) async => {'saved': false};
      await exp.toggleSavedGarment('STORE', 'product');
      expect(exp.savedGarments, isEmpty);
    },
  );
  test(
    'following is persistent, deduplicated and protected from stale refreshes',
    () async {
      api.handler = (path, method, body) async => {
        'storeIds': ['store'],
      };
      await exp.loadFollowing();
      expect(exp.isStoreFollowed('store'), isTrue);
      final refresh = Completer<Json>(), mutation = Completer<Json>();
      var writes = 0;
      api.handler = (path, method, body) {
        if (method == 'GET') return refresh.future;
        writes++;
        return mutation.future;
      };
      final loading = exp.loadFollowing();
      final pending = exp.toggleStoreFollow('store');
      await exp.toggleStoreFollow('store');
      expect(writes, 1);
      mutation.complete({'storeId': 'store', 'following': false});
      await pending;
      refresh.complete({
        'storeIds': ['store'],
      });
      await loading;
      expect(exp.isStoreFollowed('store'), isFalse);
      expect(exp.storeVisit, isNull);
    },
  );
  testWidgets(
    'Follow controls and favourite hearts stay synchronized between views',
    (tester) async {
      api.handler = (path, method, body) async {
        if (path == '/discovery/following') return {'storeIds': []};
        if (path.endsWith('/follow')) {
          return {'following': method == 'PUT', 'storeId': 'store'};
        }
        return {
          'saved': true,
          'item': {'source': 'STORE', 'id': 'product', 'product': product},
        };
      };
      await tester.pumpWidget(
        MaterialApp(
          theme: customerTheme(),
          home: Scaffold(
            body: Column(
              children: [
                CustomerStoreFollowButton(experience: exp, storeId: 'store'),
                CustomerStoreFollowButton(experience: exp, storeId: 'store'),
                CustomerDiscoveryFavourite(experience: exp, product: product),
                CustomerDiscoveryFavourite(experience: exp, product: product),
              ],
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();
      await tester.tap(find.text('Follow').first);
      await tester.pumpAndSettle();
      expect(find.text('Following'), findsNWidgets(2));
      await tester.tap(find.byTooltip('Save garment').first);
      await tester.pumpAndSettle();
      expect(find.byTooltip('Remove from saved garments'), findsNWidgets(2));
    },
  );
  test(
    'signing out clears preferences and ignores pending actions from the old account',
    () async {
      exp.followingLoaded = true;
      exp.followedStoreIds.add('store');
      final pending = Completer<Json>();
      api.handler = (path, method, body) async {
        if (path.contains('/follow') || path == '/saved-garments') {
          return pending.future;
        }
        return {};
      };
      final follow = exp.toggleStoreFollow('store');
      final save = exp.toggleSavedGarment(
        'STORE',
        'product',
        selectedProduct: product,
      );
      await auth.signOut();
      pending.complete({
        'following': true,
        'saved': true,
        'item': {'source': 'STORE', 'id': 'product', 'product': product},
      });
      await Future.wait([follow, save]);
      expect(exp.followedStoreIds, isEmpty);
      expect(exp.savedGarments, isEmpty);
      expect(exp.followingLoaded, isFalse);
    },
  );
  testWidgets(
    'follow loading errors offer retry and mutation errors retain confirmed state',
    (tester) async {
      var offline = true;
      api.handler = (path, method, body) async {
        if (offline || method != 'GET') {
          throw const CustomerApiException('OFFLINE', 'Check your connection.');
        }
        return {
          'storeIds': ['store'],
        };
      };
      await tester.pumpWidget(
        MaterialApp(
          theme: customerTheme(),
          home: Scaffold(
            body: CustomerStoreFollowButton(experience: exp, storeId: 'store'),
          ),
        ),
      );
      await tester.pumpAndSettle();
      expect(find.text('Try again'), findsOneWidget);
      offline = false;
      await tester.tap(find.text('Try again'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Following'));
      await tester.pumpAndSettle();
      expect(find.text('Following'), findsOneWidget);
      expect(find.text('Check your connection.'), findsOneWidget);
      expect(exp.isStoreFollowing('store'), isFalse);
    },
  );
  testWidgets(
    'saved products keep non-VTO favourites removable without enabling Try-On',
    (tester) async {
      var items = <Json>[
        {'source': 'STORE', 'id': 'product', 'product': product},
      ];
      api.handler = (path, method, body) async {
        if (method == 'GET') return {'items': items};
        items = [];
        return {'saved': false};
      };
      await tester.pumpWidget(
        MaterialApp(
          theme: customerTheme(),
          home: CustomerFavouriteProductsScreen(
            experience: exp,
            onTryOnGarment: (_, _) async {
              fail('Unavailable product must not start Try-On');
            },
          ),
        ),
      );
      await tester.pumpAndSettle();
      expect(find.text('Shirt'), findsOneWidget);
      expect(
        tester
            .widget<FilledButton>(
              find.widgetWithText(FilledButton, 'Try-On unavailable'),
            )
            .onPressed,
        isNull,
      );
      await tester.tap(find.byTooltip('Remove saved garment'));
      await tester.pumpAndSettle();
      expect(
        find.text('Your saved garments will appear here.'),
        findsOneWidget,
      );
    },
  );
  testWidgets('Store and Follow row fits narrow RTL layouts with larger text', (
    tester,
  ) async {
    tester.view.physicalSize = const Size(320, 700);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
    exp.followingLoaded = true;
    final detail = {
      ...product,
      'store': {'id': 'store', 'name': 'A Store with a longer display name'},
    };
    api.handler = (path, method, body) async =>
        path.endsWith('/follow') ? {'following': true} : detail;
    await tester.pumpWidget(
      MaterialApp(
        theme: customerTheme(),
        builder: (_, child) => MediaQuery(
          data: const MediaQueryData(textScaler: TextScaler.linear(1.8)),
          child: Directionality(
            textDirection: TextDirection.rtl,
            child: child!,
          ),
        ),
        home: CustomerDiscoveryProductScreen(
          experience: exp,
          productId: 'product',
          onTryOn: (_) async {},
          onStore: (_) {},
        ),
      ),
    );
    await tester.pumpAndSettle();
    await tester.ensureVisible(find.text('Follow'));
    await tester.pumpAndSettle();
    expect(tester.takeException(), isNull);
    await tester.tap(find.text('Follow'));
    await tester.pumpAndSettle();
    expect(find.text('Following'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });
}
