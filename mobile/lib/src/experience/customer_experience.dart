import 'dart:async';
import 'package:flutter/foundation.dart';
import 'package:flutter/painting.dart';
import 'package:http/http.dart' as http;
import 'package:uuid/uuid.dart';
import '../auth/customer_api.dart';
import '../auth/customer_controller.dart';

typedef Json = Map<String, dynamic>;

class CustomerPhoto {
  final String id, url;
  final DateTime expiresAt;
  CustomerPhoto.fromJson(Json data)
    : id = data['id'] as String,
      url = data['url'] as String,
      expiresAt = DateTime.parse(data['expiresAt'] as String);
}

class CustomerLook {
  final String id, runId, name, payer;
  final String? productBarcode, storeName, storeProductId;
  final int? priceAmountCents;
  final int? priceMaximumAmountCents;
  final String? priceCurrency;
  final bool nameIsDefault;
  final DateTime expiresAt;
  final CustomerPhoto result;
  final CustomerPhoto? person, outfit;
  CustomerLook.fromJson(Json data)
    : id = data['id'] as String,
      runId = data['runId'] as String,
      name = data['name'] as String? ?? 'Your look',
      nameIsDefault = data['nameIsDefault'] == true || data['name'] == null,
      productBarcode = data['productBarcode'] as String?,
      storeProductId = data['storeProductId'] as String?,
      storeName = data['storeName'] as String?,
      payer = data['payer'] as String,
      priceAmountCents = (data['priceAmountCents'] as num?)?.toInt(),
      priceMaximumAmountCents = (data['priceMaximumAmountCents'] as num?)
          ?.toInt(),
      priceCurrency = data['priceCurrency'] as String?,
      expiresAt = DateTime.parse(data['expiresAt'] as String),
      result = CustomerPhoto.fromJson(data['result'] as Json),
      person = data['person'] is Json
          ? CustomerPhoto.fromJson(data['person'] as Json)
          : null,
      outfit = data['outfit'] is Json
          ? CustomerPhoto.fromJson(data['outfit'] as Json)
          : null;
}

class _CachedCustomerAssetImage {
  final Uint8List bytes;
  final DateTime expiresAt, cachedAt;
  const _CachedCustomerAssetImage({
    required this.bytes,
    required this.expiresAt,
    required this.cachedAt,
  });
}

/// This controller holds only the current signed-in customer's ephemeral state.
/// The API owns credit admission, payer selection, consent and image retention.
class CustomerExperience extends ChangeNotifier {
  static const _assetImageCacheLimit = 16 * 1024 * 1024;
  static const _assetImageCacheMaxAge = Duration(minutes: 10);
  final CustomerController auth;
  final _assetImageCache = <String, _CachedCustomerAssetImage>{};
  final _assetImagePreloads = <String, Future<void>>{};
  int _assetImageCacheBytes = 0;
  Json? summary, session, run, storeVisit;
  CustomerPhoto? person, outfit;
  Uint8List? personPreview, outfitPreview;
  Json? product;
  Json? demoProduct;
  List<Json> demoProducts = [], demoModels = [];
  bool demoLoading = false;
  String? demoError, demoModelId;
  List<CustomerLook> looks = [];
  int photoDeletionRevision = 0;
  List<Json> savedGarments = [];
  bool savedGarmentsLoading = false;
  final _savingGarments = <String>{};
  int _savedGarmentRevision = 0;
  final followedStoreIds = <String>{};
  final _followingStores = <String>{};
  bool followingLoading = false, followingLoaded = false;
  String? followingError;
  int _followingRevision = 0;
  List<Json> products = [];
  bool loading = true,
      busy = false,
      savedLoading = false,
      productsLoading = false;
  bool hasMoreLooks = false, hasMoreProducts = false;
  int savedPage = 0, productPage = 0;
  Future<void>? _pendingSavedLoad;
  String? error, pollError, productsError;
  String? avatarError;
  bool usingAvatar = false;
  String? _requestId;
  String? _owner;
  int _epoch = 0;
  bool _disposed = false;
  Timer? _poll;
  Timer? _storeVisitExpiryTimer;
  bool _polling = false;
  CustomerExperience(this.auth) {
    _owner = auth.profile?.id;
    auth.addListener(_authChanged);
  }
  int? get remaining =>
      summary?['personalCreditsRemaining'] as int? ??
      (summary?['trial'] as Map?)?['remaining'] as int?;
  bool get available => summary?['generationAvailable'] == true;
  bool get hasActiveStoreVisit {
    final expiresAt = DateTime.tryParse(
      storeVisit?['expiresAt'] as String? ?? '',
    );
    return storeVisit != null &&
        expiresAt != null &&
        expiresAt.isAfter(DateTime.now());
  }

