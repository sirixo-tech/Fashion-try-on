import 'customer_credit_badge.dart';
import 'customer_wardrobe_screen.dart';
import '../l10n/customer_copy.dart';
import 'dart:async';
import 'dart:io';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:http/http.dart' as http;
import 'package:intl/intl.dart' as intl;
import 'package:url_launcher/url_launcher.dart';
import 'package:uuid/uuid.dart';
import 'package:mobile_scanner/mobile_scanner.dart';
import '../experience/customer_experience.dart';
import '../auth/customer_api.dart';
import '../experience/customer_media.dart';
import '../experience/result_export.dart';
import 'customer_theme.dart';
import 'customer_content_report.dart';
import 'customer_skeleton.dart';
import 'customer_demo_catalog.dart';
import 'customer_generating_look.dart';
import 'customer_result_suggestions.dart';
import 'customer_home_back.dart';

Future<void> openCustomerStudio(
  BuildContext context,
  CustomerExperience experience,
  CustomerPhotoPicker picker, {
  Json? product,
  Json? demoProduct,
  String? demoModelId,
  bool uploadPerson = false,
}) async {
  final ready = await prepareCustomerStudio(
    context,
    experience,
    product: product,
    demoProduct: demoProduct,
    demoModelId: demoModelId,
  );
  if (!ready || !context.mounted) return;
  if (uploadPerson) {
    final source = await showModalBottomSheet<CustomerPhotoSource>(
      context: context,
      showDragHandle: true,
      builder: (context) => SafeArea(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            ListTile(
              leading: const Icon(Icons.photo_library_outlined),
              title: const CustomerText('Choose from photos'),
              onTap: () => Navigator.pop(context, CustomerPhotoSource.gallery),
            ),
            ListTile(
              leading: const Icon(Icons.camera_alt_outlined),
              title: const CustomerText('Take a photo'),
              onTap: () => Navigator.pop(context, CustomerPhotoSource.camera),
            ),
            const SizedBox(height: 16),
          ],
        ),
      ),
    );
    if (source == null || !context.mounted) return;
    final sessionId = experience.session?['id'];
    final photo = await picker.pick(source);
    if (photo == null ||
        !context.mounted ||
        sessionId == null ||
        experience.session?['id'] != sessionId) {
      return;
    }
    await experience.upload('PERSON', photo.bytes, photo.mime);
  }
  if (!context.mounted) return;
  await Navigator.push<void>(
    context,
    MaterialPageRoute(
      builder: (_) => CustomerStudio(experience: experience, picker: picker),
    ),
  );
}

Future<bool> prepareCustomerStudio(
  BuildContext context,
  CustomerExperience experience, {
  Json? product,
  Json? demoProduct,
  String? demoModelId,
  bool? storeSponsored,
  VoidCallback? onSessionStarting,
}) async {
  if (!experience.generating && !experience.hasUncertainRequest) {
    if (!experience.available) {
      await customerInfo(
        context,
        'Your fitting room',
        'Try-On is temporarily unavailable. Refresh Home and try again shortly.',
      );
      return false;
    }
    final useStoreVisit =
        storeSponsored ?? (product != null && experience.storeMode);
    if (!useStoreVisit && (experience.remaining ?? 0) < 1) {
      await Navigator.push<void>(
        context,
        MaterialPageRoute(
          builder: (_) => CustomerPlansScreen(experience: experience),
        ),
      );
      return false;
    }
    if (!context.mounted) return false;
    onSessionStarting?.call();
    await experience.begin(
      storeProduct: product,
      selectedDemoProduct: demoProduct,
      selectedDemoModelId: demoModelId,
      storeSponsored: useStoreVisit,
    );
    final storeImage = (product?['image'] as Json?)?['url'] as String?;
    if (context.mounted && storeImage != null && storeImage.isNotEmpty) {
      unawaited(
        precacheImage(NetworkImage(storeImage), context).catchError((_) {}),
      );
    }
  }
  return context.mounted && experience.session != null;
}

class CustomerPlansScreen extends StatefulWidget {
  final CustomerExperience experience;
  const CustomerPlansScreen({super.key, required this.experience});

  @override
  State<CustomerPlansScreen> createState() => _CustomerPlansScreenState();
}

