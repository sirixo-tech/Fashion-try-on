import 'dart:async';
import 'package:flutter/material.dart';
import 'package:qr_flutter/qr_flutter.dart';

import '../acquisition/photo_acquisition.dart';
import '../catalog/kiosk_catalog_gateway.dart';
import '../catalog/kiosk_catalog_models.dart';
import '../session/capture_session_controller.dart';
import '../theme/selfx_kiosk_theme.dart';
import '../tryon/garment_extraction_service.dart';
import '../tryon/kiosk_garment_input.dart';
import '../tryon/kiosk_jewellery_capture_requirements.dart';
import '../tryon/kiosk_try_on_session_controller.dart';
import '../upload/kiosk_customer_upload_controller.dart';
import '../upload/kiosk_customer_upload_models.dart';
import 'browse_products_screen.dart';
import 'accepted_person_photo_actions.dart';
import 'capture_review_presentation.dart';
import 'try_on_experience_config.dart';
import 'camera_capture_screen.dart';
import 'garment_review_screen.dart';
import 'kiosk_chrome.dart';
import 'kiosk_attention_animations.dart';
import 'selfx_kiosk_action_card.dart';
import 'selfx_kiosk_button.dart';
import 'selfx_logo.dart';
import 'try_on_generation_screen.dart';

class MobileUploadScreen extends StatefulWidget {
  const MobileUploadScreen({
    super.key,
    required this.captureController,
    required this.tryOnController,
    required this.uploadController,
    this.catalogGateway = const UnavailableKioskCatalogGateway(),
    this.purpose = PhotoAcquisitionPurpose.model,
    this.garmentIntent,
    this.extractionService = const UnavailableGarmentExtractionService(),
    this.onPhotoBoothPhotoReady,
  });

  final CaptureSessionController captureController;
  final KioskTryOnSessionController tryOnController;
  final KioskCustomerUploadController uploadController;
  final KioskCatalogGateway catalogGateway;
  final PhotoAcquisitionPurpose purpose;
  final KioskGarmentIntent? garmentIntent;
  final GarmentExtractionService extractionService;
  final Future<void> Function(BuildContext context, String path)?
  onPhotoBoothPhotoReady;

  @override
  State<MobileUploadScreen> createState() => _MobileUploadScreenState();
}

class _MobileUploadScreenState extends State<MobileUploadScreen> {
  Timer? _tickTimer;
  bool _continuing = false;
  bool _leaving = false;
  KioskCustomerUploadSession? _continuingSession;
  String? _preparedModelSessionId;
  Future<void>? _sessionCreation;
  Future<void>? _cancellation;
  Future<bool>? _preparingModelPhoto;
  String? _autoAttemptedSessionId;

  bool get _isJewelleryPersonUpload =>
      widget.purpose == PhotoAcquisitionPurpose.model &&
      widget.tryOnController.activeTryOnVertical ==
          KioskTryOnVertical.jewellery;

  bool get _isSelectedCatalogGarmentPersonUpload =>
      widget.purpose == PhotoAcquisitionPurpose.model &&
      widget.tryOnController.activeTryOnVertical ==
          KioskTryOnVertical.garment &&
      widget.tryOnController.garmentInput?.isCatalogProduct == true;

  @override
  void initState() {
    super.initState();
    unawaited(_createUploadSession());
    _tickTimer = Timer.periodic(const Duration(seconds: 1), (_) {
      if (mounted) {
        setState(() {});
      }
    });
  }

  @override
  void dispose() {
    _tickTimer?.cancel();
    super.dispose();
  }

  Future<void> _createUploadSession() {
    return _sessionCreation = widget.uploadController.createSession(
      purpose: widget.purpose,
    );
  }

  Future<void> _cancelUpload() => _cancellation ??= _finishCancellation();

  Future<void> _finishCancellation() async {
    final revision = widget.tryOnController.customerSessionRevision;
    // A late session-creation response must not restart polling after exit.
    await _sessionCreation;
    // Invalidate acceptance via _leaving first, then finish pending preparation
    // before revealing the camera. It must not update capture state afterward.
    await _preparingModelPhoto;
    await widget.uploadController.cancel();
    if (widget.purpose == PhotoAcquisitionPurpose.model &&
        revision == widget.tryOnController.customerSessionRevision &&
        _preparedModelSessionId != null) {
      await widget.tryOnController.retakePhoto(widget.captureController);
    }
  }

