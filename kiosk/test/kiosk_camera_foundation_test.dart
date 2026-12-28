import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:selfx_kiosk/src/acquisition/photo_acquisition.dart';
import 'package:selfx_kiosk/src/camera/camera_models.dart';
import 'package:selfx_kiosk/src/camera/camera_orientation.dart';
import 'package:selfx_kiosk/src/camera/camera_preview_viewport.dart';
import 'package:selfx_kiosk/src/camera/camera_service.dart';
import 'package:selfx_kiosk/src/catalog/kiosk_catalog_gateway.dart';
import 'package:selfx_kiosk/src/catalog/kiosk_catalog_models.dart';
import 'package:selfx_kiosk/src/config/kiosk_runtime_configuration.dart';
import 'package:selfx_kiosk/src/config/kiosk_runtime_configuration_controller.dart';
import 'package:selfx_kiosk/src/device/kiosk_device_gateway.dart';
import 'package:selfx_kiosk/src/device/kiosk_device_models.dart';
import 'package:selfx_kiosk/src/device/kiosk_device_session_controller.dart';
import 'package:selfx_kiosk/src/device/kiosk_device_storage.dart';
import 'package:selfx_kiosk/src/idle/kiosk_idle_presentation.dart';
import 'package:selfx_kiosk/src/live/live_frame.dart';
import 'package:selfx_kiosk/src/live/person_analysis.dart';
import 'package:selfx_kiosk/src/operator/operator_access.dart';
import 'package:selfx_kiosk/src/quality/image_quality.dart';
import 'package:selfx_kiosk/src/app/selfx_kiosk_app.dart';
import 'package:selfx_kiosk/src/session/capture_audio_service.dart';
import 'package:selfx_kiosk/src/session/capture_flow.dart';
import 'package:selfx_kiosk/src/session/capture_session_controller.dart';
import 'package:selfx_kiosk/src/session/capture_scope.dart';
import 'package:selfx_kiosk/src/session/temporary_capture_store.dart';
import 'package:selfx_kiosk/src/settings/camera_settings_store.dart';
import 'package:selfx_kiosk/src/theme/selfx_kiosk_theme.dart';
import 'package:selfx_kiosk/src/tryon/kiosk_garment_input.dart';
import 'package:selfx_kiosk/src/tryon/kiosk_jewellery_capture_requirements.dart';
import 'package:selfx_kiosk/src/tryon/kiosk_try_on_gateway.dart';
import 'package:selfx_kiosk/src/tryon/kiosk_try_on_models.dart';
import 'package:selfx_kiosk/src/tryon/kiosk_try_on_session_controller.dart';
import 'package:selfx_kiosk/src/tryon/model_coverage_analyzer.dart';
import 'package:selfx_kiosk/src/tryon/model_garment_compatibility.dart';
import 'package:selfx_kiosk/src/ui/browse_products_screen.dart';
import 'package:selfx_kiosk/src/ui/camera_capture_screen.dart';
import 'package:selfx_kiosk/src/ui/camera_settings_screen.dart';
import 'package:selfx_kiosk/src/ui/capture_review_screen.dart';
import 'package:selfx_kiosk/src/ui/garment_selection_screen.dart';
import 'package:selfx_kiosk/src/ui/kiosk_home_screen.dart';
import 'package:selfx_kiosk/src/ui/selfx_kiosk_action_card.dart';
import 'package:selfx_kiosk/src/ui/selfx_kiosk_button.dart';
import 'package:selfx_kiosk/src/ui/try_on_generation_screen.dart';
import 'package:selfx_kiosk/src/upload/kiosk_customer_upload_controller.dart';
import 'package:selfx_kiosk/src/upload/kiosk_customer_upload_gateway.dart';
import 'package:selfx_kiosk/src/upload/kiosk_customer_upload_models.dart';