class _CustomerPlansScreenState extends State<CustomerPlansScreen>
    with WidgetsBindingObserver {
  static const upiChannel = MethodChannel('com.selfx.customer/upi');
  late Future<Json> mobilePlans;
  Json? purchase;
  bool purchasing = false;
  bool checking = false;
  bool confirmingLeave = false;
  bool cancellingPayment = false;
  String? paymentError;
  String selectedBillingPeriod = 'MONTHLY';
  String? selectedPlanId;
  final TextEditingController customCredits = TextEditingController(text: '1');
  Timer? paymentClock;
  final ValueNotifier<DateTime> paymentNow = ValueNotifier(DateTime.now());
  String? expiredCheckedId;
  final _completedPaymentIds = <String>{};
  ModalRoute<void>? _paymentDialogRoute;
  ModalRoute<bool>? _leavePaymentRoute;
  String? _paymentDialogPurchaseId;

  DateTime? get paymentExpiry =>
      DateTime.tryParse(purchase?['expiresAt'] as String? ?? '');

  DateTime? get retryAvailableAt =>
      DateTime.tryParse(purchase?['retryAvailableAt'] as String? ?? '') ??
      paymentExpiry?.add(const Duration(minutes: 5));

  bool get paymentOpen =>
      purchase != null &&
      !const ['PAID', 'FAILED', 'CANCELLED'].contains(purchase?['status']);

  bool get retryReady =>
      paymentOpen &&
      purchase?['status'] != 'CANCELLING' &&
      retryAvailableAt != null &&
      !retryAvailableAt!.isAfter(DateTime.now());

  String remainingTime(DateTime deadline) {
    final seconds = deadline.difference(DateTime.now()).inSeconds + 1;
    final safe = seconds < 0 ? 0 : seconds;
    return '${(safe ~/ 60).toString().padLeft(2, '0')}:${(safe % 60).toString().padLeft(2, '0')}';
  }

  void adjustCustomCredits(int change) {
    final current = int.tryParse(customCredits.text.trim());
    if (current == null || current < 1 || current > 1000) return;
    final next = current + change;
    if (next < 1 || next > 1000) return;
    customCredits.text = next.toString();
    customCredits.selection = TextSelection.collapsed(
      offset: customCredits.text.length,
    );
    setState(() {});
  }

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    mobilePlans = widget.experience.auth.authorized('/mobile-plans');
    unawaited(loadPending());
  }

  void syncPaymentClock() {
    paymentClock?.cancel();
    paymentClock = null;
    if (!paymentOpen) return;
    paymentClock = Timer.periodic(const Duration(seconds: 1), (_) {
      if (!mounted || !paymentOpen) return;
      paymentNow.value = DateTime.now();
      final id = purchase?['id'] as String?;
      if (id != null &&
          expiredCheckedId != id &&
          paymentExpiry != null &&
          !paymentExpiry!.isAfter(DateTime.now())) {
        expiredCheckedId = id;
        unawaited(checkPayment());
      }
    });
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    paymentClock?.cancel();
    paymentNow.dispose();
    customCredits.dispose();
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed &&
        purchase != null &&
        !_completedPaymentIds.contains(purchase?['id'])) {
      unawaited(checkPayment());
    }
  }

  Future<void> buy({String? planId, int? credits}) async {
    if (purchasing) return;
    setState(() {
      purchasing = true;
      paymentError = null;
    });
    try {
      if (paymentOpen) {
        final current = await checkPayment();
        if (!mounted || current == null) return;
        if (current['status'] != 'FAILED' &&
            current['status'] != 'PAID' &&
            current['status'] != 'CANCELLED' &&
            !retryReady) {
          setState(
            () => paymentError =
                'This payment is still being checked. You can retry when the timer ends.',
          );
          return;
        }
      }
      final next = await widget.experience.auth.authorized(
        '/mobile-payments',
        method: 'POST',
        body: {
          'planId': ?planId,
          'credits': ?credits,
          'requestId': const Uuid().v4(),
        },
      );
      if (!mounted) return;
      setState(() => purchase = next);
      syncPaymentClock();
      await showPaymentOptions();
    } catch (error) {
      if (mounted) setState(() => paymentError = error.toString());
    } finally {
      if (mounted) setState(() => purchasing = false);
    }
  }

  Future<void> showPaymentOptions() async {
    if (purchase?['status'] == 'PAID') {
      await completePaidPayment(purchase!);
      return;
    }
    if (_paymentDialogPurchaseId != null) return;
    if (purchase?['status'] == 'CANCELLING') {
      if (mounted) {
        setState(
          () => paymentError =
              'PhonePe is confirming this payment. Check its status shortly.',
        );
      }
      return;
    }
    final id = purchase?['id'] as String?;
    final checkout = purchase?['checkoutUrl'] as String?;
    final expiresAt = DateTime.tryParse(
      purchase?['expiresAt'] as String? ?? '',
    );
    if (expiresAt != null && !expiresAt.isAfter(DateTime.now())) {
      if (mounted) {
        setState(
          () => paymentError =
              'This payment has expired. Check its status, then start a new purchase.',
        );
      }
      return;
    }
    if (id == null || checkout == null) {
      if (mounted) {
        setState(
          () => paymentError =
              'The payment link is being prepared. Check this payment shortly.',
        );
      }
      return;
    }
    final isUpi = Uri.tryParse(checkout)?.scheme == 'upi';
    Uint8List? qr;
    _paymentDialogPurchaseId = id;
    try {
      await showDialog<void>(
        context: context,
        barrierDismissible: false,
        builder: (dialogContext) {
          _paymentDialogRoute = ModalRoute.of<void>(dialogContext);
          return PopScope(
            canPop: false,
            onPopInvokedWithResult: (didPop, _) {
              if (didPop || cancellingPayment) return;
              if (paymentOpen) {
                unawaited(confirmLeavePayment(dialogContext));
              } else {
                closePaymentDialog(dialogContext);
              }
            },
            child: ValueListenableBuilder<DateTime>(
              valueListenable: paymentNow,
              builder: (context, _, child) => AlertDialog(
                title: CustomerText(isUpi ? 'UPI payment' : 'Complete payment'),
                content: SingleChildScrollView(
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      if (paymentOpen && expiresAt != null)
                        Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 12,
                            vertical: 7,
                          ),
                          decoration: BoxDecoration(
                            color: CustomerColors.orange.withValues(
                              alpha: 0.10,
                            ),
                            borderRadius: BorderRadius.circular(16),
                          ),
                          child: CustomerText(
                            'Time left  ${remainingTime(expiresAt)}',
                            style: const TextStyle(fontWeight: FontWeight.w700),
                          ),
                        ),
                      const SizedBox(height: 10),
                      if (purchase?['amountMinor'] is num)
                        CustomerText(
                          'Total: ${intl.NumberFormat.simpleCurrency(name: purchase?['currency'] as String? ?? 'INR').format((purchase!['amountMinor'] as num) / 100)}',
                        ),
                      const SizedBox(height: 16),
                      if (purchase?['status'] == 'PAID') ...[
                        if (paymentError != null)
                          CustomerNotice(paymentError!, error: true),
                        TextButton(
                          onPressed: checking
                              ? null
                              : () => unawaited(checkPayment()),
                          child: CustomerText(
                            checking ? 'Checking…' : 'Check payment',
                          ),
                        ),
                      ] else if (purchase?['status'] == 'FAILED')
                        const CustomerText(
                          'Payment failed. You can try again.',
                          textAlign: TextAlign.center,
                        )
                      else if (purchase?['status'] == 'CANCELLING')
                        const CustomerText(
                          'PhonePe is confirming this payment. Check its status shortly.',
                          textAlign: TextAlign.center,
                        )
                      else if (expiresAt != null &&
                          !expiresAt.isAfter(DateTime.now()))
                        const CustomerText(
                          'Payment time ended. Check its status before trying again.',
                          textAlign: TextAlign.center,
                        ),
                      if (purchase?['status'] == 'PENDING' &&
                          !cancellingPayment &&
                          isUpi &&
                          Platform.isAndroid &&
                          (expiresAt == null ||
                              expiresAt.isAfter(DateTime.now()))) ...[
                        const SizedBox(height: 18),
                        Row(
                          children: [
                            Expanded(
                              child: OutlinedButton(
                                style: OutlinedButton.styleFrom(
                                  padding: const EdgeInsets.symmetric(
                                    vertical: 10,
                                    horizontal: 6,
                                  ),
                                ),
                                onPressed: () async {
                                  try {
                                    qr ??= await widget.experience.auth
                                        .authorizedDownload(
                                          '/mobile-payments/$id/qr',
                                        );
                                    await upiChannel.invokeMethod<bool>(
                                      'shareQr',
                                      {'uri': checkout, 'png': qr},
                                    );
                                  } catch (_) {
                                    if (dialogContext.mounted) {
                                      ScaffoldMessenger.of(
                                        dialogContext,
                                      ).showSnackBar(
                                        const SnackBar(
                                          content: CustomerText(
                                            'Payment QR could not be shared.',
                                          ),
                                        ),
                                      );
                                    }
                                  }
                                },
                                child: const Column(
                                  mainAxisSize: MainAxisSize.min,
                                  children: [
                                    Icon(Icons.share_outlined, size: 21),
                                    SizedBox(height: 4),
                                    CustomerText(
                                      'Share QR',
                                      textAlign: TextAlign.center,
                                    ),
                                  ],
                                ),
                              ),
                            ),
                            const SizedBox(width: 8),
                            Expanded(
                              child: OutlinedButton(
                                style: OutlinedButton.styleFrom(
                                  padding: const EdgeInsets.symmetric(
                                    vertical: 10,
                                    horizontal: 6,
                                  ),
                                ),
                                onPressed: () async {
                                  try {
                                    await upiChannel.invokeMethod<bool>(
                                      'shareLink',
                                      {'uri': checkout},
                                    );
                                  } catch (_) {
                                    if (dialogContext.mounted) {
                                      ScaffoldMessenger.of(
                                        dialogContext,
                                      ).showSnackBar(
                                        const SnackBar(
                                          content: CustomerText(
                                            'Payment link could not be shared.',
                                          ),
                                        ),
                                      );
                                    }
                                  }
                                },
                                child: const Column(
                                  mainAxisSize: MainAxisSize.min,
                                  children: [
                                    Icon(Icons.link_rounded, size: 21),
                                    SizedBox(height: 4),
                                    CustomerText(
                                      'Share as link',
                                      textAlign: TextAlign.center,
                                      maxLines: 2,
                                    ),
                                  ],
                                ),
                              ),
                            ),
                          ],
                        ),
                      ],
                      const SizedBox(height: 18),
                      if (paymentOpen)
                        SizedBox(
                          width: double.infinity,
                          child: FilledButton(
                            onPressed:
                                purchase?['status'] != 'PENDING' ||
                                    cancellingPayment ||
                                    (expiresAt != null &&
                                        !expiresAt.isAfter(DateTime.now()))
                                ? null
                                : () async {
                                    bool opened = false;
                                    try {
                                      opened = await launchUrl(
                                        Uri.parse(checkout),
                                        mode: LaunchMode.externalApplication,
                                      );
                                    } catch (_) {
                                      opened = false;
                                    }
                                    if (!opened && dialogContext.mounted) {
                                      ScaffoldMessenger.of(
                                        dialogContext,
                                      ).showSnackBar(
                                        SnackBar(
                                          content: CustomerText(
                                            isUpi
                                                ? 'UPI payment could not be opened.'
                                                : 'PhonePe checkout could not be opened.',
                                          ),
                                        ),
                                      );
                                    }
                                  },
                            child: CustomerText(
                              isUpi
                                  ? 'Pay through UPI'
                                  : 'Open PhonePe checkout',
                            ),
                          ),
                        ),
                      const SizedBox(height: 4),
                      TextButton(
                        onPressed: cancellingPayment
                            ? null
                            : paymentOpen
                            ? () => confirmLeavePayment(dialogContext)
                            : () => closePaymentDialog(dialogContext),
                        child: CustomerText(
                          cancellingPayment
                              ? 'Cancelling payment…'
                              : paymentOpen
                              ? 'Leave payment'
                              : 'Done',
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          );
        },
      );
    } finally {
      _paymentDialogRoute = null;
      _paymentDialogPurchaseId = null;
    }
  }

  Future<void> confirmLeavePayment(BuildContext dialogContext) async {
    if (!dialogContext.mounted || confirmingLeave || cancellingPayment) return;
    confirmingLeave = true;
    try {
      final leave = await showModalBottomSheet<bool>(
        context: dialogContext,
        isScrollControlled: true,
        builder: (sheetContext) {
          _leavePaymentRoute = ModalRoute.of<bool>(sheetContext);
          return SafeArea(
            child: Padding(
              padding: const EdgeInsets.all(24),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  CustomerText(
                    'Leave payment?',
                    style: Theme.of(sheetContext).textTheme.titleLarge,
                    textAlign: TextAlign.center,
                  ),
                  const SizedBox(height: 12),
                  const CustomerText(
                    'We will ask PhonePe to cancel this payment. If it has already been paid, your credits will still be added.',
                    textAlign: TextAlign.center,
                  ),
                  if (paymentExpiry != null &&
                      paymentExpiry!.isAfter(DateTime.now())) ...[
                    const SizedBox(height: 10),
                    CustomerText(
                      'QR time left  ${remainingTime(paymentExpiry!)}',
                      textAlign: TextAlign.center,
                    ),
                  ],
                  const SizedBox(height: 22),
                  FilledButton(
                    onPressed: () => Navigator.pop(sheetContext, false),
                    child: const CustomerText('Continue payment'),
                  ),
                  const SizedBox(height: 14),
                  OutlinedButton(
                    onPressed: () => Navigator.pop(sheetContext, true),
                    child: const CustomerText('Leave payment'),
                  ),
                ],
              ),
            ),
          );
        },
      );
      if (leave != true || !dialogContext.mounted) return;
      final id = purchase?['id'] as String?;
      if (id == null) return;
      cancellingPayment = true;
      paymentNow.value = DateTime.now();
      try {
        final next = await widget.experience.auth.authorized(
          '/mobile-payments/$id/cancel',
          method: 'POST',
        );
        if (!mounted || !dialogContext.mounted) return;
        setState(() => purchase = next);
        syncPaymentClock();
        if (next['status'] == 'PAID') {
          await completePaidPayment(next);
        }
        if (!dialogContext.mounted) return;
        if ([
          'CANCELLED',
          'PAID',
          'FAILED',
          'CANCELLING',
        ].contains(next['status'])) {
          if (dialogContext.mounted) closePaymentDialog(dialogContext);
        } else {
          setState(
            () => paymentError =
                'Payment is still being confirmed. Check its status before retrying.',
          );
          closePaymentDialog(dialogContext);
        }
      } catch (_) {
        final next = await checkPayment();
        if (!dialogContext.mounted) return;
        if (next == null ||
            !['PAID', 'FAILED', 'CANCELLED'].contains(next['status'])) {
          setState(
            () => paymentError =
                purchase?['checkoutUrl'] is String &&
                    !((purchase!['checkoutUrl'] as String).startsWith('upi:'))
                ? 'This older payment could not be cancelled. Check its status before retrying.'
                : 'Cancellation was not confirmed. This payment remains pending. Check its status before retrying.',
          );
        }
        closePaymentDialog(dialogContext);
      } finally {
        cancellingPayment = false;
        if (mounted) paymentNow.value = DateTime.now();
      }
    } finally {
      confirmingLeave = false;
      _leavePaymentRoute = null;
    }
  }

  void closePaymentDialog(BuildContext dialogContext) {
    final route = ModalRoute.of(dialogContext);
    if (route != null && route.isActive) {
      Navigator.of(dialogContext).removeRoute(route);
    }
  }

  Future<void> loadPending() async {
    try {
      final latest = await widget.experience.auth.authorized(
        '/mobile-payments',
      );
      if (mounted &&
          purchase == null &&
          latest['purchase'] is Map<String, dynamic>) {
        setState(() => purchase = latest['purchase'] as Json);
        if (purchase?['status'] == 'PAID' && purchase?['id'] is String) {
          _completedPaymentIds.add(purchase!['id'] as String);
        }
        syncPaymentClock();
        paymentNow.value = DateTime.now();
      }
    } catch (_) {
      /* Plans can still be viewed when payment history is unavailable. */
    }
  }

  Future<Json?> checkPayment() async {
    final id = purchase?['id'] as String?;
    if (id == null || checking) return null;
    setState(() {
      checking = true;
      paymentError = null;
    });
    try {
      final next = await widget.experience.auth.authorized(
        '/mobile-payments/$id',
      );
      if (!mounted) return null;
      setState(() => purchase = next);
      syncPaymentClock();
      paymentNow.value = DateTime.now();
      if (next['status'] == 'PAID') await completePaidPayment(next);
      return next;
    } catch (error) {
      if (mounted) setState(() => paymentError = error.toString());
      return null;
    } finally {
      if (mounted) {
        setState(() => checking = false);
        paymentNow.value = DateTime.now();
      }
    }
  }

  Future<void> completePaidPayment(Json confirmed) async {
    final id = confirmed['id'] as String?;
    final owner = widget.experience.auth.profile?.id;
    if (!mounted ||
        owner == null ||
        id == null ||
        confirmed['status'] != 'PAID' ||
        purchase?['id'] != id) {
      return;
    }
    syncPaymentClock();
    if (!_completedPaymentIds.contains(id)) {
      await refresh();
      if (!mounted ||
          purchase?['id'] != id ||
          widget.experience.auth.profile?.id != owner) {
        return;
      }
      // refresh() retains retryable experience errors rather than throwing.
      final balanceError = widget.experience.error;
      if (balanceError != null) {
        throw CustomerApiException(
          'PAYMENT_BALANCE_REFRESH_FAILED',
          balanceError,
        );
      }
    }
    if (_paymentDialogPurchaseId == id) {
      // Remove only this purchase's routes, even if another route is on top.
      for (final route in <ModalRoute<dynamic>?>[
        _leavePaymentRoute,
        _paymentDialogRoute,
      ]) {
        if (route != null && route.isActive) {
          route.navigator?.removeRoute(route);
        }
      }
    }
    if (_completedPaymentIds.add(id)) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: CustomerText('Payment confirmed. Your credits are ready.'),
        ),
      );
    }
  }

  Future<void> refresh() async {
    final next = widget.experience.auth.authorized('/mobile-plans');
    setState(() {
      mobilePlans = next;
    });
    await Future.wait([widget.experience.refresh(), next]);
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(
      leading: const CustomerHomeBackButton(),
      title: const CustomerText('Plans & credits'),
    ),
    backgroundColor: Colors.white,
    body: ListenableBuilder(
      listenable: Listenable.merge([widget.experience, paymentNow]),
      builder: (context, _) {
        final experience = widget.experience;
        final trial = experience.summary?['trial'] as Map?;
        final paid = experience.summary?['paid'] as Map?;
        return RefreshIndicator(
          onRefresh: refresh,
          child: ListView(
            padding: const EdgeInsets.fromLTRB(20, 12, 20, 32),
            children: [
              const _PlansEditorialGallery(),
              const SizedBox(height: 20),
              Container(
                padding: const EdgeInsets.all(18),
                decoration: BoxDecoration(
                  color: CustomerColors.ink,
                  borderRadius: BorderRadius.circular(20),
                ),
                child: Row(
                  children: [
                    const Icon(
                      Icons.auto_awesome_rounded,
                      color: CustomerColors.orange,
                      size: 28,
                    ),
                    const SizedBox(width: 14),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          const CustomerText(
                            'Personal credits',
                            style: TextStyle(color: Colors.white70),
                          ),
                          CustomerText(
                            '${experience.remaining ?? '—'} Try-Ons left',
                            style: const TextStyle(
                              color: Colors.white,
                              fontSize: 21,
                              fontWeight: FontWeight.w700,
                            ),
                          ),
                          CustomerText(
                            '${trial?['remaining'] ?? 0} trial · ${paid?['remaining'] ?? 0} paid',
                            style: const TextStyle(color: Colors.white70),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 24),
              FutureBuilder<Json>(
                future: mobilePlans,
                builder: (context, snapshot) {
                  if (snapshot.connectionState != ConnectionState.done) {
                    return const LinearProgressIndicator();
                  }
                  if (snapshot.hasError) {
                    return const CustomerNotice(
                      'Mobile plans could not be loaded. Pull down to retry.',
                      error: true,
                    );
                  }
                  final plans = (snapshot.data?['data'] as List? ?? const []);
                  final unitPriceCents =
                      snapshot.data?['unitPriceCents'] as int?;
                  final quantity = int.tryParse(customCredits.text.trim());
                  final validQuantity =
                      quantity != null && quantity >= 1 && quantity <= 1000;
                  final availablePlans = <Json>[
                    for (final item in plans)
                      if (item is Map) Map<String, dynamic>.from(item),
                  ];
                  final periodPlans = availablePlans
                      .where(
                        (item) =>
                            item['billingPeriod'] == selectedBillingPeriod,
                      )
                      .toList();
                  final selectedPlan = periodPlans.isEmpty
                      ? null
                      : periodPlans.firstWhere(
                          (item) => item['id'] == selectedPlanId,
                          orElse: () => periodPlans.first,
                        );
                  final canBuyPlan =
                      snapshot.data?['purchasingAvailable'] == true &&
                      selectedPlan?['id'] is String &&
                      selectedPlan?['currency'] == 'INR' &&
                      (selectedPlan?['priceCents'] as num? ?? 0) >= 100;
                  return Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      CustomerText(
                        'Go Premium',
                        style: Theme.of(context).textTheme.headlineMedium,
                      ),
                      const SizedBox(height: 16),
                      Row(
                        children: [
                          Expanded(
                            child: _PlanPeriodTab(
                              label: 'Monthly',
                              selected: selectedBillingPeriod == 'MONTHLY',
                              onTap: () => setState(() {
                                selectedBillingPeriod = 'MONTHLY';
                                selectedPlanId = null;
                              }),
                            ),
                          ),
                          const SizedBox(width: 8),
                          Expanded(
                            child: _PlanPeriodTab(
                              label: 'Custom',
                              selected: selectedBillingPeriod == 'ONE_TIME',
                              onTap: () => setState(() {
                                selectedBillingPeriod = 'ONE_TIME';
                                selectedPlanId = null;
                              }),
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 14),
                      if (periodPlans.isEmpty &&
                          (selectedBillingPeriod == 'MONTHLY' ||
                              snapshot.data?['customPurchasingAvailable'] !=
                                  true))
                        CustomerNotice(
                          availablePlans.isEmpty
                              ? 'No mobile plans are available yet.'
                              : 'No plans are available in this category yet.',
                        ),
                      for (final item in periodPlans)
                        Padding(
                          padding: const EdgeInsets.only(bottom: 10),
                          child: _PlanChoiceCard(
                            plan: item,
                            selected: identical(item, selectedPlan),
                            onTap: () => setState(
                              () => selectedPlanId = item['id'] as String?,
                            ),
                          ),
                        ),
                      if (periodPlans.isNotEmpty) ...[
                        const SizedBox(height: 2),
                        CustomerText(
                          selectedBillingPeriod == 'MONTHLY'
                              ? 'Monthly credits expire after one month. Pay again to renew; no automatic charge.'
                              : 'One-time credits do not expire.',
                          style: Theme.of(context).textTheme.bodySmall,
                        ),
                        const SizedBox(height: 12),
                        SizedBox(
                          width: double.infinity,
                          child: FilledButton(
                            onPressed:
                                purchasing ||
                                    !canBuyPlan ||
                                    (paymentOpen && !retryReady)
                                ? null
                                : () => buy(
                                    planId: selectedPlan!['id'] as String,
                                  ),
                            child: CustomerText(
                              purchasing ? 'Opening checkout…' : 'Continue',
                            ),
                          ),
                        ),
                      ],
                      if (selectedBillingPeriod == 'ONE_TIME') ...[
                        if (periodPlans.isNotEmpty) ...[
                          const SizedBox(height: 24),
                          const Divider(),
                        ],
                        const SizedBox(height: 12),
                        PremiumPanel(
                          padding: const EdgeInsets.all(18),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              CustomerText(
                                'Buy credits',
                                style: Theme.of(context).textTheme.titleLarge,
                              ),
                              const SizedBox(height: 4),
                              const CustomerText(
                                'Choose 1 to 1,000 credits. They do not expire.',
                              ),
                              const SizedBox(height: 12),
                              Row(
                                children: [
                                  Expanded(
                                    child: TextField(
                                      controller: customCredits,
                                      keyboardType: TextInputType.number,
                                      textAlign: TextAlign.center,
                                      inputFormatters: [
                                        FilteringTextInputFormatter.digitsOnly,
                                        LengthLimitingTextInputFormatter(4),
                                      ],
                                      decoration: InputDecoration(
                                        labelText: tr(context, 'Credits'),
                                        border: const OutlineInputBorder(),
                                        prefixIcon: IconButton(
                                          tooltip: tr(
                                            context,
                                            'Remove one credit',
                                          ),
                                          onPressed:
                                              validQuantity && quantity > 1
                                              ? () => adjustCustomCredits(-1)
                                              : null,
                                          icon: const Icon(Icons.remove),
                                        ),
                                        suffixIcon: IconButton(
                                          tooltip: tr(
                                            context,
                                            'Add one credit',
                                          ),
                                          onPressed:
                                              validQuantity && quantity < 1000
                                              ? () => adjustCustomCredits(1)
                                              : null,
                                          icon: const Icon(Icons.add),
                                        ),
                                      ),
                                      onChanged: (_) => setState(() {}),
                                    ),
                                  ),
                                  if (unitPriceCents != null &&
                                      validQuantity) ...[
                                    const SizedBox(width: 12),
                                    CustomerText(
                                      intl.NumberFormat.simpleCurrency(
                                        name: 'INR',
                                      ).format(quantity * unitPriceCents / 100),
                                      style: Theme.of(
                                        context,
                                      ).textTheme.titleMedium,
                                    ),
                                  ],
                                ],
                              ),
                              const SizedBox(height: 12),
                              SizedBox(
                                width: double.infinity,
                                child: FilledButton(
                                  onPressed:
                                      purchasing ||
                                          (paymentOpen && !retryReady) ||
                                          !validQuantity ||
                                          unitPriceCents == null ||
                                          snapshot.data?['customPurchasingAvailable'] !=
                                              true
                                      ? null
                                      : () => buy(credits: quantity),
                                  child: CustomerText(
                                    purchasing
                                        ? 'Opening checkout…'
                                        : 'Buy credits',
                                  ),
                                ),
                              ),
                            ],
                          ),
                        ),
                      ],
                      const SizedBox(height: 12),
                      if (snapshot.data?['purchasingAvailable'] != true)
                        const CustomerNotice(
                          'Purchases are unavailable until SelfX enables mobile payments.',
                        ),
                      if (purchase != null) ...[
                        const SizedBox(height: 12),
                        CustomerNotice(
                          purchase!['status'] == 'PAID'
                              ? 'Payment confirmed. Credits are ready.'
                              : purchase!['status'] == 'CANCELLED'
                              ? 'Payment cancelled. No credits were added. You can start a new purchase.'
                              : purchase!['status'] == 'CANCELLING'
                              ? 'PhonePe is confirming this payment. Check its status before retrying.'
                              : purchase!['status'] == 'FAILED'
                              ? 'Payment failed. No credits were charged.'
                              : paymentExpiry != null &&
                                    !paymentExpiry!.isAfter(DateTime.now())
                              ? retryReady
                                    ? 'Payment time ended. Check its status before trying again.'
                                    : 'Payment time ended. Checking for a late confirmation. Retry in ${remainingTime(retryAvailableAt!)}.'
                              : 'Payment pending. Complete it before the timer ends. Credits appear after PhonePe confirms payment.',
                        ),
                        if (purchase!['status'] == 'PENDING' &&
                            paymentExpiry?.isAfter(DateTime.now()) == true)
                          TextButton(
                            onPressed: showPaymentOptions,
                            child: const CustomerText('Payment options'),
                          ),
                        if (paymentOpen)
                          TextButton(
                            onPressed: checking
                                ? null
                                : () => unawaited(checkPayment()),
                            child: CustomerText(
                              checking ? 'Checking…' : 'Check payment',
                            ),
                          ),
                        if (paymentOpen && retryReady)
                          TextButton(
                            onPressed: purchasing || checking
                                ? null
                                : () => buy(
                                    planId: purchase!['planId'] as String?,
                                    credits: purchase!['planId'] == null
                                        ? purchase!['credits'] as int?
                                        : null,
                                  ),
                            child: const CustomerText('Try again'),
                          ),
                      ],
                      if (paymentError != null)
                        CustomerNotice(paymentError!, error: true),
                    ],
                  );
                },
              ),
              if (experience.error != null) ...[
                const SizedBox(height: 18),
                CustomerNotice(experience.error!, error: true),
              ],
            ],
          ),
        );
      },
    ),
  );
}

class _PlansEditorialGallery extends StatefulWidget {
  const _PlansEditorialGallery();

  @override
  State<_PlansEditorialGallery> createState() => _PlansEditorialGalleryState();
}

class _PlansEditorialGalleryState extends State<_PlansEditorialGallery> {
  static const _images = [
    'assets/editorial/plans-editorial-01-v3.jpg',
    'assets/editorial/plans-editorial-02-v3.jpg',
    'assets/editorial/plans-editorial-03-v3.jpg',
    'assets/editorial/plans-editorial-04-v3.jpg',
    'assets/editorial/plans-editorial-05-v3.jpg',
    'assets/editorial/plans-editorial-06-v3.jpg',
  ];
  static const _comments = [
    'From a photo\nto your next look.',
    'Your personal space to discover a different look.',
    'Your style. Your space.',
    'Make it your own.',
    'Keep the looks\nyou love.',
    'Something new.\nStill entirely you.',
  ];

  final PageController _controller = PageController();
  Timer? _rotation;
  int _index = 0;

  @override
  void initState() {
    super.initState();
    _rotation = Timer.periodic(const Duration(seconds: 5), (_) {
      if (!mounted ||
          !_controller.hasClients ||
          ModalRoute.of(context)?.isCurrent != true) {
        return;
      }
      _controller.animateToPage(
        (_index + 1) % _images.length,
        duration: const Duration(milliseconds: 400),
        curve: Curves.easeInOut,
      );
    });
  }

  @override
  void dispose() {
    _rotation?.cancel();
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => Column(
    children: [
      ClipRRect(
        borderRadius: BorderRadius.circular(18),
        child: SizedBox(
          height: 220,
          width: double.infinity,
          child: PageView.builder(
            controller: _controller,
            itemCount: _images.length,
            onPageChanged: (index) => setState(() => _index = index),
            itemBuilder: (context, index) => Image.asset(
              _images[index],
              fit: BoxFit.cover,
              alignment: Alignment.center,
              excludeFromSemantics: true,
            ),
          ),
        ),
      ),
      const SizedBox(height: 12),
      ConstrainedBox(
        constraints: const BoxConstraints(minHeight: 72),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          crossAxisAlignment: CrossAxisAlignment.center,
          children: [
            const Icon(
              Icons.format_quote_rounded,
              color: CustomerColors.orange,
              size: 26,
            ),
            const SizedBox(height: 2),
            CustomerText(
              _comments[_index],
              textAlign: TextAlign.center,
              style: Theme.of(context).textTheme.titleMedium,
            ),
            const SizedBox(height: 2),
            CustomerText(
              'SelfX',
              textAlign: TextAlign.center,
              style: Theme.of(context).textTheme.bodySmall,
            ),
          ],
        ),
      ),
      const SizedBox(height: 10),
      Row(
        mainAxisAlignment: MainAxisAlignment.center,
        children: List.generate(
          _images.length,
          (index) => AnimatedContainer(
            duration: const Duration(milliseconds: 200),
            width: index == _index ? 20 : 7,
            height: 7,
            margin: const EdgeInsets.symmetric(horizontal: 3),
            decoration: BoxDecoration(
              color: index == _index
                  ? CustomerColors.orange
                  : CustomerColors.line,
              borderRadius: BorderRadius.circular(8),
            ),
          ),
        ),
      ),
    ],
  );
}

class _PlanPeriodTab extends StatelessWidget {
  final String label;
  final bool selected;
  final VoidCallback onTap;

  const _PlanPeriodTab({
    required this.label,
    required this.selected,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) => Semantics(
    button: true,
    selected: selected,
    child: Material(
      color: selected ? CustomerColors.orange : Colors.white,
      borderRadius: BorderRadius.circular(12),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(12),
        child: Container(
          alignment: Alignment.center,
          padding: const EdgeInsets.symmetric(vertical: 11),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(12),
            border: Border.all(
              color: selected ? CustomerColors.orange : CustomerColors.line,
            ),
          ),
          child: CustomerText(
            label,
            style: TextStyle(
              fontWeight: selected ? FontWeight.w700 : FontWeight.w500,
            ),
          ),
        ),
      ),
    ),
  );
}

