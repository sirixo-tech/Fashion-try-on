import 'package:flutter/foundation.dart';
import '../auth/customer_controller.dart';
import 'customer_experience.dart';

/// A paged browsing snapshot. It never creates a visit or a Try-On session.
class CustomerDiscovery extends ChangeNotifier {
  final CustomerController auth;
  final String? storeId;
  List<Json> products = [];
  String audience = 'ALL', search = '', source = 'STORE';
  String sort = 'RECOMMENDED';
  String? nextCursor, error;
  bool loading = false, loaded = false;
  int _request = 0;
  bool _disposed = false;
  late String? _owner;

  CustomerDiscovery(this.auth, {this.storeId}) {
    _owner = auth.profile?.id;
    auth.addListener(_authChanged);
  }
  void _authChanged() {
    if (auth.stage != CustomerStage.ready || auth.profile?.id != _owner) {
      _owner = auth.profile?.id;
      ++_request;
      products = [];
      nextCursor = error = null;
      loaded = loading = false;
      if (!_disposed) notifyListeners();
    }
  }

  Future<void> load({
    String? audience,
    String? search,
    String? sort,
    bool more = false,
  }) async {
    if (_disposed || (more && (loading || nextCursor == null))) return;
    this.audience = audience ?? this.audience;
    this.search = search?.trim() ?? this.search;
    this.sort = sort ?? this.sort;
    final request = ++_request;
    if (!more) {
      products = [];
      nextCursor = null;
    }
    loading = true;
    error = null;
    notifyListeners();
    try {
      final query = Uri(
        queryParameters: {
          'audience': this.audience,
          if (this.search.isNotEmpty) 'search': this.search,
          'storeId': ?storeId,
          if (this.sort != 'RECOMMENDED') 'sort': this.sort,
          if (more) 'cursor': nextCursor!,
        },
      ).query;
      final data = await auth.authorized('/discovery/products?$query');
      if (_disposed || request != _request) return;
      final incoming = (data['data'] as List).cast<Json>().where(
        (product) => product['tryOnAvailable'] == true,
      );
      final combined = <String, Json>{
        if (more)
          for (final product in products) product['id'] as String: product,
        for (final product in incoming) product['id'] as String: product,
      };
      products = combined.values.toList();
      source = data['source'] as String;
      nextCursor = data['nextCursor'] as String?;
      loaded = true;
    } catch (e) {
      if (!_disposed && request == _request) {
        error = CustomerExperience.message(e);
      }
    } finally {
      if (!_disposed && request == _request) {
        loading = false;
        notifyListeners();
      }
    }
  }

  @override
  void dispose() {
    _disposed = true;
    ++_request;
    auth.removeListener(_authChanged);
    super.dispose();
  }
}
