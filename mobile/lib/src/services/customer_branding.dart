import 'package:flutter/foundation.dart';
import '../auth/customer_api.dart';

/// Runtime UI branding; app icons and launch screens remain bundled assets.
abstract final class CustomerBranding {
  static final logo = ValueNotifier<String?>(null);
  static int _request = 0;
  static Future<void> refresh(CustomerApi api) async {
    final request = ++_request;
    try {
      final data = await api.request('/app/branding', method: 'GET');
      if (request == _request) logo.value = data['platformLogoUrl'] as String?;
    } catch (_) {
      /* Keep the last logo during a temporary connection failure. */
    }
  }
}
