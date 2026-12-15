import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';

abstract final class CustomerStoreLinks {
  static final pending = ValueNotifier<String?>(null);
  static String? parse(String route) {
    final uri = Uri.tryParse(route);
    if (uri == null ||
        uri.hasQuery ||
        uri.hasFragment ||
        uri.userInfo.isNotEmpty) {
      return null;
    }
    if (uri.hasScheme &&
        (uri.scheme != 'selfx' || uri.host != 'app' || uri.hasPort)) {
      return null;
    }
    if (!uri.hasScheme && uri.hasAuthority) return null;
    final parts = uri.pathSegments;
    if (parts.length != 2 || parts.first != 'stores') return null;
    return RegExp(
          r'^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$',
        ).hasMatch(parts[1])
        ? parts[1]
        : null;
  }

  static bool accept(String route) {
    final id = parse(route);
    if (id == null) return false;
    pending.value = id;
    return true;
  }

  static Future<void> share(String id, String name) async {
    final url = 'selfx://app/stores/$id';
    if (parse(url) == null) throw ArgumentError('Invalid Store');
    if (kIsWeb) {
      await Clipboard.setData(ClipboardData(text: '$name\n$url'));
    } else {
      await const MethodChannel(
        'com.selfx.customer/sharing',
      ).invokeMethod<void>('shareStore', {'url': url, 'name': name});
    }
  }
}
