import 'dart:typed_data';
import 'dart:async';
import '../services/customer_catalog_images.dart';
import 'package:flutter/material.dart';
import 'package:intl/intl.dart' as intl;
import '../experience/customer_experience.dart';
import '../auth/customer_api.dart';
import '../l10n/customer_copy.dart';
import 'customer_demo_catalog.dart';
import 'customer_theme.dart';
import 'customer_store_follow.dart';

String? discoveryPrice(Json product) {
  final price = product['price'] as Json?;
  if (price == null) return null;
  final amount = (price['amountCents'] as num).toInt();
  final maximum = (price['maximumAmountCents'] as num?)?.toInt() ?? amount;
  final format = intl.NumberFormat.simpleCurrency(
    name: price['currency'] as String,
  );
  return maximum == amount
      ? format.format(amount / 100)
      : '${format.format(amount / 100)} – ${format.format(maximum / 100)}';
}

class CustomerDiscoveryImage extends StatefulWidget {
  final Json product;
  const CustomerDiscoveryImage({super.key, required this.product});
  @override
  State<CustomerDiscoveryImage> createState() => _CustomerDiscoveryImageState();
}

class _CustomerDiscoveryImageState extends State<CustomerDiscoveryImage> {
  Future<Uint8List>? image;
  Json get product => widget.product;
  @override
  void initState() {
    super.initState();
    load();
  }

  void load() {
    image = CustomerCatalogImages.key(product) == null
        ? null
        : CustomerCatalogImages.instance.load(product);
  }

  @override
  void didUpdateWidget(CustomerDiscoveryImage old) {
    super.didUpdateWidget(old);
    if (CustomerCatalogImages.key(old.product) !=
            CustomerCatalogImages.key(product) ||
        (old.product['image'] as Json?)?['url'] !=
            (product['image'] as Json?)?['url']) {
      load();
    }
  }

  @override
  Widget build(BuildContext context) {
    final fallback = ColoredBox(
      color: CustomerColors.canvas,
      child: Center(
        child: Icon(
          Icons.checkroom_outlined,
          size: 40,
          color: CustomerColors.muted,
          semanticLabel: tr(context, 'Image unavailable'),
        ),
      ),
    );
    if (product['source'] == 'DEMO') {
      final asset = demoProductImage(product['id'] as String);
      return asset == null
          ? fallback
          : Image.asset(
              asset,
              fit: BoxFit.cover,
              semanticLabel: product['name'] as String,
            );
    }
    return LayoutBuilder(
      builder: (context, constraints) {
        final width = constraints.maxWidth.isFinite
            ? constraints.maxWidth
            : 400.0;
        final pixels = (width * MediaQuery.devicePixelRatioOf(context))
            .round()
            .clamp(1, 1600);
        return FutureBuilder<Uint8List>(
          future: image,
          initialData: CustomerCatalogImages.instance.peek(product),
          builder: (context, snapshot) {
            if (snapshot.hasError || image == null) return fallback;
            final bytes = snapshot.data;
            if (bytes == null) {
              return const ColoredBox(
                color: CustomerColors.canvas,
                child: Center(
                  child: SizedBox(
                    width: 22,
                    height: 22,
                    child: CircularProgressIndicator(strokeWidth: 2),
                  ),
                ),
              );
            }
            return Image.memory(
              bytes,
              fit: BoxFit.cover,
              cacheWidth: pixels,
              semanticLabel: product['name'] as String,
              gaplessPlayback: true,
              errorBuilder: (_, _, _) {
                unawaited(CustomerCatalogImages.instance.evict(product));
                return fallback;
              },
            );
          },
        );
      },
    );
  }
}

class CustomerDiscoveryFavourite extends StatelessWidget {
  final CustomerExperience experience;
  final Json product;
  const CustomerDiscoveryFavourite({
    super.key,
    required this.experience,
    required this.product,
  });
  @override
  Widget build(BuildContext context) => AnimatedBuilder(
    animation: experience,
    builder: (context, _) {
      final source = product['source'] as String, id = product['id'] as String;
      final saved = experience.isGarmentSaved(source, id);
      return IconButton(
        tooltip: tr(
          context,
          saved ? 'Remove from saved garments' : 'Save garment',
        ),
        icon: Icon(
          saved ? Icons.favorite_rounded : Icons.favorite_border_rounded,
        ),
        onPressed: experience.isGarmentSaving(source, id)
            ? null
            : () async {
                try {
                  await experience.toggleSavedGarment(
                    source,
                    id,
                    selectedProduct: product,
                  );
                } catch (error) {
                  if (context.mounted) {
                    ScaffoldMessenger.of(context).showSnackBar(
                      SnackBar(
                        content: CustomerText(
                          CustomerExperience.message(error),
                        ),
                      ),
                    );
                  }
                }
              },
      );
    },
  );
}

