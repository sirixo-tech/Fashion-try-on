import 'dart:async';
import 'package:flutter_test/flutter_test.dart';
import 'package:flutter/services.dart';
import 'package:selfx_customer/src/services/customer_catalog_images.dart';
import 'package:selfx_customer/src/services/customer_branding.dart';
import 'package:selfx_customer/src/services/customer_store_links.dart';
import 'fakes.dart';

Map<String, dynamic> product(
  String id, {
  String version = 'v1',
  String url = 'https://assets.test/image?signature=one',
}) => {
  'id': id,
  'source': 'STORE',
  'image': {'url': url, 'version': version},
};
CustomerCatalogImages cache(
  Future<Uint8List> Function(String) download, {
  int maxBytes = 24,
}) => CustomerCatalogImages(
  download: download,
  read: (_) async => null,
  write: (_, _) async {},
  maxBytes: maxBytes,
);
void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  test(
    'rotating signed URLs share a cache identity, replacement images do not',
    () async {
      var downloads = 0;
      final images = cache((_) async {
        downloads++;
        return Uint8List.fromList([1, 2]);
      });
      final first = await images.load(product('one'));
      final second = await images.load(
        product('one', url: 'https://assets.test/image?signature=two'),
      );
      expect(identical(first, second), isTrue);
      expect(downloads, 1);
      await images.load(product('one', version: 'v2'));
      expect(downloads, 2);
      expect(
        CustomerCatalogImages.key({'id': 'person', 'source': 'DEMO'}),
        isNull,
      );
    },
  );
  test(
    'deduplicates concurrent downloads and limits download concurrency to three',
    () async {
      final gates = List.generate(7, (_) => Completer<Uint8List>());
      var active = 0, peak = 0, calls = 0;
      final images = cache((_) async {
        final gate = gates[calls++];
        active++;
        if (active > peak) peak = active;
        final bytes = await gate.future;
        active--;
        return bytes;
      });
      final duplicate = images.load(product('0'));
      final futures = [for (var i = 0; i < 7; i++) images.load(product('$i'))];
      await Future<void>.delayed(Duration.zero);
      expect(calls, 3);
      gates[0].complete(Uint8List.fromList([1]));
      await Future<void>.delayed(Duration.zero);
      expect(calls, 4);
      for (var i = 1; i < 7; i++) {
        gates[i].complete(Uint8List.fromList([i]));
      }
      await Future.wait([...futures, duplicate]);
      expect(calls, 7);
      expect(peak, 3);
    },
  );
  test(
    'evicts the least recently used bytes and retries failed downloads',
    () async {
      var fail = true, calls = 0;
      final images = cache((_) async {
        calls++;
        if (fail) throw StateError('offline');
        return Uint8List.fromList([1, 2]);
      }, maxBytes: 4);
      await expectLater(images.load(product('one')), throwsStateError);
      fail = false;
      await images.load(product('one'));
      await images.load(product('two'));
      images.peek(product('one'));
      await images.load(product('three'));
      expect(images.peek(product('one')), isNotNull);
      expect(images.peek(product('two')), isNull);
      expect(calls, 4);
    },
  );
  test('reuses disk bytes without another download', () async {
    var downloads = 0;
    final images = CustomerCatalogImages(
      download: (_) async {
        downloads++;
        return Uint8List(0);
      },
      read: (_) async => Uint8List.fromList([3]),
      write: (_, _) async {},
    );
    expect(await images.load(product('one')), [3]);
    expect(downloads, 0);
  });
  test(
    'Store links reject unrelated or malformed routes and queue a valid Store',
    () {
      const id = '12345678-1234-4234-8234-123456789abc';
      expect(CustomerStoreLinks.parse('selfx://app/stores/$id'), id);
      expect(CustomerStoreLinks.parse('/stores/$id'), id);
      for (final route in [
        'https://evil.test/stores/$id',
        'selfx://other/stores/$id',
        'selfx://app/stores/$id?qr=1',
        'selfx://app/stores/no',
        'selfx://app/stores/$id/extra',
      ]) {
        expect(CustomerStoreLinks.parse(route), isNull);
      }
      CustomerStoreLinks.accept('selfx://app/stores/$id');
      expect(CustomerStoreLinks.pending.value, id);
      CustomerStoreLinks.pending.value = null;
    },
  );
  test('native Store sharing uses the Store link channel', () async {
    MethodCall? received;
    const channel = MethodChannel('com.selfx.customer/sharing');
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
        .setMockMethodCallHandler(channel, (call) async {
          received = call;
          return null;
        });
    addTearDown(
      () => TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
          .setMockMethodCallHandler(channel, null),
    );
    await CustomerStoreLinks.share(
      '12345678-1234-4234-8234-123456789abc',
      'Store',
    );
    expect(received?.method, 'shareStore');
    expect(
      (received?.arguments as Map)['url'],
      'selfx://app/stores/12345678-1234-4234-8234-123456789abc',
    );
  });
  test(
    'default branding loads without authentication and retains fallback on connection errors',
    () async {
      final api = FakeCustomerApi();
      api.handler = (path, method, body) async {
        expect(path, '/app/branding');
        expect(method, 'GET');
        return {'platformLogoUrl': 'https://assets.test/logo.webp'};
      };
      await CustomerBranding.refresh(api);
      expect(CustomerBranding.logo.value, 'https://assets.test/logo.webp');
      api.handler = (_, _, _) async => throw StateError('offline');
      await CustomerBranding.refresh(api);
      expect(CustomerBranding.logo.value, isNotNull);
      api.handler = (_, _, _) async => {'platformLogoUrl': null};
      await CustomerBranding.refresh(api);
      expect(CustomerBranding.logo.value, isNull);
    },
  );
}
