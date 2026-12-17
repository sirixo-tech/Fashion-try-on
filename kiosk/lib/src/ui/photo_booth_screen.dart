import 'dart:async';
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

const photoBoothLooks = <String, List<PhotoBoothLook>>{
  'FUNNY': [
    PhotoBoothLook('FUNNY', 'SURPRISE', 'Surprise Me'),
    PhotoBoothLook('FUNNY', 'SPACE', 'Space Tourist'),
    PhotoBoothLook('FUNNY', 'CARTOON', 'Cartoon'),
    PhotoBoothLook('FUNNY', 'MINIATURE', 'Tiny Explorer'),
    PhotoBoothLook('FUNNY', 'PIRATE', 'Pirate'),
    PhotoBoothLook('FUNNY', 'SUPERHERO', 'Superhero'),
    PhotoBoothLook('FUNNY', 'ALIEN_SELFIE', 'Alien Selfie'),
    PhotoBoothLook('FUNNY', 'Y2K_POP_STAR', 'Y2K Pop Star'),
    PhotoBoothLook('FUNNY', 'MEME_REACTION', 'Meme Reaction'),
    PhotoBoothLook('FUNNY', 'ARCADE_CHAMPION', 'Arcade Champion'),
  ],
  'BACKGROUND': [
    PhotoBoothLook('BACKGROUND', 'BEACH', 'Sunny Beach'),
    PhotoBoothLook('BACKGROUND', 'CITY_NIGHT', 'City Lights'),
    PhotoBoothLook('BACKGROUND', 'MOUNTAINS', 'Mountains'),
    PhotoBoothLook('BACKGROUND', 'GARDEN', 'Garden'),
    PhotoBoothLook('BACKGROUND', 'SNOW', 'Snow'),
    PhotoBoothLook('BACKGROUND', 'CASTLE', 'Castle'),
    PhotoBoothLook('BACKGROUND', 'NEON_ARCADE', 'Neon Arcade'),
    PhotoBoothLook('BACKGROUND', 'PASTEL_CLOUDS', 'Pastel Clouds'),
  ],
  'FRAME': [
    PhotoBoothLook('FRAME', 'POLAROID', 'Polaroid'),
    PhotoBoothLook('FRAME', 'GALLERY', 'Gallery'),
    PhotoBoothLook('FRAME', 'GOLD', 'Gold'),
    PhotoBoothLook('FRAME', 'WOOD', 'Wood'),
    PhotoBoothLook('FRAME', 'NEON', 'Neon'),
    PhotoBoothLook('FRAME', 'HOT_PINK', 'Hot Pink'),
    PhotoBoothLook('FRAME', 'LAVENDER', 'Lavender'),
    PhotoBoothLook('FRAME', 'SUNSHINE', 'Sunshine'),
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
  String? category;
  bool opening = false;

  Future<void> _openCapture(PhotoBoothLook look) async {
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
    final current = category;
    return KioskScaffold(
      title: current == null ? 'Photo Booth' : 'Choose a look',
      subtitle: current == null
          ? 'Create a photo that is uniquely yours.'
          : 'Select a look to continue.',
      showBrandHeader: true,
      leading: IconButton(
        tooltip: 'Back',
        onPressed: opening
            ? null
            : () => current == null
                  ? Navigator.of(context).pop()
                  : setState(() => category = null),
        icon: const Icon(Icons.arrow_back),
      ),
      child: LayoutBuilder(
        builder: (context, constraints) {
          final columns = constraints.maxWidth >= 850
              ? 3
              : constraints.maxWidth >= 520
              ? 2
              : 1;
          final items = current == null
              ? photoBoothCategories
              : photoBoothLooks[current]!;
          return GridView.builder(
            itemCount: items.length,
            gridDelegate: SliverGridDelegateWithFixedCrossAxisCount(
              crossAxisCount: columns,
              crossAxisSpacing: 16,
              mainAxisSpacing: 16,
              childAspectRatio: current == null ? 0.85 : 0.9,
            ),
            itemBuilder: (context, index) {
              if (current == null) {
                final item = photoBoothCategories[index];
                return _PhotoBoothTile(
                  label: item.$2,
                  icon: item.$3,
                  color: item.$4,
                  onTap: () => setState(() => category = item.$1),
                );
              }
              final look = (items as List<PhotoBoothLook>)[index];
              return _PhotoBoothTile(
                label: look.label,
                icon: _iconForLook(look),
                color: _colorForLook(look, index),
                look: look,
                onTap: opening ? null : () => unawaited(_openCapture(look)),
              );
            },
          );
        },
      ),
    );
  }
}

IconData _iconForLook(PhotoBoothLook look) => switch (look.option) {
  'SURPRISE' => Icons.casino_outlined,
  'SPACE' || 'ALIEN_SELFIE' => Icons.rocket_launch_outlined,
  'CARTOON' || 'MEME_REACTION' => Icons.face_retouching_natural_outlined,
  'MINIATURE' => Icons.park_outlined,
  'PIRATE' => Icons.sailing_outlined,
  'SUPERHERO' => Icons.bolt_outlined,
  'BEACH' => Icons.beach_access_outlined,
  'MOUNTAINS' => Icons.landscape_outlined,
  'CITY_NIGHT' || 'NEON_ARCADE' => Icons.location_city_outlined,
  'SNOW' => Icons.ac_unit_outlined,
  'CASTLE' => Icons.castle_outlined,
  _ when look.category == 'FRAME' => Icons.crop_original_outlined,
  _ => Icons.auto_awesome_outlined,
};

Color _colorForLook(PhotoBoothLook look, int index) {
  const colors = [
    Color(0xFF502A7A),
    Color(0xFF126B82),
    Color(0xFF9B5224),
    Color(0xFF436B3A),
  ];
  return colors[(index + (look.category == 'FRAME' ? 2 : 0)) % colors.length];
}

class _PhotoBoothTile extends StatelessWidget {
  const _PhotoBoothTile({
    required this.label,
    required this.icon,
    required this.color,
    required this.onTap,
    this.look,
  });
  final String label;
  final IconData icon;
  final Color color;
  final VoidCallback? onTap;
  final PhotoBoothLook? look;

  @override
  Widget build(BuildContext context) => Material(
    color: Colors.transparent,
    child: InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(22),
      child: Ink(
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(22),
          border: Border.all(
            color: SelfxKioskTokens.homeOrange.withValues(alpha: 0.28),
          ),
        ),
        child: ClipRRect(
          borderRadius: BorderRadius.circular(22),
          child: Stack(
            fit: StackFit.expand,
            children: [
              _PhotoBoothThumbnail(color: color, icon: icon, look: look),
              DecoratedBox(
                decoration: BoxDecoration(
                  gradient: LinearGradient(
                    begin: Alignment.topCenter,
                    end: Alignment.bottomCenter,
                    colors: [Colors.transparent, color.withValues(alpha: 0.96)],
                    stops: const [0.53, 1],
                  ),
                ),
              ),
              Positioned(
                left: 18,
                right: 18,
                bottom: 18,
                child: Text(
                  label,
                  style: Theme.of(context).textTheme.headlineSmall?.copyWith(
                    color: Colors.white,
                    fontWeight: FontWeight.w800,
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

class _PhotoBoothThumbnail extends StatelessWidget {
  const _PhotoBoothThumbnail({
    required this.color,
    required this.icon,
    required this.look,
  });

  final Color color;
  final IconData icon;
  final PhotoBoothLook? look;

  @override
  Widget build(BuildContext context) {
    final choice = look;
    final isFrame = choice?.category == 'FRAME';
    final isBackground = choice?.category == 'BACKGROUND';
    final frameColor = switch (choice?.option) {
      'POLAROID' || 'GALLERY' => Colors.white,
      'GOLD' || 'SUNSHINE' => const Color(0xFFFFCE59),
      'WOOD' => const Color(0xFF9B6039),
      'NEON' => const Color(0xFF23D8EF),
      'HOT_PINK' => const Color(0xFFFC5BAE),
      'LAVENDER' => const Color(0xFFC4AEFF),
      _ => color,
    };
    return DecoratedBox(
      decoration: BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [color.withValues(alpha: 0.58), color],
        ),
      ),
      child: Stack(
        fit: StackFit.expand,
        children: [
          if (isBackground)
            _BackgroundScene(option: choice!.option)
          else
            Image.asset(
              'assets/wallpapers/selfx-default-kiosk-wallpaper.png',
              fit: BoxFit.cover,
              color: isFrame ? null : color.withValues(alpha: 0.3),
              colorBlendMode: BlendMode.srcOver,
            ),
          if (isBackground)
            Align(
              alignment: Alignment.center,
              child: FractionallySizedBox(
                widthFactor: 0.43,
                heightFactor: 0.72,
                child: ClipRRect(
                  borderRadius: BorderRadius.circular(80),
                  child: Image.asset(
                    'assets/wallpapers/selfx-default-kiosk-wallpaper.png',
                    fit: BoxFit.cover,
                    alignment: Alignment.topCenter,
                  ),
                ),
              ),
            ),
          if (isFrame)
            Padding(
              padding: const EdgeInsets.all(20),
              child: DecoratedBox(
                decoration: BoxDecoration(
                  border: Border.all(color: frameColor, width: 16),
                  borderRadius: BorderRadius.circular(8),
                  boxShadow: const [
                    BoxShadow(color: Colors.black45, blurRadius: 14),
                  ],
                ),
              ),
            ),
          Align(
            alignment: Alignment.topLeft,
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: DecoratedBox(
                decoration: BoxDecoration(
                  color: Colors.black.withValues(alpha: 0.42),
                  borderRadius: BorderRadius.circular(16),
                ),
                child: Padding(
                  padding: const EdgeInsets.all(10),
                  child: Icon(icon, color: Colors.white, size: 34),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _BackgroundScene extends StatelessWidget {
  const _BackgroundScene({required this.option});
  final String option;

  @override
  Widget build(BuildContext context) {
    final palette = switch (option) {
      'BEACH' => (const Color(0xFF65C9E4), const Color(0xFFF6CE83)),
      'CITY_NIGHT' => (const Color(0xFF16214C), const Color(0xFF6655AD)),
      'MOUNTAINS' => (const Color(0xFF8EC7E1), const Color(0xFF376D69)),
      'GARDEN' => (const Color(0xFF8CC872), const Color(0xFF265F45)),
      'SNOW' => (const Color(0xFFB9DFF2), const Color(0xFFE5F2F9)),
      'CASTLE' => (const Color(0xFFCCB8D5), const Color(0xFF8E6572)),
      'NEON_ARCADE' => (const Color(0xFF371F6B), const Color(0xFFC33DB7)),
      _ => (const Color(0xFFEBC9F5), const Color(0xFF89BCE3)),
    };
    return DecoratedBox(
      decoration: BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topCenter,
          end: Alignment.bottomCenter,
          colors: [palette.$1, palette.$2],
        ),
      ),
      child: Align(
        alignment: const Alignment(0.72, -0.55),
        child: Icon(
          switch (option) {
            'BEACH' => Icons.wb_sunny,
            'CITY_NIGHT' => Icons.location_city,
            'MOUNTAINS' => Icons.landscape,
            'GARDEN' => Icons.local_florist,
            'SNOW' => Icons.ac_unit,
            'CASTLE' => Icons.castle,
            'NEON_ARCADE' => Icons.videogame_asset,
            _ => Icons.cloud,
          },
          color: Colors.white.withValues(alpha: 0.65),
          size: 130,
        ),
      ),
    );
  }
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

class _PhotoBoothGenerationScreenState
    extends State<PhotoBoothGenerationScreen> {
  PhotoBoothResult? result;
  String? error;
  bool busy = false;

  @override
  void initState() {
    super.initState();
    unawaited(_generate());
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
    title: result == null ? 'Creating your look…' : 'Your photo is ready!',
    subtitle: result == null ? 'Just a moment.' : widget.look.label,
    showBrandHeader: true,
    child: Center(
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 700),
        child: Column(
          children: [
            Expanded(
              child: result != null
                  ? Image.memory(result!.image, fit: BoxFit.contain)
                  : error != null
                  ? Center(child: Text(error!, textAlign: TextAlign.center))
                  : const Center(child: CircularProgressIndicator()),
            ),
            const SizedBox(height: 16),
            if (error != null)
              SelfxKioskButton(
                label: 'Try Again',
                icon: Icons.refresh,
                onPressed: _generate,
              ),
            if (result != null)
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
            if (result != null) const SizedBox(height: 12),
            if (result != null)
              SelfxKioskButton(
                label: 'Try another look',
                icon: Icons.refresh,
                onPressed: () => Navigator.of(
                  context,
                ).popUntil((route) => route.settings.name == 'photo-booth'),
              ),
            const SizedBox(height: 12),
            TextButton.icon(
              onPressed: () =>
                  Navigator.of(context).popUntil((route) => route.isFirst),
              icon: const Icon(Icons.home_outlined),
              label: const Text('Home'),
            ),
          ],
        ),
      ),
    ),
  );
}