void main() {
  group('CameraService foundation behavior', () {
    test('no cameras detected', () async {
      final camera = FakeCameraService(devices: []);
      final devices = await camera.rediscoverDevices();

      expect(devices, isEmpty);
      expect(camera.state.value.status, CameraStatus.noDevices);
      expect(camera.state.value.failure?.code, CameraFailureCode.noCameras);
    });

    test('one camera detected and initialization succeeds', () async {
      final device = testCamera('camera-a');
      final camera = FakeCameraService(devices: [device]);

      await camera.initialize();

      expect(camera.state.value.devices, [device]);
      expect(camera.state.value.selectedDevice, device);
      expect(camera.state.value.status, CameraStatus.ready);
    });

    test(
      'multiple cameras detected and selected preferred camera is persisted',
      () async {
        final first = testCamera('integrated');
        final second = testCamera('usb');
        final camera = FakeCameraService(devices: [first, second]);
        final settings = InMemoryCameraSettingsStore();
        final controller = testController(camera: camera, settings: settings);

        await controller.startCamera();
        await controller.selectCamera(second);

        expect(camera.state.value.devices, [first, second]);
        expect(camera.state.value.selectedDevice, second);
        expect(await settings.readPreferredCameraId(), second.id);
      },
    );

    test('preferred camera is restored', () async {
      final preferred = testCamera('usb');
      final camera = FakeCameraService(
        devices: [testCamera('integrated'), preferred],
      );
      final settings = InMemoryCameraSettingsStore()
        ..preferredCameraId = preferred.id;
      final controller = testController(camera: camera, settings: settings);

      await controller.startCamera();

      expect(camera.state.value.selectedDevice, preferred);
    });

    test(
      'Live Try-On releases the camera and uses the saved preference',
      () async {
        final camera = FakeCameraService(devices: [testCamera('usb')]);
        final settings = InMemoryCameraSettingsStore()
          ..preferredCameraId = 'usb';
        final controller = testController(camera: camera, settings: settings);

        await controller.startCamera();
        final cameraId = await controller.releaseCameraForLiveTryOn();

        expect(cameraId, 'usb');
        expect(camera.releaseCount, 1);
        expect(camera.state.value.status, CameraStatus.idle);
        await controller.startCamera();
        expect(camera.state.value.status, CameraStatus.ready);
      },
    );

    test('Live Try-On needs no saved camera when none was chosen', () async {
      final camera = FakeCameraService(devices: [testCamera('camera-a')]);
      final controller = testController(camera: camera);

      final cameraId = await controller.releaseCameraForLiveTryOn();

      expect(cameraId, isNull);
      expect(camera.releaseCount, 1);
    });

    test(
      'missing preferred camera falls back to first available camera',
      () async {
        final fallback = testCamera('integrated');
        final camera = FakeCameraService(devices: [fallback]);
        final settings = InMemoryCameraSettingsStore()
          ..preferredCameraId = 'missing';
        final controller = testController(camera: camera, settings: settings);

        await controller.startCamera();

        expect(camera.state.value.selectedDevice, fallback);
        expect(camera.state.value.status, CameraStatus.ready);
      },
    );

    test('initialization failure is exposed as a camera failure', () async {
      final camera = FakeCameraService(
        devices: [testCamera('camera-a')],
        failInitialize: true,
      );
      final controller = testController(camera: camera);

      await expectLater(controller.startCamera(), throwsA(isA<Exception>()));
      expect(camera.state.value.status, CameraStatus.failed);
      expect(
        camera.state.value.failure?.code,
        CameraFailureCode.initializationFailed,
      );
    });

    test('capture success records a local capture', () async {
      final camera = readyCamera();
      final controller = testController(camera: camera);

      await controller.capturePhoto();

      expect(controller.capture?.originalPath, 'capture-1.jpg');
      expect(controller.qualityResult?.status, ImageQualityStatus.pass);
      expect(controller.flowState.stage, CaptureFlowStage.review);
    });

    test('capture failure leaves recoverable camera state', () async {
      final camera = readyCamera(failCapture: true);
      final controller = testController(camera: camera);

      await expectLater(controller.capturePhoto(), throwsA(isA<Exception>()));
      expect(camera.state.value.status, CameraStatus.failed);
      expect(camera.state.value.failure?.code, CameraFailureCode.captureFailed);
    });

    test('camera disconnect is represented without crashing', () async {
      final camera = readyCamera();

      camera.disconnect();

      expect(camera.state.value.status, CameraStatus.disconnected);
      expect(camera.state.value.failure?.code, CameraFailureCode.disconnected);
    });

    test('camera rediscovery can reconnect a preferred camera', () async {
      final preferred = testCamera('usb');
      final camera = FakeCameraService(devices: [preferred]);
      final settings = InMemoryCameraSettingsStore()
        ..preferredCameraId = preferred.id;
      final controller = testController(camera: camera, settings: settings);

      camera.disconnect();
      await controller.refreshCameras();

      expect(camera.state.value.selectedDevice, preferred);
      expect(camera.state.value.status, CameraStatus.ready);
    });
  });

  group('Capture session lifecycle', () {
    test('Retake clears old capture', () async {
      final store = InMemoryTemporaryCaptureStore();
      final controller = testController(captureStore: store);
      await controller.capturePhoto();

      await controller.retake();

      expect(controller.capture, isNull);
      expect(controller.qualityResult, isNull);
      expect(store.deletedPaths, contains('capture-1.jpg'));
    });

    test('Use Photo accepts only local non-blocked capture', () async {
      final controller = testController();
      await controller.capturePhoto();

      final accepted = await controller.usePhoto();

      expect(accepted.accepted, isTrue);
      expect(controller.acceptedCapture?.originalPath, 'capture-1.jpg');
      expect(controller.flowState.stage, CaptureFlowStage.photoReady);
    });

    test('Use Photo does not accept invalid blocked capture', () async {
      final controller = testController(
        analyzer: FakeQualityAnalyzer(
          result: createInvalidImageQualityResult(
            ImageQualityIssueCode.imageInvalid,
            'Invalid image.',
          ),
        ),
      );
      await controller.capturePhoto();

      final accepted = await controller.usePhoto();

      expect(accepted.accepted, isFalse);
      expect(controller.acceptedCapture, isNull);
      expect(controller.imageUsabilityResult?.isUsable, isFalse);
    });

    test('jewellery preflight rejects blurry person capture', () async {
      final controller = testController(
        analyzer: FakeQualityAnalyzer(result: blurryPersonQuality()),
      )..configureJewelleryCaptureRequirements(testNecklaceRequirements());

      await controller.capturePhoto();

      expect(controller.imageUsabilityResult?.isUsable, isFalse);
      expect(
        controller.imageUsabilityResult?.message,
        'Photo is too blurry. Please retake.',
      );

      final accepted = await controller.usePhoto();

      expect(accepted.accepted, isFalse);
      expect(controller.acceptedCapture, isNull);
    });

    test('non-jewellery capture keeps quality warnings advisory', () async {
      final controller = testController(
        analyzer: FakeQualityAnalyzer(result: blurryPersonQuality()),
      );

      await controller.capturePhoto();

      expect(controller.imageUsabilityResult?.isUsable, isTrue);

      final accepted = await controller.usePhoto();

      expect(accepted.accepted, isTrue);
      expect(controller.acceptedCapture?.originalPath, 'capture-1.jpg');
    });

    test('necklace preflight rejects lower-body-only capture', () async {
      final controller = testController(
        modelCoverageAnalyzer: const FakeModelCoverageAnalyzer(
          ModelCoverageAnalysis.resolved(
            coverage: ModelCoverage.lowerBody,
            confidence: 0.9,
            reasonCode: 'TEST_LOWER_BODY',
          ),
        ),
      )..configureJewelleryCaptureRequirements(testNecklaceRequirements());

      await controller.capturePhoto();

      expect(controller.imageUsabilityResult?.isUsable, isFalse);
      expect(
        controller.imageUsabilityResult?.message,
        testNecklaceRequirements().instruction,
      );
    });

    test('Use Photo rejects capture when no model is detected', () async {
      final controller = testController(
        modelCoverageAnalyzer: const FakeModelCoverageAnalyzer(
          ModelCoverageAnalysis.unknown(
            reasonCode: 'MODEL_PERSON_NOT_DETECTED',
          ),
        ),
      );
      await controller.capturePhoto();

      expect(controller.imageUsabilityResult?.isUsable, isFalse);
      expect(
        controller.imageUsabilityResult?.message,
        "Failed to detect a person. Please retake your photo.",
      );

      final accepted = await controller.usePhoto();

      expect(accepted.accepted, isFalse);
      expect(
        accepted.message,
        "Failed to detect a person. Please retake your photo.",
      );
      expect(controller.acceptedCapture, isNull);
      expect(
        controller.pendingModelCoverageAnalysis?.reasonCode,
        'MODEL_PERSON_NOT_DETECTED',
      );
    });

    test(
      'selecting garment capture after accepted model photo starts from preview',
      () async {
        final camera = readyCamera();
        final settings = InMemoryCameraSettingsStore()
          ..captureCountdownSeconds = 5;
        final controller = testController(
          camera: camera,
          settings: settings,
          countdownTickDuration: const Duration(milliseconds: 1),
        );
        await controller.capturePhoto();
        final accepted = await controller.usePhoto();

        controller.selectCapturePurpose(PhotoAcquisitionPurpose.garment);
        await controller.beginAssistedCapture();
        await Future<void>.delayed(const Duration(milliseconds: 40));

        expect(accepted.accepted, isTrue);
        expect(controller.acceptedCapture?.originalPath, 'capture-1.jpg');
        expect(camera.captureCount, 2);
        expect(controller.capture?.originalPath, 'capture-2.jpg');
        expect(controller.flowState.stage, CaptureFlowStage.review);
      },
    );

    test(
      'preserving captured garment input keeps the accepted person photo',
      () async {
        final camera = readyCamera();
        final controller = testController(camera: camera);

        await controller.capturePhoto();
        final accepted = await controller.usePhoto();

        expect(accepted.accepted, isTrue);
        expect(
          controller.activeAcceptedPersonPhoto?.capture.originalPath,
          'capture-1.jpg',
        );

        controller.selectCapturePurpose(PhotoAcquisitionPurpose.garment);
        await controller.capturePhoto();
        expect(controller.capture?.originalPath, 'capture-2.jpg');

        controller.preservePendingCaptureAsExternalInput();

        expect(controller.capture, isNull);
        expect(
          controller.activeAcceptedPersonPhoto?.capture.originalPath,
          'capture-1.jpg',
        );
        expect(controller.activeAcceptedPersonPhoto?.coverage, isNotNull);
      },
    );

    test('capture replacement cleans the old temporary capture', () async {
      final store = InMemoryTemporaryCaptureStore();
      final controller = testController(captureStore: store);

      await controller.capturePhoto();
      await controller.capturePhoto();

      expect(controller.capture?.originalPath, 'capture-2.jpg');
      expect(store.deletedPaths, contains('capture-1.jpg'));
    });
  });

  group('Assisted capture countdown', () {
    test(
      'countdown preference defaults and clamps to the manual range',
      () async {
        final settings = InMemoryCameraSettingsStore();

        expect(
          await settings.readCaptureCountdownSeconds(),
          defaultCaptureCountdownSeconds,
        );

        await settings.saveCaptureCountdownSeconds(15);
        expect(await settings.readCaptureCountdownSeconds(), 15);

        await settings.saveCaptureCountdownSeconds(7);
        expect(await settings.readCaptureCountdownSeconds(), 7);

        await settings.saveCaptureCountdownSeconds(0);
        expect(
          await settings.readCaptureCountdownSeconds(),
          minCaptureCountdownSeconds,
        );

        await settings.saveCaptureCountdownSeconds(99);
        expect(
          await settings.readCaptureCountdownSeconds(),
          maxCaptureCountdownSeconds,
        );
        expect(await settings.readCaptureSoundsEnabled(), isTrue);
      },
    );

    test('local try-on controls default and persist', () async {
      final settings = InMemoryCameraSettingsStore();

      expect(await settings.readMultiGarmentSelectionEnabled(), isTrue);
      expect(await settings.readMaxTryOnPicks(), 5);
      expect(await settings.readShowMyPicksCounter(), isTrue);
      expect(await settings.readSaveMyLooksQrEnabled(), isTrue);

      await settings.saveMultiGarmentSelectionEnabled(false);
      await settings.saveMaxTryOnPicks(8);
      await settings.saveShowMyPicksCounter(false);
      await settings.saveSaveMyLooksQrEnabled(false);

      expect(await settings.readMultiGarmentSelectionEnabled(), isFalse);
      expect(await settings.readMaxTryOnPicks(), 8);
      expect(await settings.readShowMyPicksCounter(), isFalse);
      expect(await settings.readSaveMyLooksQrEnabled(), isFalse);

      await settings.saveMaxTryOnPicks(0);
      expect(await settings.readMaxTryOnPicks(), 1);

      await settings.saveMaxTryOnPicks(99);
      expect(await settings.readMaxTryOnPicks(), 20);
    });

    test('countdown cancellation prevents delayed capture', () async {
      final camera = readyCamera();
      final settings = InMemoryCameraSettingsStore()
        ..captureCountdownSeconds = 5;
      final controller = testController(
        camera: camera,
        settings: settings,
        countdownTickDuration: const Duration(milliseconds: 3),
      );

      await controller.beginAssistedCapture();
      await controller.cancelCountdown();
      await Future<void>.delayed(const Duration(milliseconds: 30));

      expect(camera.captureCount, 0);
      expect(controller.capture, isNull);
      expect(controller.flowState.stage, CaptureFlowStage.preview);
    });

    test('countdown completion captures exactly one still image', () async {
      final camera = readyCamera();
      final settings = InMemoryCameraSettingsStore()
        ..captureCountdownSeconds = 5;
      final controller = testController(
        camera: camera,
        settings: settings,
        countdownTickDuration: const Duration(milliseconds: 1),
      );

      await controller.beginAssistedCapture();
      await Future<void>.delayed(const Duration(milliseconds: 40));

      expect(camera.captureCount, 1);
      expect(controller.capture?.originalPath, 'capture-1.jpg');
      expect(controller.flowState.stage, CaptureFlowStage.review);
    });

    test(
      'repeated Take Photo presses do not start parallel captures',
      () async {
        final camera = readyCamera();
        final settings = InMemoryCameraSettingsStore()
          ..captureCountdownSeconds = 5;
        final controller = testController(
          camera: camera,
          settings: settings,
          countdownTickDuration: const Duration(milliseconds: 1),
        );

        await controller.beginAssistedCapture();
        await controller.beginAssistedCapture();
        await Future<void>.delayed(const Duration(milliseconds: 40));

        expect(camera.captureCount, 1);
        expect(controller.flowState.stage, CaptureFlowStage.review);
      },
    );

    test('disabled capture sounds remain silent', () async {
      final camera = readyCamera();
      final settings = InMemoryCameraSettingsStore()
        ..captureCountdownSeconds = 5
        ..captureSoundsEnabled = false;
      final audioService = FakeCaptureAudioService();
      final controller = testController(
        camera: camera,
        settings: settings,
        audioService: audioService,
        countdownTickDuration: const Duration(milliseconds: 1),
      );

      await controller.beginAssistedCapture();
      await Future<void>.delayed(const Duration(milliseconds: 40));

      expect(camera.captureCount, 1);
      expect(audioService.events, isEmpty);
    });

    testWidgets('countdown controls defer the number to the preview overlay', (
      tester,
    ) async {
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: CaptureGuidancePanel(
              state: const CameraState(status: CameraStatus.ready),
              flowState: const CaptureFlowState(
                stage: CaptureFlowStage.countdown,
                countdownSeconds: 7,
                secondsRemaining: 4,
              ),
              readinessResult: null,
              onBack: () {},
              onCapture: () {},
              onCancelCountdown: () {},
              onCaptureAnyway: () {},
            ),
          ),
        ),
      );

      expect(find.text('Hold Still'), findsOneWidget);
      expect(find.text('4'), findsNothing);
      expect(find.byIcon(Icons.timer_outlined), findsOneWidget);
    });

    testWidgets('camera controls use the pill button shape', (tester) async {
      await tester.pumpWidget(
        MaterialApp(
          theme: buildSelfxKioskTheme(),
          home: Scaffold(
            body: CaptureGuidancePanel(
              state: const CameraState(status: CameraStatus.ready),
              flowState: const CaptureFlowState(
                stage: CaptureFlowStage.preview,
              ),
              readinessResult: null,
              onBack: () {},
              onCapture: () {},
              onCancelCountdown: () {},
              onCaptureAnyway: () {},
            ),
          ),
        ),
      );

      final captureButton = tester.widget<SelfxKioskButton>(
        find.byKey(const Key('capture-photo')),
      );

      expect(find.byKey(const Key('camera-back')), findsNothing);
      expect(captureButton.borderRadius, 999);
      expect(captureButton.backgroundColor, SelfxKioskTokens.primary);
    });

    testWidgets(
      'garment capture uses orange and transparent outlined buttons',
      (tester) async {
        final captureController = testController();
        final tryOnController = KioskTryOnSessionController(
          gateway: FakeKioskTryOnGateway(),
        );
        final uploadController = testUploadController(
          captureController.captureStore,
        );
        addTearDown(() {
          uploadController.dispose();
          tryOnController.dispose();
          captureController.dispose();
        });

        await tester.pumpWidget(
          MaterialApp(
            theme: buildSelfxKioskTheme(),
            home: CameraCaptureScreen(
              controller: captureController,
              tryOnController: tryOnController,
              uploadController: uploadController,
              purpose: PhotoAcquisitionPurpose.garment,
            ),
          ),
        );
        await tester.pump();
        await tester.pump(const Duration(milliseconds: 20));

        final expectedRadius = BorderRadius.circular(26);
        final captureButton = tester.widget<SelfxKioskButton>(
          find.byKey(const Key('capture-photo')),
        );
        expect(captureButton.borderRadius, 999);
        expect(captureButton.backgroundColor, SelfxKioskTokens.primary);
        expect(captureButton.foregroundColor, Colors.white);
        for (final key in ['camera-back']) {
          final button = tester.widget<OutlinedButton>(
            find.descendant(
              of: find.byKey(Key(key)),
              matching: find.byType(OutlinedButton),
            ),
          );
          expect(
            button.style!.backgroundColor!.resolve({}),
            Colors.black.withValues(alpha: 0.35),
          );
          expect(button.style!.foregroundColor!.resolve({}), Colors.white);
          expect(
            (button.style!.shape!.resolve({})! as RoundedRectangleBorder)
                .borderRadius,
            expectedRadius,
          );
        }

        expect(find.byKey(const Key('flip-person-camera')), findsNothing);
        final backRect = tester.getRect(find.byKey(const Key('camera-back')));
        final headerRect = tester.getRect(
          find.byKey(const Key('camera-framing-guidance-panel')),
        );
        final captureRect = tester.getRect(
          find.byKey(const Key('capture-photo')),
        );
        expect(backRect.right, lessThan(headerRect.left));
        expect(backRect.top, closeTo(headerRect.top, 1));
        expect(backRect.bottom, lessThan(captureRect.top));
        expect(find.text('Garment guide'), findsOneWidget);
        expect(tester.takeException(), isNull);
        await tester.pumpWidget(const SizedBox.shrink());
      },
    );

    testWidgets('countdown overlay shows a large remaining number', (
      tester,
    ) async {
      await tester.pumpWidget(
        const MaterialApp(
          home: Scaffold(
            body: CaptureCountdownOverlay(
              secondsRemaining: 4,
              guidance: 'Hold still',
              progress: 0.42,
            ),
          ),
        ),
      );
      expect(find.byKey(const Key('camera-countdown-overlay')), findsOneWidget);
      expect(find.byKey(const Key('camera-countdown-number')), findsOneWidget);
      expect(find.text('Hold still'), findsOneWidget);

      final number = tester.widget<Text>(
        find.byKey(const Key('camera-countdown-number')),
      );
      expect(number.style?.fontSize, greaterThanOrEqualTo(70));
    });

    testWidgets('model capture shows scope-aware framing guidance', (
      tester,
    ) async {
      await tester.pumpWidget(
        const MaterialApp(
          home: Scaffold(
            body: SizedBox(
              width: 720,
              height: 1280,
              child: CaptureFramingGuideOverlay(
                purpose: PhotoAcquisitionPurpose.model,
                captureScope: CaptureScope.fullBody,
              ),
            ),
          ),
        ),
      );

      expect(find.byKey(const Key('camera-framing-guide')), findsOneWidget);
      expect(find.text('Stand in Position'), findsOneWidget);
      expect(find.text('Face the camera and stand straight.'), findsOneWidget);
    });

    testWidgets('garment capture shows garment framing guidance', (
      tester,
    ) async {
      await tester.pumpWidget(
        const MaterialApp(
          home: Scaffold(
            body: SizedBox(
              width: 720,
              height: 1280,
              child: CaptureFramingGuideOverlay(
                purpose: PhotoAcquisitionPurpose.garment,
                captureScope: CaptureScope.fullBody,
              ),
            ),
          ),
        ),
      );

      expect(find.byKey(const Key('camera-framing-guide')), findsOneWidget);
      expect(find.text('Garment guide'), findsOneWidget);
      expect(find.text('Keep the garment inside the frame'), findsOneWidget);
    });

    test('capture framing guides cover a wider preview area', () {
      const previewSize = Size(720, 1100);

      final fullBodyGuide = captureFramingGuideRectForTesting(
        previewSize,
        purpose: PhotoAcquisitionPurpose.model,
        captureScope: CaptureScope.fullBody,
      );
      final garmentGuide = captureFramingGuideRectForTesting(
        previewSize,
        purpose: PhotoAcquisitionPurpose.garment,
        captureScope: CaptureScope.fullBody,
      );

      expect(fullBodyGuide.width / previewSize.width, greaterThan(0.8));
      expect(fullBodyGuide.height / previewSize.height, greaterThan(0.9));
      expect(garmentGuide.width / previewSize.width, greaterThan(0.85));
      expect(garmentGuide.height / previewSize.height, greaterThan(0.6));
    });

    test('shutter audio is not played when still capture fails', () async {
      final camera = readyCamera(failCapture: true);
      final audioService = FakeCaptureAudioService();
      final controller = testController(
        camera: camera,
        audioService: audioService,
      );

      await expectLater(controller.capturePhoto(), throwsA(isA<Exception>()));

      expect(audioService.events, isNot(contains('shutter')));
    });
  });

  group('Camera orientation calibration', () {
    test('display dimensions determine capture orientation', () {
      expect(
        displayCaptureOrientationForSize(
          const Size(1080, 1920),
          DeviceOrientation.landscapeRight,
        ),
        DeviceOrientation.portraitUp,
      );
      expect(
        displayCaptureOrientationForSize(
          const Size(1920, 1080),
          DeviceOrientation.portraitUp,
        ),
        DeviceOrientation.landscapeRight,
      );
      expect(
        displayCaptureOrientationForSize(
          const Size(1920, 1080),
          DeviceOrientation.landscapeLeft,
        ),
        DeviceOrientation.landscapeLeft,
      );
    });

    test('Auto corrects only captured photos that disagree with display', () {
      expect(
        captureRotationDegreesForDisplay(
          mode: CameraOrientationMode.auto,
          displayOrientation: DeviceOrientation.portraitUp,
          width: 1920,
          height: 1080,
        ),
        270,
      );
      expect(
        captureRotationDegreesForDisplay(
          mode: CameraOrientationMode.auto,
          displayOrientation: DeviceOrientation.portraitUp,
          width: 1080,
          height: 1920,
        ),
        0,
      );
      expect(
        captureRotationDegreesForDisplay(
          mode: CameraOrientationMode.auto,
          displayOrientation: DeviceOrientation.landscapeRight,
          width: 1080,
          height: 1920,
        ),
        90,
      );
      expect(
        captureRotationDegreesForDisplay(
          mode: CameraOrientationMode.deg0,
          displayOrientation: DeviceOrientation.portraitUp,
          width: 1920,
          height: 1080,
        ),
        0,
      );
    });

    test('AUTO is the default local camera orientation mode', () async {
      final settings = InMemoryCameraSettingsStore();

      expect(
        await settings.readCameraOrientationMode(),
        CameraOrientationMode.auto,
      );
    });

    testWidgets('orientation selector is available for normal camera', (
      tester,
    ) async {
      final controller = testController(
        camera: FakeCameraService(
          devices: [
            testCamera(
              'android-integrated',
              facing: CameraFacing.back,
              sensorOrientation: 90,
            ),
          ],
        ),
      );

      await tester.pumpCameraSettings(controller);

      expect(find.byKey(const Key('camera-orientation-mode')), findsOneWidget);
      expect(find.text('Camera Orientation'), findsOneWidget);

      controller.dispose();
    });

    testWidgets('orientation selector is available for external camera', (
      tester,
    ) async {
      final controller = testController(
        camera: FakeCameraService(
          devices: [
            testCamera(
              'android-usb',
              facing: CameraFacing.external,
              sensorOrientation: 270,
            ),
          ],
        ),
      );

      await tester.pumpCameraSettings(controller);

      expect(find.byKey(const Key('camera-orientation-mode')), findsOneWidget);
      expect(find.text('Camera Orientation'), findsOneWidget);

      controller.dispose();
    });

    testWidgets('missing sensor orientation does not hide calibration', (
      tester,
    ) async {
      final controller = testController(
        camera: FakeCameraService(
          devices: [
            testCamera(
              'android-usb',
              facing: CameraFacing.external,
              sensorOrientation: null,
            ),
          ],
        ),
      );

      await tester.pumpCameraSettings(controller);

      expect(find.byKey(const Key('camera-orientation-mode')), findsOneWidget);
      expect(find.text('Sensor orientation'), findsWidgets);
      expect(find.text('Unknown'), findsWidgets);

      controller.dispose();
    });

    test('manual orientation modes resolve to expected rotations', () {
      const resolver = CameraOrientationResolver();

      expect(
        resolver
            .resolve(
              mode: CameraOrientationMode.deg0,
              displayOrientation: DeviceOrientation.portraitUp,
              lensFacingLabel: 'external',
              sensorOrientationDegrees: 90,
            )
            .effectiveRotationDegrees,
        0,
      );
      expect(
        resolver
            .resolve(
              mode: CameraOrientationMode.deg90,
              displayOrientation: DeviceOrientation.portraitUp,
              lensFacingLabel: 'external',
              sensorOrientationDegrees: 90,
            )
            .effectiveRotationDegrees,
        90,
      );
      expect(
        resolver
            .resolve(
              mode: CameraOrientationMode.deg180,
              displayOrientation: DeviceOrientation.portraitUp,
              lensFacingLabel: 'external',
              sensorOrientationDegrees: 90,
            )
            .effectiveRotationDegrees,
        180,
      );
      expect(
        resolver
            .resolve(
              mode: CameraOrientationMode.deg270,
              displayOrientation: DeviceOrientation.portraitUp,
              lensFacingLabel: 'external',
              sensorOrientationDegrees: 90,
            )
            .effectiveRotationDegrees,
        270,
      );
    });

    test(
      'external camera manual 90 resolves without sensor orientation metadata',
      () {
        const resolver = CameraOrientationResolver();

        final resolution = resolver.resolve(
          mode: CameraOrientationMode.deg90,
          displayOrientation: DeviceOrientation.portraitUp,
          lensFacingLabel: CameraFacing.external.name,
          sensorOrientationDegrees: null,
        );

        expect(resolution.sensorOrientationDegrees, isNull);
        expect(resolution.effectiveRotationDegrees, 90);
        expect(
          resolver.resolveLiveFrameRotationDegrees(
            mode: CameraOrientationMode.deg90,
            sensorOrientationDegrees: null,
          ),
          90,
        );
      },
    );

    test(
      'external camera manual 270 resolves without sensor orientation metadata',
      () {
        const resolver = CameraOrientationResolver();

        final resolution = resolver.resolve(
          mode: CameraOrientationMode.deg270,
          displayOrientation: DeviceOrientation.portraitUp,
          lensFacingLabel: CameraFacing.external.name,
          sensorOrientationDegrees: null,
        );

        expect(resolution.sensorOrientationDegrees, isNull);
        expect(resolution.effectiveRotationDegrees, 270);
        expect(
          resolver.resolveLiveFrameRotationDegrees(
            mode: CameraOrientationMode.deg270,
            sensorOrientationDegrees: null,
          ),
          270,
        );
      },
    );

    test('manual calibration does not depend on AUTO metadata', () {
      const resolver = CameraOrientationResolver();

      expect(
        resolver
            .resolve(
              mode: CameraOrientationMode.auto,
              displayOrientation: DeviceOrientation.portraitUp,
              lensFacingLabel: CameraFacing.external.name,
              sensorOrientationDegrees: null,
            )
            .effectiveRotationDegrees,
        0,
      );
      expect(
        resolver
            .resolve(
              mode: CameraOrientationMode.deg90,
              displayOrientation: DeviceOrientation.portraitUp,
              lensFacingLabel: CameraFacing.external.name,
              sensorOrientationDegrees: null,
            )
            .effectiveRotationDegrees,
        90,
      );
    });

    test('90 and 270 degree rotation swap preview dimensions', () {
      const source = FrameDimensions(width: 1920, height: 1080);

      expect(rotatedFrameDimensions(source, 90).width, 1080);
      expect(rotatedFrameDimensions(source, 90).height, 1920);
      expect(rotatedFrameDimensions(source, 270).width, 1080);
      expect(rotatedFrameDimensions(source, 270).height, 1920);
      expect(rotatedFrameDimensions(source, 180).width, 1920);
      expect(rotatedFrameDimensions(source, 180).height, 1080);
    });

    test('normalized target subject regions rotate consistently', () {
      const region = TargetSubjectRegion(
        x: 0.1,
        y: 0.2,
        width: 0.3,
        height: 0.4,
      );

      final clockwise = region.rotated(90);
      expect(clockwise.x, closeTo(0.4, 0.0001));
      expect(clockwise.y, closeTo(0.1, 0.0001));
      expect(clockwise.width, closeTo(0.4, 0.0001));
      expect(clockwise.height, closeTo(0.3, 0.0001));

      final halfTurn = region.rotated(180);
      expect(halfTurn.x, closeTo(0.6, 0.0001));
      expect(halfTurn.y, closeTo(0.4, 0.0001));
      expect(halfTurn.width, closeTo(0.3, 0.0001));
      expect(halfTurn.height, closeTo(0.4, 0.0001));

      final counterClockwise = region.rotated(270);
      expect(counterClockwise.x, closeTo(0.2, 0.0001));
      expect(counterClockwise.y, closeTo(0.6, 0.0001));
      expect(counterClockwise.width, closeTo(0.4, 0.0001));
      expect(counterClockwise.height, closeTo(0.3, 0.0001));
    });

    test(
      'manual setting persists, restores, and updates camera service',
      () async {
        final camera = readyCamera();
        final settings = InMemoryCameraSettingsStore();
        final controller = testController(camera: camera, settings: settings);

        await controller.updateCameraOrientationMode(
          CameraOrientationMode.deg90,
        );

        expect(
          await settings.readCameraOrientationMode(),
          CameraOrientationMode.deg90,
        );
        expect(camera.orientationMode, CameraOrientationMode.deg90);
        expect(camera.state.value.capabilities.effectivePreviewWidth, 1080);
        expect(camera.state.value.capabilities.effectivePreviewHeight, 1920);

        final restored = testController(camera: camera, settings: settings);
        await restored.loadOperatorSettings();

        expect(restored.cameraOrientationMode, CameraOrientationMode.deg90);
        expect(camera.orientationMode, CameraOrientationMode.deg90);
      },
    );

    testWidgets('orientation selector remains available after restore', (
      tester,
    ) async {
      final settings = InMemoryCameraSettingsStore()
        ..cameraOrientationMode = CameraOrientationMode.deg270;
      final controller = testController(
        settings: settings,
        camera: FakeCameraService(
          devices: [
            testCamera(
              'windows-usb',
              facing: CameraFacing.external,
              sensorOrientation: null,
            ),
          ],
        ),
      );

      await tester.pumpCameraSettings(controller);

      expect(find.byKey(const Key('camera-orientation-mode')), findsOneWidget);
      expect(controller.cameraOrientationMode, CameraOrientationMode.deg270);
      expect(
        await settings.readCameraOrientationMode(),
        CameraOrientationMode.deg270,
      );

      controller.dispose();
    });

    test(
      'garment and model capture use the same orientation resolver',
      () async {
        final camera = readyCamera();
        final settings = InMemoryCameraSettingsStore()
          ..cameraOrientationMode = CameraOrientationMode.deg270;
        final controller = testController(camera: camera, settings: settings);

        await controller.loadOperatorSettings();
        controller.selectCapturePurpose(PhotoAcquisitionPurpose.model);
        await controller.capturePhoto();
        final modelCapture = controller.capture;

        await controller.discardPendingCapture();
        controller.selectCapturePurpose(PhotoAcquisitionPurpose.garment);
        await controller.capturePhoto();
        final garmentCapture = controller.capture;

        expect(modelCapture?.orientationMode, CameraOrientationMode.deg270);
        expect(garmentCapture?.orientationMode, CameraOrientationMode.deg270);
        expect(camera.orientationMode, CameraOrientationMode.deg270);
      },
    );

    test('manual capture normalization is reported once', () async {
      final result = CameraCaptureResult(
        originalPath: 'capture-normalized.jpg',
        createdAt: DateTime(2026, 8, 17),
        deviceId: 'usb',
        isTemporary: true,
        orientationMode: CameraOrientationMode.deg90,
        normalizationDegrees: 90,
        orientationNormalized: true,
      );

      expect(result.orientationNormalized, isTrue);
      expect(result.normalizationDegrees, 90);
    });

    testWidgets('camera preview viewport contains effective aspect ratio', (
      tester,
    ) async {
      final state = const CameraState(
        status: CameraStatus.ready,
        capabilities: CameraCapabilities(
          previewWidth: 1920,
          previewHeight: 1080,
          effectivePreviewWidth: 1080,
          effectivePreviewHeight: 1920,
          orientationMode: CameraOrientationMode.deg90,
          effectiveRotationDegrees: 90,
        ),
      );

      await tester.pumpWidget(
        MaterialApp(
          home: Center(
            child: SizedBox(
              width: 400,
              height: 600,
              child: CameraPreviewViewport(
                state: state,
                preview: const ColoredBox(
                  key: Key('camera-preview-content'),
                  color: Colors.black,
                ),
              ),
            ),
          ),
        ),
      );

      final previewSize = tester.getSize(
        find.byKey(const Key('camera-preview-content')),
      );

      expect(previewSize.width, moreOrLessEquals(337.5));
      expect(previewSize.height, 600);
    });

    testWidgets(
      'camera preview viewport cover crops rotated preview without stretching',
      (tester) async {
        final state = const CameraState(
          status: CameraStatus.ready,
          capabilities: CameraCapabilities(
            previewWidth: 1920,
            previewHeight: 1080,
            effectivePreviewWidth: 1080,
            effectivePreviewHeight: 1920,
            orientationMode: CameraOrientationMode.deg90,
            effectiveRotationDegrees: 90,
          ),
        );

        await tester.pumpWidget(
          MaterialApp(
            home: Center(
              child: SizedBox(
                width: 400,
                height: 600,
                child: CameraPreviewViewport(
                  state: state,
                  fit: BoxFit.cover,
                  preview: const ColoredBox(
                    key: Key('camera-preview-content'),
                    color: Colors.black,
                  ),
                ),
              ),
            ),
          ),
        );

        final previewSize = tester.getSize(
          find.byKey(const Key('camera-preview-content')),
        );

        expect(previewSize.width, 400);
        expect(previewSize.height, moreOrLessEquals(711.11, epsilon: 0.01));
        expect(
          previewSize.width / previewSize.height,
          moreOrLessEquals(1080 / 1920, epsilon: 0.001),
        );
      },
    );
  });

  group('Image quality semantics', () {
    test('image quality PASS', () {
      final result = normalizeImageQualityResult(
        const CompleteImageQualityMetrics(
          width: 1200,
          height: 1600,
          sharpness: 80,
          brightness: 120,
          contrast: 42,
        ),
        ImageQualityTarget.person,
      );

      expect(result.status, ImageQualityStatus.pass);
      expect(result.passed, isTrue);
    });

    test('quality WARNING remains usable', () {
      final result = normalizeImageQualityResult(
        const CompleteImageQualityMetrics(
          width: 1200,
          height: 1600,
          sharpness: 10,
          brightness: 120,
          contrast: 42,
        ),
        ImageQualityTarget.person,
      );

      expect(result.status, ImageQualityStatus.warning);
      expect(result.passed, isTrue);
      expect(result.issues.single.code, ImageQualityIssueCode.imageTooBlurry);
    });

    test('invalid capture is BLOCKED', () {
      final result = createInvalidImageQualityResult(
        ImageQualityIssueCode.imageDecodeFailed,
        'Could not decode.',
      );

      expect(result.status, ImageQualityStatus.blocked);
      expect(result.passed, isFalse);
    });

    test('quality analysis unavailable does not invalidate image', () {
      final result = createUnavailableImageQualityResult(
        width: 1024,
        height: 768,
      );

      expect(result.status, ImageQualityStatus.warning);
      expect(result.passed, isTrue);
      expect(
        result.issues.single.code,
        ImageQualityIssueCode.imageQualityAnalysisUnavailable,
      );
      expect(result.metrics.sharpness, isNull);
    });

    test('analyzer resources are disposed appropriately', () {
      final analyzer = FakeQualityAnalyzer.pass();

      analyzer.dispose();

      expect(analyzer.disposed, isTrue);
    });
  });

  group('KIOSK-2C customer home and operator access', () {
    testWidgets(
      'home categories transition to the correct menus and Back restores them',
      (tester) async {
        final gateway = FakeKioskDeviceGateway();
        final deviceController = KioskDeviceSessionController(
          gateway: gateway,
          store: InMemoryKioskDeviceCredentialStore(),
          platform: 'android',
        );
        final configurationController = KioskRuntimeConfigurationController(
          gateway: gateway,
          deviceController: deviceController,
          cache: InMemoryKioskRuntimeConfigurationCache(),
        );
        addTearDown(() {
          configurationController.dispose();
          deviceController.dispose();
        });
        await tester.pumpHome(
          controller: testController(),
          configurationController: configurationController,
        );
        expect(find.byKey(const Key('home-garments-category')), findsOneWidget);
        expect(
          find.byKey(const Key('home-jewellery-category')),
          findsOneWidget,
        );
        expect(find.byKey(const Key('upload-from-mobile-start')), findsNothing);
        expect(find.byKey(const Key('start-try-on')), findsNothing);
        final garmentRect = tester.getRect(
          find.byKey(const Key('home-garments-category')),
        );
        final jewelleryRect = tester.getRect(
          find.byKey(const Key('home-jewellery-category')),
        );
        expect(garmentRect.width, closeTo(jewelleryRect.width, 0.01));
        expect(garmentRect.height, closeTo(jewelleryRect.height, 0.01));
        expect(garmentRect.left, closeTo(jewelleryRect.left, 0.01));
        expect(jewelleryRect.top - garmentRect.bottom, closeTo(16, 1));

        await tester.tap(find.byKey(const Key('home-garments-category')));
        await pumpKioskUi(tester);
        expect(find.text('Ready to try on?'), findsNothing);
        expect(find.text('Browse Garments'), findsOneWidget);
        expect(find.text('Virtual Try-On'), findsOneWidget);
        expect(find.text('Upload From Mobile'), findsOneWidget);
        expect(find.byKey(const Key('home-jewellery-category')), findsNothing);
        expect(
          tester.getTopLeft(find.byKey(const Key('garment-catalog-start'))).dy,
          lessThan(tester.getTopLeft(find.byKey(const Key('start-try-on'))).dy),
        );
        expect(
          tester.getTopLeft(find.byKey(const Key('start-try-on'))).dy,
          lessThan(
            tester
                .getTopLeft(find.byKey(const Key('upload-from-mobile-start')))
                .dy,
          ),
        );

        await tester.tap(find.byKey(const Key('home-menu-back')));
        await pumpKioskUi(tester);
        await tester.tap(find.byKey(const Key('home-jewellery-category')));
        await pumpKioskUi(tester);
        expect(find.text('Browse Jewellery'), findsOneWidget);
        expect(find.text('Upload From Mobile'), findsOneWidget);
        expect(find.text('Virtual Try-On'), findsNothing);
        expect(find.byKey(const Key('start-try-on')), findsNothing);
        await tester.binding.handlePopRoute();
        await pumpKioskUi(tester);
        expect(find.byKey(const Key('home-garments-category')), findsOneWidget);
        expect(
          find.byKey(const Key('home-jewellery-category')),
          findsOneWidget,
        );
      },
    );
    testWidgets('home starts customer flow without visible settings controls', (
      tester,
    ) async {
      await tester.pumpHome(controller: testController());

      expect(find.byKey(const Key('home-garments-category')), findsOneWidget);
      expect(find.text('Try On Garments'), findsOneWidget);
      expect(find.byKey(const Key('operator-menu-button')), findsNothing);
      expect(find.byKey(const Key('camera-settings')), findsNothing);

      await tester.tap(find.byKey(const Key('home-garments-category')));
      await pumpKioskUi(tester);
      await tester.tap(find.byKey(const Key('start-try-on')));
      await pumpKioskUi(tester);

      expect(find.text('Ready to try on?'), findsOneWidget);
      expect(find.byKey(const Key('capture-photo')), findsNothing);

      await tester.tap(find.byKey(const Key('customer-consent-ok')));
      await pumpKioskUi(tester);

      expect(find.byKey(const Key('capture-photo')), findsOneWidget);
      expect(
        find.byKey(const Key('upload-jewellery-person-photo')),
        findsNothing,
      );
      expect(find.byKey(const Key('flip-person-camera')), findsNothing);
      expect(find.text('How would you like to add your photo?'), findsNothing);
      expect(find.text('What are you trying on?'), findsNothing);
      expect(find.byKey(const Key('garment-image-path')), findsNothing);
    });

    testWidgets('customer consent cancel blocks start screen navigation', (
      tester,
    ) async {
      await tester.pumpHome(controller: testController());

      await tester.tap(find.byKey(const Key('home-garments-category')));
      await pumpKioskUi(tester);
      await tester.tap(find.byKey(const Key('start-try-on')));
      await pumpKioskUi(tester);

      expect(find.text('Ready to try on?'), findsOneWidget);

      await tester.tap(find.byKey(const Key('customer-consent-cancel')));
      await pumpKioskUi(tester);

      expect(find.byKey(const Key('start-try-on')), findsOneWidget);
      expect(find.byKey(const Key('capture-photo')), findsNothing);
    });

    testWidgets('mobile upload from home requires customer consent', (
      tester,
    ) async {
      await tester.pumpHome(controller: testController());

      await tester.tap(find.byKey(const Key('home-garments-category')));
      await pumpKioskUi(tester);
      await tester.tap(find.byKey(const Key('upload-from-mobile-start')));
      await pumpKioskUi(tester);

      expect(find.text('Ready to try on?'), findsOneWidget);
      expect(find.text('Scan to add your photo'), findsNothing);

      await tester.tap(find.byKey(const Key('customer-consent-ok')));
      await pumpKioskUi(tester);

      expect(find.text('Scan to add your photo'), findsOneWidget);
      await tester.ensureVisible(find.byKey(const Key('cancel-mobile-upload')));
      await tester.tap(find.byKey(const Key('cancel-mobile-upload')));
      await pumpKioskUi(tester);
    });

    testWidgets('hidden top-left double tap reveals operator access briefly', (
      tester,
    ) async {
      await tester.pumpHome(
        controller: testController(),
        operatorAccessController: testOperatorAccessController(
          config: const OperatorAccessConfig(
            revealDuration: Duration(milliseconds: 120),
          ),
        ),
      );

      await tester.revealOperatorAccess();

      expect(find.byKey(const Key('operator-menu-button')), findsOneWidget);

      await tester.pump(const Duration(milliseconds: 140));

      expect(find.byKey(const Key('operator-menu-button')), findsNothing);
    });

    testWidgets('operator PIN unlocks settings and leaving settings re-locks', (
      tester,
    ) async {
      final access = testOperatorAccessController();
      await tester.pumpHome(
        controller: testController(),
        operatorAccessController: access,
      );

      await tester.revealOperatorAccess();
      await tester.tap(find.byKey(const Key('operator-menu-button')));
      await pumpKioskUi(tester);

      await tester.enterText(
        find.byKey(const Key('operator-pin-field')),
        '123456',
      );
      await tester.tap(find.byKey(const Key('operator-pin-submit')));
      await pumpKioskUi(tester);

      expect(find.text('Try-On Settings'), findsAtLeastNWidgets(1));
      expect(find.text('KIOSK CONTROL CENTRE'), findsOneWidget);
      expect(access.state.unlocked, isTrue);

      await tester.tap(find.byIcon(Icons.arrow_back));
      await pumpKioskUi(tester);

      expect(access.state.unlocked, isFalse);

      await tester.revealOperatorAccess();
      await tester.tap(find.byKey(const Key('operator-menu-button')));
      await pumpKioskUi(tester);

      expect(find.text('Enter operator PIN'), findsOneWidget);
    });

    testWidgets('operator lockout does not block customer Try-On', (
      tester,
    ) async {
      await tester.pumpHome(
        controller: testController(),
        operatorAccessController: testOperatorAccessController(
          config: const OperatorAccessConfig(
            maxFailedAttempts: 2,
            lockoutDuration: Duration(seconds: 60),
          ),
        ),
      );

      await tester.revealOperatorAccess();
      await tester.tap(find.byKey(const Key('operator-menu-button')));
      await pumpKioskUi(tester);

      for (var attempt = 0; attempt < 2; attempt++) {
        await tester.enterText(
          find.byKey(const Key('operator-pin-field')),
          '000000',
        );
        await tester.tap(find.byKey(const Key('operator-pin-submit')));
        await pumpKioskUi(tester);
      }

      expect(
        find.textContaining('Operator access is temporarily locked'),
        findsOneWidget,
      );

      await tester.tap(find.text('Cancel'));
      await pumpKioskUi(tester);
      await tester.tap(find.byKey(const Key('home-garments-category')));
      await pumpKioskUi(tester);
      await tester.tap(find.byKey(const Key('start-try-on')));
      await pumpKioskUi(tester);
      await tester.tap(find.byKey(const Key('customer-consent-ok')));
      await pumpKioskUi(tester);

      expect(find.byKey(const Key('capture-photo')), findsOneWidget);
      expect(
        find.byKey(const Key('upload-jewellery-person-photo')),
        findsNothing,
      );
    });

    testWidgets('customer inactivity ends session and returns home', (
      tester,
    ) async {
      final captureController = testController();
      final tryOnGateway = FakeKioskTryOnGateway();
      final tryOnController = KioskTryOnSessionController(
        gateway: tryOnGateway,
      );
      final deviceGateway = FakeKioskDeviceGateway();
      final deviceController = KioskDeviceSessionController(
        gateway: deviceGateway,
        store: InMemoryKioskDeviceCredentialStore(),
        platform: 'android',
      );
      final configurationController = KioskRuntimeConfigurationController(
        gateway: deviceGateway,
        deviceController: deviceController,
        cache: InMemoryKioskRuntimeConfigurationCache(),
      );
      final uploadController = testUploadController(
        captureController.captureStore,
      );
      addTearDown(() {
        uploadController.dispose();
        configurationController.dispose();
        deviceController.dispose();
        tryOnController.dispose();
        captureController.dispose();
      });
      final navigatorKey = GlobalKey<NavigatorState>();

      await tester.pumpWidget(
        MaterialApp(
          navigatorKey: navigatorKey,
          builder: (context, child) => KioskCustomerSessionIdleGuard(
            navigatorKey: navigatorKey,
            captureController: captureController,
            tryOnController: tryOnController,
            uploadController: uploadController,
            configurationController: configurationController,
            timeoutOverride: const Duration(seconds: 5),
            child: child ?? const SizedBox.shrink(),
          ),
          home: KioskHomeScreen(
            controller: captureController,
            tryOnController: tryOnController,
            uploadController: uploadController,
            catalogGateway: const FakeKioskCatalogGateway(products: []),
            configurationController: configurationController,
            operatorAccessController: testOperatorAccessController(),
            presentation: testIdlePresentation,
          ),
        ),
      );
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 20));

      await tester.tap(find.byKey(const Key('home-garments-category')));
      await pumpKioskUi(tester);
      await tester.tap(find.byKey(const Key('start-try-on')));
      await pumpKioskUi(tester);
      await tester.tap(find.byKey(const Key('customer-consent-ok')));
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 200));

      expect(find.byKey(const Key('capture-photo')), findsOneWidget);
      expect(tryOnController.customerSessionActive, isTrue);
      tryOnController.toggleGarmentPick(
        KioskTryOnPick(
          id: 'product-1',
          displayName: 'Test shirt',
          garmentInput: KioskGarmentInput.catalogProduct(
            productId: 'product-1',
            name: 'Test shirt',
            imageUrl: 'https://example.test/product-1.jpg',
            intent: KioskGarmentIntent.top,
            photoType: KioskGarmentPhotoType.flatLay,
          ),
        ),
      );
      expect(tryOnController.garmentPicks, isNotEmpty);

      await tester.pump(const Duration(seconds: 5, milliseconds: 100));
      await tester.pump(const Duration(milliseconds: 300));

      expect(find.byKey(const Key('home-garments-category')), findsOneWidget);
      expect(find.byKey(const Key('capture-photo')), findsNothing);
      expect(tryOnController.customerSessionActive, isFalse);
      expect(tryOnController.garmentPicks, isEmpty);
      expect(tryOnGateway.completedSessionIds, ['session-1']);
      expect(tryOnGateway.completionReasons, [
        KioskTryOnSessionCompletionReason.idleTimeout,
      ]);
    });
  });

  group('Model capture review actions', () {
    testWidgets('usable model photo offers garment capture and catalog', (
      tester,
    ) async {
      final captureController = testController();
      final tryOnController = KioskTryOnSessionController(
        gateway: FakeKioskTryOnGateway(),
      );
      await captureController.capturePhoto();

      await tester.pumpWidget(
        MaterialApp(
          home: CaptureReviewScreen(
            controller: captureController,
            tryOnController: tryOnController,
            uploadController: testUploadController(
              captureController.captureStore,
            ),
          ),
        ),
      );

      expect(find.byKey(const Key('take-garment-photo')), findsOneWidget);
      expect(find.byKey(const Key('browse-catalog')), findsOneWidget);
      expect(find.byKey(const Key('upload-model-photo')), findsNothing);
      expect(find.byKey(const Key('use-photo')), findsNothing);

      captureController.dispose();
      tryOnController.dispose();
    });

    testWidgets('back from garment capture returns to accepted model review', (
      tester,
    ) async {
      final captureController = testController();
      final tryOnController = KioskTryOnSessionController(
        gateway: FakeKioskTryOnGateway(),
      );
      final uploadController = testUploadController(
        captureController.captureStore,
      );
      addTearDown(() {
        uploadController.dispose();
        tryOnController.dispose();
        captureController.dispose();
      });
      await captureController.capturePhoto();
      final accepted = await captureController.usePhoto();
      expect(accepted.accepted, isTrue);
      await tester.pumpWidget(
        MaterialApp(
          home: CameraCaptureScreen(
            controller: captureController,
            tryOnController: tryOnController,
            uploadController: uploadController,
            purpose: PhotoAcquisitionPurpose.garment,
          ),
        ),
      );
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 500));

      expect(captureController.capturePurpose, PhotoAcquisitionPurpose.garment);
      expect(find.byKey(const Key('camera-back')), findsOneWidget);

      await tester.tap(find.byKey(const Key('camera-back')));
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 500));

      expect(captureController.capturePurpose, PhotoAcquisitionPurpose.model);
      expect(captureController.flowState.stage, CaptureFlowStage.preview);
      expect(captureController.activeAcceptedPersonPhoto, isNotNull);
      expect(find.byKey(const Key('take-garment-photo')), findsOneWidget);
      expect(find.byKey(const Key('retake-photo')), findsOneWidget);
      expect(find.byKey(const Key('capture-photo')), findsNothing);
    });

    testWidgets('failed model detection offers retake and upload replacement', (
      tester,
    ) async {
      final captureController = testController(
        modelCoverageAnalyzer: const FakeModelCoverageAnalyzer(
          ModelCoverageAnalysis.unknown(
            reasonCode: 'MODEL_PERSON_NOT_DETECTED',
          ),
        ),
      );
      final tryOnController = KioskTryOnSessionController(
        gateway: FakeKioskTryOnGateway(),
      );
      await captureController.capturePhoto();

      await tester.pumpWidget(
        MaterialApp(
          home: CaptureReviewScreen(
            controller: captureController,
            tryOnController: tryOnController,
            uploadController: testUploadController(
              captureController.captureStore,
            ),
          ),
        ),
      );

      expect(find.byKey(const Key('retake-photo')), findsOneWidget);
      expect(find.byKey(const Key('upload-model-photo')), findsOneWidget);
      expect(find.byKey(const Key('take-garment-photo')), findsNothing);
      expect(find.byKey(const Key('browse-catalog')), findsNothing);
      final retakeAction = tester.widget<SelfxKioskActionCard>(
        find.byKey(const Key('retake-photo')),
      );
      expect(retakeAction.minHeight, 64);
      expect(retakeAction.textAlign, TextAlign.center);
      expect(retakeAction.crossAxisAlignment, CrossAxisAlignment.center);
      expect(
        tester
            .widget<SelfxKioskButton>(
              find.byKey(const Key('upload-model-photo')),
            )
            .borderRadius,
        26,
      );

      captureController.dispose();
      tryOnController.dispose();
    });
  });

  group('KIOSK-4C.1 garment selection', () {
    test(
      'generation previews fill the image area with proportional cropping',
      () {
        expect(generationInputPreviewImageFitForTesting, BoxFit.cover);
      },
    );

    testWidgets('captured auto garment skips preview when disabled', (
      tester,
    ) async {
      final captureController = testController();
      final tryOnController = KioskTryOnSessionController(
        gateway: FakeKioskTryOnGateway(),
      )..applyGarmentPreviewEnabled(false);

      await tester.pumpWidget(
        MaterialApp(
          home: CameraCaptureScreen(
            controller: captureController,
            tryOnController: tryOnController,
            uploadController: testUploadController(
              captureController.captureStore,
            ),
            purpose: PhotoAcquisitionPurpose.garment,
          ),
        ),
      );
      await pumpKioskUi(tester);

      await captureController.capturePhoto();
      await pumpKioskUi(tester);

      expect(tryOnController.garmentInput?.localPath, 'capture-1.jpg');
      expect(tryOnController.garmentInput?.intent, KioskGarmentIntent.auto);
      expect(tryOnController.garmentInput?.extractedPreviewPath, isNull);
      expect(find.text('Creating Try-On'), findsOneWidget);
      expect(find.text('Preparing garment preview'), findsNothing);

      captureController.dispose();
      tryOnController.dispose();
    });

    testWidgets(
      'customer garment screen uses picker preview and camera capture only',
      (tester) async {
        final captureController = testController();
        final tryOnController = KioskTryOnSessionController(
          gateway: FakeKioskTryOnGateway(),
        );

        await tester.pumpWidget(
          MaterialApp(
            home: GarmentSelectionScreen(
              captureController: captureController,
              tryOnController: tryOnController,
              uploadController: testUploadController(
                captureController.captureStore,
              ),
            ),
          ),
        );

        expect(find.byKey(const Key('garment-image-path')), findsNothing);
        expect(find.textContaining('KIOSK-3A'), findsNothing);
        expect(find.text('Choose Your Look'), findsOneWidget);
        expect(find.byKey(const Key('browse-products-source')), findsOneWidget);
        expect(find.byKey(const Key('capture-garment-source')), findsOneWidget);
        expect(find.byKey(const Key('garment-intent-TOP')), findsNothing);
        expect(
          find.text('SelfX identifies the garment automatically'),
          findsOneWidget,
        );
        expect(find.text('Auto photo'), findsNothing);
        expect(find.text('Flat lay'), findsNothing);
        expect(find.text('On model'), findsNothing);

        await tester.tap(find.byKey(const Key('capture-garment-source')));
        await tester.pump();
        await tester.pump(const Duration(milliseconds: 300));

        expect(find.byKey(const Key('capture-photo')), findsOneWidget);
        expect(tryOnController.pendingGarmentIntent, KioskGarmentIntent.auto);
        expect(find.byKey(const Key('use-phone-garment-source')), findsNothing);

        captureController.dispose();
      },
    );

    testWidgets('catalog product tap selects one garment before continuing', (
      tester,
    ) async {
      tester.view.devicePixelRatio = 1;
      tester.view.physicalSize = const Size(630, 1365);
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);

      final captureController = testController();
      final tryOnController = KioskTryOnSessionController(
        gateway: FakeKioskTryOnGateway(),
      );

      await tester.pumpWidget(
        MaterialApp(
          home: BrowseProductsScreen(
            captureController: captureController,
            tryOnController: tryOnController,
            uploadController: testUploadController(
              captureController.captureStore,
            ),
            catalogGateway: FakeKioskCatalogGateway(
              products: [
                testCatalogProduct(
                  id: 'product-1',
                  name: 'Formal trouser',
                  priceAmountCents: 149900,
                  priceCurrency: 'INR',
                ),
                testCatalogProduct(
                  id: 'product-2',
                  name: 'Grey trouser',
                  priceAmountCents: 89900,
                  priceCurrency: 'INR',
                ),
              ],
            ),
          ),
        ),
      );
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 1));

      expect(find.text('Formal trouser'), findsOneWidget);
      expect(find.text('Grey trouser'), findsOneWidget);
      expect(find.text('₹1,499'), findsOneWidget);
      expect(find.text('₹899'), findsOneWidget);
      expect(find.text('All'), findsOneWidget);
      expect(find.text('Men'), findsOneWidget);
      expect(find.text('Women'), findsOneWidget);
      expect(find.text('All categories'), findsOneWidget);
      expect(find.text('Try'), findsNothing);
      expect(tryOnController.garmentInput, isNull);
      expect(
        tester
            .widget<SelfxKioskButton>(
              find.byKey(const Key('continue-selected-product')),
            )
            .onPressed,
        isNull,
      );

      await tester.tap(find.text('Formal trouser'));
      await tester.pump();

      expect(tryOnController.garmentInput, isNull);
      expect(find.text('Creating Try-On'), findsNothing);
      expect(
        tester
            .widget<SelfxKioskButton>(
              find.byKey(const Key('continue-selected-product')),
            )
            .onPressed,
        isNotNull,
      );

      await tester.tap(find.text('Grey trouser'));
      await tester.pump();

      expect(tryOnController.garmentInput, isNull);
      expect(find.text('Grey trouser'), findsWidgets);

      captureController.dispose();
    });

    testWidgets(
      'catalog continue without a person photo opens capture with mobile upload',
      (tester) async {
        tester.view.devicePixelRatio = 1;
        tester.view.physicalSize = const Size(630, 1365);
        addTearDown(tester.view.resetPhysicalSize);
        addTearDown(tester.view.resetDevicePixelRatio);

        final captureController = testController();
        final tryOnController = KioskTryOnSessionController(
          gateway: FakeKioskTryOnGateway(),
        )..applyMultiGarmentSelectionEnabled(false);

        await tester.pumpWidget(
          MaterialApp(
            home: BrowseProductsScreen(
              captureController: captureController,
              tryOnController: tryOnController,
              uploadController: testUploadController(
                captureController.captureStore,
              ),
              catalogGateway: FakeKioskCatalogGateway(
                products: [
                  testCatalogProduct(
                    id: 'product-1',
                    name: 'Formal trouser',
                    priceAmountCents: 149900,
                    priceCurrency: 'INR',
                  ),
                ],
              ),
            ),
          ),
        );
        await tester.pump();
        await tester.pump(const Duration(milliseconds: 1));

        await tester.tap(find.text('Formal trouser'));
        await tester.pump();
        await tester.tap(find.byKey(const Key('continue-selected-product')));
        await tester.pump();
        await tester.pump(const Duration(milliseconds: 300));

        expect(tryOnController.garmentInput?.productId, 'product-1');
        expect(find.byKey(const Key('capture-photo')), findsOneWidget);
        expect(
          find.byKey(const Key('upload-jewellery-person-photo')),
          findsOneWidget,
        );
        expect(find.text('Creating Try-On'), findsNothing);

        captureController.dispose();
      },
    );

    testWidgets('my picks sheet separates close and clear all actions', (
      tester,
    ) async {
      tester.view.devicePixelRatio = 1;
      tester.view.physicalSize = const Size(630, 1365);
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);

      final captureController = testController();
      final tryOnController = KioskTryOnSessionController(
        gateway: FakeKioskTryOnGateway(),
      );

      await tester.pumpWidget(
        MaterialApp(
          home: BrowseProductsScreen(
            captureController: captureController,
            tryOnController: tryOnController,
            uploadController: testUploadController(
              captureController.captureStore,
            ),
            catalogGateway: FakeKioskCatalogGateway(
              products: [
                testCatalogProduct(
                  id: 'product-1',
                  name: 'Formal trouser',
                  priceAmountCents: 149900,
                  priceCurrency: 'INR',
                ),
                testCatalogProduct(
                  id: 'product-2',
                  name: 'Grey trouser',
                  priceAmountCents: 89900,
                  priceCurrency: 'INR',
                ),
              ],
            ),
          ),
        ),
      );
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 1));

      await tester.tap(find.text('Formal trouser'));
      await tester.pump();
      await tester.tap(find.text('Grey trouser'));
      await tester.pump();

      expect(tryOnController.garmentPicks.length, 2);
      final myPicksMaterial = tester.widget<Material>(
        find.descendant(
          of: find.byKey(const Key('open-my-picks')),
          matching: find.byType(Material),
        ),
      );
      expect(myPicksMaterial.color, SelfxKioskTokens.surface);
      expect(
        (myPicksMaterial.shape! as RoundedRectangleBorder).side.color,
        SelfxKioskTokens.primary,
      );
      expect(
        (myPicksMaterial.shape! as RoundedRectangleBorder).borderRadius,
        BorderRadius.circular(10),
      );

      await tester.tap(find.byKey(const Key('open-my-picks')));
      await pumpKioskUi(tester);

      expect(find.byKey(const Key('close-my-picks')), findsOneWidget);
      expect(find.byKey(const Key('clear-my-picks')), findsOneWidget);
      expect(
        tester.getTopLeft(find.byKey(const Key('clear-my-picks'))).dy,
        greaterThan(
          tester.getTopLeft(find.byKey(const Key('close-my-picks'))).dy,
        ),
      );

      await tester.tap(find.byKey(const Key('close-my-picks')));
      await pumpKioskUi(tester);
      expect(tryOnController.garmentPicks.length, 2);

      await tester.tap(find.byKey(const Key('open-my-picks')));
      await pumpKioskUi(tester);
      await tester.tap(find.byKey(const Key('clear-my-picks')));
      await pumpKioskUi(tester);

      expect(tryOnController.garmentPicks, isEmpty);
      expect(find.text('No garments added to My Picks yet.'), findsOneWidget);

      captureController.dispose();
    });
  });
}

