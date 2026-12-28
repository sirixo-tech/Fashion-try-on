import 'dart:async';
import 'dart:io';
import 'dart:typed_data';
import 'package:flutter/material.dart';
import 'package:qr_flutter/qr_flutter.dart';

import '../acquisition/photo_acquisition.dart';
import '../catalog/kiosk_catalog_gateway.dart';
import '../photo_booth/kiosk_photo_booth_gateway.dart';
import '../session/capture_session_controller.dart';
import '../session/capture_scope.dart';
import '../theme/selfx_kiosk_theme.dart';
import '../tryon/garment_extraction_service.dart';
import '../tryon/kiosk_try_on_session_controller.dart';
import '../upload/kiosk_customer_upload_controller.dart';
import 'camera_capture_screen.dart';
import 'kiosk_chrome.dart';
import 'responsive_kiosk_layout.dart';
import 'selfx_logo.dart';
import 'selfx_kiosk_button.dart';

const photoBoothCategories = [
  ('FUNNY', 'Funny Images', Icons.auto_awesome_outlined, Color(0xFF672A9F)),
  (
    'BACKGROUND',
    'Background Change',
    Icons.landscape_outlined,
    Color(0xFF176E87),
  ),
  ('FRAME', 'Photo Frames', Icons.crop_original_outlined, Color(0xFFA35B1D)),
];
const _photoBoothLoadMoreCount = 6;

const photoBoothLooks = <String, List<PhotoBoothLook>>{
  'FUNNY': [
    PhotoBoothLook('FUNNY', 'SURPRISE', 'Surprise Me'),
    PhotoBoothLook('FUNNY', 'SPACE', 'Space Tourist'),
    PhotoBoothLook('FUNNY', 'CARTOON', 'Cartoon'),
    PhotoBoothLook('FUNNY', 'MINIATURE', 'Tiny Explorer'),
    PhotoBoothLook('FUNNY', 'UNDERWATER', 'Underwater Adventure'),
    PhotoBoothLook('FUNNY', 'DINOSAUR', 'Dinosaur Photobomb'),
    PhotoBoothLook('FUNNY', 'PIRATE', 'Pirate'),
    PhotoBoothLook('FUNNY', 'SUPERHERO', 'Superhero'),
    PhotoBoothLook('FUNNY', 'GIANT_FOOD', 'Giant Food World'),
    PhotoBoothLook('FUNNY', 'CIRCUS', 'Circus Performer'),
    PhotoBoothLook('FUNNY', 'ROBOT', 'Robot Companion'),
    PhotoBoothLook('FUNNY', 'FAIRY_TALE', 'Fairy Tale'),
  ],
  'BACKGROUND': [
    PhotoBoothLook('BACKGROUND', 'BEACH', 'Sunny Beach'),
    PhotoBoothLook('BACKGROUND', 'CITY_NIGHT', 'City Lights'),
    PhotoBoothLook('BACKGROUND', 'MOUNTAINS', 'Mountains'),
    PhotoBoothLook('BACKGROUND', 'GARDEN', 'Garden'),
    PhotoBoothLook('BACKGROUND', 'SNOW', 'Snow'),
    PhotoBoothLook('BACKGROUND', 'FOREST', 'Sunlit Forest'),
    PhotoBoothLook('BACKGROUND', 'DESERT', 'Desert Dunes'),
    PhotoBoothLook('BACKGROUND', 'SUNSET', 'Seaside Sunset'),
    PhotoBoothLook('BACKGROUND', 'LIBRARY', 'Cozy Library'),
    PhotoBoothLook('BACKGROUND', 'CASTLE', 'Castle'),
    PhotoBoothLook('BACKGROUND', 'CAFE', 'Outdoor Cafe'),
    PhotoBoothLook('BACKGROUND', 'STUDIO', 'Photo Studio'),
  ],
  'FRAME': [
    PhotoBoothLook('FRAME', 'POLAROID', 'Polaroid'),
    PhotoBoothLook('FRAME', 'GALLERY', 'Gallery'),
    PhotoBoothLook('FRAME', 'GOLD', 'Gold'),
    PhotoBoothLook('FRAME', 'SILVER', 'Silver'),
    PhotoBoothLook('FRAME', 'BLACK', 'Black'),
    PhotoBoothLook('FRAME', 'WHITE', 'White'),
    PhotoBoothLook('FRAME', 'WOOD', 'Wood'),
    PhotoBoothLook('FRAME', 'ROSE', 'Rose'),
    PhotoBoothLook('FRAME', 'NEON', 'Neon'),
    PhotoBoothLook('FRAME', 'PASTEL', 'Pastel'),
    PhotoBoothLook('FRAME', 'TEAL', 'Teal'),
    PhotoBoothLook('FRAME', 'VINTAGE', 'Vintage'),
  ],
};

