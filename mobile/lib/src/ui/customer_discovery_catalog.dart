import 'package:flutter/rendering.dart' show ScrollCacheExtent;
import '../services/customer_catalog_images.dart';
import '../services/customer_store_links.dart';
import 'dart:async';
import 'package:flutter/material.dart';
import '../experience/customer_discovery.dart';
import '../auth/customer_api.dart';
import '../experience/customer_experience.dart';
import '../l10n/customer_copy.dart';
import 'customer_demo_catalog.dart';
import 'customer_discovery_product.dart';
import 'customer_theme.dart';
import 'customer_store_follow.dart';

/// Shared browsing for Home and an individual Store; no QR/session mutations.
class CustomerDiscoveryCatalog extends StatefulWidget {
  final CustomerExperience experience;
  final String? storeId;
  final Future<Json>? storeDetails;
  final Future<Json> Function()? reloadStore;
  final List<Widget> notices;
  final Future<void> Function(Json product) onTryOn;
  final Future<void> Function(Json product, String? modelId)? onTryStoreModel;
  final Future<void> Function(Json product)? onUploadStorePerson;
  final Future<void> Function(Json product, String? modelId) onTryDemo,
      onUploadPerson;
  const CustomerDiscoveryCatalog({
    super.key,
    required this.experience,
    required this.onTryOn,
    this.onTryStoreModel,
    this.onUploadStorePerson,
    required this.onTryDemo,
    required this.onUploadPerson,
    this.storeId,
    this.storeDetails,
    this.reloadStore,
    this.notices = const [],
  });
  @override
  State<CustomerDiscoveryCatalog> createState() =>
      _CustomerDiscoveryCatalogState();
}

class CustomerDiscoveryStoreScreen extends StatefulWidget {
  final CustomerExperience experience;
  final String storeId, name;
  final Future<void> Function(Json product) onTryOn;
  final Future<void> Function(Json product, String? modelId)? onTryStoreModel;
  final Future<void> Function(Json product)? onUploadStorePerson;
  final Future<void> Function(Json product, String? modelId) onTryDemo,
      onUploadPerson;
  const CustomerDiscoveryStoreScreen({
    super.key,
    required this.experience,
    required this.storeId,
    required this.name,
    required this.onTryOn,
    this.onTryStoreModel,
    this.onUploadStorePerson,
    required this.onTryDemo,
    required this.onUploadPerson,
  });
  @override
  State<CustomerDiscoveryStoreScreen> createState() =>
      _CustomerDiscoveryStoreScreenState();
}

class _CustomerDiscoveryStoreScreenState
    extends State<CustomerDiscoveryStoreScreen>
    with WidgetsBindingObserver {
  late Future<Json> details;
  @override
  void initState() {
    super.initState();
    details = load();
    WidgetsBinding.instance.addObserver(this);
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) reload();
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  Future<Json> load() =>
      widget.experience.auth.authorized('/discovery/stores/${widget.storeId}');
  Future<Json> reload() {
    setState(() => details = load());
    return details;
  }

  Future<void> share(Json store) async {
    try {
      await CustomerStoreLinks.share(widget.storeId, store['name'] as String);
    } catch (error) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: CustomerText(CustomerExperience.message(error))),
        );
      }
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(
      titleSpacing: 0,
      title: FutureBuilder<Json>(
        future: details,
        builder: (context, snapshot) =>
            CustomerBrand(logoUrl: snapshot.data?['logoUrl'] as String?),
      ),
      actions: [
        FutureBuilder<Json>(
          future: details,
          builder: (context, snapshot) => IconButton(
            tooltip: MaterialLocalizations.of(context).shareButtonLabel,
            icon: const Icon(Icons.share_outlined),
            onPressed: snapshot.data == null
                ? null
                : () => share(snapshot.data!),
          ),
        ),
        const SizedBox(width: 8),
      ],
    ),
    body: CustomerDiscoveryCatalog(
      experience: widget.experience,
      storeId: widget.storeId,
      storeDetails: details,
      reloadStore: reload,
      onTryOn: widget.onTryOn,
      onTryStoreModel: widget.onTryStoreModel,
      onUploadStorePerson: widget.onUploadStorePerson,
      onTryDemo: widget.onTryDemo,
      onUploadPerson: widget.onUploadPerson,
    ),
  );
}

