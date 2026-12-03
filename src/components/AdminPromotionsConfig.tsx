'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import { useCart } from '@/context/CartContext';
import {
  ComboOfferConfig,
  ComboOfferRule,
  normalizeComboOfferConfig,
} from '@/utils/promoUtils';
import {
  Sparkles,
  Plus,
  Trash2,
  Loader2,
  Check,
  Gift,
  Layers,
} from 'lucide-react';

interface AdminPromotionsConfigProps {
  dbCategories: string[];
  showNotification: (msg: string, isError?: boolean) => void;
}

const PRESET_TOKENS = [
  { token: 'ALL_SUZANI_JACKETS', label: '✨ All Suzani Jackets' },
  { token: 'ALL_JACKETS', label: '⭐ All Jackets' },
  { token: 'ALL_OUTERWEAR', label: '🧥 All Outerwear' },
];

export const AdminPromotionsConfig: React.FC<AdminPromotionsConfigProps> = ({
  dbCategories,
  showNotification,
}) => {
  const { refreshComboOffer } = useCart();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const validStoreCategories = dbCategories.filter(
    (c) => c && !/^uncategori[sz]ed$/i.test(c.trim())
  );

  const defaultToteCategory =
    validStoreCategories.find((c) => c.toLowerCase().includes('tote')) ||
    validStoreCategories.find((c) => c.toLowerCase().includes('bag')) ||
    validStoreCategories[0] ||
    'COTTON TOTE BAG';

  const makeRule = (partial?: Partial<ComboOfferRule>): ComboOfferRule => ({
    id: `rule-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    is_active: true,
    required_qty: 1,
    required_categories: [],
    reward_qty: 1,
    reward_category: defaultToteCategory,
    ...partial,
  });

  const [isActive, setIsActive] = useState(false);
  const [allowStacking, setAllowStacking] = useState(false);
  const [rules, setRules] = useState<ComboOfferRule[]>([]);

  const getHeaders = async () => {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    return {
      'Content-Type': 'application/json',
      ...(session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {}),
    };
  };

  const loadConfig = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/save-promo', { cache: 'no-store' });
      let raw: any = null;
      if (res.ok) {
        const json = await res.json();
        raw = json?.config;
      }
      if (!raw) {
        const { data } = await supabase
          .from('site_settings')
          .select('value')
          .eq('key', 'SYS_COMBO_OFFER')
          .maybeSingle();
        raw = data?.value;
      }

      const normalized = normalizeComboOfferConfig(raw);
      if (normalized && normalized.rules.length > 0) {
        setIsActive(Boolean(normalized.is_active));
        setAllowStacking(Boolean(normalized.allow_stacking));
        setRules(normalized.rules);
      } else {
        setIsActive(false);
        setAllowStacking(false);
        setRules([
          makeRule({
            required_qty: 2,
            required_categories: ['ALL_SUZANI_JACKETS'],
            reward_qty: 1,
            reward_category: defaultToteCategory,
          }),
        ]);
      }
    } catch (err) {
      console.error('Failed to load promotion rules:', err);
    } finally {
      setLoading(false);
    }
  }, [defaultToteCategory]);

  useEffect(() => {
    loadConfig();
  }, [loadConfig]);

  const persistConfig = async (
    nextActive: boolean,
    nextStacking: boolean,
    nextRules: ComboOfferRule[],
    successMsg = 'Promotion rules saved successfully!'
  ) => {
    const enabledRules = nextRules.filter((r) => r.is_active);
    if (nextActive && enabledRules.length === 0) {
      showNotification('Please keep at least 1 rule switched ON before enabling Promotions.', true);
      return false;
    }
    if (nextActive && enabledRules.some((r) => !r.reward_category.trim())) {
      showNotification('Please select a Free Gift Category on every enabled rule.', true);
      return false;
    }

    setSaving(true);
    try {
      const payload: ComboOfferConfig = {
        is_active: nextActive,
        allow_stacking: nextStacking,
        rules: nextRules,
      };
      const headers = await getHeaders();
      const res = await fetch('/api/admin/save-promo', {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save promotions');

      if (data.config) {
        setIsActive(Boolean(data.config.is_active));
        setAllowStacking(Boolean(data.config.allow_stacking));
        setRules(data.config.rules || nextRules);
      }
      await refreshComboOffer();
      showNotification(successMsg);
      return true;
    } catch (err: any) {
      showNotification(err.message || 'Failed to save promotion rules', true);
      return false;
    } finally {
      setSaving(false);
    }
  };

  const updateRule = (ruleId: string, updater: (r: ComboOfferRule) => ComboOfferRule) => {
    setRules((prev) => prev.map((r) => (r.id === ruleId ? updater(r) : r)));
  };

  const toggleCategoryOnRule = (ruleId: string, categoryOrToken: string) => {
    updateRule(ruleId, (r) => {
      const exists = r.required_categories.some(
        (c) => c.toLowerCase() === categoryOrToken.toLowerCase()
      );
      const nextCats = exists
        ? r.required_categories.filter((c) => c.toLowerCase() !== categoryOrToken.toLowerCase())
        : [...r.required_categories, categoryOrToken];
      return {
        ...r,
        required_categories: nextCats,
        required_category: nextCats[0] || '',
      };
    });
  };

  const handleAddNewRule = () => {
    setRules((prev) => [
      ...prev,
      makeRule({
        required_qty: 1,
        required_categories: [],
        reward_qty: 1,
        reward_category: defaultToteCategory,
      }),
    ]);
  };

  const handleDeleteRule = (ruleId: string) => {
    if (rules.length <= 1) {
      showNotification('Keep at least 1 rule (you can turn Promotions OFF at the top anytime).', true);
      return;
    }
    setRules((prev) => prev.filter((r) => r.id !== ruleId));
  };

  const handleLoadFurAndSuzaniTemplate = () => {
    const furCategory =
      validStoreCategories.find((c) => c.toLowerCase().includes('fur')) || '';
    const suzaniCategories = validStoreCategories.filter((c) =>
      c.toLowerCase().includes('suzani')
    );

    const templateRules: ComboOfferRule[] = [
      makeRule({
        required_qty: 1,
        required_categories: furCategory ? [furCategory] : [],
        reward_qty: 1,
        reward_category: defaultToteCategory,
      }),
      makeRule({
        required_qty: 2,
        required_categories:
          suzaniCategories.length > 0 ? suzaniCategories : ['ALL_SUZANI_JACKETS'],
        reward_qty: 1,
        reward_category: defaultToteCategory,
      }),
    ];

    setRules(templateRules);
    showNotification(
      furCategory
        ? 'Loaded: 1 Fur Jacket = 1 Tote Bag + 2 Suzani Jackets = 1 Tote Bag! Click Save below.'
        : 'Loaded 2 rules — select your Fur Jacket category in Rule #1, then click Save!'
    );
  };

  const formatRuleSummary = (rule: ComboOfferRule) => {
    const cats = rule.required_categories;
    let catText = 'Any Store Item';
    if (cats.length > 0) {
      catText = cats
        .map((c) => {
          const preset = PRESET_TOKENS.find((p) => p.token === c.toUpperCase());
          return preset ? preset.label : c;
        })
        .join(' OR ');
    }
    return `Buy ${rule.required_qty} from [${catText}] → Get ${rule.reward_qty} FREE ${
      rule.reward_category || '(Select Gift Category)'
    }`;
  };

  const qualifyingCategoriesList = validStoreCategories.filter(
    (cat) => !cat.toLowerCase().includes('tote bag')
  );

  if (loading) {
    return (
      <div className="p-16 text-center bg-white rounded-3xl border border-zinc-200">
        <Loader2 className="h-8 w-8 animate-spin text-pink-600 mx-auto mb-3" />
        <p className="text-xs text-zinc-500">Loading promotion rules...</p>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6 animate-fadeIn">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-serif font-bold text-zinc-900 mb-1">
            Multi-Category Gift Promotions (Combo Offers)
          </h2>
          <p className="text-zinc-500 text-sm">
            Create as many promotion rules as you want — for example: <strong>1 Fur Jacket = 1 Tote Bag</strong> AND <strong>2 Suzani Jackets = 1 Tote Bag</strong>.
          </p>
        </div>

        <button
          type="button"
          onClick={handleLoadFurAndSuzaniTemplate}
          className="px-4 py-2.5 rounded-xl bg-pink-50 hover:bg-pink-100 text-pink-700 border border-pink-200 text-xs font-bold flex items-center gap-1.5 transition-colors shrink-0 cursor-pointer"
        >
          <Sparkles className="h-3.5 w-3.5" /> Quick Fill: Fur + Suzani Rules
        </button>
      </div>

      {/* Master Global Controls Card */}
      <div className="bg-white rounded-3xl border border-zinc-200 p-6 md:p-8 shadow-sm space-y-5">
        <div className="flex items-center justify-between gap-4 pb-5 border-b border-zinc-100">
          <div>
            <h3 className="text-lg font-bold text-zinc-900 flex items-center gap-2">
              <Gift className="h-5 w-5 text-pink-600" /> Enable Free Gift Promotions
            </h3>
            <p className="text-xs text-zinc-500 mt-1">
              Master switch for all active promotion rules below.
            </p>
          </div>
          <label className="relative inline-flex items-center cursor-pointer shrink-0">
            <input
              type="checkbox"
              className="sr-only peer"
              checked={isActive}
              onChange={async (e) => {
                const nextVal = e.target.checked;
                setIsActive(nextVal);
                const ok = await persistConfig(
                  nextVal,
                  allowStacking,
                  rules,
                  nextVal ? 'Promotions enabled!' : 'Promotions disabled!'
                );
                if (!ok) setIsActive(!nextVal);
              }}
            />
            <div className="w-14 h-7 bg-zinc-200 rounded-full peer peer-checked:bg-pink-600 peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border after:rounded-full after:h-6 after:w-6 after:transition-all" />
          </label>
        </div>

        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-bold text-zinc-800 flex items-center gap-1.5">
              <Layers className="h-4 w-4 text-violet-600" /> Allow Multiple Free Gifts in One Order (Stacking)
            </p>
            <p className="text-xs text-zinc-500 mt-0.5">
              When OFF, each qualifying order gets 1 free gift set (keeps parcel weight low). Turn ON if buying 1 Fur Jacket + 2 Suzani Jackets should give 2 free gifts.
            </p>
          </div>
          <label className="relative inline-flex items-center cursor-pointer shrink-0">
            <input
              type="checkbox"
              className="sr-only peer"
              checked={allowStacking}
              onChange={(e) => setAllowStacking(e.target.checked)}
            />
            <div className="w-12 h-6 bg-zinc-200 rounded-full peer peer-checked:bg-violet-600 peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border after:rounded-full after:h-5 after:w-5 after:transition-all" />
          </label>
        </div>
      </div>

      {/* Individual Promotion Rule Cards */}
      <div className="space-y-5">
        {rules.map((rule, idx) => {
          const isAnyStoreItem = rule.required_categories.length === 0;

          return (
            <div
              key={rule.id}
              className={`bg-white rounded-3xl border p-6 md:p-7 shadow-sm transition-all ${
                rule.is_active ? 'border-pink-200' : 'border-zinc-200 opacity-65'
              }`}
            >
              {/* Rule Card Top Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 mb-5 border-b border-zinc-100">
                <div className="flex items-center gap-3">
                  <span className="px-3 py-1 rounded-full bg-pink-600 text-white text-xs font-bold">
                    Rule #{idx + 1}
                  </span>
                  <span className="text-xs font-semibold text-zinc-700">
                    {formatRuleSummary(rule)}
                  </span>
                </div>

                <div className="flex items-center gap-3">
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-zinc-600 cursor-pointer">
                    <span>{rule.is_active ? 'Active' : 'Paused'}</span>
                    <input
                      type="checkbox"
                      checked={rule.is_active}
                      onChange={(e) =>
                        updateRule(rule.id, (r) => ({ ...r, is_active: e.target.checked }))
                      }
                      className="h-4 w-4 accent-pink-600 cursor-pointer"
                    />
                  </label>
                  {rules.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleDeleteRule(rule.id)}
                      className="p-2 rounded-xl text-zinc-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                      title="Delete this rule"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>

              {/* Quantities & Reward Category Grid */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5 mb-6">
                <div>
                  <label className="block text-xs font-bold text-zinc-700 uppercase tracking-wider mb-1.5">
                    1. Customer Buys Quantity
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={rule.required_qty}
                    onChange={(e) =>
                      updateRule(rule.id, (r) => ({
                        ...r,
                        required_qty: Math.max(1, parseInt(e.target.value, 10) || 1),
                      }))
                    }
                    className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-4 py-2.5 text-sm font-bold text-zinc-900 focus:outline-none focus:border-pink-500"
                  />
                  <p className="text-[11px] text-zinc-400 mt-1">e.g. 1 for Fur Jacket, 2 for Suzani</p>
                </div>

                <div>
                  <label className="block text-xs font-bold text-zinc-700 uppercase tracking-wider mb-1.5">
                    2. Gets Free Quantity
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={rule.reward_qty}
                    onChange={(e) =>
                      updateRule(rule.id, (r) => ({
                        ...r,
                        reward_qty: Math.max(1, parseInt(e.target.value, 10) || 1),
                      }))
                    }
                    className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-4 py-2.5 text-sm font-bold text-zinc-900 focus:outline-none focus:border-pink-500"
                  />
                  <p className="text-[11px] text-zinc-400 mt-1">Usually 1 free item</p>
                </div>

                <div>
                  <label className="block text-xs font-bold text-zinc-700 uppercase tracking-wider mb-1.5">
                    3. Free Gift Category
                  </label>
                  <select
                    value={rule.reward_category}
                    onChange={(e) =>
                      updateRule(rule.id, (r) => ({ ...r, reward_category: e.target.value }))
                    }
                    className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-4 py-2.5 text-sm font-semibold text-zinc-900 focus:outline-none focus:border-pink-500"
                  >
                    <option value="">-- Select Free Gift Category --</option>
                    {validStoreCategories.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                  <p className="text-[11px] text-zinc-400 mt-1">e.g. COTTON TOTE BAG</p>
                </div>
              </div>

              {/* Multi-Select Qualifying Categories */}
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                  <label className="block text-xs font-bold text-zinc-700 uppercase tracking-wider">
                    4. Which Categories Count Toward This Rule? (Click 1 or More)
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      updateRule(rule.id, (r) => ({
                        ...r,
                        required_categories: [],
                        required_category: '',
                      }))
                    }
                    className={`text-[11px] px-2.5 py-1 rounded-lg border font-semibold transition-colors cursor-pointer ${
                      isAnyStoreItem
                        ? 'bg-zinc-900 text-white border-zinc-900'
                        : 'bg-zinc-50 text-zinc-600 border-zinc-200 hover:bg-zinc-100'
                    }`}
                  >
                    {isAnyStoreItem ? '✓ Any Store Item Selected' : 'Reset to Any Store Item'}
                  </button>
                </div>

                {/* Smart Group Chips */}
                <div className="flex flex-wrap gap-2 mb-3">
                  {PRESET_TOKENS.map((preset) => {
                    const selected = rule.required_categories.some(
                      (c) => c.toUpperCase() === preset.token
                    );
                    return (
                      <button
                        key={preset.token}
                        type="button"
                        onClick={() => toggleCategoryOnRule(rule.id, preset.token)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold border flex items-center gap-1.5 transition-all cursor-pointer ${
                          selected
                            ? 'bg-pink-600 text-white border-pink-600 shadow-xs'
                            : 'bg-pink-50/60 text-pink-800 border-pink-200 hover:bg-pink-100'
                        }`}
                      >
                        {selected && <Check className="h-3.5 w-3.5" />}
                        {preset.label}
                      </button>
                    );
                  })}
                </div>

                {/* Individual Store Category Chips */}
                <div className="flex flex-wrap gap-2 p-3.5 rounded-2xl bg-zinc-50 border border-zinc-200">
                  {qualifyingCategoriesList.map((cat) => {
                    const selected = rule.required_categories.some(
                      (c) => c.toLowerCase() === cat.toLowerCase()
                    );
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => toggleCategoryOnRule(rule.id, cat)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-semibold border flex items-center gap-1.5 transition-all cursor-pointer ${
                          selected
                            ? 'bg-zinc-900 text-white border-zinc-900 shadow-xs'
                            : 'bg-white text-zinc-700 border-zinc-200 hover:border-pink-400'
                        }`}
                      >
                        {selected && <Check className="h-3.5 w-3.5 text-pink-400" />}
                        {cat}
                      </button>
                    );
                  })}
                </div>
                <p className="text-[11px] text-zinc-400 mt-2">
                  Tip: You can select multiple categories in a single rule (for example, tick Velvet Suzani Jacket + Cotton Suzani Jacket + TNT Suzani Jacket so mixing any 2 unlocks the free bag).
                </p>
              </div>
            </div>
          );
        })}
      </div>

      {/* Bottom Action Bar: Add Another Rule + Save */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 pt-2">
        <button
          type="button"
          onClick={handleAddNewRule}
          className="px-5 py-3.5 rounded-2xl border-2 border-dashed border-pink-300 hover:border-pink-500 bg-pink-50/40 hover:bg-pink-50 text-pink-700 font-bold text-sm flex items-center justify-center gap-2 transition-all cursor-pointer"
        >
          <Plus className="h-4 w-4" /> Add Another Promotion Rule
        </button>

        <button
          type="button"
          onClick={() => {
            const hasEnabledRule = rules.some((r) => r.is_active && r.reward_category.trim());
            const shouldActivate = hasEnabledRule ? true : isActive;
            setIsActive(shouldActivate);
            persistConfig(
              shouldActivate,
              allowStacking,
              rules,
              shouldActivate ? 'Promotion rules saved & activated!' : 'Promotion rules saved!'
            );
          }}
          disabled={saving}
          className="px-8 py-3.5 rounded-2xl bg-zinc-900 hover:bg-zinc-800 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-lg transition-all cursor-pointer disabled:opacity-50"
        >
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4 text-pink-400" />}
          Save &amp; Activate Promotion Rules
        </button>
      </div>
    </div>
  );
};
