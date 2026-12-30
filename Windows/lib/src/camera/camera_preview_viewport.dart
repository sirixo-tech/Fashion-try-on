import 'package:flutter/material.dart';

import 'camera_models.dart';

class CameraPreviewViewport extends StatelessWidget {
  const CameraPreviewViewport({
    super.key,
    required this.state,
    required this.preview,
    this.fit = BoxFit.contain,
    this.fallbackAspectRatio = 16 / 9,
    this.matchViewportOrientation = false,
  });

  final CameraState state;
  final Widget preview;
  final BoxFit fit;
  final double fallbackAspectRatio;
  final bool matchViewportOrientation;

  @override
  Widget build(BuildContext context) {
    return LayoutBuilder(
      builder: (context, constraints) {
        final width = state.capabilities.displayPreviewWidth;
        final height = state.capabilities.displayPreviewHeight;
        final rawAspectRatio = width == null || height == null || height == 0
            ? fallbackAspectRatio
            : width / height;
        var aspectRatio = rawAspectRatio <= 0
            ? fallbackAspectRatio
            : rawAspectRatio;
        if (matchViewportOrientation &&
            (constraints.maxHeight > constraints.maxWidth) ==
                (aspectRatio > 1)) {
          aspectRatio = 1 / aspectRatio;
        }
        final size = _previewSizeFor(
          constraints: constraints,
          aspectRatio: aspectRatio,
          fit: fit,
        );

        if (matchViewportOrientation) {
          return ClipRect(
            child: Center(
              child: OverflowBox(
                minWidth: size.width,
                maxWidth: size.width,
                minHeight: size.height,
                maxHeight: size.height,
                child: SizedBox(
                  width: size.width,
                  height: size.height,
                  child: preview,
                ),
              ),
            ),
          );
        }
        return ClipRect(
          child: FittedBox(
            fit: fit,
            clipBehavior: Clip.hardEdge,
            child: SizedBox(
              width: size.width,
              height: size.height,
              child: preview,
            ),
          ),
        );
      },
    );
  }
}

Size _previewSizeFor({
  required BoxConstraints constraints,
  required double aspectRatio,
  required BoxFit fit,
}) {
  final maxWidth = constraints.hasBoundedWidth ? constraints.maxWidth : 1280.0;
  final maxHeight = constraints.hasBoundedHeight
      ? constraints.maxHeight
      : 720.0;
  final viewportAspect = maxWidth / maxHeight;
  final cover = fit == BoxFit.cover;
  final useWidth = cover
      ? viewportAspect > aspectRatio
      : viewportAspect < aspectRatio;
  if (useWidth) {
    return Size(maxWidth, maxWidth / aspectRatio);
  }
  return Size(maxHeight * aspectRatio, maxHeight);
}