class _PlanChoiceCard extends StatelessWidget {
  final Json plan;
  final bool selected;
  final VoidCallback onTap;

  const _PlanChoiceCard({
    required this.plan,
    required this.selected,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    final price = intl.NumberFormat.simpleCurrency(
      name: plan['currency'] as String? ?? 'INR',
    ).format((plan['priceCents'] as num? ?? 0) / 100);
    final language = CustomerCopy.of(context).language;
    final translations = plan['descriptionTranslations'];
    final translatedDescription = translations is Map
        ? translations[language]
        : null;
    final description =
        translatedDescription is String &&
            translatedDescription.trim().isNotEmpty
        ? translatedDescription
        : plan['description'] as String? ?? '';
    final trialCredits = plan['trialCredits'] as num? ?? 0;
    return Semantics(
      button: true,
      selected: selected,
      child: Material(
        color: selected ? CustomerColors.tint : Colors.white,
        borderRadius: BorderRadius.circular(18),
        child: InkWell(
          onTap: onTap,
          borderRadius: BorderRadius.circular(18),
          child: Container(
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(18),
              border: Border.all(
                color: selected ? CustomerColors.orange : CustomerColors.line,
                width: selected ? 1.5 : 1,
              ),
            ),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Icon(
                  selected
                      ? Icons.radio_button_checked
                      : Icons.radio_button_off,
                  color: selected
                      ? CustomerColors.orange
                      : CustomerColors.muted,
                  size: 22,
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        plan['name'] as String? ?? tr(context, 'Mobile plan'),
                        style: Theme.of(context).textTheme.titleMedium,
                      ),
                      if (description.isNotEmpty)
                        Text(
                          description,
                          style: Theme.of(context).textTheme.bodySmall,
                          maxLines: 2,
                          overflow: TextOverflow.ellipsis,
                        ),
                      CustomerText('${plan['includedCredits']} Try-On credits'),
                      if (trialCredits > 0)
                        CustomerText(
                          '+$trialCredits intro credits on your first purchase',
                          style: Theme.of(context).textTheme.bodySmall,
                        ),
                    ],
                  ),
                ),
                const SizedBox(width: 8),
                CustomerText(
                  price,
                  style: Theme.of(context).textTheme.titleMedium,
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class CustomerStudio extends StatefulWidget {
  final CustomerExperience experience;
  final CustomerPhotoPicker picker;
  const CustomerStudio({
    super.key,
    required this.experience,
    required this.picker,
  });
  @override
  State<CustomerStudio> createState() => _CustomerStudioState();
}

class _CustomerStudioState extends State<CustomerStudio> {
  bool picking = false;
  String? error;
  CustomerExperience get exp => widget.experience;
  Future<void> action(Future<void> Function() operation) async {
    if (picking || exp.busy) return;
    setState(() {
      picking = true;
      error = null;
    });
    try {
      await operation();
    } catch (e) {
      if (mounted) setState(() => error = CustomerExperience.message(e));
    } finally {
      if (mounted) setState(() => picking = false);
    }
  }

  Future<void> pick(String purpose) => action(() async {
    final source = await showModalBottomSheet<CustomerPhotoSource>(
      context: context,
      showDragHandle: true,
      builder: (context) => SafeArea(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            ListTile(
              leading: const Icon(Icons.photo_library_outlined),
              title: const CustomerText('Choose from photos'),
              onTap: () => Navigator.pop(context, CustomerPhotoSource.gallery),
            ),
            ListTile(
              leading: const Icon(Icons.camera_alt_outlined),
              title: const CustomerText('Take a photo'),
              onTap: () => Navigator.pop(context, CustomerPhotoSource.camera),
            ),
            const SizedBox(height: 16),
          ],
        ),
      ),
    );
    if (source == null || !mounted) return;
    final sessionId = exp.session?['id'];
    final photo = await widget.picker.pick(source);
    if (photo == null ||
        !mounted ||
        sessionId == null ||
        exp.session?['id'] != sessionId) {
      return;
    }
    await exp.upload(purpose, photo.bytes, photo.mime);
  });
  Future<void> pickDemoModel() async {
    final model = await showModalBottomSheet<Json>(
      context: context,
      showDragHandle: true,
      builder: (context) => SafeArea(
        child: ListView(
          shrinkWrap: true,
          padding: const EdgeInsets.fromLTRB(20, 4, 20, 24),
          children: [
            CustomerText(
              'Choose a demo model',
              style: Theme.of(context).textTheme.titleLarge,
            ),
            const SizedBox(height: 12),
            for (final item in exp.demoModels)
              if (demoModelImage(item['id'] as String) case final String image)
                if (exp.demoProduct == null ||
                    item['category'] == exp.demoProduct!['category'])
                  ListTile(
                    leading: ClipRRect(
                      borderRadius: BorderRadius.circular(10),
                      child: Image.asset(
                        image,
                        width: 48,
                        height: 56,
                        fit: BoxFit.cover,
                      ),
                    ),
                    title: Text(item['name'] as String),
                    onTap: () => Navigator.pop(context, item),
                  ),
          ],
        ),
      ),
    );
    if (model != null && mounted) {
      await action(() => exp.chooseDemoModel(model['id'] as String));
    }
  }

  @override
  Widget build(BuildContext context) => ListenableBuilder(
    listenable: exp,
    builder: (context, _) {
      final result = exp.run?['result'];
      return Scaffold(
        appBar: AppBar(
          leading: const CustomerHomeBackButton(),
          title: const CustomerText('Your fitting room'),
        ),
        body: exp.generating
            ? Padding(
                padding: const EdgeInsets.fromLTRB(24, 12, 24, 32),
                child: Column(
                  children: [
                    const Spacer(),
                    CustomerGeneratingLook(experience: exp),
                    const Spacer(),
                    _payer(exp),
                    if (exp.pollError != null) ...[
                      const SizedBox(height: 16),
                      CustomerNotice(exp.pollError!, error: true),
                      TextButton(
                        onPressed: exp.checkRun,
                        child: const CustomerText('Check progress'),
                      ),
                    ],
                  ],
                ),
              )
            : ListView(
                padding: const EdgeInsets.fromLTRB(24, 8, 24, 30),
                children: [
                  if (result is Json) ...[
                    CustomerText(
                      'Still entirely you.',
                      style: Theme.of(context).textTheme.headlineLarge,
                    ),
                    const SizedBox(height: 16),
                    ClipRRect(
                      borderRadius: BorderRadius.circular(28),
                      child: AspectRatio(
                        aspectRatio: .75,
                        child: CustomerAssetImage(
                          experience: exp,
                          photo: CustomerPhoto.fromJson(result),
                          fit: BoxFit.contain,
                          cacheInMemory: true,
                        ),
                      ),
                    ),
                    if (exp.person != null &&
                        exp.person!.expiresAt.isAfter(DateTime.now())) ...[
                      const SizedBox(height: 20),
                      const CustomerText(
                        'Your original',
                        style: TextStyle(fontWeight: FontWeight.w600),
                      ),
                      const SizedBox(height: 10),
                      SizedBox(
                        height: 160,
                        child: CustomerAssetImage(
                          experience: exp,
                          photo: exp.person!,
                          fit: BoxFit.contain,
                        ),
                      ),
                    ],
                    const SizedBox(height: 20),
                    FilledButton.icon(
                      onPressed: picking
                          ? null
                          : () => action(() async {
                              await downloadCustomerResult(
                                exp,
                                CustomerPhoto.fromJson(result),
                              );
                              if (context.mounted) {
                                ScaffoldMessenger.of(context).showSnackBar(
                                  const SnackBar(
                                    content: CustomerText('Look downloaded.'),
                                  ),
                                );
                              }
                            }),
                      icon: const Icon(Icons.download_rounded),
                      label: const CustomerText('Download look'),
                    ),
                    const SizedBox(height: 8),
                    CustomerReportButton(
                      experience: exp,
                      result: CustomerPhoto.fromJson(result),
                      disabled: picking || exp.busy,
                    ),
                    CustomerResultSuggestions(
                      experience: exp,
                      disabled: picking || exp.busy,
                      onSelect: (item) => action(() async {
                        final selectedModelId = exp.demoModelId;
                        final ready = await prepareCustomerStudio(
                          context,
                          exp,
                          product: exp.storeProductMode ? item : null,
                          demoProduct: exp.storeProductMode ? null : item,
                          demoModelId: selectedModelId,
                        );
                        if (ready && exp.canGenerate) await exp.generate();
                      }),
                    ),
                    CustomerSecondaryButton(
                      onPressed: () => Navigator.pop(context),
                      child: const CustomerText('Back to Home'),
                    ),
                  ] else if (exp.run?['status'] == 'FAILED' &&
                      exp.person == null) ...[
                    CustomerNotice(
                      exp.run!['message'] as String? ??
                          'This Try-On did not finish. Start again from Home.',
                      error: true,
                    ),
                    const SizedBox(height: 24),
                    FilledButton(
                      onPressed: () => Navigator.pop(context),
                      child: const CustomerText('Back to Home'),
                    ),
                  ] else ...[
                    CustomerText(
                      'Make it your own.',
                      style: Theme.of(context).textTheme.headlineLarge,
                    ),
                    const SizedBox(height: 12),
                    const CustomerText(
                      'A clear photo of you. One outfit you love. A new possibility.',
                    ),
                    const SizedBox(height: 20),
                    _payer(exp),
                    const SizedBox(height: 20),
                    if ((exp.usingAvatar || exp.demoModelId != null) &&
                        exp.person != null) ...[
                      SizedBox(
                        height: 200,
                        child: CustomerAssetImage(
                          experience: exp,
                          photo: exp.person!,
                          fit: BoxFit.contain,
                        ),
                      ),
                      const SizedBox(height: 12),
                      CustomerNotice(
                        exp.usingAvatar
                            ? 'Using your saved full-body photo. Changes apply to this Try-On only.'
                            : 'Using a demo model. Changes apply to this Try-On only.',
                      ),
                      const SizedBox(height: 12),
                    ],
                    Wrap(
                      spacing: 8,
                      runSpacing: 4,
                      children: [
                        OutlinedButton.icon(
                          onPressed: picking || exp.busy
                              ? null
                              : () => action(exp.chooseAvatar),
                          icon: const Icon(
                            Icons.person_outline_rounded,
                            size: 18,
                          ),
                          label: const CustomerText('My Avatar'),
                        ),
                        OutlinedButton.icon(
                          onPressed: picking || exp.busy ? null : pickDemoModel,
                          icon: const Icon(
                            Icons.people_outline_rounded,
                            size: 18,
                          ),
                          label: const CustomerText('Model'),
                        ),
                      ],
                    ),
                    const SizedBox(height: 12),
                    if (exp.avatarError != null) ...[
                      CustomerNotice(exp.avatarError!, error: true),
                      const SizedBox(height: 12),
                    ],
                    _PhotoCard(
                      label: 'Your photo',
                      buttonText: exp.person != null ? 'Change photo' : null,
                      hint:
                          'Face the camera, with the area you want to try on visible.',
                      bytes: exp.personPreview,
                      disabled: picking || exp.busy || exp.hasUncertainRequest,
                      onTap: () => pick('PERSON'),
                    ),
                    const SizedBox(height: 16),
                    if (exp.product != null)
                      PremiumPanel(
                        child: Row(
                          children: [
                            const Icon(Icons.storefront_outlined),
                            const SizedBox(width: 12),
                            Expanded(
                              child: Text(
                                exp.product?['name'] as String? ??
                                    tr(context, 'Store product'),
                              ),
                            ),
                          ],
                        ),
                      )
                    else if (exp.demoProduct != null)
                      PremiumPanel(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            const CustomerText(
                              'Selected outfit',
                              style: TextStyle(fontWeight: FontWeight.w600),
                            ),
                            const SizedBox(height: 10),
                            Row(
                              children: [
                                if (demoProductImage(
                                      exp.demoProduct!['id'] as String,
                                    )
                                    case final String image)
                                  ClipRRect(
                                    borderRadius: BorderRadius.circular(12),
                                    child: Image.asset(
                                      image,
                                      width: 82,
                                      height: 104,
                                      fit: BoxFit.contain,
                                    ),
                                  ),
                                const SizedBox(width: 12),
                                Expanded(
                                  child: Text(
                                    exp.demoProduct!['name'] as String,
                                    style: Theme.of(
                                      context,
                                    ).textTheme.titleMedium,
                                  ),
                                ),
                              ],
                            ),
                            const SizedBox(height: 8),
                            TextButton.icon(
                              onPressed: picking || exp.busy
                                  ? null
                                  : () => pick('GARMENT'),
                              icon: const Icon(
                                Icons.add_photo_alternate_outlined,
                              ),
                              label: const CustomerText('Use my own outfit'),
                            ),
                          ],
                        ),
                      )
                    else
                      _PhotoCard(
                        label: 'Your outfit',
                        hint:
                            'Choose a clear clothing photo or photograph an outfit.',
                        bytes: exp.outfitPreview,
                        disabled:
                            picking || exp.busy || exp.hasUncertainRequest,
                        onTap: () => pick('GARMENT'),
                      ),
                    const SizedBox(height: 16),
                    const CustomerText(
                      'Use good light and a plain background. Original photos expire within 7 days.',
                      style: TextStyle(
                        fontSize: 12,
                        color: CustomerColors.muted,
                      ),
                    ),
                    if (exp.run?['status'] == 'FAILED') ...[
                      const SizedBox(height: 16),
                      CustomerNotice(
                        exp.run!['message'] as String,
                        error: true,
                      ),
                    ],
                    if (exp.hasUncertainRequest) ...[
                      const SizedBox(height: 16),
                      const CustomerNotice(
                        'Your request may already be processing. Check it again to continue safely; we will reuse the same request.',
                      ),
                    ],
                    const SizedBox(height: 24),
                    FilledButton.icon(
                      onPressed:
                          picking ||
                              (!exp.canGenerate && !exp.hasUncertainRequest)
                          ? null
                          : () => action(exp.generate),
                      icon: const Icon(Icons.auto_awesome_rounded),
                      label: CustomerText(
                        exp.hasUncertainRequest
                            ? 'Check my request'
                            : 'Try on this outfit',
                      ),
                    ),
                  ],
                  if (exp.busy) ...[
                    const SizedBox(height: 16),
                    const LinearProgressIndicator(),
                    const SizedBox(height: 8),
                    const CustomerText(
                      'Please wait…',
                      textAlign: TextAlign.center,
                    ),
                  ],
                  if (error != null) ...[
                    const SizedBox(height: 16),
                    CustomerNotice(error!, error: true),
                  ],
                ],
              ),
      );
    },
  );
}

