import 'dart:ui';

import '../idle/kiosk_idle_presentation.dart';
import '../session/capture_audio_service.dart';
import '../tryon/kiosk_garment_input.dart';

enum RuntimeKioskIdleMode { static, slideshow }

enum RuntimeKioskSoundProfile { selfxSignature, soft, studio, minimal, muted }

enum RuntimeKioskAssetType {
  bundledImage,
  bundledVideo,
  remoteImage,
  remoteVideo,
}

enum RuntimeTryOnCapability { garmentTryOn, jewelleryTryOn }

enum RuntimeKioskModule { garments, jewellery, funnyImages, liveTryOn }

extension RuntimeKioskModuleValue on RuntimeKioskModule {
  String get apiValue => switch (this) {
    RuntimeKioskModule.garments => 'GARMENTS',
    RuntimeKioskModule.jewellery => 'JEWELLERY',
    RuntimeKioskModule.funnyImages => 'FUNNY_IMAGES',
    RuntimeKioskModule.liveTryOn => 'LIVE_TRY_ON',
  };
}

RuntimeKioskModule? kioskModuleFromApiValue(String value) => switch (value) {
  'GARMENTS' => RuntimeKioskModule.garments,
  'JEWELLERY' => RuntimeKioskModule.jewellery,
  'FUNNY_IMAGES' => RuntimeKioskModule.funnyImages,
  'LIVE_TRY_ON' => RuntimeKioskModule.liveTryOn,
  _ => null,
};

class KioskRuntimeConfiguration {
  const KioskRuntimeConfiguration({
    required this.version,
    required this.idleMode,
    required this.slideDurationSeconds,
    required this.title,
    required this.subtitle,
    required this.ctaLabel,
    required this.assets,
    required this.countdownSeconds,
    required this.soundEnabled,
    required this.soundProfile,
    required this.guidanceAudioEnabled,
    required this.enabledTryOnCapabilities,
    this.selectedModules = const [
      RuntimeKioskModule.garments,
      RuntimeKioskModule.jewellery,
    ],
    required this.enabledGarmentIntents,
    required this.multiGarmentSelectionEnabled,
    required this.maxTryOnPicks,
    required this.garmentPreviewEnabled,
    required this.captureUploadMaxImageBytes,
    required this.sessionIdleTimeoutSeconds,
    required this.updatedAt,
  });