  bool hasActiveStoreVisitFor(String storeId) =>
      hasActiveStoreVisit && (storeVisit?['store'] as Map?)?['id'] == storeId;
  bool get storeMode => hasActiveStoreVisit;
  bool get storeSponsoredSession => session?['payer'] == 'STORE';
  bool get storeProductMode => storeMode || storeSponsoredSession;
  bool get generating =>
      run != null && !['COMPLETED', 'FAILED'].contains(run!['status']);
  bool get hasUncertainRequest => _requestId != null && run == null;
  bool get canGenerate =>
      available &&
      !busy &&
      !generating &&
      person != null &&
      (product != null
          ? storeSponsoredSession
                ? hasActiveStoreVisit
                : (remaining ?? 0) > 0
          : !storeSponsoredSession && outfit != null && (remaining ?? 0) > 0);

  Uint8List? cachedAssetImage(CustomerPhoto photo) {
    final entry = _assetImageCache.remove(photo.id);
    if (entry == null) return null;
    if (!entry.expiresAt.isAfter(DateTime.now()) ||
        DateTime.now().difference(entry.cachedAt) > _assetImageCacheMaxAge) {
      _assetImageCacheBytes -= entry.bytes.lengthInBytes;
      PaintingBinding.instance.imageCache.evict(MemoryImage(entry.bytes));
      return null;
    }
    _assetImageCache[photo.id] = entry;
    return entry.bytes;
  }

  void cacheAssetImage(CustomerPhoto photo, Uint8List bytes) {
    removeCachedAssetImage(photo.id);
    if (bytes.isEmpty ||
        bytes.lengthInBytes > _assetImageCacheLimit ||
        !photo.expiresAt.isAfter(DateTime.now())) {
      return;
    }
    while (_assetImageCache.isNotEmpty &&
        _assetImageCacheBytes + bytes.lengthInBytes > _assetImageCacheLimit) {
      _removeCachedAssetImage(_assetImageCache.keys.first);
    }
    _assetImageCache[photo.id] = _CachedCustomerAssetImage(
      bytes: bytes,
      expiresAt: photo.expiresAt,
      cachedAt: DateTime.now(),
    );
    _assetImageCacheBytes += bytes.lengthInBytes;
  }

  void removeCachedAssetImage(String id) => _removeCachedAssetImage(id);

  void _removeCachedAssetImage(String id) {
    final entry = _assetImageCache.remove(id);
    if (entry == null) return;
    _assetImageCacheBytes -= entry.bytes.lengthInBytes;
    PaintingBinding.instance.imageCache.evict(MemoryImage(entry.bytes));
  }

  void _clearAssetImageCache() {
    for (final entry in _assetImageCache.values) {
      PaintingBinding.instance.imageCache.evict(MemoryImage(entry.bytes));
    }
    _assetImageCache.clear();
    _assetImageCacheBytes = 0;
  }

  Future<void> preloadRecentLookImages({int limit = 3}) async {
    final epoch = _epoch;
    for (final look in looks.take(limit)) {
      if (!_valid(epoch)) return;
      await _preloadAssetImage(look.result, epoch);
    }
  }

  Future<void> preloadTryOnImages() async {
    final epoch = _epoch;
    for (final photo in [person, outfit].whereType<CustomerPhoto>()) {
      if (!_valid(epoch)) return;
      await _preloadAssetImage(photo, epoch);
    }
  }

