import 'dart:async';

import 'package:flutter/material.dart';

import '../session/capture_session_controller.dart';
import '../theme/selfx_kiosk_theme.dart';
import 'capture_review_presentation.dart';
import 'selfx_kiosk_button.dart';

class PhotoBoothReviewScreen extends StatefulWidget {
  const PhotoBoothReviewScreen({
    super.key,
    required this.controller,
    required this.onPhotoReady,
  });

  final CaptureSessionController controller;
  final Future<void> Function(BuildContext context, String path) onPhotoReady;

  @override
  State<PhotoBoothReviewScreen> createState() => _PhotoBoothReviewScreenState();
}

class _PhotoBoothReviewScreenState extends State<PhotoBoothReviewScreen> {
  bool busy = false;

  Future<void> _retake() async {
    await widget.controller.retake();
    if (mounted) {
      Navigator.of(context).pop();
    }
  }

  Future<void> _usePhoto() async {
    if (busy) return;
    setState(() => busy = true);
    final accepted = await widget.controller.usePhoto();
    if (mounted && accepted.accepted) {
      final path =
          widget.controller.activeAcceptedPersonPhoto?.image.originalPath;
      if (path != null) await widget.onPhotoReady(context, path);
    }
    if (mounted) setState(() => busy = false);
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    backgroundColor: SelfxKioskTokens.reviewBackground,
    body: AnimatedBuilder(
      animation: widget.controller,
      builder: (context, _) {
        final capture = widget.controller.capture;
        if (capture == null) {
          return const Center(child: Text('No photo available.'));
        }
        final usable =
            widget.controller.imageUsabilityResult?.isUsable == true &&
            !widget.controller.isAnalyzingQuality;
        return CaptureReviewPresentation(
          imagePath: capture.originalPath,
          prioritizePhoto: true,
          onBack: () => unawaited(_retake()),
          actions: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(
                usable
                    ? 'Photo ready for your look'
                    : widget.controller.imageUsabilityResult?.message ??
                          'Checking photo…',
              ),
              const SizedBox(height: 12),
              Row(
                children: [
                  Expanded(
                    child: SelfxKioskButton(
                      label: 'Retake',
                      icon: Icons.refresh,
                      onPressed: busy ? null : _retake,
                      backgroundColor: Colors.white,
                      foregroundColor: SelfxKioskTokens.textPrimary,
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: SelfxKioskButton(
                      label: 'Use Photo',
                      icon: Icons.check,
                      onPressed: busy || !usable ? null : _usePhoto,
                    ),
                  ),
                ],
              ),
            ],
          ),
        );
      },
    ),
  );
}