Widget _payer(CustomerExperience exp) => CustomerNotice(
  exp.run?['payer'] == 'STORE' ||
          (exp.storeSponsoredSession && exp.hasActiveStoreVisit)
      ? '${((exp.session?['store'] as Map?)?['name'] ?? 'The Store')} pays for this Try-On. Your personal credits will not be used.'
      : exp.storeSponsoredSession && !exp.hasActiveStoreVisit
      ? 'This Store visit has expired. Start a personal Try-On or scan the Store QR again.'
      : 'Personal Try-On · ${exp.remaining ?? 0} credits available. One credit is used when a result is saved.',
);

class _PhotoCard extends StatelessWidget {
  final String label, hint;
  final String? buttonText;
  final Uint8List? bytes;
  final bool disabled;
  final VoidCallback onTap;
  const _PhotoCard({
    this.buttonText,
    required this.label,
    required this.hint,
    required this.bytes,
    required this.disabled,
    required this.onTap,
  });
  @override
  Widget build(BuildContext context) => PremiumPanel(
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        if (bytes != null) ...[
          ClipRRect(
            borderRadius: BorderRadius.circular(18),
            child: Image.memory(
              bytes!,
              height: 200,
              width: double.infinity,
              fit: BoxFit.contain,
              gaplessPlayback: true,
            ),
          ),
          const SizedBox(height: 12),
        ],
        CustomerText(label, style: Theme.of(context).textTheme.titleLarge),
        const SizedBox(height: 6),
        CustomerText(
          hint,
          style: const TextStyle(fontSize: 13, color: CustomerColors.muted),
        ),
        const SizedBox(height: 14),
        OutlinedButton.icon(
          onPressed: disabled ? null : onTap,
          icon: const Icon(Icons.add_a_photo_outlined, size: 20),
          label: CustomerText(
            buttonText ?? (bytes == null ? 'Add $label' : 'Change $label'),
          ),
        ),
      ],
    ),
  );
}

