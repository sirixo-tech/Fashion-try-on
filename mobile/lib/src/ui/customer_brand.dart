import '../services/customer_branding.dart';
import '../l10n/customer_copy.dart';
import 'package:flutter/material.dart';

/// The approved logo asset; independent from web/kiosk presentation widgets.
class CustomerBrand extends StatelessWidget {
  static const asset = 'assets/branding/selfx-logo.png';
  final bool compact;
  final String? logoUrl;
  const CustomerBrand({super.key, this.compact = false, this.logoUrl});

  @override
  Widget build(BuildContext context) => Semantics(
    label: tr(context, 'SelfX'),
    image: true,
    child: ExcludeSemantics(
      child: ValueListenableBuilder<String?>(
        valueListenable: CustomerBranding.logo,
        builder: (context, platform, _) {
          Widget bundled() => Image.asset(
            asset,
            width: compact ? 112 : 164,
            height: compact ? 42 : 61,
            fit: BoxFit.contain,
            filterQuality: FilterQuality.high,
          );
          Widget remote(String url, Widget Function() fallback) =>
              Image.network(
                url,
                width: compact ? 112 : 164,
                height: compact ? 42 : 61,
                fit: BoxFit.contain,
                cacheWidth: 512,
                errorBuilder: (_, _, _) => fallback(),
              );
          Widget defaultLogo() =>
              platform == null ? bundled() : remote(platform, bundled);
          return logoUrl == null || logoUrl == platform
              ? defaultLogo()
              : remote(logoUrl!, defaultLogo);
        },
      ),
    ),
  );
}
