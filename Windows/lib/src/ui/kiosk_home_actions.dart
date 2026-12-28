import 'package:flutter/material.dart';

import '../theme/selfx_kiosk_theme.dart';
import '../tryon/kiosk_garment_input.dart';

/// The two-stage customer menu. Selecting a vertical does not start a session.
class KioskHomeActions extends StatelessWidget {
  const KioskHomeActions({
    super.key,
    required this.selectedVertical,
    required this.garmentEnabled,
    required this.jewelleryEnabled,
    required this.onSelectVertical,
    required this.onBack,
    required this.onBrowseGarments,
    required this.onVirtualTryOn,
    required this.onUploadGarmentPhoto,
    required this.onBrowseJewellery,
    required this.onUploadJewelleryPhoto,
    this.funnyImagesEnabled = false,
    this.onPhotoBooth,
    this.liveTryOnEnabled = false,
    this.onLiveTryOn,
    this.busy = false,
  });

  final KioskTryOnVertical? selectedVertical;
  final bool garmentEnabled;
  final bool jewelleryEnabled;
  final bool funnyImagesEnabled;
  final ValueChanged<KioskTryOnVertical> onSelectVertical;
  final VoidCallback onBack;
  final VoidCallback onBrowseGarments;
  final VoidCallback onVirtualTryOn;
  final VoidCallback onUploadGarmentPhoto;
  final VoidCallback onBrowseJewellery;
  final VoidCallback onUploadJewelleryPhoto;
  final VoidCallback? onPhotoBooth;
  final bool liveTryOnEnabled;
  final VoidCallback? onLiveTryOn;
  final bool busy;

  @override
  Widget build(BuildContext context) {
    return AnimatedSize(
      duration: const Duration(milliseconds: 280),
      curve: Curves.easeInOutCubic,
      alignment: Alignment.bottomCenter,
      child: AnimatedSwitcher(
        duration: const Duration(milliseconds: 280),
        switchInCurve: Curves.easeOutCubic,
        switchOutCurve: Curves.easeInCubic,
        transitionBuilder: (child, animation) => AnimatedBuilder(
          animation: animation,
          builder: (context, _) => IgnorePointer(
            ignoring: animation.status == AnimationStatus.reverse,
            child: FadeTransition(
              opacity: animation,
              child: SlideTransition(
                position: Tween<Offset>(
                  begin: const Offset(0.06, 0.03),
                  end: Offset.zero,
                ).animate(animation),
                child: child,
              ),
            ),
          ),
        ),
        child: selectedVertical == null ? _categories() : _menu(context),
      ),
    );
  }

  Widget _categories() {
    final cards = [
      if (garmentEnabled)
        _CategoryCard(
          key: const Key('home-garments-category'),
          jewellery: false,
          onPressed: busy
              ? null
              : () => onSelectVertical(KioskTryOnVertical.garment),
        ),
      if (jewelleryEnabled)
        _CategoryCard(
          key: const Key('home-jewellery-category'),
          jewellery: true,
          onPressed: busy
              ? null
              : () => onSelectVertical(KioskTryOnVertical.jewellery),
        ),
      if (funnyImagesEnabled)
        _CategoryCard(
          key: const Key('home-photo-booth-category'),
          jewellery: false,
          photoBooth: true,
          onPressed: busy ? null : onPhotoBooth,
        ),
      if (liveTryOnEnabled)
        _CategoryCard(
          key: const Key('home-live-try-on-category'),
          jewellery: false,
          liveTryOn: true,
          onPressed: busy ? null : onLiveTryOn,
        ),
    ];
    return LayoutBuilder(
      builder: (context, constraints) {
        final screen = MediaQuery.sizeOf(context);
        final twoColumns =
            screen.width > screen.height && constraints.maxWidth >= 700;
        final cardWidth = twoColumns && cards.length > 1
            ? (constraints.maxWidth - 18) / 2
            : constraints.maxWidth.clamp(0.0, 520.0).toDouble();
        return Wrap(
          key: const ValueKey('home-categories'),
          alignment: WrapAlignment.center,
          spacing: 18,
          runSpacing: 16,
          children: [
            for (final card in cards) SizedBox(width: cardWidth, child: card),
          ],
        );
      },
    );
  }

