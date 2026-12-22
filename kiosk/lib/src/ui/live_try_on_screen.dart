import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:http/http.dart' as http;
import 'package:image/image.dart' as image;
import 'package:webview_flutter/webview_flutter.dart';
import 'package:webview_flutter_android/webview_flutter_android.dart';

import '../catalog/kiosk_catalog_gateway.dart';
import '../catalog/kiosk_catalog_models.dart';
import '../device/kiosk_device_models.dart';
import '../live_try_on/kiosk_live_try_on_gateway.dart';
import '../theme/selfx_kiosk_theme.dart';
import 'catalog_filter_icon.dart';
import 'selfx_kiosk_button.dart';
import 'responsive_kiosk_layout.dart';

class LiveTryOnScreen extends StatefulWidget {
  const LiveTryOnScreen({
    super.key,
    required this.product,
    required this.gateway,
    required this.catalogGateway,
    required this.productVertical,
    this.preferredCameraId,
  });

  final KioskCatalogProduct product;
  final KioskLiveTryOnGateway gateway;
  final KioskCatalogGateway catalogGateway;
  final KioskProductVertical productVertical;
  final String? preferredCameraId;

  @override
  State<LiveTryOnScreen> createState() => _LiveTryOnScreenState();
}

class _LiveTryOnScreenState extends State<LiveTryOnScreen>
    with WidgetsBindingObserver {
  static const _permission = MethodChannel('selfx/live_camera_permission');
  static const _catalogPageSize = 8;
  WebViewController? _web;
  Timer? _timer;
  late KioskCatalogProduct _product;
  List<KioskCatalogCategory> _categories = const [];
  List<KioskCatalogProduct> _products = const [];
  KioskCatalogPagination? _pagination;
  String? _categorySlug;
  String? _reference;
  String? _error;
  int _duration = 0;
  int _secondsLeft = 0;
  int _catalogPage = 0;
  bool _cameraReady = false;
  bool _connecting = false;
  bool _live = false;
  bool _ending = false;
  bool _showResult = false;
  bool _showResultAfterStop = false;
  bool _pendingStartAfterCamera = false;
  bool _loadingCatalog = false;
  bool _loadingMore = false;
  KioskCatalogProduct? _nextProduct;
  KioskCatalogProduct? _selectedNextProduct;

  @override
  void initState() {
    super.initState();
    _product = widget.product;
    WidgetsBinding.instance.addObserver(this);
    unawaited(_initialize());
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.inactive ||
        state == AppLifecycleState.paused) {
      unawaited(_stop(showResult: false));
    }
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _timer?.cancel();
    if (_web != null) {
      unawaited(_web!.runJavaScript('window.selfxLive?.stop(false)'));
    }
    super.dispose();
  }

  Future<void> _initialize() async {
    if (!Platform.isAndroid) {
      if (mounted) {
        setState(() => _error = 'Live Try-On is available on Android kiosks.');
      }
      return;
    }
    try {
      if (widget.preferredCameraId == null ||
          widget.preferredCameraId!.isEmpty) {
        throw const KioskDeviceException(
          'CAMERA_NOT_SELECTED',
          'Select a camera in Operator Settings before starting Live Try-On.',
        );
      }
      final allowed = await _permission.invokeMethod<bool>('request');
      if (allowed != true) {
        throw const KioskDeviceException(
          'CAMERA_DENIED',
          'Allow camera access to use Live Try-On.',
        );
      }
      final duration = await widget.gateway.sessionDurationSeconds();
      final bytes = await _loadProductImage(widget.product);
      final reference = await compute(_encodeReference, bytes);
      final html = await rootBundle.loadString('assets/live_try_on/stage.html');
      if (!mounted) return;
      final web = WebViewController()
        ..setJavaScriptMode(JavaScriptMode.unrestricted)
        ..setBackgroundColor(Colors.black)
        ..addJavaScriptChannel('SelfxLive', onMessageReceived: _onMessage)
        ..setNavigationDelegate(
          NavigationDelegate(
            onNavigationRequest: (request) =>
                (request.url == 'about:blank' ||
                    request.url.startsWith(
                      'https://appassets.androidplatform.net/',
                    ))
                ? NavigationDecision.navigate
                : NavigationDecision.prevent,
          ),
        );
      final android = web.platform as AndroidWebViewController;
      await android.setMediaPlaybackRequiresUserGesture(false);
      await android.setOnPlatformPermissionRequest((request) {
        if (request.types.isNotEmpty &&
            request.types.every((type) => type.name == 'camera')) {
          unawaited(request.grant());
        } else {
          unawaited(request.deny());
        }
      });
      setState(() {
        _duration = duration;
        _secondsLeft = duration;
        _reference = reference;
        _web = web;
      });
      await web.loadHtmlString(
        html,
        baseUrl: 'https://appassets.androidplatform.net/',
      );
    } on KioskDeviceException catch (caught) {
      if (mounted) setState(() => _error = caught.message);
    } catch (_) {
      if (mounted) {
        setState(
          () => _error = 'Live Try-On could not be opened. Please try again.',
        );
      }
    }
  }

  Future<Uint8List> _loadProductImage(KioskCatalogProduct product) async {
    final path = product.image.localPath;
    if (path != null && await File(path).exists()) {
      return File(path).readAsBytes();
    }
    final url = product.image.url;
    if (url == null || Uri.tryParse(url)?.hasScheme != true) {
      throw const KioskDeviceException(
        'GARMENT_UNAVAILABLE',
        'This garment image is unavailable.',
      );
    }
    final response = await http
        .get(Uri.parse(url))
        .timeout(const Duration(seconds: 20));
    if (response.statusCode != 200 ||
        response.bodyBytes.length > 12 * 1024 * 1024) {
      throw const KioskDeviceException(
        'GARMENT_UNAVAILABLE',
        'This garment image is unavailable.',
      );
    }
    return response.bodyBytes;
  }

  void _onMessage(JavaScriptMessage message) {
    if (!mounted) return;
    Map<String, dynamic> data;
    try {
      data = jsonDecode(message.message) as Map<String, dynamic>;
    } catch (_) {
      return;
    }
    switch (data['type']) {
      case 'ready':
        unawaited(
          _web?.runJavaScript(
                'window.selfxLive.setReference(${jsonEncode(_reference)})',
              ) ??
              Future.value(),
        );
        unawaited(
          _web?.runJavaScript(
                'window.selfxLive.openCamera(${jsonEncode(widget.preferredCameraId)})',
              ) ??
              Future.value(),
        );
      case 'cameraReady':
        setState(() {
          _cameraReady = true;
          _error = null;
        });
        if (_pendingStartAfterCamera) {
          _pendingStartAfterCamera = false;
          _start();
        }
      case 'connecting':
        setState(() {
          _connecting = true;
          _cameraReady = false;
        });
      case 'queue':
        setState(() => _error = 'Waiting for an available live session…');
      case 'sessionRequest':
        unawaited(_createSession(data));
      case 'live':
        _timer?.cancel();
        final endAt = DateTime.now().add(Duration(seconds: _duration));
        setState(() {
          _live = true;
          _connecting = false;
          _secondsLeft = _duration;
          _error = null;
          _showResult = true;
        });
        unawaited(_loadResultCatalog());
        _timer = Timer.periodic(const Duration(milliseconds: 250), (_) {
          if (!mounted) return;
          final left = (endAt.difference(DateTime.now()).inMilliseconds / 1000)
              .ceil()
              .clamp(0, _duration);
          if (left != _secondsLeft) {
            setState(() => _secondsLeft = left);
          }
          if (left == 0) {
            unawaited(_stop());
          }
        });
      case 'stopped':
        unawaited(_handleStopped());
      case 'error':
        final text = data['message'];
        setState(() {
          _error = text is String ? text : 'Live Try-On could not continue.';
          _connecting = false;
        });
    }
  }

  Future<void> _createSession(Map<String, dynamic> data) async {
    final requestId = data['requestId'];
    if (requestId is! String || _web == null) return;
    try {
      final session = await widget.gateway.createSession(
        _product.id,
        requestId,
        queue: data['queue'] == true,
      );
      _duration = session.durationSeconds;
      if (mounted) {
        await _web!.runJavaScript(
          'window.selfxLive.resolveSession(${jsonEncode(requestId)}, ${jsonEncode(session.connection)}, null)',
        );
      }
    } on KioskDeviceException catch (caught) {
      if (mounted) {
        setState(() => _error = caught.message);
        await _web!.runJavaScript(
          'window.selfxLive.resolveSession(${jsonEncode(requestId)}, null, ${jsonEncode(caught.message)})',
        );
      }
    } catch (_) {
      if (mounted) {
        setState(
          () => _error = 'Live Try-On could not start. Please try again.',
        );
        await _web!.runJavaScript(
          'window.selfxLive.resolveSession(${jsonEncode(requestId)}, null, "Live Try-On unavailable")',
        );
      }
    }
  }

  Future<void> _handleStopped() async {
    _timer?.cancel();
    if (!mounted) return;
    final showResult = _showResultAfterStop;
    setState(() {
      _live = false;
      _connecting = false;
      _ending = false;
      _showResult = showResult;
    });
    _showResultAfterStop = false;
    final nextProduct = _nextProduct;
    _nextProduct = null;
    if (nextProduct != null) {
      unawaited(_startAnotherProduct(nextProduct));
      return;
    }
    if (showResult) {
      await _web?.runJavaScript(
        'window.selfxLive.openCamera(${jsonEncode(widget.preferredCameraId)})',
      );
    }
  }

  Future<void> _loadResultCatalog({
    String? categorySlug,
    bool more = false,
  }) async {
    if (_loadingCatalog || _loadingMore) return;
    final page = more ? _catalogPage + 1 : 1;
    setState(() {
      _categorySlug = categorySlug ?? (more ? _categorySlug : null);
      _loadingCatalog = !more;
      _loadingMore = more;
      if (!more) {
        _products = const [];
        _selectedNextProduct = null;
      }
    });
    try {
      if (_categories.isEmpty) {
        _categories = await widget.catalogGateway.getCatalogCategories(
          audience: KioskCatalogAudience.all,
          productVertical: widget.productVertical,
        );
      }
      final results = await widget.catalogGateway.getCatalogProducts(
        audience: KioskCatalogAudience.all,
        productVertical: widget.productVertical,
        categorySlug: _categorySlug,
        page: page,
        pageSize: _catalogPageSize,
      );
      if (!mounted) return;
      setState(() {
        _products = more
            ? [..._products, ...results.products]
            : results.products;
        _pagination = results.pagination;
        _catalogPage = results.pagination.page;
        _loadingCatalog = false;
        _loadingMore = false;
      });
    } catch (_) {
      if (mounted) {
        setState(() {
          _loadingCatalog = false;
          _loadingMore = false;
        });
      }
    }
  }

  Future<void> _startAnotherProduct(KioskCatalogProduct product) async {
    if (_connecting || _ending) return;
    if (_live) {
      _nextProduct = product;
      await _stop();
      return;
    }
    try {
      final bytes = await _loadProductImage(product);
      final reference = await compute(_encodeReference, bytes);
      _product = product;
      _reference = reference;
      _pendingStartAfterCamera = true;
      setState(() {
        _selectedNextProduct = null;
        _showResult = false;
        _cameraReady = false;
        _error = null;
      });
      await _web?.runJavaScript(
        'window.selfxLive.setReference(${jsonEncode(reference)}); window.selfxLive.openCamera(${jsonEncode(widget.preferredCameraId)})',
      );
    } catch (_) {
      if (mounted) {
        setState(() {
          _pendingStartAfterCamera = false;
          _error = 'The selected item could not be opened. Please try again.';
          _showResult = true;
        });
      }
    }
  }

  void _start() {
    if (!_cameraReady ||
        _reference == null ||
        _web == null ||
        _connecting ||
        _live) {
      return;
    }
    setState(() {
      _error = null;
      _showResult = false;
      _connecting = true;
      _secondsLeft = _duration;
    });
    unawaited(_web!.runJavaScript('window.selfxLive.start()'));
  }

  Future<void> _stop({bool showResult = true}) async {
    if (_ending || _web == null || (!_connecting && !_live)) return;
    _timer?.cancel();
    _showResultAfterStop = showResult;
    if (mounted) setState(() => _ending = true);
    try {
      await _web!.runJavaScript('window.selfxLive.stop()');
    } catch (_) {
      if (mounted) {
        setState(() {
          _ending = false;
          _error = 'Session closure could not be confirmed.';
        });
      }
    }
  }

  Future<void> _back() async {
    _showResultAfterStop = false;
    await _stop(showResult: false);
    if (mounted) Navigator.of(context).pop();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: SelfxKioskTokens.surface,
      body: SafeArea(
        child: LayoutBuilder(
          builder: (context, constraints) {
            final layout = KioskLayoutMetrics.fromConstraints(constraints);
            return _buildLive(context, layout);
          },
        ),
      ),
    );
  }

  Widget _buildLive(BuildContext context, KioskLayoutMetrics layout) {
    final canStart =
        _cameraReady &&
        _reference != null &&
        !_connecting &&
        !_live &&
        !_ending;
    return Column(
      children: [
        Expanded(
          child: Stack(
            fit: StackFit.expand,
            children: [
              ColoredBox(
                color: Colors.black,
                child: _web == null
                    ? Center(
                        child: _error == null
                            ? const CircularProgressIndicator()
                            : const Icon(
                                Icons.videocam_off_outlined,
                                color: Colors.white70,
                                size: 64,
                              ),
                      )
                    : WebViewWidget(controller: _web!),
              ),
              Positioned(
                top: layout.scaled(20, small: 12, large: 28),
                left: layout.scaled(20, small: 12, large: 28),
                child: _LiveOverlayButton(
                  key: const Key('live-try-on-back'),
                  icon: Icons.arrow_back,
                  label: 'Back',
                  onPressed: _ending ? null : () => unawaited(_back()),
                ),
              ),
              Positioned(
                top: layout.scaled(20, small: 12, large: 28),
                right: layout.scaled(20, small: 12, large: 28),
                child: _LiveOverlayBadge(
                  label: _live
                      ? 'Session ${_formatTime(_secondsLeft)}'
                      : _connecting
                      ? 'Connecting'
                      : _showResult
                      ? 'Session ended'
                      : _cameraReady
                      ? 'Ready'
                      : 'Opening camera',
                ),
              ),
              if (_error != null)
                Positioned(
                  left: layout.pagePadding,
                  right: layout.pagePadding,
                  bottom: layout.scaled(112, small: 100, large: 130),
                  child: Text(
                    _error!,
                    textAlign: TextAlign.center,
                    style: const TextStyle(
                      color: Colors.white,
                      fontWeight: FontWeight.w700,
                      shadows: [Shadow(color: Colors.black87, blurRadius: 8)],
                    ),
                  ),
                ),
              if (!_showResult || _live || _connecting)
                Positioned(
                  left: layout.pagePadding,
                  right: layout.pagePadding,
                  bottom: layout.scaled(18, small: 12, large: 28),
                  child: SelfxKioskButton(
                    key: const Key('live-try-on-start-stop'),
                    label: _ending
                        ? 'Ending session…'
                        : _live || _connecting
                        ? 'End session'
                        : 'Start live try-on',
                    icon: _live || _connecting
                        ? Icons.stop_outlined
                        : Icons.play_arrow,
                    minHeight: layout.scaled(72, small: 62, large: 84),
                    iconSize: layout.scaled(28, small: 24, large: 34),
                    expanded: true,
                    mainAxisAlignment: MainAxisAlignment.center,
                    onPressed: _ending
                        ? null
                        : _live || _connecting
                        ? () => unawaited(_stop())
                        : canStart
                        ? _start
                        : null,
                  ),
                ),
            ],
          ),
        ),
        if (_showResult) _buildCatalog(layout),
      ],
    );
  }

  Widget _buildCatalog(KioskLayoutMetrics layout) {
    final productHeight = layout.scaled(148, small: 112, large: 176);
    return Container(
      color: SelfxKioskTokens.surface,
      padding: EdgeInsets.fromLTRB(
        layout.pagePadding / 2,
        8,
        layout.pagePadding / 2,
        8,
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          SizedBox(
            height: layout.scaled(52, small: 44, large: 60),
            child: ListView(
              key: const Key('live-try-on-categories'),
              scrollDirection: Axis.horizontal,
              children: [
                _LiveCategoryChip(
                  label: 'All',
                  slug: '',
                  selected: _categorySlug == null,
                  onTap: _loadingCatalog || _loadingMore
                      ? null
                      : () => unawaited(_loadResultCatalog()),
                ),
                for (final category in _categories)
                  _LiveCategoryChip(
                    label: category.name,
                    slug: category.slug,
                    selected: _categorySlug == category.slug,
                    onTap: _loadingCatalog || _loadingMore
                        ? null
                        : () => unawaited(
                            _loadResultCatalog(categorySlug: category.slug),
                          ),
                  ),
              ],
            ),
          ),
          const SizedBox(height: 8),
          SizedBox(
            height: productHeight,
            child: _loadingCatalog
                ? const Center(child: CircularProgressIndicator())
                : _products.isEmpty
                ? const Center(child: Text('No items are available.'))
                : ListView.separated(
                    key: const Key('live-try-on-products'),
                    scrollDirection: Axis.horizontal,
                    itemCount:
                        _products.length +
                        (_pagination?.hasMore == true ? 1 : 0),
                    separatorBuilder: (_, _) =>
                        SizedBox(width: layout.scaled(10, small: 8, large: 14)),
                    itemBuilder: (context, index) {
                      if (index == _products.length) {
                        return SizedBox(
                          width: layout.scaled(140, small: 112, large: 170),
                          child: SelfxKioskButton(
                            key: const Key('live-try-on-load-more'),
                            label: _loadingMore ? 'Loading…' : 'Load More',
                            icon: _loadingMore ? null : Icons.expand_more,
                            onPressed: _loadingMore
                                ? null
                                : () =>
                                      unawaited(_loadResultCatalog(more: true)),
                          ),
                        );
                      }
                      final product = _products[index];
                      return _LiveCatalogOption(
                        product: product,
                        selected: product.id == _selectedNextProduct?.id,
                        onTap: () => setState(() {
                          _selectedNextProduct =
                              _selectedNextProduct?.id == product.id
                              ? null
                              : product;
                        }),
                        width: layout.scaled(140, small: 112, large: 170),
                      );
                    },
                  ),
          ),
          const SizedBox(height: 8),
          SelfxKioskButton(
            key: const Key('live-try-on-home'),
            label: _selectedNextProduct == null ? 'Back to Home' : 'Continue',
            icon: _selectedNextProduct == null
                ? Icons.home_outlined
                : Icons.arrow_forward,
            expanded: true,
            mainAxisAlignment: MainAxisAlignment.center,
            minHeight: layout.scaled(60, small: 52, large: 68),
            onPressed: _ending
                ? null
                : () {
                    final selected = _selectedNextProduct;
                    if (selected == null) {
                      unawaited(_backHome());
                    } else {
                      unawaited(_startAnotherProduct(selected));
                    }
                  },
          ),
        ],
      ),
    );
  }

  Future<void> _backHome() async {
    await _stop(showResult: false);
    if (mounted) {
      Navigator.of(context).popUntil((route) => route.isFirst);
    }
  }
}

