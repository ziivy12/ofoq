import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Backpack,
  BedDouble,
  BookmarkCheck,
  BookmarkPlus,
  CalendarDays,
  Check,
  CheckCircle2,
  Compass,
  Copy,
  CreditCard,
  FileCheck2,
  Lightbulb,
  MapPin,
  Plane,
  Plug,
  Plus,
  Printer,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Star,
  ThermometerSun,
  Trash2,
  TrainFront,
  Utensils,
  Wallet,
} from 'lucide-react';
import { AIRPORTS, AIRPORT_MAP } from '../data/airports';
import { calculateTripBudget, generateAtoZTripPlan } from '../engine/tripPlannerEngine';
import type {
  BudgetTier,
  CurrencyCode,
  ItineraryActivity,
  Language,
  TripPlan,
  TripStyle,
} from '../types/travel';
import { CURRENCY_RATES, formatMoney } from '../utils/currency';
import { TiltCard3D } from './TiltCard3D';

interface TripPlannerSectionProps {
  plan: TripPlan;
  onUpdatePlan: (next: TripPlan) => void;
  onSavePlan: (plan: TripPlan) => void;
  isPlanSaved: boolean;
  lang: Language;
  currency: CurrencyCode;
  onDestinationChangeGlobe: (destCode: string) => void;
}

const STYLE_OPTIONS: Array<{ id: TripStyle; ar: string; en: string }> = [
  { id: 'family', ar: 'عائلي', en: 'Family' },
  { id: 'adventure', ar: 'مغامرة وطبيعة', en: 'Adventure' },
  { id: 'shopping', ar: 'تسوق ومطاعم', en: 'Shopping & Food' },
  { id: 'culture', ar: 'ثقافة وتاريخ', en: 'Culture' },
  { id: 'relax', ar: 'استجمام وشواطئ', en: 'Relax & Beach' },
  { id: 'honeymoon', ar: 'شهر عسل', en: 'Honeymoon' },
];

type PlannerTab = 'itinerary' | 'budget' | 'transport' | 'essentials' | 'packing';