const testIdlePresentation = KioskIdlePresentation(
  mode: KioskIdlePresentationMode.static,
  slideDuration: Duration(seconds: 30),
  assets: [fallbackIdleAsset],
);

final tinyPng = base64Decode(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
);

OperatorAccessController testOperatorAccessController({
  OperatorAccessConfig config = const OperatorAccessConfig(),
}) {
  return OperatorAccessController(
    verifier: const Sha256OperatorAccessVerifier(
      expectedDigest: demoOperatorPinSha256Digest,
    ),
    config: config,
  );
}

extension _KioskHomeTester on WidgetTester {
  Future<void> pumpHome({
    required CaptureSessionController controller,
    OperatorAccessController? operatorAccessController,
    KioskRuntimeConfigurationController? configurationController,
  }) async {
    final tryOnController = KioskTryOnSessionController(
      gateway: FakeKioskTryOnGateway(),
    );
    final uploadController = testUploadController(controller.captureStore);
    addTearDown(() {
      tryOnController.dispose();
      uploadController.dispose();
    });
    await pumpWidget(
      MaterialApp(
        home: KioskHomeScreen(
          controller: controller,
          tryOnController: tryOnController,
          uploadController: uploadController,
          operatorAccessController:
              operatorAccessController ?? testOperatorAccessController(),
          configurationController: configurationController,
          presentation: testIdlePresentation,
        ),
      ),
    );
  }