Future<void> downloadCustomerResult(
  CustomerExperience exp,
  CustomerPhoto photo,
) async {
  final bytes = await exp.auth.authorizedDownload(
    '/try-on/assets/${photo.id}/download',
  );
  await exportResult(bytes, 'SelfX-${photo.id}');
}

Future<void> shareCustomerResult(
  CustomerExperience exp,
  CustomerPhoto photo,
) async {
  final bytes = await exp.auth.authorizedDownload(
    '/try-on/assets/${photo.id}/download',
  );
  final isPng =
      bytes.length >= 8 &&
      bytes[0] == 0x89 &&
      bytes[1] == 0x50 &&
      bytes[2] == 0x4e &&
      bytes[3] == 0x47 &&
      bytes[4] == 0x0d &&
      bytes[5] == 0x0a &&
      bytes[6] == 0x1a &&
      bytes[7] == 0x0a;
  final isJpeg =
      bytes.length >= 3 &&
      bytes[0] == 0xff &&
      bytes[1] == 0xd8 &&
      bytes[2] == 0xff;
  final isWebp =
      bytes.length >= 12 &&
      bytes[0] == 0x52 &&
      bytes[1] == 0x49 &&
      bytes[2] == 0x46 &&
      bytes[3] == 0x46 &&
      bytes[8] == 0x57 &&
      bytes[9] == 0x45 &&
      bytes[10] == 0x42 &&
      bytes[11] == 0x50;
  if (!isPng && !isJpeg && !isWebp) {
    throw StateError('This look cannot be shared.');
  }
  await const MethodChannel(
    'com.selfx.customer/sharing',
  ).invokeMethod<void>('shareLook', {
    'image': bytes,
    'mimeType': isPng
        ? 'image/png'
        : isJpeg
        ? 'image/jpeg'
        : 'image/webp',
  });
}

class CustomerAssetImage extends StatefulWidget {
  final CustomerExperience experience;
  final CustomerPhoto photo;
  final BoxFit fit;
  final Color backgroundColor;
  final bool cacheInMemory;
  const CustomerAssetImage({
    super.key,
    required this.experience,
    required this.photo,
    this.fit = BoxFit.cover,
    this.backgroundColor = const Color(0xFFF0E7DA),
    this.cacheInMemory = false,
  });
  @override
  State<CustomerAssetImage> createState() => _CustomerAssetImageState();
}

class _CustomerAssetImageState extends State<CustomerAssetImage> {
  Uint8List? bytes;
  bool failed = false, loading = true, retrying = false, retryScheduled = false;
  int automaticRetries = 0;
  int request = 0;
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) unawaited(load());
    });
  }

  @override
  void didUpdateWidget(CustomerAssetImage old) {
    super.didUpdateWidget(old);
    if (old.photo.id != widget.photo.id ||
        old.experience != widget.experience ||
        old.cacheInMemory != widget.cacheInMemory) {
      unawaited(load());
    }
  }

  Future<void> load() async {
    final id = ++request;
    automaticRetries = 0;
    retrying = false;
    retryScheduled = false;
    failed = false;
    final cached = widget.cacheInMemory
        ? widget.experience.cachedAssetImage(widget.photo)
        : null;
    if (cached != null) {
      setState(() {
        bytes = cached;
        loading = false;
      });
      return;
    }
    if (widget.cacheInMemory) {
      final preloaded = await widget.experience.waitForPreloadedAssetImage(
        widget.photo,
      );
      if (!mounted || id != request) return;
      if (preloaded != null) {
        setState(() {
          bytes = preloaded;
          loading = false;
        });
        return;
      }
    }
    setState(() {
      bytes = null;
      failed = false;
      loading = true;
    });
    await _fetch(id, allowAutomaticRetry: true);
  }

  Future<void> _fetch(int id, {required bool allowAutomaticRetry}) async {
    try {
      final data = await widget.experience.auth.authorized(
        '/try-on/assets/${widget.photo.id}',
      );
      if (!mounted || id != request) return;
      final url = data['url'] as String;
      final response = await http
          .get(Uri.parse(url))
          .timeout(const Duration(seconds: 30));
      if (response.statusCode < 200 || response.statusCode >= 300) {
        throw StateError('Customer image request failed.');
      }
      final imageBytes = response.bodyBytes;
      if (imageBytes.isEmpty) throw StateError('Customer image was empty.');
      if (mounted && id == request) {
        if (widget.cacheInMemory) {
          widget.experience.cacheAssetImage(widget.photo, imageBytes);
        }
        setState(() {
          bytes = imageBytes;
          loading = false;
          failed = false;
        });
      }
    } catch (_) {
      if (!mounted || id != request) return;
      if (allowAutomaticRetry) {
        await _retryWithFreshUrl(id);
      } else {
        setState(() {
          bytes = null;
          loading = false;
          failed = true;
        });
      }
    }
  }

  Future<void> _retryWithFreshUrl(int id) async {
    if (!mounted || id != request || retrying) return;
    if (automaticRetries >= 1) {
      setState(() {
        loading = false;
        failed = true;
      });
      return;
    }
    automaticRetries++;
    retrying = true;
    if (widget.cacheInMemory) {
      widget.experience.removeCachedAssetImage(widget.photo.id);
    }
    setState(() {
      bytes = null;
      loading = true;
      failed = false;
    });
    await Future<void>.delayed(const Duration(milliseconds: 350));
    if (mounted && id == request) {
      await _fetch(id, allowAutomaticRetry: false);
    }
    retrying = false;
  }

  void _scheduleDecodeRetry() {
    if (retryScheduled) return;
    retryScheduled = true;
    final id = request;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      retryScheduled = false;
      if (mounted) unawaited(_retryWithFreshUrl(id));
    });
  }

  void _scheduleDecodeFailure() {
    if (retryScheduled) return;
    retryScheduled = true;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      retryScheduled = false;
      if (mounted) {
        setState(() {
          bytes = null;
          loading = false;
          failed = true;
        });
      }
    });
  }

  @override
  Widget build(BuildContext context) => ColoredBox(
    color: widget.backgroundColor,
    child: loading
        ? const Center(child: CircularProgressIndicator(strokeWidth: 2))
        : failed || bytes == null
        ? Center(
            child: TextButton.icon(
              onPressed: () => unawaited(load()),
              icon: const Icon(Icons.refresh),
              label: const CustomerText('Reload photo'),
            ),
          )
        : Image.memory(
            bytes!,
            fit: widget.fit,
            gaplessPlayback: true,
            errorBuilder: (_, _, _) {
              if (automaticRetries == 0) {
                _scheduleDecodeRetry();
              } else {
                _scheduleDecodeFailure();
              }
              return const Center(
                child: CircularProgressIndicator(strokeWidth: 2),
              );
            },
          ),
  );

  @override
  void dispose() {
    ++request;
    super.dispose();
  }
}

class CustomerSavedScreen extends StatefulWidget {
  final CustomerExperience experience;
  final VoidCallback onHome;
  final VoidCallback onPlans;
  final Future<void> Function(Json item, bool store) onTryOnGarment;
  final Future<void> Function(Json item)? onTryOnWardrobe;
  const CustomerSavedScreen({
    super.key,
    required this.experience,
    required this.onHome,
    required this.onPlans,
    required this.onTryOnGarment,
    this.onTryOnWardrobe,
  });
  @override
  State<CustomerSavedScreen> createState() => _CustomerSavedScreenState();
}