  Future<void> _preloadAssetImage(CustomerPhoto photo, int epoch) async {
    if (!_valid(epoch) || !photo.expiresAt.isAfter(DateTime.now())) return;
    if (cachedAssetImage(photo) != null) return;
    final existing = _assetImagePreloads[photo.id];
    if (existing != null) return existing;
    final pending = _fetchAndCacheAssetImage(photo, epoch);
    _assetImagePreloads[photo.id] = pending;
    try {
      await pending;
    } finally {
      if (identical(_assetImagePreloads[photo.id], pending)) {
        _assetImagePreloads.remove(photo.id);
      }
    }
  }

  Future<Uint8List?> waitForPreloadedAssetImage(CustomerPhoto photo) async {
    final pending = _assetImagePreloads[photo.id];
    if (pending == null) return null;
    await pending;
    return cachedAssetImage(photo);
  }

  Future<void> _fetchAndCacheAssetImage(CustomerPhoto photo, int epoch) async {
    try {
      final data = await auth.authorized('/try-on/assets/${photo.id}');
      final url = data['url'] as String;
      final response = await http
          .get(Uri.parse(url))
          .timeout(const Duration(seconds: 30));
      if (response.statusCode < 200 || response.statusCode >= 300) return;
      if (!_valid(epoch) || response.bodyBytes.isEmpty) return;
      cacheAssetImage(photo, response.bodyBytes);
    } catch (_) {
      // Preloading is opportunistic; the normal image widget can retry later.
    }
  }

  bool _valid(int epoch) =>
      !_disposed &&
      epoch == _epoch &&
      auth.stage == CustomerStage.ready &&
      auth.profile?.id == _owner;
  void _notify() {
    if (!_disposed) notifyListeners();
  }

  void _authChanged() {
    if (auth.stage != CustomerStage.ready || auth.profile?.id != _owner) {
      ++_epoch;
      _clearAssetImageCache();
      _assetImagePreloads.clear();
      _poll?.cancel();
      _storeVisitExpiryTimer?.cancel();
      _owner = auth.profile?.id;
      summary = session = run = storeVisit = product = null;
      person = outfit = null;
      personPreview = outfitPreview = null;
      looks = [];
      savedLoading = false;
      _pendingSavedLoad = null;
      savedGarments = [];
      _savingGarments.clear();
      ++_savedGarmentRevision;
      followedStoreIds.clear();
      _followingStores.clear();
      ++_followingRevision;
      followingLoading = followingLoaded = false;
      followingError = null;
      products = [];
      demoProducts = demoModels = [];
      demoProduct = null;
      demoModelId = null;
      demoLoading = false;
      demoError = null;
      usingAvatar = false;
      avatarError = null;
      _requestId = null;
      _notify();
    }
  }

  static String message(Object e) => e is CustomerApiException
      ? e.message
      : 'Unable to complete that. Please try again.';

  Future<void> refresh() async {
    final epoch = _epoch;
    loading = summary == null;
    error = null;
    _notify();
    try {
      final data = await auth.authorized('/experience');
      if (_valid(epoch)) {
        summary = data;
        if (run == null && data['pendingRunId'] is String) {
          final pending = await auth.authorized(
            '/try-on/runs/${data['pendingRunId']}',
          );
          if (_valid(epoch) && run == null) {
            run = pending;
            session = {'id': pending['sessionId']};
            _schedule();
          }
        }
      }
    } catch (e) {
      if (_valid(epoch)) error = message(e);
    } finally {
      if (_valid(epoch)) {
        loading = false;
        _notify();
      }
    }
  }

  Future<void> loadDemoCatalog() async {
    if (demoLoading) return;
    final epoch = _epoch;
    demoLoading = true;
    demoError = null;
    _notify();
    try {
      final data = await auth.authorized('/demo-catalog');
      if (!_valid(epoch)) return;
      demoProducts = (data['products'] as List).cast<Json>();
      demoModels = (data['models'] as List).cast<Json>();
    } catch (e) {
      if (_valid(epoch)) demoError = message(e);
    } finally {
      if (_valid(epoch)) {
        demoLoading = false;
        _notify();
      }
    }
  }

