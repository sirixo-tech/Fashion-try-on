import 'package:flutter/material.dart';

import '../experience/customer_experience.dart';
import '../l10n/customer_copy.dart';
import 'customer_demo_catalog.dart';

/// Uses only the catalog already available in this customer or Store visit.
List<Json> suggestedResultGarments(CustomerExperience experience) {
  final catalog = experience.storeProductMode
      ? experience.products
      : experience.demoProducts;
  final current = experience.storeProductMode
      ? experience.product
      : experience.demoProduct;
  final currentId = current?['id'];
  final interestCategory = experience.auth.profile?.interests
      .where((value) => value == 'WOMEN' || value == 'MEN')
      .firstOrNull;
  final currentCategory = current?['category'];
  final preferredCategory =
      interestCategory ??
      (currentCategory == 'WOMEN' || currentCategory == 'MEN'
          ? currentCategory as String
          : null);
  final type = current?['type'] ?? current?['garmentCategory'];
  final available = catalog.indexed
      .where((entry) => entry.$2['id'] != currentId)
      .toList();
  if (available.isEmpty) return const [];
  final currentIndex = catalog.indexWhere((item) => item['id'] == currentId);
  int categoryPriority(Json item) {
    if (preferredCategory == null) return 0;
    final candidate = item['category'];
    if (candidate == preferredCategory) return 0;
    if (candidate == 'UNISEX' || candidate == 'ALL' || candidate == null) {
      return 1;
    }
    return 2;
  }

  int score(Json item) {
    final candidateType = item['type'] ?? item['garmentCategory'];
    if (type == 'TOP' && candidateType == 'BOTTOM' ||
        type == 'BOTTOM' && candidateType == 'TOP') {
      return 0;
    }
    if (type != null && candidateType == type) return 1;
    return 2;
  }

  available.sort((a, b) {
    final byCategory = categoryPriority(a.$2).compareTo(categoryPriority(b.$2));
    if (byCategory != 0) return byCategory;
    final byType = score(a.$2).compareTo(score(b.$2));
    if (byType != 0) return byType;
    final aDistance = (a.$1 - currentIndex + catalog.length) % catalog.length;
    final bDistance = (b.$1 - currentIndex + catalog.length) % catalog.length;
    return aDistance.compareTo(bDistance);
  });
  return available.map((entry) => entry.$2).toList();
}

class CustomerResultSuggestions extends StatelessWidget {
  final CustomerExperience experience;
  final Future<void> Function(Json item) onSelect;
  final bool disabled;
  final bool compact;
  const CustomerResultSuggestions({
    super.key,
    required this.experience,
    required this.onSelect,
    this.disabled = false,
    this.compact = false,
  });

  @override
  Widget build(BuildContext context) {
    final suggestions = suggestedResultGarments(experience);
    if (suggestions.isEmpty) return const SizedBox.shrink();
    return Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        SizedBox(height: compact ? 0 : 14),
        CustomerText(
          'Try another look',
          style: TextStyle(
            fontSize: compact ? 13 : 16,
            fontWeight: FontWeight.w700,
            color: compact ? Colors.white : null,
          ),
        ),
        SizedBox(height: compact ? 6 : 8),
        SizedBox(
          height: compact ? 108 : 168,
          child: ListView.separated(
            scrollDirection: Axis.horizontal,
            itemCount: suggestions.length,
            separatorBuilder: (_, _) => const SizedBox(width: 10),
            itemBuilder: (context, index) {
              final item = suggestions[index];
              final image = experience.storeProductMode
                  ? ((item['image'] as Map?)?['url'] as String?)
                  : demoProductImage(item['id'] as String);
              return InkWell(
                key: ValueKey('suggested-${item['id']}'),
                onTap: disabled ? null : () => onSelect(item),
                borderRadius: BorderRadius.circular(14),
                child: Container(
                  width: compact ? 82 : 122,
                  decoration: BoxDecoration(
                    borderRadius: BorderRadius.circular(14),
                  ),
                  clipBehavior: Clip.antiAlias,
                  child: Column(
                    children: [
                      Expanded(
                        child: Stack(
                          fit: StackFit.expand,
                          children: [
                            image == null
                                ? const Icon(Icons.checkroom_outlined)
                                : experience.storeProductMode
                                ? Image.network(image, fit: BoxFit.cover)
                                : Image.asset(image, fit: BoxFit.cover),
                            Align(
                              alignment: Alignment.topRight,
                              child: IconButton.filledTonal(
                                tooltip:
                                    experience.isGarmentSaved(
                                      experience.storeProductMode
                                          ? 'STORE'
                                          : 'DEMO',
                                      item['id'] as String,
                                    )
                                    ? 'Remove from saved garments'
                                    : 'Save garment',
                                onPressed: () async {
                                  try {
                                    await experience.toggleSavedGarment(
                                      experience.storeProductMode
                                          ? 'STORE'
                                          : 'DEMO',
                                      item['id'] as String,
                                    );
                                  } catch (error) {
                                    if (context.mounted) {
                                      ScaffoldMessenger.of(
                                        context,
                                      ).showSnackBar(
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
                                  experience.isGarmentSaved(
                                        experience.storeProductMode
                                            ? 'STORE'
                                            : 'DEMO',
                                        item['id'] as String,
                                      )
                                      ? Icons.favorite_rounded
                                      : Icons.favorite_border_rounded,
                                  size: compact ? 15 : 18,
                                ),
                                style: compact
                                    ? IconButton.styleFrom(
                                        minimumSize: const Size(28, 28),
                                        padding: EdgeInsets.zero,
                                      )
                                    : null,
                              ),
                            ),
                          ],
                        ),
                      ),
                      Padding(
                        padding: EdgeInsets.symmetric(
                          vertical: compact ? 3 : 6,
                        ),
                        child: Text(
                          item['name'] as String? ?? tr(context, 'Outfit'),
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          textAlign: TextAlign.center,
                          style: TextStyle(
                            fontSize: compact ? 9 : 11,
                            fontWeight: FontWeight.w600,
                            color: compact ? Colors.white : null,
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
      ],
    );
  }
}