class _CustomerSavedScreenState extends State<CustomerSavedScreen> {
  String? error;
  String? downloadingId;
  String? activeAction;
  bool showGarments = false;
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) unawaited(load());
    });
  }

  Future<void> load({bool more = false}) async {
    try {
      if (more) {
        await widget.experience.loadSaved(more: true);
      } else {
        await Future.wait([
          widget.experience.loadSaved(),
          widget.experience.loadSavedGarments(),
        ]);
      }
      if (mounted) setState(() => error = null);
    } catch (e) {
      if (mounted) setState(() => error = CustomerExperience.message(e));
    }
  }

  Future<void> download(CustomerLook look) async {
    if (downloadingId != null) return;
    setState(() {
      downloadingId = look.id;
      activeAction = 'download';
    });
    try {
      await downloadCustomerResult(widget.experience, look.result);
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: CustomerText('Look downloaded.')),
        );
      }
    } catch (caught) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: CustomerText(CustomerExperience.message(caught))),
        );
      }
    } finally {
      if (mounted) {
        setState(() {
          downloadingId = null;
          activeAction = null;
        });
      }
    }
  }

  Future<void> share(CustomerLook look) async {
    if (downloadingId != null) return;
    setState(() {
      downloadingId = look.id;
      activeAction = 'share';
    });
    try {
      await shareCustomerResult(widget.experience, look.result);
    } catch (caught) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: CustomerText(CustomerExperience.message(caught))),
        );
      }
    } finally {
      if (mounted) {
        setState(() {
          downloadingId = null;
          activeAction = null;
        });
      }
    }
  }

  Widget savedTab(bool garments, String label, IconData icon) {
    final isSelected = showGarments == garments;
    return Expanded(
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 4),
        child: Semantics(
          button: true,
          selected: isSelected,
          child: Material(
            color: isSelected
                ? CustomerColors.orange.withValues(alpha: .12)
                : Colors.white,
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(14),
              side: BorderSide(
                color: isSelected ? CustomerColors.orange : CustomerColors.line,
              ),
            ),
            clipBehavior: Clip.antiAlias,
            child: InkWell(
              onTap: () => setState(() => showGarments = garments),
              child: SizedBox(
                width: double.infinity,
                height: 48,
                child: Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 8),
                  child: Row(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      Icon(icon, size: 18, color: CustomerColors.ink),
                      const SizedBox(width: 7),
                      Flexible(
                        child: CustomerText(label, textAlign: TextAlign.center),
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
  Widget build(BuildContext context) => ListenableBuilder(
    listenable: widget.experience,
    builder: (context, _) {
      final exp = widget.experience;
      if (!showGarments && exp.savedLoading && exp.looks.isEmpty) {
        return const CustomerContentSkeleton(
          layout: CustomerSkeletonLayout.home,
        );
      }
      return RefreshIndicator(
        onRefresh: load,
        child: ListView(
          padding: const EdgeInsets.fromLTRB(24, 10, 24, 28),
          children: [
            Row(
              children: [
                Expanded(
                  child: CustomerText(
                    'Saved',
                    style: Theme.of(context).textTheme.headlineMedium,
                  ),
                ),
                if (showGarments)
                  CustomerCreditBadge(
                    remaining: exp.remaining,
                    onTap: widget.onPlans,
                    buttonKey: const ValueKey('saved-header-credits'),
                  ),
              ],
            ),
            const SizedBox(height: 14),
            Row(
              children: [
                savedTab(false, 'Looks', Icons.auto_awesome_rounded),
                savedTab(true, 'Wardrobe', Icons.checkroom_rounded),
              ],
            ),
            if (showGarments) ...[
              const SizedBox(height: 14),
              CustomerWardrobePanel(
                experience: exp,
                onTryOn: widget.onTryOnWardrobe,
                onFavourites: () => Navigator.push<void>(
                  context,
                  MaterialPageRoute(
                    builder: (_) => CustomerFavouriteProductsScreen(
                      experience: exp,
                      onTryOnGarment: widget.onTryOnGarment,
                    ),
                  ),
                ),
              ),
            ],
            if (!showGarments) ...[
              const SizedBox(height: 14),
              if (exp.remaining case final int credits when credits < 10) ...[
                Material(
                  clipBehavior: Clip.antiAlias,
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(18),
                  ),
                  child: Padding(
                    padding: EdgeInsets.zero,
                    child: Ink(
                      decoration: const BoxDecoration(
                        gradient: LinearGradient(
                          colors: [Color(0xFF9E3F08), Color(0xFFF06A08)],
                          begin: Alignment.centerLeft,
                          end: Alignment.centerRight,
                        ),
                      ),
                      child: Padding(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 16,
                          vertical: 12,
                        ),
                        child: Row(
                          children: [
                            const Icon(
                              Icons.toll_rounded,
                              color: Colors.white,
                              size: 30,
                            ),
                            const SizedBox(width: 10),
                            Expanded(
                              child: CustomerText(
                                '$credits credits left',
                                style: const TextStyle(
                                  color: Colors.white,
                                  fontWeight: FontWeight.w700,
                                  fontSize: 16,
                                ),
                              ),
                            ),
                            Container(
                              width: 1,
                              height: 30,
                              color: Colors.white.withValues(alpha: .35),
                            ),
                            const SizedBox(width: 8),
                            TextButton.icon(
                              onPressed: widget.onPlans,
                              style: TextButton.styleFrom(
                                foregroundColor: Colors.white,
                                padding: const EdgeInsets.symmetric(
                                  horizontal: 6,
                                  vertical: 10,
                                ),
                                textStyle: const TextStyle(
                                  fontWeight: FontWeight.w700,
                                ),
                              ),
                              iconAlignment: IconAlignment.end,
                              icon: const Icon(Icons.arrow_forward_rounded),
                              label: const CustomerText('Plans & credits'),
                            ),
                          ],
                        ),
                      ),
                    ),
                  ),
                ),
                const SizedBox(height: 14),
              ],
            ],
            if (error != null) ...[
              CustomerNotice(error!, error: true),
              TextButton(
                onPressed: load,
                child: const CustomerText('Try again'),
              ),
            ],
            if (!showGarments && exp.looks.isEmpty && error == null) ...[
              const SizedBox(height: 40),
              const Center(
                child: Icon(
                  Icons.bookmarks_outlined,
                  size: 54,
                  color: CustomerColors.orange,
                ),
              ),
              const SizedBox(height: 24),
              CustomerText(
                'Your first look\nis yet to come.',
                textAlign: TextAlign.center,
                style: Theme.of(context).textTheme.headlineLarge,
              ),
              const SizedBox(height: 16),
              const CustomerText(
                'Create a Try-On to start your collection. Download favourite results before they expire.',
                textAlign: TextAlign.center,
              ),
              const SizedBox(height: 24),
              OutlinedButton(
                onPressed: widget.onHome,
                child: const CustomerText('Back to Home'),
              ),
            ],
            if (!showGarments)
              for (final look in exp.looks)
                Padding(
                  padding: const EdgeInsets.only(bottom: 20),
                  child: PremiumPanel(
                    padding: EdgeInsets.zero,
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        ClipRRect(
                          borderRadius: const BorderRadius.vertical(
                            top: Radius.circular(20),
                          ),
                          child: AspectRatio(
                            aspectRatio: .75,
                            child: CustomerAssetImage(
                              experience: exp,
                              photo: look.result,
                              fit: BoxFit.contain,
                              cacheInMemory: true,
                            ),
                          ),
                        ),
                        Padding(
                          padding: const EdgeInsets.fromLTRB(16, 14, 16, 16),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Wrap(
                                spacing: 16,
                                runSpacing: 8,
                                children: [
                                  _SavedLookMeta(
                                    icon: Icons.calendar_today_rounded,
                                    label:
                                        'Expires ${_date(context, look.expiresAt)}',
                                  ),
                                  _SavedLookMeta(
                                    icon: Icons.sell_outlined,
                                    label: look.payer == 'STORE'
                                        ? 'Store sponsored'
                                        : 'Personal',
                                  ),
                                ],
                              ),
                              if (look.storeProductId != null)
                                Padding(
                                  padding: const EdgeInsets.only(top: 10),
                                  child: Row(
                                    children: [
                                      Expanded(
                                        child: CustomerText(
                                          look.nameIsDefault
                                              ? 'Store product'
                                              : look.name,
                                          maxLines: 1,
                                          overflow: TextOverflow.ellipsis,
                                          style: Theme.of(
                                            context,
                                          ).textTheme.titleMedium,
                                        ),
                                      ),
                                      if (_lookPriceLabel(look)
                                          case final price?) ...[
                                        const SizedBox(width: 12),
                                        Text(
                                          price,
                                          textAlign: TextAlign.end,
                                          style: Theme.of(context)
                                              .textTheme
                                              .titleMedium
                                              ?.copyWith(
                                                color: CustomerColors.orange,
                                                fontWeight: FontWeight.w700,
                                              ),
                                        ),
                                      ],
                                    ],
                                  ),
                                ),
                              const SizedBox(height: 14),
                              SizedBox(
                                width: double.infinity,
                                child: FilledButton.icon(
                                  onPressed: () async {
                                    await Navigator.push<void>(
                                      context,
                                      MaterialPageRoute(
                                        builder: (_) => CustomerSavedLookScreen(
                                          experience: exp,
                                          look: look,
                                        ),
                                      ),
                                    );
                                    await load();
                                  },
                                  icon: const Icon(Icons.visibility_outlined),
                                  label: const CustomerText('View look'),
                                ),
                              ),
                              const SizedBox(height: 8),
                              Row(
                                children: [
                                  Expanded(
                                    child: OutlinedButton.icon(
                                      onPressed: downloadingId == null
                                          ? () => share(look)
                                          : null,
                                      icon:
                                          downloadingId == look.id &&
                                              activeAction == 'share'
                                          ? const SizedBox(
                                              width: 18,
                                              height: 18,
                                              child: CircularProgressIndicator(
                                                strokeWidth: 2,
                                              ),
                                            )
                                          : const Icon(Icons.share_outlined),
                                      label: const CustomerText('Share'),
                                    ),
                                  ),
                                  const SizedBox(width: 10),
                                  Expanded(
                                    child: OutlinedButton.icon(
                                      onPressed: downloadingId == null
                                          ? () => download(look)
                                          : null,
                                      icon:
                                          downloadingId == look.id &&
                                              activeAction == 'download'
                                          ? const SizedBox(
                                              width: 18,
                                              height: 18,
                                              child: CircularProgressIndicator(
                                                strokeWidth: 2,
                                              ),
                                            )
                                          : const Icon(Icons.download_rounded),
                                      label: const CustomerText('Download'),
                                    ),
                                  ),
                                ],
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
            if (!showGarments && exp.hasMoreLooks)
              OutlinedButton(
                onPressed: exp.savedLoading ? null : () => load(more: true),
                child: CustomerText(
                  exp.savedLoading ? 'Loading…' : 'Load more looks',
                ),
              ),
          ],
        ),
      );
    },
  );
}

class _SavedLookMeta extends StatelessWidget {
  final IconData icon;
  final String label;
  const _SavedLookMeta({required this.icon, required this.label});

  @override
  Widget build(BuildContext context) => Row(
    mainAxisSize: MainAxisSize.min,
    children: [
      Icon(icon, size: 17, color: CustomerColors.orange),
      const SizedBox(width: 6),
      CustomerText(label, style: const TextStyle(fontSize: 13)),
    ],
  );
}

class CustomerSavedLookScreen extends StatefulWidget {
  final CustomerExperience experience;
  final CustomerLook look;
  const CustomerSavedLookScreen({
    super.key,
    required this.experience,
    required this.look,
  });
  @override
  State<CustomerSavedLookScreen> createState() =>
      _CustomerSavedLookScreenState();
}

class _CustomerSavedLookScreenState extends State<CustomerSavedLookScreen> {
  bool busy = false;
  bool favoriteBusy = false;
  String? error;

  Future<void> _toggleStoreFavorite() async {
    final productId = widget.look.storeProductId;
    if (productId == null || favoriteBusy) return;
    setState(() => favoriteBusy = true);
    try {
      await widget.experience.toggleSavedGarment('STORE', productId);
      if (mounted) setState(() => error = null);
    } catch (caught) {
      if (mounted) setState(() => error = CustomerExperience.message(caught));
    } finally {
      if (mounted) setState(() => favoriteBusy = false);
    }
  }

  Future<void> action(Future<void> Function() operation) async {
    setState(() {
      busy = true;
      error = null;
    });
    try {
      await operation();
    } catch (e) {
      if (mounted) setState(() => error = CustomerExperience.message(e));
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(
      leading: const CustomerHomeBackButton(),
      title: Text(
        widget.look.nameIsDefault ? tr(context, 'Your look') : widget.look.name,
      ),
    ),
    body: ListView(
      padding: const EdgeInsets.all(24),
      children: [
        ClipRRect(
          borderRadius: BorderRadius.circular(28),
          child: AspectRatio(
            aspectRatio: .75,
            child: Stack(
              fit: StackFit.expand,
              children: [
                CustomerAssetImage(
                  experience: widget.experience,
                  photo: widget.look.result,
                  fit: BoxFit.contain,
                  cacheInMemory: true,
                ),
                if (widget.look.storeProductId != null)
                  PositionedDirectional(
                    top: 12,
                    end: 12,
                    child: Column(
                      children: [
                        ListenableBuilder(
                          listenable: widget.experience,
                          builder: (context, _) {
                            final saved = widget.experience.isGarmentSaved(
                              'STORE',
                              widget.look.storeProductId!,
                            );
                            return IconButton.filled(
                              tooltip: tr(
                                context,
                                saved
                                    ? 'Remove from saved garments'
                                    : 'Save garment',
                              ),
                              onPressed: favoriteBusy
                                  ? null
                                  : _toggleStoreFavorite,
                              style: IconButton.styleFrom(
                                minimumSize: const Size(48, 48),
                                backgroundColor: Colors.white.withValues(
                                  alpha: .96,
                                ),
                                foregroundColor: CustomerColors.orange,
                                shadowColor: Colors.black.withValues(
                                  alpha: .16,
                                ),
                                elevation: 3,
                              ),
                              icon: Icon(
                                saved
                                    ? Icons.favorite_rounded
                                    : Icons.favorite_border_rounded,
                              ),
                            );
                          },
                        ),
                        if (_isEan13(widget.look.productBarcode))
                          const SizedBox(height: 8),
                        if (_isEan13(widget.look.productBarcode))
                          IconButton.filled(
                            tooltip: tr(context, 'Show product barcode'),
                            onPressed: () => _showProductBarcodeDialog(
                              context,
                              widget.look.productBarcode!,
                            ),
                            style: IconButton.styleFrom(
                              minimumSize: const Size(48, 48),
                              backgroundColor: Colors.white.withValues(
                                alpha: .96,
                              ),
                              foregroundColor: CustomerColors.ink,
                              shadowColor: Colors.black.withValues(alpha: .16),
                              elevation: 3,
                            ),
                            icon: const Icon(Icons.view_week_rounded),
                          ),
                      ],
                    ),
                  ),
              ],
            ),
          ),
        ),
        const SizedBox(height: 16),
        CustomerText(
          'Available until ${_date(context, widget.look.expiresAt)}',
          textAlign: TextAlign.center,
        ),
        if (widget.look.storeProductId != null &&
            (widget.look.storeName != null ||
                _lookPriceLabel(widget.look) != null)) ...[
          const SizedBox(height: 16),
          PremiumPanel(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                if (widget.look.storeName != null)
                  CustomerText('Store: ${widget.look.storeName}'),
                if (_lookPriceLabel(widget.look) case final price?) ...[
                  const SizedBox(height: 4),
                  CustomerText('Price: $price'),
                ],
              ],
            ),
          ),
        ],
        const SizedBox(height: 24),
        CustomerReportButton(
          experience: widget.experience,
          result: widget.look.result,
          disabled: busy,
        ),
        const SizedBox(height: 24),
        if (widget.look.person != null || widget.look.outfit != null) ...[
          CustomerText(
            'The starting point',
            style: Theme.of(context).textTheme.titleLarge,
          ),
          const SizedBox(height: 12),
          Row(
            children: [
              for (final entry in [
                widget.look.person,
                widget.look.outfit,
              ].whereType<CustomerPhoto>().indexed) ...[
                if (entry.$1 > 0) const SizedBox(width: 8),
                Expanded(
                  child: AspectRatio(
                    aspectRatio: .75,
                    child: ClipRRect(
                      borderRadius: BorderRadius.circular(20),
                      child: CustomerAssetImage(
                        experience: widget.experience,
                        photo: entry.$2,
                        fit: BoxFit.cover,
                      ),
                    ),
                  ),
                ),
              ],
            ],
          ),
          const SizedBox(height: 12),
          const CustomerText(
            'Original photos are available for up to 7 days.',
            style: TextStyle(fontSize: 12, color: CustomerColors.muted),
          ),
          const SizedBox(height: 24),
        ],
        FilledButton.icon(
          onPressed: busy
              ? null
              : () => action(() async {
                  await downloadCustomerResult(
                    widget.experience,
                    widget.look.result,
                  );
                  if (context.mounted) {
                    ScaffoldMessenger.of(context).showSnackBar(
                      const SnackBar(content: CustomerText('Look downloaded.')),
                    );
                  }
                }),
          icon: const Icon(Icons.download_rounded),
          label: const CustomerText('Download look'),
        ),
        TextButton(
          onPressed: busy
              ? null
              : () => action(() async {
                  final confirmed = await showDialog<bool>(
                    context: context,
                    builder: (context) => AlertDialog(
                      title: const CustomerText('Delete this look?'),
                      content: const CustomerText(
                        'This removes the saved result. Used credits are not restored.',
                      ),
                      actions: [
                        CustomerSecondaryButton(
                          onPressed: () => Navigator.pop(context, false),
                          child: const CustomerText('Cancel'),
                        ),
                        TextButton(
                          onPressed: () => Navigator.pop(context, true),
                          child: const CustomerText('Delete'),
                        ),
                      ],
                    ),
                  );
                  if (confirmed == true) {
                    await widget.experience.deleteLook(widget.look);
                    if (context.mounted) Navigator.pop(context);
                  }
                }),
          child: const CustomerText('Delete look'),
        ),
        if (error != null) CustomerNotice(error!, error: true),
      ],
    ),
  );
}

String _date(BuildContext context, DateTime value) =>
    CustomerCopy.of(context).date(value);

String? _storePriceLabel(int? amountCents, String? currency) {
  if (amountCents == null || currency == null || currency.trim().isEmpty) {
    return null;
  }
  return intl.NumberFormat.simpleCurrency(
    name: currency.toUpperCase(),
  ).format(amountCents / 100);
}

String? _lookPriceLabel(CustomerLook look) {
  final price = _storePriceLabel(look.priceAmountCents, look.priceCurrency);
  if (price == null) return null;
  return look.priceMaximumAmountCents != null &&
          look.priceMaximumAmountCents! > (look.priceAmountCents ?? 0)
      ? 'From $price'
      : price;
}

bool _isEan13(String? value) =>
    value != null && RegExp(r'^\d{13}$').hasMatch(value);

Future<void> _showProductBarcodeDialog(BuildContext context, String barcode) =>
    showDialog<void>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        title: const CustomerText('Product barcode'),
        content: SizedBox(
          width: 280,
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Container(
                width: double.infinity,
                padding: const EdgeInsets.symmetric(
                  horizontal: 14,
                  vertical: 18,
                ),
                decoration: BoxDecoration(
                  color: Colors.white,
                  border: Border.all(color: CustomerColors.line),
                  borderRadius: BorderRadius.circular(16),
                ),
                child: _Ean13Barcode(data: barcode),
              ),
              const SizedBox(height: 14),
              SelectableText(
                barcode,
                style: Theme.of(dialogContext).textTheme.titleMedium?.copyWith(
                  fontWeight: FontWeight.w700,
                  letterSpacing: 1.2,
                  fontFeatures: const [FontFeature.tabularFigures()],
                ),
              ),
            ],
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(dialogContext),
            child: const CustomerText('Done'),
          ),
        ],
      ),
    );

class CustomerStoreCatalog extends StatelessWidget {
  final CustomerExperience experience;
  final void Function(Json) onTryOn;
  final VoidCallback onLeave;
  final Future<void> Function() onRefresh;
  final VoidCallback onMore;
  const CustomerStoreCatalog({
    super.key,
    required this.experience,
    required this.onTryOn,
    required this.onLeave,
    required this.onRefresh,
    required this.onMore,
  });
  @override
  Widget build(BuildContext context) {
    final store = experience.storeVisit!['store'] as Map;
    return RefreshIndicator(
      onRefresh: onRefresh,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(16, 20, 16, 24),
        children: [
          const CustomerText(
            'YOUR STORE VISIT',
            style: TextStyle(
              fontSize: 10,
              letterSpacing: 2,
              color: CustomerColors.muted,
            ),
          ),
          const SizedBox(height: 12),
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(
                child: Text(
                  store['name'] as String,
                  style: Theme.of(context).textTheme.headlineLarge,
                ),
              ),
              TextButton.icon(
                onPressed: onLeave,
                icon: const Icon(Icons.logout_rounded, size: 18),
                label: const CustomerText('Exit Store'),
              ),
            ],
          ),
          const SizedBox(height: 16),
          CustomerNotice(
            'The Store pays · Up to ${experience.storeVisit!['dailyCustomerLimit']} Try-Ons per day. Your personal credits will not be used.',
          ),
          const SizedBox(height: 16),
          if (experience.generating || experience.hasUncertainRequest)
            FilledButton(
              onPressed: () => onTryOn({}),
              child: const CustomerText('Open current Try-On'),
            ),
          CustomerDemoCatalog(
            experience: experience,
            storeMode: true,
            onTryOn: (_, _) async {},
            onUploadPerson: (_, _) async {},
            onTryStoreProduct: (product) async => onTryOn(product),
            onRefreshStoreProducts: onRefresh,
            onMoreStoreProducts: onMore,
          ),
        ],
      ),
    );
  }
}

