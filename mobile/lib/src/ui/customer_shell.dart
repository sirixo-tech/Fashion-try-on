import '../services/customer_store_links.dart';
import 'customer_credit_badge.dart';
import '../l10n/customer_copy.dart';
import 'dart:async';
import '../services/customer_push.dart';
import 'customer_service_screens.dart';
import 'customer_about_screen.dart';
import 'customer_profile_screen.dart';
import 'customer_avatar_screen.dart';
import 'customer_discovery_catalog.dart';
import 'customer_discovery_product.dart';
import 'customer_quick_tryon.dart';
import 'customer_language_menu.dart';
import '../services/customer_profile_photo.dart';
import 'package:flutter/material.dart';
import 'package:intl/intl.dart' as intl;
import 'package:url_launcher/url_launcher.dart';
import '../auth/customer_api.dart';
import '../auth/customer_controller.dart';
import '../experience/customer_experience.dart';
import '../experience/customer_media.dart';
import 'customer_experience_screens.dart';
import 'customer_theme.dart';
import 'customer_skeleton.dart';
import '../l10n/customer_language.dart';
import '../l10n/customer_language_screen.dart';
import 'customer_home_back.dart';

class CustomerShell extends StatefulWidget {
  final CustomerController controller;
  final CustomerPhotoPicker? picker;
  const CustomerShell({super.key, required this.controller, this.picker});
  @override
  State<CustomerShell> createState() => _CustomerShellState();
}

