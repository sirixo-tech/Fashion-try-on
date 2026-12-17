import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:selfx_kiosk/src/ui/kiosk_home_actions.dart';

void main() {
  testWidgets('shows only the Store selected Garments and Photo Booth buttons', (tester) async {
    await tester.pumpWidget(MaterialApp(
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
    ));
    expect(find.byKey(const Key('home-garments-category')), findsOneWidget);
    expect(find.byKey(const Key('home-photo-booth-category')), findsOneWidget);
    expect(find.byKey(const Key('home-jewellery-category')), findsNothing);
  });
}