  bool isGarmentSaved(String source, String id) =>
      savedGarments.any((item) => item['source'] == source && item['id'] == id);
  bool isGarmentSaving(String source, String id) =>
      _savingGarments.contains('$source:$id');

  Future<void> loadSavedGarments() async {
    if (savedGarmentsLoading) return;
    final epoch = _epoch;
    final revision = _savedGarmentRevision;
    savedGarmentsLoading = true;
    _notify();
    try {
      final data = await auth.authorized('/saved-garments');
      if (_valid(epoch) && revision == _savedGarmentRevision) {
        savedGarments = (data['items'] as List)
            .cast<Json>()
            .where(
              (item) =>
                  item['product'] is Json &&
                  ((item['product'] as Json)['tryOnAvailable'] == true ||
                      item['source'] == 'DEMO'),
            )
            .toList();
      }
    } finally {
      if (_valid(epoch)) {
        savedGarmentsLoading = false;
        _notify();
      }
    }
  }

  Future<void> toggleSavedGarment(
    String source,
    String id, {
    Json? selectedProduct,
  }) async {
    final key = '$source:$id';
    if (!_savingGarments.add(key)) return;
    final epoch = _epoch;
    ++_savedGarmentRevision;
    final alreadySaved = isGarmentSaved(source, id);
    _notify();
    try {
      final result = await auth.authorized(
        alreadySaved ? '/saved-garments/$source/$id' : '/saved-garments',
        method: alreadySaved ? 'DELETE' : 'POST',
        body: alreadySaved ? null : {'source': source, 'id': id},
      );
      if (!_valid(epoch)) return;
      savedGarments.removeWhere(
        (item) => item['source'] == source && item['id'] == id,
      );
      if (!alreadySaved) {
        final catalog = source == 'DEMO' ? demoProducts : products;
        savedGarments.insert(
          0,
          result['item'] as Json? ??
              {
                'source': source,
                'id': id,
                'product':
                    selectedProduct ??
                    catalog.where((item) => item['id'] == id).firstOrNull,
              },
        );
      }
      ++_savedGarmentRevision;
    } on CustomerApiException catch (error) {
      if (!_valid(epoch)) return;
      if (error.code == 'REQUEST_FAILED' && error.status == 404) {
        throw const CustomerApiException(
          'SAVED_GARMENTS_UNAVAILABLE',
          'Garment saving is not available yet. Please try again after the app service is updated.',
          404,
        );
      }
      if (error.status >= 500) {
        throw CustomerApiException(
          'SAVED_GARMENTS_SERVER_ERROR',
          'Garment saving is temporarily unavailable. Please try again later.',
          error.status,
        );
      }
      rethrow;
    } finally {
      if (_valid(epoch)) {
        _savingGarments.remove(key);
        _notify();
      }
    }
  }

  bool isStoreFollowed(String id) => followedStoreIds.contains(id);
  bool isStoreFollowing(String id) => _followingStores.contains(id);
  Future<void> loadFollowing() async {
    if (followingLoading) return;
    final epoch = _epoch, revision = _followingRevision;
    followingLoading = true;
    followingError = null;
    _notify();
    try {
      final result = await auth.authorized('/discovery/following');
      if (_valid(epoch) && revision == _followingRevision) {
        followedStoreIds
          ..clear()
          ..addAll((result['storeIds'] as List).cast<String>());
        followingLoaded = true;
      }
    } catch (error) {
      if (_valid(epoch)) followingError = message(error);
    } finally {
      if (_valid(epoch)) {
        followingLoading = false;
        _notify();
      }
    }
  }