class _CustomerShellState extends State<CustomerShell>
    with WidgetsBindingObserver {
  late final CustomerExperience experience;
  late final CustomerProfilePhoto profilePhoto;
  late final CustomerPushRegistration pushRegistration;
  late final CustomerPhotoPicker picker;
  int tab = 0;
  bool busy = false, selectingStoreProduct = false;
  bool studioPreparing = false;
  String? studioSetupError;
  Future<void> Function()? retryStudioSetup;
  CustomerController get auth => widget.controller;
  @override
  void initState() {
    super.initState();
    experience = CustomerExperience(auth);
    profilePhoto = CustomerProfilePhoto(auth);
    pushRegistration = CustomerPushRegistration(
      auth,
      NativeCustomerPush(),
      onMessage: showUpdateNotice,
      onOpened: (data) {
        if (mounted && data['notificationId'] is String) {
          unawaited(openNotification(data['notificationId'] as String));
        }
      },
    );
    unawaited(restorePhoneAlerts());
    picker = widget.picker ?? NativeCustomerPhotoPicker();
    unawaited(experience.refresh());
    unawaited(experience.loadDemoCatalog());
    unawaited(experience.loadSavedGarments().catchError((Object _) {}));
    unawaited(experience.loadFollowing());
    unawaited(preloadRecentLooks());
    unawaited(picker.discardLost());
    WidgetsBinding.instance.addObserver(this);
    CustomerStoreLinks.pending.addListener(openPendingStore);
    WidgetsBinding.instance.addPostFrameCallback((_) => openPendingStore());
  }

  void openPendingStore() {
    if (!mounted || auth.stage != CustomerStage.ready) return;
    final id = CustomerStoreLinks.pending.value;
    if (id == null) return;
    CustomerStoreLinks.pending.value = null;
    unawaited(openLaunchTarget({'type': 'STORE', 'storeId': id}));
  }

  void showHome() {
    if (mounted && tab != 0) setState(() => tab = 0);
  }

  Future<void> preloadRecentLooks() async {
    try {
      await experience.loadSaved();
      await experience.preloadRecentLookImages();
    } catch (_) {
      // The My Looks screen retains its normal loading and retry behavior.
    }
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) {
      experience.resume();
      unawaited(experience.loadFollowing());
      unawaited(experience.loadSavedGarments().catchError((Object _) {}));
      if (tab == 3) unawaited(profilePhoto.load());
    } else {
      experience.pause();
    }
  }

  @override
  void dispose() {
    CustomerStoreLinks.pending.removeListener(openPendingStore);
    WidgetsBinding.instance.removeObserver(this);
    experience.dispose();
    profilePhoto.dispose();
    unawaited(pushRegistration.dispose());
    PaintingBinding.instance.imageCache.clear();
    PaintingBinding.instance.imageCache.clearLiveImages();
    super.dispose();
  }

  Future<void> run(Future<void> Function() action) async {
    if (busy) return;
    setState(() => busy = true);
    try {
      await action();
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: CustomerText(CustomerExperience.message(e))),
        );
      }
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  Future<void> notifications() => Navigator.push<void>(
    context,
    MaterialPageRoute(
      builder: (_) => CustomerNotificationsScreen(
        auth: auth,
        experience: experience,
        registration: pushRegistration,
        onOpenLaunch: openLaunchTarget,
      ),
    ),
  );
  Future<void> restorePhoneAlerts() async {
    if (auth.profile?.notifications != true) return;
    try {
      await pushRegistration.enable(
        requestPermission: false,
        onNotification: () {},
      );
    } catch (_) {
      /* Inbox remains available when phone alerts are unavailable. */
    }
  }

  Future<void> openNotification(String id) async {
    try {
      await openCustomerNotification(
        context,
        experience,
        id,
        onLaunch: openLaunchTarget,
      );
    } catch (error) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: CustomerText(CustomerExperience.message(error))),
        );
      }
    }
  }

  Future<void> openLaunchTarget(Json target) async {
    if (!mounted) return;
    if (target['type'] == 'PRODUCT') {
      await Navigator.push<void>(
        context,
        MaterialPageRoute(
          builder: (_) => CustomerDiscoveryProductScreen(
            experience: experience,
            productId: target['productId'] as String,
            onTryOn: discoveryProduct,
            onTryOnWithModel: (product, model) => discoveryProduct(
              product,
              modelId: model,
              useModelSelection: true,
            ),
            onUploadPerson: (product) =>
                discoveryProduct(product, uploadPerson: true),
            onStore: (store) => unawaited(
              openLaunchTarget({
                'type': 'STORE',
                'storeId': store['id'],
                'storeName': store['name'],
              }),
            ),
          ),
        ),
      );
    } else if (target['type'] == 'STORE') {
      await Navigator.push<void>(
        context,
        MaterialPageRoute(
          builder: (_) => CustomerDiscoveryStoreScreen(
            experience: experience,
            storeId: target['storeId'] as String,
            name: target['storeName'] as String? ?? 'SelfX',
            onTryOn: discoveryProduct,
            onTryStoreModel: (product, model) => discoveryProduct(
              product,
              modelId: model,
              useModelSelection: true,
            ),
            onUploadStorePerson: (product) =>
                discoveryProduct(product, uploadPerson: true),
            onTryDemo: discoveryDemo,
            onUploadPerson: (product, model) =>
                discoveryDemo(product, model, uploadPerson: true),
          ),
        ),
      );
    }
  }

  void showUpdateNotice(Json data) {
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: CustomerText(
          data['kind'] == 'STORE_LAUNCH'
              ? 'New Store update'
              : 'Your look is ready.',
        ),
        action: SnackBarAction(
          label: tr(context, 'View'),
          onPressed: () => data['notificationId'] is String
              ? openNotification(data['notificationId'] as String)
              : notifications(),
        ),
      ),
    );
  }

  Future<void> unavailable(String title, String message) =>
      customerInfo(context, title, message);
  Future<void> plans() => Navigator.push<void>(
    context,
    MaterialPageRoute(
      builder: (_) => CustomerPlansScreen(experience: experience),
    ),
  );
  Future<void> scanStore() => run(() async {
    final scan = await Navigator.push<CustomerScanResult>(
      context,
      MaterialPageRoute(builder: (_) => const CustomerStoreScanner()),
    );
    if (scan == null) return;
    if (scan.kind == CustomerScanKind.storeQr) {
      await experience.joinStore(scan.value);
      if (mounted) setState(() => tab = 0);
      return;
    }
    Json result;
    try {
      result = await experience.lookupProductByBarcode(scan.value);
    } on CustomerApiException catch (error) {
      if (!mounted) return;
      final notFound = error.code == 'CUSTOMER_PRODUCT_NOT_FOUND';
      await customerInfo(
        context,
        notFound ? 'Product not found' : 'Product lookup unavailable',
        notFound
            ? 'No active SelfX Store product was found for this barcode.'
            : error.message,
      );
      return;
    }
    if (!mounted) return;
    final price = result['price'] as Map<String, dynamic>?;
    final amountCents = (price?['amountCents'] as num?)?.toInt();
    final currency = price?['currency'] as String?;
    final priceText = amountCents == null || currency == null
        ? tr(context, 'Price unavailable')
        : intl.NumberFormat.simpleCurrency(
            name: currency.toUpperCase(),
          ).format(amountCents / 100);
    final tryOn = await showModalBottomSheet<bool>(
      context: context,
      isScrollControlled: true,
      useSafeArea: true,
      showDragHandle: true,
      builder: (_) => CustomerScannedProductSheet(
        experience: experience,
        result: result,
        priceText: priceText,
      ),
    );
    if (tryOn == true) await tryScannedProduct(result);
  });
  Future<void> tryScannedProduct(Json result) async {
    if (experience.busy ||
        experience.generating ||
        experience.hasUncertainRequest) {
      await customerInfo(
        context,
        'Try-On in progress',
        'Finish or check your current Try-On before starting another one.',
      );
      return;
    }
    final product = result['product'] as Json? ?? {};
    if (product['tryOnAvailable'] != true) {
      await customerInfo(
        context,
        'Try-On unavailable',
        'This product is currently unavailable for Try-On.',
      );
      return;
    }
    final store = result['store'] as Json? ?? {};
    final targetStoreId = store['id'] as String?;
    if (targetStoreId == null) {
      await customerInfo(
        context,
        'Try-On unavailable',
        'This Store product cannot be started right now. Please scan it again.',
      );
      return;
    }
    final hasMatchingStoreVisit = experience.hasActiveStoreVisitFor(
      targetStoreId,
    );
    final hasPersonalCredit = (experience.remaining ?? 0) > 0;
    final sessionStoreId = (experience.session?['store'] as Map?)?['id'];
    if (hasMatchingStoreVisit &&
        experience.storeSponsoredSession &&
        sessionStoreId == targetStoreId &&
        experience.session != null &&
        experience.run?['status'] != 'COMPLETED' &&
        experience.run?['status'] != 'FAILED') {
      experience.chooseStoreProduct(product);
      if (mounted) setState(() => tab = 1);
      return;
    }
    if (!hasMatchingStoreVisit) {
      final shouldContinue = await showDialog<bool>(
        context: context,
        builder: (context) => AlertDialog(
          title: CustomerText(
            hasPersonalCredit
                ? 'Use a personal credit?'
                : 'Personal credit unavailable',
          ),
          content: CustomerText(
            hasPersonalCredit
                ? 'No active visit to ${store['name']} is linked to this product. You can continue with one personal credit; scanning the Store QR is optional.${experience.session != null ? ' Your current Try-On session will be replaced.' : ''}'
                : 'No active visit to ${store['name']} is linked to this product, and you have no personal credits available. Add credits or scan the Store QR while visiting the Store.',
          ),
          actions: [
            CustomerSecondaryButton(
              onPressed: () => Navigator.pop(context, false),
              child: const CustomerText('Cancel'),
            ),
            FilledButton(
              onPressed: () => Navigator.pop(context, true),
              child: CustomerText(
                hasPersonalCredit ? 'Use personal credit' : 'View plans',
              ),
            ),
          ],
        ),
      );
      if (shouldContinue != true || !mounted) return;
      if (!hasPersonalCredit) {
        await Navigator.push<void>(
          context,
          MaterialPageRoute(
            builder: (_) => CustomerPlansScreen(experience: experience),
          ),
        );
        return;
      }
      if (experience.storeMode) {
        await experience.leaveStore();
        if (!mounted) return;
      }
    }
    final ready = await prepareCustomerStudio(
      context,
      experience,
      product: product,
      demoModelId: experience.demoModelId,
      storeSponsored: hasMatchingStoreVisit,
    );
    if (!ready || !mounted) return;
    setState(() => tab = 1);
  }

  Future<void> studio({
    Json? product,
    Json? demoProduct,
    String? demoModelId,
    bool? storeSponsored,
    bool uploadPerson = false,
    Json? wardrobeItem,
    bool returnToCaller = true,
  }) => run(() async {
    if (wardrobeItem != null && experience.storeProductMode) {
      await customerInfo(
        context,
        'Wardrobe',
        'Leave Store mode to try on your own clothes.',
      );
      return;
    }
    final useStoreVisit =
        storeSponsored ?? (product != null && experience.storeMode);
    final canPrepareImmediately =
        experience.available &&
        !experience.generating &&
        !experience.hasUncertainRequest &&
        (useStoreVisit
            ? experience.hasActiveStoreVisit
            : (experience.remaining ?? 0) > 0);
    if (canPrepareImmediately) {
      if (returnToCaller && Navigator.canPop(context)) {
        Navigator.pop(context);
      }
      setState(() {
        tab = 1;
        studioPreparing = true;
        studioSetupError = null;
      });
      retryStudioSetup = () => studio(
        product: product,
        demoProduct: demoProduct,
        demoModelId: demoModelId,
        storeSponsored: storeSponsored,
        uploadPerson: uploadPerson,
        wardrobeItem: wardrobeItem,
        returnToCaller: false,
      );
    }
    final navigatedToStudio = canPrepareImmediately;
    var ready = false;
    try {
      if (product != null && storeSponsored == false && experience.storeMode) {
        await experience.leaveStore();
        if (!mounted) return;
      }
      ready = await prepareCustomerStudio(
        context,
        experience,
        product: product,
        demoProduct: demoProduct,
        demoModelId: demoModelId ?? experience.demoModelId,
        storeSponsored: storeSponsored,
      );
    } catch (error) {
      if (!navigatedToStudio || !mounted) rethrow;
      setState(() => studioSetupError = CustomerExperience.message(error));
    } finally {
      if (navigatedToStudio && mounted) {
        setState(() => studioPreparing = false);
      }
    }
    if (!ready || !mounted) return;
    if (!navigatedToStudio) {
      if (Navigator.canPop(context)) Navigator.pop(context);
      setState(() => tab = 1);
    } else {
      setState(() => studioSetupError = null);
    }
    if (wardrobeItem != null) {
      await experience.chooseWardrobe(wardrobeItem['id'] as String);
    }
    if (!mounted) return;
    if (uploadPerson && mounted) {
      final photo = await picker.pick(CustomerPhotoSource.gallery);
      if (photo != null && mounted) {
        await experience.upload('PERSON', photo.bytes, photo.mime);
      }
    }
  });
  Future<void> storeProduct(Json selected) async {
    if (!selectingStoreProduct) {
      await studio(product: selected);
      return;
    }
    await run(() async {
      if (experience.session == null ||
          experience.run?['status'] == 'COMPLETED' ||
          experience.run?['status'] == 'FAILED') {
        if (!await prepareCustomerStudio(
          context,
          experience,
          product: selected,
          demoModelId: experience.demoModelId,
        )) {
          return;
        }
      } else {
        experience.chooseStoreProduct(selected);
      }
      if (mounted) {
        setState(() {
          tab = 1;
          selectingStoreProduct = false;
        });
      }
    });
  }

  Future<void> discoveryProduct(
    Json selected, {
    String? modelId,
    bool useModelSelection = false,
    bool uploadPerson = false,
  }) => run(() async {
    final current = await auth.authorized(
      '/discovery/products/${Uri.encodeComponent(selected['id'] as String)}',
    );
    if (!mounted) return;
    if (current['tryOnAvailable'] != true) {
      await customerInfo(
        context,
        'Try-On unavailable',
        'This product is currently unavailable for Try-On.',
      );
      return;
    }
    Navigator.of(context).popUntil((route) => route.isFirst);
    // Discovery always uses personal credits, independently of QR visits.
    await prepareDiscoveryStudio(
      current,
      modelId: modelId,
      useModelSelection: useModelSelection,
      uploadPerson: uploadPerson,
    );
  });

  Future<void> prepareDiscoveryStudio(
    Json product, {
    String? modelId,
    bool useModelSelection = false,
    bool uploadPerson = false,
  }) async {
    final ready = await prepareCustomerStudio(
      context,
      experience,
      product: product,
      demoModelId: uploadPerson
          ? null
          : useModelSelection
          ? modelId
          : experience.demoModelId,
      storeSponsored: false,
    );
    if (!ready || !mounted) return;
    setState(() => tab = 1);
    if (uploadPerson) {
      final sessionId = experience.session?['id'];
      final photo = await picker.pick(CustomerPhotoSource.gallery);
      if (photo != null &&
          mounted &&
          sessionId != null &&
          experience.session?['id'] == sessionId) {
        await experience.upload('PERSON', photo.bytes, photo.mime);
      }
    }
  }

  Future<void> discoveryDemo(
    Json product,
    String? modelId, {
    bool uploadPerson = false,
  }) async {
    Navigator.of(context).popUntil((route) => route.isFirst);
    await studio(
      demoProduct: product,
      demoModelId: modelId,
      storeSponsored: false,
      uploadPerson: uploadPerson,
    );
  }

  Future<void> erasePhotos() => run(() async {
    final yes = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: const CustomerText('Delete all photos?'),
        content: const CustomerText(
          'Your uploaded photos and generated looks will be removed. This also ends active Try-Ons and Store sessions. Used trial credits are not reset.',
        ),
        actions: [
          CustomerSecondaryButton(
            onPressed: () => Navigator.pop(context, false),
            child: const CustomerText('Cancel'),
          ),
          TextButton(
            onPressed: () => Navigator.pop(context, true),
            child: const CustomerText('Delete photos'),
          ),
        ],
      ),
    );
    if (yes == true) {
      await experience.erasePhotos();
      profilePhoto.clear();
      PaintingBinding.instance.imageCache.clear();
      PaintingBinding.instance.imageCache.clearLiveImages();
    }
  });
  @override
  Widget build(BuildContext context) => PopScope(
    canPop: tab == 0,
    onPopInvokedWithResult: (didPop, _) {
      if (!didPop) showHome();
    },
    child: buildShell(context),
  );

  Widget buildShell(BuildContext context) => ListenableBuilder(
    listenable: experience,
    builder: (context, _) => Scaffold(
      body: SafeArea(
        bottom: false,
        child: Column(
          children: [
            if (tab == 0)
              Padding(
                padding: const EdgeInsets.fromLTRB(20, 14, 12, 12),
                child: Row(
                  children: [
                    const Expanded(
                      child: Align(
                        alignment: AlignmentDirectional.centerStart,
                        child: FittedBox(
                          fit: BoxFit.scaleDown,
                          child: CustomerBrand(compact: true),
                        ),
                      ),
                    ),
                    const SizedBox(width: 8),
                    IconButton(
                      tooltip: tr(context, 'Scan Store QR or product barcode'),
                      onPressed: busy ? null : scanStore,
                      icon: const Icon(Icons.qr_code_scanner_rounded, size: 24),
                    ),
                    CustomerLanguageMenu(auth: auth),
                    CustomerCreditBadge(
                      remaining: experience.remaining,
                      onTap: plans,
                      buttonKey: const ValueKey('header-credits'),
                    ),
                  ],
                ),
              ),
            Expanded(
              child: IndexedStack(
                index: tab,
                children: [
                  home(context),
                  CustomerQuickTryOn(
                    experience: experience,
                    picker: picker,
                    preparingSession: studioPreparing,
                    sessionSetupError: studioSetupError,
                    onRetrySessionSetup: retryStudioSetup,
                    onViewSaved: () {
                      setState(() => tab = 2);
                      unawaited(run(experience.loadSaved));
                    },
                    onChooseProduct: () => setState(() {
                      selectingStoreProduct = true;
                      tab = 0;
                    }),
                  ),
                  CustomerSavedScreen(
                    experience: experience,
                    onTryOnWardrobe: (item) => studio(wardrobeItem: item),
                    onHome: () => setState(() => tab = 0),
                    onPlans: plans,
                    onTryOnGarment: (item, store) => store
                        ? discoveryProduct(item)
                        : discoveryDemo(item, null),
                  ),
                  auth.profileLoading
                      ? const CustomerContentSkeleton(
                          layout: CustomerSkeletonLayout.account,
                        )
                      : account(context),
                ],
              ),
            ),
          ],
        ),
      ),
      bottomNavigationBar: SafeArea(
        top: false,
        minimum: const EdgeInsets.fromLTRB(20, 8, 20, 14),
        child: Container(
          padding: const EdgeInsets.all(6),
          decoration: BoxDecoration(
            color: Colors.white.withValues(alpha: .95),
            borderRadius: BorderRadius.circular(40),
            border: Border.all(color: CustomerColors.line),
            boxShadow: const [
              BoxShadow(
                color: Color(0x08000000),
                blurRadius: 30,
                offset: Offset(0, 4),
              ),
            ],
          ),
          child: Row(
            children: [
              nav('Home', Icons.home_outlined, Icons.home_rounded, 0),
              nav(
                'Try-On',
                Icons.checkroom_outlined,
                Icons.checkroom_rounded,
                1,
              ),
              nav(
                'My Looks',
                Icons.bookmarks_outlined,
                Icons.bookmarks_rounded,
                2,
              ),
              nav('Me', Icons.person_outline_rounded, Icons.person_rounded, 3),
            ],
          ),
        ),
      ),
    ),
  );
  Widget nav(
    String label,
    IconData icon,
    IconData selectedIcon,
    int value,
  ) => Expanded(
    child: Semantics(
      selected: tab == value,
      button: true,
      child: InkWell(
        borderRadius: BorderRadius.circular(32),
        onTap: () {
          setState(() {
            tab = value;
            if (value != 0) selectingStoreProduct = false;
          });
          if (value == 1 && experience.session == null && !experience.loading) {
            unawaited(
              run(() async {
                await prepareCustomerStudio(context, experience);
              }),
            );
          }
          if (value == 2) {
            unawaited(
              run(() async {
                await Future.wait([
                  experience.loadSaved(),
                  experience.loadSavedGarments(),
                ]);
              }),
            );
          }
          if (value == 3) unawaited(profilePhoto.load());
        },
        child: AnimatedContainer(
          duration: MediaQuery.disableAnimationsOf(context)
              ? Duration.zero
              : const Duration(milliseconds: 200),
          padding: const EdgeInsets.symmetric(vertical: 12),
          decoration: BoxDecoration(
            color: tab == value ? CustomerColors.tint : Colors.transparent,
            borderRadius: BorderRadius.circular(32),
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(
                tab == value ? selectedIcon : icon,
                size: 24,
                color: tab == value
                    ? const Color(0xFFA7490C)
                    : CustomerColors.muted,
              ),
              const SizedBox(height: 4),
              CustomerText(
                label,
                style: TextStyle(
                  fontSize: 11,
                  fontWeight: tab == value ? FontWeight.w700 : FontWeight.w500,
                  color: tab == value
                      ? const Color(0xFFA7490C)
                      : CustomerColors.muted,
                ),
              ),
            ],
          ),
        ),
      ),
    ),
  );
  Widget home(BuildContext context) {
    if (experience.loading) {
      return const CustomerContentSkeleton(layout: CustomerSkeletonLayout.home);
    }
    if (experience.storeMode) {
      return CustomerStoreCatalog(
        experience: experience,
        onTryOn: storeProduct,
        onLeave: () => run(() async {
          selectingStoreProduct = false;
          await experience.leaveStore();
        }),
        onRefresh: () => run(experience.loadProducts),
        onMore: () => run(() => experience.loadProducts(more: true)),
      );
    }
    return CustomerDiscoveryCatalog(
      experience: experience,
      onTryOn: discoveryProduct,
      onTryStoreModel: (product, model) =>
          discoveryProduct(product, modelId: model, useModelSelection: true),
      onUploadStorePerson: (product) =>
          discoveryProduct(product, uploadPerson: true),
      onTryDemo: discoveryDemo,
      onUploadPerson: (product, modelId) =>
          discoveryDemo(product, modelId, uploadPerson: true),
      notices: [
        if (experience.error != null) ...[
          CustomerNotice(experience.error!, error: true),
          TextButton(
            onPressed: experience.refresh,
            child: const CustomerText('Refresh Home'),
          ),
        ],
        if (experience.generating || experience.hasUncertainRequest) ...[
          CustomerNotice(
            experience.generating
                ? 'Your look is being created. Open your fitting room to see its progress.'
                : 'Check your last request before starting a new Try-On.',
          ),
          const SizedBox(height: 16),
        ],
      ],
    );
  }

  Widget account(BuildContext context) => ListView(
    primary: false,
    padding: const EdgeInsets.fromLTRB(24, 8, 24, 24),
    children: [
      CustomerText(
        'A space that’s yours.',
        style: Theme.of(context).textTheme.headlineLarge,
      ),
      const SizedBox(height: 24),
      Material(
        color: Colors.white,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(22),
          side: const BorderSide(color: CustomerColors.line),
        ),
        clipBehavior: Clip.antiAlias,
        child: ListTile(
          key: const ValueKey('account-profile'),
          contentPadding: const EdgeInsets.symmetric(
            horizontal: 18,
            vertical: 14,
          ),
          leading: CustomerAvatar(
            photo: profilePhoto,
            name: auth.profile?.displayName ?? '',
            radius: 27,
          ),
          title: Text(
            auth.profile?.displayName ?? '',
            style: Theme.of(context).textTheme.titleLarge,
          ),
          subtitle: const CustomerText('Profile'),
          trailing: const Icon(Icons.chevron_right_rounded),
          onTap: openProfile,
        ),
      ),
      const SizedBox(height: 18),
      settingsGroup([
        settingsTile(
          Icons.accessibility_new_rounded,
          'My avatar',
          () => Navigator.push<void>(
            context,
            MaterialPageRoute(
              builder: (_) =>
                  CustomerAvatarScreen(controller: auth, picker: picker),
            ),
          ),
        ),
        settingsTile(Icons.workspace_premium_outlined, 'Subscriptions', plans),
      ]),
      const SizedBox(height: 18),
      settingsGroup([
        settingsTile(
          Icons.language_rounded,
          'Language',
          () => Navigator.push<void>(
            context,
            MaterialPageRoute(
              builder: (_) => CustomerLanguageScreen(controller: auth),
            ),
          ),
          trailing: CustomerLanguage.find(auth.language).nativeName,
        ),
        settingsTile(
          Icons.notifications_none_rounded,
          'Notifications',
          notifications,
        ),
        settingsTile(
          Icons.system_update_outlined,
          'App updates',
          () => Navigator.push<void>(
            context,
            MaterialPageRoute(
              builder: (_) => CustomerUpdatesScreen(auth: auth),
            ),
          ),
        ),
      ]),
      const SizedBox(height: 18),
      settingsGroup([
        settingsTile(
          Icons.delete_sweep_outlined,
          'Delete my photos',
          erasePhotos,
          destructive: true,
        ),
        settingsTile(
          Icons.privacy_tip_outlined,
          'Privacy Policy',
          () => openCustomerPolicy(context, 'privacy'),
        ),
        settingsTile(
          Icons.description_outlined,
          'Terms',
          () => openCustomerPolicy(context, 'terms'),
        ),
        settingsTile(
          Icons.help_outline_rounded,
          'Contact us',
          () => openCustomerContactPage(context, auth),
        ),
        settingsTile(
          Icons.auto_awesome_outlined,
          'About SelfX',
          () => Navigator.push<void>(
            context,
            MaterialPageRoute(builder: (_) => const CustomerAboutScreen()),
          ),
        ),
      ]),
      const SizedBox(height: 18),
      settingsGroup([
        settingsTile(
          Icons.logout_rounded,
          'Log out',
          () => run(() => auth.signOut()),
        ),
        settingsTile(
          Icons.delete_outline_rounded,
          'Delete account',
          deleteAccount,
          destructive: true,
        ),
      ]),
      const SizedBox(height: 24),
      const CustomerText(
        'Designed around you.',
        textAlign: TextAlign.center,
        style: TextStyle(
          fontSize: 11,
          color: CustomerColors.muted,
          letterSpacing: .8,
        ),
      ),
    ],
  );
  Widget settingsGroup(List<Widget> children) => Material(
    color: Colors.white,
    clipBehavior: Clip.antiAlias,
    shape: RoundedRectangleBorder(
      borderRadius: BorderRadius.circular(22),
      side: const BorderSide(color: CustomerColors.line),
    ),
    child: Column(children: children),
  );
  Widget settingsTile(
    IconData icon,
    String title,
    VoidCallback onTap, {
    String? trailing,
    bool destructive = false,
  }) => ListTile(
    contentPadding: const EdgeInsets.symmetric(horizontal: 18, vertical: 3),
    leading: Icon(
      icon,
      size: 22,
      color: destructive ? const Color(0xFF9A3025) : CustomerColors.muted,
    ),
    title: CustomerText(
      title,
      style: TextStyle(
        fontSize: 14,
        color: destructive ? const Color(0xFF9A3025) : CustomerColors.ink,
      ),
    ),
    trailing: trailing != null
        ? CustomerText(
            trailing,
            style: const TextStyle(fontSize: 12, color: CustomerColors.muted),
          )
        : const Icon(
            Icons.chevron_right_rounded,
            size: 19,
            color: CustomerColors.muted,
          ),
    enabled: !busy,
    onTap: onTap,
  );
  Future<void> openInformation(
    String title,
    String address,
    String fallback,
  ) async {
    final uri = Uri.tryParse(address);
    if (uri != null &&
        uri.scheme == 'https' &&
        uri.host.isNotEmpty &&
        uri.userInfo.isEmpty) {
      if (await launchUrl(uri, mode: LaunchMode.externalApplication)) return;
    }
    if (mounted) await customerInfo(context, title, fallback);
  }

  Future<void> openProfile() => Navigator.push<void>(
    context,
    MaterialPageRoute(
      builder: (_) => CustomerProfileScreen(
        auth: auth,
        photo: profilePhoto,
        picker: picker,
        notifications: notifications,
      ),
    ),
  );

  Future<void> deleteAccount() async {
    await Navigator.push<void>(
      context,
      MaterialPageRoute(builder: (_) => CustomerDeleteScreen(controller: auth)),
    );
  }
}