  Future<void> revealOperatorAccess() async {
    final hotspot = find.byKey(const Key('operator-hotspot'));
    await tap(hotspot);
    await pump(const Duration(milliseconds: 50));
    await tap(hotspot);
    await pump();
  }

  Future<void> pumpCameraSettings(CaptureSessionController controller) async {
    await pumpWidget(
      MaterialApp(home: CameraSettingsScreen(controller: controller)),
    );
    await pumpAndSettle();
  }
}

KioskCustomerUploadController testUploadController(
  TemporaryCaptureStore captureStore,
) {
  final deviceController = KioskDeviceSessionController(
    gateway: FakeKioskDeviceGateway(),
    store: InMemoryKioskDeviceCredentialStore(),
  )..accessToken = 'test-device-access-token';
  return KioskCustomerUploadController(
    deviceController: deviceController,
    gateway: FakeKioskCustomerUploadGateway(),
    captureStore: captureStore,
  );
}

KioskCatalogProduct testCatalogProduct({
  required String id,
  required String name,
  KioskProductVertical productVertical = KioskProductVertical.garment,
  KioskJewelleryType? jewelleryType,
  int? priceAmountCents,
  String? priceCurrency,
}) {
  return KioskCatalogProduct(
    id: id,
    name: name,
    productVertical: productVertical,
    jewelleryType: jewelleryType,
    audience: KioskCatalogAudience.men.apiValue,
    category: const KioskCatalogProductCategory(
      id: 'category-bottoms',
      name: 'Bottoms',
      slug: 'bottoms',
      audience: 'MEN',
    ),
    garmentIntent: KioskGarmentIntent.bottom,
    garmentCategory: 'BOTTOMS',
    garmentPhotoType: KioskGarmentPhotoType.auto,
    priceAmountCents: priceAmountCents,
    priceCurrency: priceCurrency,
    image: KioskCatalogProductImage(
      url: 'https://example.test/$id.png',
      cacheKey: '$id-cache',
      contentType: 'image/png',
      width: 800,
      height: 1200,
    ),
    updatedAt: '2026-08-25T00:00:00.000Z',
  );
}