  factory KioskRuntimeConfiguration.fromJson(Map<String, dynamic> json) {
    final display = _map(json, 'display');
    final capture = _map(json, 'capture');
    final experience = _map(json, 'experience');
    final captureUpload = _map(json, 'captureUpload');
    final assets = (display['assets'] as List? ?? const [])
        .whereType<Map<String, dynamic>>()
        .map(KioskRuntimeAsset.fromJson)
        .toList(growable: false);
    final intents = (experience['enabledGarmentIntents'] as List? ?? const [])
        .whereType<String>()
        .map(garmentIntentFromApiValue)
        .where((intent) => intent != KioskGarmentIntent.auto)
        .toList(growable: false);
    final capabilities =
        (experience['enabledTryOnCapabilities'] as List? ?? const [])
            .whereType<String>()
            .map(tryOnCapabilityFromApiValue)
            .whereType<RuntimeTryOnCapability>()
            .toSet()
            .toList(growable: false);
    final selectedModules = (experience['selectedModules'] as List? ?? const [])
        .whereType<String>()
        .map(kioskModuleFromApiValue)
        .whereType<RuntimeKioskModule>()
        .toList(growable: false);
    return KioskRuntimeConfiguration(
      version: _int(json, 'version', 1),
      idleMode: _idleMode(display['idleMode'] as String?),
      slideDurationSeconds: _int(display, 'slideDurationSeconds', 6),
      title: _nullableString(display['title']) ?? 'SelfX Virtual Try-On',
      subtitle:
          _nullableString(display['subtitle']) ??
          'Find your perfect fit in seconds.',
      ctaLabel: _nullableString(display['ctaLabel']) ?? 'Start Try-On',
      assets: assets.isEmpty ? defaultRuntimeConfiguration.assets : assets,
      countdownSeconds: _int(capture, 'countdownSeconds', 5),
      soundEnabled: capture['soundEnabled'] is bool
          ? capture['soundEnabled'] as bool
          : true,
      soundProfile: _soundProfile(capture['soundProfile'] as String?),
      guidanceAudioEnabled: capture['guidanceAudioEnabled'] is bool
          ? capture['guidanceAudioEnabled'] as bool
          : false,
      enabledTryOnCapabilities: capabilities.isEmpty
          ? defaultRuntimeConfiguration.enabledTryOnCapabilities
          : capabilities,
      selectedModules: experience.containsKey('selectedModules')
          ? selectedModules
          : const [RuntimeKioskModule.garments, RuntimeKioskModule.jewellery],
      enabledGarmentIntents: intents.isEmpty
          ? defaultRuntimeConfiguration.enabledGarmentIntents
          : intents,
      multiGarmentSelectionEnabled:
          experience['multiGarmentSelectionEnabled'] is bool
          ? experience['multiGarmentSelectionEnabled'] as bool
          : true,
      maxTryOnPicks: _int(experience, 'maxTryOnPicks', 5).clamp(1, 20).toInt(),
      garmentPreviewEnabled: experience['garmentPreviewEnabled'] is bool
          ? experience['garmentPreviewEnabled'] as bool
          : false,
      captureUploadMaxImageBytes: _int(
        captureUpload,
        'maxImageBytes',
        defaultCaptureUploadMaxImageBytes,
      ),
      sessionIdleTimeoutSeconds: _int(
        experience,
        'sessionIdleTimeoutSeconds',
        120,
      ),
      updatedAt:
          DateTime.tryParse(_string(json, 'updatedAt', '')) ??
          DateTime.fromMillisecondsSinceEpoch(0),
    );
  }

  final int version;
  final RuntimeKioskIdleMode idleMode;
  final int slideDurationSeconds;
  final String title;
  final String subtitle;
  final String ctaLabel;
  final List<KioskRuntimeAsset> assets;
  final int countdownSeconds;
  final bool soundEnabled;
  final RuntimeKioskSoundProfile soundProfile;
  final bool guidanceAudioEnabled;
  final List<RuntimeTryOnCapability> enabledTryOnCapabilities;
  final List<RuntimeKioskModule> selectedModules;
  final List<KioskGarmentIntent> enabledGarmentIntents;
  final bool multiGarmentSelectionEnabled;
  final int maxTryOnPicks;
  final bool garmentPreviewEnabled;
  final int captureUploadMaxImageBytes;
  final int sessionIdleTimeoutSeconds;
  final DateTime updatedAt;

  KioskIdlePresentation toIdlePresentation() {
    final presentationAssets = assets
        .map(
          (asset) => KioskIdleAsset(
            id: asset.id,
            label: asset.label,
            colors: const [Color(0xFF101828), Color(0xFFFF7119)],
            localImagePath: asset.localImagePath,
            assetImagePath: asset.assetImagePath,
            assetVideoPath: asset.assetVideoPath,
          ),
        )
        .toList(growable: false);
    return KioskIdlePresentation(
      mode: idleMode == RuntimeKioskIdleMode.slideshow
          ? KioskIdlePresentationMode.slideshow
          : KioskIdlePresentationMode.static,
      assets: presentationAssets.isEmpty
          ? defaultIdlePresentation.assets
          : presentationAssets,
      slideDuration: Duration(seconds: slideDurationSeconds.clamp(3, 60)),
      title: title,
      subtitle: subtitle,
      ctaLabel: ctaLabel,
    );
  }

