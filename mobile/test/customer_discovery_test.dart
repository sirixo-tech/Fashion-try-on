import 'package:selfx_customer/src/services/customer_catalog_images.dart';
import 'dart:async';
import 'dart:io';
import 'dart:ui' as ui;
import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:selfx_customer/src/auth/customer_controller.dart';
import 'package:selfx_customer/src/experience/customer_discovery.dart';
import 'package:selfx_customer/src/experience/customer_experience.dart';
import 'package:selfx_customer/src/ui/customer_discovery_catalog.dart';
import 'package:selfx_customer/src/ui/customer_discovery_product.dart';
import 'package:selfx_customer/src/ui/customer_demo_catalog.dart';
import 'package:selfx_customer/src/ui/customer_theme.dart';
import 'fakes.dart';

const product = <String, dynamic>{
  'id': 'product-a',
  'source': 'STORE',
  'name': 'Linen shirt',
  'description': 'Soft linen',
  'audience': 'UNISEX',
  'store': {'id': 'store-a', 'name': 'Linen House'},
  'image': {'url': null},
  'tryOnAvailable': true,
  'price': {
    'amountCents': 120000,
    'maximumAmountCents': 150000,
    'currency': 'INR',
  },
};

void main() {
  setUpAll(() async {
    if (!const bool.fromEnvironment('SELFX_DISCOVERY_REVIEW')) return;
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
  Future<CustomerController> auth(FakeCustomerApi api) async {
    final value = CustomerController(
      api: api,
      store: MemorySessionStore(token: 'refresh'),
      identity: FakeIdentity(),
    );
    await value.initialize();
    addTearDown(value.dispose);
    return value;
  }

  test(
    'discovery keeps filters on page requests and deduplicates stable IDs',
    () async {
      final api = FakeCustomerApi();
      final controller = CustomerDiscovery(await auth(api));
      addTearDown(controller.dispose);
      final queries = <Uri>[];
      api.handler = (path, method, body) async {
        if (path == '/discovery/following') return {'storeIds': <String>[]};
        queries.add(Uri.parse(path));
        return {
          'source': 'STORE',
          'data': [product],
          'nextCursor': queries.length == 1 ? 'next' : null,
        };
      };
      await controller.load(audience: 'MEN', search: 'linen');
      await controller.load(more: true);
      expect(controller.products.length, 1);
      expect(queries.last.queryParameters, {
        'audience': 'MEN',
        'search': 'linen',
        'cursor': 'next',
      });
    },
  );
  test(
    'a newer filter wins over an older response and errors never become samples',
    () async {
      final api = FakeCustomerApi();
      final controller = CustomerDiscovery(await auth(api));
      addTearDown(controller.dispose);
      final old = Completer<Json>();
      api.handler = (path, method, body) => path.contains('audience=MEN')
          ? old.future
          : Future.value({'source': 'STORE', 'data': [], 'nextCursor': null});
      final pending = controller.load(audience: 'MEN');
      await controller.load(audience: 'WOMEN');
      old.complete({
        'source': 'STORE',
        'data': [product],
        'nextCursor': null,
      });
      await pending;
      expect(controller.products, isEmpty);
      api.handler = (path, method, body) async => throw Exception('offline');
      await controller.load();
      expect(controller.error, isNotNull);
      expect(controller.source, 'STORE');
    },
  );
  test(
    'discovery product preparation uses personal credits even with a matching QR visit',
    () async {
      final api = FakeCustomerApi();
      final exp = CustomerExperience(await auth(api));
      addTearDown(exp.dispose);
      exp.storeVisit = {
        'id': 'visit',
        'store': {'id': 'store-a'},
        'expiresAt': DateTime.now()
            .add(const Duration(hours: 1))
            .toIso8601String(),
      };
      api.handler = (path, method, body) async => path.endsWith('/demo/PERSON')
          ? {
              'id': 'model-photo',
              'expiresAt': DateTime.now()
                  .add(const Duration(days: 1))
                  .toIso8601String(),
              'url': 'https://images.example.test/model.webp',
            }
          : {'id': 'session', 'payer': 'PERSONAL'};
      await exp.begin(
        storeProduct: product,
        selectedDemoModelId: 'tailored',
        storeSponsored: false,
      );
      final request = api.calls.firstWhere(
        (call) => call.path == '/try-on/sessions',
      );
      expect(request.path, '/try-on/sessions');
      expect(request.body, isEmpty);
      expect(exp.session?['payer'], 'PERSONAL');
      expect(exp.product?['id'], product['id']);
      expect(exp.demoModelId, 'tailored');
      expect(
        api.calls.firstWhere((call) => call.path.endsWith('/demo/PERSON')).body,
        {'id': 'tailored'},
      );
    },
  );
  testWidgets(
    'opens product then Store page, preserves cards and does not create a QR visit',
    (tester) async {
      tester.view.physicalSize = const Size(390, 844);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);
      final api = FakeCustomerApi();
      final customer = await auth(api);
      final exp = CustomerExperience(customer);
      addTearDown(exp.dispose);
      api.handler = (path, method, body) async {
        if (path == '/discovery/products/product-a') {
          return product;
        }
        if (path == '/discovery/following') return {'storeIds': <String>[]};
        if (path == '/discovery/stores/store-a') {
          return {'id': 'store-a', 'name': 'Linen House', 'logoUrl': null};
        }
        return {
          'source': 'STORE',
          'data': [product],
          'nextCursor': null,
        };
      };
      await tester.pumpWidget(
        MaterialApp(
          theme: customerTheme(),
          home: Scaffold(
            body: CustomerDiscoveryCatalog(
              experience: exp,
              onTryOn: (_) async {},
              onTryDemo: (_, _) async {},
              onUploadPerson: (_, _) async {},
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();
      expect(find.text('Linen House'), findsNothing);
      final titleRect = tester.getRect(find.text('Linen shirt'));
      final heartRect = tester.getRect(find.byTooltip('Save garment'));
      expect((titleRect.center.dy - heartRect.center.dy).abs(), lessThan(2));
      await tester.tap(find.text('Linen shirt').first);
      await tester.pumpAndSettle();
      await tester.scrollUntilVisible(
        find.text('Soft linen'),
        150,
        scrollable: find.byType(Scrollable).first,
      );
      await tester.pumpAndSettle();
      expect(find.text('Soft linen'), findsOneWidget);
      expect(find.textContaining('1,200'), findsWidgets);
      await tester.ensureVisible(find.text('Linen House').first);
      await tester.tap(find.text('Linen House').first);
      await tester.pumpAndSettle();
      expect(find.byType(CustomerBrand), findsOneWidget);
      expect(find.text('Linen House'), findsOneWidget);
      expect(find.byIcon(Icons.share_outlined), findsOneWidget);
      final appBar = tester.getRect(find.byType(AppBar));
      final logo = tester.getRect(find.byType(CustomerBrand));
      final share = tester.getRect(find.byIcon(Icons.share_outlined));
      expect(logo.center.dy, inInclusiveRange(appBar.top, appBar.bottom));
      expect((logo.center.dy - share.center.dy).abs(), lessThan(4));
      await tester.pageBack();
      await tester.pumpAndSettle();
      await tester.pageBack();
      await tester.pumpAndSettle();
      expect(find.text('Linen shirt'), findsOneWidget);
      expect(
        api.calls.where(
          (call) =>
              call.path.contains('store-visits') ||
              call.path.contains('try-on/sessions'),
        ),
        isEmpty,
      );
    },
  );
  testWidgets(
    'sample fallback keeps sample details and personal Try-On without inventing a Store',
    (tester) async {
      final api = FakeCustomerApi(), selected = <Json>[];
      final customer = await auth(api);
      final exp = CustomerExperience(customer)
        ..demoModels = [
          {'id': 'tailored', 'name': 'Arjun', 'category': 'MEN'},
        ];
      addTearDown(exp.dispose);
      api.handler = (path, method, body) async => {
        'source': 'DEMO',
        'data': [
          {
            ...product,
            'id': 'navy-overshirt',
            'name': 'Navy Overshirt',
            'source': 'DEMO',
            'store': null,
            'price': null,
            'audience': 'MEN',
          },
        ],
        'nextCursor': null,
      };
      await tester.pumpWidget(
        MaterialApp(
          theme: customerTheme(),
          home: Scaffold(
            body: CustomerDiscoveryCatalog(
              experience: exp,
              onTryOn: (_) async {
                fail('Samples must not enter the Store path');
              },
              onTryDemo: (p, _) async {
                selected.add(p);
              },
              onUploadPerson: (_, _) async {},
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();
      expect(find.text('SelfX Samples'), findsWidgets);
      await tester.ensureVisible(find.text('Try it on'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Try it on'));
      await tester.pumpAndSettle();
      expect(selected.single['id'], 'navy-overshirt');
      await tester.ensureVisible(find.text('Navy Overshirt'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Navy Overshirt'));
      await tester.pumpAndSettle();
      expect(find.byType(CustomerDemoProductScreen), findsOneWidget);
      expect(
        tester
            .widget<CustomerDemoProductScreen>(
              find.byType(CustomerDemoProductScreen),
            )
            .models
            .single['id'],
        'tailored',
      );
    },
  );
  testWidgets(
    'a stale unavailable detail response never displays the product',
    (tester) async {
      final api = FakeCustomerApi();
      final exp = CustomerExperience(await auth(api));
      addTearDown(exp.dispose);
      api.handler = (path, method, body) async => {
        ...product,
        'tryOnAvailable': false,
      };
      await tester.pumpWidget(
        MaterialApp(
          theme: customerTheme(),
          home: CustomerDiscoveryProductScreen(
            experience: exp,
            productId: 'product-a',
            onTryOn: (_) async {
              fail('Must not try unavailable product');
            },
            onStore: (_) {},
          ),
        ),
      );
      await tester.pumpAndSettle();
      expect(find.text('Linen shirt'), findsNothing);
      expect(find.text('Try it on'), findsNothing);
      expect(
        find.text('This product is currently unavailable for Try-On.'),
        findsOneWidget,
      );
    },
  );
  testWidgets('narrow RTL and larger text keep discovery controls accessible', (
    tester,
  ) async {
    tester.view.physicalSize = const Size(320, 700);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
    final api = FakeCustomerApi();
    final exp = CustomerExperience(await auth(api));
    addTearDown(exp.dispose);
    api.handler = (path, method, body) async => {
      'source': 'STORE',
      'data': [
        product,
        {
          ...product,
          'id': 'hidden',
          'name': 'Hidden product',
          'tryOnAvailable': false,
        },
      ],
      'nextCursor': null,
    };
    await tester.pumpWidget(
      MaterialApp(
        theme: customerTheme(),
        home: MediaQuery(
          data: const MediaQueryData(textScaler: TextScaler.linear(1.8)),
          child: Directionality(
            textDirection: TextDirection.rtl,
            child: Scaffold(
              body: CustomerDiscoveryCatalog(
                experience: exp,
                onTryOn: (_) async {},
                onTryDemo: (_, _) async {},
                onUploadPerson: (_, _) async {},
              ),
            ),
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();
    await tester.scrollUntilVisible(
      find.text('Try it on'),
      150,
      scrollable: find.byType(Scrollable).first,
    );
    await tester.pumpAndSettle();
    expect(tester.takeException(), isNull);
    expect(find.text('Hidden product'), findsNothing);
    expect(find.text('Try-On unavailable'), findsNothing);
    final button = tester.widget<OutlinedButton>(
      find.widgetWithText(OutlinedButton, 'Try it on'),
    );
    expect(button.onPressed, isNotNull);
    expect(button.style!.foregroundColor!.resolve({}), CustomerColors.orange);
    expect(
      find.widgetWithIcon(OutlinedButton, Icons.checkroom_outlined),
      findsOneWidget,
    );
  });
  testWidgets('renders discovery feed, details and Store review images', (
    tester,
  ) async {
    if (!const bool.fromEnvironment('SELFX_DISCOVERY_REVIEW')) return;
    tester.view.physicalSize = const Size(390, 844);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
    final api = FakeCustomerApi();
    final exp = CustomerExperience(await auth(api))
      ..demoModels = [
        {'id': 'tailored', 'name': 'Arjun', 'category': 'MEN'},
        {'id': 'kabir', 'name': 'Kabir', 'category': 'MEN'},
      ];
    addTearDown(exp.dispose);
    final boundary = GlobalKey();
    final reviewRtl = ValueNotifier(false);
    addTearDown(reviewRtl.dispose);
    final imageBytes = File(
      'assets/editorial/navy-overshirt.webp',
    ).readAsBytesSync();
    final originalImages = CustomerCatalogImages.instance;
    CustomerCatalogImages.instance = CustomerCatalogImages(
      download: (_) async => imageBytes,
      read: (_) async => null,
      write: (_, _) async {},
    );
    addTearDown(() => CustomerCatalogImages.instance = originalImages);
    debugNetworkImageHttpClientProvider = () => _ImageClient(imageBytes);
    addTearDown(() => debugNetworkImageHttpClientProvider = null);
    final reviewProduct = {
      ...product,
      'image': {'url': 'https://images.example.com/shirt.webp'},
    };
    Future<void> capture(String name) async {
      await tester.runAsync(() async {
        await CustomerCatalogImages.instance.load(reviewProduct);
      });
      await tester.pumpAndSettle();
      await tester.runAsync(() async {
        final result =
            await (boundary.currentContext!.findRenderObject()!
                    as RenderRepaintBoundary)
                .toImage(pixelRatio: 1.5);
        final bytes = await result.toByteData(format: ui.ImageByteFormat.png);
        final file = File('../tmp/customer-discovery-review/$name.png');
        await file.parent.create(recursive: true);
        await file.writeAsBytes(bytes!.buffer.asUint8List());
        result.dispose();
      });
    }

    api.handler = (path, method, body) async {
      if (path == '/discovery/following') return {'storeIds': <String>[]};
      if (path.endsWith('/follow')) return {'following': method == 'PUT'};
      if (path == '/discovery/products/product-a') {
        return reviewProduct;
      }
      if (path == '/discovery/stores/store-a') {
        return {'id': 'store-a', 'name': 'Linen House', 'logoUrl': null};
      }
      if (Uri.parse(path).queryParameters['storeId'] == 'store-a') {
        return {
          'source': 'STORE',
          'data': [reviewProduct],
          'nextCursor': null,
        };
      }
      return {
        'source': 'STORE',
        'data': [
          reviewProduct,
          {
            ...reviewProduct,
            'id': 'product-b',
            'name': 'Cotton jacket',
            'store': {'id': 'store-b', 'name': 'Studio Cotton'},
          },
        ],
        'nextCursor': null,
      };
    };
    await tester.pumpWidget(
      RepaintBoundary(
        key: boundary,
        child: MaterialApp(
          debugShowCheckedModeBanner: false,
          theme: customerTheme(),
          builder: (context, child) => ValueListenableBuilder<bool>(
            valueListenable: reviewRtl,
            builder: (_, rtl, _) => MediaQuery(
              data: MediaQuery.of(
                context,
              ).copyWith(textScaler: TextScaler.linear(rtl ? 1.8 : 1)),
              child: Directionality(
                textDirection: rtl ? TextDirection.rtl : TextDirection.ltr,
                child: ColoredBox(color: CustomerColors.canvas, child: child!),
              ),
            ),
          ),
          home: Scaffold(
            appBar: AppBar(title: const CustomerBrand(compact: true)),
            body: CustomerDiscoveryCatalog(
              experience: exp,
              onTryOn: (_) async {},
              onTryDemo: (_, _) async {},
              onUploadPerson: (_, _) async {},
            ),
          ),
        ),
      ),
    );
    await capture('feed');
    await tester.tap(find.text('Linen shirt'));
    await tester.pumpAndSettle();
    await tester.drag(
      find.byKey(const ValueKey('demo-product-details')),
      const Offset(0, -220),
    );
    await capture('product');
    await tester.scrollUntilVisible(
      find.text('Choose a model'),
      150,
      scrollable: find.byType(Scrollable).first,
    );
    await tester.pumpAndSettle();
    await capture('product-models');
    tester.view.physicalSize = const Size(320, 844);
    reviewRtl.value = true;
    await tester.pumpAndSettle();
    await capture('product-models-rtl');
    expect(tester.takeException(), isNull);
    tester.view.physicalSize = const Size(390, 844);
    reviewRtl.value = false;
    await tester.pumpAndSettle();
    await tester.ensureVisible(find.text('Follow'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Follow'));
    await tester.pumpAndSettle();
    expect(find.text('Following'), findsOneWidget);
    await tester.ensureVisible(find.text('Linen House'));
    await tester.tap(find.text('Linen House'));
    await capture('store');
    expect(find.text('Following'), findsOneWidget);
    debugNetworkImageHttpClientProvider = null;
  });
}

// Serve a bundled garment only in the opt-in render review, without networking.
class _ImageClient implements HttpClient {
  final List<int> bytes;
  _ImageClient(this.bytes);
  @override
  Future<HttpClientRequest> getUrl(Uri url) async => _ImageRequest(bytes);
  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class _ImageRequest implements HttpClientRequest {
  final List<int> bytes;
  _ImageRequest(this.bytes);
  @override
  Future<HttpClientResponse> close() async => _ImageResponse(bytes);
  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class _ImageResponse extends Stream<List<int>> implements HttpClientResponse {
  final List<int> bytes;
  _ImageResponse(this.bytes);
  @override
  int get statusCode => 200;
  @override
  int get contentLength => bytes.length;
  @override
  HttpClientResponseCompressionState get compressionState =>
      HttpClientResponseCompressionState.notCompressed;
  @override
  StreamSubscription<List<int>> listen(
    void Function(List<int>)? onData, {
    Function? onError,
    void Function()? onDone,
    bool? cancelOnError,
  }) => Stream.value(bytes).listen(
    onData,
    onError: onError,
    onDone: onDone,
    cancelOnError: cancelOnError,
  );
  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}