  Widget _menu(BuildContext context) {
    final jewellery = selectedVertical == KioskTryOnVertical.jewellery;
    return Column(
      key: ValueKey(selectedVertical),
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Align(
          alignment: Alignment.centerLeft,
          child: TextButton.icon(
            key: const Key('home-menu-back'),
            onPressed: busy ? null : onBack,
            style: TextButton.styleFrom(
              foregroundColor: Colors.white,
              minimumSize: const Size(80, 48),
            ),
            icon: const Icon(Icons.arrow_back, size: 22),
            label: Text(jewellery ? 'Jewellery' : 'Garments'),
          ),
        ),
        const SizedBox(height: 8),
        KioskHomeMenuButton(
          key: Key(
            jewellery ? 'start-jewellery-try-on' : 'garment-catalog-start',
          ),
          label: jewellery ? 'Browse Jewellery' : 'Browse Garments',
          style: KioskHomeMenuButtonStyle.browse,
          jewellery: jewellery,
          onPressed: busy
              ? null
              : jewellery
              ? onBrowseJewellery
              : onBrowseGarments,
        ),
        if (!jewellery) ...[
          const SizedBox(height: 16),
          KioskHomeMenuButton(
            key: const Key('start-try-on'),
            label: 'Virtual Try-On',
            style: KioskHomeMenuButtonStyle.virtualTryOn,
            onPressed: busy ? null : onVirtualTryOn,
          ),
        ],
        const Padding(
          padding: EdgeInsets.symmetric(horizontal: 24, vertical: 16),
          child: Row(
            children: [
              Expanded(child: Divider(color: Colors.white38)),
              Padding(
                padding: EdgeInsets.symmetric(horizontal: 18),
                child: Text('OR', style: TextStyle(color: Colors.white70)),
              ),
              Expanded(child: Divider(color: Colors.white38)),
            ],
          ),
        ),
        KioskHomeMenuButton(
          key: Key(
            jewellery
                ? 'upload-jewellery-from-mobile-start'
                : 'upload-from-mobile-start',
          ),
          label: 'Upload From Mobile',
          style: KioskHomeMenuButtonStyle.mobile,
          onPressed: busy
              ? null
              : jewellery
              ? onUploadJewelleryPhoto
              : onUploadGarmentPhoto,
        ),
      ],
    );
  }
}

enum KioskHomeMenuButtonStyle { browse, virtualTryOn, mobile }

class KioskHomeMenuButton extends StatelessWidget {
  const KioskHomeMenuButton({
    super.key,
    required this.label,
    required this.style,
    required this.onPressed,
    this.jewellery = false,
  });

  final String label;
  final KioskHomeMenuButtonStyle style;
  final VoidCallback? onPressed;
  final bool jewellery;