class _CustomerDiscoveryCatalogState extends State<CustomerDiscoveryCatalog> {
  late final CustomerDiscovery catalog;
  late Future<Json>? store;
  final search = TextEditingController();
  final scroll = ScrollController();
  Timer? debounce;
  late String preferredAudience;

  String preference() {
    final interests = widget.experience.auth.profile?.interests ?? const [];
    return interests.contains('MEN')
        ? 'MEN'
        : interests.contains('WOMEN')
        ? 'WOMEN'
        : 'ALL';
  }

  void preferencesChanged() {
    if (widget.experience.auth.profile == null) return;
    final next = preference();
    if (next == preferredAudience) return;
    preferredAudience = next;
    filter(next);
  }

  @override
  void initState() {
    super.initState();
    catalog = CustomerDiscovery(
      widget.experience.auth,
      storeId: widget.storeId,
    );
    preferredAudience = preference();
    catalog.audience = preferredAudience;
    widget.experience.auth.addListener(preferencesChanged);
    store =
        widget.storeDetails ?? (widget.storeId == null ? null : loadStore());
    catalog.addListener(preloadImages);
    scroll.addListener(preloadImages);
    unawaited(catalog.load());
  }

  @override
  void didUpdateWidget(CustomerDiscoveryCatalog old) {
    super.didUpdateWidget(old);
    if (old.storeDetails != widget.storeDetails &&
        widget.storeDetails != null) {
      store = widget.storeDetails;
    }
  }

  String? preloadedWindow;
  void preloadImages() {
    if (!mounted || catalog.products.isEmpty) return;
    final width = MediaQuery.sizeOf(context).width;
    final rowHeight = ((width - 30) / 2) / .75 + 116;
    final offset = scroll.hasClients ? scroll.offset : 0.0;
    final row = ((offset - 200).clamp(0, double.infinity) / rowHeight).floor();
    final start = (row * 2).clamp(0, catalog.products.length);
    final signature =
        '${catalog.products.first['id']}:$start:${catalog.products.length}';
    if (signature == preloadedWindow) return;
    preloadedWindow = signature;
    for (final product in catalog.products.skip(start).take(8)) {
      unawaited(CustomerCatalogImages.instance.prefetch(product));
    }
  }

  Future<Json> loadStore() =>
      widget.experience.auth.authorized('/discovery/stores/${widget.storeId}');
  Future<void> refresh() async {
    debounce?.cancel();
    if (widget.storeId != null) {
      setState(() => store = widget.reloadStore?.call() ?? loadStore());
    }
    await Future.wait([
      catalog.load(search: search.text),
      widget.experience.refresh(),
      widget.experience.loadFollowing(),
    ]);
  }

  void filter(String value) {
    debounce?.cancel();
    unawaited(catalog.load(audience: value, search: search.text));
  }

  @override
  void dispose() {
    debounce?.cancel();
    widget.experience.auth.removeListener(preferencesChanged);
    catalog.removeListener(preloadImages);
    scroll.removeListener(preloadImages);
    catalog.dispose();
    search.dispose();
    scroll.dispose();
    super.dispose();
  }

  void openStore(Json value) => Navigator.push<void>(
    context,
    MaterialPageRoute(
      builder: (_) => CustomerDiscoveryStoreScreen(
        name: value['name'] as String,
        experience: widget.experience,
        storeId: value['id'] as String,
        onTryOn: widget.onTryOn,
        onTryStoreModel: widget.onTryStoreModel,
        onUploadStorePerson: widget.onUploadStorePerson,
        onTryDemo: widget.onTryDemo,
        onUploadPerson: widget.onUploadPerson,
      ),
    ),
  );
  Future<List<Json>> moreProducts() async {
    await catalog.load(more: true);
    if (catalog.error != null) {
      throw CustomerApiException(
        'CUSTOMER_CATALOG_UNAVAILABLE',
        catalog.error!,
      );
    }
    return List<Json>.of(catalog.products);
  }

