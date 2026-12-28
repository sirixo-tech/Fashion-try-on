import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:selfx_kiosk/src/ui/kiosk_home_actions.dart';

void main() {
  testWidgets('landscape places any enabled module pair side by side', (
    tester,
  ) async {
    tester.view.devicePixelRatio = 1;
    tester.view.physicalSize = const Size(1280, 720);
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);

    for (final modules in [
      (true, false, true, false),
      (false, true, false, true),
    ]) {
      await tester.pumpWidget(
        _actions(
          garment: modules.$1,
          jewellery: modules.$2,
          photoBooth: modules.$3,
          liveTryOn: modules.$4,
        ),
      );
      final first = tester.getRect(
        find.byKey(
          Key(
            modules.$1 ? 'home-garments-category' : 'home-jewellery-category',
          ),
        ),
      );
      final second = tester.getRect(
        find.byKey(
          Key(
            modules.$3
                ? 'home-photo-booth-category'
                : 'home-live-try-on-category',
          ),
        ),
      );
      expect(first.top, closeTo(second.top, 1));
      expect(first.right, lessThan(second.left));
      expect(first.width, closeTo(second.width, 1));
    }
  });

  testWidgets('one module centers and portrait stacks module cards', (
    tester,
  ) async {
    tester.view.devicePixelRatio = 1;
    tester.view.physicalSize = const Size(1280, 720);
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
    await tester.pumpWidget(_actions(liveTryOn: true));
    final single = tester.getRect(
      find.byKey(const Key('home-live-try-on-category')),
    );
    expect(single.width, closeTo(520, 1));
    expect(single.center.dx, closeTo(640, 1));

    tester.view.physicalSize = const Size(390, 844);
    await tester.pumpWidget(_actions(garment: true, photoBooth: true));
    final garment = tester.getRect(
      find.byKey(const Key('home-garments-category')),
    );
    final photoBooth = tester.getRect(
      find.byKey(const Key('home-photo-booth-category')),
    );
    expect(garment.bottom, lessThan(photoBooth.top));
  });

  testWidgets(
    'shows only the Store selected Garments and Photo Booth buttons',
    (tester) async {
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: KioskHomeActions(
              selectedVertical: null,
              garmentEnabled: true,
              jewelleryEnabled: false,
              funnyImagesEnabled: true,
              onPhotoBooth: () {},
              onSelectVertical: (_) {},
              onBack: () {},
              onBrowseGarments: () {},
              onVirtualTryOn: () {},
              onUploadGarmentPhoto: () {},
              onBrowseJewellery: () {},
              onUploadJewelleryPhoto: () {},
            ),
          ),
        ),
      );
      expect(find.byKey(const Key('home-garments-category')), findsOneWidget);
      expect(
        find.byKey(const Key('home-photo-booth-category')),
        findsOneWidget,
      );
      expect(find.byKey(const Key('home-jewellery-category')), findsNothing);
    },
  );
}

Widget _actions({
  bool garment = false,
  bool jewellery = false,
  bool photoBooth = false,
  bool liveTryOn = false,
}) => MaterialApp(
  home: Scaffold(
    body: Center(
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 1080),
        child: KioskHomeActions(
          selectedVertical: null,
          garmentEnabled: garment,
          jewelleryEnabled: jewellery,
          funnyImagesEnabled: photoBooth,
          liveTryOnEnabled: liveTryOn,
          onPhotoBooth: () {},
          onLiveTryOn: () {},
          onSelectVertical: (_) {},
          onBack: () {},
          onBrowseGarments: () {},
          onVirtualTryOn: () {},
          onUploadGarmentPhoto: () {},
          onBrowseJewellery: () {},
          onUploadJewelleryPhoto: () {},
        ),
      ),
    ),
  ),
);