class _LiveOverlayButton extends StatelessWidget {
  const _LiveOverlayButton({
    super.key,
    required this.icon,
    required this.label,
    required this.onPressed,
  });

  final IconData icon;
  final String label;
  final VoidCallback? onPressed;

  @override
  Widget build(BuildContext context) => Material(
    color: Colors.black.withValues(alpha: 0.45),
    borderRadius: BorderRadius.circular(999),
    child: InkWell(
      onTap: onPressed,
      borderRadius: BorderRadius.circular(999),
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 14),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(icon, color: Colors.white),
            const SizedBox(width: 8),
            Text(
              label,
              style: const TextStyle(
                color: Colors.white,
                fontWeight: FontWeight.w800,
              ),
            ),
          ],
        ),
      ),
    ),
  );
}

class _LiveOverlayBadge extends StatelessWidget {
  const _LiveOverlayBadge({required this.label});

  final String label;

  @override
  Widget build(BuildContext context) => DecoratedBox(
    decoration: BoxDecoration(
      color: Colors.black.withValues(alpha: 0.48),
      borderRadius: BorderRadius.circular(999),
    ),
    child: Padding(
      padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 12),
      child: Text(
        label,
        style: const TextStyle(
          color: Colors.white,
          fontWeight: FontWeight.w800,
        ),
      ),
    ),
  );
}

