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

class CustomerDiscoveryImage extends StatelessWidget {
  final Json product;
  const CustomerDiscoveryImage({super.key, required this.product});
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
    final url = (product['image'] as Json?)?['url'] as String?;
    return url == null
        ? fallback
        : Image.network(
            url,
            fit: BoxFit.cover,
            semanticLabel: product['name'] as String,
            errorBuilder: (_, _, _) => fallback,
            loadingBuilder: (_, child, progress) => progress == null
                ? child
                : const Center(child: CircularProgressIndicator()),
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

class CustomerDiscoveryProductScreen extends StatefulWidget {
  final CustomerExperience experience;
  final String productId;
  final Future<void> Function(Json product) onTryOn;
  final void Function(Json store) onStore;
  const CustomerDiscoveryProductScreen({
    super.key,
    required this.experience,
    required this.productId,
    required this.onTryOn,
    required this.onStore,
  });
  @override
  State<CustomerDiscoveryProductScreen> createState() =>
      _CustomerDiscoveryProductScreenState();
}

class _CustomerDiscoveryProductScreenState
    extends State<CustomerDiscoveryProductScreen> {
  late Future<Json> detail;
  bool busy = false;
  @override
  void initState() {
    super.initState();
    detail = load();
  }

  Future<Json> load() async {
    final product = await widget.experience.auth.authorized(
      '/discovery/products/${Uri.encodeComponent(widget.productId)}',
    );
    if (product['tryOnAvailable'] != true) {
      throw const CustomerApiException(
        'CUSTOMER_PRODUCT_NOT_FOUND',
        'This product is currently unavailable for Try-On.',
        404,
      );
    }
    return product;
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(
      title: const CustomerText('Product details'),
      actions: [
        IconButton(
          tooltip: tr(context, 'Refresh'),
          icon: const Icon(Icons.refresh_rounded),
          onPressed: () => setState(() => detail = load()),
        ),
      ],
    ),
    body: FutureBuilder<Json>(
      future: detail,
      builder: (context, snapshot) {
        if (snapshot.connectionState != ConnectionState.done) {
          return const Center(child: CircularProgressIndicator());
        }
        if (snapshot.hasError) {
          return Center(
            child: Padding(
              padding: const EdgeInsets.all(24),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  CustomerText(CustomerExperience.message(snapshot.error!)),
                  TextButton(
                    onPressed: () => setState(() => detail = load()),
                    child: const CustomerText('Try again'),
                  ),
                ],
              ),
            ),
          );
        }
        final product = snapshot.requireData, store = product['store'] as Json?;
        final price = discoveryPrice(product);
        return ListView(
          padding: EdgeInsets.fromLTRB(
            20,
            0,
            20,
            28 + MediaQuery.paddingOf(context).bottom,
          ),
          children: [
            ClipRRect(
              borderRadius: BorderRadius.circular(24),
              child: AspectRatio(
                aspectRatio: .85,
                child: CustomerDiscoveryImage(product: product),
              ),
            ),
            Row(
              mainAxisAlignment: MainAxisAlignment.end,
              children: [
                CustomerDiscoveryFavourite(
                  experience: widget.experience,
                  product: product,
                ),
              ],
            ),
            Text(
              product['name'] as String,
              style: Theme.of(context).textTheme.headlineMedium,
            ),
            if (price != null)
              Padding(
                padding: const EdgeInsets.only(top: 12),
                child: Text(
                  price,
                  style: Theme.of(context).textTheme.titleLarge,
                ),
              ),
            if (product['description'] case final String description)
              Padding(
                padding: const EdgeInsets.only(top: 16),
                child: Text(description),
              ),
            if (store != null)
              Padding(
                padding: const EdgeInsets.symmetric(vertical: 20),
                child: Card(
                  child: Padding(
                    padding: const EdgeInsets.all(12),
                    child: Row(
                      children: [
                        Expanded(
                          child: InkWell(
                            onTap: () => widget.onStore(store),
                            child: Padding(
                              padding: const EdgeInsets.symmetric(vertical: 12),
                              child: Row(
                                children: [
                                  const Icon(Icons.storefront_outlined),
                                  const SizedBox(width: 8),
                                  Expanded(
                                    child: Text(
                                      store['name'] as String,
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
                          child: CustomerStoreFollowButton(
                            experience: widget.experience,
                            storeId: store['id'] as String,
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
            if (product['tryOnAvailable'] != true)
              const Padding(
                padding: EdgeInsets.symmetric(vertical: 12),
                child: CustomerText(
                  'This product is currently unavailable for Try-On.',
                ),
              ),
            FilledButton.icon(
              onPressed: busy || product['tryOnAvailable'] != true
                  ? null
                  : () async {
                      setState(() => busy = true);
                      try {
                        await widget.onTryOn(product);
                      } finally {
                        if (mounted) setState(() => busy = false);
                      }
                    },
              icon: const Icon(Icons.checkroom_outlined),
              label: CustomerText(busy ? 'Loading…' : 'Try it on'),
            ),
          ],
        );
      },
    ),
  );
}