class FakeKioskCatalogGateway implements KioskCatalogGateway {
  const FakeKioskCatalogGateway({required this.products});

  final List<KioskCatalogProduct> products;

  @override
  Future<KioskJewelleryCaptureRequirements> getJewelleryCaptureRequirements(
    String productId,
  ) async {
    final product = products.firstWhere((item) => item.id == productId);
    final jewelleryType = product.jewelleryType;
    if (jewelleryType == null) {
      throw const KioskCatalogException(
        'PRODUCT_NOT_JEWELLERY',
        'The selected product is not jewellery.',
      );
    }
    final (targetRegion, guide, title, instruction) = switch (jewelleryType) {
      KioskJewelleryType.ring => (
        KioskJewelleryCaptureTargetRegion.hand,
        KioskJewelleryCaptureGuide.handCloseUp,
        'Hand guide',
        'Keep your hand open and visible inside the guide.',
      ),
      KioskJewelleryType.bracelet => (
        KioskJewelleryCaptureTargetRegion.wristAndLowerForearm,
        KioskJewelleryCaptureGuide.wristCloseUp,
        'Wrist guide',
        'Keep your wrist and lower forearm visible inside the guide.',
      ),
      KioskJewelleryType.necklace => (
        KioskJewelleryCaptureTargetRegion.neckShouldersAndUpperChest,
        KioskJewelleryCaptureGuide.neckAndUpperChest,
        'Neckline guide',
        'Keep your neck, shoulders and upper chest visible inside the guide.',
      ),
      KioskJewelleryType.earring => (
        KioskJewelleryCaptureTargetRegion.faceAndEars,
        KioskJewelleryCaptureGuide.faceAndEars,
        'Face and ears guide',
        'Keep your face and one ear visible inside the guide.',
      ),
    };
    return KioskJewelleryCaptureRequirements(
      schemaVersion: 1,
      jewelleryType: jewelleryType,
      productId: productId,
      targetRegion: targetRegion,
      guide: guide,
      title: title,
      instruction: instruction,
      checklist: const [],
      requiredChecks: const [],
    );
  }