enum CustomerScanKind { storeQr, productBarcode }

class CustomerScanResult {
  final CustomerScanKind kind;
  final String value;
  const CustomerScanResult(this.kind, this.value);
}

class CustomerStoreScanner extends StatefulWidget {
  const CustomerStoreScanner({super.key});
  @override
  State<CustomerStoreScanner> createState() => _CustomerStoreScannerState();
}

class _CustomerStoreScannerState extends State<CustomerStoreScanner>
    with WidgetsBindingObserver {
  final text = TextEditingController();
  final scanner = MobileScannerController(
    formats: [BarcodeFormat.qrCode, BarcodeFormat.ean13],
    autoStart: false,
  );
  bool camera = false, returned = false;
  String? error;
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (!camera) return;
    if (state == AppLifecycleState.resumed) {
      unawaited(startCamera());
    } else {
      unawaited(scanner.stop());
    }
  }

  Future<void> startCamera() async {
    try {
      await scanner.start();
    } catch (_) {
      if (mounted) {
        setState(
          () => error =
              'Camera access is unavailable. Allow it in device settings, or paste the Store code below.',
        );
      }
    }
  }

  void accept(String value) {
    if (!mounted || returned) return;
    final raw = value.trim();
    final uri = Uri.tryParse(raw);
    final isStoreQr =
        RegExp(r'^[A-Za-z0-9_-]{43}$').hasMatch(raw) ||
        RegExp(r'^[A-Za-z0-9]{8}$').hasMatch(raw) ||
        (uri?.scheme == 'selfx' && uri?.host == 'store');
    final isProductBarcode = RegExp(r'^\d{13}$').hasMatch(raw);
    if (!isStoreQr && !isProductBarcode) {
      setState(
        () => error = tr(
          context,
          'Scan a SelfX Store QR or a 13-digit product barcode.',
        ),
      );
      return;
    }
    returned = true;
    unawaited(scanner.stop());
    Navigator.pop(
      context,
      CustomerScanResult(
        isProductBarcode
            ? CustomerScanKind.productBarcode
            : CustomerScanKind.storeQr,
        raw,
      ),
    );
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    unawaited(scanner.dispose());
    text.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(
      leading: const CustomerHomeBackButton(),
      title: const CustomerText('Scan a Store or product'),
    ),
    body: ListView(
      padding: const EdgeInsets.all(24),
      children: [
        CustomerText(
          'Scan. Discover.\nMake it yours.',
          style: Theme.of(context).textTheme.headlineLarge,
        ),
        const SizedBox(height: 16),
        const CustomerText(
          'Scan a Store QR to explore its catalog, or scan a product barcode to see its details.',
        ),
        const SizedBox(height: 24),
        if (camera)
          ClipRRect(
            borderRadius: BorderRadius.circular(26),
            child: SizedBox(
              height: 300,
              child: MobileScanner(
                controller: scanner,
                onDetect: (capture) {
                  for (final barcode in capture.barcodes) {
                    if (barcode.rawValue != null) {
                      accept(barcode.rawValue!);
                      break;
                    }
                  }
                },
                errorBuilder: (_, e) => const Center(
                  child: Padding(
                    padding: EdgeInsets.all(24),
                    child: CustomerText(
                      'Camera unavailable. Allow camera access in device settings or enter a Store code or product barcode below.',
                    ),
                  ),
                ),
              ),
            ),
          )
        else
          PremiumPanel(
            padding: const EdgeInsets.all(28),
            child: ConstrainedBox(
              constraints: const BoxConstraints(minHeight: 320),
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  const Icon(
                    Icons.qr_code_scanner_rounded,
                    size: 88,
                    color: CustomerColors.orange,
                  ),
                  const SizedBox(height: 20),
                  const CustomerText(
                    'The camera scans on your device. Camera frames are not uploaded.',
                  ),
                  const SizedBox(height: 20),
                  OutlinedButton(
                    onPressed: () {
                      setState(() => camera = true);
                      WidgetsBinding.instance.addPostFrameCallback(
                        (_) => unawaited(startCamera()),
                      );
                    },
                    style: OutlinedButton.styleFrom(
                      minimumSize: const Size(0, 58),
                      padding: const EdgeInsets.symmetric(horizontal: 30),
                    ),
                    child: const CustomerText('Open camera'),
                  ),
                ],
              ),
            ),
          ),
        const SizedBox(height: 24),
        TextField(
          controller: text,
          textDirection: TextDirection.ltr,
          textCapitalization: TextCapitalization.characters,
          autocorrect: false,
          enableSuggestions: false,
          inputFormatters: [
            FilteringTextInputFormatter.allow(RegExp(r'[A-Za-z0-9]')),
            LengthLimitingTextInputFormatter(13),
          ],
          decoration: InputDecoration(
            labelText: tr(
              context,
              'Or enter an 8-character Store code or 13-digit product barcode',
            ),
            constraints: const BoxConstraints(minHeight: 68),
          ),
        ),
        const SizedBox(height: 16),
        FilledButton(
          onPressed: () => accept(text.text),
          style: FilledButton.styleFrom(minimumSize: const Size(0, 60)),
          child: const CustomerText('Continue'),
        ),
        if (error != null) ...[
          const SizedBox(height: 16),
          CustomerNotice(error!, error: true),
        ],
      ],
    ),
  );
}

class CustomerScannedProductSheet extends StatefulWidget {
  final CustomerExperience experience;
  final Json result;
  final String priceText;
  const CustomerScannedProductSheet({
    super.key,
    required this.experience,
    required this.result,
    required this.priceText,
  });

  @override
  State<CustomerScannedProductSheet> createState() =>
      _CustomerScannedProductSheetState();
}