class _LiveCategoryChip extends StatelessWidget {
  const _LiveCategoryChip({
    required this.label,
    required this.slug,
    required this.selected,
    required this.onTap,
  });

  final String label;
  final String slug;
  final bool selected;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(right: 8),
    child: ChoiceChip(
      label: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          CatalogFilterIcon(
            type: categoryFilterIconType(slug),
            size: 22,
            color: selected
                ? SelfxKioskTokens.primary
                : SelfxKioskTokens.textPrimary,
          ),
          const SizedBox(width: 6),
          Text(label),
        ],
      ),
      selected: selected,
      onSelected: onTap == null ? null : (_) => onTap!(),
      selectedColor: SelfxKioskTokens.primary.withValues(alpha: 0.14),
      labelStyle: TextStyle(
        color: selected
            ? SelfxKioskTokens.primary
            : SelfxKioskTokens.textPrimary,
        fontWeight: FontWeight.w800,
      ),
      side: BorderSide(
        color: selected ? SelfxKioskTokens.primary : SelfxKioskTokens.border,
      ),
    ),
  );
}

class _LiveCatalogOption extends StatelessWidget {
  const _LiveCatalogOption({
    required this.product,
    required this.selected,
    required this.onTap,
    required this.width,
  });

  final KioskCatalogProduct product;
  final bool selected;
  final VoidCallback onTap;
  final double width;