  @override
  Future<KioskCatalogRevision> getCatalogRevision({
    KioskProductVertical productVertical = KioskProductVertical.garment,
  }) async {
    return KioskCatalogRevision(
      revision: 'test-revision-${products.length}',
      scope: 'STORE',
      productCount: products.length,
      categoryCount: 1,
      updatedAt: '2026-08-25T00:00:00.000Z',
    );
  }

  @override
  Future<KioskCatalogSnapshot> getCatalogSnapshot({
    KioskProductVertical productVertical = KioskProductVertical.garment,
  }) async {
    return KioskCatalogSnapshot(
      revision: 'test-revision-${products.length}',
      scope: 'STORE',
      productCount: products.length,
      categoryCount: 1,
      updatedAt: '2026-08-25T00:00:00.000Z',
      categories: await getCatalogCategories(
        audience: KioskCatalogAudience.men,
        productVertical: productVertical,
      ),
      products: products
          .where((product) => product.productVertical == productVertical)
          .toList(growable: false),
    );
  }

  @override
  Future<List<KioskCatalogCategory>> getCatalogCategories({
    required KioskCatalogAudience audience,
    KioskProductVertical productVertical = KioskProductVertical.garment,
  }) async {
    return const [
      KioskCatalogCategory(
        id: 'category-bottoms',
        name: 'Bottoms',
        slug: 'bottoms',
        productCount: 2,
        audience: 'MEN',
      ),
    ];
  }

