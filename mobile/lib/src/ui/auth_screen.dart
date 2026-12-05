import 'dart:async';
import '../l10n/customer_copy.dart';
import 'package:flutter/material.dart';
import '../auth/customer_api.dart';
import '../auth/customer_controller.dart';
import '../auth/customer_phone.dart';
import 'customer_theme.dart';
import 'customer_entry_theme.dart';
import 'customer_phone_field.dart';
import 'customer_policy_notice.dart';
import '../l10n/customer_language_screen.dart';

enum CustomerAuthView { signIn, signUp, verify, forgot, reset }

class CustomerAuthScreen extends StatefulWidget {
  final CustomerController controller;
  const CustomerAuthScreen({super.key, required this.controller});
  @override
  State<CustomerAuthScreen> createState() => _CustomerAuthScreenState();
}

class _CustomerAuthScreenState extends State<CustomerAuthScreen> {
  final scroll = ScrollController();
  final form = GlobalKey<FormState>();
  final email = TextEditingController(),
      password = TextEditingController(),
      name = TextEditingController(),
      code = TextEditingController();
  final verificationEmail = TextEditingController();
  final identifierField = GlobalKey<CustomerPhoneFieldState>();
  final mobileField = GlobalKey<CustomerPhoneFieldState>();
  final policySection = GlobalKey();
  final mobile = TextEditingController();
  Timer? resendTimer;
  Timer? mobileCooldownTimer;
  int resendWait = 0;
  int mobileCooldown = 0, mobileGuesses = 0;
  CustomerPhoneChallenge? mobileChallenge;
  void startResendWait([int seconds = 60]) {
    resendTimer?.cancel();
    resendWait = seconds;
    resendTimer = Timer.periodic(const Duration(seconds: 1), (timer) {
      if (!mounted) {
        timer.cancel();
        return;
      }
      setState(() {
        resendWait--;
        if (resendWait <= 0) timer.cancel();
      });
    });
  }

  CustomerAuthView view = CustomerAuthView.signIn;
  bool obscure = true, busy = false, acceptedPolicy = false;
  bool mobileOtp = false, mobileCodeSent = false;
  String? error, notice, signupProof, policyError;
  String? accountErrorCode;
  String? phoneDiagnostic;
  String phoneStage = 'SELFX_PREFLIGHT';
  CustomerController get auth => widget.controller;
  bool get signup => view == CustomerAuthView.signUp;
  bool get credentialForm => view == CustomerAuthView.signIn || signup;
  bool get numberSignup =>
      signup && email.text.trim().isNotEmpty && !email.text.contains('@');
  String get identifier {
    if (view == CustomerAuthView.signIn && mobileOtp) {
      return mobileField.currentState?.canonical ?? mobile.text.trim();
    }
    return email.text.contains('@')
        ? email.text.trim()
        : identifierField.currentState?.canonical ?? email.text.trim();
  }