  @override
  Widget build(BuildContext context) {
    final mobile = style == KioskHomeMenuButtonStyle.mobile;
    final browse = style == KioskHomeMenuButtonStyle.browse;
    final foreground = mobile ? SelfxKioskTokens.homeNavy : Colors.white;
    return LayoutBuilder(
      builder: (context, constraints) {
        final screen = MediaQuery.sizeOf(context);
        final compact =
            constraints.maxWidth < 440 ||
            screen.height < 720 ||
            (screen.width >= 900 && screen.width > screen.height);
        return _HomeTapSurface(
          onPressed: onPressed,
          radius: compact ? 24 : 32,
          color: mobile
              ? Colors.white
              : jewellery && browse
              ? SelfxKioskTokens.primary
              : SelfxKioskTokens.homeDark.withValues(alpha: 0.82),
          gradient: browse && !jewellery
              ? const LinearGradient(
                  begin: Alignment.bottomLeft,
                  end: Alignment.topRight,
                  colors: [
                    SelfxKioskTokens.homeOrangeStart,
                    SelfxKioskTokens.homeOrangeEnd,
                  ],
                )
              : null,
          borderColor: mobile ? Colors.white : SelfxKioskTokens.homeOrange,
          child: ConstrainedBox(
            constraints: BoxConstraints(minHeight: compact ? 60 : 92),
            child: Padding(
              padding: EdgeInsets.symmetric(
                horizontal: compact ? 18 : 30,
                vertical: compact ? 12 : 16,
              ),
              child: Row(
                children: [
                  if (mobile)
                    Icon(
                      Icons.file_upload_outlined,
                      size: compact ? 30 : 40,
                      color: foreground,
                    )
                  else if (jewellery)
                    Icon(
                      Icons.diamond_outlined,
                      size: compact ? 32 : 44,
                      color: foreground,
                    )
                  else
                    _HangerIcon(
                      color: foreground,
                      size: compact ? 34 : 46,
                      sparkle: !browse,
                    ),
                  SizedBox(width: compact ? 14 : 22),
                  Expanded(
                    child: Text(
                      label,
                      textAlign: TextAlign.center,
                      style: TextStyle(
                        fontFamily: SelfxKioskTokens.bodyFontFamily,
                        fontSize: compact ? 19 : 28,
                        fontWeight: FontWeight.w700,
                        color: foreground,
                      ),
                    ),
                  ),
                  SizedBox(width: compact ? 10 : 20),
                  Icon(
                    Icons.arrow_forward,
                    size: compact ? 24 : 34,
                    color: foreground,
                  ),
                ],
              ),
            ),
          ),
        );
      },
    );
  }
}

class _CategoryCard extends StatelessWidget {
  const _CategoryCard({
    super.key,
    required this.jewellery,
    this.photoBooth = false,
    this.liveTryOn = false,
    required this.onPressed,
  });

  final bool jewellery;
  final bool photoBooth;
  final bool liveTryOn;
  final VoidCallback? onPressed;