class CustomerDiscoveryProductScreen extends StatelessWidget {
  final CustomerExperience experience;
  final String productId;
  final List<Json> products;
  final Future<void> Function(Json product) onTryOn;
  final Future<void> Function(Json product, String? modelId)? onTryOnWithModel;
  final Future<void> Function(Json product)? onUploadPerson;
  final Future<List<Json>> Function()? loadMoreProducts;
  final bool Function()? hasMoreProducts;
  final void Function(Json store) onStore;
  const CustomerDiscoveryProductScreen({
    super.key,
    required this.experience,
    required this.productId,
    required this.onTryOn,
    required this.onStore,
    this.products = const [],
    this.onTryOnWithModel,
    this.onUploadPerson,
    this.loadMoreProducts,
    this.hasMoreProducts,
  });

  Future<Json> load(Json selected) async {
    final auth = experience.auth, owner = experience.auth.profile?.id;
    final product = await auth.authorized(
      '/discovery/products/${Uri.encodeComponent(selected['id'] as String)}',
    );
    if (auth.profile?.id != owner || product['tryOnAvailable'] != true) {
      throw const CustomerApiException(
        'CUSTOMER_PRODUCT_NOT_FOUND',
        'This product is currently unavailable for Try-On.',
        404,
      );
    }
    return product;
  }

  Widget information(BuildContext context, Json product) {
    final store = product['store'] as Json?;
    final faviconUrl = store?['faviconUrl'] as String?;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        if (product['description'] case final String description)
          Padding(
            padding: const EdgeInsets.only(top: 8),
            child: Text(description),
          ),
        if (store != null)
          Padding(
            padding: const EdgeInsets.only(top: 16),
            child: Card(
              color: Colors.white,
              elevation: 0,
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(20),
                side: const BorderSide(color: CustomerColors.line),
              ),
              child: Padding(
                padding: const EdgeInsets.all(12),
                child: Row(
                  children: [
                    Expanded(
                      child: InkWell(
                        onTap: () => onStore(store),
                        child: Padding(
                          padding: const EdgeInsets.symmetric(vertical: 12),
                          child: Row(
                            children: [
                              Container(
                                width: 44,
                                height: 44,
                                padding: const EdgeInsets.all(10),
                                decoration: BoxDecoration(
                                  color: CustomerColors.tint,
                                  borderRadius: BorderRadius.circular(12),
                                ),
                                child:
                                    faviconUrl != null && faviconUrl.isNotEmpty
                                    ? Image.network(
                                        faviconUrl,
                                        key: const ValueKey('store-favicon'),
                                        fit: BoxFit.contain,
                                        errorBuilder: (_, _, _) => const Icon(
                                          Icons.storefront_outlined,
                                        ),
                                      )
                                    : const Icon(Icons.storefront_outlined),
                              ),
                              const SizedBox(width: 8),
                              Expanded(
                                child: Text(
                                  store['name'] as String,
                                  style: const TextStyle(
                                    fontWeight: FontWeight.w600,
                                  ),
                                  maxLines: 3,
                                  overflow: TextOverflow.ellipsis,
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                    ),
                    const SizedBox(width: 8),
                    Flexible(
                      child: Align(
                        alignment: AlignmentDirectional.centerEnd,
                        child: CustomerStoreFollowButton(
                          experience: experience,
                          storeId: store['id'] as String,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
      ],
    );
  }

  @override
  Widget build(BuildContext context) => ListenableBuilder(
    listenable: experience,
    builder: (context, _) => CustomerDemoProductScreen(
      experience: experience,
      product:
          products.where((product) => product['id'] == productId).firstOrNull ??
          {'id': productId, 'source': 'STORE', 'name': ''},
      products: products,
      models: experience.demoModels,
      resolveProduct: load,
      productImageBuilder: (product) =>
          CustomerDiscoveryImage(product: product),
      productInformationBuilder: information,
      productPriceBuilder: discoveryPrice,
      loadMoreProducts: loadMoreProducts,
      hasMoreProducts: hasMoreProducts,
      onTryOn: (product, modelId) =>
          onTryOnWithModel?.call(product, modelId) ?? onTryOn(product),
      onUploadPerson: (product, _) =>
          onUploadPerson?.call(product) ?? onTryOn(product),
    ),
  );
}
