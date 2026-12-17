import 'dart:async';
import 'dart:io';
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
const _photoBoothPageSize = 7;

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
    PhotoBoothLook('FUNNY', 'PENGUIN_SKI', 'Penguin Ski Trip'),
    PhotoBoothLook('FUNNY', 'ALIEN_SELFIE', 'Alien Selfie'),
    PhotoBoothLook('FUNNY', 'Y2K_POP_STAR', 'Y2K Pop Star'),
    PhotoBoothLook('FUNNY', 'MEME_REACTION', 'Meme Reaction'),
    PhotoBoothLook('FUNNY', 'BUBBLE_TEA', 'Bubble Tea World'),
    PhotoBoothLook('FUNNY', 'ARCADE_CHAMPION', 'Arcade Champion'),
    PhotoBoothLook('FUNNY', 'DANCE_BATTLE', 'Dance Battle'),
    PhotoBoothLook('FUNNY', 'MAIN_CHARACTER', 'Main Character'),
    PhotoBoothLook('FUNNY', 'FESTIVAL_CHAOS', 'Festival Photobomb'),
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
    PhotoBoothLook('BACKGROUND', 'NEON_ARCADE', 'Neon Arcade'),
    PhotoBoothLook('BACKGROUND', 'ROOFTOP', 'City Rooftop'),
    PhotoBoothLook('BACKGROUND', 'STREET_ART', 'Street Art'),
    PhotoBoothLook('BACKGROUND', 'MUSIC_FESTIVAL', 'Music Festival'),
    PhotoBoothLook('BACKGROUND', 'Y2K_BEDROOM', 'Y2K Bedroom'),
    PhotoBoothLook('BACKGROUND', 'CYBER_CITY', 'Cyber City'),
    PhotoBoothLook('BACKGROUND', 'PASTEL_CLOUDS', 'Pastel Clouds'),
    PhotoBoothLook('BACKGROUND', 'SKATE_PARK', 'Skate Park'),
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
    PhotoBoothLook('FRAME', 'HOT_PINK', 'Hot Pink'),
    PhotoBoothLook('FRAME', 'ELECTRIC_BLUE', 'Electric Blue'),
    PhotoBoothLook('FRAME', 'LIME_POP', 'Lime Pop'),
    PhotoBoothLook('FRAME', 'LAVENDER', 'Lavender'),
    PhotoBoothLook('FRAME', 'CORAL', 'Coral'),
    PhotoBoothLook('FRAME', 'SUNSHINE', 'Sunshine'),
    PhotoBoothLook('FRAME', 'MIDNIGHT', 'Midnight'),
    PhotoBoothLook('FRAME', 'MINT', 'Mint'),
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
  int pageIndex = 0;
  PhotoBoothLook? selectedLook;
  bool opening = false;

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
          final looks = photoBoothLooks[category]!;
          final pageCount = (looks.length / _photoBoothPageSize).ceil();
          final pageLooks = looks
              .skip(pageIndex * _photoBoothPageSize)
              .take(_photoBoothPageSize)
              .toList();
          final rows = (pageLooks.length / 2).ceil();
          final footerHeight = layout.scaled(58, small: 58, large: 66);
          final headerHeight = layout.scaled(48, small: 48, large: 54);
          final titleHeight = layout.scaled(42, small: 36, large: 48);
          const tabsHeight = 48.0;
          final pageControlHeight = layout.scaled(48, small: 48, large: 56);
          final verticalGaps = layout.scaled(48, small: 34, large: 62);
          final gridHeight =
              (constraints.maxHeight -
                      headerHeight -
                      titleHeight -
                      tabsHeight -
                      footerHeight -
                      pageControlHeight -
                      verticalGaps)
                  .clamp(1.0, constraints.maxHeight);
          final cardHeight = (gridHeight - (rows - 1) * layout.panelGap) / rows;
          final cardWidth = (constraints.maxWidth - layout.panelGap) / 2;
          final imageHeight = (cardHeight - 38).clamp(1.0, cardHeight);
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
                          onTap: opening
                              ? null
                              : () => setState(() {
                                  category = item.$1;
                                  pageIndex = 0;
                                  selectedLook = null;
                                }),
                        ),
                      ),
                    ),
                ],
              ),
              SizedBox(height: layout.scaled(14, small: 10, large: 18)),
              SizedBox(
                height: gridHeight,
                child: GridView.builder(
                  key: ValueKey('$category-$pageIndex'),
                  physics: const NeverScrollableScrollPhysics(),
                  padding: EdgeInsets.zero,
                  itemCount: pageLooks.length,
                  gridDelegate: SliverGridDelegateWithFixedCrossAxisCount(
                    crossAxisCount: 2,
                    crossAxisSpacing: layout.panelGap,
                    mainAxisSpacing: layout.panelGap,
                    childAspectRatio: cardWidth / cardHeight,
                  ),
                  itemBuilder: (context, index) {
                    final look = pageLooks[index];
                    return _PhotoBoothChoiceCard(
                      look: look,
                      selected: selectedLook == look,
                      imageHeight: imageHeight,
                      onTap: opening
                          ? null
                          : () => setState(() => selectedLook = look),
                    );
                  },
                ),
              ),
              SizedBox(height: layout.scaled(12, small: 8, large: 16)),
              SizedBox(
                height: pageControlHeight,
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    IconButton(
                      tooltip: 'Previous options',
                      onPressed: pageIndex == 0
                          ? null
                          : () => setState(() => pageIndex -= 1),
                      icon: const Icon(Icons.chevron_left),
                    ),
                    Text(
                      'Page ${pageIndex + 1} of $pageCount',
                      style: Theme.of(context).textTheme.labelLarge?.copyWith(
                        color: SelfxKioskTokens.textSecondary,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                    IconButton(
                      tooltip: 'More options',
                      onPressed: pageIndex >= pageCount - 1
                          ? null
                          : () => setState(() => pageIndex += 1),
                      icon: const Icon(Icons.chevron_right),
                    ),
                  ],
                ),
              ),
              SizedBox(height: layout.scaled(10, small: 8, large: 12)),
              SelfxKioskButton(
                label: opening ? 'Opening camera' : 'Continue',
                icon: Icons.arrow_forward,
                onPressed: selectedLook == null || opening
                    ? null
                    : _openCapture,
                minHeight: footerHeight,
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
    required this.imageHeight,
    required this.onTap,
  });

  final PhotoBoothLook look;
  final bool selected;
  final double imageHeight;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final asset = _thumbnailFor(look);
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
              SizedBox(
                height: imageHeight,
                width: double.infinity,
                child: Stack(
                  fit: StackFit.expand,
                  children: [
                    Image.asset(asset, fit: BoxFit.cover),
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
              Expanded(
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
    required this.gateway,
    required this.consentAcceptedAt,
  });
  final String photoPath;
  final PhotoBoothLook look;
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
  late final AnimationController _motionController;

  @override
  void initState() {
    super.initState();
    _motionController = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 1800),
    )..repeat();
    unawaited(_generate());
  }

  @override
  void dispose() {
    _motionController.dispose();
    super.dispose();
  }

  Future<void> _generate() async {
    if (busy) return;
    setState(() {
      busy = true;
      error = null;
    });
    try {
      final image = await widget.gateway.generate(
        widget.photoPath,
        widget.look,
        widget.consentAcceptedAt,
      );
      if (mounted) setState(() => result = image);
    } catch (_) {
      if (mounted) {
        setState(
          () => error = 'Your photo could not be created. Please try again.',
        );
      }
    } finally {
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
        final ready = result != null;
        return Column(
          children: [
            SizedBox(
              height: layout.scaled(48, small: 42, large: 54),
              child: Stack(
                alignment: Alignment.center,
                children: [
                  Align(
                    alignment: Alignment.centerLeft,
                    child: IconButton(
                      tooltip: 'Back',
                      onPressed: busy
                          ? null
                          : () => Navigator.of(context).pop(),
                      icon: const Icon(Icons.arrow_back),
                    ),
                  ),
                  SelfxLogo(height: layout.scaled(46, small: 38, large: 54)),
                ],
              ),
            ),
            SizedBox(height: layout.scaled(10, small: 6, large: 14)),
            Text(
              error != null
                  ? 'Your photo could not be created'
                  : ready
                  ? 'Your photo is ready!'
                  : 'Creating your look…',
              textAlign: TextAlign.center,
              style: Theme.of(context).textTheme.headlineMedium,
            ),
            if (!ready && error == null) ...[
              const SizedBox(height: 6),
              Text(
                widget.look.label,
                style: Theme.of(context).textTheme.titleMedium?.copyWith(
                  color: SelfxKioskTokens.textSecondary,
                ),
              ),
            ],
            SizedBox(height: layout.scaled(14, small: 10, large: 20)),
            Expanded(
              child: Center(
                child: ConstrainedBox(
                  constraints: const BoxConstraints(maxWidth: 760),
                  child: ready
                      ? ClipRRect(
                          borderRadius: BorderRadius.circular(18),
                          child: Image.memory(
                            result!.image,
                            fit: BoxFit.contain,
                          ),
                        )
                      : error != null
                      ? Center(
                          child: Text(
                            error!,
                            textAlign: TextAlign.center,
                            style: Theme.of(context).textTheme.titleMedium,
                          ),
                        )
                      : _PhotoBoothGeneratingView(
                          photoPath: widget.photoPath,
                          motion: _motionController,
                        ),
                ),
              ),
            ),
            SizedBox(height: layout.scaled(14, small: 10, large: 20)),
            if (error != null)
              SelfxKioskButton(
                label: 'Try Again',
                icon: Icons.refresh,
                onPressed: _generate,
              ),
            if (ready)
              SelfxKioskButton(
                label: 'Get my photo',
                icon: Icons.qr_code_2,
                onPressed: () => showDialog<void>(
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
                          child: QrImageView(data: result!.shareUrl),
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
                ),
              ),
            if (ready)
              SelfxKioskButton(
                label: 'Try another look',
                icon: Icons.refresh,
                onPressed: () => Navigator.of(
                  context,
                ).popUntil((route) => route.settings.name == 'photo-booth'),
              ),
            TextButton.icon(
              onPressed: () =>
                  Navigator.of(context).popUntil((route) => route.isFirst),
              icon: const Icon(Icons.home_outlined),
              label: const Text('Home'),
            ),
          ],
        );
      },
    ),
  );
}

