import 'package:flutter_test/flutter_test.dart';
import 'package:selfx_kiosk/src/catalog/kiosk_catalog_gateway.dart';
import 'package:selfx_kiosk/src/catalog/kiosk_catalog_models.dart';
import 'package:selfx_kiosk/src/catalog/kiosk_catalog_repository.dart';

void main() {
  test(
    'one category chip includes products from every matching source',
    () async {
      const categories = [
        KioskCatalogCategory(
          id: 'native-tops',
          name: 'Tops',
          slug: 'tops',
          productCount: 1,
        ),
        KioskCatalogCategory(
          id: 'shopify-tops',
          name: ' tops ',
          slug: 'shopify-tops',
          productCount: 1,
        ),
        KioskCatalogCategory(
          id: 'bottoms',
          name: 'Bottoms',
          slug: 'bottoms',
          productCount: 1,
        ),
      ];
      KioskCatalogProduct product(String id, String name, String slug) =>
          KioskCatalogProduct.fromJson({
            'id': id,
            'name': id,
            'audience': 'UNISEX',
            'category': {'id': slug, 'name': name, 'slug': slug},
            'garmentIntent': 'TOP',
            'garmentCategory': 'TOP',
            'garmentPhotoType': 'PRODUCT',
            'updatedAt': '2026-12-28T00:00:00Z',
            'image': {'url': 'https://example.invalid/$id.png', 'cacheKey': id},
          });
      final repository =
          KioskCatalogRepository(
            remote: const UnavailableKioskCatalogGateway(),
            cache: _MemoryCache(),
          )
            ..snapshot = KioskCatalogSnapshot(
              revision: 'test',
              scope: 'STORE',
              productCount: 3,
              categoryCount: 3,
              categories: categories,
              products: [
                product('native', 'Tops', 'tops'),
                product('shopify', ' tops ', 'shopify-tops'),
                product('bottoms', 'Bottoms', 'bottoms'),
              ],
            );
      addTearDown(repository.dispose);

      final chips = await repository.getCatalogCategories(
        audience: KioskCatalogAudience.all,
      );
      expect(chips.map((category) => category.name), ['Tops', 'Bottoms']);
      expect(chips.first.productCount, 2);

      final firstPage = await repository.getCatalogProducts(
        audience: KioskCatalogAudience.all,
        categorySlug: chips.first.slug,
        page: 1,
        pageSize: 1,
      );
      final secondPage = await repository.getCatalogProducts(
        audience: KioskCatalogAudience.all,
        categorySlug: chips.first.slug,
        page: 2,
        pageSize: 1,
      );
      expect(firstPage.pagination.total, 2);
      expect(firstPage.pagination.hasMore, isTrue);
      expect(
        [firstPage.products.single.id, secondPage.products.single.id],
        ['native', 'shopify'],
      );
    },
  );
}

class _MemoryCache implements KioskCatalogCache {
  @override
  Future<String?> readSnapshotJson() async => null;

  @override
  Future<void> writeSnapshotJson(String json) async {}

  @override
  Future<void> clearSnapshotJson() async {}
}