class PhotoBoothScreen extends StatefulWidget {
  const PhotoBoothScreen({
    super.key,
    required this.captureController,
    required this.tryOnController,
    required this.uploadController,
    required this.gateway,
    required this.consentAcceptedAt,
    this.catalogGateway = const UnavailableKioskCatalogGateway(),
    this.extractionService = const UnavailableGarmentExtractionService(),
  });

  final CaptureSessionController captureController;
  final KioskTryOnSessionController tryOnController;
  final KioskCustomerUploadController uploadController;
  final KioskPhotoBoothGateway gateway;
  final DateTime consentAcceptedAt;
  final KioskCatalogGateway catalogGateway;
  final GarmentExtractionService extractionService;

  @override
  State<PhotoBoothScreen> createState() => _PhotoBoothScreenState();
}

class _PhotoBoothScreenState extends State<PhotoBoothScreen> {
  String category = 'FUNNY';
  Map<String, List<PhotoBoothLook>> looksByCategory = photoBoothLooks;
  int visibleLookCount = _photoBoothLoadMoreCount;
  PhotoBoothLook? selectedLook;
  bool opening = false;

  @override
  void initState() {
    super.initState();
    unawaited(_loadPresets());
  }

  Future<void> _loadPresets() async {
    final online = await widget.gateway.loadPresets();
    if (!mounted || online == null) return;
    final hidden = {
      for (final look in online.where((look) => look.hidden))
        '${look.category}:${look.option}',
    };
    final grouped = <String, List<PhotoBoothLook>>{};
    for (final entry in photoBoothLooks.entries) {
      grouped[entry.key] = entry.value
          .where((look) => !hidden.contains('${look.category}:${look.option}'))
          .toList();
    }
    for (final look in online.where((look) => !look.hidden)) {
      final categoryLooks = grouped.putIfAbsent(look.category, () => []);
      categoryLooks.removeWhere((item) => item.option == look.option);
      categoryLooks.add(look);
    }
    setState(() => looksByCategory = grouped);
  }

  Future<void> _openCapture() async {
    final look = selectedLook;
    if (look == null) return;
    if (opening) return;
    setState(() => opening = true);
    await widget.captureController.resetSession();
    widget.captureController.configureModelCapture(
      validateModelCoverage: false,
      scope: CaptureScope.top,
    );
    if (!mounted) return;
    await Navigator.of(context).push(
      MaterialPageRoute<void>(
        builder: (_) => CameraCaptureScreen(
          controller: widget.captureController,
          tryOnController: widget.tryOnController,
          uploadController: widget.uploadController,
          catalogGateway: widget.catalogGateway,
          extractionService: widget.extractionService,
          purpose: PhotoAcquisitionPurpose.model,
          photoBoothLookLabel: look.label,
          onPhotoBoothPhotoReady: (context, path) =>
              _openGeneration(context, path, look),
        ),
      ),
    );
    if (mounted) setState(() => opening = false);
  }

