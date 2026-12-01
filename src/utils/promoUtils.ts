export interface ComboOfferConfig {
  is_active: boolean;
  required_qty: number;
  required_category: string;
  reward_category: string;
}

export function normalizeCategoryName(cat?: string | null): string {
  return String(cat || '').trim().toLowerCase();
}

export function isItemMatchingRewardCategory(
  itemCategory: string | undefined | null,
  rewardCategory: string | undefined | null
): boolean {
  const normReward = normalizeCategoryName(rewardCategory);
  const normItem = normalizeCategoryName(itemCategory);
  if (!normReward || !normItem) return false;
  return normItem === normReward;
}

/**
 * Checks whether a paid cart/order item qualifies toward the combo promotion's required_qty.
 * Shared across Frontend (CartContext) and Backend (/api/orders) so eligibility never diverges.
 */
export function doesItemQualifyForCombo(
  item: { category?: string | null; name?: string | null; isFreeGift?: boolean },
  comboOffer: ComboOfferConfig | null | undefined
): boolean {
  if (!comboOffer || !comboOffer.is_active) return false;
  if (item.isFreeGift) return false;

  const normItemCat = normalizeCategoryName(item.category);
  const normItemName = normalizeCategoryName(item.name);
  const normRewardCat = normalizeCategoryName(comboOffer.reward_category);
  const normReqCat = normalizeCategoryName(comboOffer.required_category);

  // Never count items in the reward category toward unlocking the reward
  if (normRewardCat && normItemCat === normRewardCat) {
    return false;
  }
  if (normRewardCat.includes('bag') && (normItemCat.includes('bag') || /\btote\s+bag\b/i.test(normItemName))) {
    return false;
  }

  // 1. Entire store (any item outside reward_category)
  if (!normReqCat) {
    return true;
  }

  // 2. Any Jacket across all jacket categories
  if (normReqCat === 'all_jackets') {
    if (normItemCat.includes('bag') || normItemCat.includes('dress')) return false;
    return (
      normItemCat.includes('jacket') ||
      normItemCat.includes('body warmer') ||
      (normItemName.includes('jacket') && !normItemName.includes('kimono') && !normItemCat.includes('kimono'))
    );
  }

  // 3. Any Outerwear (Jackets, Kimonos, Vests, Body Warmers)
  if (normReqCat === 'all_outerwear') {
    if (normItemCat.includes('bag') || normItemCat.includes('dress')) return false;
    return (
      normItemCat.includes('jacket') ||
      normItemCat.includes('kimono') ||
      normItemCat.includes('vest') ||
      normItemCat.includes('body warmer')
    );
  }

  // 4. Specific category match (case-insensitive)
  return normItemCat === normReqCat;
}

export function getRequiredCategoryLabel(requiredCategory?: string | null, plural = false): string {
  const raw = String(requiredCategory || '').trim();
  if (!raw) return plural ? 'items' : 'item';
  if (raw.toUpperCase() === 'ALL_JACKETS') return plural ? 'jackets' : 'jacket';
  if (raw.toUpperCase() === 'ALL_OUTERWEAR') return plural ? 'outerwear pieces' : 'outerwear piece';
  const lower = raw.toLowerCase();
  if (!plural) return lower;
  return lower.endsWith('s') ? lower : `${lower}s`;
}