  Future<void> _cancelAndReturn() async {
    if (!mounted || _continuing || _leaving) return;
    setState(() => _leaving = true);
    await _cancelUpload();
    if (mounted && ModalRoute.of(context)?.isCurrent == true) {
      Navigator.of(context).pop();
    }
  }

  @override
  Widget build(BuildContext context) {
    return PopScope<void>(
      canPop: false,
      onPopInvokedWithResult: (didPop, _) {
        if (!didPop) {
          unawaited(_cancelAndReturn());
        } else if (!_leaving) {
          _leaving = true;
          unawaited(_cancelUpload());
        }
      },
      child: AnimatedBuilder(
        animation: Listenable.merge([
          widget.uploadController,
          widget.captureController,
          widget.tryOnController,
        ]),
        builder: (context, _) {
          final session = widget.uploadController.session;
          if (widget.onPhotoBoothPhotoReady == null) {
            _scheduleModelAcceptance(session);
          }
          final ready = _continuingSession?.photo != null
              ? _continuingSession
              : session?.status == KioskCustomerUploadStatus.ready &&
                    session?.photo != null
              ? session
              : null;
          if (widget.onPhotoBoothPhotoReady != null) {
            return KioskScaffold(
              title: 'Photo Booth',
              subtitle: 'Use your phone',
              leading: IconButton(
                onPressed: _continuing ? null : _cancelAndReturn,
                icon: const Icon(Icons.arrow_back),
              ),
              child: ready != null
                  ? _PhotoBoothUploadReady(
                      session: ready,
                      busy: _continuing || widget.uploadController.isBusy,
                      onUse: _usePhotoBoothUpload,
                      onAgain: _uploadAgain,
                    )
                  : widget.uploadController.flowState ==
                        KioskCustomerUploadFlowState.failed
                  ? _UploadFailurePanel(
                      controller: widget.uploadController,
                      onRetry: _createUploadSession,
                      onCancel: _cancelAndReturn,
                    )
                  : _QrPanel(
                      controller: widget.uploadController,
                      session: session,
                      message:
                          widget.uploadController.message ??
                          'Preparing secure upload...',
                      purpose: widget.purpose,
                      onCancel: _cancelAndReturn,
                    ),
            );
          }
          final person = widget.captureController.activeAcceptedPersonPhoto;
          final jewelleryPreviewPath =
              person?.image.originalPath ??
              widget.captureController.capture?.originalPath;
          if (ready != null &&
              _isJewelleryPersonUpload &&
              jewelleryPreviewPath != null &&
              _autoAttemptedSessionId == ready.sessionId) {
            final busy =
                _leaving || _continuing || _preparingModelPhoto != null;
            final selected =
                widget.tryOnController.garmentInput?.isCatalogProduct == true;
            final usable =
                _preparedModelSessionId == ready.sessionId && person != null;
            return Scaffold(
              backgroundColor: SelfxKioskTokens.reviewBackground,
              body: CaptureReviewPresentation(
                imagePath: jewelleryPreviewPath,
                prioritizePhoto: true,
                onBack: busy ? () {} : _cancelAndReturn,
                actions: AcceptedPersonPhotoActions(
                  status: PersonPhotoStatus(
                    isLoading: _preparingModelPhoto != null,
                    result: widget.captureController.imageUsabilityResult,
                    instruction: usable
                        ? selected
                              ? jewelleryTryOnExperience.reviewInstruction
                              : 'Choose jewellery to try on with your photo.'
                        : null,
                  ),
                  busy: busy,
                  retakeLabel: 'Upload Again',
                  retakeKey: const Key('upload-another-photo'),
                  catalogProductSelected: true,
                  continueLabel: selected ? 'Continue' : 'Choose Jewellery',
                  continueKey: const Key('use-mobile-photo'),
                  onContinue: busy || !usable
                      ? null
                      : () => unawaited(_useReadyUpload()),
                  onTakeGarmentPhoto: null,
                  onRetake: busy ? null : () => unawaited(_uploadAgain()),
                ),
              ),
            );
          }
          if (ready != null &&
              person != null &&
              widget.purpose == PhotoAcquisitionPurpose.model &&
              _preparedModelSessionId == ready.sessionId &&
              widget.tryOnController.activeTryOnVertical ==
                  KioskTryOnVertical.garment) {
            final busy =
                _leaving || _continuing || _preparingModelPhoto != null;
            return Scaffold(
              backgroundColor: SelfxKioskTokens.reviewBackground,
              body: CaptureReviewPresentation(
                imagePath: person.image.originalPath,
                prioritizePhoto: true,
                onBack: busy ? () {} : _cancelAndReturn,
                actions: AcceptedPersonPhotoActions(
                  status: PersonPhotoStatus(
                    isLoading: false,
                    result:
                        widget.captureController.imageUsabilityResult ??
                        const ImageUsabilityResult.usable('Photo looks good!'),
                    instruction: _isSelectedCatalogGarmentPersonUpload
                        ? 'Your photo is ready for this garment.'
                        : tryOnExperienceFor(
                            KioskTryOnVertical.garment,
                          ).reviewInstruction,
                  ),
                  busy: busy,
                  retakeLabel: 'Retake Photo',
                  catalogProductSelected: _isSelectedCatalogGarmentPersonUpload,
                  onContinue: busy || !_isSelectedCatalogGarmentPersonUpload
                      ? null
                      : () => unawaited(_useReadyUpload()),
                  onTakeGarmentPhoto:
                      busy || _isSelectedCatalogGarmentPersonUpload
                      ? null
                      : () => unawaited(_takeGarmentPhotoAfterReadyUpload()),
                  onRetake: busy ? null : () => unawaited(_uploadAgain()),
                ),
              ),
            );
          }
          final Widget content;
          if (ready != null) {
            content = _ReadyPhotoPanel(
              controller: widget.uploadController,
              session: ready,
              purpose: widget.purpose,
              busy: _leaving || _continuing || _preparingModelPhoto != null,
              jewelleryPersonUpload: _isJewelleryPersonUpload,
              selectedCatalogGarmentPersonUpload:
                  _isSelectedCatalogGarmentPersonUpload,
              onUploadAgain: _uploadAgain,
              onUseReadyUpload: _useReadyUpload,
              onTakeGarmentPhoto: _takeGarmentPhotoAfterReadyUpload,
              onBrowseCatalog: _browseCatalogAfterReadyUpload,
            );
          } else if (widget.uploadController.flowState ==
              KioskCustomerUploadFlowState.failed) {
            content = _UploadFailurePanel(
              controller: widget.uploadController,
              onRetry: _createUploadSession,
              onCancel: _cancelAndReturn,
            );
          } else {
            content = _QrPanel(
              controller: widget.uploadController,
              session: session,
              message:
                  widget.uploadController.message ??
                  'Preparing secure upload...',
              purpose: widget.purpose,
              jewelleryRequirements: _isJewelleryPersonUpload
                  ? widget.tryOnController.jewelleryCaptureRequirements
                  : null,
              onCancel: _cancelAndReturn,
            );
          }
          return KioskScaffold(
            title: 'SelfX Kiosk',
            subtitle: 'Use your phone',
            leading: IconButton(
              onPressed: _continuing ? null : _cancelAndReturn,
              icon: const Icon(Icons.arrow_back),
            ),
            child: content,
          );
        },
      ),
    );
  }

