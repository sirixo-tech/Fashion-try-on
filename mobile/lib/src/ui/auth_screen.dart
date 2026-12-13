import 'dart:async';
import '../l10n/customer_copy.dart';
import 'package:flutter/material.dart';
import '../auth/customer_api.dart';
import '../auth/customer_controller.dart';
import 'customer_theme.dart';
import 'customer_entry_theme.dart';
import 'customer_policy_notice.dart';
import '../l10n/customer_language_screen.dart';
import '../services/customer_public_links.dart';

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
  final policySection = GlobalKey();
  Timer? resendTimer;
  int resendWait = 0;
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
  String? error, notice, signupProof, policyError;
  String? accountErrorCode;
  CustomerController get auth => widget.controller;
  bool get signup => view == CustomerAuthView.signUp;
  bool get credentialForm => view == CustomerAuthView.signIn || signup;

  void change(CustomerAuthView next) {
    FocusScope.of(context).unfocus();
    resendTimer?.cancel();
    resendWait = 0;
    setState(() {
      view = next;
      acceptedPolicy = false;
      policyError = null;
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
    final address = email.text.trim();
    change(next);
    email.text = address;
  }

  Future<void> submit() async {
    if (signup && !ensurePolicy()) return;
    if (!(form.currentState?.validate() ?? false)) return;
    await run(() async {
      if (view == CustomerAuthView.signIn) {
        final result = await auth.signIn(email.text.trim(), password.text);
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
        final address = email.text;
        final result = await auth.signUp(name.text, address, password.text);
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
    if (signup && !ensurePolicy()) return;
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

  bool ensurePolicy() {
    if (acceptedPolicy) {
      if (policyError != null) setState(() => policyError = null);
      return true;
    }
    setState(() {
      policyError = tr(
        context,
        'Please read and accept the Terms and Privacy Policy.',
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
    password.dispose();
    name.dispose();
    code.dispose();
    resendTimer?.cancel();
    super.dispose();
  }

  Widget _header() => Row(
    children: [
      SizedBox(
        width: 48,
        child: view != CustomerAuthView.signIn
            ? IconButton(
                tooltip: tr(context, 'Back to sign in'),
                onPressed: busy ? null : () => change(CustomerAuthView.signIn),
                icon: const Icon(Icons.arrow_back_rounded),
              )
            : null,
      ),
      const Expanded(child: Center(child: CustomerBrand())),
      IconButton(
        tooltip: tr(context, 'Language'),
        onPressed: busy
            ? null
            : () => Navigator.push<void>(
                context,
                MaterialPageRoute(
                  builder: (_) => CustomerLanguageScreen(controller: auth),
                ),
              ),
        icon: const Icon(Icons.language_rounded),
      ),
    ],
  );

  Widget _socialLogin() => Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: [
      Padding(
        padding: const EdgeInsets.symmetric(vertical: 24),
        child: Row(
          children: [
            const Expanded(child: Divider()),
            Flexible(
              flex: 2,
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: 12),
                child: CustomerText(
                  'or continue with',
                  textAlign: TextAlign.center,
                  style: const TextStyle(color: CustomerColors.muted),
                ),
              ),
            ),
            const Expanded(child: Divider()),
          ],
        ),
      ),
      OutlinedButton.icon(
        onPressed: busy || !auth.capabilities.enabled
            ? null
            : () => oauth('GOOGLE'),
        icon: Image.asset(
          'assets/branding/google-g.png',
          width: 24,
          height: 24,
          excludeFromSemantics: true,
        ),
        label: const CustomerText('Continue with Google'),
      ),
    ],
  );

  Widget _accountActions() => Wrap(
    spacing: 8,
    children: [
      if (accountErrorCode == 'CUSTOMER_ACCOUNT_EXISTS')
        TextButton(
          onPressed: busy
              ? null
              : () => followAccountAction(CustomerAuthView.signIn),
          child: const CustomerText('Sign in'),
        ),
      if (accountErrorCode == 'CUSTOMER_ACCOUNT_EXISTS' ||
          accountErrorCode == 'CUSTOMER_INVALID_CREDENTIALS' ||
          accountErrorCode == 'CUSTOMER_PASSWORD_NOT_SET')
        TextButton(
          onPressed: busy
              ? null
              : () => followAccountAction(CustomerAuthView.forgot),
          child: CustomerText(
            accountErrorCode == 'CUSTOMER_ACCOUNT_EXISTS'
                ? 'Forgot password?'
                : 'Reset password',
          ),
        ),
      if (accountErrorCode == 'CUSTOMER_ACCOUNT_NOT_FOUND' ||
          accountErrorCode == 'CUSTOMER_EMAIL_VERIFICATION_REQUIRED' ||
          accountErrorCode == 'CUSTOMER_VERIFICATION_RESTART_REQUIRED')
        TextButton(
          onPressed: busy
              ? null
              : () => followAccountAction(CustomerAuthView.signUp),
          child: const CustomerText('Create account'),
        ),
    ],
  );

  Future<void> resend() => run(() async {
    final result = await auth.api.request(
      view == CustomerAuthView.verify
          ? '/auth/resend-verification'
          : '/auth/forgot-password',
      body: {
        'email': email.text.trim(),
        if (view == CustomerAuthView.verify) 'signupProof': signupProof,
      },
    );
    if (mounted) {
      startResendWait();
      setState(() => notice = result['message'] as String);
    }
  });

  @override
  Widget build(BuildContext context) {
    final signIn = view == CustomerAuthView.signIn;
    final title = switch (view) {
      CustomerAuthView.signIn => 'Welcome back',
      CustomerAuthView.signUp => 'Create account',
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
      CustomerAuthView.signIn => 'Sign in',
      CustomerAuthView.signUp => 'Create account',
      CustomerAuthView.verify => 'Verify email',
      CustomerAuthView.forgot => 'Send reset code',
      CustomerAuthView.reset => 'Reset password',
    };
    final entryTheme = customerEntryTheme(context);
    return Theme(
      data: entryTheme,
      child: Scaffold(
        backgroundColor: CustomerColors.canvas,
        body: SafeArea(
          child: LayoutBuilder(
            builder: (context, viewport) => Align(
              alignment: Alignment.topCenter,
              child: ConstrainedBox(
                constraints: const BoxConstraints(maxWidth: 520),
                child: SingleChildScrollView(
                  controller: scroll,
                  padding: const EdgeInsets.fromLTRB(24, 24, 24, 24),
                  child: AutofillGroup(
                    child: Form(
                      key: form,
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          _header(),
                          SizedBox(height: signIn ? 48 : 32),
                          if (signup) ...[
                            const Align(
                              alignment: AlignmentDirectional.centerEnd,
                              child: DecoratedBox(
                                decoration: BoxDecoration(
                                  color: CustomerColors.tint,
                                  borderRadius: BorderRadius.all(
                                    Radius.circular(24),
                                  ),
                                ),
                                child: Padding(
                                  padding: EdgeInsets.all(16),
                                  child: ExcludeSemantics(
                                    child: Icon(
                                      Icons.shopping_bag_outlined,
                                      size: 56,
                                      color: CustomerColors.orange,
                                    ),
                                  ),
                                ),
                              ),
                            ),
                            const SizedBox(height: 16),
                          ],
                          CustomerText(
                            title,
                            textAlign: signIn
                                ? TextAlign.center
                                : TextAlign.start,
                            style: entryTheme.textTheme.headlineLarge?.copyWith(
                              fontWeight: FontWeight.w700,
                            ),
                          ),
                          const SizedBox(height: 12),
                          CustomerText(
                            subtitle,
                            textAlign: signIn
                                ? TextAlign.center
                                : TextAlign.start,
                            style: entryTheme.textTheme.bodyLarge?.copyWith(
                              color: CustomerColors.muted,
                              height: 1.4,
                            ),
                          ),
                          const SizedBox(height: 32),
                          if (error != null) ...[
                            CustomerNotice(error!, error: true),
                            _accountActions(),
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
                          if (signup) ...[
                            TextFormField(
                              controller: name,
                              enabled: !busy,
                              decoration: InputDecoration(
                                labelText: tr(context, 'Your name'),
                                prefixIcon: const Icon(
                                  Icons.person_outline_rounded,
                                ),
                                counterText: '',
                              ),
                              maxLength: 160,
                              textInputAction: TextInputAction.next,
                              textCapitalization: TextCapitalization.words,
                              autofillHints: const [AutofillHints.name],
                              validator: (value) =>
                                  value == null || value.trim().isEmpty
                                  ? tr(context, 'Enter your name.')
                                  : null,
                            ),
                            const SizedBox(height: 16),
                          ],
                          TextFormField(
                            controller: email,
                            textDirection: TextDirection.ltr,
                            enabled: !busy && view != CustomerAuthView.verify,
                            decoration: InputDecoration(
                              labelText: tr(context, 'Email address'),
                              prefixIcon: const Icon(Icons.email_outlined),
                              counterText: '',
                            ),
                            keyboardType: TextInputType.emailAddress,
                            textInputAction: TextInputAction.next,
                            autocorrect: false,
                            autofillHints: const [AutofillHints.email],
                            maxLength: 320,
                            validator: validateEmail,
                          ),
                          if (view == CustomerAuthView.verify ||
                              view == CustomerAuthView.reset) ...[
                            const SizedBox(height: 16),
                            TextFormField(
                              controller: code,
                              inputFormatters: const [CustomerCodeFormatter()],
                              textDirection: TextDirection.ltr,
                              enabled: !busy,
                              decoration: InputDecoration(
                                labelText: tr(context, '6-digit email code'),
                                prefixIcon: const Icon(
                                  Icons.mark_email_read_outlined,
                                ),
                                counterText: '',
                              ),
                              keyboardType: TextInputType.number,
                              autofillHints: const [AutofillHints.oneTimeCode],
                              maxLength: 6,
                              validator: (value) =>
                                  value == null ||
                                      !RegExp(r'^\d{6}$').hasMatch(value.trim())
                                  ? tr(context, 'Enter the 6-digit code.')
                                  : null,
                            ),
                          ],
                          if (credentialForm ||
                              view == CustomerAuthView.reset) ...[
                            const SizedBox(height: 16),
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
                                prefixIcon: const Icon(
                                  Icons.lock_outline_rounded,
                                ),
                                helperText: signIn
                                    ? null
                                    : tr(
                                        context,
                                        'At least 8 characters. A passphrase works well.',
                                      ),
                                helperMaxLines: 3,
                                suffixIcon: IconButton(
                                  tooltip: tr(
                                    context,
                                    obscure ? 'Show password' : 'Hide password',
                                  ),
                                  onPressed: busy
                                      ? null
                                      : () =>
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
                          if (signIn)
                            Align(
                              alignment: AlignmentDirectional.centerEnd,
                              child: TextButton(
                                onPressed: busy
                                    ? null
                                    : () => change(CustomerAuthView.forgot),
                                child: const CustomerText('Forgot password?'),
                              ),
                            ),
                          if (signup) ...[
                            const SizedBox(height: 24),
                            Column(
                              key: policySection,
                              crossAxisAlignment: CrossAxisAlignment.stretch,
                              children: [
                                if (policyError != null) ...[
                                  _inlineAuthError(policyError!),
                                  const SizedBox(height: 12),
                                ],
                                CustomerPolicyNotice(
                                  accepted: acceptedPolicy,
                                  onChanged: busy
                                      ? null
                                      : (value) => setState(() {
                                          acceptedPolicy = value ?? false;
                                          if (acceptedPolicy) {
                                            policyError = null;
                                          }
                                        }),
                                ),
                              ],
                            ),
                          ],
                          SizedBox(height: signIn ? 12 : 24),
                          FilledButton(
                            onPressed: busy || !auth.capabilities.enabled
                                ? null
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
                          if (credentialForm && auth.identity.googleAvailable)
                            _socialLogin(),
                          if (signIn) ...[
                            const SizedBox(height: 16),
                            const CustomerText(
                              'By continuing, you agree to our',
                              textAlign: TextAlign.center,
                              style: TextStyle(
                                fontSize: 12,
                                color: CustomerColors.muted,
                              ),
                            ),
                            Wrap(
                              alignment: WrapAlignment.center,
                              spacing: 8,
                              children: [
                                TextButton(
                                  onPressed: () => customerInfo(
                                    context,
                                    'Terms',
                                    'Your SelfX account is personal. Use only images you own or have permission to use.',
                                    address: CustomerPublicLinks.terms,
                                  ),
                                  child: const CustomerText('Terms'),
                                ),
                                TextButton(
                                  onPressed: () => customerInfo(
                                    context,
                                    'Privacy',
                                    'You control your photos and account. Read the SelfX Privacy Policy for retention and deletion details.',
                                    address: CustomerPublicLinks.privacy,
                                  ),
                                  child: const CustomerText('Privacy Policy'),
                                ),
                              ],
                            ),
                          ],
                          if (view == CustomerAuthView.verify ||
                              view == CustomerAuthView.reset)
                            TextButton(
                              onPressed: busy || resendWait > 0 ? null : resend,
                              child: CustomerText(
                                resendWait > 0
                                    ? 'Resend in ${resendWait}s'
                                    : 'Send a new code',
                              ),
                            ),
                          if (credentialForm) ...[
                            const SizedBox(height: 24),
                            Wrap(
                              alignment: WrapAlignment.center,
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
                                    signup ? 'Sign in' : 'Create an account',
                                  ),
                                ),
                              ],
                            ),
                          ],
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
    );
  }
}