  Future<void> toggleStoreFollow(String id) async {
    if (!followingLoaded || !_followingStores.add(id)) return;
    final epoch = _epoch;
    ++_followingRevision;
    final wasFollowing = isStoreFollowed(id);
    _notify();
    try {
      final result = await auth.authorized(
        '/discovery/stores/${Uri.encodeComponent(id)}/follow',
        method: wasFollowing ? 'DELETE' : 'PUT',
      );
      if (!_valid(epoch)) return;
      if (result['following'] == true) {
        followedStoreIds.add(id);
      } else {
        followedStoreIds.remove(id);
      }
      ++_followingRevision;
    } catch (_) {
      if (_valid(epoch)) rethrow;
    } finally {
      if (_valid(epoch)) {
        _followingStores.remove(id);
        _notify();
      }
    }
  }

  Future<void> begin({
    Json? storeProduct,
    Json? selectedDemoProduct,
    String? selectedDemoModelId,
    bool storeSponsored = false,
  }) async {
    if (generating || hasUncertainRequest) {
      throw const CustomerApiException(
        'TRYON_PENDING',
        'Check your current Try-On before starting another.',
      );
    }
    final useStoreVisit = storeSponsored && hasActiveStoreVisit;
    if (storeSponsored && !useStoreVisit) {
      throw const CustomerApiException(
        'STORE_SESSION_EXPIRED',
        'This Store visit has expired. Scan its QR again to use Store-sponsored Try-On.',
      );
    }
    final epoch = _epoch;
    final data = await auth.authorized(
      '/try-on/sessions',
      method: 'POST',
      body: {
        // The API uses the account's recorded Terms/Privacy acceptance.
        if (useStoreVisit) 'storeVisitId': storeVisit!['id'],
      },
    );
    if (!_valid(epoch)) return;
    _poll?.cancel();
    if (!hasActiveStoreVisit) {
      _storeVisitExpiryTimer?.cancel();
      storeVisit = null;
      products = [];
    }
    session = data;
    product = storeProduct;
    demoProduct = selectedDemoProduct;
    demoModelId = null;
    run = null;
    person = outfit = null;
    personPreview = outfitPreview = null;
    _requestId = null;
    pollError = null;
    avatarError = null;
    usingAvatar = false;
    if (selectedDemoModelId != null) {
      final saved = await auth.authorized(
        '/try-on/sessions/${data['id']}/demo/PERSON',
        method: 'POST',
        body: {'id': selectedDemoModelId},
      );
      if (!_valid(epoch) || session?['id'] != data['id']) return;
      person = CustomerPhoto.fromJson(saved);
      demoModelId = selectedDemoModelId;
    } else if (auth.profile?.avatarSupported == true) {
      try {
        final saved = await auth.authorized(
          '/try-on/sessions/${data['id']}/avatar',
          method: 'POST',
        );
        if (!_valid(epoch) || session?['id'] != data['id']) return;
        if (saved['id'] is String) {
          person = CustomerPhoto.fromJson(saved);
          usingAvatar = true;
        }
      } catch (_) {
        if (_valid(epoch)) {
          avatarError =
              'Couldn’t load your avatar. Choose a photo for this Try-On.';
        }
      }
    }
    if (selectedDemoProduct != null) {
      final saved = await auth.authorized(
        '/try-on/sessions/${data['id']}/demo/GARMENT',
        method: 'POST',
        body: {'id': selectedDemoProduct['id']},
      );
      if (!_valid(epoch) || session?['id'] != data['id']) return;
      outfit = CustomerPhoto.fromJson(saved);
    }
    _notify();
    unawaited(preloadTryOnImages());
  }

  Future<void> chooseDemoModel(String id) async {
    if (session == null || busy || generating || hasUncertainRequest) {
      return;
    }
    final epoch = _epoch, sessionId = session!['id'];
    busy = true;
    _notify();
    try {
      final saved = await auth.authorized(
        '/try-on/sessions/$sessionId/demo/PERSON',
        method: 'POST',
        body: {'id': id},
      );
      if (!_valid(epoch) || session?['id'] != sessionId) return;
      person = CustomerPhoto.fromJson(saved);
      personPreview = null;
      usingAvatar = false;
      demoModelId = id;
      avatarError = null;
      _requestId = null;
      unawaited(preloadTryOnImages());
    } finally {
      if (_valid(epoch)) {
        busy = false;
        _notify();
      }
    }
  }