  Future<void> _openGeneration(
    BuildContext context,
    String path,
    PhotoBoothLook look,
  ) async {
    await Navigator.of(context).push(
      MaterialPageRoute<void>(
        builder: (_) => PhotoBoothGenerationScreen(
          photoPath: path,
          look: look,
          looksByCategory: looksByCategory,
          gateway: widget.gateway,
          consentAcceptedAt: widget.consentAcceptedAt,
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return KioskScaffold(
      title: '',
      subtitle: '',
      child: LayoutBuilder(
        builder: (context, constraints) {
          final layout = KioskLayoutMetrics.fromConstraints(constraints);
          final looks = looksByCategory[category] ?? const <PhotoBoothLook>[];
          final footerHeight = layout.scaled(58, small: 58, large: 66);
          final headerHeight = layout.scaled(48, small: 48, large: 54);
          final titleHeight = layout.scaled(42, small: 36, large: 48);
          final gridColumns = (constraints.maxWidth / (340 + layout.panelGap))
              .ceil()
              .clamp(1, 6);
          final initialVisibleCount = gridColumns * 2;
          final visibleCount = visibleLookCount < initialVisibleCount
              ? initialVisibleCount
              : visibleLookCount;
          return Column(
            children: [
              SizedBox(
                height: headerHeight,
                child: Stack(
                  alignment: Alignment.center,
                  children: [
                    Align(
                      alignment: Alignment.centerLeft,
                      child: IconButton(
                        tooltip: 'Back',
                        onPressed: opening
                            ? null
                            : () => Navigator.of(context).pop(),
                        icon: const Icon(Icons.arrow_back),
                      ),
                    ),
                    Center(
                      child: SelfxLogo(
                        height: layout.scaled(46, small: 38, large: 54),
                        maxWidth: 210,
                      ),
                    ),
                  ],
                ),
              ),
              SizedBox(
                height: titleHeight,
                child: Center(
                  child: FittedBox(
                    fit: BoxFit.scaleDown,
                    child: Text(
                      'Photo Booth',
                      style: Theme.of(context).textTheme.headlineMedium,
                    ),
                  ),
                ),
              ),
              SizedBox(height: layout.scaled(12, small: 8, large: 16)),
              SizedBox(
                width: constraints.maxWidth.clamp(0.0, 960.0).toDouble(),
                child: Row(
                  children: [
                    for (final item in photoBoothCategories)
                      Expanded(
                        child: Padding(
                          padding: EdgeInsets.only(
                            right: item == photoBoothCategories.last ? 0 : 8,
                          ),
                          child: _PhotoBoothCategoryTab(
                            label: item.$2,
                            icon: item.$3,
                            selected: category == item.$1,
                            onTap: opening
                                ? null
                                : () => setState(() {
                                    category = item.$1;
                                    visibleLookCount = _photoBoothLoadMoreCount;
                                    selectedLook = null;
                                  }),
                          ),
                        ),
                      ),
                  ],
                ),
              ),
              SizedBox(height: layout.scaled(12, small: 8, large: 16)),
              Expanded(
                child: GridView.builder(
                  key: ValueKey(category),
                  padding: EdgeInsets.zero,
                  itemCount: visibleCount.clamp(0, looks.length),
                  gridDelegate: SliverGridDelegateWithMaxCrossAxisExtent(
                    maxCrossAxisExtent: 340,
                    crossAxisSpacing: layout.panelGap,
                    mainAxisSpacing: layout.panelGap,
                    childAspectRatio: 0.86,
                  ),
                  itemBuilder: (context, index) {
                    final look = looks[index];
                    return _PhotoBoothChoiceCard(
                      look: look,
                      selected: selectedLook == look,
                      onTap: opening
                          ? null
                          : () => setState(() => selectedLook = look),
                    );
                  },
                ),
              ),
              if (visibleCount < looks.length) ...[
                SizedBox(height: layout.scaled(10, small: 8, large: 14)),
                SizedBox(
                  width: constraints.maxWidth.clamp(0.0, 420.0).toDouble(),
                  child: SelfxKioskButton(
                    key: const Key('load-more-photo-booth-options'),
                    label: 'Load More',
                    icon: Icons.expand_more,
                    pulseIcon: true,
                    onPressed: opening
                        ? null
                        : () => setState(() {
                            visibleLookCount =
                                (visibleCount + _photoBoothLoadMoreCount).clamp(
                                  0,
                                  looks.length,
                                );
                          }),
                    backgroundColor: SelfxKioskTokens.surface,
                    foregroundColor: SelfxKioskTokens.primary,
                    borderColor: SelfxKioskTokens.primary,
                    borderRadius: 10,
                    minHeight: 56,
                    mainAxisAlignment: MainAxisAlignment.center,
                    padding: const EdgeInsets.symmetric(
                      horizontal: 28,
                      vertical: 12,
                    ),
                  ),
                ),
              ],
              SizedBox(height: layout.scaled(10, small: 8, large: 12)),
              SizedBox(
                width: constraints.maxWidth.clamp(0.0, 420.0).toDouble(),
                child: SelfxKioskButton(
                  label: opening ? 'Opening camera' : 'Continue',
                  icon: Icons.arrow_forward,
                  onPressed: selectedLook == null || opening
                      ? null
                      : _openCapture,
                  minHeight: footerHeight,
                ),
              ),
            ],
          );
        },
      ),
    );
  }
}

class _PhotoBoothCategoryTab extends StatelessWidget {
  const _PhotoBoothCategoryTab({
    required this.label,
    required this.icon,
    required this.selected,
    required this.onTap,
  });

  final String label;
  final IconData icon;
  final bool selected;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) => Material(
    color: selected
        ? SelfxKioskTokens.homeOrange.withValues(alpha: 0.14)
        : Colors.white,
    borderRadius: BorderRadius.circular(14),
    child: InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(14),
      child: Container(
        height: 48,
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(14),
          border: Border.all(
            color: selected
                ? SelfxKioskTokens.homeOrange
                : SelfxKioskTokens.border,
            width: selected ? 2 : 1,
          ),
        ),
        padding: const EdgeInsets.symmetric(horizontal: 4),
        child: Row(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(
              icon,
              size: 18,
              color: selected
                  ? SelfxKioskTokens.homeOrange
                  : SelfxKioskTokens.textPrimary,
            ),
            const SizedBox(width: 4),
            Flexible(
              child: Text(
                label,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: Theme.of(context).textTheme.labelLarge?.copyWith(
                  fontWeight: FontWeight.w700,
                  color: selected ? SelfxKioskTokens.homeOrange : null,
                ),
              ),
            ),
          ],
        ),
      ),
    ),
  );
}