  Future<void> _usePhotoBoothUpload() async {
    if (_continuing || _leaving) return;
    setState(() => _continuing = true);
    try {
      final accepted = await widget.uploadController.useReadyPhoto(
        widget.captureController,
      );
      final path = widget
          .captureController
          .activeAcceptedPersonPhoto
          ?.image
          .originalPath;
      if (accepted && path != null && mounted) {
        await widget.onPhotoBoothPhotoReady!(context, path);
      }
    } finally {
      if (mounted) setState(() => _continuing = false);
    }
  }

  Future<void> _uploadAgain() async {
    if (_leaving || _continuing) return;
    _leaving = true;
    await _preparingModelPhoto;
    if (widget.purpose == PhotoAcquisitionPurpose.model &&
        _preparedModelSessionId != null) {
      await widget.captureController.retake();
    }
    _preparedModelSessionId = null;
    _autoAttemptedSessionId = null;
    _stopContinuing();
    await widget.uploadController.cancel();
    _leaving = false;
    if (mounted) await _createUploadSession();
  }

  Future<void> _useReadyUpload() async {
    if (_leaving) return;
    if (_isJewelleryPersonUpload) {
      if (!await _acceptReadyModelUpload() || !mounted) {
        return;
      }
      if (widget.tryOnController.garmentInput?.isCatalogProduct != true) {
        await _replaceWithCatalog();
        return;
      }
      await Navigator.of(context).pushReplacement(
        MaterialPageRoute<void>(
          builder: (_) => TryOnGenerationScreen(
            captureController: widget.captureController,
            tryOnController: widget.tryOnController,
            uploadController: widget.uploadController,
            catalogGateway: widget.catalogGateway,
            extractionService: widget.extractionService,
          ),
        ),
      );
      return;
    }
    if (_isSelectedCatalogGarmentPersonUpload) {
      if (!await _acceptReadyModelUpload() || !mounted) {
        return;
      }
      await Navigator.of(context).pushReplacement(
        MaterialPageRoute<void>(
          builder: (_) => TryOnGenerationScreen(
            captureController: widget.captureController,
            tryOnController: widget.tryOnController,
            uploadController: widget.uploadController,
            catalogGateway: widget.catalogGateway,
            extractionService: widget.extractionService,
          ),
        ),
      );
      return;
    }
    if (widget.purpose != PhotoAcquisitionPurpose.garment) {
      await _browseCatalogAfterReadyUpload();
      return;
    }
    if (_continuing) {
      return;
    }
    final intent = widget.garmentIntent ?? KioskGarmentIntent.auto;
    widget.tryOnController.selectPendingGarmentIntent(intent);
    setState(() {
      _continuing = true;
      _continuingSession = widget.uploadController.session;
    });

    final input = await widget.uploadController.useReadyGarment(intent: intent);
    if (input == null || !mounted) {
      _stopContinuing();
      return;
    }
    if (!widget.tryOnController.garmentPreviewEnabled) {
      widget.tryOnController.selectGarment(input.withoutExtractedPreview());
      await Navigator.of(context).pushReplacement(
        MaterialPageRoute<void>(
          builder: (_) => TryOnGenerationScreen(
            captureController: widget.captureController,
            tryOnController: widget.tryOnController,
            uploadController: widget.uploadController,
            catalogGateway: widget.catalogGateway,
            extractionService: widget.extractionService,
          ),
        ),
      );
      return;
    }
    await Navigator.of(context).pushReplacement(
      MaterialPageRoute<void>(
        builder: (_) => GarmentReviewScreen(
          captureController: widget.captureController,
          tryOnController: widget.tryOnController,
          uploadController: widget.uploadController,
          catalogGateway: widget.catalogGateway,
          garmentInput: input,
          extractionService: widget.extractionService,
        ),
      ),
    );
  }

