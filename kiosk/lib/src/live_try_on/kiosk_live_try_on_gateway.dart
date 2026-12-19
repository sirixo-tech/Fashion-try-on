import 'dart:convert';
import 'dart:io';
import 'dart:typed_data';

import 'package:http/http.dart' as http;
import 'package:http_parser/http_parser.dart';

import '../device/kiosk_device_models.dart';
import '../device/kiosk_device_session_controller.dart';

class KioskLiveSession {
  const KioskLiveSession({
    required this.id,
    required this.durationSeconds,
    required this.connection,
  });
  final String id;
  final int durationSeconds;
  final Map<String, dynamic> connection;
}

abstract class KioskLiveTryOnGateway {
  Future<int> sessionDurationSeconds();
  Future<KioskLiveSession> createSession(
    String productId,
    String requestId, {
    required bool queue,
  });
  Future<String> saveRecording(String sessionId, Uint8List video);
}

class UnavailableKioskLiveTryOnGateway implements KioskLiveTryOnGateway {
  const UnavailableKioskLiveTryOnGateway();

  @override
  Future<int> sessionDurationSeconds() async =>
      throw const KioskDeviceException(
        'LIVE_TRY_ON_UNAVAILABLE',
        'Live Try-On is unavailable.',
      );

  @override
  Future<KioskLiveSession> createSession(
    String productId,
    String requestId, {
    required bool queue,
  }) async => throw const KioskDeviceException(
    'LIVE_TRY_ON_UNAVAILABLE',
    'Live Try-On is unavailable.',
  );

  @override
  Future<String> saveRecording(String sessionId, Uint8List video) async =>
      throw const KioskDeviceException(
        'LIVE_TRY_ON_UNAVAILABLE',
        'Live Try-On is unavailable.',
      );
}

class SelfxKioskLiveTryOnGateway implements KioskLiveTryOnGateway {
  SelfxKioskLiveTryOnGateway({
    required this.apiBaseUrl,
    required this.deviceController,
    http.Client? client,
  }) : _client = client ?? http.Client();

  final String apiBaseUrl;
  final KioskDeviceSessionController deviceController;
  final http.Client _client;

  @override
  Future<int> sessionDurationSeconds() =>
      deviceController.withDeviceAccess((token) async {
        final response = await _client
            .get(
              Uri.parse('$apiBaseUrl/api/v1/kiosk/live-try-on/settings'),
              headers: {HttpHeaders.authorizationHeader: 'Bearer $token'},
            )
            .timeout(const Duration(seconds: 20));
        _check(response);
        final json = jsonDecode(response.body);
        final seconds = json is Map<String, dynamic>
            ? json['sessionDurationSeconds']
            : null;
        if (seconds is! int || seconds < 10 || seconds > 120) throw _invalid();
        return seconds;
      });

  @override
  Future<KioskLiveSession> createSession(
    String productId,
    String requestId, {
    required bool queue,
  }) => deviceController.withDeviceAccess((token) async {
    final response = await _client
        .post(
          Uri.parse('$apiBaseUrl/api/v1/kiosk/live-try-on/sessions'),
          headers: {
            HttpHeaders.authorizationHeader: 'Bearer $token',
            HttpHeaders.contentTypeHeader: 'application/json',
            'Idempotency-Key': requestId,
          },
          body: jsonEncode({
            'productId': productId,
            'queue': queue,
            'consentAccepted': true,
          }),
        )
        .timeout(const Duration(seconds: 30));
    _check(response);
    final json = jsonDecode(response.body);
    if (json is! Map<String, dynamic> ||
        json['selfxSessionId'] is! String ||
        json['sessionDurationSeconds'] is! int ||
        json['connection'] is! Map<String, dynamic>) {
      throw _invalid();
    }
    return KioskLiveSession(
      id: json['selfxSessionId'] as String,
      durationSeconds: json['sessionDurationSeconds'] as int,
      connection: json['connection'] as Map<String, dynamic>,
    );
  });

  @override
  Future<String> saveRecording(
    String sessionId,
    Uint8List video,
  ) => deviceController.withDeviceAccess((token) async {
    final request = http.MultipartRequest(
      'POST',
      Uri.parse(
        '$apiBaseUrl/api/v1/kiosk/live-try-on/sessions/$sessionId/recording',
      ),
    );
    request.headers[HttpHeaders.authorizationHeader] = 'Bearer $token';
    request.files.add(
      http.MultipartFile.fromBytes(
        'video',
        video,
        filename: 'session.webm',
        contentType: MediaType('video', 'webm'),
      ),
    );
    final streamed = await _client
        .send(request)
        .timeout(const Duration(seconds: 120));
    final response = await http.Response.fromStream(streamed);
    _check(response);
    final json = jsonDecode(response.body);
    final url = json is Map<String, dynamic> ? json['shareUrl'] : null;
    if (url is! String || Uri.tryParse(url)?.hasScheme != true) {
      throw _invalid();
    }
    return url;
  });

  void _check(http.Response response) {
    if (response.statusCode == 401) {
      throw const KioskDeviceException(
        'KIOSK_ACCESS_TOKEN_EXPIRED',
        'Kiosk session expired.',
      );
    }
    if (response.statusCode == 402) {
      throw const KioskDeviceException(
        'LIVE_TRY_ON_INSUFFICIENT_CREDITS',
        'Insufficient credits for Live Try-On.',
      );
    }
    if (response.statusCode == 403) {
      throw const KioskDeviceException(
        'LIVE_TRY_ON_UNAVAILABLE',
        'Live Try-On is not available for this Store.',
      );
    }
    if (response.statusCode < 200 || response.statusCode >= 300) {
      throw const KioskDeviceException(
        'LIVE_TRY_ON_FAILED',
        'Live Try-On could not be completed. Please try again.',
      );
    }
  }

  KioskDeviceException _invalid() => const KioskDeviceException(
    'LIVE_TRY_ON_RESPONSE_INVALID',
    'Live Try-On could not be completed. Please try again.',
  );
}