  @override
  Widget build(BuildContext context) {
    const accent = SelfxKioskTokens.homeOrange;
    final light = jewellery || photoBooth || liveTryOn;
    final iconColor = light ? const Color(0xFF9A650A) : accent;
    final foreground = light ? SelfxKioskTokens.homeNavy : Colors.white;
    return LayoutBuilder(
      builder: (context, constraints) {
        final screen = MediaQuery.sizeOf(context);
        final compact =
            constraints.maxWidth < 440 ||
            screen.height < 720 ||
            (screen.width >= 900 && screen.width > screen.height);
        return _HomeTapSurface(
          onPressed: onPressed,
          radius: 28,
          color: light ? const Color(0xFFFFFCF8) : SelfxKioskTokens.primary,
          gradient: LinearGradient(
            begin: Alignment.bottomLeft,
            end: Alignment.topRight,
            colors: light
                ? const [Color(0xFFFFFCF8), Color(0xFFFFF0DF)]
                : const [
                    SelfxKioskTokens.homeOrangeStart,
                    SelfxKioskTokens.homeOrangeEnd,
                  ],
          ),
          borderColor: light ? const Color(0xFFF1E5D8) : accent,
          glow: true,
          child: SizedBox(
            height: compact ? 80 : 100,
            child: Padding(
              padding: EdgeInsets.symmetric(
                horizontal: compact ? 18 : 28,
                vertical: compact ? 10 : 12,
              ),
              child: Row(
                children: [
                  SizedBox.square(
                    dimension: compact ? 44 : 60,
                    child: Stack(
                      clipBehavior: Clip.none,
                      children: [
                        // Paint the circle without changing icon/text layout.
                        Positioned.fill(
                          left: compact ? -6 : -8,
                          right: compact ? -6 : -8,
                          top: compact ? -6 : -8,
                          bottom: compact ? -6 : -8,
                          child: DecoratedBox(
                            key: const Key('home-category-icon-circle'),
                            decoration: BoxDecoration(
                              color: light
                                  ? const Color(0xFFFBE8D2)
                                  : Colors.white,
                              shape: BoxShape.circle,
                            ),
                          ),
                        ),
                        if (liveTryOn)
                          Icon(
                            Icons.videocam_outlined,
                            color: iconColor,
                            size: compact ? 44 : 60,
                          )
                        else if (photoBooth)
                          Icon(
                            Icons.photo_camera_outlined,
                            color: iconColor,
                            size: compact ? 44 : 60,
                          )
                        else if (jewellery)
                          Icon(
                            Icons.diamond_outlined,
                            color: iconColor,
                            size: compact ? 44 : 60,
                          )
                        else
                          _ShirtIcon(color: iconColor, size: compact ? 44 : 60),
                      ],
                    ),
                  ),
                  SizedBox(width: compact ? 14 : 24),
                  Expanded(
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        FittedBox(
                          fit: BoxFit.scaleDown,
                          alignment: Alignment.centerLeft,
                          child: Text(
                            liveTryOn
                                ? 'Live Try-On'
                                : photoBooth
                                ? 'Photo Booth'
                                : jewellery
                                ? 'Try On Jewellery'
                                : 'Try On Garments',
                            maxLines: 1,
                            softWrap: false,
                            style: TextStyle(
                              color: foreground,
                              fontFamily: SelfxKioskTokens.headingFontFamily,
                              fontSize: compact ? 22 : 32,
                              fontWeight: FontWeight.w700,
                              height: 1.12,
                            ),
                          ),
                        ),
                        const SizedBox(height: 6),
                        FittedBox(
                          fit: BoxFit.scaleDown,
                          alignment: Alignment.centerLeft,
                          child: Text(
                            liveTryOn
                                ? 'See outfits on you live'
                                : photoBooth
                                ? 'Create fun photos'
                                : jewellery
                                ? 'Explore styles'
                                : 'Explore our collection',
                            maxLines: 1,
                            softWrap: false,
                            style: TextStyle(
                              color: light
                                  ? SelfxKioskTokens.textSecondary
                                  : foreground,
                              fontSize: compact ? 15 : 19,
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                  SizedBox(width: compact ? 12 : 20),
                  DecoratedBox(
                    key: const Key('home-category-arrow-circle'),
                    decoration: BoxDecoration(
                      color: light ? accent : Colors.white,
                      shape: BoxShape.circle,
                    ),
                    child: Padding(
                      padding: EdgeInsets.all(compact ? 10 : 14),
                      child: Icon(
                        Icons.arrow_forward,
                        color: light ? Colors.white : accent,
                        size: compact ? 24 : 30,
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
        );
      },
    );
  }
}

class _HomeTapSurface extends StatelessWidget {
  const _HomeTapSurface({
    required this.onPressed,
    required this.radius,
    required this.color,
    required this.borderColor,
    required this.child,
    this.gradient,
    this.glow = false,
  });

  final VoidCallback? onPressed;
  final double radius;
  final Color color;
  final Color borderColor;
  final Gradient? gradient;
  final Widget child;
  final bool glow;

  @override
  Widget build(BuildContext context) => Semantics(
    button: true,
    enabled: onPressed != null,
    child: AnimatedOpacity(
      opacity: onPressed == null ? 0.55 : 1,
      duration: const Duration(milliseconds: 120),
      child: DecoratedBox(
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(radius),
          boxShadow: glow
              ? [
                  BoxShadow(
                    color: borderColor.withValues(alpha: 0.22),
                    blurRadius: 18,
                    spreadRadius: 1,
                  ),
                ]
              : null,
        ),
        child: Material(
          color: color,
          clipBehavior: Clip.antiAlias,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(radius),
            side: BorderSide(color: borderColor, width: 2),
          ),
          child: Ink(
            decoration: BoxDecoration(gradient: gradient),
            child: InkWell(
              onTap: onPressed,
              splashColor: borderColor.withValues(alpha: 0.25),
              child: child,
            ),
          ),
        ),
      ),
    ),
  );
}

class _ShirtIcon extends StatelessWidget {
  const _ShirtIcon({required this.color, required this.size});
  final Color color;
  final double size;

  @override
  Widget build(BuildContext context) => SizedBox.square(
    dimension: size,
    child: CustomPaint(painter: _ShirtPainter(color)),
  );
}

class _ShirtPainter extends CustomPainter {
  const _ShirtPainter(this.color);
  final Color color;

  @override
  void paint(Canvas canvas, Size size) {
    canvas.save();
    canvas.scale(size.width, size.height);
    final paint = Paint()
      ..color = color
      ..style = PaintingStyle.stroke
      ..strokeWidth = 0.06
      ..strokeCap = StrokeCap.round
      ..strokeJoin = StrokeJoin.round;
    final shirt = Path()
      ..moveTo(0.32, 0.12)
      ..lineTo(0.07, 0.28)
      ..lineTo(0.20, 0.48)
      ..lineTo(0.32, 0.40)
      ..lineTo(0.32, 0.90)
      ..lineTo(0.68, 0.90)
      ..lineTo(0.68, 0.40)
      ..lineTo(0.80, 0.48)
      ..lineTo(0.93, 0.28)
      ..lineTo(0.68, 0.12)
      ..cubicTo(0.65, 0.34, 0.35, 0.34, 0.32, 0.12)
      ..close();
    canvas.drawPath(shirt, paint);
    canvas.restore();
  }

  @override
  bool shouldRepaint(_ShirtPainter oldDelegate) => oldDelegate.color != color;
}

class _HangerIcon extends StatelessWidget {
  const _HangerIcon({
    required this.color,
    required this.size,
    this.sparkle = false,
  });
  final Color color;
  final double size;
  final bool sparkle;

  @override
  Widget build(BuildContext context) => SizedBox(
    width: size,
    height: size,
    child: CustomPaint(painter: _HangerPainter(color, sparkle)),
  );
}

class _HangerPainter extends CustomPainter {
  const _HangerPainter(this.color, this.sparkle);
  final Color color;
  final bool sparkle;

  @override
  void paint(Canvas canvas, Size size) {
    canvas.save();
    canvas.scale(size.width, size.height);
    final paint = Paint()
      ..color = color
      ..style = PaintingStyle.stroke
      ..strokeWidth = 0.055
      ..strokeCap = StrokeCap.round
      ..strokeJoin = StrokeJoin.round;
    final path = Path()
      ..moveTo(0.42, 0.22)
      ..cubicTo(0.42, 0.04, 0.67, 0.08, 0.6, 0.25)
      ..lineTo(0.5, 0.4)
      ..lineTo(0.5, 0.49)
      ..lineTo(0.08, 0.78)
      ..quadraticBezierTo(0.02, 0.85, 0.12, 0.85)
      ..lineTo(0.88, 0.85)
      ..quadraticBezierTo(0.98, 0.85, 0.92, 0.78)
      ..lineTo(0.5, 0.49);
    canvas.drawPath(path, paint);
    if (sparkle) {
      canvas.drawLine(const Offset(0.82, 0.08), const Offset(0.82, 0.3), paint);
      canvas.drawLine(
        const Offset(0.72, 0.19),
        const Offset(0.92, 0.19),
        paint,
      );
    }
    canvas.restore();
  }

  @override
  bool shouldRepaint(_HangerPainter oldDelegate) =>
      oldDelegate.color != color || oldDelegate.sparkle != sparkle;
}