  Future<void> _takeGarmentPhotoAfterReadyUpload() async {
    if (_isSelectedCatalogGarmentPersonUpload) {
      await _useReadyUpload();
      return;
    }
    if (!await _acceptReadyModelUpload() || !mounted) {
      return;
    }
    await Navigator.of(context).pushReplacement(
      MaterialPageRoute<void>(
        builder: (_) => CameraCaptureScreen(
          controller: widget.captureController,
          tryOnController: widget.tryOnController,
          uploadController: widget.uploadController,
          catalogGateway: widget.catalogGateway,
          extractionService: widget.extractionService,
          purpose: PhotoAcquisitionPurpose.garment,
        ),
      ),
    );
  }

  Future<void> _browseCatalogAfterReadyUpload() async {
    if (!await _acceptReadyModelUpload() || !mounted) {
      return;
    }
    await _replaceWithCatalog();
  }

  Future<void> _replaceWithCatalog({
    KioskCatalogProduct? initialProduct,
  }) async {
    await Navigator.of(context).pushReplacement(
      MaterialPageRoute<void>(
        builder: (_) => BrowseProductsScreen(
          captureController: widget.captureController,
          tryOnController: widget.tryOnController,
          uploadController: widget.uploadController,
          catalogGateway: widget.catalogGateway,
          extractionService: widget.extractionService,
          initialProduct: initialProduct,
          preferJewelleryPhoneUpload: _isJewelleryPersonUpload,
          productVertical:
              widget.tryOnController.activeTryOnVertical ==
                  KioskTryOnVertical.jewellery
              ? KioskProductVertical.jewellery
              : KioskProductVertical.garment,
        ),
      ),
    );
  }