class _CustomerScannedProductSheetState
    extends State<CustomerScannedProductSheet> {
  bool descriptionExpanded = false;
  bool favoriteBusy = false;
  String? favoriteError;

  Future<void> _toggleFavorite(String productId) async {
    setState(() {
      favoriteBusy = true;
      favoriteError = null;
    });
    try {
      await widget.experience.toggleSavedGarment('STORE', productId);
      if (mounted) setState(() => favoriteError = null);
    } catch (error) {
      if (mounted)
        setState(() => favoriteError = CustomerExperience.message(error));
    } finally {
      if (mounted) setState(() => favoriteBusy = false);
    }
  }

  Future<void> _showBarcode(String barcode) =>
      _showProductBarcodeDialog(context, barcode);

  @override
  Widget build(BuildContext context) {
    final product = widget.result['product'] as Json? ?? {};
    final store = widget.result['store'] as Json? ?? {};
    final image = product['image'] as Json?;
    final imageUrl = image?['url'] as String?;
    final description = product['description'] as String?;
    final productId = product['id'] as String?;
    final barcode =
        product['scannedBarcode'] as String? ?? product['barcode'] as String?;
    final tryOnAvailable = product['tryOnAvailable'] == true;
    final showMore = (description?.length ?? 0) > 180;
    final productName =
        product['name'] as String? ?? tr(context, 'Product details');
    final storeName = store['name'] as String? ?? '—';
    final textTheme = Theme.of(context).textTheme;
    final productDetails = Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      mainAxisSize: MainAxisSize.min,
      children: [
        Center(
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 280),
            child: SizedBox(
              width: double.infinity,
              height: 300,
              child: ClipRRect(
                borderRadius: BorderRadius.circular(18),
                child: Container(
                  decoration: BoxDecoration(
                    color: CustomerColors.canvas,
                    border: Border.all(color: CustomerColors.line),
                    borderRadius: BorderRadius.circular(18),
                  ),
                  clipBehavior: Clip.antiAlias,
                  child: Stack(
                    fit: StackFit.expand,
                    children: [
                      imageUrl != null && imageUrl.isNotEmpty
                          ? Image.network(
                              imageUrl,
                              fit: BoxFit.contain,
                              semanticLabel: productName,
                              errorBuilder: (_, _, _) =>
                                  const _ProductImageFallback(),
                            )
                          : const _ProductImageFallback(),
                      PositionedDirectional(
                        top: 10,
                        end: 10,
                        child: Column(
                          children: [
                            if (productId != null)
                              ListenableBuilder(
                                listenable: widget.experience,
                                builder: (context, _) {
                                  final saved = widget.experience
                                      .isGarmentSaved('STORE', productId);
                                  return IconButton.filled(
                                    tooltip: tr(
                                      context,
                                      saved
                                          ? 'Remove from saved garments'
                                          : 'Save garment',
                                    ),
                                    onPressed: favoriteBusy
                                        ? null
                                        : () => _toggleFavorite(productId),
                                    style: IconButton.styleFrom(
                                      minimumSize: const Size(48, 48),
                                      backgroundColor: Colors.white.withValues(
                                        alpha: .96,
                                      ),
                                      foregroundColor: CustomerColors.orange,
                                      shadowColor: Colors.black.withValues(
                                        alpha: .16,
                                      ),
                                      elevation: 3,
                                    ),
                                    icon: Icon(
                                      saved
                                          ? Icons.favorite_rounded
                                          : Icons.favorite_border_rounded,
                                    ),
                                  );
                                },
                              ),
                            if (productId != null && barcode != null)
                              const SizedBox(height: 8),
                            if (barcode != null &&
                                RegExp(r'^\d{13}$').hasMatch(barcode))
                              IconButton.filled(
                                tooltip: tr(context, 'Show product barcode'),
                                onPressed: () => _showBarcode(barcode),
                                style: IconButton.styleFrom(
                                  minimumSize: const Size(48, 48),
                                  backgroundColor: Colors.white.withValues(
                                    alpha: .96,
                                  ),
                                  foregroundColor: CustomerColors.ink,
                                  shadowColor: Colors.black.withValues(
                                    alpha: .16,
                                  ),
                                  elevation: 3,
                                ),
                                icon: const Icon(Icons.view_week_rounded),
                              ),
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ),
        ),
        const SizedBox(height: 16),
        if (favoriteError != null) ...[
          CustomerNotice(favoriteError!, error: true),
          const SizedBox(height: 12),
        ],
        Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Expanded(child: Text(productName, style: textTheme.headlineMedium)),
            const SizedBox(width: 12),
            Flexible(
              child: Text(
                widget.priceText,
                textAlign: TextAlign.end,
                style: textTheme.bodyLarge?.copyWith(
                  fontWeight: FontWeight.w700,
                ),
              ),
            ),
          ],
        ),
        const SizedBox(height: 12),
        Container(
          width: double.infinity,
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            color: Colors.white.withValues(alpha: .82),
            borderRadius: BorderRadius.circular(18),
            border: Border.all(color: CustomerColors.line),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisSize: MainAxisSize.min,
            children: [
              Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Icon(
                    Icons.storefront_outlined,
                    size: 20,
                    color: CustomerColors.muted,
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Text(
                      '${tr(context, 'Store')}: $storeName',
                      style: textTheme.bodyLarge,
                    ),
                  ),
                ],
              ),
              if (!tryOnAvailable) ...[
                const SizedBox(height: 8),
                Text(
                  tr(
                    context,
                    'This product is currently unavailable for Try-On.',
                  ),
                  style: textTheme.bodyMedium?.copyWith(
                    color: Theme.of(context).colorScheme.error,
                  ),
                ),
              ],
              if (description != null && description.trim().isNotEmpty) ...[
                const SizedBox(height: 12),
                Text(
                  description,
                  maxLines: descriptionExpanded ? null : 3,
                  overflow: descriptionExpanded ? null : TextOverflow.ellipsis,
                  style: textTheme.bodyMedium,
                ),
                if (showMore)
                  Align(
                    alignment: AlignmentDirectional.centerStart,
                    child: TextButton(
                      onPressed: () => setState(
                        () => descriptionExpanded = !descriptionExpanded,
                      ),
                      child: CustomerText(
                        descriptionExpanded ? 'Read less' : 'Read more',
                      ),
                    ),
                  ),
              ],
            ],
          ),
        ),
      ],
    );

    return SafeArea(
      top: false,
      child: ConstrainedBox(
        constraints: descriptionExpanded
            ? BoxConstraints(maxHeight: MediaQuery.sizeOf(context).height * .82)
            : const BoxConstraints(),
        child: Padding(
          padding: const EdgeInsets.fromLTRB(24, 8, 24, 24),
          child: Column(
            mainAxisSize: descriptionExpanded
                ? MainAxisSize.max
                : MainAxisSize.min,
            children: [
              if (descriptionExpanded)
                Flexible(child: SingleChildScrollView(child: productDetails))
              else
                productDetails,
              const SizedBox(height: 16),
              SizedBox(
                width: double.infinity,
                child: FilledButton(
                  onPressed: tryOnAvailable
                      ? () => Navigator.pop(context, true)
                      : null,
                  style: FilledButton.styleFrom(minimumSize: const Size(0, 58)),
                  child: CustomerText(
                    tryOnAvailable ? 'Try it on' : 'Unavailable for Try-On',
                  ),
                ),
              ),
              const SizedBox(height: 8),
              SizedBox(
                width: double.infinity,
                child: CustomerSecondaryButton(
                  onPressed: () => Navigator.pop(context, false),
                  child: const CustomerText('Done'),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _Ean13Barcode extends StatelessWidget {
  final String data;
  const _Ean13Barcode({required this.data});

  @override
  Widget build(BuildContext context) => SizedBox(
    height: 82,
    child: CustomPaint(painter: _Ean13BarcodePainter(data)),
  );
}

class _Ean13BarcodePainter extends CustomPainter {
  static const _left = [
    '0001101',
    '0011001',
    '0010011',
    '0111101',
    '0100011',
    '0110001',
    '0101111',
    '0111011',
    '0110111',
    '0001011',
  ];
  static const _leftG = [
    '0100111',
    '0110011',
    '0011011',
    '0100001',
    '0011101',
    '0111001',
    '0000101',
    '0010001',
    '0001001',
    '0010111',
  ];
  static const _right = [
    '1110010',
    '1100110',
    '1101100',
    '1000010',
    '1011100',
    '1001110',
    '1010000',
    '1000100',
    '1001000',
    '1110100',
  ];
  static const _parity = [
    'LLLLLL',
    'LLGLGG',
    'LLGGLG',
    'LLGGGL',
    'LGLLGG',
    'LGGLLG',
    'LGGGLL',
    'LGLGLG',
    'LGLGGL',
    'LGGLGL',
  ];
  final String data;
  _Ean13BarcodePainter(this.data);

  @override
  void paint(Canvas canvas, Size size) {
    if (!RegExp(r'^\d{13}$').hasMatch(data)) return;
    final first = int.parse(data[0]);
    final modules = StringBuffer('101');
    for (var i = 1; i <= 6; i++) {
      final digit = int.parse(data[i]);
      modules.write(
        _parity[first][i - 1] == 'L' ? _left[digit] : _leftG[digit],
      );
    }
    modules.write('01010');
    for (var i = 7; i < 13; i++) {
      modules.write(_right[int.parse(data[i])]);
    }
    modules.write('101');

    const quietModules = 8;
    final moduleWidth = size.width / (95 + quietModules * 2);
    final normalHeight = size.height - 10;
    final guardHeight = size.height;
    final paint = Paint()..color = CustomerColors.ink;
    final bits = modules.toString();
    for (var i = 0; i < bits.length; i++) {
      if (bits[i] != '1') continue;
      final isGuard = i < 3 || (i >= 45 && i < 50) || i >= 92;
      canvas.drawRect(
        Rect.fromLTWH(
          (i + quietModules) * moduleWidth,
          0,
          moduleWidth,
          isGuard ? guardHeight : normalHeight,
        ),
        paint,
      );
    }
  }

  @override
  bool shouldRepaint(covariant _Ean13BarcodePainter oldDelegate) =>
      oldDelegate.data != data;
}

class _ProductImageFallback extends StatelessWidget {
  const _ProductImageFallback();

  @override
  Widget build(BuildContext context) => const ColoredBox(
    color: CustomerColors.tint,
    child: Center(
      child: Icon(
        Icons.checkroom_outlined,
        size: 64,
        color: CustomerColors.muted,
      ),
    ),
  );
}

class PremiumPanel extends StatelessWidget {
  final Widget child;
  final EdgeInsetsGeometry padding;
  const PremiumPanel({
    super.key,
    required this.child,
    this.padding = const EdgeInsets.all(22),
  });
  @override
  Widget build(BuildContext context) => Container(
    padding: padding,
    decoration: BoxDecoration(
      color: Colors.white.withValues(alpha: .86),
      borderRadius: BorderRadius.circular(26),
      border: Border.all(color: CustomerColors.line),
      boxShadow: const [
        BoxShadow(
          color: Color(0x06A45A23),
          blurRadius: 24,
          offset: Offset(0, 8),
        ),
      ],
    ),
    child: child,
  );
}

class CustomerFavouriteProductsScreen extends StatefulWidget {
  final CustomerExperience experience;
  final Future<void> Function(Json item, bool store) onTryOnGarment;
  const CustomerFavouriteProductsScreen({
    super.key,
    required this.experience,
    required this.onTryOnGarment,
  });
  @override
  State<CustomerFavouriteProductsScreen> createState() =>
      _CustomerFavouriteProductsScreenState();
}

class _CustomerFavouriteProductsScreenState
    extends State<CustomerFavouriteProductsScreen> {
  String? error;
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) unawaited(load());
    });
  }

  Future<void> load() async {
    try {
      await widget.experience.loadSavedGarments();
      if (mounted) setState(() => error = null);
    } catch (caught) {
      if (mounted) setState(() => error = CustomerExperience.message(caught));
    }
  }

  @override
  Widget build(BuildContext context) => ListenableBuilder(
    listenable: widget.experience,
    builder: (context, _) {
      final exp = widget.experience;
      return Scaffold(
        appBar: AppBar(title: const CustomerText('Favourite products')),
        body: RefreshIndicator(
          onRefresh: load,
          child: ListView(
            physics: const AlwaysScrollableScrollPhysics(),
            padding: const EdgeInsets.fromLTRB(24, 12, 24, 28),
            children: [
              if (error != null) ...[
                CustomerNotice(error!, error: true),
                TextButton(
                  onPressed: load,
                  child: const CustomerText('Try again'),
                ),
              ],
              if (exp.savedGarmentsLoading && exp.savedGarments.isEmpty)
                const Center(child: CircularProgressIndicator()),
              if (!exp.savedGarmentsLoading &&
                  exp.savedGarments.isEmpty &&
                  error == null) ...[
                const SizedBox(height: 40),
                const Center(
                  child: Icon(Icons.favorite_border_rounded, size: 48),
                ),
                const SizedBox(height: 14),
                const CustomerText(
                  'Your saved garments will appear here.',
                  textAlign: TextAlign.center,
                ),
              ],
              GridView.builder(
                shrinkWrap: true,
                physics: const NeverScrollableScrollPhysics(),
                itemCount: exp.savedGarments.length,
                gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                  crossAxisCount: 2,
                  crossAxisSpacing: 8,
                  mainAxisSpacing: 12,
                  childAspectRatio: .68,
                ),
                itemBuilder: (context, index) {
                  final saved = exp.savedGarments[index];
                  final product = saved['product'] as Json?;
                  final store = saved['source'] == 'STORE';
                  final canTry =
                      product != null && product['tryOnAvailable'] != false;
                  final id = saved['id'] as String;
                  final image = store
                      ? ((product?['image'] as Map?)?['url'] as String?)
                      : demoProductImage(id);
                  return ClipRRect(
                    borderRadius: BorderRadius.circular(16),
                    child: Material(
                      color: CustomerColors.canvas,
                      child: InkWell(
                        onTap: !canTry
                            ? null
                            : () => widget.onTryOnGarment(product, store),
                        child: Column(
                          children: [
                            Expanded(
                              child: Stack(
                                fit: StackFit.expand,
                                children: [
                                  image == null
                                      ? const Icon(Icons.checkroom_outlined)
                                      : store
                                      ? Image.network(
                                          image,
                                          fit: BoxFit.cover,
                                          errorBuilder: (_, _, _) => const Icon(
                                            Icons.checkroom_outlined,
                                          ),
                                        )
                                      : Image.asset(image, fit: BoxFit.cover),
                                  Align(
                                    alignment: Alignment.topRight,
                                    child: IconButton.filledTonal(
                                      tooltip: tr(
                                        context,
                                        'Remove saved garment',
                                      ),
                                      onPressed:
                                          exp.isGarmentSaving(
                                            saved['source'] as String,
                                            id,
                                          )
                                          ? null
                                          : () async {
                                              try {
                                                await exp.toggleSavedGarment(
                                                  saved['source'] as String,
                                                  id,
                                                );
                                              } catch (caught) {
                                                if (context.mounted) {
                                                  ScaffoldMessenger.of(
                                                    context,
                                                  ).showSnackBar(
                                                    SnackBar(
                                                      content: CustomerText(
                                                        CustomerExperience.message(
                                                          caught,
                                                        ),
                                                      ),
                                                    ),
                                                  );
                                                }
                                              }
                                            },
                                      icon: const Icon(Icons.favorite_rounded),
                                    ),
                                  ),
                                ],
                              ),
                            ),
                            Padding(
                              padding: const EdgeInsets.fromLTRB(4, 6, 4, 0),
                              child: Text(
                                product?['name'] as String? ??
                                    tr(context, 'Unavailable garment'),
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                textAlign: TextAlign.center,
                                style: const TextStyle(
                                  fontWeight: FontWeight.w600,
                                  fontSize: 12,
                                ),
                              ),
                            ),
                            Padding(
                              padding: const EdgeInsets.fromLTRB(8, 6, 8, 8),
                              child: SizedBox(
                                width: double.infinity,
                                child: FilledButton.icon(
                                  onPressed: !canTry
                                      ? null
                                      : () => widget.onTryOnGarment(
                                          product,
                                          store,
                                        ),
                                  style: FilledButton.styleFrom(
                                    minimumSize: const Size(0, 42),
                                    padding: const EdgeInsets.symmetric(
                                      horizontal: 8,
                                    ),
                                    textStyle: const TextStyle(
                                      fontSize: 13,
                                      fontWeight: FontWeight.w700,
                                    ),
                                  ),
                                  icon: const Icon(
                                    Icons.auto_awesome_rounded,
                                    size: 16,
                                  ),
                                  label: CustomerText(
                                    canTry ? 'Try on' : 'Try-On unavailable',
                                  ),
                                ),
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                  );
                },
              ),
            ],
          ),
        ),
      );
    },
  );
}
