import 'dart:async';
import 'package:flutter/material.dart';
import 'package:intl/intl.dart' as intl;
import 'package:url_launcher/url_launcher.dart';
import '../experience/customer_experience.dart';
import '../l10n/customer_copy.dart';
import 'customer_theme.dart';
import 'customer_home_back.dart';

const _productImages = {
  'terracotta-blazer': 'assets/editorial/terracotta-blazer.webp',
  'burgundy-dress': 'assets/editorial/burgundy-dress.webp',
  'ivory-blouse': 'assets/editorial/ivory-blouse.webp',
  'black-wide-leg-trousers': 'assets/editorial/black-wide-leg-trousers.webp',
  'emerald-wrap-dress': 'assets/editorial/emerald-wrap-dress.webp',
  'blue-denim-jacket': 'assets/editorial/blue-denim-jacket.webp',
  'cream-cardigan': 'assets/editorial/cream-cardigan.webp',
  'cobalt-tunic': 'assets/editorial/cobalt-tunic.webp',
  'floral-midi-skirt': 'assets/editorial/floral-midi-skirt.webp',
  'white-linen-shirt': 'assets/editorial/white-linen-shirt.webp',
  'teal-saree': 'assets/editorial/teal-saree.webp',
  'ruby-saree': 'assets/editorial/ruby-saree.webp',
  'anarkali-dress': 'assets/editorial/anarkali-dress.webp',
  'navy-overshirt': 'assets/editorial/navy-overshirt.webp',
  'charcoal-blazer': 'assets/editorial/charcoal-blazer.webp',
  'mens-white-linen-shirt': 'assets/editorial/mens-white-linen-shirt.webp',
  'olive-bomber-jacket': 'assets/editorial/olive-bomber-jacket.webp',
  'black-straight-jeans': 'assets/editorial/black-straight-jeans.webp',
  'beige-chinos': 'assets/editorial/beige-chinos.webp',
  'mens-denim-jacket': 'assets/editorial/mens-denim-jacket.webp',
  'burgundy-polo': 'assets/editorial/burgundy-polo.webp',
  'heather-grey-hoodie': 'assets/editorial/heather-grey-hoodie.webp',
  'sand-kurta': 'assets/editorial/sand-kurta.webp',
  'sherwani': 'assets/editorial/sherwani.webp',
  'nehru-jacket': 'assets/editorial/nehru-jacket.webp',
  'printed-kurta': 'assets/editorial/printed-kurta.webp',
};
const _modelImages = {
  'muse': 'assets/editorial/demo-model-maya.webp',
  'tailored': 'assets/editorial/demo-model-arjun.webp',
  'aisha': 'assets/editorial/demo-model-aisha.webp',
  'zara': 'assets/editorial/demo-model-zara.webp',
  'kavya': 'assets/editorial/demo-model-kavya.webp',
  'rhea': 'assets/editorial/demo-model-rhea.webp',
  'nisha': 'assets/editorial/demo-model-nisha.webp',
  'meera': 'assets/editorial/demo-model-meera.webp',
  'ananya': 'assets/editorial/demo-model-ananya.webp',
  'priya': 'assets/editorial/demo-model-priya.webp',
  'tara': 'assets/editorial/demo-model-tara.webp',
  'kabir': 'assets/editorial/demo-model-kabir.webp',
  'dev': 'assets/editorial/demo-model-dev.webp',
  'rohan': 'assets/editorial/demo-model-rohan.webp',
  'vihaan': 'assets/editorial/demo-model-vihaan.webp',
  'imran': 'assets/editorial/demo-model-imran.webp',
  'ayaan': 'assets/editorial/demo-model-ayaan.webp',
  'neil': 'assets/editorial/demo-model-neil.webp',
  'sameer': 'assets/editorial/demo-model-sameer.webp',
  'kiran': 'assets/editorial/demo-model-kiran.webp',
  'amara': 'assets/editorial/demo-model-amara.webp',
  'yuna': 'assets/editorial/demo-model-yuna.webp',
  'malik': 'assets/editorial/demo-model-malik.webp',
  'kenji': 'assets/editorial/demo-model-kenji.webp',
};
String? demoProductImage(String id) => _productImages[id];
String? demoModelImage(String id) => _modelImages[id];