class CustomerDeleteScreen extends StatefulWidget {
  final CustomerController controller;
  const CustomerDeleteScreen({super.key, required this.controller});
  @override
  State<CustomerDeleteScreen> createState() => _CustomerDeleteScreenState();
}

class _CustomerDeleteScreenState extends State<CustomerDeleteScreen> {
  final confirmation = TextEditingController(),
      password = TextEditingController();
  bool busy = false;
  String? error;
  @override
  void dispose() {
    confirmation.dispose();
    password.dispose();
    super.dispose();
  }

  Future<void> remove({String? provider}) async {
    if (busy || confirmation.text != 'DELETE') {
      setState(() => error = 'Type DELETE to confirm.');
      return;
    }
    setState(() {
      busy = true;
      error = null;
    });
    try {
      await widget.controller.deleteAccount(
        password: provider == null ? password.text : null,
        provider: provider,
      );
      if (mounted) Navigator.pop(context);
    } catch (caught) {
      if (mounted) {
        setState(
          () => error = caught is CustomerApiException
              ? caught.message
              : 'Account deletion could not be completed. Please try again.',
        );
      }
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final auth = widget.controller;
    return Scaffold(
      appBar: AppBar(
        leading: const CustomerHomeBackButton(),
        title: const CustomerText('Delete account'),
      ),
      body: SingleChildScrollView(
        padding: const EdgeInsets.all(24),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            CustomerText(
              'A final goodbye?',
              style: Theme.of(context).textTheme.headlineLarge,
            ),
            const SizedBox(height: 18),
            const CustomerText(
              'This deletes your profile and sign-in methods and ends your sessions on every device. You’ll need to create a new account to return.',
              style: TextStyle(color: CustomerColors.muted, height: 1.6),
            ),
            const SizedBox(height: 24),
            if (error != null) ...[
              CustomerNotice(error!, error: true),
              const SizedBox(height: 16),
            ],
            TextField(
              controller: confirmation,
              textDirection: TextDirection.ltr,
              enabled: !busy,
              decoration: InputDecoration(
                labelText: tr(context, 'Type DELETE to confirm'),
              ),
            ),
            const SizedBox(height: 20),
            if (auth.profile?.methods.contains('EMAIL_PASSWORD') ?? false) ...[
              TextField(
                controller: password,
                textDirection: TextDirection.ltr,
                enabled: !busy,
                obscureText: true,
                decoration: InputDecoration(
                  labelText: tr(context, 'Current password'),
                ),
              ),
              const SizedBox(height: 20),
              SizedBox(
                width: double.infinity,
                child: FilledButton(
                  style: FilledButton.styleFrom(
                    backgroundColor: const Color(0xFFA33528),
                    foregroundColor: Colors.white,
                  ),
                  onPressed: busy ? null : () => remove(),
                  child: const CustomerText('Permanently delete account'),
                ),
              ),
            ],
            if ((auth.profile?.methods.contains('GOOGLE') ?? false) &&
                auth.identity.googleAvailable)
              SizedBox(
                width: double.infinity,
                child: OutlinedButton(
                  onPressed: busy ? null : () => remove(provider: 'GOOGLE'),
                  child: const CustomerText('Verify with Google and delete'),
                ),
              ),
            if ((auth.profile?.methods.contains('APPLE') ?? false) &&
                auth.identity.appleAvailable)
              SizedBox(
                width: double.infinity,
                child: OutlinedButton(
                  onPressed: busy ? null : () => remove(provider: 'APPLE'),
                  child: const CustomerText('Verify with Apple and delete'),
                ),
              ),
            const SizedBox(height: 18),
            const CustomerText(
              'You can also verify your email and set a password from Account security before deleting.',
              style: TextStyle(fontSize: 12, color: CustomerColors.muted),
            ),
          ],
        ),
      ),
    );
  }
}