export const TripPlannerSection: React.FC<TripPlannerSectionProps> = ({
  plan,
  onUpdatePlan,
  onSavePlan,
  isPlanSaved,
  lang,
  currency,
  onDestinationChangeGlobe,
}) => {
  const [activeTab, setActiveTab] = useState<PlannerTab>('itinerary');
  const [activeDay, setActiveDay] = useState<number>(1);
  const [isGenerating, setIsGenerating] = useState(false);
  const [copiedToast, setCopiedToast] = useState(false);
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  // Builder controls synced from current plan
  const [destCode, setDestCode] = useState(plan.destinationCode);
  const [daysCount, setDaysCount] = useState(plan.daysCount);
  const [travelers, setTravelers] = useState(plan.travelers);
  const [budgetTier, setBudgetTier] = useState<BudgetTier>(plan.budgetTier);
  const [styles, setStyles] = useState<TripStyle[]>(plan.styles);
  const [halalOnly, setHalalOnly] = useState(plan.halalOnly);

  // Custom Activity Form state (cost entered in currently selected currency)
  const [showAddActivity, setShowAddActivity] = useState(false);
  const [newActTitle, setNewActTitle] = useState('');
  const [newActTime, setNewActTime] = useState('16:30');
  const [newActCost, setNewActCost] = useState(10);

  // Custom Packing Item state
  const [newPackText, setNewPackText] = useState('');

  const dest = AIRPORT_MAP[plan.destinationCode] ?? AIRPORTS[4];
  const origin = AIRPORT_MAP[plan.originCode] ?? AIRPORTS[0];
  const budget = useMemo(() => calculateTripBudget(plan), [plan]);

  const currentDayObj = plan.days.find((d) => d.dayNumber === activeDay) ?? plan.days[0];

  const packingStats = useMemo(() => {
    const total = plan.packingList.length;
    const done = plan.packingList.filter((i) => i.checked).length;
    return { total, done, pct: total ? Math.round((done / total) * 100) : 0 };
  }, [plan.packingList]);

  const toggleStyle = (s: TripStyle) => {
    setStyles((prev) =>
      prev.includes(s) ? (prev.length > 1 ? prev.filter((x) => x !== s) : prev) : [...prev, s]
    );
  };

  const handleRebuildPlan = () => {
    setIsGenerating(true);
    onDestinationChangeGlobe(destCode);
    setTimeout(() => {
      const next = generateAtoZTripPlan({
        originCode: plan.originCode,
        destinationCode: destCode,
        startDate: plan.startDate,
        daysCount,
        travelers,
        budgetTier,
        styles,
        halalOnly,
        flightCostPerPersonSar:
          destCode === plan.destinationCode ? plan.flightCostPerPersonSar : undefined,
        selectedAirlineAr:
          destCode === plan.destinationCode ? plan.selectedAirlineAr : undefined,
        selectedAirlineEn:
          destCode === plan.destinationCode ? plan.selectedAirlineEn : undefined,
      });
      onUpdatePlan(next);
      setActiveDay(1);
      setIsGenerating(false);
    }, 650);
  };

  const toggleActivityDone = (dayNum: number, actId: string) => {
    const nextDays = plan.days.map((d) =>
      d.dayNumber !== dayNum
        ? d
        : {
            ...d,
            activities: d.activities.map((a) =>
              a.id === actId ? { ...a, completed: !a.completed } : a
            ),
          }
    );
    onUpdatePlan({ ...plan, days: nextDays });
  };

  const deleteActivity = (dayNum: number, actId: string) => {
    const nextDays = plan.days.map((d) =>
      d.dayNumber !== dayNum
        ? d
        : { ...d, activities: d.activities.filter((a) => a.id !== actId) }
    );
    onUpdatePlan({ ...plan, days: nextDays });
  };

  const addCustomActivity = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newActTitle.trim()) return;
    const rate = CURRENCY_RATES[currency].rateFromSar || 1;
    const costInSar = Math.round(Math.max(0, Number(newActCost) || 0) / rate);
    const newAct: ItineraryActivity = {
      id: `custom-${Date.now()}`,
      time: newActTime,
      period: 'afternoon',
      titleAr: newActTitle.trim(),
      titleEn: newActTitle.trim(),
      descAr: 'نشاط مخصص أضفته بنفسك إلى خطة رحلتك.',
      descEn: 'Custom activity added to your personal itinerary.',
      locationAr: dest.cityAr,
      locationEn: dest.cityEn,
      costSar: costInSar,
      tipAr: 'تم تحديث الميزانية التقديرية تلقائياً.',
      tipEn: 'Your estimated trip budget updated automatically.',
      category: 'custom',
    };
    const nextDays = plan.days.map((d) =>
      d.dayNumber !== activeDay
        ? d
        : {
            ...d,
            activities: [...d.activities, newAct].sort((a, b) => a.time.localeCompare(b.time)),
          }
    );
    onUpdatePlan({ ...plan, days: nextDays });
    setNewActTitle('');
    setShowAddActivity(false);
  };

  const togglePackItem = (id: string) => {
    onUpdatePlan({
      ...plan,
      packingList: plan.packingList.map((i) =>
        i.id === id ? { ...i, checked: !i.checked } : i
      ),
    });
  };

  const addCustomPackItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPackText.trim()) return;
    onUpdatePlan({
      ...plan,
      packingList: [
        ...plan.packingList,
        {
          id: `pack-c-${Date.now()}`,
          category: 'essentials',
          labelAr: newPackText.trim(),
          labelEn: newPackText.trim(),
          checked: false,
        },
      ],
    });
    setNewPackText('');
  };

  const handleCopySummary = () => {
    const lines = [
      `✈️ ${lang === 'ar' ? 'خطة رحلتي عبر أُفق (OFOQ)' : 'My trip plan via OFOQ'}`,
      `🌍 ${lang === 'ar' ? `${origin.cityAr} ← ${dest.cityAr}` : `${origin.cityEn} → ${dest.cityEn}`} (${plan.daysCount} ${lang === 'ar' ? 'أيام' : 'Days'} | ${plan.travelers} ${lang === 'ar' ? 'مسافرين' : 'Travelers'})`,
      `🏨 ${lang === 'ar' ? budget.hotel.nameAr : budget.hotel.nameEn}`,
      `💰 ${lang === 'ar' ? 'الميزانية التقديرية الإجمالية' : 'Total Estimated Budget'}: ${formatMoney(budget.grandTotal, currency, lang)}`,
      '',
      ...plan.days.flatMap((d) => [
        `📅 ${lang === 'ar' ? `اليوم ${d.dayNumber}: ${d.themeAr}` : `Day ${d.dayNumber}: ${d.themeEn}`}`,
        ...d.activities.map(
          (a) => `   • [${a.time}] ${lang === 'ar' ? a.titleAr : a.titleEn}`
        ),
      ]),
    ];
    navigator.clipboard?.writeText(lines.join('\n'));
    setCopiedToast(true);
    setTimeout(() => setCopiedToast(false), 2600);
  };

  const periodColor = (p: ItineraryActivity['period']) => {
    if (p === 'morning') return 'bg-brand-50 text-brand-700 border-brand-200';
    if (p === 'afternoon') return 'bg-slate-50 text-slate-600 border-slate-200';
    if (p === 'dining') return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    return 'bg-slate-100 text-ink-soft border-slate-200';
  };

  const periodLabel = (p: ItineraryActivity['period']) => {
    const map = {
      morning: { ar: 'الصباح', en: 'Morning' },
      afternoon: { ar: 'الظهيرة والعصر', en: 'Afternoon' },
      evening: { ar: 'المساء', en: 'Evening' },
      dining: { ar: 'المطعم المقترح', en: 'Dining' },
    };
    return lang === 'ar' ? map[p].ar : map[p].en;
  };

  return (
    <section id="trip-planner" className="space-y-6">
      {/* Section Header + Smart Trip Configurator */}
      <div className="glass-panel rounded-2xl p-5 sm:p-6 no-print">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-5">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-brand-50 border border-brand-100 px-3 py-1 text-xs font-semibold text-brand-700 mb-2">
              <Compass className="h-3.5 w-3.5 text-brand-600" />
              {lang === 'ar' ? 'مخطط الرحلة' : 'Trip planner'}
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold text-ink">
              {lang === 'ar'
                ? 'رتّب تفاصيل رحلتك بالكامل'
                : 'Plan Your Entire Trip Step by Step'}
            </h2>
          </div>

          {plan.selectedAirlineAr && (
            <div className="rounded-xl bg-brand-50 border border-brand-100 px-4 py-2.5 text-xs min-w-0">
              <div className="text-brand-700 font-semibold flex items-center gap-1.5">
                <Plane className="h-3.5 w-3.5" />
                {lang === 'ar' ? 'تذكرتك مرتبطة بالخطة' : 'Flight Linked to Itinerary'}
              </div>
              <div className="text-slate-600 mt-0.5">
                {lang === 'ar' ? plan.selectedAirlineAr : plan.selectedAirlineEn} •{' '}
                <span className="font-latin font-bold text-ink">
                  {formatMoney(plan.flightCostPerPersonSar, currency, lang)}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Configurator Controls */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
          {/* Destination */}
          <div className="md:col-span-3">
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">
              {lang === 'ar' ? 'الوجهة' : 'Destination'}
            </label>
            <select
              value={destCode}
              onChange={(e) => setDestCode(e.target.value)}
              className="w-full rounded-lg bg-white border border-slate-300 px-3.5 py-2.5 text-sm font-medium text-ink focus:border-brand-500 focus:ring-2 focus:ring-brand-100 focus:outline-none"
            >
              {AIRPORTS.map((a) => (
                <option key={a.code} value={a.code}>
                  {lang === 'ar'
                    ? `${a.cityAr} — ${a.countryAr} (${a.code})`
                    : `${a.cityEn}, ${a.countryEn} (${a.code})`}
                </option>
              ))}
            </select>
          </div>

          {/* Days Slider */}
          <div className="md:col-span-3">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-600 mb-1.5">
              <span>{lang === 'ar' ? 'مدة الرحلة' : 'Duration'}</span>
              <span className="text-brand-700 font-latin">
                {daysCount} {lang === 'ar' ? 'أيام' : 'Days'}
              </span>
            </div>
            <div className="rounded-lg bg-white border border-slate-300 px-3.5 py-3">
              <input
                type="range"
                min={3}
                max={12}
                value={daysCount}
                onChange={(e) => setDaysCount(Number(e.target.value))}
                className="w-full ofoq-range"
              />
            </div>
          </div>

          {/* Budget Tier */}
          <div className="md:col-span-3">
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">
              {lang === 'ar' ? 'مستوى الميزانية' : 'Budget Style'}
            </label>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: 'budget', ar: 'اقتصادي', en: 'Budget' },
                  { id: 'comfort', ar: 'متوازن', en: 'Comfort' },
                  { id: 'luxury', ar: 'فاخر', en: 'Luxury' },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setBudgetTier(t.id)}
                  className={`rounded-lg py-2.5 text-xs font-semibold border transition-colors ${
                    budgetTier === t.id
                      ? 'bg-brand-50 border-brand-600 text-brand-700'
                      : 'bg-white border-slate-300 text-slate-600 hover:border-slate-400'
                  }`}
                >
                  {lang === 'ar' ? t.ar : t.en}
                </button>
              ))}
            </div>
          </div>

          {/* Travelers + Generate Button */}
          <div className="md:col-span-3 flex gap-2">
            <div className="w-24 shrink-0">
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                {lang === 'ar' ? 'الأشخاص' : 'Guests'}
              </label>
              <div className="flex items-center justify-between rounded-lg bg-white border border-slate-300 px-2 py-2">
                <button
                  type="button"
                  onClick={() => setTravelers((t) => Math.max(1, t - 1))}
                  className="h-6 w-6 rounded-md bg-slate-100 text-ink hover:bg-brand-50 hover:text-brand-700 font-semibold text-xs transition-colors"
                >
                  -
                </button>
                <span className="font-latin font-semibold text-sm text-ink">{travelers}</span>
                <button
                  type="button"
                  onClick={() => setTravelers((t) => Math.min(10, t + 1))}
                  className="h-6 w-6 rounded-md bg-slate-100 text-ink hover:bg-brand-50 hover:text-brand-700 font-semibold text-xs transition-colors"
                >
                  +
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={handleRebuildPlan}
              disabled={isGenerating}
              className="btn-primary flex-1 min-w-0 self-end h-[44px] rounded-lg text-xs sm:text-sm shadow-sm disabled:opacity-70 px-3"
            >
              <Sparkles className={`h-4 w-4 ${isGenerating ? 'animate-spin' : ''}`} />
              <span>{lang === 'ar' ? 'ابنِ الخطة' : 'Build Plan'}</span>
            </button>
          </div>
        </div>

        {/* Travel Style Chips + Halal Toggle */}
        <div className="mt-4 pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-slate-500">
              {lang === 'ar' ? 'أسلوب رحلتك:' : 'Vibe:'}
            </span>
            {STYLE_OPTIONS.map((opt) => {
              const selected = styles.includes(opt.id);
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => toggleStyle(opt.id)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold border transition-colors ${
                    selected
                      ? 'bg-brand-50 border-brand-600 text-brand-700'
                      : 'bg-white border-slate-300 text-slate-600 hover:border-slate-400'
                  }`}
                >
                  <span>{lang === 'ar' ? opt.ar : opt.en}</span>
                </button>
              );
            })}
          </div>

          <label className="inline-flex items-center gap-2 rounded-full bg-white border border-slate-300 px-3.5 py-1.5 text-xs font-semibold text-slate-600 cursor-pointer hover:border-slate-400">
            <input
              type="checkbox"
              checked={halalOnly}
              onChange={(e) => setHalalOnly(e.target.checked)}
              className="accent-brand-600 h-3.5 w-3.5"
            />
            <span>{lang === 'ar' ? 'تفضيل المطاعم الحلال' : 'Prefer halal dining'}</span>
          </label>
        </div>
      </div>

      {/* Loading State OR Complete A-to-Z Plan */}
      <AnimatePresence mode="wait">
        {isGenerating ? (
          <motion.div
            key="generating"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="glass-panel rounded-2xl p-10 text-center space-y-4"
          >
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-xl bg-brand-50 border border-brand-100 text-brand-600">
              <Compass className="h-7 w-7 animate-spin" />
            </div>
            <h3 className="text-xl font-bold text-ink">
              {lang === 'ar'
                ? 'جاري تجهيز خطة رحلتك...'
                : 'Building your itinerary...'}
            </h3>
            <p className="text-sm text-slate-500 max-w-md mx-auto">
              {lang === 'ar'
                ? 'نرتب المعالم اليومية حسب أسلوب سفرك، ونطابق الفنادق والميزانية ودليل الوصول والشنطة.'
                : 'Matching daily landmarks to your travel style, hotels, budget breakdown, and packing checklist.'}
            </p>
          </motion.div>
        ) : (
          <motion.div
            key={plan.id}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25 }}
            className="space-y-5"
          >
            {/* Destination Master Hero Banner */}
            <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-ink min-h-[220px] flex flex-col justify-end p-5 sm:p-7 shadow-[var(--shadow-card)]">
              {!heroImgFailed && (
                <img
                  src={dest.imageUrl}
                  alt={dest.cityEn}
                  onError={() => setHeroImgFailed(true)}
                  className="absolute inset-0 w-full h-full object-cover opacity-60"
                />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-ink/90 via-ink/55 to-ink/10" />

              <div className="relative z-10 flex flex-col lg:flex-row lg:items-end justify-between gap-5">
                <div className="space-y-2 max-w-2xl min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="rounded-full bg-white/15 border border-white/25 px-3 py-1 font-semibold text-white">
                      {lang === 'ar'
                        ? `${plan.daysCount} أيام • ${plan.travelers} ${plan.travelers > 1 ? 'مسافرين' : 'مسافر'}`
                        : `${plan.daysCount} Days • ${plan.travelers} Travelers`}
                    </span>
                    <span className="rounded-full bg-white/15 border border-white/25 px-3 py-1 font-medium text-white flex items-center gap-1.5">
                      <ThermometerSun className="h-3.5 w-3.5 text-white" />
                      <span className="font-latin">{dest.avgTempC}°C</span> •{' '}
                      {lang === 'ar' ? dest.bestMonthsAr : dest.bestMonthsEn}
                    </span>
                  </div>
                  <h3 className="text-2xl sm:text-4xl font-bold text-white">
                    {lang === 'ar'
                      ? `خطة رحلتك إلى ${dest.cityAr}`
                      : `Your ${dest.cityEn} trip plan`}
                  </h3>
                  <p className="text-sm text-white/85">
                    {lang === 'ar' ? dest.taglineAr : dest.taglineEn}
                  </p>
                </div>

                {/* Live Budget Pill + Export Actions */}
                <div className="flex flex-col sm:items-end gap-3">
                  <div className="rounded-xl bg-white border border-slate-200 px-4 py-3 text-start sm:text-end shadow-[var(--shadow-raised)]">
                    <div className="text-xs text-slate-500">
                      {lang === 'ar'
                        ? 'التكلفة الإجمالية التقديرية (طيران + فندق + مصاريف)'
                        : 'Total Estimated Cost (Flights + Hotel + Daily)'}
                    </div>
                    <div className="font-latin text-2xl sm:text-3xl font-bold text-ink">
                      {formatMoney(budget.grandTotal, currency, lang)}
                    </div>
                    <div className="text-xs text-slate-500 font-latin">
                      {formatMoney(budget.perPerson, currency, lang)}{' '}
                      {lang === 'ar' ? '/ للشخص' : '/ per person'}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 no-print">
                    <button
                      type="button"
                      onClick={() => onSavePlan(plan)}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold border transition-colors ${
                        isPlanSaved
                          ? 'bg-brand-50 border-brand-600 text-brand-700'
                          : 'bg-white border-slate-300 hover:border-brand-500 text-ink'
                      }`}
                    >
                      {isPlanSaved ? (
                        <BookmarkCheck className="h-3.5 w-3.5" />
                      ) : (
                        <BookmarkPlus className="h-3.5 w-3.5" />
                      )}
                      <span>
                        {isPlanSaved
                          ? lang === 'ar'
                            ? 'محفوظة في رحلاتي'
                            : 'Saved'
                          : lang === 'ar'
                          ? 'حفظ الرحلة'
                          : 'Save Trip'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={handleCopySummary}
                      className="btn-secondary rounded-lg px-3.5 py-2 text-xs gap-1.5"
                    >
                      {copiedToast ? (
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="h-3.5 w-3.5 text-brand-600" />
                      )}
                      <span>
                        {copiedToast
                          ? lang === 'ar'
                            ? 'تم النسخ!'
                            : 'Copied!'
                          : lang === 'ar'
                          ? 'نسخ لواتساب'
                          : 'Copy Summary'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="btn-secondary rounded-lg px-3.5 py-2 text-xs gap-1.5"
                    >
                      <Printer className="h-3.5 w-3.5 text-brand-600" />
                      <span>{lang === 'ar' ? 'طباعة / PDF' : 'Print / PDF'}</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* 5 A-to-Z Navigation Sub-Tabs */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1 no-print">
              {(
                [
                  { id: 'itinerary', icon: CalendarDays, ar: 'الجدول اليومي', en: 'Day-by-day plan' },
                  { id: 'budget', icon: Wallet, ar: 'الفنادق والميزانية', en: 'Hotels & budget' },
                  { id: 'transport', icon: TrainFront, ar: 'المطار والمواصلات', en: 'Airport & transit' },
                  { id: 'essentials', icon: FileCheck2, ar: 'التأشيرة والمعلومات الأساسية', en: 'Visa & essentials' },
                  {
                    id: 'packing',
                    icon: Backpack,
                    ar: `تجهيز الشنطة (${packingStats.pct}%)`,
                    en: `Packing (${packingStats.pct}%)`,
                  },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`shrink-0 inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs sm:text-sm font-semibold border transition-colors ${
                      active
                        ? 'bg-brand-50 border-brand-600 text-brand-700'
                        : 'bg-white border-slate-200 text-slate-600 hover:text-ink hover:border-slate-300'
                    }`}
                  >
                    <Icon className={`h-4 w-4 ${active ? 'text-brand-600' : 'text-slate-400'}`} />
                    <span>{lang === 'ar' ? tab.ar : tab.en}</span>
                  </button>
                );
              })}
            </div>

            {/* TAB 1: Day-by-Day Interactive Timeline */}
            {activeTab === 'itinerary' && currentDayObj && (
              <div className="space-y-4">
                {/* Day Pills Selector */}
                <div className="flex items-center gap-2 overflow-x-auto pb-1 no-print">
                  {plan.days.map((d) => {
                    const isAct = d.dayNumber === activeDay;
                    return (
                      <button
                        key={d.dayNumber}
                        type="button"
                        onClick={() => setActiveDay(d.dayNumber)}
                        className={`shrink-0 rounded-xl px-4 py-2.5 text-start border transition-colors ${
                          isAct
                            ? 'bg-brand-600 text-white border-brand-600 shadow-sm'
                            : 'bg-white border-slate-200 text-slate-600 hover:border-brand-300 hover:text-ink'
                        }`}
                      >
                        <div className="text-xs font-semibold">
                          {lang === 'ar' ? `اليوم ${d.dayNumber}` : `Day ${d.dayNumber}`}
                        </div>
                        <div
                          className={`text-xs font-latin ${
                            isAct ? 'text-white/80' : 'text-slate-500'
                          }`}
                        >
                          {d.dateLabel}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Day Theme Banner + Add Activity Trigger */}
                <div className="glass-card rounded-2xl p-5 space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
                    <div className="min-w-0">
                      <span className="text-xs font-semibold text-brand-700">
                        {lang === 'ar'
                          ? `اليوم ${currentDayObj.dayNumber} من ${plan.daysCount} • ${currentDayObj.dateLabel}`
                          : `Day ${currentDayObj.dayNumber} of ${plan.daysCount} • ${currentDayObj.dateLabel}`}
                      </span>
                      <h4 className="text-lg sm:text-xl font-bold text-ink mt-0.5">
                        {lang === 'ar' ? currentDayObj.themeAr : currentDayObj.themeEn}
                      </h4>
                    </div>

                    <button
                      type="button"
                      onClick={() => setShowAddActivity((v) => !v)}
                      className="no-print btn-secondary rounded-lg px-3.5 py-2 text-xs gap-1.5 text-brand-700"
                    >
                      <Plus className="h-4 w-4" />
                      <span>{lang === 'ar' ? 'أضف نشاطاً' : 'Add activity'}</span>
                    </button>
                  </div>

                  {/* Add Custom Activity Inline Form */}
                  <AnimatePresence>
                    {showAddActivity && (
                      <motion.form
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        onSubmit={addCustomActivity}
                        className="overflow-hidden rounded-xl bg-slate-50 border border-slate-200 p-4 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end"
                      >
                        <div className="sm:col-span-6">
                          <label className="text-xs font-medium text-slate-600 block mb-1">
                            {lang === 'ar' ? 'اسم النشاط أو المكان' : 'Activity or Place Name'}
                          </label>
                          <input
                            type="text"
                            required
                            value={newActTitle}
                            onChange={(e) => setNewActTitle(e.target.value)}
                            placeholder={
                              lang === 'ar'
                                ? 'مثال: قهوة مختصة على الإطلالة أو زيارة سوق محلي...'
                                : 'e.g., Rooftop coffee break or local boutique visit...'
                            }
                            className="w-full rounded-lg bg-white border border-slate-300 px-3 py-2 text-sm text-ink placeholder:text-slate-400 focus:border-brand-500 focus:ring-2 focus:ring-brand-100 focus:outline-none"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="text-xs font-medium text-slate-600 block mb-1">
                            {lang === 'ar' ? 'الوقت' : 'Time'}
                          </label>
                          <input
                            type="time"
                            value={newActTime}
                            onChange={(e) => setNewActTime(e.target.value)}
                            className="w-full rounded-lg bg-white border border-slate-300 px-3 py-2 text-sm text-ink font-latin focus:border-brand-500 focus:ring-2 focus:ring-brand-100 focus:outline-none"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="text-xs font-medium text-slate-600 block mb-1">
                            {lang === 'ar'
                              ? `التكلفة (${CURRENCY_RATES[currency].symbolAr})`
                              : `Est. Cost (${currency})`}
                          </label>
                          <input
                            type="number"
                            min={0}
                            value={newActCost}
                            onChange={(e) => setNewActCost(Number(e.target.value))}
                            className="w-full rounded-lg bg-white border border-slate-300 px-3 py-2 text-sm text-ink font-latin focus:border-brand-500 focus:ring-2 focus:ring-brand-100 focus:outline-none"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <button
                            type="submit"
                            className="btn-primary w-full rounded-lg py-2 text-sm"
                          >
                            {lang === 'ar' ? 'إضافة' : 'Add'}
                          </button>
                        </div>
                      </motion.form>
                    )}
                  </AnimatePresence>

                  {/* Vertical Timeline */}
                  <div className="relative space-y-4 ps-4 sm:ps-6 before:absolute before:top-2 before:bottom-2 before:start-1.5 before:w-0.5 before:bg-slate-200">
                    {currentDayObj.activities.map((act, idx) => (
                      <motion.div
                        key={act.id}
                        initial={{ opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: Math.min(idx * 0.03, 0.2), duration: 0.2 }}
                        className={`relative rounded-xl p-4 border transition-colors ${
                          act.completed
                            ? 'bg-slate-50 border-slate-200 opacity-80'
                            : 'bg-white border-slate-200 hover:border-slate-300 shadow-[var(--shadow-card)]'
                        }`}
                      >
                        {/* Timeline node dot */}
                        <span
                          className={`absolute top-5 -start-[23px] sm:-start-[31px] h-3.5 w-3.5 rounded-full border-2 border-white ring-1 ring-slate-200 ${
                            act.completed ? 'bg-emerald-500' : 'bg-brand-600'
                          }`}
                        />

                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="space-y-1.5 flex-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-latin text-xs font-semibold text-ink bg-slate-100 px-2.5 py-0.5 rounded-md">
                                {act.time}
                              </span>
                              <span
                                className={`rounded-full px-2.5 py-0.5 text-xs font-medium border ${periodColor(
                                  act.period
                                )}`}
                              >
                                {periodLabel(act.period)}
                              </span>
                              {act.halalFriendly && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-xs font-medium text-emerald-700">
                                  <Utensils className="h-3 w-3" />
                                  {lang === 'ar' ? 'حلال' : 'Halal'}
                                </span>
                              )}
                            </div>

                            <h5
                              className={`text-sm sm:text-base font-semibold ${
                                act.completed ? 'line-through text-slate-400' : 'text-ink'
                              }`}
                            >
                              {lang === 'ar' ? act.titleAr : act.titleEn}
                            </h5>
                            <p className="text-sm text-slate-600 leading-relaxed">
                              {lang === 'ar' ? act.descAr : act.descEn}
                            </p>

                            <div className="flex flex-wrap items-center gap-3 pt-1 text-xs text-slate-500">
                              <span className="flex items-center gap-1 min-w-0">
                                <MapPin className="h-3.5 w-3.5 text-brand-600 shrink-0" />
                                {lang === 'ar' ? act.locationAr : act.locationEn}
                              </span>
                              <span className="font-latin font-semibold text-ink">
                                {act.costSar === 0
                                  ? lang === 'ar'
                                    ? 'مجاني / مشمول'
                                    : 'Included'
                                  : `~${formatMoney(act.costSar, currency, lang)}`}
                              </span>
                            </div>

                            {/* Local Pro Tip */}
                            <div className="mt-2 rounded-lg bg-brand-50 border border-brand-100 px-3 py-2 text-xs text-ink-soft flex items-start gap-2">
                              <Lightbulb className="h-3.5 w-3.5 text-brand-600 shrink-0 mt-0.5" />
                              <span>{lang === 'ar' ? act.tipAr : act.tipEn}</span>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 no-print">
                            <button
                              type="button"
                              onClick={() => toggleActivityDone(currentDayObj.dayNumber, act.id)}
                              title={lang === 'ar' ? 'تم التنفيذ' : 'Mark Done'}
                              className={`h-8 w-8 rounded-lg border flex items-center justify-center transition-colors ${
                                act.completed
                                  ? 'bg-emerald-600 text-white border-emerald-600'
                                  : 'bg-white border-slate-300 text-slate-400 hover:border-brand-500 hover:text-brand-600'
                              }`}
                            >
                              <Check className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteActivity(currentDayObj.dayNumber, act.id)}
                              title={lang === 'ar' ? 'حذف' : 'Remove'}
                              className="h-8 w-8 rounded-lg bg-white border border-slate-300 text-slate-400 hover:border-rose-300 hover:text-rose-600 flex items-center justify-center transition-colors"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      </motion.div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: Budget & Hotel Selection */}
            {activeTab === 'budget' && (
              <div className="space-y-5">
                {/* Visual Budget Breakdown Bar */}
                <div className="glass-card rounded-2xl p-5 sm:p-6 space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0">
                      <h4 className="text-lg font-bold text-ink">
                        {lang === 'ar'
                          ? 'توزيع الميزانية'
                          : 'Budget breakdown'}
                      </h4>
                      <p className="text-sm text-slate-500">
                        {lang === 'ar'
                          ? `محسوبة لـ ${plan.travelers} ${plan.travelers > 1 ? 'مسافرين' : 'مسافر'} • ${budget.nights} ليالٍ (${budget.rooms} ${budget.rooms > 1 ? 'غرف' : 'غرفة'})`
                          : `Calculated for ${plan.travelers} travelers • ${budget.nights} nights (${budget.rooms} room${budget.rooms > 1 ? 's' : ''})`}
                      </p>
                    </div>
                    <div className="text-end">
                      <div className="font-latin text-2xl font-bold text-ink">
                        {formatMoney(budget.grandTotal, currency, lang)}
                      </div>
                      <div className="text-xs text-slate-500 font-latin">
                        {formatMoney(budget.perPerson, currency, lang)}{' '}
                        {lang === 'ar' ? '/ للفرد' : '/ person'}
                      </div>
                    </div>
                  </div>

                  {/* Segmented Bar */}
                  <div className="h-3 w-full rounded-full overflow-hidden flex gap-0.5 bg-slate-100">
                    {[
                      { val: budget.flightsTotal, cls: 'bg-brand-700' },
                      { val: budget.hotelsTotal, cls: 'bg-brand-500' },
                      { val: budget.foodTotal, cls: 'bg-brand-300' },
                      { val: budget.activitiesTotal, cls: 'bg-slate-400' },
                      { val: budget.transportTotal, cls: 'bg-slate-300' },
                    ].map((seg, idx) => (
                      <div
                        key={idx}
                        style={{
                          width: `${Math.max(4, Math.round((seg.val / Math.max(1, budget.grandTotal)) * 100))}%`,
                        }}
                        className={`${seg.cls} h-full transition-all duration-500`}
                      />
                    ))}
                  </div>

                  {/* Category Cards */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                    {[
                      { labelAr: 'تذاكر الطيران', labelEn: 'Flights', val: budget.flightsTotal, dot: 'bg-brand-700' },
                      { labelAr: 'الفندق والإقامة', labelEn: 'Hotels', val: budget.hotelsTotal, dot: 'bg-brand-500' },
                      { labelAr: 'المطاعم والمقاهي', labelEn: 'Food & Cafés', val: budget.foodTotal, dot: 'bg-brand-300' },
                      { labelAr: 'الأنشطة والتذاكر', labelEn: 'Activities', val: budget.activitiesTotal, dot: 'bg-slate-400' },
                      { labelAr: 'المطار والمواصلات', labelEn: 'Transport', val: budget.transportTotal, dot: 'bg-slate-300' },
                    ].map((cat) => (
                      <div
                        key={cat.labelEn}
                        className="rounded-xl bg-white border border-slate-200 p-3.5 min-w-0"
                      >
                        <div className="flex items-center gap-2 text-xs text-slate-500">
                          <span className={`h-2.5 w-2.5 rounded-full shrink-0 ${cat.dot}`} />
                          <span className="truncate">{lang === 'ar' ? cat.labelAr : cat.labelEn}</span>
                        </div>
                        <div className="mt-1.5 font-latin text-base font-bold text-ink truncate">
                          {formatMoney(cat.val, currency, lang)}
                        </div>
                        <div className="text-xs text-slate-500 font-latin">
                          {Math.round((cat.val / Math.max(1, budget.grandTotal)) * 100)}%
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Hotel Switcher */}
                <div className="space-y-3">
                  <h4 className="text-base font-bold text-ink flex items-center gap-2">
                    <BedDouble className="h-5 w-5 text-brand-600 shrink-0" />
                    {lang === 'ar'
                      ? 'فنادق مقترحة (اختر فندقاً لإعادة حساب الميزانية)'
                      : 'Suggested hotels (select one to update your budget)'}
                  </h4>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {plan.hotels.map((h) => {
                      const selected = h.id === plan.selectedHotelId;
                      return (
                        <TiltCard3D key={h.id} maxTilt={2} className="rounded-2xl">
                          <div
                            className={`h-full rounded-2xl p-5 border flex flex-col justify-between gap-4 transition-colors ${
                              selected
                                ? 'bg-white border-brand-600 ring-1 ring-brand-600 shadow-[var(--shadow-raised)]'
                                : 'bg-white border-slate-200 shadow-[var(--shadow-card)] hover:border-slate-300'
                            }`}
                          >
                            <div className="space-y-2.5">
                              <div className="flex items-center justify-between">
                                <span
                                  className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                                    h.tier === 'luxury'
                                      ? 'bg-brand-700 text-white'
                                      : h.tier === 'comfort'
                                      ? 'bg-brand-50 text-brand-700 border border-brand-100'
                                      : 'bg-slate-100 text-slate-600 border border-slate-200'
                                  }`}
                                >
                                  {h.tier === 'budget'
                                    ? lang === 'ar'
                                      ? 'اقتصادي'
                                      : 'Budget'
                                    : h.tier === 'comfort'
                                    ? lang === 'ar'
                                      ? 'متوازن'
                                      : 'Comfort'
                                    : lang === 'ar'
                                    ? 'فاخر'
                                    : 'Luxury'}
                                </span>
                                <span className="flex items-center gap-1 text-xs font-semibold text-ink font-latin">
                                  <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                                  {h.rating}
                                </span>
                              </div>

                              <div className="min-w-0">
                                <h5 className="text-base font-bold text-ink">
                                  {lang === 'ar' ? h.nameAr : h.nameEn}
                                </h5>
                                <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                                  <MapPin className="h-3 w-3 text-brand-600 shrink-0" />
                                  {lang === 'ar' ? h.areaAr : h.areaEn}
                                </p>
                              </div>

                              <p className="text-sm text-slate-600 bg-slate-50 rounded-lg p-2.5">
                                {lang === 'ar' ? h.highlightAr : h.highlightEn}
                              </p>

                              <div className="flex flex-wrap gap-1.5">
                                {(lang === 'ar' ? h.amenitiesAr : h.amenitiesEn).map((am) => (
                                  <span
                                    key={am}
                                    className="rounded-md bg-white border border-slate-200 px-2 py-1 text-xs text-slate-600"
                                  >
                                    {am}
                                  </span>
                                ))}
                              </div>
                            </div>

                            <div className="pt-3 border-t border-slate-200 flex items-center justify-between gap-2">
                              <div className="min-w-0">
                                <div className="font-latin text-lg font-bold text-ink">
                                  {formatMoney(h.pricePerNightSar, currency, lang)}
                                  <span className="text-xs font-normal text-slate-500">
                                    {lang === 'ar' ? ' / ليلة' : ' / night'}
                                  </span>
                                </div>
                                <div className="text-xs text-slate-500 font-latin">
                                  {lang === 'ar' ? 'الإقامة كاملة:' : 'Stay total:'}{' '}
                                  {formatMoney(
                                    h.pricePerNightSar * budget.nights * budget.rooms,
                                    currency,
                                    lang
                                  )}
                                </div>
                              </div>

                              <button
                                type="button"
                                onClick={() => onUpdatePlan({ ...plan, selectedHotelId: h.id })}
                                className={`shrink-0 rounded-lg px-3.5 py-2 text-xs font-semibold border transition-colors ${
                                  selected
                                    ? 'bg-brand-600 border-brand-600 text-white'
                                    : 'bg-white border-slate-300 text-ink hover:border-brand-500 hover:bg-brand-50'
                                }`}
                              >
                                {selected
                                  ? lang === 'ar'
                                    ? '✓ المختار'
                                    : '✓ Selected'
                                  : lang === 'ar'
                                  ? 'اختر الفندق'
                                  : 'Choose'}
                              </button>
                            </div>
                          </div>
                        </TiltCard3D>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 3: Airport Arrival & Local Transport Guide */}
            {activeTab === 'transport' && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="glass-card rounded-2xl p-5 space-y-3">
                  <div className="h-10 w-10 rounded-xl bg-brand-50 border border-brand-100 flex items-center justify-center text-brand-600">
                    <Plane className="h-5 w-5" />
                  </div>
                  <h4 className="text-base font-bold text-ink">
                    {lang === 'ar' ? 'من المطار إلى الفندق' : 'Airport to Hotel Transfer'}
                  </h4>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    {lang === 'ar' ? dest.airportTransferAr : dest.airportTransferEn}
                  </p>
                  <div className="rounded-lg bg-slate-50 border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 font-latin">
                    {lang === 'ar' ? 'التكلفة المتوقعة:' : 'Estimated fare:'}{' '}
                    <span className="font-bold text-ink">{formatMoney(dest.airportTransferCostSar, currency, lang)}</span>
                  </div>
                </div>

                <div className="glass-card rounded-2xl p-5 space-y-3">
                  <div className="h-10 w-10 rounded-xl bg-brand-50 border border-brand-100 flex items-center justify-center text-brand-600">
                    <TrainFront className="h-5 w-5" />
                  </div>
                  <h4 className="text-base font-bold text-ink">
                    {lang === 'ar' ? 'التنقل اليومي داخل المدينة' : 'Getting Around Daily'}
                  </h4>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    {lang === 'ar' ? dest.localTransportAr : dest.localTransportEn}
                  </p>
                  <div className="rounded-lg bg-slate-50 border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 font-latin">
                    {lang === 'ar' ? 'متوسط المواصلات اليومية:' : 'Daily transit avg:'}{' '}
                    <span className="font-bold text-ink">{formatMoney(dest.dailyTransportBaseSar, currency, lang)}</span>
                  </div>
                </div>

                <div className="glass-card rounded-2xl p-5 space-y-3">
                  <div className="h-10 w-10 rounded-xl bg-brand-50 border border-brand-100 flex items-center justify-center text-brand-600">
                    <Smartphone className="h-5 w-5" />
                  </div>
                  <h4 className="text-base font-bold text-ink">
                    {lang === 'ar' ? 'الإنترنت وشريحة eSIM' : 'Internet & eSIM'}
                  </h4>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    {lang === 'ar' ? dest.esimTipAr : dest.esimTipEn}
                  </p>
                  <div className="rounded-lg bg-slate-50 border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600">
                    {lang === 'ar'
                      ? 'نصيحة: نزّل خرائط Google Maps بدون إنترنت قبل الإقلاع.'
                      : 'Tip: download Google Maps offline areas before you fly.'}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 4: Visa, Plugs, Currency, Emergency & Phrases */}
            {activeTab === 'essentials' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="glass-card rounded-xl p-4 space-y-2 border-t-2 border-t-brand-600">
                    <div className="flex items-center gap-2 text-brand-700 text-xs font-semibold">
                      <ShieldCheck className="h-4 w-4" />
                      {lang === 'ar' ? 'التأشيرة والدخول' : 'Visa & Entry'}
                    </div>
                    <p className="text-sm text-slate-600 leading-relaxed">
                      {lang === 'ar' ? dest.visaAr : dest.visaEn}
                    </p>
                  </div>

                  <div className="glass-card rounded-xl p-4 space-y-2">
                    <div className="flex items-center gap-2 text-brand-700 text-xs font-semibold">
                      <CreditCard className="h-4 w-4" />
                      {lang === 'ar' ? 'العملة المحلية' : 'Local Currency'}
                    </div>
                    <p className="text-sm font-bold text-ink">{dest.localCurrency}</p>
                    <p className="text-xs text-slate-500">
                      {lang === 'ar'
                        ? 'ادفع دائماً بالعملة المحلية عند أجهزة الدفع لتجنب رسوم التحويل.'
                        : 'Always select local currency at POS terminals to avoid DCC fees.'}
                    </p>
                  </div>

                  <div className="glass-card rounded-xl p-4 space-y-2">
                    <div className="flex items-center gap-2 text-brand-700 text-xs font-semibold">
                      <Plug className="h-4 w-4" />
                      {lang === 'ar' ? 'مقبس الكهرباء والطوارئ' : 'Power Plug & Emergency'}
                    </div>
                    <p className="text-sm font-bold text-ink">{dest.plugType}</p>
                    <p className="text-xs text-rose-600 font-semibold">
                      {lang === 'ar' ? 'الطوارئ:' : 'Emergency:'}{' '}
                      <span className="font-latin">{dest.emergencyNumber}</span>
                    </p>
                  </div>

                  <div className="glass-card rounded-xl p-4 space-y-2">
                    <div className="flex items-center gap-2 text-brand-700 text-xs font-semibold">
                      <ThermometerSun className="h-4 w-4" />
                      {lang === 'ar' ? 'الطقس وأفضل موسم' : 'Weather & Best Season'}
                    </div>
                    <p className="text-sm font-bold text-ink font-latin">
                      ~{dest.avgTempC}°C
                    </p>
                    <p className="text-xs text-slate-500">
                      {lang === 'ar' ? dest.bestMonthsAr : dest.bestMonthsEn}
                    </p>
                  </div>
                </div>

                {/* Essential Local Phrases */}
                <div className="glass-card rounded-2xl p-5 space-y-3">
                  <h4 className="text-sm font-bold text-ink">
                    {lang === 'ar'
                      ? `عبارات محلية مفيدة في ${dest.cityAr}`
                      : `Useful local phrases in ${dest.cityEn}`}
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {dest.phrases.map((ph, idx) => (
                      <div
                        key={idx}
                        className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 min-w-0"
                      >
                        <div className="text-xs text-slate-500">
                          {lang === 'ar' ? ph.meaningAr : ph.meaningEn}
                        </div>
                        <div className="text-base font-bold text-brand-700 mt-1 break-words">
                          {ph.local}
                        </div>
                        <div className="text-xs text-slate-600 mt-0.5">{ph.pronunciation}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 5: Packing Checklist */}
            {activeTab === 'packing' && (
              <div className="glass-card rounded-2xl p-5 sm:p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="min-w-0">
                    <h4 className="text-lg font-bold text-ink flex items-center gap-2">
                      <Backpack className="h-5 w-5 text-brand-600 shrink-0" />
                      {lang === 'ar'
                        ? `قائمة تجهيز الشنطة لـ ${dest.cityAr}`
                        : `Packing list for ${dest.cityEn}`}
                    </h4>
                    <p className="text-sm text-slate-500 mt-0.5">
                      {lang === 'ar'
                        ? `تم تجهيز ${packingStats.done} من أصل ${packingStats.total} عنصر`
                        : `${packingStats.done} of ${packingStats.total} items packed`}
                    </p>
                  </div>

                  <div className="flex items-center gap-3 w-full sm:w-auto sm:min-w-[180px]">
                    <div className="flex-1 h-2 rounded-full bg-slate-100 overflow-hidden">
                      <motion.div
                        animate={{ width: `${packingStats.pct}%` }}
                        transition={{ duration: 0.3 }}
                        className="h-full bg-brand-600"
                      />
                    </div>
                    <span className="font-latin text-sm font-bold text-ink">
                      {packingStats.pct}%
                    </span>
                  </div>
                </div>

                {/* Add custom item */}
                <form onSubmit={addCustomPackItem} className="flex gap-2 no-print">
                  <input
                    type="text"
                    value={newPackText}
                    onChange={(e) => setNewPackText(e.target.value)}
                    placeholder={
                      lang === 'ar'
                        ? 'أضف غرضاً إلى قائمتك (مثال: كاميرا، نظارة شمسية)...'
                        : 'Add a personal item to pack...'
                    }
                    className="flex-1 min-w-0 rounded-lg bg-white border border-slate-300 px-3.5 py-2 text-sm text-ink placeholder:text-slate-400 focus:border-brand-500 focus:ring-2 focus:ring-brand-100 focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="btn-secondary shrink-0 rounded-lg px-4 py-2 text-sm text-brand-700"
                  >
                    {lang === 'ar' ? '+ إضافة' : '+ Add'}
                  </button>
                </form>

                {/* Checklist Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {plan.packingList.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => togglePackItem(item.id)}
                      className={`flex items-center gap-3 rounded-xl p-3.5 text-start border transition-colors min-w-0 ${
                        item.checked
                          ? 'bg-brand-50 border-brand-200 text-slate-500'
                          : 'bg-white border-slate-200 text-ink hover:border-slate-300'
                      }`}
                    >
                      <CheckCircle2
                        className={`h-5 w-5 shrink-0 transition-colors ${
                          item.checked ? 'text-brand-600' : 'text-slate-300'
                        }`}
                      />
                      <span
                        className={`text-sm font-medium min-w-0 ${
                          item.checked ? 'line-through' : ''
                        }`}
                      >
                        {lang === 'ar' ? item.labelAr : item.labelEn}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
};
