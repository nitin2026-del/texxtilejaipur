export interface ComboOfferRule {
  id: string;
  is_active: boolean;
  required_qty: number;
  /** Multiple categories that count together toward required_qty (empty array = any store item outside reward_category) */
  required_categories: string[];
  /** Legacy single-category field kept in sync for backward compatibility */
  required_category?: string;
  reward_qty: number;
  reward_category: string;
}

export interface ComboOfferConfig {
  is_active: boolean;
  /** When true, buying multiple qualifying sets unlocks multiple free gifts; when false, caps at 1 rule reward per order */
  allow_stacking?: boolean;
  rules: ComboOfferRule[];
  // Legacy top-level fields kept synced with the first active rule for backward compatibility
  required_qty?: number;
  required_category?: string;
  reward_category?: string;
}

export interface EvaluatableItem {
  id?: string;
  category?: string | null;
  name?: string | null;
  quantity?: number;
  isFreeGift?: boolean;
}

export interface ComboEvaluationResult {
  isActive: boolean;
  isEligible: boolean;
  maxFreeGifts: number;
  allowedRewardCategories: string[];
  primaryRewardCategory: string;
  totalMatchingItems: number;
  progressHint: {
    remainingQty: number;
    requiredQty: number;
    currentQty: number;
    categoryLabel: string;
    rewardCategory: string;
    ruleId: string;
  } | null;
  matchedRuleIds: string[];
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

export function isItemMatchingAnyRewardCategory(
  itemCategory: string | undefined | null,
  rewardCategories: string[]
): boolean {
  if (!itemCategory || !Array.isArray(rewardCategories) || rewardCategories.length === 0) {
    return false;
  }
  return rewardCategories.some((rc) => isItemMatchingRewardCategory(itemCategory, rc));
}

export function normalizeComboOfferConfig(raw: any): ComboOfferConfig | null {
  if (!raw || typeof raw !== 'object') return null;

  let rules: ComboOfferRule[] = [];

  if (Array.isArray(raw.rules) && raw.rules.length > 0) {
    rules = raw.rules.map((r: any, idx: number) => {
      let reqCats: string[] = [];
      if (Array.isArray(r?.required_categories)) {
        reqCats = r.required_categories
          .map((c: any) => String(c || '').trim())
          .filter(Boolean);
      } else if (typeof r?.required_category === 'string' && r.required_category.trim()) {
        reqCats = r.required_category
          .split(',')
          .map((c: string) => c.trim())
          .filter(Boolean);
      }

      const rewardCat = String(r?.reward_category || raw?.reward_category || '').trim();
      return {
        id: String(r?.id || `rule-${idx + 1}`),
        is_active: r?.is_active !== false,
        required_qty: Math.max(1, parseInt(String(r?.required_qty ?? '1'), 10) || 1),
        required_categories: reqCats,
        required_category: reqCats[0] || '',
        reward_qty: Math.max(1, parseInt(String(r?.reward_qty ?? '1'), 10) || 1),
        reward_category: rewardCat,
      };
    });
  } else if (raw.reward_category || raw.required_category || raw.required_qty) {
    // Legacy single-rule config fallback
    const singleCat = String(raw.required_category || '').trim();
    const rewardCat = String(raw.reward_category || '').trim();
    rules = [
      {
        id: 'rule-1',
        is_active: true,
        required_qty: Math.max(1, parseInt(String(raw.required_qty ?? '2'), 10) || 2),
        required_categories: singleCat ? [singleCat] : [],
        required_category: singleCat,
        reward_qty: 1,
        reward_category: rewardCat,
      },
    ];
  }

  const firstActive = rules.find((r) => r.is_active && r.reward_category) || rules[0];

  return {
    is_active: Boolean(raw.is_active),
    allow_stacking: Boolean(raw.allow_stacking),
    rules,
    required_qty: firstActive?.required_qty ?? 2,
    required_category: firstActive?.required_categories?.[0] ?? '',
    reward_category: firstActive?.reward_category ?? '',
  };
}

function matchesSingleCategoryToken(
  normItemCat: string,
  normItemName: string,
  rawToken: string
): boolean {
  const token = normalizeCategoryName(rawToken);
  if (!token || token === 'any' || token === 'all') return true;

  if (token === 'all_jackets') {
    if (normItemCat.includes('bag') || normItemCat.includes('dress')) return false;
    return (
      normItemCat.includes('jacket') ||
      normItemCat.includes('body warmer') ||
      (normItemName.includes('jacket') &&
        !normItemName.includes('kimono') &&
        !normItemCat.includes('kimono'))
    );
  }

  if (token === 'all_suzani_jackets') {
    if (normItemCat.includes('bag') || normItemCat.includes('dress')) return false;
    return (
      (normItemCat.includes('suzani') && normItemCat.includes('jacket')) ||
      (normItemName.includes('suzani') && normItemName.includes('jacket'))
    );
  }

  if (token === 'all_outerwear') {
    if (normItemCat.includes('bag') || normItemCat.includes('dress')) return false;
    return (
      normItemCat.includes('jacket') ||
      normItemCat.includes('kimono') ||
      normItemCat.includes('vest') ||
      normItemCat.includes('body warmer')
    );
  }

  return normItemCat === token;
}

export function doesItemMatchRule(
  item: { category?: string | null; name?: string | null; isFreeGift?: boolean },
  rule: ComboOfferRule
): boolean {
  if (!rule || !rule.is_active || !rule.reward_category) return false;
  if (item.isFreeGift) return false;

  const normItemCat = normalizeCategoryName(item.category);
  const normItemName = normalizeCategoryName(item.name);
  const normRewardCat = normalizeCategoryName(rule.reward_category);

  // Never count items in the reward category toward unlocking the reward
  if (normRewardCat && normItemCat === normRewardCat) return false;
  if (
    normRewardCat.includes('bag') &&
    (normItemCat.includes('bag') || /\btote\s+bag\b/i.test(normItemName))
  ) {
    return false;
  }

  const reqCats = Array.isArray(rule.required_categories) ? rule.required_categories : [];
  if (reqCats.length === 0) {
    return true;
  }

  return reqCats.some((token) => matchesSingleCategoryToken(normItemCat, normItemName, token));
}

export function getRuleCategoryLabel(rule: ComboOfferRule, plural = false): string {
  const cats = (rule.required_categories || []).filter(Boolean);
  if (cats.length === 0) return plural ? 'items' : 'item';
  if (cats.length === 1) return getRequiredCategoryLabel(cats[0], plural);
  // Check if all selected categories are suzani jackets
  if (cats.every((c) => c.toLowerCase().includes('suzani'))) {
    return plural ? 'Suzani jackets' : 'Suzani jacket';
  }
  if (cats.every((c) => c.toLowerCase().includes('jacket'))) {
    return plural ? 'eligible jackets' : 'eligible jacket';
  }
  const formatted = cats.slice(0, 2).map((c) => getRequiredCategoryLabel(c, plural));
  return cats.length > 2 ? `${formatted.join(' / ')} + more` : formatted.join(' or ');
}

export function getRequiredCategoryLabel(requiredCategory?: string | null, plural = false): string {
  const raw = String(requiredCategory || '').trim();
  if (!raw) return plural ? 'items' : 'item';
  const upper = raw.toUpperCase();
  if (upper === 'ALL_JACKETS') return plural ? 'jackets' : 'jacket';
  if (upper === 'ALL_SUZANI_JACKETS') return plural ? 'Suzani jackets' : 'Suzani jacket';
  if (upper === 'ALL_OUTERWEAR') return plural ? 'outerwear pieces' : 'outerwear piece';
  const lower = raw.toLowerCase();
  if (!plural) return lower;
  return lower.endsWith('s') ? lower : `${lower}s`;
}

/**
 * Evaluates all active promotion rules against the cart/order items.
 * Shared identically between Frontend (CartContext/CartSidebar) and Backend (/api/orders).
 */
export function evaluateComboOffer(
  items: EvaluatableItem[],
  rawConfig: any
): ComboEvaluationResult {
  const config = normalizeComboOfferConfig(rawConfig);
  const empty: ComboEvaluationResult = {
    isActive: false,
    isEligible: false,
    maxFreeGifts: 0,
    allowedRewardCategories: [],
    primaryRewardCategory: '',
    totalMatchingItems: 0,
    progressHint: null,
    matchedRuleIds: [],
  };

  if (!config || !config.is_active) return empty;

  const activeRules = config.rules.filter((r) => r.is_active && r.reward_category.trim());
  if (activeRules.length === 0) return empty;

  const paidItems = (items || []).filter((i) => !i.isFreeGift && (Number(i.quantity) || 1) > 0);

  // Measure matching count per rule
  const ruleStats = activeRules.map((rule) => {
    const currentQty = paidItems.reduce((sum, item) => {
      const qty = Math.max(1, parseInt(String(item.quantity ?? '1'), 10) || 1);
      return doesItemMatchRule(item, rule) ? sum + qty : sum;
    }, 0);
    const remainingQty = Math.max(0, rule.required_qty - currentQty);
    return {
      rule,
      currentQty,
      remainingQty,
      unlocked: currentQty >= rule.required_qty,
    };
  });

  const anyItemMatchesAnyRule = ruleStats.reduce((max, s) => Math.max(max, s.currentQty), 0);
  const unlockedStats = ruleStats.filter((s) => s.unlocked);

  const allConfiguredRewardCategories = Array.from(
    new Set(activeRules.map((r) => r.reward_category.trim()).filter(Boolean))
  );

  // Build closest progress hint when not yet eligible
  let progressHint: ComboEvaluationResult['progressHint'] = null;
  const inProgress = ruleStats
    .filter((s) => s.currentQty > 0 && !s.unlocked)
    .sort((a, b) => a.remainingQty - b.remainingQty || a.rule.required_qty - b.rule.required_qty);

  if (inProgress.length > 0) {
    const best = inProgress[0];
    progressHint = {
      remainingQty: best.remainingQty,
      requiredQty: best.rule.required_qty,
      currentQty: best.currentQty,
      categoryLabel: getRuleCategoryLabel(best.rule, best.remainingQty > 1),
      rewardCategory: best.rule.reward_category,
      ruleId: best.rule.id,
    };
  }

  if (unlockedStats.length === 0) {
    return {
      isActive: true,
      isEligible: false,
      maxFreeGifts: 0,
      allowedRewardCategories: allConfiguredRewardCategories,
      primaryRewardCategory: progressHint?.rewardCategory || allConfiguredRewardCategories[0] || '',
      totalMatchingItems: anyItemMatchesAnyRule,
      progressHint,
      matchedRuleIds: [],
    };
  }

  if (!config.allow_stacking) {
    // Non-stacking: customer unlocks the highest reward_qty among all satisfied rules
    const maxFreeGifts = Math.max(...unlockedStats.map((s) => s.rule.reward_qty || 1));
    const allowedRewards = Array.from(
      new Set(unlockedStats.map((s) => s.rule.reward_category.trim()).filter(Boolean))
    );
    return {
      isActive: true,
      isEligible: true,
      maxFreeGifts,
      allowedRewardCategories: allowedRewards,
      primaryRewardCategory: allowedRewards[0] || allConfiguredRewardCategories[0] || '',
      totalMatchingItems: anyItemMatchesAnyRule,
      progressHint: null,
      matchedRuleIds: unlockedStats.map((s) => s.rule.id),
    };
  }

  // Stacking mode: allocate individual paid item units greedily to specific rules first so 1 item never counts twice
  const unitPool: Array<{ category?: string | null; name?: string | null; used: boolean }> = [];
  for (const item of paidItems) {
    const qty = Math.max(1, parseInt(String(item.quantity ?? '1'), 10) || 1);
    for (let i = 0; i < qty; i++) {
      unitPool.push({ category: item.category, name: item.name, used: false });
    }
  }

  // Sort rules: specific category rules before wildcard rules, then smaller required_qty first
  const sortedRules = [...activeRules].sort((a, b) => {
    const aWild = a.required_categories.length === 0 ? 1 : 0;
    const bWild = b.required_categories.length === 0 ? 1 : 0;
    if (aWild !== bWild) return aWild - bWild;
    return a.required_qty - b.required_qty;
  });

  let stackedGifts = 0;
  const stackedRewards = new Set<string>();
  const matchedIds = new Set<string>();

  for (const rule of sortedRules) {
    while (true) {
      const matchingIndices: number[] = [];
      for (let idx = 0; idx < unitPool.length; idx++) {
        if (!unitPool[idx].used && doesItemMatchRule(unitPool[idx], rule)) {
          matchingIndices.push(idx);
          if (matchingIndices.length === rule.required_qty) break;
        }
      }
      if (matchingIndices.length < rule.required_qty) break;
      for (const idx of matchingIndices) unitPool[idx].used = true;
      stackedGifts += rule.reward_qty || 1;
      stackedRewards.add(rule.reward_category.trim());
      matchedIds.add(rule.id);
    }
  }

  // Fallback if overlapping counts satisfied a rule before greedy split
  if (stackedGifts === 0) {
    const best = unlockedStats[0];
    stackedGifts = best.rule.reward_qty || 1;
    stackedRewards.add(best.rule.reward_category.trim());
    matchedIds.add(best.rule.id);
  }

  const allowedRewardList = Array.from(stackedRewards);
  return {
    isActive: true,
    isEligible: true,
    maxFreeGifts: stackedGifts,
    allowedRewardCategories: allowedRewardList,
    primaryRewardCategory: allowedRewardList[0] || allConfiguredRewardCategories[0] || '',
    totalMatchingItems: anyItemMatchesAnyRule,
    progressHint: null,
    matchedRuleIds: Array.from(matchedIds),
  };
}

/** Legacy helper kept for backward compatibility */
export function doesItemQualifyForCombo(
  item: { category?: string | null; name?: string | null; isFreeGift?: boolean },
  rawComboOffer: any
): boolean {
  const cfg = normalizeComboOfferConfig(rawComboOffer);
  if (!cfg || !cfg.is_active) return false;
  return cfg.rules.some((r) => r.is_active && doesItemMatchRule(item, r));
}