class _PhotoBoothChoiceCard extends StatelessWidget {
  const _PhotoBoothChoiceCard({
    required this.look,
    required this.selected,
    required this.onTap,
  });

  final PhotoBoothLook look;
  final bool selected;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: Colors.white,
      borderRadius: BorderRadius.circular(14),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(14),
        child: Container(
          clipBehavior: Clip.antiAlias,
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(14),
            border: Border.all(
              color: selected
                  ? SelfxKioskTokens.homeOrange
                  : SelfxKioskTokens.border,
              width: selected ? 3 : 1,
            ),
          ),
          child: Column(
            children: [
              Expanded(
                child: Padding(
                  padding: const EdgeInsets.all(8),
                  child: Stack(
                    fit: StackFit.expand,
                    children: [
                      _photoBoothThumbnail(look),
                      if (selected)
                        Align(
                          alignment: Alignment.topRight,
                          child: Container(
                            margin: const EdgeInsets.all(6),
                            padding: const EdgeInsets.all(3),
                            decoration: const BoxDecoration(
                              color: SelfxKioskTokens.homeOrange,
                              shape: BoxShape.circle,
                            ),
                            child: const Icon(
                              Icons.check,
                              color: Colors.white,
                              size: 18,
                            ),
                          ),
                        ),
                    ],
                  ),
                ),
              ),
              SizedBox(
                height: 42,
                child: Center(
                  child: Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 6),
                    child: Text(
                      look.label,
                      textAlign: TextAlign.center,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: Theme.of(context).textTheme.labelLarge?.copyWith(
                        fontWeight: FontWeight.w700,
                        color: SelfxKioskTokens.textPrimary,
                      ),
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
}

Widget _photoBoothThumbnail(PhotoBoothLook look) {
  final path = look.thumbnailPath;
  if (path != null) {
    return Image.file(
      File(path),
      fit: BoxFit.contain,
      errorBuilder: (_, _, _) => Image.asset(
        _thumbnailFor(look),
        fit: BoxFit.contain,
        errorBuilder: (_, _, _) => const _PhotoBoothImageFallback(),
      ),
    );
  }
  return Image.asset(
    _thumbnailFor(look),
    fit: BoxFit.contain,
    errorBuilder: (_, _, _) => const _PhotoBoothImageFallback(),
  );
}

String _thumbnailFor(PhotoBoothLook look) {
  final folder = switch (look.category) {
    'FUNNY' => 'funny',
    'BACKGROUND' => 'background',
    _ => 'frames',
  };
  final file = switch (look.option) {
    'SURPRISE' => 'surprise',
    'SPACE' => 'space',
    'CARTOON' => 'cartoon',
    'MINIATURE' => 'tiny-explorer',
    'UNDERWATER' => 'underwater',
    'DINOSAUR' => 'dinosaur',
    'PIRATE' => 'pirate',
    'SUPERHERO' => 'superhero',
    'GIANT_FOOD' => 'giant-food',
    'CIRCUS' => 'circus',
    'ROBOT' => 'robot',
    'FAIRY_TALE' => 'fairy-tale',
    'PENGUIN_SKI' => 'penguin-ski',
    'ALIEN_SELFIE' => 'alien-selfie',
    'Y2K_POP_STAR' => 'y2k-pop-star',
    'MEME_REACTION' => 'meme-reaction',
    'BUBBLE_TEA' => 'bubble-tea',
    'ARCADE_CHAMPION' => 'arcade-champion',
    'DANCE_BATTLE' => 'dance-battle',
    'MAIN_CHARACTER' => 'main-character',
    'FESTIVAL_CHAOS' => 'festival-chaos',
    'RETRO_REWIND' => 'retro-rewind',
    'NOIR_POWER_COUPLE' => 'noir-power-couple',
    'PREHISTORIC_ADVENTURE' => 'prehistoric-adventure',
    'WIZARD_ACADEMY' => 'wizard-academy',
    'HAUNTED_MANOR' => 'haunted-manor',
    'VAMPIRE_MASQUERADE' => 'vampire-masquerade',
    'BEACH' => 'beach',
    'CITY_NIGHT' => 'city-night',
    'MOUNTAINS' => 'mountains',
    'GARDEN' => 'garden',
    'SNOW' => 'snow',
    'FOREST' => 'forest',
    'DESERT' => 'desert',
    'SUNSET' => 'sunset',
    'LIBRARY' => 'library',
    'CASTLE' => 'castle',
    'CAFE' => 'cafe',
    'STUDIO' => 'studio',
    'NEON_ARCADE' => 'neon-arcade',
    'ROOFTOP' => 'rooftop',
    'STREET_ART' => 'street-art',
    'MUSIC_FESTIVAL' => 'music-festival',
    'Y2K_BEDROOM' => 'y2k-bedroom',
    'CYBER_CITY' => 'cyber-city',
    'PASTEL_CLOUDS' => 'pastel-clouds',
    'SKATE_PARK' => 'skate-park',
    'POLAROID' => 'polaroid',
    'GALLERY' => 'gallery',
    'GOLD' => 'gold',
    'SILVER' => 'silver',
    'BLACK' => 'black',
    'WHITE' => 'white',
    'WOOD' => 'wood',
    'ROSE' => 'rose',
    'NEON' => 'neon',
    'PASTEL' => 'pastel',
    'TEAL' => 'teal',
    'VINTAGE' => 'vintage',
    'HOT_PINK' => 'hot-pink',
    'ELECTRIC_BLUE' => 'electric-blue',
    'LIME_POP' => 'lime-pop',
    'LAVENDER' => 'lavender',
    'CORAL' => 'coral',
    'SUNSHINE' => 'sunshine',
    'MIDNIGHT' => 'midnight',
    'MINT' => 'mint',
    _ => 'gallery',
  };
  return 'assets/photo_booth/$folder/$file.jpg';
}

class PhotoBoothGenerationScreen extends StatefulWidget {
  const PhotoBoothGenerationScreen({
    super.key,
    required this.photoPath,
    required this.look,
    required this.looksByCategory,
    required this.gateway,
    required this.consentAcceptedAt,
  });
  final String photoPath;
  final PhotoBoothLook look;
  final Map<String, List<PhotoBoothLook>> looksByCategory;
  final KioskPhotoBoothGateway gateway;
  final DateTime consentAcceptedAt;

  @override
  State<PhotoBoothGenerationScreen> createState() =>
      _PhotoBoothGenerationScreenState();
}

class _PhotoBoothGenerationScreenState extends State<PhotoBoothGenerationScreen>
    with SingleTickerProviderStateMixin {
  PhotoBoothResult? result;
  String? error;
  bool busy = false;
  late PhotoBoothLook selectedLook;
  late String selectedCategory;
  double estimatedProgress = 0.08;
  Timer? _progressTimer;
  late final AnimationController _motionController;

  @override
  void initState() {
    super.initState();
    selectedLook = widget.look;
    selectedCategory = widget.look.category;
    _motionController = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 900),
    )..repeat(reverse: true);
    unawaited(_generate());
  }

  @override
  void dispose() {
    _progressTimer?.cancel();
    _motionController.dispose();
    super.dispose();
  }

  Future<void> _generate([PhotoBoothLook? requestedLook]) async {
    if (busy) return;
    final look = requestedLook ?? selectedLook;
    _progressTimer?.cancel();
    setState(() {
      busy = true;
      error = null;
      result = null;
      selectedLook = look;
      selectedCategory = look.category;
      estimatedProgress = 0.08;
    });
    _progressTimer = Timer.periodic(const Duration(milliseconds: 500), (_) {
      if (!mounted || !busy || estimatedProgress >= 0.9) return;
      setState(
        () => estimatedProgress = (estimatedProgress + 0.01).clamp(0, 0.9),
      );
    });
    try {
      final image = await widget.gateway.generate(
        widget.photoPath,
        look,
        widget.consentAcceptedAt,
      );
      if (mounted) {
        _progressTimer?.cancel();
        setState(() {
          result = image;
          estimatedProgress = 1;
        });
      }
    } catch (_) {
      if (mounted) {
        _progressTimer?.cancel();
        setState(
          () => error = 'Your photo could not be created. Please try again.',
        );
      }
    } finally {
      _progressTimer?.cancel();
      if (mounted) setState(() => busy = false);
    }
  }

  @override
  Widget build(BuildContext context) => KioskScaffold(
    title: '',
    subtitle: '',
    child: LayoutBuilder(
      builder: (context, constraints) {
        final layout = KioskLayoutMetrics.fromConstraints(constraints);
        if (busy || error != null || result == null) {
          return _PhotoBoothGenerationProgress(
            layout: layout,
            photoPath: widget.photoPath,
            look: selectedLook,
            progress: estimatedProgress,
            motion: _motionController,
            error: error,
            onBack: busy ? null : () => Navigator.of(context).maybePop(),
            onRetry: error == null ? null : () => unawaited(_generate()),
          );
        }
        return _PhotoBoothResultView(
          layout: layout,
          image: result!.image,
          category: selectedCategory,
          looksByCategory: widget.looksByCategory,
          selectedLook: selectedLook,
          busy: busy,
          onBack: () => Navigator.of(
            context,
          ).popUntil((route) => route.settings.name == 'photo-booth'),
          onCategoryChanged: (value) =>
              setState(() => selectedCategory = value),
          onSelectLook: (look) => unawaited(_generate(look)),
          onGetPhoto: () => _showPhotoQr(context, result!.shareUrl),
          onHome: () =>
              Navigator.of(context).popUntil((route) => route.isFirst),
        );
      },
    ),
  );

  void _showPhotoQr(BuildContext context, String shareUrl) {
    showDialog<void>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Get my photo'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Text(
              'Scan with your phone to view and download your photo. The link expires in 24 hours.',
            ),
            const SizedBox(height: 16),
            SizedBox(
              width: 240,
              height: 240,
              child: QrImageView(data: shareUrl),
            ),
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
}

class _PhotoBoothGenerationProgress extends StatelessWidget {
  const _PhotoBoothGenerationProgress({
    required this.layout,
    required this.photoPath,
    required this.look,
    required this.progress,
    required this.motion,
    required this.error,
    required this.onBack,
    required this.onRetry,
  });

  final KioskLayoutMetrics layout;
  final String photoPath;
  final PhotoBoothLook look;
  final double progress;
  final Animation<double> motion;
  final String? error;
  final VoidCallback? onBack;
  final VoidCallback? onRetry;

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        _PhotoBoothHeader(layout: layout, onBack: onBack),
        SizedBox(height: layout.scaled(10, small: 6, large: 14)),
        Text.rich(
          TextSpan(
            children: [
              const TextSpan(text: 'Creating '),
              const TextSpan(
                text: 'Your Look',
                style: TextStyle(color: SelfxKioskTokens.primary),
              ),
            ],
          ),
          textAlign: TextAlign.center,
          style: Theme.of(
            context,
          ).textTheme.headlineMedium?.copyWith(fontWeight: FontWeight.w900),
        ),
        SizedBox(height: layout.scaled(8, small: 6, large: 12)),
        Text(
          look.label,
          style: Theme.of(context).textTheme.titleMedium?.copyWith(
            color: SelfxKioskTokens.textSecondary,
            fontWeight: FontWeight.w700,
          ),
        ),
        SizedBox(height: layout.scaled(16, small: 10, large: 24)),
        SizedBox(
          height: layout.scaled(340, small: 220, large: 400, extraLarge: 460),
          child: Row(
            children: [
              Expanded(
                child: _PhotoBoothPreviewCard(
                  title: 'Your Photo',
                  image: Image.file(
                    File(photoPath),
                    fit: BoxFit.contain,
                    errorBuilder: (_, _, _) => const _PhotoBoothImageFallback(),
                  ),
                ),
              ),
              SizedBox(width: layout.panelGap),
              Expanded(
                child: _PhotoBoothPreviewCard(
                  title: 'Selected Look',
                  image: Image.asset(
                    _thumbnailFor(look),
                    fit: BoxFit.contain,
                    errorBuilder: (_, _, _) => const _PhotoBoothImageFallback(),
                  ),
                ),
              ),
            ],
          ),
        ),
        SizedBox(height: layout.scaled(14, small: 8, large: 20)),
        if (error != null) ...[
          Text(
            error!,
            textAlign: TextAlign.center,
            style: Theme.of(context).textTheme.bodyLarge,
          ),
          if (onRetry != null) ...[
            SizedBox(height: layout.scaled(10, small: 8, large: 14)),
            SelfxKioskButton(
              label: 'Try Again',
              icon: Icons.refresh,
              onPressed: onRetry,
            ),
          ],
        ] else ...[
          ScaleTransition(
            scale: Tween<double>(
              begin: 0.88,
              end: 1.12,
            ).animate(CurvedAnimation(parent: motion, curve: Curves.easeInOut)),
            child: Icon(
              Icons.auto_awesome,
              color: SelfxKioskTokens.primary,
              size: layout.scaled(38, small: 30, large: 48),
            ),
          ),
          SizedBox(height: layout.scaled(8, small: 6, large: 12)),
          Row(
            children: [
              Expanded(
                child: ClipRRect(
                  borderRadius: BorderRadius.circular(999),
                  child: LinearProgressIndicator(
                    value: progress,
                    minHeight: layout.scaled(9, small: 7, large: 10),
                    backgroundColor: const Color(0xFFE1E4E9),
                    valueColor: const AlwaysStoppedAnimation<Color>(
                      SelfxKioskTokens.primary,
                    ),
                  ),
                ),
              ),
              SizedBox(width: layout.scaled(10, small: 8)),
              Text(
                '${(progress * 100).round()}%',
                style: Theme.of(context).textTheme.headlineSmall?.copyWith(
                  color: SelfxKioskTokens.primary,
                  fontWeight: FontWeight.w900,
                ),
              ),
            ],
          ),
          const SizedBox(height: 4),
          Text(
            'Bringing your style to life…',
            textAlign: TextAlign.center,
            style: Theme.of(context).textTheme.bodySmall?.copyWith(
              color: SelfxKioskTokens.textSecondary,
            ),
          ),
        ],
      ],
    );
  }
}