  CaptureAudioProfile get captureAudioProfile {
    return switch (soundProfile) {
      RuntimeKioskSoundProfile.selfxSignature => CaptureAudioProfile.soft,
      RuntimeKioskSoundProfile.soft => CaptureAudioProfile.soft,
      RuntimeKioskSoundProfile.studio => CaptureAudioProfile.classic,
      RuntimeKioskSoundProfile.minimal => CaptureAudioProfile.minimal,
      RuntimeKioskSoundProfile.muted => CaptureAudioProfile.minimal,
    };
  }

  bool get effectiveSoundEnabled =>
      soundEnabled && soundProfile != RuntimeKioskSoundProfile.muted;

  bool get garmentTryOnEnabled =>
      enabledTryOnCapabilities.contains(RuntimeTryOnCapability.garmentTryOn);

  bool get jewelleryTryOnEnabled =>
      enabledTryOnCapabilities.contains(RuntimeTryOnCapability.jewelleryTryOn);

  Map<String, dynamic> toJson() {
    return {
      'version': version,
      'display': {
        'idleMode': idleMode == RuntimeKioskIdleMode.slideshow
            ? 'SLIDESHOW'
            : 'STATIC',
        'slideDurationSeconds': slideDurationSeconds,
        'title': title,
        'subtitle': subtitle,
        'ctaLabel': ctaLabel,
        'assets': assets.map((asset) => asset.toJson()).toList(),
      },
      'capture': {
        'countdownSeconds': countdownSeconds,
        'soundEnabled': soundEnabled,
        'soundProfile': _soundProfileApiValue(soundProfile),
        'guidanceAudioEnabled': guidanceAudioEnabled,
      },
      'experience': {
        'selectedModules': selectedModules
            .map((module) => module.apiValue)
            .toList(),
        'enabledTryOnCapabilities': enabledTryOnCapabilities
            .map((capability) => capability.apiValue)
            .toList(),
        'enabledGarmentIntents': enabledGarmentIntents
            .map((intent) => intent.apiValue)
            .toList(),
        'multiGarmentSelectionEnabled': multiGarmentSelectionEnabled,
        'maxTryOnPicks': maxTryOnPicks,
        'garmentPreviewEnabled': garmentPreviewEnabled,
        'sessionIdleTimeoutSeconds': sessionIdleTimeoutSeconds,
      },
      'captureUpload': {
        'maxImageBytes': captureUploadMaxImageBytes,
        'supportedContentTypes': const [
          'image/jpeg',
          'image/png',
          'image/webp',
        ],
      },
      'updatedAt': updatedAt.toIso8601String(),
    };
  }
}

class KioskRuntimeAsset {
  const KioskRuntimeAsset({
    required this.id,
    required this.type,
    required this.label,
    this.url,
    this.bundledAssetKey,
    this.assetRef,
    this.contentType,
    this.localImagePath,
    this.assetImagePath,
    this.assetVideoPath,
  });

  factory KioskRuntimeAsset.fromJson(Map<String, dynamic> json) {
    final bundledAssetKey = _nullableString(json['bundledAssetKey']);
    final assetRef = _nullableString(json['assetRef']);
    final localImagePath = _nullableString(json['localImagePath']);
    final assetVideoPath = _nullableString(json['assetVideoPath']);
    final contentType = _nullableString(json['contentType']);
    final assetType = json['type'] as String?;
    final bundledVideo = bundledAssetKey == 'selfx-default-kiosk-video';
    final uploadedVideo = contentType?.startsWith('video/') ?? false;
    final runtimeType = assetType == 'REMOTE_VIDEO' || uploadedVideo
        ? RuntimeKioskAssetType.remoteVideo
        : assetType == 'REMOTE_IMAGE' || assetType == 'UPLOADED_IMAGE'
        ? RuntimeKioskAssetType.remoteImage
        : bundledVideo
        ? RuntimeKioskAssetType.bundledVideo
        : RuntimeKioskAssetType.bundledImage;
    return KioskRuntimeAsset(
      id: _string(json, 'id', bundledAssetKey ?? 'presentation-asset'),
      type: runtimeType,
      label: _string(json, 'label', 'Kiosk presentation image'),
      url: _nullableString(json['url']),
      bundledAssetKey: bundledAssetKey,
      assetRef: assetRef,
      contentType: contentType,
      localImagePath: runtimeType == RuntimeKioskAssetType.remoteImage
          ? localImagePath
          : null,
      assetImagePath: localImagePath == null && runtimeType.isImage
          ? assetPathForBundledKey(bundledAssetKey)
          : null,
      assetVideoPath: runtimeType == RuntimeKioskAssetType.remoteVideo
          ? assetVideoPath
          : runtimeType == RuntimeKioskAssetType.bundledVideo
          ? videoPathForBundledKey(bundledAssetKey) ?? assetVideoPath
          : null,
    );
  }