  Future<void> chooseDemoProduct(String id) async {
    if (session == null ||
        busy ||
        generating ||
        hasUncertainRequest ||
        storeProductMode) {
      return;
    }
    final epoch = _epoch, sessionId = session!['id'];
    busy = true;
    _notify();
    try {
      final saved = await auth.authorized(
        '/try-on/sessions/$sessionId/demo/GARMENT',
        method: 'POST',
        body: {'id': id},
      );
      if (!_valid(epoch) || session?['id'] != sessionId) return;
      outfit = CustomerPhoto.fromJson(saved);
      outfitPreview = null;
      demoProduct = demoProducts.where((item) => item['id'] == id).firstOrNull;
      _requestId = null;
      unawaited(preloadTryOnImages());
    } finally {
      if (_valid(epoch)) {
        busy = false;
        _notify();
      }
    }
  }

  void clearSelectedPhoto(String purpose) {
    if (busy || generating || hasUncertainRequest) return;
    if (purpose == 'PERSON') {
      person = null;
      personPreview = null;
      demoModelId = null;
      usingAvatar = false;
      avatarError = null;
    } else if (purpose == 'GARMENT' &&
        !storeSponsoredSession &&
        product == null) {
      outfit = null;
      outfitPreview = null;
      demoProduct = null;
    } else {
      return;
    }
    _requestId = null;
    _notify();
  }

  void chooseStoreProduct(Json selected) {
    if (!hasActiveStoreVisit ||
        session == null ||
        busy ||
        generating ||
        hasUncertainRequest) {
      return;
    }
    product = selected;
    outfit = null;
    outfitPreview = null;
    _notify();
  }

  Future<void> chooseAvatar() async {
    if (session == null || busy || generating || hasUncertainRequest) {
      return;
    }
    final epoch = _epoch, sessionId = session!['id'];
    busy = true;
    _notify();
    try {
      final saved = await auth.authorized(
        '/try-on/sessions/$sessionId/avatar',
        method: 'POST',
      );
      if (!_valid(epoch) || session?['id'] != sessionId) return;
      if (saved['id'] is! String) {
        throw const CustomerApiException(
          'AVATAR_MISSING',
          'Add a full-body photo in My avatar first.',
        );
      }
      person = CustomerPhoto.fromJson(saved);
      personPreview = null;
      usingAvatar = true;
      demoModelId = null;
      avatarError = null;
      _requestId = null;
      unawaited(preloadTryOnImages());
    } finally {
      if (_valid(epoch)) {
        busy = false;
        _notify();
      }
    }
  }

  Future<void> upload(String purpose, Uint8List bytes, String mime) async {
    if (session == null || generating || hasUncertainRequest) return;
    final epoch = _epoch, sessionId = session!['id'];
    busy = true;
    _notify();
    try {
      final data = await auth.authorizedUpload(
        '/try-on/sessions/$sessionId/photos/$purpose',
        bytes,
        mime,
      );
      if (!_valid(epoch) || session?['id'] != sessionId) return;
      if (purpose == 'PERSON') {
        person = CustomerPhoto.fromJson(data);
        personPreview = bytes;
        cacheAssetImage(person!, bytes);
        usingAvatar = false;
        demoModelId = null;
        avatarError = null;
      } else {
        outfit = CustomerPhoto.fromJson(data);
        outfitPreview = bytes;
        cacheAssetImage(outfit!, bytes);
        demoProduct = null;
      }
      _requestId = null;
    } finally {
      if (_valid(epoch)) {
        busy = false;
        _notify();
      }
    }
  }