class _PhotoBoothHeader extends StatelessWidget {
  const _PhotoBoothHeader({required this.layout, required this.onBack});

  final KioskLayoutMetrics layout;
  final VoidCallback? onBack;

  @override
  Widget build(BuildContext context) => SizedBox(
    height: layout.scaled(48, small: 48, large: 54),
    child: Stack(
      alignment: Alignment.center,
      children: [
        Align(
          alignment: Alignment.centerLeft,
          child: IconButton(
            tooltip: 'Back',
            onPressed: onBack,
            icon: const Icon(Icons.arrow_back),
          ),
        ),
        SelfxLogo(height: layout.scaled(46, small: 38, large: 54)),
      ],
    ),
  );
}

class _PhotoBoothPreviewCard extends StatelessWidget {
  const _PhotoBoothPreviewCard({required this.title, required this.image});

  final String title;
  final Widget image;

  @override
  Widget build(BuildContext context) => Container(
    decoration: BoxDecoration(
      color: Colors.white,
      borderRadius: BorderRadius.circular(22),
      border: Border.all(color: SelfxKioskTokens.border),
      boxShadow: SelfxKioskTokens.cardShadow,
    ),
    child: Column(
      children: [
        Expanded(
          child: Padding(
            padding: const EdgeInsets.all(8),
            child: ClipRRect(
              borderRadius: BorderRadius.circular(16),
              child: SizedBox.expand(child: image),
            ),
          ),
        ),
        Padding(
          padding: const EdgeInsets.fromLTRB(10, 4, 10, 12),
          child: Text(
            title,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: Theme.of(
              context,
            ).textTheme.labelLarge?.copyWith(fontWeight: FontWeight.w800),
          ),
        ),
      ],
    ),
  );
}

