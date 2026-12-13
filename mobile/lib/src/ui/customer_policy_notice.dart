import 'package:flutter/gestures.dart';
import 'package:flutter/material.dart';
import '../l10n/customer_copy.dart';
import '../services/customer_public_links.dart';
import 'customer_theme.dart';

class CustomerInlinePolicyNotice extends StatefulWidget {
  final bool enabled;
  const CustomerInlinePolicyNotice({super.key, this.enabled = true});

  @override
  State<CustomerInlinePolicyNotice> createState() =>
      _CustomerInlinePolicyNoticeState();
}

class _CustomerInlinePolicyNoticeState
    extends State<CustomerInlinePolicyNotice> {
  final terms = TapGestureRecognizer(), privacy = TapGestureRecognizer();

  @override
  void dispose() {
    terms.dispose();
    privacy.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    terms.onTap = widget.enabled
        ? () => customerInfo(
            context,
            'Terms & Conditions',
            'Your SelfX account is personal. Use only images you own or have permission to use.',
            address: CustomerPublicLinks.terms,
          )
        : null;
    privacy.onTap = widget.enabled
        ? () => customerInfo(
            context,
            'Privacy',
            'You control your photos and account. Read the SelfX Privacy Policy for retention and deletion details.',
            address: CustomerPublicLinks.privacy,
          )
        : null;
    const linkStyle = TextStyle(
      color: CustomerColors.ink,
      decoration: TextDecoration.underline,
      fontWeight: FontWeight.w600,
    );
    // The translated sentence controls link order and punctuation in each locale.
    final message = tr(
      context,
      'By continuing, you agree to our {p0} and {p1}.',
    );
    final spans = <TextSpan>[];
    var offset = 0;
    for (final match in RegExp(r'\{p[01]\}').allMatches(message)) {
      spans.add(TextSpan(text: message.substring(offset, match.start)));
      final isTerms = match.group(0) == '{p0}';
      spans.add(
        TextSpan(
          text: tr(context, isTerms ? 'Terms & Conditions' : 'Privacy Policy'),
          style: linkStyle,
          recognizer: isTerms ? terms : privacy,
          mouseCursor: widget.enabled
              ? SystemMouseCursors.click
              : MouseCursor.defer,
        ),
      );
      offset = match.end;
    }
    spans.add(TextSpan(text: message.substring(offset)));
    return Text.rich(
      TextSpan(children: spans),
      style: const TextStyle(
        fontSize: 12,
        height: 1.5,
        color: CustomerColors.muted,
      ),
    );
  }
}