class CustomerDemoCatalog extends StatefulWidget {
  final CustomerExperience experience;
  final Future<void> Function(Json product, String? modelId) onTryOn;
  final Future<void> Function(Json product, String? modelId) onUploadPerson;
  final bool storeMode;
  final Future<void> Function(Json product)? onTryStoreProduct;
  final Future<void> Function()? onRefreshStoreProducts;
  final VoidCallback? onMoreStoreProducts;
  const CustomerDemoCatalog({
    super.key,
    required this.experience,
    required this.onTryOn,
    required this.onUploadPerson,
    this.storeMode = false,
    this.onTryStoreProduct,
    this.onRefreshStoreProducts,
    this.onMoreStoreProducts,
  });

  @override
  State<CustomerDemoCatalog> createState() => _CustomerDemoCatalogState();
}

class _CustomerDemoCatalogState extends State<CustomerDemoCatalog> {
  late String category;
  late String _lastPreferredCategory;
  String sortOrder = 'RECOMMENDED';
  final search = TextEditingController();

  String preferredCategory() {
    final interests = widget.experience.auth.profile?.interests ?? const [];
    if (interests.contains('MEN')) return 'MEN';
    if (interests.contains('WOMEN')) return 'WOMEN';
    return 'ALL';
  }

  @override
  void initState() {
    super.initState();
    _lastPreferredCategory = preferredCategory();
    category = _lastPreferredCategory;
    widget.experience.auth.addListener(_preferencesChanged);
  }