  final String id;
  final RuntimeKioskAssetType type;
  final String label;
  final String? url;
  final String? bundledAssetKey;
  final String? assetRef;
  final String? contentType;
  final String? localImagePath;
  final String? assetImagePath;
  final String? assetVideoPath;

  KioskRuntimeAsset copyWithLocalAssetPath(String path) {
    return KioskRuntimeAsset(
      id: id,
      type: type,
      label: label,
      url: url,
      bundledAssetKey: bundledAssetKey,
      assetRef: assetRef,
      contentType: contentType,
      localImagePath: type.isImage ? path : null,
      assetVideoPath: type.isVideo ? path : assetVideoPath,
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'type': type.apiValue,
      'label': label,
      'url': url,
      'bundledAssetKey': bundledAssetKey,
      'assetRef': assetRef,
      'contentType': contentType,
      'localImagePath': localImagePath,
      'assetVideoPath': assetVideoPath,
    };
  }
}

extension on RuntimeKioskAssetType {
  bool get isImage =>
      this == RuntimeKioskAssetType.bundledImage ||
      this == RuntimeKioskAssetType.remoteImage;

  bool get isVideo =>
      this == RuntimeKioskAssetType.bundledVideo ||
      this == RuntimeKioskAssetType.remoteVideo;

  String get apiValue {
    return switch (this) {
      RuntimeKioskAssetType.remoteImage => 'REMOTE_IMAGE',
      RuntimeKioskAssetType.remoteVideo => 'UPLOADED_IMAGE',
      RuntimeKioskAssetType.bundledVideo => 'BUNDLED_IMAGE',
      RuntimeKioskAssetType.bundledImage => 'BUNDLED_IMAGE',
    };
  }
}

extension on RuntimeTryOnCapability {
  String get apiValue {
    return switch (this) {
      RuntimeTryOnCapability.garmentTryOn => 'GARMENT_TRY_ON',
      RuntimeTryOnCapability.jewelleryTryOn => 'JEWELLERY_TRY_ON',
    };
  }
}

final defaultRuntimeConfiguration = KioskRuntimeConfiguration(
  version: 1,
  idleMode: RuntimeKioskIdleMode.static,
  slideDurationSeconds: 6,
  title: 'SelfX Virtual Try-On',
  subtitle: 'Find your perfect fit in seconds.',
  ctaLabel: 'Start Try-On',
  assets: [
    KioskRuntimeAsset(
      id: 'selfx-default-kiosk-video',
      type: RuntimeKioskAssetType.bundledVideo,
      label: 'SelfX default video',
      bundledAssetKey: 'selfx-default-kiosk-video',
      assetVideoPath: 'assets/videos/selfx-default-kiosk-video.mp4',
      assetImagePath: 'assets/wallpapers/selfx-default-kiosk-wallpaper.png',
    ),
  ],
  countdownSeconds: 5,
  soundEnabled: true,
  soundProfile: RuntimeKioskSoundProfile.selfxSignature,
  guidanceAudioEnabled: false,
  enabledTryOnCapabilities: [
    RuntimeTryOnCapability.garmentTryOn,
    RuntimeTryOnCapability.jewelleryTryOn,
  ],
  enabledGarmentIntents: [
    KioskGarmentIntent.top,
    KioskGarmentIntent.bottom,
    KioskGarmentIntent.fullOutfit,
  ],
  multiGarmentSelectionEnabled: true,
  maxTryOnPicks: 5,
  garmentPreviewEnabled: false,
  captureUploadMaxImageBytes: defaultCaptureUploadMaxImageBytes,
  sessionIdleTimeoutSeconds: 120,
  updatedAt: DateTime.fromMillisecondsSinceEpoch(0),
);

