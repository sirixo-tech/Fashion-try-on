import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'dart:typed_data';

import 'package:http/http.dart' as http;
import 'package:http_parser/http_parser.dart';

import '../device/kiosk_device_models.dart';
import '../device/kiosk_device_session_controller.dart';

class PhotoBoothLook {
  const PhotoBoothLook(this.category, this.option, this.label);
  final String category;
  final String option;
  final String label;
}

abstract class KioskPhotoBoothGateway {
  Future<PhotoBoothResult> generate(
    String photoPath,
    PhotoBoothLook look,
    DateTime consentAcceptedAt,
  );
}

class PhotoBoothResult {
  const PhotoBoothResult({required this.image, required this.shareUrl});
  final Uint8List image;
  final String shareUrl;
}

class UnavailableKioskPhotoBoothGateway implements KioskPhotoBoothGateway {
  const UnavailableKioskPhotoBoothGateway();
  @override
  Future<PhotoBoothResult> generate(
    String photoPath,
    PhotoBoothLook look,
    DateTime consentAcceptedAt,
  ) async => throw const KioskDeviceException(
    'PHOTO_BOOTH_UNAVAILABLE',
    'Photo Booth is unavailable.',
  );
}

class SelfxKioskPhotoBoothGateway implements KioskPhotoBoothGateway {
  SelfxKioskPhotoBoothGateway({
    required this.apiBaseUrl,
    required this.deviceController,
    http.Client? client,
  }) : _client = client ?? http.Client();

  final String apiBaseUrl;
  final KioskDeviceSessionController deviceController;
  final http.Client _client;

  @override
  Future<PhotoBoothResult> generate(
    String photoPath,
    PhotoBoothLook look,
    DateTime consentAcceptedAt,
  ) async {
    final file = File(photoPath);
    if (!await file.exists()) {
      throw const KioskDeviceException(
        'PHOTO_BOOTH_PHOTO_MISSING',
        'Photo is unavailable. Please try again.',
      );
    }
    return deviceController.withDeviceAccess((token) async {
      final request = http.MultipartRequest(
        'POST',
        Uri.parse('$apiBaseUrl/api/v1/kiosk/photo-booth/generate'),
      );
      request.headers[HttpHeaders.authorizationHeader] = 'Bearer $token';
      request.fields.addAll({
        'category': look.category,
        'option': look.option,
        'consentAcceptedAt': consentAcceptedAt.toUtc().toIso8601String(),
      });
      final contentType = switch (photoPath.toLowerCase()) {
        final path when path.endsWith('.png') => MediaType('image', 'png'),
        final path when path.endsWith('.webp') => MediaType('image', 'webp'),
        _ => MediaType('image', 'jpeg'),
      };
      request.files.add(
        await http.MultipartFile.fromPath(
          'personImage',
          photoPath,
          contentType: contentType,
        ),
      );
      final streamed = await _client
          .send(request)
          .timeout(const Duration(seconds: 120));
      final response = await http.Response.fromStream(streamed);
      if (response.statusCode == 401) {
        throw const KioskDeviceException(
          'KIOSK_ACCESS_TOKEN_EXPIRED',
          'Kiosk session expired.',
        );
      }
      if (response.statusCode != 201 && response.statusCode != 200) {
        throw const KioskDeviceException(
          'PHOTO_BOOTH_GENERATION_FAILED',
          'Photo generation could not be completed. Please try again.',
        );
      }
      final json = jsonDecode(response.body);
      final dataUri = json is Map<String, dynamic>
          ? json['imageDataUri']
          : null;
      final shareUrl = json is Map<String, dynamic> ? json['shareUrl'] : null;
      if (dataUri is! String ||
          !dataUri.startsWith('data:image/') ||
          !dataUri.contains(';base64,')) {
        throw const KioskDeviceException(
          'PHOTO_BOOTH_RESULT_INVALID',
          'Generated photo could not be displayed.',
        );
      }
      if (shareUrl is! String ||
          !(shareUrl.startsWith('https://') ||
              shareUrl.startsWith('http://'))) {
        throw const KioskDeviceException(
          'PHOTO_BOOTH_RESULT_INVALID',
          'Photo handoff is unavailable.',
        );
      }
      return PhotoBoothResult(
        image: base64Decode(dataUri.split(';base64,').last),
        shareUrl: shareUrl,
      );
    });
  }
}
