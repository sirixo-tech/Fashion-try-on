import 'dart:async';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:selfx_customer/src/auth/customer_controller.dart';
import 'package:selfx_customer/src/auth/customer_api.dart';
import 'package:selfx_customer/src/experience/customer_experience.dart';
import 'package:selfx_customer/src/ui/customer_discovery_product.dart';
import 'package:selfx_customer/src/ui/customer_theme.dart';
import 'fakes.dart';

const storeProducts = <Json>[
  {
    'id': 'shirt-a',
    'source': 'STORE',
    'name': 'Linen shirt',
    'description': 'Soft linen',
    'audience': 'MEN',
    'tryOnAvailable': true,
    'productUrl': 'https://shop.example.com/products/linen-shirt',
    'store': {'id': 'store-a', 'name': 'Linen House'},
    'image': {'url': null},
    'price': {'amountCents': 80000, 'currency': 'INR'},
  },
  {
    'id': 'shirt-b',
    'source': 'STORE',
    'name': 'Cotton shirt',
    'audience': 'MEN',
    'tryOnAvailable': true,
    'store': {'id': 'store-b', 'name': 'Cotton House'},
    'image': {'url': null},
  },
  {
    'id': 'dress',
    'source': 'STORE',
    'name': 'Summer dress',
    'audience': 'WOMEN',
    'tryOnAvailable': true,
    'store': {'id': 'store-b', 'name': 'Cotton House'},
    'image': {'url': null},
  },
];
const sampleModels = <Json>[
  {'id': 'tailored', 'name': 'Arjun', 'category': 'MEN'},
  {'id': 'kabir', 'name': 'Kabir', 'category': 'MEN'},
  {'id': 'muse', 'name': 'Maya', 'category': 'WOMEN'},
];
void main() {
  late FakeCustomerApi api;
  late CustomerController auth;
  late CustomerExperience exp;
  setUp(() async {
    api = FakeCustomerApi();
    auth = CustomerController(
      api: api,
      store: MemorySessionStore(token: 'refresh'),
      identity: FakeIdentity(),
    );
    await auth.initialize();
    exp = CustomerExperience(auth)
      ..demoModels = List<Json>.of(sampleModels)
      ..followingLoaded = true;
    api.handler = (path, method, body) async =>
        path.startsWith('/discovery/products/')
        ? storeProducts.firstWhere((p) => path.endsWith('/${p['id']}'))
        : {'following': method == 'PUT'};
  });
  tearDown(() {
    exp.dispose();
    auth.dispose();
  });
  testWidgets(
    'product Store tile uses the resolved favicon and keeps the icon fallback',
    (tester) async {
      final screen = CustomerDiscoveryProductScreen(
        experience: exp,
        productId: 'shirt-a',
        onTryOn: (_) async {},
        onStore: (_) {},
      );
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: Builder(
              builder: (context) => screen.information(context, {
                'store': {
                  'id': 'store-a',
                  'name': 'Linen House',
                  'faviconUrl': 'https://assets.example.com/store-favicon.png',
                },
              }),
            ),
          ),
        ),
      );
      final favicon = tester.widget<Image>(
        find.byKey(const ValueKey('store-favicon')),
      );
      expect(
        (favicon.image as NetworkImage).url,
        'https://assets.example.com/store-favicon.png',
      );
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: Builder(
              builder: (context) => screen.information(context, {
                'store': {'id': 'store-a', 'name': 'Linen House'},
              }),
            ),
          ),
        ),
      );
      expect(find.byIcon(Icons.storefront_outlined), findsOneWidget);
    },
  );
  testWidgets(
    'Store details retain sample models, upload and the original Try-On action',
    (tester) async {
      tester.view.physicalSize = const Size(390, 844);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);
      await tester.pumpWidget(
        MaterialApp(
          theme: customerTheme(),
          home: CustomerDiscoveryProductScreen(
            experience: exp,
            productId: 'shirt-a',
            onTryOn: (_) async {},
            onStore: (_) {},
          ),
        ),
      );
      await tester.pumpAndSettle();
      await tester.scrollUntilVisible(
        find.text('Choose a model'),
        150,
        scrollable: find.byType(Scrollable).first,
      );
      await tester.pumpAndSettle();
      expect(find.text('Choose a model'), findsOneWidget);
      expect(find.text('Arjun'), findsOneWidget);
      expect(find.text('Maya'), findsNothing);
      expect(find.text('Upload my photo'), findsOneWidget);
      expect(find.widgetWithText(FilledButton, 'Try it on'), findsOneWidget);
      expect(find.text('Linen House'), findsOneWidget);
      expect(find.text('Follow'), findsOneWidget);
    },
  );
  Future<void> mount(
    WidgetTester tester, {
    List<Json> products = storeProducts,
    String initial = 'shirt-a',
    Future<void> Function(Json, String?)? selected,
    Future<void> Function(Json)? upload,
    Future<List<Json>> Function()? more,
    bool Function()? hasMore,
    bool rtl = false,
    bool settle = true,
  }) async {
    tester.view.physicalSize = Size(rtl ? 320 : 390, 844);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
    await tester.pumpWidget(
      MaterialApp(
        theme: customerTheme(),
        builder: (_, child) => MediaQuery(
          data: MediaQueryData(textScaler: TextScaler.linear(rtl ? 1.8 : 1)),
          child: Directionality(
            textDirection: rtl ? TextDirection.rtl : TextDirection.ltr,
            child: child!,
          ),
        ),
        home: CustomerDiscoveryProductScreen(
          experience: exp,
          productId: initial,
          products: products,
          onTryOn: (_) async {},
          onTryOnWithModel: selected,
          onUploadPerson: upload,
          onStore: (_) {},
          loadMoreProducts: more,
          hasMoreProducts: hasMore,
        ),
      ),
    );
    if (settle) {
      await tester.pumpAndSettle();
    } else {
      await tester.pump();
    }
  }

  Future<void> show(WidgetTester tester, String text) async {
    await tester.scrollUntilVisible(
      find.text(text),
      150,
      scrollable: find.byType(Scrollable).first,
    );
    await tester.pumpAndSettle();
  }

  Future<void> top(WidgetTester tester) async {
    tester
        .state<ScrollableState>(find.byType(Scrollable).first)
        .position
        .jumpTo(0);
    await tester.pump();
  }

  Future<void> next(WidgetTester tester) async {
    await top(tester);
    await tester.tap(find.byKey(const ValueKey('demo-product-next')));
    await tester.pumpAndSettle();
  }

  testWidgets('Buy requires a valid URL and price shares the name row', (
    tester,
  ) async {
    await mount(tester);
    final buy = find.widgetWithText(OutlinedButton, 'Buy');
    final tryOn = find.widgetWithText(FilledButton, 'Try it on');
    expect(buy, findsOneWidget);
    expect(tester.getTopLeft(buy).dx, lessThan(tester.getTopLeft(tryOn).dx));
    final nameRow = find
        .ancestor(of: find.text('Linen shirt'), matching: find.byType(Row))
        .first;
    expect(
      find.descendant(
        of: nameRow,
        matching: find.text(discoveryPrice(storeProducts.first)!),
      ),
      findsOneWidget,
    );
    expect(
      tester.getTopLeft(find.text(discoveryPrice(storeProducts.first)!)).dx,
      greaterThan(tester.getTopLeft(find.text('Linen shirt')).dx),
    );
    final splitWidth = tester.getSize(tryOn).width;
    await next(tester);
    expect(find.widgetWithText(OutlinedButton, 'Buy'), findsNothing);
    expect(tester.getSize(tryOn).width, greaterThan(splitWidth));
  });
  testWidgets('invalid product URLs do not show Buy', (tester) async {
    api.handler = (path, method, body) async => {
      ...storeProducts.first,
      'productUrl': 'javascript:alert(1)',
    };
    await mount(tester);
    expect(find.widgetWithText(OutlinedButton, 'Buy'), findsNothing);
  });
  testWidgets('Buy opens the current product URL in the external browser', (
    tester,
  ) async {
    const channel = MethodChannel('plugins.flutter.io/url_launcher');
    final calls = <MethodCall>[];
    tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(channel, (
      call,
    ) async {
      calls.add(call);
      return true;
    });
    addTearDown(
      () => tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(
        channel,
        null,
      ),
    );
    await mount(tester);
    await tester.tap(find.widgetWithText(OutlinedButton, 'Buy'));
    await tester.pumpAndSettle();
    expect(calls.single.method, 'launch');
    expect(
      (calls.single.arguments as Map)['url'],
      'https://shop.example.com/products/linen-shirt',
    );
    expect((calls.single.arguments as Map)['useWebView'], false);
  });

  testWidgets(
    'swiping uses current Store product, favourite and compatible model selection',
    (tester) async {
      final choices = <String?>[];
      await mount(
        tester,
        selected: (p, model) async {
          choices.add('${p['id']}:$model');
        },
      );
      await show(tester, 'Kabir');
      await tester.tap(find.text('Kabir'));
      await tester.pumpAndSettle();
      await top(tester);
      await tester.drag(
        find.byKey(const ValueKey('demo-product-pager')),
        const Offset(-300, 0),
      );
      await tester.pumpAndSettle();
      await show(tester, 'Kabir');
      expect(find.byIcon(Icons.check_circle), findsOneWidget);
      await tester.tap(find.widgetWithText(FilledButton, 'Try it on'));
      await tester.pumpAndSettle();
      expect(choices.last, 'shirt-b:kabir');
      await tester.tap(find.byTooltip('Save garment'));
      await tester.pumpAndSettle();
      expect(exp.isGarmentSaved('STORE', 'shirt-b'), true);
      expect(exp.isGarmentSaved('DEMO', 'shirt-b'), false);
      await next(tester);
      await show(tester, 'Maya');
      expect(find.text('Kabir'), findsNothing);
      expect(find.byIcon(Icons.check_circle), findsNothing);
      await tester.tap(find.widgetWithText(FilledButton, 'Try it on'));
      await tester.pumpAndSettle();
      expect(choices.last, 'dress:null');
      expect(api.calls.where((c) => c.path.startsWith('/try-on/')), isEmpty);
    },
  );
  testWidgets('upload uses current product without passing a sample model', (
    tester,
  ) async {
    Json? uploaded;
    await mount(
      tester,
      initial: 'shirt-b',
      upload: (product) async {
        uploaded = product;
      },
    );
    await show(tester, 'Upload my photo');
    await tester.tap(find.text('Upload my photo'));
    await tester.pumpAndSettle();
    expect(uploaded?['id'], 'shirt-b');
    expect(api.calls.where((c) => c.path.startsWith('/try-on/')), isEmpty);
  });
  testWidgets(
    'late detail responses do not replace a more recently opened product',
    (tester) async {
      final old = Completer<Json>();
      api.handler = (path, method, body) async =>
          path.endsWith('/shirt-a') ? old.future : storeProducts[1];
      await mount(tester, settle: false);
      // A pending detail request disables generation, but navigation remains possible.
      expect(
        tester
            .widget<FilledButton>(
              find.widgetWithText(FilledButton, 'Try it on'),
            )
            .onPressed,
        isNull,
      );
      await next(tester);
      expect(find.text('Cotton shirt'), findsOneWidget);
      old.complete(storeProducts[0]);
      await tester.pumpAndSettle();
      expect(find.text('Cotton shirt'), findsOneWidget);
      expect(find.text('Linen shirt'), findsNothing);
    },
  );
  testWidgets('next products can extend the same filtered feed in place', (
    tester,
  ) async {
    var hasMore = true, requests = 0;
    await mount(
      tester,
      products: [storeProducts[0]],
      hasMore: () => hasMore,
      more: () async {
        requests++;
        hasMore = false;
        return storeProducts.take(2).toList();
      },
    );
    expect(requests, 1);
    expect(find.text('1 / 2'), findsOneWidget);
    await next(tester);
    expect(find.text('Cotton shirt'), findsOneWidget);
    expect(
      tester
          .widget<IconButton>(find.byKey(const ValueKey('demo-product-next')))
          .onPressed,
      isNull,
    );
  });
  testWidgets(
    'narrow RTL Store details and model controls remain usable with larger text',
    (tester) async {
      await mount(tester, rtl: true);
      await show(tester, 'Follow');
      await tester.tap(find.text('Follow'));
      await tester.pumpAndSettle();
      expect(find.text('Following'), findsOneWidget);
      expect(tester.takeException(), isNull);
      await next(tester);
      await show(tester, 'Upload my photo');
      expect(tester.takeException(), isNull);
      expect(find.widgetWithText(FilledButton, 'Try it on'), findsOneWidget);
    },
  );
  testWidgets(
    'models loaded after details open appear without replacing the current product',
    (tester) async {
      exp.demoModels = [];
      await mount(tester);
      expect(find.text('Arjun'), findsNothing);
      api.handler = (path, method, body) async => path == '/demo-catalog'
          ? {'products': <Json>[], 'models': sampleModels}
          : storeProducts[0];
      await exp.loadDemoCatalog();
      await tester.pumpAndSettle();
      await show(tester, 'Arjun');
      expect(find.text('Kabir'), findsOneWidget);
      expect(find.text('Maya'), findsNothing);
    },
  );
  testWidgets(
    'failed next-page loading keeps the current product and can be retried',
    (tester) async {
      var offline = true, hasMore = true;
      await mount(
        tester,
        products: [storeProducts[0]],
        hasMore: () => hasMore,
        more: () async {
          if (offline) {
            throw const CustomerApiException('OFFLINE', 'Catalog offline', 503);
          }
          hasMore = false;
          return storeProducts.take(2).toList();
        },
      );
      await show(tester, 'Catalog offline');
      expect(find.text('Linen shirt'), findsOneWidget);
      offline = false;
      await tester.tap(find.text('Try again'));
      await tester.pumpAndSettle();
      await next(tester);
      expect(find.text('Cotton shirt'), findsOneWidget);
    },
  );
  testWidgets(
    'an unavailable swiped product stays hidden and previous product remains reachable',
    (tester) async {
      api.handler = (path, method, body) async => path.endsWith('/shirt-b')
          ? {...storeProducts[1], 'tryOnAvailable': false}
          : storeProducts[0];
      await mount(tester);
      await next(tester);
      expect(find.text('Cotton shirt'), findsNothing);
      expect(find.widgetWithText(FilledButton, 'Try it on'), findsNothing);
      expect(
        find.text('This product is currently unavailable for Try-On.'),
        findsOneWidget,
      );
      await tester.tap(find.byKey(const ValueKey('demo-product-previous')));
      await tester.pumpAndSettle();
      expect(find.text('Linen shirt'), findsOneWidget);
      expect(find.widgetWithText(FilledButton, 'Try it on'), findsOneWidget);
    },
  );
}