  @override
  Future<KioskCatalogPage> getCatalogProducts({
    required KioskCatalogAudience audience,
    KioskProductVertical productVertical = KioskProductVertical.garment,
    String? categorySlug,
    required int page,
    required int pageSize,
  }) async {
    final filteredProducts = products
        .where((product) => product.productVertical == productVertical)
        .toList(growable: false);
    return KioskCatalogPage(
      products: filteredProducts,
      pagination: KioskCatalogPagination(
        page: 1,
        pageSize: 12,
        total: filteredProducts.length,
        totalPages: 1,
        hasMore: false,
      ),
    );
  }
}

class FakeKioskTryOnGateway
    implements KioskTryOnGateway, KioskTryOnSessionGateway {
  final List<String> completedSessionIds = [];
  final List<KioskTryOnSessionCompletionReason> completionReasons = [];

  @override
  Future<KioskTryOnRun> createRun(KioskTryOnRequest request) async {
    return const KioskTryOnRun(id: 'run-test', status: KioskTryOnStatus.queued);
  }

  @override
  Future<KioskTryOnRun> getRun(String runId) async {
    return KioskTryOnRun(id: runId, status: KioskTryOnStatus.processing);
  }

  @override
  Future<KioskTryOnSession> createTryOnSession() async {
    return KioskTryOnSession(
      sessionId: 'session-1',
      status: KioskTryOnSessionStatus.active,
      createdAt: DateTime.now(),
      updatedAt: DateTime.now(),
      expiresAt: DateTime.now().add(const Duration(days: 7)),
    );
  }

  @override
  Future<KioskTryOnAsset> setSessionPerson({
    required String sessionId,
    required File personImage,
  }) async {
    return KioskTryOnAsset(
      assetId: 'person-asset',
      purpose: KioskTryOnAssetPurpose.person,
      contentType: 'image/jpeg',
      sizeBytes: 1000,
      width: 800,
      height: 1200,
      expiresAt: DateTime.now().add(const Duration(days: 7)),
    );
  }

  @override
  Future<List<KioskTryOnLook>> getSessionLooks(String sessionId) async {
    return const [];
  }

  @override
  Future<KioskTryOnShare> createSessionShare(String sessionId) async {
    return KioskTryOnShare(
      shareUrl: 'https://try.selfx.test/looks/capability',
      expiresAt: DateTime.now().add(const Duration(minutes: 5)),
    );
  }

  @override
  Future<KioskTryOnSession> completeTryOnSession(
    String sessionId, {
    KioskTryOnSessionCompletionReason reason =
        KioskTryOnSessionCompletionReason.finished,
  }) async {
    completedSessionIds.add(sessionId);
    completionReasons.add(reason);
    return KioskTryOnSession(
      sessionId: sessionId,
      status: KioskTryOnSessionStatus.completed,
      createdAt: DateTime.now().subtract(const Duration(minutes: 1)),
      updatedAt: DateTime.now(),
      expiresAt: DateTime.now().add(const Duration(days: 7)),
    );
  }
}

class FakeKioskCustomerUploadGateway implements KioskCustomerUploadGateway {
  @override
  Future<KioskCustomerUploadSession> createSession(
    String accessToken, {
    required PhotoAcquisitionPurpose purpose,
  }) async {
    return KioskCustomerUploadSession(
      sessionId: 'upload-session',
      status: KioskCustomerUploadStatus.waiting,
      purpose: purpose,
      expiresAt: DateTime.now().add(const Duration(minutes: 5)),
      serverTime: DateTime.now(),
      pollIntervalSeconds: 3,
      publicUploadUrl: 'https://try.selfx.test/upload/capability',
    );
  }

  @override
  Future<KioskCustomerUploadSession> getSession({
    required String accessToken,
    required String sessionId,
  }) async {
    return KioskCustomerUploadSession(
      sessionId: sessionId,
      status: KioskCustomerUploadStatus.waiting,
      purpose: PhotoAcquisitionPurpose.model,
      expiresAt: DateTime.now().add(const Duration(minutes: 5)),
      serverTime: DateTime.now(),
      pollIntervalSeconds: 3,
      publicUploadUrl: 'https://try.selfx.test/upload/capability',
    );
  }

  @override
  Future<KioskCustomerUploadSession> cancelSession({
    required String accessToken,
    required String sessionId,
  }) async {
    return KioskCustomerUploadSession(
      sessionId: sessionId,
      status: KioskCustomerUploadStatus.cancelled,
      purpose: PhotoAcquisitionPurpose.model,
      expiresAt: DateTime.now(),
      serverTime: DateTime.now(),
      pollIntervalSeconds: 3,
    );
  }

  @override
  Future<KioskCustomerUploadSession> consumeSession({
    required String accessToken,
    required String sessionId,
    required PhotoAcquisitionPurpose purpose,
  }) async {
    return KioskCustomerUploadSession(
      sessionId: sessionId,
      status: KioskCustomerUploadStatus.consumed,
      purpose: purpose,
      expiresAt: DateTime.now(),
      serverTime: DateTime.now(),
      pollIntervalSeconds: 3,
    );
  }

  @override
  Future<void> downloadReadyPhoto({
    required String readUrl,
    required String targetPath,
  }) async {}
}

class FakeKioskDeviceGateway implements KioskDeviceGateway {
  final KioskDeviceIdentity identity = KioskDeviceIdentity(
    id: 'kiosk-device-1',
    displayName: 'Test kiosk',
    status: KioskDeviceStatus.active,
    assignment: const KioskDeviceAssignment(
      scope: KioskAssignmentScope.organization,
      organizationId: 'org-1',
      organizationName: 'Test store',
      storeId: null,
      storeName: null,
    ),
    platform: 'android',
    appVersion: '1.0.0',
    lastSeenAt: DateTime(2026, 8, 28),
    latestConfigurationVersion: 1,
  );

  @override
  Future<KioskPairingSession> createPairingSession({
    required String installationId,
    required String platform,
    required String appVersion,
  }) {
    throw UnimplementedError();
  }

  @override
  Future<KioskPairingStatusResult> getPairingStatus({
    required String sessionId,
    required String provisioningSecret,
  }) {
    throw UnimplementedError();
  }

  @override
  Future<KioskDeviceCredentials> exchangeProvisioningGrant({
    required String pairingSessionId,
    required String provisioningSecret,
    required String provisioningGrant,
  }) {
    throw UnimplementedError();
  }

  @override
  Future<KioskDeviceCredentials> refreshSession(String refreshToken) async {
    return KioskDeviceCredentials(
      accessToken: 'device-access-token',
      accessTokenExpiresAt: DateTime.now().add(const Duration(hours: 1)),
      refreshToken: 'refresh-token',
      refreshTokenExpiresAt: DateTime.now().add(const Duration(days: 7)),
      device: identity,
    );
  }

  @override
  Future<KioskDeviceIdentity> me(String accessToken) async {
    return identity;
  }

  @override
  Future<KioskDeviceIdentity> heartbeat({
    required String accessToken,
    required String platform,
    required String appVersion,
  }) async {
    return identity;
  }