  Future<bool> _acceptReadyModelUpload() async {
    if (_continuing || _leaving) {
      return false;
    }
    setState(() {
      _continuing = true;
      _continuingSession ??= widget.uploadController.session;
    });
    final sessionId = widget.uploadController.session?.sessionId;
    final accepted = await _prepareReadyModelPhoto();
    if (!mounted) {
      return false;
    }
    if (!accepted) {
      _stopContinuing();
      final message = widget.uploadController.message;
      if (message != null && message.trim().isNotEmpty) {
        ScaffoldMessenger.of(
          context,
        ).showSnackBar(SnackBar(content: Text(message)));
      }
      return false;
    }
    _preparedModelSessionId = sessionId;
    final attached = await widget.tryOnController.attachAcceptedPerson(
      widget.captureController,
    );
    if (!mounted) {
      return false;
    }
    if (!attached) {
      _stopContinuing(keepPreview: true);
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            widget.tryOnController.sessionMessage ??
                'SelfX could not save this photo for reuse.',
          ),
        ),
      );
      return false;
    }
    return true;
  }

  void _scheduleModelAcceptance(KioskCustomerUploadSession? session) {
    if (_leaving ||
        widget.purpose != PhotoAcquisitionPurpose.model ||
        !widget.tryOnController.customerSessionActive ||
        session?.status != KioskCustomerUploadStatus.ready ||
        session?.photo == null ||
        _autoAttemptedSessionId == session!.sessionId) {
      return;
    }
    _autoAttemptedSessionId = session.sessionId;
    final revision = widget.tryOnController.customerSessionRevision;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted &&
          !_leaving &&
          widget.tryOnController.isCustomerSessionCurrent(revision) &&
          widget.uploadController.session?.sessionId == session.sessionId) {
        unawaited(_prepareReadyModelPhoto());
      }
    });
  }

  Future<bool> _prepareReadyModelPhoto() {
    final sessionId = widget.uploadController.session?.sessionId;
    if (sessionId != null &&
        _preparedModelSessionId == sessionId &&
        widget.captureController.activeAcceptedPersonPhoto != null) {
      return Future.value(true);
    }
    final revision = widget.tryOnController.customerSessionRevision;
    return _preparingModelPhoto ??= _prepareReadyModelPhotoOnce(revision)
        .whenComplete(() {
          if (mounted) setState(() => _preparingModelPhoto = null);
        });
  }

  Future<bool> _prepareReadyModelPhotoOnce(int revision) async {
    final session = widget.uploadController.session;
    bool current() =>
        mounted &&
        !_leaving &&
        widget.uploadController.session?.sessionId == session?.sessionId &&
        widget.tryOnController.isCustomerSessionCurrent(
          revision,
          requireActive: false,
        );
    if (!current()) return false;
    setState(() => _continuingSession ??= session);
    final accepted = await widget.uploadController.useReadyPhoto(
      widget.captureController,
      jewelleryRequirements: _isJewelleryPersonUpload
          ? widget.tryOnController.jewelleryCaptureRequirements
          : null,
      canAcceptPhoto: current,
    );
    if (!current()) return false;
    if (accepted) {
      setState(() => _preparedModelSessionId = session?.sessionId);
    }
    return accepted;
  }

  void _stopContinuing({bool keepPreview = false}) {
    if (!mounted) {
      return;
    }
    setState(() {
      _continuing = false;
      if (!keepPreview) {
        _continuingSession = null;
      }
    });
  }
}

class _QrPanel extends StatelessWidget {
  const _QrPanel({
    required this.controller,
    required this.session,
    required this.message,
    required this.purpose,
    required this.onCancel,
    this.jewelleryRequirements,
  });

  final KioskCustomerUploadController controller;
  final KioskCustomerUploadSession? session;
  final String message;
  final PhotoAcquisitionPurpose purpose;
  final Future<void> Function() onCancel;
  final KioskJewelleryCaptureRequirements? jewelleryRequirements;

