import 'dart:io';
import 'dart:typed_data';
import 'package:path_provider/path_provider.dart';
import 'package:path/path.dart' as path;

Future<Directory> _directory() async => Directory(
  path.join((await getTemporaryDirectory()).path, 'selfx-catalog-v1'),
).create(recursive: true);
Future<Uint8List?> readCatalogImage(String key) async {
  try {
    final file = File(path.join((await _directory()).path, key));
    final stat = await file.stat();
    if (stat.type != FileSystemEntityType.file) return null;
    if (DateTime.now().difference(stat.modified).inDays >= 7 ||
        stat.size > 16 * 1024 * 1024) {
      await file.delete();
      return null;
    }
    final bytes = await file.readAsBytes();
    await file.setLastModified(DateTime.now());
    return bytes;
  } catch (_) {
    return null;
  }
}

Future<void> removeCatalogImage(String key) async {
  try {
    await File(path.join((await _directory()).path, key)).delete();
  } catch (_) {}
}

Future<void> writeCatalogImage(String key, Uint8List bytes) async {
  try {
    final directory = await _directory();
    await File(
      path.join(directory.path, key),
    ).writeAsBytes(bytes, flush: false);
    final entries = <({File file, FileStat stat})>[];
    await for (final entity in directory.list()) {
      if (entity is File) {
        entries.add((file: entity, stat: await entity.stat()));
      }
    }
    entries.sort((a, b) => b.stat.modified.compareTo(a.stat.modified));
    var total = 0;
    for (var i = 0; i < entries.length; i++) {
      final item = entries[i];
      total += item.stat.size;
      if (i >= 160 ||
          total > 64 * 1024 * 1024 ||
          DateTime.now().difference(item.stat.modified).inDays >= 7) {
        await item.file.delete();
      }
    }
  } catch (_) {
    /* Disk caching is optional, including on low-storage devices. */
  }
}