class _PhotoBoothGeneratingView extends StatelessWidget {
  const _PhotoBoothGeneratingView({
    required this.photoPath,
    required this.motion,
  });

  final String photoPath;
  final Animation<double> motion;

  @override
  Widget build(BuildContext context) {
    final layout = KioskLayoutMetrics.fromSize(MediaQuery.sizeOf(context));
    final previewSize = layout.scaled(
      176,
      small: 128,
      large: 220,
      extraLarge: 280,
    );
    return Column(
      mainAxisAlignment: MainAxisAlignment.center,
      children: [
        ClipRRect(
          borderRadius: BorderRadius.circular(18),
          child: SizedBox(
            width: previewSize,
            height: previewSize,
            child: Image.file(File(photoPath), fit: BoxFit.cover),
          ),
        ),
        SizedBox(height: layout.scaled(28, small: 18, large: 36)),
        SizedBox(
          width: layout.scaled(108, small: 84, large: 132),
          height: layout.scaled(108, small: 84, large: 132),
          child: Stack(
            alignment: Alignment.center,
            children: [
              RotationTransition(
                turns: motion,
                child: CircularProgressIndicator(
                  strokeWidth: layout.scaled(8, small: 6, large: 10),
                  color: SelfxKioskTokens.primary,
                  backgroundColor: SelfxKioskTokens.primary.withValues(
                    alpha: 0.15,
                  ),
                ),
              ),
              Icon(
                Icons.auto_awesome,
                color: SelfxKioskTokens.primary,
                size: layout.scaled(42, small: 34, large: 52),
              ),
            ],
          ),
        ),
        SizedBox(height: layout.scaled(18, small: 12, large: 24)),
        Text(
          'Just a moment.',
          style: Theme.of(context).textTheme.titleLarge?.copyWith(
            color: SelfxKioskTokens.textSecondary,
          ),
        ),
      ],
    );
  }
}