  @override
  Widget build(BuildContext context) {
    final localPath = product.image.localPath;
    final url = product.image.url;
    final image = localPath != null
        ? Image.file(
            File(localPath),
            fit: BoxFit.contain,
            errorBuilder: (_, _, _) => const Icon(
              Icons.image_not_supported_outlined,
              color: SelfxKioskTokens.textSecondary,
            ),
          )
        : url != null
        ? Image.network(
            url,
            fit: BoxFit.contain,
            errorBuilder: (_, _, _) => const Icon(
              Icons.image_not_supported_outlined,
              color: SelfxKioskTokens.textSecondary,
            ),
          )
        : const Icon(Icons.image_not_supported_outlined);
    return SizedBox(
      width: width,
      child: Material(
        color: Colors.white,
        borderRadius: BorderRadius.circular(14),
        child: InkWell(
          onTap: onTap,
          borderRadius: BorderRadius.circular(14),
          child: Container(
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(14),
              border: Border.all(
                color: selected
                    ? SelfxKioskTokens.primary
                    : SelfxKioskTokens.border,
                width: selected ? 2 : 1,
              ),
            ),
            clipBehavior: Clip.antiAlias,
            child: Column(
              children: [
                Expanded(
                  child: Padding(
                    padding: const EdgeInsets.all(6),
                    child: image,
                  ),
                ),
                Padding(
                  padding: const EdgeInsets.fromLTRB(4, 2, 4, 6),
                  child: Text(
                    product.name,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    textAlign: TextAlign.center,
                    style: Theme.of(context).textTheme.labelMedium?.copyWith(
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

String _formatTime(int seconds) =>
    '${(seconds ~/ 60).toString().padLeft(2, '0')}:${(seconds % 60).toString().padLeft(2, '0')}';

String _encodeReference(Uint8List bytes) {
  final decoded = image.decodeImage(bytes);
  if (decoded == null) {
    throw const FormatException('Garment image cannot be decoded.');
  }
  final oriented = image.bakeOrientation(decoded);
  final longest = oriented.width > oriented.height
      ? oriented.width
      : oriented.height;
  final resized = longest > 1024
      ? image.copyResize(
          oriented,
          width: oriented.width * 1024 ~/ longest,
          height: oriented.height * 1024 ~/ longest,
        )
      : oriented;
  return base64Encode(image.encodePng(resized));
}