const defaultCaptureUploadMaxImageBytes = 10 * 1024 * 1024;

RuntimeTryOnCapability? tryOnCapabilityFromApiValue(String value) {
  return switch (value) {
    'GARMENT_TRY_ON' => RuntimeTryOnCapability.garmentTryOn,
    'JEWELLERY_TRY_ON' => RuntimeTryOnCapability.jewelleryTryOn,
    _ => null,
  };
}

KioskGarmentIntent garmentIntentFromApiValue(String value) {
  return switch (value) {
    'TOP' => KioskGarmentIntent.top,
    'BOTTOM' => KioskGarmentIntent.bottom,
    'FULL_OUTFIT' => KioskGarmentIntent.fullOutfit,
    _ => KioskGarmentIntent.auto,
  };
}

String? assetPathForBundledKey(String? key) {
  return switch (key) {
    'selfx-default-kiosk-video' =>
      'assets/wallpapers/selfx-default-kiosk-wallpaper.png',
    'selfx-default-kiosk-wallpaper' =>
      'assets/wallpapers/selfx-default-kiosk-wallpaper.png',
    _ => null,
  };
}

String? videoPathForBundledKey(String? key) {
  return switch (key) {
    'selfx-default-kiosk-video' =>
      'assets/videos/selfx-default-kiosk-video.mp4',
    _ => null,
  };
}

Map<String, dynamic> _map(Map<String, dynamic> json, String key) {
  final value = json[key];
  return value is Map<String, dynamic> ? value : <String, dynamic>{};
}

int _int(Map<String, dynamic> json, String key, int fallback) {
  final value = json[key];
  return value is int ? value : fallback;
}

String _string(Map<String, dynamic> json, String key, String fallback) {
  final value = json[key];
  return value is String && value.trim().isNotEmpty ? value : fallback;
}

String? _nullableString(Object? value) {
  return value is String && value.trim().isNotEmpty ? value : null;
}

RuntimeKioskIdleMode _idleMode(String? value) {
  return value == 'SLIDESHOW'
      ? RuntimeKioskIdleMode.slideshow
      : RuntimeKioskIdleMode.static;
}

RuntimeKioskSoundProfile _soundProfile(String? value) {
  return switch (value) {
    'SOFT' => RuntimeKioskSoundProfile.soft,
    'STUDIO' => RuntimeKioskSoundProfile.studio,
    'MINIMAL' => RuntimeKioskSoundProfile.minimal,
    'MUTED' => RuntimeKioskSoundProfile.muted,
    _ => RuntimeKioskSoundProfile.selfxSignature,
  };
}

String _soundProfileApiValue(RuntimeKioskSoundProfile profile) {
  return switch (profile) {
    RuntimeKioskSoundProfile.selfxSignature => 'SELFX_SIGNATURE',
    RuntimeKioskSoundProfile.soft => 'SOFT',
    RuntimeKioskSoundProfile.studio => 'STUDIO',
    RuntimeKioskSoundProfile.minimal => 'MINIMAL',
    RuntimeKioskSoundProfile.muted => 'MUTED',
  };
}
