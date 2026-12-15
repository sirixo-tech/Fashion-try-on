import 'dart:async';
import 'package:flutter/material.dart';
import '../experience/customer_experience.dart';
import '../l10n/customer_copy.dart';
import 'customer_theme.dart' show CustomerColors;

class CustomerStoreFollowButton extends StatefulWidget {
  final CustomerExperience experience;
  final String storeId;
  const CustomerStoreFollowButton({
    super.key,
    required this.experience,
    required this.storeId,
  });
  @override
  State<CustomerStoreFollowButton> createState() =>
      _CustomerStoreFollowButtonState();
}

class _CustomerStoreFollowButtonState extends State<CustomerStoreFollowButton> {
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted &&
          !widget.experience.followingLoaded &&
          !widget.experience.followingLoading) {
        unawaited(widget.experience.loadFollowing());
      }
    });
  }

  @override
  Widget build(BuildContext context) => ListenableBuilder(
    listenable: widget.experience,
    builder: (context, _) {
      final exp = widget.experience;
      final following = exp.isStoreFollowed(widget.storeId);
      final retry = !exp.followingLoaded && exp.followingError != null;
      final busy =
          exp.isStoreFollowing(widget.storeId) ||
          (!exp.followingLoaded && !retry);
      Future<void> action() async {
        try {
          if (retry) {
            await exp.loadFollowing();
          } else {
            await exp.toggleStoreFollow(widget.storeId);
          }
        } catch (error) {
          if (context.mounted) {
            ScaffoldMessenger.of(context).showSnackBar(
              SnackBar(
                content: CustomerText(CustomerExperience.message(error)),
              ),
            );
          }
        }
      }

      final label = CustomerText(
        busy
            ? 'Loading…'
            : retry
            ? 'Try again'
            : following
            ? 'Following'
            : 'Follow',
      );
      return Semantics(
        button: true,
        toggled: following,
        child: OutlinedButton.icon(
          onPressed: busy ? null : action,
          style: OutlinedButton.styleFrom(
            minimumSize: const Size(96, 48),
            foregroundColor: CustomerColors.orange,
            side: const BorderSide(color: CustomerColors.orange),
          ),
          icon: Icon(following ? Icons.check : Icons.add, size: 18),
          label: label,
        ),
      );
    },
  );
}