  void openProduct(Json product) {
    if (product['source'] == 'DEMO') {
      Json asDemo(Json p) => {...p, 'category': p['audience']};
      Navigator.push<void>(
        context,
        MaterialPageRoute(
          builder: (_) => ListenableBuilder(
            listenable: widget.experience,
            builder: (context, _) => CustomerDemoProductScreen(
              experience: widget.experience,
              product: asDemo(product),
              products: catalog.products.map(asDemo).toList(),
              models: widget.experience.demoModels,
              onTryOn: widget.onTryDemo,
              onUploadPerson: widget.onUploadPerson,
              hasMoreProducts: () => catalog.nextCursor != null,
              loadMoreProducts: () async =>
                  (await moreProducts()).map(asDemo).toList(),
            ),
          ),
        ),
      );
      return;
    }
    Navigator.push<void>(
      context,
      MaterialPageRoute(
        builder: (_) => CustomerDiscoveryProductScreen(
          experience: widget.experience,
          productId: product['id'] as String,
          onTryOn: widget.onTryOn,
          onTryOnWithModel: widget.onTryStoreModel,
          onUploadPerson: widget.onUploadStorePerson,
          products: List<Json>.of(catalog.products),
          hasMoreProducts: () => catalog.nextCursor != null,
          loadMoreProducts: moreProducts,
          onStore: openStore,
        ),
      ),
    );
  }

