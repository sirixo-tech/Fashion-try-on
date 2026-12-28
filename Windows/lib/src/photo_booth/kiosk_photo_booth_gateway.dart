import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'dart:typed_data';

import 'package:http/http.dart' as http;
import 'package:http_parser/http_parser.dart';
import 'package:path_provider/path_provider.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../device/kiosk_device_models.dart';
import '../device/kiosk_device_session_controller.dart';

class PhotoBoothLook {
  const PhotoBoothLook(
    this.category,
    this.option,
    this.label, {
    this.thumbnailPath,
    this.hidden = false,
  });
  final String category;
  final String option;
  final String label;
  final String? thumbnailPath;
  final bool hidden;
}

abstract class KioskPhotoBoothGateway {
  Future<List<PhotoBoothLook>?> loadPresets();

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
  Future<List<PhotoBoothLook>?> loadPresets() async => null;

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

  static const _cacheKey = 'photo_booth_preset_cache_v1';

  @override
  Future<List<PhotoBoothLook>?> loadPresets() async {
    try {
      final presets = await deviceController.withDeviceAccess((token) async {
        final response = await _client
            .get(
              Uri.parse('$apiBaseUrl/api/v1/kiosk/photo-booth/presets'),
              headers: {HttpHeaders.authorizationHeader: 'Bearer $token'},
            )
            .timeout(const Duration(seconds: 20));
        if (response.statusCode != 200) return null;
        final body = jsonDecode(response.body);
        final records = body is Map<String, dynamic> ? body['data'] : null;
        if (records is! List) return null;
        final directory = await getApplicationSupportDirectory();
        final oldCache = await _readCacheRecords();
        final cached = <Map<String, Object?>>[];
        final looks = <PhotoBoothLook>[];
        for (final record in records) {
          if (record is! Map<String, dynamic>) continue;
          final category = record['category'];
          final code = record['code'];
          final label = record['name'];
          final thumbnailUrl = record['thumbnailUrl'];
          final id = record['id'];
          final version = record['version'];
          if (category is! String ||
              code is! String ||
              label is! String ||
              thumbnailUrl is! String ||
              id is! String ||
              !RegExp(
                r'^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$',
              ).hasMatch(id) ||
              version is! int ||
              Uri.tryParse(thumbnailUrl)?.scheme != 'https') {
            continue;
          }
          final previous = oldCache[id];
          var path = previous?['path'];
          if (previous?['version'] != version ||
              path is! String ||
              !await File(path).exists()) {
            final image = await _client
                .get(Uri.parse(thumbnailUrl))
                .timeout(const Duration(seconds: 20));
            if (image.statusCode != 200 || image.bodyBytes.isEmpty) continue;
            final file = File('${directory.path}/photo-booth-$id.webp');
            await file.writeAsBytes(image.bodyBytes, flush: true);
            path = file.path;
          }
          cached.add({
            'id': id,
            'category': category,
            'code': code,
            'label': label,
            'version': version,
            'path': path,
          });
          looks.add(PhotoBoothLook(category, code, label, thumbnailPath: path));
        }
        final hiddenDefaults = body['hiddenDefaults'];
        if (hiddenDefaults is List) {
          for (final item in hiddenDefaults) {
            if (item is! Map<String, dynamic>) continue;
            final category = item['category'];
            final code = item['code'];
            if (category is! String || code is! String) continue;
            cached.add({
              'id': 'hidden:$category:$code',
              'category': category,
              'code': code,
              'hidden': true,
            });
            looks.add(PhotoBoothLook(category, code, '', hidden: true));
          }
        }
        await (await SharedPreferences.getInstance()).setString(
          _cacheKey,
          jsonEncode(cached),
        );
        return looks;
      });
      if (presets != null) return presets;
    } catch (_) {
      // The last downloaded catalogue remains available when the network is down.
    }
    return _readCachedPresets();
  }

  Future<List<PhotoBoothLook>?> _readCachedPresets() async {
    try {
      final looks = <PhotoBoothLook>[];
      for (final value in (await _readCacheRecords()).values) {
        final category = value['category'];
        final code = value['code'];
        final label = value['label'];
        final path = value['path'];
        if (value['hidden'] == true && category is String && code is String) {
          looks.add(PhotoBoothLook(category, code, '', hidden: true));
          continue;
        }
        if (category is! String ||
            code is! String ||
            label is! String ||
            path is! String ||
            !await File(path).exists()) {
          continue;
        }
        looks.add(PhotoBoothLook(category, code, label, thumbnailPath: path));
      }
      return looks;
    } catch (_) {
      return null;
    }
  }

  Future<Map<String, Map<String, dynamic>>> _readCacheRecords() async {
    try {
      final raw = (await SharedPreferences.getInstance()).getString(_cacheKey);
      if (raw == null) return {};
      final values = jsonDecode(raw);
      if (values is! List) return {};
      return {
        for (final value in values)
          if (value is Map<String, dynamic> && value['id'] is String)
            value['id'] as String: value,
      };
    } catch (_) {
      return {};
    }
  }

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
