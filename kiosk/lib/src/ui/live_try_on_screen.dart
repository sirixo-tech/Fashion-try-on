import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'dart:typed_data';

import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:http/http.dart' as http;
import 'package:image/image.dart' as image;
import 'package:qr_flutter/qr_flutter.dart';
import 'package:webview_flutter/webview_flutter.dart';
import 'package:webview_flutter_android/webview_flutter_android.dart';

import '../catalog/kiosk_catalog_models.dart';
import '../device/kiosk_device_models.dart';
import '../live_try_on/kiosk_live_try_on_gateway.dart';
import '../theme/selfx_kiosk_theme.dart';
import 'kiosk_chrome.dart';
import 'selfx_kiosk_button.dart';
import 'selfx_logo.dart';

class LiveTryOnScreen extends StatefulWidget {
  const LiveTryOnScreen({
    super.key,
    required this.product,
    required this.gateway,
  });

  final KioskCatalogProduct product;
  final KioskLiveTryOnGateway gateway;

  @override
  State<LiveTryOnScreen> createState() => _LiveTryOnScreenState();
}

class _LiveTryOnScreenState extends State<LiveTryOnScreen>
    with WidgetsBindingObserver {
  static const _permission = MethodChannel('selfx/live_camera_permission');
  WebViewController? _web;
  Timer? _timer;
  final _recording = BytesBuilder(copy: false);
  Uint8List? _pendingVideo;
  List<({String id, String label})> _cameras = const [];
  String _cameraId = '';
  String? _reference;
  String? _sessionId;
  String? _shareUrl;
  String? _error;
  int _duration = 0;
  int _secondsLeft = 0;
  bool _cameraReady = false;
  bool _connecting = false;
  bool _live = false;
  bool _ending = false;
  bool _saving = false;
  bool _recordingUnavailable = false;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    unawaited(_initialize());
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.inactive ||
        state == AppLifecycleState.paused) {
      unawaited(_stop(reopen: false));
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
          _web?.runJavaScript('window.selfxLive.openCamera()') ??
              Future.value(),
        );
      case 'cameras':
        final cameras = (data['cameras'] as List? ?? const [])
            .whereType<Map<String, dynamic>>()
            .map(
              (item) => (
                id: item['id'] is String ? item['id'] as String : '',
                label: item['label'] is String
                    ? item['label'] as String
                    : 'Camera',
              ),
            )
            .toList();
        setState(() {
          _cameras = cameras;
          if (_cameraId.isEmpty && cameras.isNotEmpty) {
            _cameraId = cameras.first.id;
          }
        });
      case 'cameraReady':
        setState(() {
          _cameraReady = true;
          _error = null;
        });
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
        });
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
      case 'recordingChunk':
        final raw = data['data'];
        if (raw is! String || _recordingUnavailable) return;
        try {
          final bytes = base64Decode(raw);
          if (_recording.length + bytes.length > 40 * 1024 * 1024) {
            setState(() => _recordingUnavailable = true);
            return;
          }
          _recording.add(bytes);
        } catch (_) {
          setState(() => _recordingUnavailable = true);
        }
      case 'recordingComplete':
        unawaited(_saveRecording());
      case 'recordingUnavailable':
        setState(() => _recordingUnavailable = true);
      case 'stopped':
        _timer?.cancel();
        setState(() {
          _live = false;
          _connecting = false;
          _ending = false;
        });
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
        widget.product.id,
        requestId,
        queue: data['queue'] == true,
      );
      _sessionId = session.id;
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

  Future<void> _saveRecording() async {
    final sessionId = _sessionId;
    if (sessionId == null || _recordingUnavailable || _saving) {
      return;
    }
    final video = _pendingVideo ?? _recording.takeBytes();
    if (video.isEmpty) return;
    _pendingVideo = video;
    setState(() => _saving = true);
    try {
      final url = await widget.gateway.saveRecording(sessionId, video);
      if (mounted) {
        setState(() {
          _shareUrl = url;
          _pendingVideo = null;
          _error = null;
        });
      }
    } catch (_) {
      if (mounted) {
        setState(
          () => _error = 'Session video could not be saved. Please try again.',
        );
      }
    } finally {
      if (mounted) setState(() => _saving = false);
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
    _recording.takeBytes();
    _pendingVideo = null;
    setState(() {
      _shareUrl = null;
      _sessionId = null;
      _error = null;
      _recordingUnavailable = false;
      _connecting = true;
      _secondsLeft = _duration;
    });
    unawaited(_web!.runJavaScript('window.selfxLive.start()'));
  }

  Future<void> _stop({bool reopen = true}) async {
    if (_ending || _web == null || (!_connecting && !_live)) return;
    _timer?.cancel();
    if (mounted) setState(() => _ending = true);
    try {
      await _web!.runJavaScript(
        'window.selfxLive.stop(${reopen ? 'true' : 'false'})',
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
    await _stop(reopen: false);
    if (mounted) Navigator.of(context).pop();
  }

  void _showDownload() {
    final url = _shareUrl;
    if (url == null) return;
    showDialog<void>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Download session'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            QrImageView(data: url, size: 240),
            const SizedBox(height: 12),
            const Text('Scan with your phone to view and download your video.'),
          ],
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(context).pop(),
            child: const Text('Close'),
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final canStart =
        _cameraReady &&
        _reference != null &&
        !_connecting &&
        !_live &&
        !_ending &&
        !_saving &&
        !_recordingUnavailable &&
        _pendingVideo == null;
    final status = _live
        ? 'Live'
        : _connecting
        ? 'Connecting'
        : _cameraReady
        ? 'Camera ready'
        : 'Opening camera';
    return KioskScaffold(
      title: 'Live Try-On',
      subtitle: widget.product.name,
      background: const ColoredBox(color: SelfxKioskTokens.surface),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              IconButton(
                key: const Key('live-try-on-back'),
                onPressed: () => unawaited(_back()),
                icon: const Icon(Icons.arrow_back),
                tooltip: 'Back',
              ),
              const Expanded(
                child: Center(child: SelfxLogo(height: 48, maxWidth: 190)),
              ),
              const SizedBox(width: 48),
            ],
          ),
          const SizedBox(height: 12),
          Text(
            'Live Try-On',
            textAlign: TextAlign.center,
            style: Theme.of(context).textTheme.headlineMedium,
          ),
          const SizedBox(height: 12),
          if (_cameras.length > 1 && !_live && !_connecting)
            DropdownButtonFormField<String>(
              key: const Key('live-try-on-camera'),
              initialValue: _cameraId,
              decoration: const InputDecoration(labelText: 'Camera'),
              items: [
                for (final camera in _cameras)
                  DropdownMenuItem(value: camera.id, child: Text(camera.label)),
              ],
              onChanged: (value) {
                if (value == null || _web == null) return;
                setState(() {
                  _cameraId = value;
                  _cameraReady = false;
                });
                unawaited(
                  _web!.runJavaScript(
                    'window.selfxLive.openCamera(${jsonEncode(value)})',
                  ),
                );
              },
            ),
          const SizedBox(height: 10),
          Expanded(
            child: ClipRRect(
              borderRadius: BorderRadius.circular(18),
              child: ColoredBox(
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
            ),
          ),
          const SizedBox(height: 10),
          Row(
            children: [
              Text(status, style: Theme.of(context).textTheme.titleMedium),
              const Spacer(),
              Text(
                'Session  ${_formatTime(_secondsLeft)}',
                style: Theme.of(context).textTheme.titleMedium,
              ),
            ],
          ),
          if (_error != null)
            Padding(
              padding: const EdgeInsets.only(top: 8),
              child: Text(
                _error!,
                textAlign: TextAlign.center,
                style: const TextStyle(color: SelfxKioskTokens.danger),
              ),
            ),
          if (_recordingUnavailable)
            const Padding(
              padding: EdgeInsets.only(top: 8),
              child: Text(
                'Session recording is unavailable on this kiosk.',
                textAlign: TextAlign.center,
              ),
            ),
          const SizedBox(height: 12),
          Row(
            children: [
              Expanded(
                child: SelfxKioskButton(
                  key: const Key('live-try-on-start-stop'),
                  label: _live || _connecting
                      ? 'End session'
                      : 'Start live try-on',
                  icon: _live || _connecting
                      ? Icons.stop_outlined
                      : Icons.play_arrow,
                  variant: SelfxKioskButtonVariant.primary,
                  minHeight: 56,
                  onPressed: _ending
                      ? null
                      : _live || _connecting
                      ? () => unawaited(_stop())
                      : canStart
                      ? _start
                      : null,
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: SelfxKioskButton(
                  key: const Key('live-try-on-download'),
                  label: _saving
                      ? 'Saving video…'
                      : _pendingVideo != null
                      ? 'Retry saving video'
                      : 'Download session',
                  icon: Icons.download_outlined,
                  variant: SelfxKioskButtonVariant.secondary,
                  minHeight: 56,
                  onPressed: _saving
                      ? null
                      : _shareUrl != null
                      ? _showDownload
                      : _pendingVideo != null
                      ? () => unawaited(_saveRecording())
                      : null,
                ),
              ),
            ],
          ),
        ],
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