  @override
  void didUpdateWidget(covariant CustomerDemoCatalog oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.experience.auth != widget.experience.auth) {
      oldWidget.experience.auth.removeListener(_preferencesChanged);
      _lastPreferredCategory = preferredCategory();
      category = _lastPreferredCategory;
      widget.experience.auth.addListener(_preferencesChanged);
    }
  }

  void _preferencesChanged() {
    final next = preferredCategory();
    if (next == _lastPreferredCategory) return;
    _lastPreferredCategory = next;
    if (mounted) setState(() => category = next);
  }

  Future<void> toggleSaved(String source, String id) async {
    try {
      await widget.experience.toggleSavedGarment(source, id);
    } catch (error) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: CustomerText(CustomerExperience.message(error))),
        );
      }
    }
  }

  Widget _categoryTab(String value) {
    final isSelected = category == value;
    final label = switch (value) {
      'ALL' => 'All',
      'WOMEN' => 'Women',
      _ => 'Men',
    };
    final icon = switch (value) {
      'ALL' => Icons.grid_view_rounded,
      _ => Icons.person_outline_rounded,
    };
    return Expanded(
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 3),
        child: Semantics(
          button: true,
          selected: isSelected,
          child: Material(
            color: isSelected ? CustomerColors.orange : Colors.white,
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(14),
              side: BorderSide(
                color: isSelected ? CustomerColors.orange : CustomerColors.line,
              ),
            ),
            clipBehavior: Clip.antiAlias,
            child: InkWell(
              onTap: () => setState(() => category = value),
              child: SizedBox(
                width: double.infinity,
                height: 48,
                child: Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 6),
                  child: Row(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      Icon(
                        icon,
                        size: 16,
                        color: isSelected ? Colors.white : CustomerColors.ink,
                      ),
                      const SizedBox(width: 5),
                      Flexible(
                        child: CustomerText(
                          label,
                          textAlign: TextAlign.center,
                          style: TextStyle(
                            color: isSelected
                                ? Colors.white
                                : CustomerColors.ink,
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }

  @override
  void dispose() {
    widget.experience.auth.removeListener(_preferencesChanged);
    search.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final exp = widget.experience;
    final sourceProducts = widget.storeMode ? exp.products : exp.demoProducts;
    final source = widget.storeMode ? 'STORE' : 'DEMO';
    final products = sourceProducts.where((item) {
      final dynamic audience;
      if (widget.storeMode) {
        audience = item['audience'] ?? (item['category'] as Map?)?['audience'];
      } else {
        audience = item['category'];
      }
      final matchesCategory =
          category == 'ALL' ||
          audience == category ||
          ((category == 'MEN' || category == 'WOMEN') && audience == 'UNISEX');
      return matchesCategory &&
          (item['name'] as String).toLowerCase().contains(
            search.text.trim().toLowerCase(),
          );
    }).toList();
    if (sortOrder == 'NAME_ASC') {
      products.sort(
        (a, b) => (a['name'] as String).toLowerCase().compareTo(
          (b['name'] as String).toLowerCase(),
        ),
      );
    } else if (sortOrder == 'NAME_DESC') {
      products.sort(
        (a, b) => (b['name'] as String).toLowerCase().compareTo(
          (a['name'] as String).toLowerCase(),
        ),
      );
    }
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        if (!widget.storeMode) ...[
          Row(
            children: [
              Expanded(
                child: CustomerText(
                  'Explore outfits',
                  style: Theme.of(context).textTheme.headlineMedium,
                ),
              ),
              const Icon(
                Icons.auto_awesome_rounded,
                color: CustomerColors.orange,
              ),
            ],
          ),
          const SizedBox(height: 6),
          const CustomerText(
            'A starter collection for your first Try-On.',
            style: TextStyle(color: CustomerColors.muted),
          ),
          const SizedBox(height: 16),
        ],
        Row(
          children: [
            Expanded(
              child: TextField(
                controller: search,
                onChanged: (_) => setState(() {}),
                decoration: InputDecoration(
                  hintText: tr(context, 'Search outfits'),
                  prefixIcon: const Icon(Icons.search_rounded),
                ),
              ),
            ),
            const SizedBox(width: 6),
            PopupMenuButton<String>(
              tooltip: tr(context, 'Sort products'),
              initialValue: sortOrder,
              onSelected: (value) => setState(() => sortOrder = value),
              itemBuilder: (context) => [
                PopupMenuItem(
                  value: 'RECOMMENDED',
                  child: CustomerText('Recommended'),
                ),
                PopupMenuItem(
                  value: 'NAME_ASC',
                  child: CustomerText('Name, A to Z'),
                ),
                PopupMenuItem(
                  value: 'NAME_DESC',
                  child: CustomerText('Name, Z to A'),
                ),
              ],
              child: DecoratedBox(
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(16),
                  border: Border.all(color: CustomerColors.line),
                ),
                child: Padding(
                  padding: const EdgeInsets.all(15),
                  child: Icon(
                    Icons.tune_rounded,
                    semanticLabel: tr(context, 'Sort products'),
                    color: CustomerColors.ink,
                    size: 20,
                  ),
                ),
              ),
            ),
          ],
        ),
        const SizedBox(height: 12),
        Row(
          children: [
            _categoryTab('ALL'),
            _categoryTab('WOMEN'),
            _categoryTab('MEN'),
          ],
        ),
        const SizedBox(height: 16),
        if ((widget.storeMode ? exp.productsLoading : exp.demoLoading) &&
            sourceProducts.isEmpty)
          const LinearProgressIndicator()
        else if (widget.storeMode &&
            exp.productsError != null &&
            sourceProducts.isEmpty) ...[
          CustomerNotice(exp.productsError!, error: true),
          TextButton(
            onPressed: widget.onRefreshStoreProducts,
            child: const CustomerText('Try again'),
          ),
        ] else if (!widget.storeMode &&
            exp.demoError != null &&
            sourceProducts.isEmpty) ...[
          CustomerNotice(
            'Could not load outfits. ${exp.demoError}',
            error: true,
          ),
          TextButton(
            onPressed: exp.loadDemoCatalog,
            child: const CustomerText('Try again'),
          ),
        ] else if (products.isEmpty &&
            !(widget.storeMode && exp.productsLoading))
          CustomerNotice(
            widget.storeMode && sourceProducts.isEmpty
                ? 'No eligible products are available yet. Ask the Store to enable its products for Try-On.'
                : search.text.trim().isEmpty
                ? 'No outfits in this category yet.'
                : 'No outfits match your search.',
          )
        else
          LayoutBuilder(
            builder: (context, constraints) {
              final cardWidth = (constraints.maxWidth - 6) / 2;
              return Wrap(
                spacing: 6,
                runSpacing: 8,
                children: [
                  for (final product in products)
                    if (widget.storeMode ||
                        _productImages[product['id']] != null)
                      SizedBox(
                        width: cardWidth,
                        child: Material(
                          color: Colors.white,
                          clipBehavior: Clip.antiAlias,
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(20),
                            side: const BorderSide(color: CustomerColors.line),
                          ),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.stretch,
                            children: [
                              InkWell(
                                onTap: widget.storeMode
                                    ? () => widget.onTryStoreProduct?.call(
                                        product,
                                      )
                                    : () => Navigator.push<void>(
                                        context,
                                        MaterialPageRoute(
                                          builder: (_) =>
                                              CustomerDemoProductScreen(
                                                experience: exp,
                                                product: product,
                                                products: products,
                                                models: exp.demoModels,
                                                onTryOn: widget.onTryOn,
                                                onUploadPerson:
                                                    widget.onUploadPerson,
                                              ),
                                        ),
                                      ),
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    AspectRatio(
                                      aspectRatio: .75,
                                      child: Stack(
                                        fit: StackFit.expand,
                                        children: [
                                          if (widget.storeMode &&
                                              _storeImageUrl(product) != null)
                                            Image.network(
                                              _storeImageUrl(product)!,
                                              fit: BoxFit.cover,
                                              errorBuilder: (_, _, _) =>
                                                  const Center(
                                                    child: Icon(
                                                      Icons.checkroom_rounded,
                                                      size: 40,
                                                      color:
                                                          CustomerColors.muted,
                                                    ),
                                                  ),
                                            )
                                          else if (!widget.storeMode &&
                                              demoProductImage(
                                                    product['id'] as String,
                                                  ) !=
                                                  null)
                                            Image.asset(
                                              demoProductImage(
                                                product['id'] as String,
                                              )!,
                                              fit: BoxFit.cover,
                                            )
                                          else
                                            const Center(
                                              child: Icon(
                                                Icons.checkroom_rounded,
                                                size: 40,
                                                color: CustomerColors.muted,
                                              ),
                                            ),
                                          Align(
                                            alignment: Alignment.topRight,
                                            child: IconButton.filledTonal(
                                              tooltip: tr(
                                                context,
                                                exp.isGarmentSaved(
                                                      source,
                                                      product['id'] as String,
                                                    )
                                                    ? 'Remove from saved garments'
                                                    : 'Save garment',
                                              ),
                                              onPressed: () => toggleSaved(
                                                source,
                                                product['id'] as String,
                                              ),
                                              icon: Icon(
                                                exp.isGarmentSaved(
                                                      source,
                                                      product['id'] as String,
                                                    )
                                                    ? Icons.favorite_rounded
                                                    : Icons
                                                          .favorite_border_rounded,
                                              ),
                                            ),
                                          ),
                                        ],
                                      ),
                                    ),
                                    Padding(
                                      padding: const EdgeInsets.fromLTRB(
                                        8,
                                        6,
                                        8,
                                        8,
                                      ),
                                      child: widget.storeMode
                                          ? Row(
                                              children: [
                                                Expanded(
                                                  child: Text(
                                                    product['name'] as String,
                                                    maxLines: 1,
                                                    overflow:
                                                        TextOverflow.ellipsis,
                                                    style: const TextStyle(
                                                      fontWeight:
                                                          FontWeight.w600,
                                                      fontSize: 13,
                                                    ),
                                                  ),
                                                ),
                                                if (_storePrice(product)
                                                    case final String
                                                        price) ...[
                                                  const SizedBox(width: 4),
                                                  Text(
                                                    price,
                                                    maxLines: 1,
                                                    overflow:
                                                        TextOverflow.ellipsis,
                                                    style: const TextStyle(
                                                      color:
                                                          CustomerColors.orange,
                                                      fontWeight:
                                                          FontWeight.w700,
                                                      fontSize: 11,
                                                    ),
                                                  ),
                                                ],
                                              ],
                                            )
                                          : Text(
                                              product['name'] as String,
                                              maxLines: 2,
                                              overflow: TextOverflow.ellipsis,
                                              style: const TextStyle(
                                                fontWeight: FontWeight.w600,
                                                fontSize: 13,
                                              ),
                                            ),
                                    ),
                                  ],
                                ),
                              ),
                              Padding(
                                padding: const EdgeInsets.fromLTRB(8, 0, 8, 8),
                                child: SizedBox(
                                  width: double.infinity,
                                  height: 36,
                                  child: OutlinedButton.icon(
                                    onPressed: widget.storeMode
                                        ? () => widget.onTryStoreProduct?.call(
                                            product,
                                          )
                                        : () => widget.onTryOn(product, null),
                                    icon: const Icon(
                                      Icons.checkroom_outlined,
                                      size: 17,
                                    ),
                                    label: const CustomerText('Try it on'),
                                    style: OutlinedButton.styleFrom(
                                      foregroundColor: CustomerColors.orange,
                                      side: const BorderSide(
                                        color: CustomerColors.orange,
                                      ),
                                      padding: const EdgeInsets.symmetric(
                                        horizontal: 7,
                                      ),
                                      textStyle: const TextStyle(
                                        fontSize: 12,
                                        fontWeight: FontWeight.w600,
                                      ),
                                    ),
                                  ),
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                ],
              );
            },
          ),
        if (widget.storeMode && exp.hasMoreProducts) ...[
          const SizedBox(height: 10),
          SizedBox(
            width: double.infinity,
            child: FilledButton.icon(
              onPressed: exp.productsLoading
                  ? null
                  : widget.onMoreStoreProducts,
              icon: exp.productsLoading
                  ? const SizedBox.square(
                      dimension: 18,
                      child: CircularProgressIndicator(
                        strokeWidth: 2,
                        color: Colors.white,
                      ),
                    )
                  : const Icon(Icons.expand_more_rounded),
              label: CustomerText(
                exp.productsLoading ? 'Loading…' : 'Load more products',
              ),
              style: FilledButton.styleFrom(
                backgroundColor: CustomerColors.orange,
                foregroundColor: Colors.white,
                minimumSize: const Size.fromHeight(48),
              ),
            ),
          ),
        ],
      ],
    );
  }
}

String? _storePrice(Json product) {
  final amount =
      ((product['minimumPriceAmountCents'] ?? product['priceAmountCents'])
              as num?)
          ?.toInt();
  final currency = product['priceCurrency'] as String?;
  if (amount == null || currency == null || currency.trim().isEmpty) {
    return null;
  }
  final price = intl.NumberFormat.simpleCurrency(
    name: currency.toUpperCase(),
  ).format(amount / 100);
  return product['hasVariablePrices'] == true ? 'From $price' : price;
}

String? _storeImageUrl(Json product) =>
    ((product['image'] as Map?)?['url'] as String?)?.trim().isEmpty == true
    ? null
    : (product['image'] as Map?)?['url'] as String?;

class CustomerDemoProductScreen extends StatefulWidget {
  final CustomerExperience experience;
  final Json product;
  final List<Json> products;
  final List<Json> models;
  final Future<Json> Function(Json)? resolveProduct;
  final Widget Function(Json)? productImageBuilder;
  final Widget Function(BuildContext, Json)? productInformationBuilder;
  final String? Function(Json)? productPriceBuilder;
  final Future<List<Json>> Function()? loadMoreProducts;
  final bool Function()? hasMoreProducts;
  final Future<void> Function(Json product, String? modelId) onTryOn;
  final Future<void> Function(Json product, String? modelId) onUploadPerson;
  const CustomerDemoProductScreen({
    super.key,
    required this.experience,
    required this.product,
    this.products = const [],
    this.resolveProduct,
    this.productImageBuilder,
    this.productInformationBuilder,
    this.productPriceBuilder,
    this.loadMoreProducts,
    this.hasMoreProducts,
    required this.models,
    required this.onTryOn,
    required this.onUploadPerson,
  });

  @override
  State<CustomerDemoProductScreen> createState() =>
      _CustomerDemoProductScreenState();
}

class _CustomerDemoProductScreenState extends State<CustomerDemoProductScreen> {
  String? modelId;
  bool busy = false, resolving = false, loadingMore = false;
  String? detailError, moreError;
  int request = 0;
  late final List<Json> _products;
  late final PageController _productController;
  late int _productIndex;

  Json get _product => _products[_productIndex];
  bool get _hasMore =>
      widget.loadMoreProducts != null && widget.hasMoreProducts?.call() == true;
  bool get _ready => !busy && !resolving && detailError == null;

  @override
  void initState() {
    super.initState();
    final products = List<Json>.of(widget.products);
    _productIndex = products.indexWhere(
      (item) => item['id'] == widget.product['id'],
    );
    if (_productIndex < 0) {
      products.insert(0, widget.product);
      _productIndex = 0;
    }
    _products = products;
    _productController = PageController(initialPage: _productIndex);
    if (widget.resolveProduct != null) {
      unawaited(_resolveCurrent());
    } else if (_productIndex >= _products.length - 2 && _hasMore) {
      unawaited(_loadMore());
    }
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    _precacheNeighbours();
  }

  @override
  void dispose() {
    ++request;
    _productController.dispose();
    super.dispose();
  }

  List<Json> _modelsFor(Json product) => widget.models.where((item) {
    final category = product['audience'] ?? product['category'];
    return _modelImages.containsKey(item['id']) &&
        (category != 'WOMEN' && category != 'MEN' ||
            item['category'] == category);
  }).toList();

  void _precacheNeighbours() {
    for (final index in [_productIndex - 1, _productIndex + 1]) {
      if (index < 0 || index >= _products.length) continue;
      final path = _productImages[_products[index]['id']];
      if (path != null) {
        unawaited(precacheImage(AssetImage(path), context, onError: (_, _) {}));
      }
    }
  }

  void _changeProduct(int index) {
    setState(() {
      _productIndex = index;
      if (widget.resolveProduct == null &&
          modelId != null &&
          !_modelsFor(_product).any((model) => model['id'] == modelId)) {
        modelId = null;
      }
    });
    if (widget.resolveProduct != null) {
      unawaited(_resolveCurrent());
    } else if (_productIndex >= _products.length - 2 && _hasMore) {
      unawaited(_loadMore());
    }
    _precacheNeighbours();
  }

  Future<void> _resolveCurrent() async {
    final resolve = widget.resolveProduct;
    if (resolve == null) return;
    final token = ++request, index = _productIndex;
    setState(() {
      resolving = true;
      detailError = null;
    });
    try {
      final product = await resolve(_products[index]);
      if (!mounted || request != token) return;
      setState(() {
        _products[index] = product;
        if (modelId != null &&
            !_modelsFor(product).any((model) => model['id'] == modelId)) {
          modelId = null;
        }
      });
      if (_productIndex >= _products.length - 2 && _hasMore) {
        unawaited(_loadMore());
      }
    } catch (error) {
      if (mounted && request == token) {
        setState(() => detailError = CustomerExperience.message(error));
      }
    } finally {
      if (mounted && request == token) setState(() => resolving = false);
    }
  }

  Future<void> _loadMore() async {
    if (loadingMore || !_hasMore) return;
    setState(() {
      loadingMore = true;
      moreError = null;
    });
    try {
      final products = await widget.loadMoreProducts!();
      if (!mounted) return;
      setState(() {
        final ids = _products.map((product) => product['id']).toSet();
        _products.addAll(products.where((product) => ids.add(product['id'])));
      });
    } catch (error) {
      if (mounted) {
        setState(() => moreError = CustomerExperience.message(error));
      }
    } finally {
      if (mounted) setState(() => loadingMore = false);
    }
  }

  Future<void> _browse(int offset) async {
    final index = _productIndex + offset;
    if (busy || loadingMore || index < 0) return;
    if (index >= _products.length && _hasMore) await _loadMore();
    if (!mounted || index >= _products.length) return;
    if (MediaQuery.disableAnimationsOf(context)) {
      _productController.jumpToPage(index);
    } else {
      unawaited(
        _productController.animateToPage(
          index,
          duration: const Duration(milliseconds: 250),
          curve: Curves.easeOutCubic,
        ),
      );
    }
  }

  Widget _productPager(BuildContext context) {
    final rtl = Directionality.of(context) == TextDirection.rtl;
    final labels = MaterialLocalizations.of(context);
    final numbers = intl.NumberFormat.decimalPattern(
      widget.experience.auth.language,
    );
    return AspectRatio(
      aspectRatio: detailError == null ? .75 : 2,
      child: Stack(
        fit: StackFit.expand,
        children: [
          ClipRRect(
            borderRadius: BorderRadius.circular(18),
            child: PageView.builder(
              key: const ValueKey('demo-product-pager'),
              controller: _productController,
              physics: busy ? const NeverScrollableScrollPhysics() : null,
              itemCount: _products.length,
              onPageChanged: _changeProduct,
              itemBuilder: (context, index) {
                if (index == _productIndex && resolving) {
                  return const Center(child: CircularProgressIndicator());
                }
                if (index == _productIndex && detailError != null) {
                  return const SizedBox();
                }
                final product = _products[index];
                if (widget.productImageBuilder != null) {
                  return widget.productImageBuilder!(product);
                }
                final path = _productImages[product['id']];
                return path == null
                    ? const ColoredBox(
                        color: CustomerColors.tint,
                        child: Icon(Icons.checkroom_outlined, size: 64),
                      )
                    : Image.asset(
                        path,
                        fit: BoxFit.cover,
                        semanticLabel: product['name'] as String,
                      );
              },
            ),
          ),
          if (_products.length > 1 || _hasMore) ...[
            Align(
              alignment: AlignmentDirectional.centerStart,
              child: Padding(
                padding: const EdgeInsets.all(8),
                child: IconButton.filled(
                  key: const ValueKey('demo-product-previous'),
                  tooltip: labels.previousPageTooltip,
                  style: IconButton.styleFrom(
                    backgroundColor: Colors.white.withValues(alpha: .94),
                    foregroundColor: CustomerColors.ink,
                    disabledBackgroundColor: Colors.white.withValues(alpha: .6),
                  ),
                  onPressed: busy || loadingMore || _productIndex == 0
                      ? null
                      : () => _browse(-1),
                  icon: Icon(
                    rtl
                        ? Icons.chevron_right_rounded
                        : Icons.chevron_left_rounded,
                  ),
                ),
              ),
            ),
            Align(
              alignment: AlignmentDirectional.centerEnd,
              child: Padding(
                padding: const EdgeInsets.all(8),
                child: IconButton.filled(
                  key: const ValueKey('demo-product-next'),
                  tooltip: labels.nextPageTooltip,
                  style: IconButton.styleFrom(
                    backgroundColor: Colors.white.withValues(alpha: .94),
                    foregroundColor: CustomerColors.ink,
                    disabledBackgroundColor: Colors.white.withValues(alpha: .6),
                  ),
                  onPressed:
                      busy ||
                          loadingMore ||
                          (_productIndex == _products.length - 1 && !_hasMore)
                      ? null
                      : () => _browse(1),
                  icon: Icon(
                    rtl
                        ? Icons.chevron_left_rounded
                        : Icons.chevron_right_rounded,
                  ),
                ),
              ),
            ),
            Align(
              alignment: Alignment.bottomCenter,
              child: Padding(
                padding: const EdgeInsets.all(12),
                child: DecoratedBox(
                  decoration: BoxDecoration(
                    color: Colors.white.withValues(alpha: .94),
                    borderRadius: BorderRadius.circular(20),
                  ),
                  child: Padding(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 12,
                      vertical: 5,
                    ),
                    child: Semantics(
                      liveRegion: true,
                      child: Text(
                        '${numbers.format(_productIndex + 1)} / ${numbers.format(_products.length)}',
                        key: const ValueKey('demo-product-position'),
                        textDirection: TextDirection.ltr,
                        style: const TextStyle(
                          fontSize: 12,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ),
                  ),
                ),
              ),
            ),
          ],
        ],
      ),
    );
  }

  Future<void> launch({bool upload = false}) async {
    if (!_ready) return;
    _productController.jumpToPage(_productIndex);
    final product = _product;
    final selectedModelId = modelId;
    setState(() => busy = true);
    try {
      if (upload) {
        await widget.onUploadPerson(product, null);
      } else {
        await widget.onTryOn(product, selectedModelId);
      }
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  Future<void> _buy(Uri url) async {
    try {
      if (await launchUrl(url, mode: LaunchMode.externalApplication)) return;
    } catch (_) {
      // Keep the customer on the product screen if no browser can open the link.
    }
    if (mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: CustomerText(
            'Could not open product page. Try again.',
            error: true,
          ),
        ),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final models = _modelsFor(_product);
    final priceText = widget.productPriceBuilder?.call(_product);
    final buyUrl = _productPurchaseUrl(_product['productUrl']);
    return Scaffold(
      appBar: AppBar(
        leading: const CustomerHomeBackButton(),
        title: CustomerText(
          widget.resolveProduct == null ? 'Try it on' : 'Product details',
        ),
        actions: [
          if (widget.resolveProduct != null)
            IconButton(
              tooltip: tr(context, 'Refresh'),
              onPressed: busy || resolving ? null : _resolveCurrent,
              icon: const Icon(Icons.refresh_rounded),
            ),
          ListenableBuilder(
            listenable: widget.experience,
            builder: (context, _) => IconButton(
              tooltip: tr(
                context,
                widget.experience.isGarmentSaved(
                      _product['source'] as String? ?? 'DEMO',
                      _product['id'] as String,
                    )
                    ? 'Remove from saved garments'
                    : 'Save garment',
              ),
              onPressed: !_ready
                  ? null
                  : () async {
                      try {
                        await widget.experience.toggleSavedGarment(
                          _product['source'] as String? ?? 'DEMO',
                          _product['id'] as String,
                          selectedProduct: _product,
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
              icon: Icon(
                widget.experience.isGarmentSaved(
                      _product['source'] as String? ?? 'DEMO',
                      _product['id'] as String,
                    )
                    ? Icons.favorite_rounded
                    : Icons.favorite_border_rounded,
              ),
            ),
          ),
        ],
      ),
      body: ListView(
        key: const ValueKey('demo-product-details'),
        padding: const EdgeInsets.fromLTRB(12, 4, 12, 16),
        children: [
          _productPager(context),
          if (resolving) const LinearProgressIndicator(),
          if (detailError != null) ...[
            CustomerNotice(detailError!, error: true),
            TextButton(
              onPressed: _resolveCurrent,
              child: const CustomerText('Try again'),
            ),
          ],
          if (moreError != null) ...[
            CustomerNotice(moreError!, error: true),
            TextButton(
              onPressed: loadingMore ? null : _loadMore,
              child: const CustomerText('Try again'),
            ),
          ],
          if (loadingMore) const LinearProgressIndicator(),
          if (!resolving && detailError == null) ...[
            const SizedBox(height: 10),
            Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Expanded(
                  child: Text(
                    _product['name'] as String,
                    style: Theme.of(context).textTheme.titleLarge,
                  ),
                ),
                if (priceText != null) ...[
                  const SizedBox(width: 12),
                  Flexible(
                    child: Text(
                      priceText,
                      textAlign: TextAlign.end,
                      textDirection: TextDirection.ltr,
                      style: Theme.of(context).textTheme.titleLarge?.copyWith(
                        color: CustomerColors.orange,
                      ),
                    ),
                  ),
                ],
              ],
            ),
            if (widget.productInformationBuilder != null)
              widget.productInformationBuilder!(context, _product),
            const SizedBox(height: 16),
            CustomerText(
              'Choose a model',
              style: Theme.of(context).textTheme.titleMedium,
            ),
            const SizedBox(height: 8),
            SizedBox(
              height: 150,
              child: ListView.separated(
                key: ValueKey(
                  'demo-models-${_product['audience'] ?? _product['category']}',
                ),
                scrollDirection: Axis.horizontal,
                itemCount: models.length,
                separatorBuilder: (_, _) => const SizedBox(width: 10),
                itemBuilder: (context, index) {
                  final model = models[index], id = model['id'] as String;
                  return InkWell(
                    borderRadius: BorderRadius.circular(14),
                    onTap: busy
                        ? null
                        : () => setState(
                            () => modelId = modelId == id ? null : id,
                          ),
                    child: Container(
                      width: 105,
                      decoration: BoxDecoration(
                        color: Colors.white,
                        borderRadius: BorderRadius.circular(14),
                        border: Border.all(
                          color: modelId == id
                              ? CustomerColors.orange
                              : CustomerColors.line,
                          width: modelId == id ? 2 : 1,
                        ),
                      ),
                      clipBehavior: Clip.antiAlias,
                      child: Column(
                        children: [
                          Expanded(
                            child: Stack(
                              fit: StackFit.expand,
                              children: [
                                Image.asset(
                                  _modelImages[id]!,
                                  fit: BoxFit.cover,
                                  alignment: Alignment.topCenter,
                                ),
                                if (modelId == id)
                                  const Align(
                                    alignment: Alignment.topRight,
                                    child: Padding(
                                      padding: EdgeInsets.all(7),
                                      child: Icon(
                                        Icons.check_circle,
                                        color: CustomerColors.orange,
                                      ),
                                    ),
                                  ),
                              ],
                            ),
                          ),
                          Padding(
                            padding: const EdgeInsets.all(7),
                            child: Text(
                              model['name'] as String,
                              style: const TextStyle(
                                fontWeight: FontWeight.w600,
                                fontSize: 12,
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                  );
                },
              ),
            ),
            const SizedBox(height: 12),
            OutlinedButton.icon(
              onPressed: !_ready ? null : () => launch(upload: true),
              icon: const Icon(Icons.add_a_photo_outlined),
              label: const CustomerText('Upload my photo'),
            ),
          ],
        ],
      ),
      bottomNavigationBar: detailError != null
          ? null
          : SafeArea(
              minimum: const EdgeInsets.fromLTRB(16, 8, 16, 16),
              child: Row(
                children: [
                  if (buyUrl != null) ...[
                    Expanded(
                      flex: 2,
                      child: OutlinedButton.icon(
                        onPressed: !_ready ? null : () => _buy(buyUrl),
                        style: OutlinedButton.styleFrom(
                          foregroundColor: CustomerColors.orange,
                          side: const BorderSide(
                            color: CustomerColors.orange,
                            width: 2,
                          ),
                          minimumSize: const Size(0, 58),
                        ),
                        icon: const Icon(Icons.shopping_bag_outlined),
                        label: const CustomerText('Buy'),
                      ),
                    ),
                    const SizedBox(width: 8),
                  ],
                  Expanded(
                    flex: 3,
                    child: FilledButton.icon(
                      onPressed: !_ready ? null : launch,
                      style: FilledButton.styleFrom(
                        foregroundColor: Colors.white,
                        minimumSize: const Size(0, 58),
                      ),
                      icon: const Icon(Icons.auto_awesome_rounded),
                      label: const CustomerText('Try it on'),
                    ),
                  ),
                ],
              ),
            ),
    );
  }
}

Uri? _productPurchaseUrl(Object? value) {
  if (value is! String) return null;
  final url = Uri.tryParse(value.trim());
  return url != null &&
          url.scheme == 'https' &&
          url.host.isNotEmpty &&
          url.userInfo.isEmpty
      ? url
      : null;
}