  @override
  Widget build(BuildContext context) {
    final session = this.session;
    final rawUploadUrl = session?.publicUploadUrl;
    final requirements = jewelleryRequirements;
    final publicUploadUrl = rawUploadUrl == null || requirements == null
        ? rawUploadUrl
        : Uri.parse(rawUploadUrl)
              .replace(
                queryParameters: {
                  ...Uri.parse(rawUploadUrl).queryParameters,
                  'jewelleryType': requirements.jewelleryType.apiValue,
                },
              )
              .toString();
    final hasValidSession = session != null && publicUploadUrl != null;
    final remaining = session == null ? null : controller.remainingFor(session);
    return LayoutBuilder(
      builder: (context, constraints) {
        final minHeight = constraints.maxHeight.isFinite
            ? constraints.maxHeight
            : 0.0;
        final compact =
            constraints.maxWidth < 640 || constraints.maxHeight < 560;
        final padding = compact ? 18.0 : 30.0;
        final qrDimension = _qrDimensionFor(constraints, hasValidSession);

        return SingleChildScrollView(
          child: ConstrainedBox(
            constraints: BoxConstraints(minHeight: minHeight),
            child: Center(
              child: ConstrainedBox(
                constraints: const BoxConstraints(maxWidth: 820),
                child: Card(
                  child: Padding(
                    padding: EdgeInsets.all(padding),
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        const Center(
                          child: SelfxLogo(height: 44, maxWidth: 160),
                        ),
                        SizedBox(height: compact ? 14 : 18),
                        Text(
                          hasValidSession
                              ? purpose.uploadTitle
                              : 'Preparing secure upload...',
                          textAlign: TextAlign.center,
                          style: compact
                              ? Theme.of(context).textTheme.headlineMedium
                              : Theme.of(context).textTheme.displaySmall,
                        ),
                        SizedBox(height: compact ? 14 : 18),
                        Center(
                          child: Container(
                            key: const Key('mobile-upload-qr-frame'),
                            width: qrDimension,
                            height: qrDimension,
                            padding: EdgeInsets.all(compact ? 12 : 18),
                            color: Colors.white,
                            child: hasValidSession
                                ? QrImageView(
                                    key: const Key('mobile-upload-qr'),
                                    data: publicUploadUrl,
                                    version: QrVersions.auto,
                                    gapless: false,
                                    backgroundColor: Colors.white,
                                  )
                                : const Center(
                                    child: CircularProgressIndicator(),
                                  ),
                          ),
                        ),
                        if (requirements != null) ...[
                          const SizedBox(height: 12),
                          Text(
                            requirements.instruction,
                            textAlign: TextAlign.center,
                          ),
                        ],
                        if (hasValidSession && remaining != null) ...[
                          SizedBox(height: compact ? 16 : 22),
                          Text(
                            _mmss(remaining),
                            key: const Key('mobile-upload-countdown'),
                            textAlign: TextAlign.center,
                            style: compact
                                ? Theme.of(context).textTheme.headlineMedium
                                : Theme.of(context).textTheme.displaySmall,
                          ),
                          const SizedBox(height: 12),
                          LinearProgressIndicator(
                            value: controller.progressFor(session),
                          ),
                        ],
                        SizedBox(height: compact ? 14 : 18),
                        Text(message, textAlign: TextAlign.center),
                        SizedBox(height: compact ? 18 : 24),
                        ElevatedButton.icon(
                          key: const Key('cancel-mobile-upload'),
                          onPressed: onCancel,
                          icon: const Icon(Icons.close),
                          label: const Text('Cancel'),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
            ),
          ),
        );
      },
    );
  }
}

class _UploadFailurePanel extends StatelessWidget {
  const _UploadFailurePanel({
    required this.controller,
    required this.onRetry,
    required this.onCancel,
  });

  final KioskCustomerUploadController controller;
  final Future<void> Function() onRetry;
  final Future<void> Function() onCancel;

  @override
  Widget build(BuildContext context) {
    return LayoutBuilder(
      builder: (context, constraints) {
        final minHeight = constraints.maxHeight.isFinite
            ? constraints.maxHeight
            : 0.0;
        return SingleChildScrollView(
          child: ConstrainedBox(
            constraints: BoxConstraints(minHeight: minHeight),
            child: Center(
              child: ConstrainedBox(
                constraints: const BoxConstraints(maxWidth: 620),
                child: Card(
                  child: Padding(
                    padding: const EdgeInsets.all(28),
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        const Center(
                          child: SelfxLogo(height: 44, maxWidth: 160),
                        ),
                        const SizedBox(height: 18),
                        Icon(
                          Icons.wifi_off_outlined,
                          size: 48,
                          color: Theme.of(context).colorScheme.primary,
                        ),
                        const SizedBox(height: 18),
                        Text(
                          'Unable to start phone upload',
                          textAlign: TextAlign.center,
                          style: Theme.of(context).textTheme.headlineMedium,
                        ),
                        const SizedBox(height: 12),
                        Text(
                          controller.message ??
                              'SelfX could not prepare a secure upload link.',
                          textAlign: TextAlign.center,
                        ),
                        if (controller.errorCode != null) ...[
                          const SizedBox(height: 10),
                          Text(
                            'Code: ${controller.errorCode}',
                            key: const Key('mobile-upload-error-code'),
                            textAlign: TextAlign.center,
                            style: Theme.of(context).textTheme.bodySmall,
                          ),
                        ],
                        const SizedBox(height: 24),
                        SelfxKioskActionCard(
                          key: const Key('retry-mobile-upload'),
                          onPressed: controller.isBusy
                              ? null
                              : () => unawaited(onRetry()),
                          icon: Icons.refresh,
                          iconColor: const Color(0xFFE86610),
                          label: 'Try Again',
                          subtitle: 'Restart upload',
                          minHeight: 76,
                        ),
                        const SizedBox(height: 14),
                        SelfxKioskActionCard(
                          key: const Key('cancel-mobile-upload'),
                          onPressed: () => unawaited(onCancel()),
                          icon: Icons.close,
                          iconColor: const Color(0xFF5D6169),
                          label: 'Cancel',
                          subtitle: 'Go back',
                          minHeight: 76,
                        ),
                      ],
                    ),
                  ),
                ),
              ),
            ),
          ),
        );
      },
    );
  }
}

class _PhotoBoothUploadReady extends StatelessWidget {
  const _PhotoBoothUploadReady({
    required this.session,
    required this.busy,
    required this.onUse,
    required this.onAgain,
  });

  final KioskCustomerUploadSession session;
  final bool busy;
  final Future<void> Function() onUse;
  final Future<void> Function() onAgain;

  @override
  Widget build(BuildContext context) => Center(
    child: ConstrainedBox(
      constraints: const BoxConstraints(maxWidth: 700),
      child: Column(
        children: [
          Expanded(
            child: Image.network(session.photo!.readUrl, fit: BoxFit.contain),
          ),
          const SizedBox(height: 16),
          Text(
            'Photo received',
            style: Theme.of(context).textTheme.headlineMedium,
          ),
          const SizedBox(height: 16),
          Row(
            children: [
              Expanded(
                child: SelfxKioskButton(
                  label: 'Upload Again',
                  icon: Icons.refresh,
                  onPressed: busy ? null : () => unawaited(onAgain()),
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: SelfxKioskButton(
                  label: 'Use Photo',
                  icon: Icons.check,
                  onPressed: busy ? null : () => unawaited(onUse()),
                ),
              ),
            ],
          ),
        ],
      ),
    ),
  );
}

class _ReadyPhotoPanel extends StatelessWidget {
  const _ReadyPhotoPanel({
    required this.controller,
    required this.session,
    required this.purpose,
    required this.busy,
    required this.onUseReadyUpload,
    required this.onTakeGarmentPhoto,
    required this.onBrowseCatalog,
    required this.jewelleryPersonUpload,
    required this.selectedCatalogGarmentPersonUpload,
    required this.onUploadAgain,
  });

  final KioskCustomerUploadController controller;
  final KioskCustomerUploadSession session;
  final PhotoAcquisitionPurpose purpose;
  final bool busy;
  final Future<void> Function() onUseReadyUpload;
  final Future<void> Function() onTakeGarmentPhoto;
  final Future<void> Function() onBrowseCatalog;
  final bool jewelleryPersonUpload;
  final bool selectedCatalogGarmentPersonUpload;
  final Future<void> Function() onUploadAgain;

  @override
  Widget build(BuildContext context) {
    final photo = session.photo!;
    return LayoutBuilder(
      builder: (context, constraints) {
        final compact = constraints.maxWidth < 900;
        final preview = Card(
          child: ClipRRect(
            borderRadius: BorderRadius.circular(8),
            child: Image.network(
              photo.readUrl,
              fit: BoxFit.contain,
              errorBuilder: (_, _, _) =>
                  const Center(child: Text('Uploaded photo unavailable')),
            ),
          ),
        );
        final actions = Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            const Center(child: SelfxLogo(height: 44, maxWidth: 160)),
            const SizedBox(height: 18),
            if (purpose == PhotoAcquisitionPurpose.model &&
                !jewelleryPersonUpload &&
                !selectedCatalogGarmentPersonUpload) ...[
              Text(
                "You're Ready",
                textAlign: TextAlign.center,
                style: Theme.of(context).textTheme.headlineMedium?.copyWith(
                  fontWeight: FontWeight.w900,
                ),
              ),
              const SizedBox(height: 10),
              Chip(
                avatar: const SelfxSuccessIconPulse(
                  icon: Icons.check_circle,
                  backgroundColor: Color(0xFF2F855A),
                  iconSize: 16,
                  padding: EdgeInsets.all(3),
                ),
                label: const Text('Photo looks good!'),
                backgroundColor: const Color(0xFFE6F4EA),
                labelStyle: const TextStyle(
                  color: Color(0xFF2F855A),
                  fontWeight: FontWeight.w800,
                ),
              ),
              const SizedBox(height: 14),
              Text(
                'Now, show the garment to the camera.',
                textAlign: TextAlign.center,
                style: Theme.of(
                  context,
                ).textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w700),
              ),
              const SizedBox(height: 18),
              Align(
                alignment: Alignment.center,
                child: ConstrainedBox(
                  constraints: const BoxConstraints(maxWidth: 520),
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      SelfxActionPulse(
                        enabled: !busy && !controller.isBusy,
                        child: SelfxKioskButton(
                          key: const Key('take-garment-photo'),
                          onPressed: busy || controller.isBusy
                              ? null
                              : () => unawaited(onTakeGarmentPhoto()),
                          icon: Icons.camera_alt_outlined,
                          label: 'Take Garment Photo',
                          variant: SelfxKioskButtonVariant.primary,
                          textAlign: TextAlign.center,
                          mainAxisAlignment: MainAxisAlignment.center,
                        ),
                      ),
                      const SizedBox(height: 14),
                      Row(
                        children: [
                          Expanded(
                            child: SelfxKioskActionCard(
                              key: const Key('browse-catalog'),
                              onPressed: busy || controller.isBusy
                                  ? null
                                  : () => unawaited(onBrowseCatalog()),
                              icon: Icons.checkroom_outlined,
                              iconColor: const Color(0xFFE86610),
                              label: 'Browse Catalog',
                              subtitle: 'Choose item',
                              minHeight: 70,
                              padding: const EdgeInsets.symmetric(
                                horizontal: 12,
                                vertical: 10,
                              ),
                            ),
                          ),
                          const SizedBox(width: 12),
                          Expanded(
                            child: SelfxKioskActionCard(
                              key: const Key('upload-another-photo'),
                              onPressed: busy || controller.isBusy
                                  ? null
                                  : () => unawaited(onUploadAgain()),
                              icon: Icons.qr_code_2,
                              iconColor: const Color(0xFFC88913),
                              label: 'Upload Another',
                              subtitle: 'Use phone',
                              minHeight: 70,
                              padding: const EdgeInsets.symmetric(
                                horizontal: 12,
                                vertical: 10,
                              ),
                            ),
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
              ),
              const SizedBox(height: 14),
            ] else
              SelfxKioskActionCard(
                key: const Key('upload-another-photo'),
                onPressed: busy || controller.isBusy
                    ? null
                    : () => unawaited(onUploadAgain()),
                icon: Icons.qr_code_2,
                iconColor: const Color(0xFFC88913),
                label: jewelleryPersonUpload
                    ? 'Upload Again'
                    : 'Upload Another',
                subtitle: 'Use phone',
                minHeight: 76,
              ),
            if (purpose == PhotoAcquisitionPurpose.garment ||
                jewelleryPersonUpload ||
                selectedCatalogGarmentPersonUpload) ...[
              const SizedBox(height: 16),
              SelfxKioskButton(
                key: const Key('use-mobile-photo'),
                onPressed: busy || controller.isBusy
                    ? null
                    : () => unawaited(onUseReadyUpload()),
                icon: Icons.check_circle_outline,
                label: 'Continue',
                variant: SelfxKioskButtonVariant.primary,
                textAlign: TextAlign.center,
                mainAxisAlignment: MainAxisAlignment.center,
              ),
            ],
          ],
        );

        if (compact) {
          return SingleChildScrollView(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                SizedBox(
                  height: (constraints.maxHeight * 0.4).clamp(160.0, 420.0),
                  child: preview,
                ),
                const SizedBox(height: 12),
                actions,
              ],
            ),
          );
        }
        return Row(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Expanded(child: preview),
            const SizedBox(width: 24),
            SizedBox(width: 420, child: SingleChildScrollView(child: actions)),
          ],
        );
      },
    );
  }
}

String _mmss(Duration duration) {
  final seconds = duration.inSeconds.clamp(0, 5 * 60);
  final minutes = (seconds ~/ 60).toString().padLeft(2, '0');
  final rest = (seconds % 60).toString().padLeft(2, '0');
  return '$minutes:$rest';
}

double _qrDimensionFor(BoxConstraints constraints, bool hasValidSession) {
  final maxWidth = constraints.maxWidth.isFinite ? constraints.maxWidth : 820.0;
  final maxHeight = constraints.maxHeight.isFinite
      ? constraints.maxHeight
      : 760.0;
  final reservedHeight = hasValidSession ? 310.0 : 220.0;
  final widthBound = maxWidth - 96.0;
  final heightBound = maxHeight - reservedHeight;
  final maxQr = hasValidSession ? 360.0 : 300.0;
  final candidate = widthBound < heightBound ? widthBound : heightBound;
  return candidate.clamp(176.0, maxQr).toDouble();
}
