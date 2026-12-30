import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:http/http.dart' as http;
import 'package:image/image.dart' as image;
import 'package:path/path.dart' as path;
import 'package:path_provider/path_provider.dart';
import 'package:webview_flutter_windows/webview_flutter_windows.dart';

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
  static const _stageOrigin = 'https://selfx-live.example';
  static const _stageUrl = '$_stageOrigin/stage.html';
  static const _catalogPageSize = 8;
  WebviewController? _web;
  StreamSubscription<dynamic>? _webMessages;
  StreamSubscription<WebErrorStatus>? _webLoadErrors;
  Directory? _stageDirectory;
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
  bool _resultAvailable = false;
  bool _videoReplayAvailable = false;
  bool _playbackPlaying = false;
  bool _playbackSeeking = false;
  bool _playbackSeekAvailable = true;
  double _playbackPosition = 0;
  double _playbackDuration = 0;
  bool _sessionFailed = false;
  bool _showResultAfterStop = false;
  bool _reopenAfterStop = false;
  bool _pendingStartAfterCamera = false;
  bool _loadingCatalog = false;
  bool _loadingMore = false;
  double _cameraFrameInsetFraction = 0;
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
    unawaited(_webMessages?.cancel() ?? Future.value());
    unawaited(_webLoadErrors?.cancel() ?? Future.value());
    final web = _web;
    final stageDirectory = _stageDirectory;
    unawaited(() async {
      if (web != null) {
        try {
          await web.executeScript(
            'window.selfxLive?.stop(false).then(() => window.selfxLive?.clearReplay())',
          );
        } catch (_) {
          // The page may already have closed.
        }
        try {
          await web.dispose();
        } catch (_) {}
      }
      if (stageDirectory != null) {
        try {
          if (await stageDirectory.exists()) {
            await stageDirectory.delete(recursive: true);
          }
        } catch (_) {}
      }
    }());
    super.dispose();
  }

  Future<void> _initialize() async {
    try {
      if (await WebviewController.getWebViewVersion() == null) {
        throw const KioskDeviceException(
          'WEBVIEW2_MISSING',
          'Install Microsoft Edge WebView2 Runtime to use Live Try-On.',
        );
      }
      final duration = await widget.gateway.sessionDurationSeconds();
      final bytes = await _loadProductImage(widget.product);
      final reference = await compute(_encodeReference, bytes);
      final html = await rootBundle.loadString('assets/live_try_on/stage.html');
      final durationFix = await rootBundle.loadString(
        'assets/live_try_on/fix-webm-duration-1.0.6.js',
      );
      if (!mounted) return;
      final stageDirectory = await (await getTemporaryDirectory()).createTemp(
        'selfx-live-',
      );
      _stageDirectory = stageDirectory;
      await File(path.join(stageDirectory.path, 'stage.html')).writeAsString(
        html.replaceFirst(
          '<!-- WEBM_DURATION_FIX -->',
          '<script>$durationFix</script>',
        ),
      );
      final web = WebviewController();
      _web = web;
      await web.initialize();
      await web.setBackgroundColor(Colors.black);
      await web.setPopupWindowPolicy(WebviewPopupWindowPolicy.deny);
      await web.setDevToolsEnabled(false);
      await web.setZoomControlEnabled(false);
      await web.addVirtualHostNameMapping(
        'selfx-live.example',
        stageDirectory.path,
        WebviewHostResourceAccessKind.deny,
      );
      await web.addScriptToExecuteOnDocumentCreated(
        'if (location.origin === "$_stageOrigin") { window.SelfxLive = { postMessage: (message) => window.chrome.webview.postMessage(message) }; }',
      );
      _webMessages = web.webMessage.listen((message) {
        if (message is String) _onMessage(message);
      });
      _webLoadErrors = web.onLoadError.listen((_) {
        if (mounted) {
          setState(
            () => _error = 'Live Try-On could not be opened. Please try again.',
          );
        }
      });
      setState(() {
        _duration = duration;
        _secondsLeft = duration;
        _reference = reference;
      });
      await WidgetsBinding.instance.endOfFrame;
      if (!mounted) return;
      await web.loadUrl(_stageUrl);
    } on KioskDeviceException catch (caught) {
      await _closeFailedStage();
      debugPrint('Live Try-On setup failed: ${caught.code}');
      if (mounted) setState(() => _error = caught.message);
    } catch (error) {
      await _closeFailedStage();
      debugPrint('Live Try-On setup failed: ${error.runtimeType}');
      if (mounted) {
        setState(
          () => _error = 'Live Try-On could not be opened. Please try again.',
        );
      }
    }
  }

  Future<void> _closeFailedStage() async {
    await _webMessages?.cancel();
    await _webLoadErrors?.cancel();
    _webMessages = null;
    _webLoadErrors = null;
    final web = _web;
    _web = null;
    if (web != null) {
      try {
        await web.dispose();
      } catch (_) {}
    }
    final stageDirectory = _stageDirectory;
    _stageDirectory = null;
    if (stageDirectory != null) {
      try {
        if (await stageDirectory.exists()) {
          await stageDirectory.delete(recursive: true);
        }
      } catch (_) {}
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

  void _onMessage(String message) {
    if (!mounted) return;
    Map<String, dynamic> data;
    try {
      data = jsonDecode(message) as Map<String, dynamic>;
    } catch (_) {
      return;
    }
    switch (data['type']) {
      case 'ready':
        unawaited(
          _web?.executeScript(
                'window.selfxLive.setReference(${jsonEncode(_reference)}); window.selfxLive.openCamera(${jsonEncode(widget.preferredCameraId ?? '')})',
              ) ??
              Future.value(),
        );
      case 'cameraReady':
        setState(() {
          _cameraReady = true;
        });
        if (_pendingStartAfterCamera) {
          _pendingStartAfterCamera = false;
          _start();
        }
      case 'cameraFrameInset':
        final fraction = data['fraction'];
        if (fraction is num && fraction >= 0 && fraction < 0.5) {
          setState(() => _cameraFrameInsetFraction = fraction.toDouble());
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
          _showResult = false;
          _sessionFailed = false;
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
        unawaited(_handleStopped(data));
      case 'playbackState':
        if (mounted) setState(() => _playbackPlaying = data['playing'] == true);
      case 'replayReady':
        if (mounted) {
          setState(() {
            _videoReplayAvailable = true;
            _resultAvailable = true;
          });
        }
      case 'playbackProgress':
        final position = data['position'];
        final duration = data['duration'];
        if (mounted && position is num && duration is num) {
          setState(() {
            _playbackDuration = duration.toDouble().clamp(0, double.infinity);
            if (!_playbackSeeking) {
              _playbackPosition = position.toDouble().clamp(
                0,
                _playbackDuration,
              );
            }
          });
        }
      case 'playbackSeekUnavailable':
        if (mounted) setState(() => _playbackSeekAvailable = false);
      case 'replayUnavailable':
        if (mounted) {
          setState(() {
            _videoReplayAvailable = false;
            _playbackPlaying = false;
            _resultAvailable = data['hasFrame'] == true;
          });
        }
      case 'error':
        final text = data['message'];
        if (data['source'] != 'camera') _timer?.cancel();
        setState(() {
          _error = text is String ? text : 'Live Try-On could not continue.';
          _connecting = false;
          if (data['source'] == 'camera') _cameraReady = false;
          if (data['source'] != 'camera') {
            _sessionFailed = true;
            _live = false;
            _ending = true;
          }
        });
      case 'streamInfo':
        debugPrint(
          'LIVE_TRYON_STREAM event=${data['event']} '
          'track=${data['trackWidth']}x${data['trackHeight']} '
          'video=${data['videoWidth']}x${data['videoHeight']} '
          'stage=${data['stageWidth']}x${data['stageHeight']} '
          'trackState=${data['trackState']} playbackState=${data['playbackState']} '
          'frameAgeMs=${data['frameAgeMs']} validFrameAgeMs=${data['validFrameAgeMs']} '
          'contentMargins=${data['contentLeftPct'] ?? '-'}%/'
          '${data['contentRightPct'] ?? '-'}% '
          'zoom=${data['zoom'] ?? '-'} codec=${data['mimeType'] ?? '-'} '
          'recordedBytes=${data['bytes'] ?? '-'}',
        );
      case 'startupTiming':
        debugPrint(
          'LIVE_TRYON_STARTUP stage=${data['stage'] ?? 'unknown'} '
          'elapsedMs=${data['elapsedMs'] ?? '-'}',
        );
      case 'diagnostic':
        debugPrint(
          'Live Try-On ${data['stage'] is String ? data['stage'] : 'unknown'}: '
          '${data['name'] is String ? data['name'] : 'UnknownError'} '
          '${data['code'] is String ? data['code'] : ''}',
        );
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
        await _web!.executeScript(
          'window.selfxLive.resolveSession(${jsonEncode(requestId)}, ${jsonEncode(session.connection)}, null)',
        );
      }
    } on KioskDeviceException catch (caught) {
      debugPrint('Live Try-On session failed: ${caught.code}');
      if (mounted) {
        setState(() => _error = caught.message);
        await _web!.executeScript(
          'window.selfxLive.resolveSession(${jsonEncode(requestId)}, null, ${jsonEncode(caught.message)})',
        );
      }
    } catch (error) {
      debugPrint('Live Try-On session failed: ${error.runtimeType}');
      if (mounted) {
        setState(
          () => _error = 'Live Try-On could not start. Please try again.',
        );
        await _web!.executeScript(
          'window.selfxLive.resolveSession(${jsonEncode(requestId)}, null, "Live Try-On unavailable")',
        );
      }
    }
  }

  Future<void> _handleStopped(Map<String, dynamic> data) async {
    _timer?.cancel();
    if (!mounted) return;
    final showResult = _showResultAfterStop;
    final reopenCamera = _reopenAfterStop;
    setState(() {
      _live = false;
      _connecting = false;
      _ending = false;
      _showResult = showResult;
      _resultAvailable = showResult && data['hasResult'] == true;
      _videoReplayAvailable = showResult && data['hasVideo'] == true;
      _playbackPlaying = false;
      _playbackSeeking = false;
      _cameraReady = false;
    });
    _showResultAfterStop = false;
    _reopenAfterStop = false;
    if (reopenCamera) {
      await _web?.executeScript(
        'window.selfxLive.openCamera(${jsonEncode(widget.preferredCameraId ?? '')})',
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
    if (_connecting || _ending || _live) return;
    try {
      final bytes = await _loadProductImage(product);
      final reference = await compute(_encodeReference, bytes);
      _product = product;
      _reference = reference;
      _pendingStartAfterCamera = true;
      setState(() {
        _selectedNextProduct = null;
        _showResult = false;
        _resultAvailable = false;
        _videoReplayAvailable = false;
        _playbackPlaying = false;
        _playbackSeekAvailable = true;
        _playbackPosition = 0;
        _playbackDuration = 0;
        _sessionFailed = false;
        _cameraReady = false;
        _error = null;
      });
      await _web?.executeScript(
        'window.selfxLive.setReference(${jsonEncode(reference)}); window.selfxLive.openCamera(${jsonEncode(widget.preferredCameraId ?? '')})',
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
      _resultAvailable = false;
      _videoReplayAvailable = false;
      _playbackPlaying = false;
      _playbackSeekAvailable = true;
      _playbackPosition = 0;
      _playbackDuration = 0;
      _sessionFailed = false;
      _connecting = true;
      _secondsLeft = _duration;
    });
    unawaited(_web!.executeScript('window.selfxLive.start()'));
  }

  void _retryCamera() {
    final web = _web;
    if (web == null || _connecting || _live || _ending) return;
    setState(() {
      _error = null;
      _cameraReady = false;
    });
    unawaited(
      web.executeScript(
        'window.selfxLive.openCamera(${jsonEncode(widget.preferredCameraId ?? '')})',
      ),
    );
  }

  Future<void> _stop({bool showResult = true}) async {
    if (_ending || _web == null || (!_connecting && !_live)) return;
    _timer?.cancel();
    _showResultAfterStop = showResult && _live;
    _reopenAfterStop = showResult && !_live;
    if (mounted) setState(() => _ending = true);
    try {
      await _web!.executeScript(
        'window.selfxLive.stop(${_showResultAfterStop ? 'true' : 'false'})',
      );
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
    await _web?.executeScript('window.selfxLive?.clearReplay()');
    if (mounted) Navigator.of(context).pop();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: _showResult ? SelfxKioskTokens.surface : Colors.black,
      body: LayoutBuilder(
        builder: (context, constraints) {
          final layout = KioskLayoutMetrics.fromConstraints(constraints);
          return _buildLive(context, layout);
        },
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
    final safePadding = MediaQuery.paddingOf(context);
    final cameraInset = _cameraReady && !_connecting && !_live && !_showResult
        ? _cameraFrameInsetFraction * layout.height
        : 0.0;
    final topInset = cameraInset > safePadding.top
        ? cameraInset
        : safePadding.top;
    final bottomInset = cameraInset > safePadding.bottom
        ? cameraInset
        : safePadding.bottom;
    final actionBottom = bottomInset + layout.scaled(24, small: 16, large: 34);
    final resultHeaderHeight =
        safePadding.top + layout.scaled(88, small: 72, large: 104);
    final openingCamera =
        !_cameraReady &&
        !_connecting &&
        !_live &&
        !_ending &&
        !_showResult &&
        _error == null;
    final transitioning = openingCamera || _connecting || _ending;
    return Column(
      children: [
        Expanded(
          child: Stack(
            fit: StackFit.expand,
            children: [
              ColoredBox(
                color: _showResult ? SelfxKioskTokens.surface : Colors.black,
                child: Padding(
                  padding: _showResult
                      ? EdgeInsets.fromLTRB(
                          layout.pagePadding,
                          resultHeaderHeight,
                          layout.pagePadding,
                          0,
                        )
                      : EdgeInsets.zero,
                  child: ClipRRect(
                    borderRadius: BorderRadius.circular(
                      _showResult ? layout.scaled(22, small: 16, large: 28) : 0,
                    ),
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
                        : Webview(
                            _web!,
                            permissionRequested: (url, kind, _) =>
                                Uri.tryParse(url)?.origin == _stageOrigin &&
                                    kind == WebviewPermissionKind.camera
                                ? WebviewPermissionDecision.allow
                                : WebviewPermissionDecision.deny,
                          ),
                  ),
                ),
              ),
              if (_showResult && !_resultAvailable)
                Positioned.fill(
                  top: resultHeaderHeight,
                  child: const Center(
                    child: Text(
                      'Try-On preview unavailable',
                      style: TextStyle(
                        color: Colors.white,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  ),
                ),
              if (_showResult)
                Positioned(
                  top: safePadding.top + layout.scaled(12, small: 8, large: 18),
                  left: layout.pagePadding,
                  right: layout.pagePadding,
                  child: SizedBox(
                    height: layout.scaled(62, small: 56, large: 72),
                    child: Stack(
                      alignment: Alignment.center,
                      children: [
                        Column(
                          mainAxisAlignment: MainAxisAlignment.center,
                          children: [
                            Text(
                              'Your Try-On',
                              style: TextStyle(
                                color: SelfxKioskTokens.textPrimary,
                                fontFamily: SelfxKioskTokens.headingFontFamily,
                                fontSize: layout.scaled(
                                  26,
                                  small: 23,
                                  large: 34,
                                ),
                                fontWeight: FontWeight.w800,
                              ),
                            ),
                            Text(
                              'Session ended',
                              style: TextStyle(
                                color: SelfxKioskTokens.textMuted,
                                fontSize: layout.scaled(
                                  16,
                                  small: 14,
                                  large: 20,
                                ),
                              ),
                            ),
                          ],
                        ),
                        Align(
                          alignment: Alignment.centerLeft,
                          child: IconButton.outlined(
                            key: const Key('live-try-on-result-back'),
                            tooltip: 'Back',
                            onPressed: _ending
                                ? null
                                : () => unawaited(_back()),
                            icon: const Icon(Icons.arrow_back),
                            style: IconButton.styleFrom(
                              backgroundColor: SelfxKioskTokens.surface,
                              side: const BorderSide(
                                color: SelfxKioskTokens.border,
                              ),
                              foregroundColor: SelfxKioskTokens.textPrimary,
                              minimumSize: const Size(48, 48),
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              if (!_showResult && !transitioning)
                Positioned(
                  top: topInset + layout.scaled(20, small: 12, large: 28),
                  left: layout.pagePadding,
                  right: layout.pagePadding,
                  child: Row(
                    children: [
                      _LiveOverlayButton(
                        key: const Key('live-try-on-back'),
                        icon: Icons.arrow_back,
                        label: 'Back',
                        onPressed: _ending ? null : () => unawaited(_back()),
                      ),
                      if (!_cameraReady ||
                          _live ||
                          _connecting ||
                          _showResult ||
                          _sessionFailed ||
                          _error != null) ...[
                        const SizedBox(width: 12),
                        Expanded(
                          child: Align(
                            alignment: Alignment.centerRight,
                            child: _LiveOverlayBadge(
                              label: _live
                                  ? 'Session ${_formatTime(_secondsLeft)}'
                                  : _connecting
                                  ? 'Connecting'
                                  : _showResult
                                  ? 'Session ended'
                                  : _sessionFailed
                                  ? 'Session interrupted'
                                  : _error != null
                                  ? 'Camera unavailable'
                                  : 'Opening camera',
                            ),
                          ),
                        ),
                      ],
                    ],
                  ),
                ),
              if (_error != null && !transitioning)
                Positioned(
                  left: layout.pagePadding,
                  right: layout.pagePadding,
                  bottom:
                      actionBottom + layout.scaled(88, small: 76, large: 100),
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
              if (_showResult && _videoReplayAvailable && !_playbackPlaying)
                Positioned.fill(
                  top: resultHeaderHeight,
                  bottom: layout.scaled(72, small: 64, large: 84),
                  child: Center(
                    child: Material(
                      color: Colors.black.withValues(alpha: 0.58),
                      shape: CircleBorder(
                        side: BorderSide(
                          color: Colors.white.withValues(alpha: 0.92),
                          width: 2,
                        ),
                      ),
                      child: IconButton(
                        key: const Key('live-try-on-center-play'),
                        tooltip: 'Play video',
                        onPressed: _togglePlayback,
                        icon: const Icon(Icons.play_arrow_rounded),
                        color: Colors.white,
                        iconSize: layout.scaled(52, small: 42, large: 62),
                        padding: EdgeInsets.all(
                          layout.scaled(16, small: 12, large: 20),
                        ),
                      ),
                    ),
                  ),
                ),
              if (_showResult && _videoReplayAvailable)
                Positioned(
                  left: layout.pagePadding + 8,
                  right: layout.pagePadding + 8,
                  bottom: 8,
                  child: _buildReplayControls(layout),
                ),
              if ((!_showResult || _live || _connecting) && !transitioning)
                Positioned(
                  left: 0,
                  right: 0,
                  bottom: actionBottom,
                  child: Padding(
                    padding: EdgeInsets.symmetric(
                      horizontal: layout.pagePadding,
                    ),
                    child: SelfxKioskButton(
                      key: const Key('live-try-on-start-stop'),
                      label: _ending
                          ? 'Ending session…'
                          : _live || _connecting
                          ? 'End session'
                          : _error != null && !_cameraReady && _web != null
                          ? 'Retry camera'
                          : _sessionFailed
                          ? 'Retry live try-on'
                          : 'Start live try-on',
                      icon: _live || _connecting
                          ? Icons.stop_outlined
                          : _error != null && !_cameraReady && _web != null
                          ? Icons.refresh
                          : Icons.play_arrow,
                      minHeight: layout.scaled(72, small: 62, large: 84),
                      iconSize: layout.scaled(28, small: 24, large: 34),
                      borderRadius: 999,
                      backgroundColor: SelfxKioskTokens.primary,
                      foregroundColor: Colors.white,
                      expanded: true,
                      mainAxisAlignment: MainAxisAlignment.center,
                      onPressed: _ending
                          ? null
                          : _live || _connecting
                          ? () => unawaited(_stop())
                          : _error != null && !_cameraReady && _web != null
                          ? _retryCamera
                          : canStart
                          ? _start
                          : null,
                    ),
                  ),
                ),
              if (transitioning)
                Positioned.fill(
                  child: _buildSessionTransition(
                    layout,
                    openingCamera: openingCamera,
                  ),
                ),
            ],
          ),
        ),
        if (_showResult) SafeArea(top: false, child: _buildCatalog(layout)),
      ],
    );
  }

  Widget _buildSessionTransition(
    KioskLayoutMetrics layout, {
    required bool openingCamera,
  }) {
    final ending = _ending;
    final iconSize = layout.scaled(
      190,
      small: 132,
      large: 220,
      extraLarge: 250,
    );
    return ColoredBox(
      color: openingCamera ? const Color(0xff08090d) : const Color(0xcc08090d),
      child: SafeArea(
        child: Padding(
          padding: EdgeInsets.symmetric(horizontal: layout.pagePadding),
          child: Column(
            children: [
              SizedBox(
                height: layout.scaled(76, small: 64, large: 88),
                child: Stack(
                  alignment: Alignment.center,
                  children: [
                    Align(
                      alignment: Alignment.centerLeft,
                      child: _LiveOverlayButton(
                        icon: Icons.arrow_back,
                        label: 'Back',
                        onPressed: ending ? null : () => unawaited(_back()),
                      ),
                    ),
                    Text(
                      'Live Try-On',
                      style: TextStyle(
                        color: Colors.white,
                        fontSize: layout.scaled(24, small: 18, large: 28),
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                    Align(
                      alignment: Alignment.centerRight,
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Icon(
                            Icons.access_time_rounded,
                            color: SelfxKioskTokens.primary,
                            size: layout.scaled(26, small: 20, large: 30),
                          ),
                          const SizedBox(width: 8),
                          Text(
                            ending
                                ? _formatTime(_secondsLeft)
                                : openingCamera
                                ? 'Opening'
                                : 'Starting',
                            style: TextStyle(
                              color: Colors.white,
                              fontSize: layout.scaled(22, small: 16, large: 26),
                              fontWeight: FontWeight.w700,
                              fontFeatures: const [
                                FontFeature.tabularFigures(),
                              ],
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
              Expanded(
                child: Center(
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      SizedBox(
                        width: iconSize,
                        height: iconSize,
                        child: Stack(
                          alignment: Alignment.center,
                          children: [
                            Container(
                              decoration: BoxDecoration(
                                shape: BoxShape.circle,
                                boxShadow: [
                                  BoxShadow(
                                    color: SelfxKioskTokens.primary.withValues(
                                      alpha: 0.18,
                                    ),
                                    blurRadius: iconSize * 0.35,
                                    spreadRadius: iconSize * 0.04,
                                  ),
                                ],
                              ),
                            ),
                            SizedBox.expand(
                              child: CircularProgressIndicator(
                                strokeWidth: layout.scaled(
                                  9,
                                  small: 7,
                                  large: 11,
                                ),
                                color: SelfxKioskTokens.primary,
                                backgroundColor: SelfxKioskTokens.primary
                                    .withValues(alpha: 0.2),
                              ),
                            ),
                            Icon(
                              openingCamera
                                  ? Icons.camera_alt_outlined
                                  : Icons.videocam_outlined,
                              color: Colors.white,
                              size: iconSize * 0.4,
                            ),
                          ],
                        ),
                      ),
                      SizedBox(height: layout.scaled(54, small: 28, large: 62)),
                      Text(
                        ending
                            ? 'Ending session…'
                            : openingCamera
                            ? 'Opening camera…'
                            : 'Starting Live Try-On…',
                        textAlign: TextAlign.center,
                        style: TextStyle(
                          color: Colors.white,
                          fontSize: layout.scaled(42, small: 30, large: 48),
                          fontWeight: FontWeight.w800,
                        ),
                      ),
                      const SizedBox(height: 12),
                      Text(
                        ending
                            ? 'Preparing your replay.'
                            : openingCamera
                            ? 'Please wait.'
                            : 'Connecting to your camera and preparing your session.',
                        textAlign: TextAlign.center,
                        style: TextStyle(
                          color: Colors.white70,
                          fontSize: layout.scaled(24, small: 18, large: 28),
                          fontWeight: FontWeight.w500,
                        ),
                      ),
                    ],
                  ),
                ),
              ),
              Padding(
                padding: EdgeInsets.only(
                  bottom: layout.scaled(24, small: 12, large: 32),
                ),
                child: ConstrainedBox(
                  constraints: const BoxConstraints(maxWidth: 680),
                  child: Container(
                    width: double.infinity,
                    height: layout.scaled(86, small: 68, large: 96),
                    decoration: BoxDecoration(
                      color: const Color(0xff24252b),
                      borderRadius: BorderRadius.circular(999),
                    ),
                    child: Row(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        SizedBox(
                          width: layout.scaled(28, small: 22, large: 32),
                          height: layout.scaled(28, small: 22, large: 32),
                          child: const CircularProgressIndicator(
                            strokeWidth: 3,
                            color: Colors.white70,
                          ),
                        ),
                        const SizedBox(width: 18),
                        Text(
                          'Please wait…',
                          style: TextStyle(
                            color: Colors.white70,
                            fontSize: layout.scaled(28, small: 22, large: 32),
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  void _togglePlayback() {
    final web = _web;
    if (web != null) {
      unawaited(web.executeScript('window.selfxLive.togglePlayback()'));
    }
  }

  void _replay() {
    final web = _web;
    if (web != null) unawaited(web.executeScript('window.selfxLive.replay()'));
  }

  Widget _buildReplayControls(KioskLayoutMetrics layout) {
    final duration = _playbackDuration;
    return DecoratedBox(
      decoration: BoxDecoration(
        color: Colors.black.withValues(alpha: 0.72),
        borderRadius: BorderRadius.circular(18),
      ),
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 4),
        child: Row(
          children: [
            IconButton(
              key: const Key('live-try-on-play-pause'),
              tooltip: _playbackPlaying ? 'Pause video' : 'Play video',
              onPressed: _togglePlayback,
              icon: Icon(_playbackPlaying ? Icons.pause : Icons.play_arrow),
              color: Colors.white,
              iconSize: layout.scaled(28, small: 24, large: 32),
            ),
            Text(
              _formatPlaybackTime(_playbackPosition),
              style: const TextStyle(
                color: Colors.white,
                fontWeight: FontWeight.w700,
              ),
            ),
            Expanded(
              child: SliderTheme(
                data: SliderTheme.of(context).copyWith(
                  activeTrackColor: Colors.white,
                  inactiveTrackColor: Colors.white54,
                  thumbColor: Colors.white,
                  trackHeight: 3,
                ),
                child: Slider(
                  key: const Key('live-try-on-timeline'),
                  value: duration > 0
                      ? _playbackPosition.clamp(0, duration).toDouble()
                      : 0,
                  min: 0,
                  max: duration > 0 ? duration : 1,
                  onChangeStart: duration > 0 && _playbackSeekAvailable
                      ? (_) => setState(() => _playbackSeeking = true)
                      : null,
                  onChanged: duration > 0 && _playbackSeekAvailable
                      ? (value) => setState(() => _playbackPosition = value)
                      : null,
                  onChangeEnd: duration > 0 && _playbackSeekAvailable
                      ? (value) {
                          setState(() => _playbackSeeking = false);
                          unawaited(
                            _web?.executeScript(
                                  'window.selfxLive.seekTo($value)',
                                ) ??
                                Future.value(),
                          );
                        }
                      : null,
                ),
              ),
            ),
            Text(
              duration > 0 ? _formatPlaybackTime(duration) : '--:--',
              style: const TextStyle(
                color: Colors.white,
                fontWeight: FontWeight.w700,
              ),
            ),
            Container(
              height: 28,
              width: 1,
              margin: const EdgeInsets.symmetric(horizontal: 4),
              color: Colors.white54,
            ),
            TextButton.icon(
              key: const Key('live-try-on-replay'),
              onPressed: _replay,
              icon: const Icon(Icons.replay, size: 22),
              label: const Text('Replay'),
              style: TextButton.styleFrom(
                foregroundColor: Colors.white,
                padding: const EdgeInsets.symmetric(horizontal: 4),
                minimumSize: const Size(72, 48),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildCatalog(KioskLayoutMetrics layout) {
    final productHeight = layout.scaled(148, small: 126, large: 176);
    return Container(
      color: SelfxKioskTokens.surface,
      padding: EdgeInsets.fromLTRB(
        layout.pagePadding,
        layout.scaled(16, small: 12, large: 20),
        layout.pagePadding,
        layout.scaled(12, small: 8, large: 16),
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Align(
            alignment: Alignment.centerLeft,
            child: Text(
              'Try another garment',
              style: TextStyle(
                color: SelfxKioskTokens.textPrimary,
                fontFamily: SelfxKioskTokens.headingFontFamily,
                fontSize: layout.scaled(23, small: 20, large: 28),
                fontWeight: FontWeight.w800,
              ),
            ),
          ),
          const SizedBox(height: 10),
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
          const SizedBox(height: 10),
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
                        return _PulsingLoadMoreCard(
                          key: const Key('live-try-on-load-more'),
                          width: layout.scaled(140, small: 112, large: 170),
                          height: productHeight,
                          loading: _loadingMore,
                          onTap: () =>
                              unawaited(_loadResultCatalog(more: true)),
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
                        width: layout.scaled(140, small: 118, large: 170),
                      );
                    },
                  ),
          ),
          const SizedBox(height: 16),
          SelfxKioskButton(
            key: const Key('live-try-on-home'),
            label: _selectedNextProduct == null ? 'Back to Home' : 'Continue',
            icon: _selectedNextProduct == null
                ? Icons.home_outlined
                : Icons.arrow_forward,
            expanded: true,
            mainAxisAlignment: MainAxisAlignment.center,
            minHeight: layout.scaled(60, small: 52, large: 68),
            borderRadius: layout.scaled(16, small: 14, large: 20),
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
    await _web?.executeScript('window.selfxLive?.clearReplay()');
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
    color: Colors.black.withValues(alpha: 0.35),
    shape: StadiumBorder(
      side: BorderSide(color: Colors.white.withValues(alpha: 0.95)),
    ),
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
        maxLines: 1,
        overflow: TextOverflow.ellipsis,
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
            color: selected ? Colors.white : SelfxKioskTokens.textPrimary,
          ),
          const SizedBox(width: 6),
          Text(label),
        ],
      ),
      selected: selected,
      onSelected: onTap == null ? null : (_) => onTap!(),
      selectedColor: SelfxKioskTokens.primary,
      labelStyle: TextStyle(
        color: selected ? Colors.white : SelfxKioskTokens.textPrimary,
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

class _PulsingLoadMoreCard extends StatefulWidget {
  const _PulsingLoadMoreCard({
    super.key,
    required this.width,
    required this.height,
    required this.loading,
    required this.onTap,
  });

  final double width;
  final double height;
  final bool loading;
  final VoidCallback onTap;

  @override
  State<_PulsingLoadMoreCard> createState() => _PulsingLoadMoreCardState();
}

class _PulsingLoadMoreCardState extends State<_PulsingLoadMoreCard>
    with SingleTickerProviderStateMixin {
  late final AnimationController _pulse = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 950),
  )..repeat(reverse: true);

  @override
  void dispose() {
    _pulse.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => AnimatedBuilder(
    animation: _pulse,
    builder: (context, child) => Transform.scale(
      scale: widget.loading ? 1 : 0.98 + _pulse.value * 0.02,
      child: child,
    ),
    child: SizedBox(
      width: widget.width,
      height: widget.height,
      child: Material(
        color: SelfxKioskTokens.surface,
        borderRadius: BorderRadius.circular(14),
        child: InkWell(
          onTap: widget.loading ? null : widget.onTap,
          borderRadius: BorderRadius.circular(14),
          child: Container(
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(14),
              border: Border.all(color: SelfxKioskTokens.primary, width: 1.5),
            ),
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                if (widget.loading)
                  const SizedBox(
                    width: 28,
                    height: 28,
                    child: CircularProgressIndicator(
                      strokeWidth: 2.5,
                      color: SelfxKioskTokens.primary,
                    ),
                  )
                else
                  Icon(
                    Icons.add_circle_outline,
                    color: SelfxKioskTokens.primary,
                    size: widget.height * 0.28,
                  ),
                const SizedBox(height: 8),
                Text(
                  widget.loading ? 'Loading…' : 'Load more',
                  style: TextStyle(
                    color: SelfxKioskTokens.primary,
                    fontWeight: FontWeight.w700,
                    fontSize: widget.height * 0.12,
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    ),
  );
}

String _formatTime(int seconds) =>
    '${(seconds ~/ 60).toString().padLeft(2, '0')}:${(seconds % 60).toString().padLeft(2, '0')}';

String _formatPlaybackTime(double seconds) {
  final total = seconds.floor().clamp(0, 359999);
  return '${total ~/ 60}:${(total % 60).toString().padLeft(2, '0')}';
}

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