  Widget header() => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      ...widget.notices,
      if (store != null)
        FutureBuilder<Json>(
          future: store,
          builder: (context, snapshot) {
            return Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                if (snapshot.data != null)
                  Row(
                    children: [
                      Expanded(
                        child: Text(
                          snapshot.data!['name'] as String,
                          style: Theme.of(context).textTheme.headlineMedium,
                        ),
                      ),
                      const SizedBox(width: 8),
                      Flexible(
                        child: Align(
                          alignment: AlignmentDirectional.centerEnd,
                          child: CustomerStoreFollowButton(
                            experience: widget.experience,
                            storeId: widget.storeId!,
                          ),
                        ),
                      ),
                    ],
                  ),
              ],
            );
          },
        )
      else
        CustomerText(
          catalog.source == 'DEMO' && catalog.loaded
              ? 'SelfX Samples'
              : 'Explore outfits',
          style: Theme.of(context).textTheme.headlineMedium,
        ),
      const SizedBox(height: 16),
      Row(
        children: [
          Expanded(
            child: TextField(
              controller: search,
              maxLength: 120,
              decoration: InputDecoration(
                hintText: tr(context, 'Search outfits'),
                prefixIcon: const Icon(Icons.search_rounded),
                counterText: '',
              ),
              onChanged: (_) {
                debounce?.cancel();
                debounce = Timer(
                  const Duration(milliseconds: 350),
                  () => catalog.load(search: search.text),
                );
              },
            ),
          ),
          PopupMenuButton<String>(
            tooltip: tr(context, 'Sort products'),
            initialValue: catalog.sort,
            onSelected: (value) {
              debounce?.cancel();
              unawaited(catalog.load(sort: value, search: search.text));
            },
            itemBuilder: (_) => const [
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
            icon: const Icon(Icons.tune_rounded),
          ),
        ],
      ),
      const SizedBox(height: 12),
      Row(
        children: [
          for (final value in ['ALL', 'WOMEN', 'MEN'])
            Expanded(
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: 3),
                child: ChoiceChip(
                  label: SizedBox(
                    width: double.infinity,
                    child: CustomerText(switch (value) {
                      'ALL' => 'All',
                      'MEN' => 'Men',
                      _ => 'Women',
                    }, textAlign: TextAlign.center),
                  ),
                  selected: catalog.audience == value,
                  onSelected: (_) => filter(value),
                  showCheckmark: false,
                ),
              ),
            ),
        ],
      ),
      const SizedBox(height: 18),
    ],
  );
  Widget card(Json product) => Material(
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
          onTap: () => openProduct(product),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              AspectRatio(
                aspectRatio: .75,
                child: CustomerDiscoveryImage(product: product),
              ),
              Padding(
                padding: const EdgeInsets.fromLTRB(8, 4, 4, 4),
                child: Row(
                  children: [
                    Expanded(
                      child: Text(
                        product['name'] as String,
                        maxLines: 2,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(
                          fontSize: 12,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ),
                    const SizedBox(width: 4),
                    Material(
                      color: CustomerColors.tint,
                      shape: const CircleBorder(),
                      child: CustomerDiscoveryFavourite(
                        experience: widget.experience,
                        product: product,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
        Padding(
          padding: const EdgeInsets.fromLTRB(8, 0, 8, 8),
          child: OutlinedButton.icon(
            style: OutlinedButton.styleFrom(
              foregroundColor: CustomerColors.orange,
              side: const BorderSide(color: CustomerColors.orange),
              minimumSize: const Size(0, 36),
              padding: const EdgeInsets.symmetric(horizontal: 7),
              textStyle: Theme.of(context).textTheme.labelLarge?.copyWith(
                fontSize: 12,
                fontWeight: FontWeight.w600,
              ),
            ),
            icon: const Icon(Icons.checkroom_outlined, size: 17),
            onPressed: product['tryOnAvailable'] != true
                ? null
                : () => product['source'] == 'DEMO'
                      ? widget.onTryDemo({
                          ...product,
                          'category': product['audience'],
                        }, null)
                      : widget.onTryOn(product),
            label: const CustomerText('Try it on'),
          ),
        ),
      ],
    ),
  );
  @override
  Widget build(BuildContext context) => AnimatedBuilder(
    animation: catalog,
    builder: (context, _) => RefreshIndicator(
      onRefresh: refresh,
      child: CustomScrollView(
        scrollCacheExtent: const ScrollCacheExtent.pixels(650),
        controller: scroll,
        physics: const AlwaysScrollableScrollPhysics(),
        slivers: [
          SliverPadding(
            padding: const EdgeInsets.fromLTRB(12, 8, 12, 0),
            sliver: SliverToBoxAdapter(child: header()),
          ),
          if (catalog.loading && catalog.products.isEmpty)
            const SliverToBoxAdapter(
              child: Padding(
                padding: EdgeInsets.all(32),
                child: Center(child: CircularProgressIndicator()),
              ),
            ),
          if (catalog.error != null)
            SliverToBoxAdapter(
              child: Padding(
                padding: const EdgeInsets.all(20),
                child: Column(
                  children: [
                    CustomerText(catalog.error!),
                    TextButton(
                      onPressed: () => catalog.load(search: search.text),
                      child: const CustomerText('Try again'),
                    ),
                  ],
                ),
              ),
            ),
          if (catalog.loaded &&
              !catalog.loading &&
              catalog.error == null &&
              catalog.products.isEmpty)
            const SliverToBoxAdapter(
              child: Padding(
                padding: EdgeInsets.all(24),
                child: CustomerText('No outfits match your search.'),
              ),
            ),
          SliverPadding(
            padding: const EdgeInsets.symmetric(horizontal: 10),
            sliver: SliverList.builder(
              itemCount: (catalog.products.length / 2).ceil(),
              itemBuilder: (context, row) {
                final index = row * 2;
                return Padding(
                  padding: const EdgeInsets.only(bottom: 10),
                  child: Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Expanded(child: card(catalog.products[index])),
                      const SizedBox(width: 8),
                      Expanded(
                        child: index + 1 < catalog.products.length
                            ? card(catalog.products[index + 1])
                            : const SizedBox(),
                      ),
                    ],
                  ),
                );
              },
            ),
          ),
          if (catalog.nextCursor != null)
            SliverToBoxAdapter(
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: OutlinedButton(
                  onPressed: catalog.loading
                      ? null
                      : () => catalog.load(more: true),
                  child: CustomerText(
                    catalog.loading ? 'Loading…' : 'Load more products',
                  ),
                ),
              ),
            ),
          SliverToBoxAdapter(
            child: SizedBox(height: 24 + MediaQuery.paddingOf(context).bottom),
          ),
        ],
      ),
    ),
  );
}
