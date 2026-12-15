import 'dart:async';
import 'dart:collection';
import 'dart:typed_data';
import 'package:http/http.dart' as http;
import 'package:uuid/uuid.dart';
import 'catalog_image_disk.dart';

/// Bounded cache for public catalog garments only, keyed independently of signed URLs.
class CustomerCatalogImages {
  static CustomerCatalogImages instance = CustomerCatalogImages();
  final Future<Uint8List> Function(String) download;
  final Future<Uint8List?> Function(String) read;
  final Future<void> Function(String, Uint8List) write;
  final int maxBytes;
  final _memory = <String, Uint8List>{};
  final _pending = <String, Future<Uint8List>>{};
  final _waiting = Queue<Completer<void>>();
  int _bytes = 0, _active = 0;
  CustomerCatalogImages({
    Future<Uint8List> Function(String)? download,
    this.read = readCatalogImage,
    this.write = writeCatalogImage,
    this.maxBytes = 24 * 1024 * 1024,
  }) : download = download ?? _download;
  static String? key(Map<String, dynamic> product) {
    final image = product['image'] as Map<String, dynamic>?;
    if (product['source'] != 'STORE' || image?['url'] is! String) return null;
    return const Uuid().v5(
      Namespace.url.value,
      '${product['id']}|${image?['version'] ?? image?['url']}',
    );
  }

  Uint8List? peek(Map<String, dynamic> product) {
    final id = key(product), value = _memory.remove(id);
    if (id != null && value != null) _memory[id] = value;
    return value;
  }

  Future<Uint8List> load(Map<String, dynamic> product) {
    final id = key(product);
    if (id == null) return Future.error(StateError('No catalog image'));
    final hit = peek(product);
    if (hit != null) return Future.value(hit);
    return _pending.putIfAbsent(
      id,
      () =>
          _load(
            id,
            (product['image'] as Map<String, dynamic>)['url'] as String,
          ).whenComplete(() {
            _pending.remove(id);
          }),
    );
  }

  Future<Uint8List> _load(String id, String url) async {
    if (_active >= 3) {
      final slot = Completer<void>();
      _waiting.add(slot);
      await slot.future;
    } else {
      _active++;
    }
    try {
      final cached = await read(id);
      final bytes = cached ?? await download(url);
      if (bytes.isEmpty || bytes.length > 16 * 1024 * 1024) {
        throw StateError('Invalid catalog image size');
      }
      if (bytes.length <= maxBytes) {
        _memory[id] = bytes;
        _bytes += bytes.length;
        while (_bytes > maxBytes || _memory.length > 64) {
          _bytes -= _memory.remove(_memory.keys.first)!.length;
        }
      }
      if (cached == null) await write(id, bytes);
      return bytes;
    } finally {
      if (_waiting.isNotEmpty) {
        _waiting.removeFirst().complete();
      } else {
        _active--;
      }
    }
  }

  Future<void> evict(Map<String, dynamic> product) async {
    final id = key(product);
    if (id == null) return;
    final old = _memory.remove(id);
    if (old != null) _bytes -= old.length;
    await removeCatalogImage(id);
  }

  Future<void> prefetch(Map<String, dynamic> product) async {
    if (key(product) == null || _pending.length >= 6) return;
    try {
      await load(product);
    } catch (_) {}
  }

  static Future<Uint8List> _download(String raw) async {
    final uri = Uri.parse(raw);
    if (!['https', 'http'].contains(uri.scheme) ||
        uri.host.isEmpty ||
        uri.userInfo.isNotEmpty) {
      throw StateError('Invalid image URL');
    }
    final client = http.Client();
    try {
      return await (() async {
        final response = await client.send(http.Request('GET', uri));
        if (response.statusCode != 200 ||
            (response.contentLength ?? 0) > 16 * 1024 * 1024) {
          throw StateError('Catalog image unavailable');
        }
        final bytes = BytesBuilder(copy: false);
        var length = 0;
        await for (final chunk in response.stream) {
          length += chunk.length;
          if (length > 16 * 1024 * 1024) {
            throw StateError('Catalog image too large');
          }
          bytes.add(chunk);
        }
        return bytes.takeBytes();
      })().timeout(const Duration(seconds: 25));
    } finally {
      client.close();
    }
  }
}