  Future<void> chooseWardrobe(String itemId) async {
    if (session == null || busy || generating || hasUncertainRequest) return;
    final epoch = _epoch, sessionId = session!['id'];
    busy = true;
    _notify();
    try {
      final result = await auth.authorized(
        '/try-on/sessions/$sessionId/wardrobe',
        method: 'POST',
        body: {'itemId': itemId},
      );
      if (!_valid(epoch) || session?['id'] != sessionId) return;
      outfit = CustomerPhoto.fromJson(result);
      outfitPreview = null;
      demoProduct = null;
      product = null;
      _requestId = null;
    } finally {
      if (_valid(epoch)) {
        busy = false;
        _notify();
      }
    }
  }

  Future<void> generate() async {
    if (busy || generating || (!canGenerate && !hasUncertainRequest)) return;
    final epoch = _epoch;
    _requestId ??= const Uuid()
        .v4(); // Kept after a timeout: retrying cannot buy two runs.
    busy = true;
    pollError = null;
    _notify();
    try {
      final data = await auth.authorized(
        '/try-on/runs',
        method: 'POST',
        body: {
          'sessionId': session!['id'],
          'clientRequestId': _requestId,
          'personAssetId': person!.id,
          if (product != null)
            'productId': product!['id']
          else
            'garmentAssetId': outfit!.id,
        },
      );
      if (!_valid(epoch)) return;
      run = data;
      if (!generating) _requestId = null;
      _schedule();
      await refresh();
    } on CustomerApiException catch (e) {
      if (_valid(epoch) &&
          e.status >= 400 &&
          e.status < 500 &&
          ![408, 429].contains(e.status)) {
        _requestId = null;
      }
      rethrow;
    } finally {
      if (_valid(epoch)) {
        busy = false;
        _notify();
      }
    }
  }

  void _schedule() {
    _poll?.cancel();
    if (generating && !_disposed) {
      _poll = Timer(const Duration(seconds: 3), () => unawaited(checkRun()));
    }
  }

  Future<void> checkRun() async {
    if (run == null || _polling || _disposed) return;
    final epoch = _epoch, id = run!['id'];
    _polling = true;
    try {
      final data = await auth.authorized('/try-on/runs/$id');
      if (!_valid(epoch) || run?['id'] != id) return;
      run = data;
      pollError = null;
      if (!generating) {
        _requestId = null;
        await refresh();
        await loadSaved();
      }
    } catch (e) {
      if (_valid(epoch)) pollError = message(e);
    } finally {
      _polling = false;
      if (_valid(epoch)) {
        _notify();
        _schedule();
      }
    }
  }

  void pause() {
    _poll?.cancel();
  }

  void resume() {
    if (generating) unawaited(checkRun());
    unawaited(refresh());
  }

  Future<void> loadSaved({bool more = false}) async {
    final pending = _pendingSavedLoad;
    if (pending != null) {
      await pending;
      if (!more) return;
    }
    if (savedLoading) return;
    final operation = _loadSaved(more: more);
    _pendingSavedLoad = operation;
    try {
      await operation;
    } finally {
      if (identical(_pendingSavedLoad, operation)) _pendingSavedLoad = null;
    }
  }

  Future<void> _loadSaved({required bool more}) async {
    final epoch = _epoch, page = more ? savedPage + 1 : 1;
    savedLoading = true;
    _notify();
    try {
      final data = await auth.authorized('/looks?page=$page');
      if (!_valid(epoch)) return;
      final values = (data['data'] as List? ?? [])
          .cast<Json>()
          .where((v) => v['result'] is Json)
          .map(CustomerLook.fromJson)
          .toList();
      looks = more ? [...looks, ...values] : values;
      savedPage = page;
      hasMoreLooks = (data['pagination'] as Map?)?['hasMore'] == true;
    } finally {
      if (_valid(epoch)) {
        savedLoading = false;
        _notify();
      }
    }
  }

  Future<void> deleteLook(CustomerLook look) async {
    final epoch = _epoch;
    await auth.authorized('/looks/${look.id}', method: 'DELETE');
    if (_valid(epoch)) {
      removeCachedAssetImage(look.result.id);
      looks.removeWhere((item) => item.id == look.id);
      _notify();
      await refresh();
    }
  }