class _PhotoBoothImageFallback extends StatelessWidget {
  const _PhotoBoothImageFallback();

  @override
  Widget build(BuildContext context) => const ColoredBox(
    color: SelfxKioskTokens.background,
    child: Center(
      child: Icon(
        Icons.image_not_supported_outlined,
        color: SelfxKioskTokens.textMuted,
      ),
    ),
  );
}

class _PhotoBoothResultView extends StatelessWidget {
  const _PhotoBoothResultView({
    required this.layout,
    required this.image,
    required this.category,
    required this.looksByCategory,
    required this.selectedLook,
    required this.busy,
    required this.onBack,
    required this.onCategoryChanged,
    required this.onSelectLook,
    required this.onGetPhoto,
    required this.onHome,
  });

  final KioskLayoutMetrics layout;
  final Uint8List image;
  final String category;
  final Map<String, List<PhotoBoothLook>> looksByCategory;
  final PhotoBoothLook selectedLook;
  final bool busy;
  final VoidCallback onBack;
  final ValueChanged<String> onCategoryChanged;
  final ValueChanged<PhotoBoothLook> onSelectLook;
  final VoidCallback onGetPhoto;
  final VoidCallback onHome;

  @override
  Widget build(BuildContext context) {
    final looks = looksByCategory[category] ?? const <PhotoBoothLook>[];
    return Column(
      children: [
        _PhotoBoothHeader(layout: layout, onBack: busy ? null : onBack),
        SizedBox(height: layout.scaled(8, small: 4, large: 12)),
        Expanded(
          child: Container(
            width: double.infinity,
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(24),
              border: Border.all(color: SelfxKioskTokens.border),
            ),
            clipBehavior: Clip.antiAlias,
            child: Image.memory(
              image,
              fit: BoxFit.contain,
              errorBuilder: (_, _, _) => const _PhotoBoothImageFallback(),
            ),
          ),
        ),
        SizedBox(height: layout.scaled(10, small: 8, large: 16)),
        Row(
          children: [
            for (final item in photoBoothCategories)
              Expanded(
                child: Padding(
                  padding: EdgeInsets.only(
                    right: item == photoBoothCategories.last ? 0 : 8,
                  ),
                  child: _PhotoBoothCategoryTab(
                    label: item.$2,
                    icon: item.$3,
                    selected: category == item.$1,
                    onTap: busy ? null : () => onCategoryChanged(item.$1),
                  ),
                ),
              ),
          ],
        ),
        SizedBox(height: layout.scaled(8, small: 6, large: 12)),
        SizedBox(
          height: layout.scaled(142, small: 120, large: 170),
          child: ListView.separated(
            scrollDirection: Axis.horizontal,
            itemCount: looks.length,
            separatorBuilder: (_, _) => SizedBox(width: layout.panelGap / 2),
            itemBuilder: (context, index) {
              final look = looks[index];
              return _PhotoBoothResultOption(
                look: look,
                selected:
                    look.category == selectedLook.category &&
                    look.option == selectedLook.option,
                enabled: !busy,
                width: layout.scaled(126, small: 104, large: 148),
                onTap: () => onSelectLook(look),
              );
            },
          ),
        ),
        SizedBox(height: layout.scaled(10, small: 8, large: 14)),
        Row(
          children: [
            Expanded(
              child: SelfxKioskButton(
                label: 'Get My Photo',
                icon: Icons.qr_code_2,
                onPressed: busy ? null : onGetPhoto,
                minHeight: layout.scaled(60, small: 56, large: 68),
              ),
            ),
            SizedBox(width: layout.panelGap / 2),
            Expanded(
              child: SelfxKioskButton(
                label: 'Back to Home',
                icon: Icons.home_outlined,
                variant: SelfxKioskButtonVariant.secondary,
                onPressed: busy ? null : onHome,
                minHeight: layout.scaled(60, small: 56, large: 68),
              ),
            ),
          ],
        ),
      ],
    );
  }
}

class _PhotoBoothResultOption extends StatelessWidget {
  const _PhotoBoothResultOption({
    required this.look,
    required this.selected,
    required this.enabled,
    required this.width,
    required this.onTap,
  });

  final PhotoBoothLook look;
  final bool selected;
  final bool enabled;
  final double width;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => SizedBox(
    width: width,
    child: Material(
      color: Colors.white,
      borderRadius: BorderRadius.circular(14),
      child: InkWell(
        onTap: enabled ? onTap : null,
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
                  child: _photoBoothThumbnail(look),
                ),
              ),
              Padding(
                padding: const EdgeInsets.fromLTRB(4, 2, 4, 6),
                child: Text(
                  look.label,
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