  void change(CustomerAuthView next) {
    FocusScope.of(context).unfocus();
    resendTimer?.cancel();
    mobileCooldownTimer?.cancel();
    auth.phone.cancel();
    resendWait = 0;
    setState(() {
      view = next;
      mobileOtp = false;
      mobileCodeSent = false;
      mobileChallenge = null;
      mobileCooldown = 0;
      mobileGuesses = 0;
      acceptedPolicy = false;
      policyError = null;
      phoneDiagnostic = null;
      error = null;
      accountErrorCode = null;
      notice = null;
      password.clear();
      code.clear();
      obscure = true;
      form.currentState?.reset();
    });
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted && scroll.hasClients) {
        FocusScope.of(context).unfocus();
        scroll.jumpTo(0);
      }
    });
  }

  void setMobileOtp(bool value) {
    FocusScope.of(context).unfocus();
    auth.phone.cancel();
    mobileCooldownTimer?.cancel();
    setState(() {
      mobileOtp = value;
      accountErrorCode = null;
      mobileCodeSent = false;
      mobileChallenge = null;
      mobileCooldown = 0;
      mobileGuesses = 0;
      phoneDiagnostic = null;
      policyError = null;
      code.clear();
      error = null;
      notice = null;
      password.clear();
      form.currentState?.reset();
    });
  }

  Widget _authMethodSelector() => Container(
    padding: const EdgeInsets.all(4),
    decoration: BoxDecoration(
      color: const Color(0xFFF3F1EF),
      borderRadius: BorderRadius.circular(14),
      border: Border.all(color: CustomerColors.line),
    ),
    child: Row(
      children: [
        _authMethodButton(
          Icons.email_outlined,
          'Email',
          selected: !mobileOtp,
          onTap: () => setMobileOtp(false),
        ),
        _authMethodButton(
          Icons.phone_android_outlined,
          'Mobile (OTP)',
          selected: mobileOtp,
          onTap: () => setMobileOtp(true),
        ),
      ],
    ),
  );

  Widget _authMethodButton(
    IconData icon,
    String label, {
    required bool selected,
    required VoidCallback onTap,
  }) => Expanded(
    child: Semantics(
      selected: selected,
      button: true,
      child: Material(
        color: selected ? CustomerColors.orange : Colors.transparent,
        borderRadius: BorderRadius.circular(11),
        child: InkWell(
          onTap: busy ? null : onTap,
          borderRadius: BorderRadius.circular(11),
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 12),
            child: Row(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                Icon(icon, size: 17),
                const SizedBox(width: 6),
                Flexible(
                  child: CustomerText(
                    label,
                    textAlign: TextAlign.center,
                    style: TextStyle(
                      fontSize: 13,
                      fontWeight: FontWeight.w600,
                      color: selected ? Colors.white : CustomerColors.ink,
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    ),
  );

  Widget _signInHero(BuildContext context) => ClipRRect(
    borderRadius: BorderRadius.circular(30),
    child: SizedBox(
      height: 218,
      width: double.infinity,
      child: Stack(
        fit: StackFit.expand,
        children: [
          const DecoratedBox(
            decoration: BoxDecoration(
              gradient: LinearGradient(
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
                colors: [Color(0xFFFFFBF8), Color(0xFFFFF2E7)],
              ),
            ),
          ),
          PositionedDirectional(
            end: -22,
            bottom: -49,
            child: Transform.rotate(
              angle: -.22,
              child: Container(
                width: 240,
                height: 105,
                decoration: const BoxDecoration(
                  color: Color(0xFFFFD7B6),
                  borderRadius: BorderRadius.only(
                    topLeft: Radius.circular(140),
                    topRight: Radius.circular(36),
                    bottomLeft: Radius.circular(22),
                    bottomRight: Radius.circular(100),
                  ),
                ),
              ),
            ),
          ),
          PositionedDirectional(
            end: 32,
            bottom: -62,
            child: Transform.rotate(
              angle: -.22,
              child: Container(
                width: 215,
                height: 92,
                decoration: const BoxDecoration(
                  color: Color(0xFFFFE9D7),
                  borderRadius: BorderRadius.only(
                    topLeft: Radius.circular(130),
                    topRight: Radius.circular(30),
                    bottomLeft: Radius.circular(18),
                    bottomRight: Radius.circular(90),
                  ),
                ),
              ),
            ),
          ),
          PositionedDirectional(
            top: 16,
            start: 20,
            child: const CustomerBrand(),
          ),
          PositionedDirectional(
            top: 10,
            end: 12,
            child: IconButton(
              tooltip: tr(context, 'Language'),
              onPressed: busy
                  ? null
                  : () => Navigator.push<void>(
                      context,
                      MaterialPageRoute(
                        builder: (_) => CustomerLanguageScreen(
                          controller: widget.controller,
                        ),
                      ),
                    ),
              icon: const Icon(Icons.language_rounded, size: 27),
            ),
          ),
          PositionedDirectional(
            start: 20,
            bottom: 20,
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 300),
              child: const Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                mainAxisSize: MainAxisSize.min,
                children: [
                  CustomerText(
                    'Sign in',
                    style: TextStyle(
                      fontSize: 38,
                      height: 1.05,
                      fontWeight: FontWeight.w700,
                      color: CustomerColors.ink,
                    ),
                  ),
                  SizedBox(height: 8),
                  CustomerText(
                    'Welcome to your personal fitting room.',
                    style: TextStyle(
                      fontSize: 16,
                      height: 1.25,
                      color: CustomerColors.muted,
                    ),
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    ),
  );

  void startMobileCooldown([int seconds = 10]) {
    mobileCooldownTimer?.cancel();
    mobileCooldown = seconds.clamp(1, 86400);
    mobileCooldownTimer = Timer.periodic(const Duration(seconds: 1), (timer) {
      if (!mounted) {
        timer.cancel();
        return;
      }
      setState(() {
        mobileCooldown--;
        if (mobileCooldown <= 0) timer.cancel();
      });
    });
  }

  void mobileContactChanged() {
    if (mobileCodeSent) {
      auth.phone.cancel();
      mobileCooldownTimer?.cancel();
    }
    setState(() {
      error = null;
      accountErrorCode = null;
      phoneDiagnostic = null;
      if (mobileCodeSent) {
        mobileCodeSent = false;
        mobileChallenge = null;
        mobileCooldown = 0;
        mobileGuesses = 0;
        code.clear();
        phoneDiagnostic = null;
      }
    });
  }

  Future<void> requestMobileCode({bool resend = false}) async {
    if (busy || mobileCooldown > 0) return;
    final policyAccepted = ensurePolicy(includeSmsConsent: true);
    final contactValid = resend || (form.currentState?.validate() ?? false);
    if (!policyAccepted || !contactValid) return;
    final phone = mobileField.currentState?.canonical;
    if (phone == null) return;
    FocusScope.of(context).unfocus();
    await runMobilePhone(() async {
      phoneStage = 'SELFX_PREFLIGHT';
      if (!auth.capabilities.phone) {
        await auth.refreshCapabilities();
      }
      if (!auth.capabilities.phone || !await auth.phone.configured()) {
        throw const CustomerApiException(
          'CUSTOMER_PHONE_UNAVAILABLE',
          'Phone sign-in is not configured yet.',
        );
      }
      final result = await auth.api.request(
        '/auth/phone/request',
        body: {'phoneNumber': phone},
      );
      if (!mounted) return;
      startMobileCooldown(
        (result['resendAfterSeconds'] as num?)?.toInt() ?? 10,
      );
      phoneStage = 'FIREBASE_REQUEST';
      final challenge = await auth.phone.send(
        phone,
        result['projectId'] as String,
      );
      if (!mounted) return;
      if (challenge.idToken != null) {
        phoneStage = 'SELFX_LOGIN';
        await auth.finishPhone(challenge.idToken!, link: false);
        auth.phone.cancel();
        return;
      }
      setState(() {
        mobileChallenge = challenge;
        mobileCodeSent = true;
        mobileGuesses = 0;
        code.clear();
      });
    });
  }

  Future<void> verifyMobileCode() async {
    if (busy || mobileGuesses >= 5 || !ensurePolicy(includeSmsConsent: true)) {
      return;
    }
    if (!(form.currentState?.validate() ?? false)) return;
    await runMobilePhone(() async {
      mobileGuesses++;
      phoneStage = 'FIREBASE_VERIFY';
      final token = await auth.phone.verify(mobileChallenge!, code.text.trim());
      phoneStage = 'SELFX_LOGIN';
      await auth.finishPhone(token, link: false);
      auth.phone.cancel();
    });
  }

  Future<void> runMobilePhone(Future<void> Function() action) async {
    if (busy) return;
    FocusScope.of(context).unfocus();
    setState(() {
      busy = true;
      error = null;
      accountErrorCode = null;
      notice = null;
      phoneDiagnostic = null;
    });
    try {
      await action();
    } on CustomerApiException catch (caught) {
      if (mounted) {
        setState(() {
          error = caught.status == 429
              ? 'Too many attempts. Please try again later.'
              : caught.message;
          final safeCode =
              RegExp(r'^[A-Za-z0-9_-]{1,80}$').hasMatch(caught.code)
              ? caught.code
              : 'REQUEST_FAILED';
          accountErrorCode = caught.code;
          final accountFailure = const {
            'CUSTOMER_PHONE_NOT_LINKED',
            'CUSTOMER_ACCOUNT_NOT_FOUND',
            'CUSTOMER_ACCOUNT_UNAVAILABLE',
          }.contains(caught.code);
          phoneDiagnostic = accountFailure
              ? null
              : caught is CustomerPhoneException
              ? '${caught.stage} / ${caught.diagnosticCode}'
              : '$phoneStage / $safeCode';
          if (caught.status == 429) {
            startMobileCooldown(caught.retryAfterSeconds ?? 10);
          }
        });
      }
    } catch (_) {
      if (mounted) {
        setState(() {
          error = 'We couldn’t complete that. Please try again.';
          phoneDiagnostic = '$phoneStage / REQUEST_FAILED';
        });
      }
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  Future<void> run(Future<void> Function() action) async {
    if (busy) {
      return;
    }
    FocusScope.of(context).unfocus();
    setState(() {
      busy = true;
      error = null;
      accountErrorCode = null;
      notice = null;
    });
    try {
      await action();
    } on CustomerApiException catch (caught) {
      if (mounted) {
        setState(() {
          error = caught.code == 'OAUTH_CANCELLED' ? null : caught.message;
          accountErrorCode = caught.code;
          if (caught.code == 'CUSTOMER_CODE_COOLDOWN' ||
              caught.code == 'CUSTOMER_CODE_RATE_LIMITED') {
            startResendWait(caught.retryAfterSeconds ?? 60);
          }
          if (caught.code == 'CUSTOMER_SIGNUP_REQUIRED') {
            view = CustomerAuthView.signUp;
          }
        });
      }
    } catch (_) {
      if (mounted) {
        setState(() => error = 'We couldn’t complete that. Please try again.');
      }
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  void followAccountAction(CustomerAuthView next) {
    final address =
        view == CustomerAuthView.signIn &&
            mobileOtp &&
            next == CustomerAuthView.signUp
        ? mobileField.currentState?.canonical ?? mobile.text.trim()
        : numberSignup
        ? verificationEmail.text.trim()
        : email.text.trim();
    change(next);
    email.text = address;
  }

  Future<void> submit() async {
    if (credentialForm &&
        !ensurePolicy(includeSmsConsent: view == CustomerAuthView.signIn)) {
      return;
    }
    if (!(form.currentState?.validate() ?? false)) return;
    await run(() async {
      if (view == CustomerAuthView.signIn) {
        final result = await auth.signIn(identifier, password.text);
        if (mounted && result['verificationRequired'] == true) {
          setState(() {
            signupProof = result['signupProof'] as String;
            email.text = result['email'] as String? ?? email.text;
            view = CustomerAuthView.verify;
            startResendWait();
            password.clear();
            notice = result['message'] as String;
          });
        }
      } else if (signup) {
        final address = numberSignup ? verificationEmail.text : email.text;
        final mobile = numberSignup ? identifier : null;
        final result = await auth.signUp(
          name.text,
          address,
          password.text,
          phoneNumber: mobile,
        );
        if (mounted) {
          setState(() {
            email.text = address.trim();
            signupProof = result['signupProof'] as String;
            view = CustomerAuthView.verify;
            startResendWait();
            password.clear();
            notice = result['message'] as String;
          });
        }
      } else if (view == CustomerAuthView.verify) {
        final result = await auth.api.request(
          '/auth/verify-email',
          body: {
            'email': email.text.trim(),
            'code': code.text.trim(),
            'signupProof': signupProof,
          },
        );
        if (mounted) {
          change(CustomerAuthView.signIn);
          setState(() => notice = result['message'] as String);
        }
      } else if (view == CustomerAuthView.forgot) {
        final result = await auth.api.request(
          '/auth/forgot-password',
          body: {'email': email.text.trim()},
        );
        if (mounted) {
          setState(() {
            view = CustomerAuthView.reset;
            startResendWait();
            notice = result['message'] as String;
          });
        }
      } else {
        final result = await auth.api.request(
          '/auth/reset-password',
          body: {
            'email': email.text.trim(),
            'code': code.text.trim(),
            'password': password.text,
          },
        );
        if (mounted) {
          change(CustomerAuthView.signIn);
          setState(() => notice = result['message'] as String);
        }
      }
    });
  }

  Future<void> oauth(String provider) async {
    if (!ensurePolicy(includeSmsConsent: view == CustomerAuthView.signIn)) {
      return;
    }
    await run(() async {
      if (provider == 'GOOGLE' && !auth.capabilities.google) {
        await auth.refreshCapabilities();
        if (!auth.capabilities.google) {
          throw const CustomerApiException(
            'OAUTH_UNAVAILABLE',
            'Google sign-in could not be completed.',
          );
        }
      }
      await auth.oauth(provider, signup: true);
    });
  }

  bool ensurePolicy({bool includeSmsConsent = false}) {
    if (acceptedPolicy) {
      if (policyError != null) setState(() => policyError = null);
      return true;
    }
    setState(() {
      policyError = tr(
        context,
        includeSmsConsent
            ? 'Please accept the Terms, Privacy Policy, and SMS verification consent.'
            : 'Please read and accept the Terms and Privacy Policy.',
      );
    });
    WidgetsBinding.instance.addPostFrameCallback((_) {
      final target = policySection.currentContext;
      if (mounted && target != null) {
        Scrollable.ensureVisible(
          target,
          alignment: .72,
          duration: const Duration(milliseconds: 250),
          curve: Curves.easeOut,
        );
      }
    });
    return false;
  }

  Widget _inlineAuthError(String message) => Container(
    width: double.infinity,
    padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
    decoration: BoxDecoration(
      color: const Color(0xFFFFECE8),
      borderRadius: BorderRadius.circular(12),
    ),
    child: Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const Padding(
          padding: EdgeInsets.only(top: 1),
          child: Icon(
            Icons.error_outline_rounded,
            size: 19,
            color: Color(0xFF9A3025),
          ),
        ),
        const SizedBox(width: 8),
        Expanded(
          child: CustomerText(
            message,
            style: const TextStyle(
              color: Color(0xFF9A3025),
              fontSize: 15,
              height: 1.3,
              fontWeight: FontWeight.w600,
            ),
          ),
        ),
      ],
    ),
  );

  String? validateEmail(String? value) =>
      value == null ||
          !RegExp(r'^[^\s@]+@[^\s@]+\.[^\s@]+$').hasMatch(value.trim())
      ? tr(context, 'Enter a valid email address.')
      : null;
  String? validatePassword(String? value) {
    if (value == null || value.isEmpty) {
      return tr(context, 'Enter your password.');
    }
    if (view != CustomerAuthView.signIn && value.length < 8) {
      return tr(context, 'Use at least 8 characters.');
    }
    if (value.length > 128) return tr(context, 'Use 128 characters or fewer.');
    return null;
  }

  @override
  void dispose() {
    scroll.dispose();
    email.dispose();
    mobile.dispose();
    password.dispose();
    name.dispose();
    code.dispose();
    verificationEmail.dispose();
    resendTimer?.cancel();
    mobileCooldownTimer?.cancel();
    auth.phone.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final compact = view == CustomerAuthView.signIn;
    final title = switch (view) {
      CustomerAuthView.signIn => 'Sign in',
      CustomerAuthView.signUp => 'A little more you.\nA world of style.',
      CustomerAuthView.verify => 'Check your inbox.',
      CustomerAuthView.forgot => 'Let’s get you\nback in.',
      CustomerAuthView.reset => 'A fresh start.',
    };
    final subtitle = switch (view) {
      CustomerAuthView.signIn => 'Sign in to your personal fitting room.',
      CustomerAuthView.signUp =>
        'Create your own space to explore, try and save.',
      CustomerAuthView.verify =>
        'Enter the 6-digit code sent to your email. It expires after 10 minutes.',
      CustomerAuthView.forgot =>
        'Enter your email and we’ll send a reset code.',
      CustomerAuthView.reset =>
        'Enter your email code and choose a new password.',
    };
    final button = switch (view) {
      CustomerAuthView.signIn =>
        mobileOtp
            ? mobileCodeSent
                  ? 'Verify code'
                  : mobileCooldown > 0
                  ? 'Resend in ${mobileCooldown}s'
                  : 'Send code'
            : 'Sign in',
      CustomerAuthView.signUp => 'Create account',
      CustomerAuthView.verify => 'Verify email',
      CustomerAuthView.forgot => 'Send reset code',
      CustomerAuthView.reset => 'Reset password',
    };
    final entryTheme = customerEntryTheme(context);
    return Theme(
      data: entryTheme,
      child: Scaffold(
        backgroundColor: const Color(0xFFF1F5F5),
        body: SafeArea(
          child: LayoutBuilder(
            builder: (context, viewport) => Align(
              alignment: Alignment.topCenter,
              child: ConstrainedBox(
                constraints: const BoxConstraints(maxWidth: 520),
                child: SingleChildScrollView(
                  controller: scroll,
                  padding: EdgeInsets.fromLTRB(16, compact ? 8 : 20, 16, 20),
                  child: ConstrainedBox(
                    constraints: BoxConstraints(
                      minHeight: compact ? viewport.maxHeight - 24 : 0,
                    ),
                    child: AutofillGroup(
                      child: Form(
                        key: form,
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          mainAxisAlignment: compact
                              ? MainAxisAlignment.center
                              : MainAxisAlignment.start,
                          children: [
                            if (compact)
                              _signInHero(context)
                            else
                              Row(
                                mainAxisAlignment:
                                    MainAxisAlignment.spaceBetween,
                                children: [
                                  if (!credentialForm)
                                    IconButton(
                                      tooltip: tr(context, 'Back to sign in'),
                                      onPressed: busy
                                          ? null
                                          : () =>
                                                change(CustomerAuthView.signIn),
                                      icon: const Icon(
                                        Icons.arrow_back_rounded,
                                      ),
                                    )
                                  else
                                    const SizedBox(width: 48),
                                  Expanded(
                                    child: Center(
                                      child: CustomerBrand(compact: compact),
                                    ),
                                  ),
                                  IconButton(
                                    tooltip: tr(context, 'Language'),
                                    onPressed: busy
                                        ? null
                                        : () => Navigator.push<void>(
                                            context,
                                            MaterialPageRoute(
                                              builder: (_) =>
                                                  CustomerLanguageScreen(
                                                    controller:
                                                        widget.controller,
                                                  ),
                                            ),
                                          ),
                                    icon: const Icon(Icons.language),
                                  ),
                                ],
                              ),
                            if (!compact) ...[
                              const SizedBox(height: 32),
                              CustomerText(
                                title,
                                style: entryTheme.textTheme.headlineLarge,
                              ),
                              const SizedBox(height: 12),
                              CustomerText(
                                subtitle,
                                style: Theme.of(context).textTheme.bodyLarge
                                    ?.copyWith(color: CustomerColors.muted),
                              ),
                            ],
                            SizedBox(height: compact ? 22 : 24),
                            if (error != null) ...[
                              CustomerNotice(error!, error: true),
                              if (accountErrorCode == 'CUSTOMER_ACCOUNT_EXISTS')
                                Wrap(
                                  spacing: 8,
                                  children: [
                                    TextButton(
                                      onPressed: busy
                                          ? null
                                          : () => followAccountAction(
                                              CustomerAuthView.signIn,
                                            ),
                                      child: const CustomerText('Sign in'),
                                    ),
                                    TextButton(
                                      onPressed: busy
                                          ? null
                                          : () => followAccountAction(
                                              CustomerAuthView.forgot,
                                            ),
                                      child: const CustomerText(
                                        'Forgot password?',
                                      ),
                                    ),
                                  ],
                                ),
                              if (accountErrorCode ==
                                      'CUSTOMER_INVALID_CREDENTIALS' ||
                                  accountErrorCode ==
                                      'CUSTOMER_PASSWORD_NOT_SET')
                                TextButton(
                                  onPressed: busy
                                      ? null
                                      : () => followAccountAction(
                                          CustomerAuthView.forgot,
                                        ),
                                  child: const CustomerText('Reset password'),
                                ),
                              if (accountErrorCode ==
                                      'CUSTOMER_PHONE_NOT_LINKED' ||
                                  accountErrorCode ==
                                      'CUSTOMER_EMAIL_SIGN_IN_REQUIRED')
                                TextButton(
                                  onPressed: busy
                                      ? null
                                      : () {
                                          setMobileOtp(false);
                                          if (!email.text.contains('@')) {
                                            email.clear();
                                          }
                                        },
                                  child: const CustomerText(
                                    'Sign in with email',
                                  ),
                                ),
                              if (accountErrorCode ==
                                      'CUSTOMER_PHONE_NOT_LINKED' ||
                                  accountErrorCode ==
                                      'CUSTOMER_ACCOUNT_NOT_FOUND' ||
                                  accountErrorCode ==
                                      'CUSTOMER_EMAIL_VERIFICATION_REQUIRED' ||
                                  accountErrorCode ==
                                      'CUSTOMER_VERIFICATION_RESTART_REQUIRED')
                                TextButton(
                                  onPressed: busy
                                      ? null
                                      : () => followAccountAction(
                                          CustomerAuthView.signUp,
                                        ),
                                  child: const CustomerText('Create account'),
                                ),
                              const SizedBox(height: 16),
                            ],
                            if (notice != null) ...[
                              CustomerNotice(notice!),
                              const SizedBox(height: 16),
                            ],
                            if (!auth.capabilities.enabled) ...[
                              const CustomerNotice(
                                'Customer sign-in is not available yet. Please try again later.',
                              ),
                              const SizedBox(height: 16),
                            ],
                            if (credentialForm &&
                                !compact &&
                                auth.identity.googleAvailable) ...[
                              SizedBox(
                                width: double.infinity,
                                child: OutlinedButton.icon(
                                  onPressed: busy
                                      ? null
                                      : () => oauth('GOOGLE'),
                                  icon: Image.asset(
                                    'assets/branding/google-g.png',
                                    width: 20,
                                    height: 20,
                                    fit: BoxFit.contain,
                                    excludeFromSemantics: true,
                                  ),
                                  label: const CustomerText(
                                    'Continue with Google',
                                  ),
                                ),
                              ),
                              SizedBox(height: compact ? 6 : 12),
                            ],
                            if (credentialForm &&
                                !compact &&
                                auth.capabilities.apple &&
                                auth.identity.appleAvailable) ...[
                              SizedBox(
                                width: double.infinity,
                                child: OutlinedButton.icon(
                                  onPressed: busy ? null : () => oauth('APPLE'),
                                  icon: const Icon(
                                    Icons.apple_rounded,
                                    size: 23,
                                  ),
                                  label: const CustomerText(
                                    'Continue with Apple',
                                  ),
                                ),
                              ),
                              const SizedBox(height: 12),
                            ],
                            if (credentialForm &&
                                !compact &&
                                (auth.identity.googleAvailable ||
                                    (auth.capabilities.apple &&
                                        auth.identity.appleAvailable))) ...[
                              Padding(
                                padding: const EdgeInsets.symmetric(
                                  vertical: 7,
                                ),
                                child: Row(
                                  children: [
                                    const Expanded(child: Divider()),
                                    Flexible(
                                      flex: 4,
                                      child: Padding(
                                        padding: const EdgeInsets.symmetric(
                                          horizontal: 16,
                                        ),
                                        child: CustomerText(
                                          compact
                                              ? 'or continue with'
                                              : 'or use email',
                                          textAlign: TextAlign.center,
                                          style: const TextStyle(
                                            fontSize: 12,
                                            color: CustomerColors.muted,
                                          ),
                                        ),
                                      ),
                                    ),
                                    const Expanded(child: Divider()),
                                  ],
                                ),
                              ),
                              if (!compact) const SizedBox(height: 8),
                            ],
                            if (signup) ...[
                              TextFormField(
                                controller: name,
                                enabled: !busy,
                                decoration: InputDecoration(
                                  labelText: tr(context, 'Your name'),
                                  counterText: '',
                                ),
                                maxLength: 160,
                                textCapitalization: TextCapitalization.words,
                                autofillHints: const [AutofillHints.name],
                                validator: (value) =>
                                    value == null || value.trim().isEmpty
                                    ? tr(context, 'Enter your name.')
                                    : null,
                              ),
                              const SizedBox(height: 14),
                            ],
                            if (view == CustomerAuthView.signIn) ...[
                              _authMethodSelector(),
                              const SizedBox(height: 14),
                            ],
                            if (signup)
                              CustomerPhoneField(
                                key: identifierField,
                                controller: email,
                                countries: auth.countries,
                                label: 'Email or mobile number',
                                allowEmail: true,
                                compact: compact,
                                enabled: !busy,
                                onChanged: () => setState(() {}),
                              )
                            else if (view == CustomerAuthView.signIn &&
                                mobileOtp)
                              CustomerPhoneField(
                                key: mobileField,
                                controller: mobile,
                                countries: auth.countries,
                                label: 'Phone number',
                                allowEmail: false,
                                compact: compact,
                                enabled: !busy,
                                onChanged: mobileContactChanged,
                              )
                            else
                              TextFormField(
                                controller: email,
                                textDirection: TextDirection.ltr,
                                enabled:
                                    !busy && view != CustomerAuthView.verify,
                                decoration: InputDecoration(
                                  labelText: tr(context, 'Email address'),
                                  counterText: '',
                                ),
                                keyboardType: TextInputType.emailAddress,
                                textInputAction: TextInputAction.next,
                                autocorrect: false,
                                autofillHints: const [AutofillHints.email],
                                maxLength: 320,
                                validator: validateEmail,
                              ),
                            if (view == CustomerAuthView.signIn &&
                                mobileOtp) ...[
                              SizedBox(height: compact ? 8 : 14),
                              TextFormField(
                                key: const ValueKey('mobile-otp-code'),
                                controller: code,
                                enabled:
                                    !busy &&
                                    mobileCodeSent &&
                                    mobileGuesses < 5,
                                textDirection: TextDirection.ltr,
                                maxLength: 6,
                                keyboardType: TextInputType.number,
                                textInputAction: TextInputAction.done,
                                inputFormatters: const [
                                  CustomerCodeFormatter(),
                                ],
                                autofillHints: const [
                                  AutofillHints.oneTimeCode,
                                ],
                                decoration: InputDecoration(
                                  counterText: '',
                                  labelText: tr(context, '6-digit code'),
                                ),
                                validator: (value) => !mobileCodeSent
                                    ? null
                                    : value == null ||
                                          !RegExp(
                                            r'^\d{6}$',
                                          ).hasMatch(value.trim())
                                    ? tr(context, 'Enter the 6-digit code.')
                                    : null,
                                onFieldSubmitted: (_) {
                                  if (mobileCodeSent && !busy) {
                                    verifyMobileCode();
                                  }
                                },
                              ),
                              SizedBox(
                                height: 48,
                                child: Align(
                                  alignment: AlignmentDirectional.centerEnd,
                                  child: mobileCodeSent
                                      ? TextButton(
                                          onPressed: busy || mobileCooldown > 0
                                              ? null
                                              : () => requestMobileCode(
                                                  resend: true,
                                                ),
                                          child: CustomerText(
                                            mobileCooldown > 0
                                                ? 'Resend in ${mobileCooldown}s'
                                                : 'Send a new code',
                                          ),
                                        )
                                      : null,
                                ),
                              ),
                              const SizedBox(height: 8),
                              if (phoneDiagnostic != null) ...[
                                const SizedBox(height: 4),
                                CustomerText(
                                  'Verification error: $phoneDiagnostic',
                                  style: const TextStyle(
                                    fontSize: 12,
                                    color: CustomerColors.muted,
                                  ),
                                ),
                              ],
                              if (mobileGuesses >= 5)
                                const CustomerText(
                                  'Too many attempts. Request a new code.',
                                ),
                            ],
                            if (view == CustomerAuthView.verify ||
                                view == CustomerAuthView.reset) ...[
                              SizedBox(height: compact ? 6 : 14),
                              TextFormField(
                                controller: code,
                                inputFormatters: const [
                                  CustomerCodeFormatter(),
                                ],
                                textDirection: TextDirection.ltr,
                                enabled: !busy,
                                decoration: InputDecoration(
                                  labelText: tr(context, '6-digit email code'),
                                  counterText: '',
                                ),
                                keyboardType: TextInputType.number,
                                autofillHints: const [
                                  AutofillHints.oneTimeCode,
                                ],
                                maxLength: 6,
                                validator: (value) =>
                                    value == null ||
                                        !RegExp(
                                          r'^\d{6}$',
                                        ).hasMatch(value.trim())
                                    ? tr(context, 'Enter the 6-digit code.')
                                    : null,
                              ),
                            ],
                            if ((credentialForm && !mobileOtp) ||
                                view == CustomerAuthView.reset) ...[
                              SizedBox(height: compact ? 6 : 14),
                              TextFormField(
                                controller: password,
                                textDirection: TextDirection.ltr,
                                enabled: !busy,
                                obscureText: obscure,
                                enableSuggestions: false,
                                autocorrect: false,
                                autofillHints: [
                                  signup || view == CustomerAuthView.reset
                                      ? AutofillHints.newPassword
                                      : AutofillHints.password,
                                ],
                                decoration: InputDecoration(
                                  labelText: tr(
                                    context,
                                    view == CustomerAuthView.reset
                                        ? 'New password'
                                        : 'Password',
                                  ),
                                  helperText: trNullable(
                                    context,
                                    view != CustomerAuthView.signIn
                                        ? 'At least 8 characters. A passphrase works well.'
                                        : null,
                                  ),
                                  suffixIcon: IconButton(
                                    tooltip: tr(
                                      context,
                                      obscure
                                          ? 'Show password'
                                          : 'Hide password',
                                    ),
                                    onPressed: () =>
                                        setState(() => obscure = !obscure),
                                    icon: Icon(
                                      obscure
                                          ? Icons.visibility_outlined
                                          : Icons.visibility_off_outlined,
                                    ),
                                  ),
                                ),
                                validator: validatePassword,
                                onFieldSubmitted: (_) {
                                  if (!busy) submit();
                                },
                              ),
                            ],
                            if (view == CustomerAuthView.signIn && !mobileOtp)
                              Align(
                                alignment: AlignmentDirectional.centerEnd,
                                child: TextButton(
                                  onPressed: busy
                                      ? null
                                      : () => change(CustomerAuthView.forgot),
                                  child: const CustomerText('Forgot password?'),
                                ),
                              ),
                            if (numberSignup) ...[
                              const SizedBox(height: 14),
                              TextFormField(
                                key: const ValueKey(
                                  'signup-verification-email',
                                ),
                                controller: verificationEmail,
                                decoration: InputDecoration(
                                  labelText: tr(context, 'Email address'),
                                  helperText: tr(
                                    context,
                                    'Your verification code will be sent to this email.',
                                  ),
                                  helperMaxLines: 3,
                                ),
                                keyboardType: TextInputType.emailAddress,
                                textDirection: TextDirection.ltr,
                                autofillHints: const [AutofillHints.email],
                                validator: validateEmail,
                                maxLength: 320,
                                enabled: !busy,
                              ),
                            ],
                            if (credentialForm) ...[
                              SizedBox(
                                height: compact ? (mobileOtp ? 18 : 14) : 20,
                              ),
                              Column(
                                key: policySection,
                                crossAxisAlignment: CrossAxisAlignment.stretch,
                                children: [
                                  if (policyError != null) ...[
                                    _inlineAuthError(policyError!),
                                    const SizedBox(height: 10),
                                  ],
                                  Center(
                                    child: CustomerPolicyNotice(
                                      accepted: acceptedPolicy,
                                      includeSmsConsent:
                                          view == CustomerAuthView.signIn,
                                      onChanged: busy
                                          ? null
                                          : (value) => setState(() {
                                              acceptedPolicy = value ?? false;
                                              if (acceptedPolicy) {
                                                policyError = null;
                                              }
                                            }),
                                    ),
                                  ),
                                ],
                              ),
                              SizedBox(height: compact ? 10 : 20),
                            ] else
                              const SizedBox(height: 20),
                            SizedBox(
                              width: double.infinity,
                              child: FilledButton(
                                onPressed:
                                    busy ||
                                        !auth.capabilities.enabled ||
                                        (mobileOtp &&
                                            view == CustomerAuthView.signIn &&
                                            !mobileCodeSent &&
                                            mobileCooldown > 0) ||
                                        (mobileOtp &&
                                            view == CustomerAuthView.signIn &&
                                            mobileCodeSent &&
                                            mobileGuesses >= 5)
                                    ? null
                                    : mobileOtp &&
                                          view == CustomerAuthView.signIn
                                    ? mobileCodeSent
                                          ? verifyMobileCode
                                          : requestMobileCode
                                    : submit,
                                child: busy
                                    ? const SizedBox(
                                        width: 22,
                                        height: 22,
                                        child: CircularProgressIndicator(
                                          strokeWidth: 2,
                                          color: Colors.white,
                                        ),
                                      )
                                    : CustomerText(button),
                              ),
                            ),
                            if (compact &&
                                credentialForm &&
                                (auth.identity.googleAvailable ||
                                    (auth.capabilities.apple &&
                                        auth.identity.appleAvailable))) ...[
                              Padding(
                                padding: const EdgeInsets.symmetric(
                                  vertical: 16,
                                ),
                                child: Row(
                                  children: [
                                    const Expanded(child: Divider()),
                                    Padding(
                                      padding: const EdgeInsets.symmetric(
                                        horizontal: 14,
                                      ),
                                      child: CustomerText(
                                        'or continue with',
                                        textAlign: TextAlign.center,
                                        style: const TextStyle(
                                          fontSize: 13,
                                          color: CustomerColors.muted,
                                        ),
                                      ),
                                    ),
                                    const Expanded(child: Divider()),
                                  ],
                                ),
                              ),
                              if (auth.identity.googleAvailable) ...[
                                SizedBox(
                                  width: double.infinity,
                                  child: OutlinedButton.icon(
                                    onPressed: busy
                                        ? null
                                        : () => oauth('GOOGLE'),
                                    icon: Image.asset(
                                      'assets/branding/google-g.png',
                                      width: 20,
                                      height: 20,
                                      fit: BoxFit.contain,
                                      excludeFromSemantics: true,
                                    ),
                                    label: const CustomerText(
                                      'Continue with Google',
                                    ),
                                  ),
                                ),
                                if (auth.capabilities.apple &&
                                    auth.identity.appleAvailable)
                                  const SizedBox(height: 10),
                              ],
                              if (auth.capabilities.apple &&
                                  auth.identity.appleAvailable)
                                SizedBox(
                                  width: double.infinity,
                                  child: OutlinedButton.icon(
                                    onPressed: busy
                                        ? null
                                        : () => oauth('APPLE'),
                                    icon: const Icon(
                                      Icons.apple_rounded,
                                      size: 23,
                                    ),
                                    label: const CustomerText(
                                      'Continue with Apple',
                                    ),
                                  ),
                                ),
                            ],
                            if (view == CustomerAuthView.verify ||
                                view == CustomerAuthView.reset)
                              TextButton(
                                onPressed: busy || resendWait > 0
                                    ? null
                                    : () => run(() async {
                                        final result = await auth.api.request(
                                          view == CustomerAuthView.verify
                                              ? '/auth/resend-verification'
                                              : '/auth/forgot-password',
                                          body: {
                                            'email': email.text.trim(),
                                            if (view == CustomerAuthView.verify)
                                              'signupProof': signupProof,
                                          },
                                        );
                                        if (mounted) {
                                          startResendWait();
                                          setState(
                                            () => notice =
                                                result['message'] as String,
                                          );
                                        }
                                      }),
                                child: CustomerText(
                                  resendWait > 0
                                      ? 'Resend in ${resendWait}s'
                                      : 'Send a new code',
                                ),
                              ),
                            SizedBox(height: compact ? 4 : 20),
                            if (credentialForm)
                              Center(
                                child: Wrap(
                                  crossAxisAlignment: WrapCrossAlignment.center,
                                  children: [
                                    CustomerText(
                                      signup
                                          ? 'Already have an account?'
                                          : 'New to SelfX?',
                                      style: const TextStyle(
                                        color: CustomerColors.muted,
                                      ),
                                    ),
                                    TextButton(
                                      onPressed: busy
                                          ? null
                                          : () => change(
                                              signup
                                                  ? CustomerAuthView.signIn
                                                  : CustomerAuthView.signUp,
                                            ),
                                      child: CustomerText(
                                        signup
                                            ? 'Sign in'
                                            : 'Create an account',
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                            if (view == CustomerAuthView.signIn)
                              const Center(
                                child: CustomerText(
                                  'Your style. Your space.',
                                  style: TextStyle(
                                    fontSize: 12,
                                    color: CustomerColors.muted,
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
          ),
        ),
      ),
    );
  }
}