  @override
  Future<KioskRuntimeConfiguration> configuration(String accessToken) async {
    return defaultRuntimeConfiguration;
  }
}

class InMemoryKioskRuntimeConfigurationCache
    implements KioskRuntimeConfigurationCache {
  String? value;

  @override
  Future<String?> readConfigurationJson() async => value;

  @override
  Future<void> writeConfigurationJson(String value) async {
    this.value = value;
  }
}

class InMemoryKioskDeviceCredentialStore implements KioskDeviceCredentialStore {
  String? refreshToken;

  @override
  Future<String> installationId() async => 'test-installation';

  @override
  Future<String?> readRefreshToken() async => refreshToken;

  @override
  Future<void> writeRefreshToken(String token) async {
    refreshToken = token;
  }

  @override
  Future<void> clearRefreshToken() async {
    refreshToken = null;
  }
}

CameraDevice testCamera(
  String id, {
  CameraFacing facing = CameraFacing.unknown,
  int? sensorOrientation,
}) {
  return CameraDevice(
    id: id,
    label: 'Camera $id',
    facing: facing,
    sensorOrientation: sensorOrientation,
  );
}

FakeCameraService readyCamera({
  bool failCapture = false,
  bool supportsLiveFrames = false,
}) {
  final camera = FakeCameraService(
    devices: [testCamera('camera-a')],
    failCapture: failCapture,
  );
  camera.setReady(supportsLiveFrames: supportsLiveFrames);
  return camera;
}

ImageQualityResult blurryPersonQuality() {
  return normalizeImageQualityResult(
    const CompleteImageQualityMetrics(
      width: 1024,
      height: 1536,
      sharpness: 10,
      brightness: 120,
      contrast: 45,
    ),
    ImageQualityTarget.person,
  );
}

KioskJewelleryCaptureRequirements testNecklaceRequirements() {
  return const KioskJewelleryCaptureRequirements(
    schemaVersion: 1,
    jewelleryType: KioskJewelleryType.necklace,
    productId: 'necklace-1',
    targetRegion: KioskJewelleryCaptureTargetRegion.neckShouldersAndUpperChest,
    guide: KioskJewelleryCaptureGuide.neckAndUpperChest,
    title: 'Keep your neckline visible',
    instruction:
        'Face the camera and keep your neck, shoulders and upper chest visible inside the guide.',
    checklist: [],
    requiredChecks: [],
  );
}

CaptureSessionController testController({
  FakeCameraService? camera,
  InMemoryCameraSettingsStore? settings,
  FakeQualityAnalyzer? analyzer,
  InMemoryTemporaryCaptureStore? captureStore,
  CaptureAudioService? audioService,
  ModelCoverageAnalyzer? modelCoverageAnalyzer,
  Duration? countdownTickDuration,
}) {
  return CaptureSessionController(
    cameraService: camera ?? readyCamera(),
    settingsStore: settings ?? InMemoryCameraSettingsStore(),
    analyzer: analyzer ?? FakeQualityAnalyzer.pass(),
    captureStore: captureStore ?? InMemoryTemporaryCaptureStore(),
    audioService: audioService ?? const SilentCaptureAudioService(),
    modelCoverageAnalyzer:
        modelCoverageAnalyzer ?? const FakeModelCoverageAnalyzer(),
    countdownTickDuration: countdownTickDuration,
  );
}

class FakeCameraService implements CameraService {
  FakeCameraService({
    required this.devices,
    this.failInitialize = false,
    this.failCapture = false,
  }) : _state = ValueNotifier(const CameraState());

  final List<CameraDevice> devices;
  final bool failInitialize;
  final bool failCapture;
  final ValueNotifier<CameraState> _state;
  int captureCount = 0;
  int releaseCount = 0;
  final StreamController<LiveCameraFrame> _liveFrames =
      StreamController<LiveCameraFrame>.broadcast();
  bool liveFramesStarted = false;
  CameraOrientationMode orientationMode = defaultCameraOrientationMode;

  @override
  ValueListenable<CameraState> get state => _state;

  @override
  Stream<LiveCameraFrame> get liveFrames => _liveFrames.stream;

  @override
  Future<CameraCaptureResult> captureStill() async {
    if (failCapture) {
      _state.value = _state.value.copyWith(
        status: CameraStatus.failed,
        failure: const CameraFailure(
          code: CameraFailureCode.captureFailed,
          message: 'Capture failed.',
        ),
      );
      throw Exception('capture failed');
    }
    captureCount += 1;
    return CameraCaptureResult(
      originalPath: 'capture-$captureCount.jpg',
      createdAt: DateTime(2026, 8, 13),
      deviceId: _state.value.selectedDevice?.id ?? devices.first.id,
      isTemporary: true,
      orientationMode: orientationMode,
      normalizationDegrees: orientationMode.manualDegrees ?? 0,
      orientationNormalized:
          orientationMode != CameraOrientationMode.auto &&
          orientationMode != CameraOrientationMode.deg0,
    );
  }

  @override
  Widget buildPreview(BuildContext context) {
    return const ColoredBox(color: Colors.black);
  }

  @override
  Future<void> dispose() async {
    await _liveFrames.close();
    _state.dispose();
  }

  @override
  Future<void> initialize({String? preferredCameraId}) async {
    await rediscoverDevices();
    if (devices.isEmpty) {
      return;
    }
    if (failInitialize) {
      _state.value = _state.value.copyWith(
        status: CameraStatus.failed,
        failure: const CameraFailure(
          code: CameraFailureCode.initializationFailed,
          message: 'Initialization failed.',
        ),
      );
      throw Exception('initialization failed');
    }
    final preferred = devices
        .where((device) => device.id == preferredCameraId)
        .firstOrNull;
    _state.value = _state.value.copyWith(
      status: CameraStatus.ready,
      selectedDevice: preferred ?? devices.first,
      capabilities: const CameraCapabilities(
        previewWidth: 1920,
        previewHeight: 1080,
        supportsLiveFrames: false,
      ),
      clearFailure: true,
    );
  }

  @override
  Future<List<CameraDevice>> rediscoverDevices() async {
    _state.value = _state.value.copyWith(
      status: devices.isEmpty ? CameraStatus.noDevices : CameraStatus.idle,
      devices: devices,
      failure: devices.isEmpty
          ? const CameraFailure(
              code: CameraFailureCode.noCameras,
              message: 'No cameras.',
            )
          : null,
      clearFailure: devices.isNotEmpty,
    );
    return devices;
  }

  @override
  Future<void> selectCamera(CameraDevice device) async {
    _state.value = _state.value.copyWith(
      status: CameraStatus.ready,
      selectedDevice: device,
      clearFailure: true,
    );
  }

  @override
  Future<void> updateOrientationMode(CameraOrientationMode mode) async {
    orientationMode = mode;
    _state.value = _state.value.copyWith(
      capabilities: CameraCapabilities(
        previewWidth: _state.value.capabilities.previewWidth,
        previewHeight: _state.value.capabilities.previewHeight,
        effectivePreviewWidth:
            mode == CameraOrientationMode.deg90 ||
                mode == CameraOrientationMode.deg270
            ? _state.value.capabilities.previewHeight
            : _state.value.capabilities.previewWidth,
        effectivePreviewHeight:
            mode == CameraOrientationMode.deg90 ||
                mode == CameraOrientationMode.deg270
            ? _state.value.capabilities.previewWidth
            : _state.value.capabilities.previewHeight,
        supportsPreview: _state.value.capabilities.supportsPreview,
        supportsStillCapture: _state.value.capabilities.supportsStillCapture,
        supportsLiveFrames: _state.value.capabilities.supportsLiveFrames,
        nativeBackend: _state.value.capabilities.nativeBackend,
        orientationMode: mode,
        effectiveRotationDegrees: mode.manualDegrees ?? 0,
        notes: _state.value.capabilities.notes,
      ),
    );
  }

  @override
  Future<void> startLiveFrames() async {
    if (!_state.value.capabilities.supportsLiveFrames) {
      throw Exception('live frames unsupported');
    }
    liveFramesStarted = true;
  }

  @override
  Future<void> stopLiveFrames() async {
    liveFramesStarted = false;
  }

  @override
  Future<void> releaseCamera() async {
    releaseCount += 1;
    liveFramesStarted = false;
    _state.value = _state.value.copyWith(status: CameraStatus.idle);
  }

  void disconnect() {
    _state.value = _state.value.copyWith(
      status: CameraStatus.disconnected,
      failure: const CameraFailure(
        code: CameraFailureCode.disconnected,
        message: 'Disconnected.',
      ),
    );
  }

  void setReady({bool supportsLiveFrames = false}) {
    _state.value = CameraState(
      status: CameraStatus.ready,
      devices: devices,
      selectedDevice: devices.first,
      capabilities: const CameraCapabilities(
        previewWidth: 1920,
        previewHeight: 1080,
        supportsLiveFrames: false,
      ),
    );
    if (supportsLiveFrames) {
      _state.value = _state.value.copyWith(
        capabilities: const CameraCapabilities(
          previewWidth: 1920,
          previewHeight: 1080,
          supportsLiveFrames: true,
        ),
      );
    }
  }
}

class FakeQualityAnalyzer implements KioskImageQualityAnalyzer {
  FakeQualityAnalyzer({required this.result});

  factory FakeQualityAnalyzer.pass() {
    return FakeQualityAnalyzer(
      result: normalizeImageQualityResult(
        const CompleteImageQualityMetrics(
          width: 1024,
          height: 1536,
          sharpness: 80,
          brightness: 120,
          contrast: 45,
        ),
        ImageQualityTarget.person,
      ),
    );
  }

  final ImageQualityResult result;
  bool disposed = false;

  @override
  Future<ImageQualityResult> analyzeStillImage(
    String imagePath,
    ImageQualityTarget target,
  ) async {
    return result;
  }

  @override
  void dispose() {
    disposed = true;
  }
}

class FakeCaptureAudioService implements CaptureAudioService {
  final List<String> events = [];

  @override
  Future<void> warmUpProfile(CaptureAudioProfile profile) async {
    events.add('warm:${profile.name}');
  }

  @override
  Future<void> playCountdownStart(CaptureAudioProfile profile) async {
    events.add('start:${profile.name}');
  }

  @override
  Future<void> playFinalCountdownTick(
    CaptureAudioProfile profile,
    int secondsRemaining,
  ) async {
    events.add('tick:$secondsRemaining');
  }

  @override
  Future<void> playShutter(CaptureAudioProfile profile) async {
    events.add('shutter');
  }

  @override
  Future<void> previewProfile(CaptureAudioProfile profile) async {
    events.add('preview:${profile.name}');
  }

  @override
  Future<void> stop() async {
    events.add('stop');
  }

  @override
  Future<void> dispose() async {}
}

class FakeModelCoverageAnalyzer implements ModelCoverageAnalyzer {
  const FakeModelCoverageAnalyzer([
    this.result = const ModelCoverageAnalysis.resolved(
      coverage: ModelCoverage.fullBody,
      confidence: 0.9,
      reasonCode: 'MODEL_FULL_BODY_COVERAGE',
    ),
  ]);

  final ModelCoverageAnalysis result;

  @override
  Future<ModelCoverageAnalysis> analyze(File image) async => result;

  @override
  Future<void> dispose() async {}
}

extension _FirstOrNull<T> on Iterable<T> {
  T? get firstOrNull => this.isEmpty ? null : first;
}

// Capture buttons pulse continuously; wait for route/state transitions only.
Future<void> pumpKioskUi(WidgetTester tester) async {
  for (var i = 0; i < 6; i++) {
    await tester.pump(const Duration(milliseconds: 150));
  }
}