  Future<void> erasePhotos() async {
    final epoch = _epoch;
    await auth.authorized('/photos', method: 'DELETE');
    if (!_valid(epoch)) return;
    ++_epoch;
    _clearAssetImageCache();
    _assetImagePreloads.clear();
    _pendingSavedLoad = null;
    savedLoading = productsLoading = busy = false;
    _poll?.cancel();
    _storeVisitExpiryTimer?.cancel();
    run = session = product = storeVisit = null;
    demoProduct = null;
    demoModelId = null;
    person = outfit = null;
    personPreview = outfitPreview = null;
    looks = [];
    products = [];
    _requestId = null;
    ++photoDeletionRevision;
    _notify();
    await refresh();
  }

  Future<void> joinStore(String payload) async {
    if (generating || hasUncertainRequest) {
      throw const CustomerApiException(
        'TRYON_PENDING',
        'Check your current Try-On before visiting a Store.',
      );
    }
    final epoch = _epoch;
    final data = await auth.authorized(
      '/store-visits',
      method: 'POST',
      body: {'payload': payload.trim()},
    );
    if (!_valid(epoch)) return;
    ++_epoch;
    savedLoading = productsLoading = busy = false;
    storeVisit = data;
    _storeVisitExpiryTimer?.cancel();
    final expiresAt = DateTime.parse(data['expiresAt'] as String);
    _storeVisitExpiryTimer = Timer(expiresAt.difference(DateTime.now()), () {
      storeVisit = null;
      products = [];
      hasMoreProducts = false;
      _notify();
    });
    demoProduct = null;
    demoLoading = false;
    session = run = product = null;
    _requestId = null;
    person = outfit = null;
    personPreview = outfitPreview = null;
    products = [];
    _notify();
    await loadProducts();
  }

  Future<Json> lookupProductByBarcode(String barcode) => auth.api.request(
    '/products/by-barcode/${Uri.encodeComponent(barcode)}',
    method: 'GET',
  );

  Future<void> loadProducts({bool more = false}) async {
    if (storeVisit == null || productsLoading) return;
    final epoch = _epoch, page = more ? productPage + 1 : 1;
    productsLoading = true;
    productsError = null;
    _notify();
    try {
      final data = await auth.authorized(
        '/store-visits/${storeVisit!['id']}/products?page=$page',
      );
      if (!_valid(epoch)) return;
      final values = (data['data'] as List).cast<Json>();
      products = more ? [...products, ...values] : values;
      productPage = page;
      hasMoreProducts = (data['pagination'] as Map?)?['hasMore'] == true;
    } catch (e) {
      if (_valid(epoch)) productsError = message(e);
      rethrow;
    } finally {
      if (_valid(epoch)) {
        productsLoading = false;
        _notify();
      }
    }
  }

  Future<void> leaveStore() async {
    if (generating || hasUncertainRequest) {
      throw const CustomerApiException(
        'TRYON_PENDING',
        'Check your current Try-On before leaving the Store.',
      );
    }
    final epoch = _epoch;
    if (storeVisit != null) {
      await auth.authorized(
        '/store-visits/${storeVisit!['id']}',
        method: 'DELETE',
      );
    }
    if (!_valid(epoch)) return;
    _storeVisitExpiryTimer?.cancel();
    ++_epoch;
    savedLoading = productsLoading = busy = false;
    storeVisit = session = run = product = null;
    demoProduct = null;
    demoLoading = false;
    _requestId = null;
    person = outfit = null;
    personPreview = outfitPreview = null;
    products = [];
    _notify();
    if (demoProducts.isEmpty) await loadDemoCatalog();
  }

  @override
  void dispose() {
    _disposed = true;
    ++_epoch;
    _poll?.cancel();
    _storeVisitExpiryTimer?.cancel();
    auth.removeListener(_authChanged);
    _clearAssetImageCache();
    personPreview = outfitPreview = null;
    super.dispose();
  }
}
