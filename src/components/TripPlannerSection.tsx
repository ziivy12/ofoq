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
      `✈️ ${lang === 'ar' ? 'خطة رحلتي الكاملة عبر أُفق (OFOQ)' : 'My Complete A-to-Z Trip via OFOQ'}`,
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
    if (p === 'morning') return 'bg-amber-400/15 text-amber-300 border-amber-400/35';
    if (p === 'afternoon') return 'bg-blue-500/15 text-blue-300 border-blue-400/35';
    if (p === 'dining') return 'bg-indigo-400/15 text-indigo-200 border-indigo-400/35';
    return 'bg-violet-400/15 text-violet-300 border-violet-400/35';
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
      <div className="glass-panel rounded-3xl p-5 sm:p-6 border-blue-400/20 no-print">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-5">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-blue-500/15 border border-blue-400/35 px-3 py-1 text-xs font-bold text-blue-200 mb-2">
              <Compass className="h-3.5 w-3.5 text-amber-400" />
              {lang === 'ar' ? 'مخطط الرحلة الشامل (أ – ي)' : 'Full Trip Planner (A–Z)'}
            </div>
            <h2 className="text-2xl sm:text-3xl font-black text-white">
              {lang === 'ar'
                ? 'رتّب تفاصيل رحلتك بالكامل'
                : 'Plan Your Entire Trip Step by Step'}
            </h2>
          </div>

          {plan.selectedAirlineAr && (
            <div className="rounded-2xl bg-amber-400/15 border border-amber-400/40 px-4 py-2.5 text-xs">
              <div className="text-amber-300 font-bold flex items-center gap-1.5">
                <Plane className="h-3.5 w-3.5" />
                {lang === 'ar' ? 'تذكرتك مرتبطة بالخطة' : 'Flight Linked to Itinerary'}
              </div>
              <div className="text-slate-200 mt-0.5">
                {lang === 'ar' ? plan.selectedAirlineAr : plan.selectedAirlineEn} •{' '}
                <span className="font-latin font-bold text-white">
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
            <label className="block text-xs font-bold text-slate-300 mb-1.5">
              {lang === 'ar' ? 'الوجهة' : 'Destination'}
            </label>
            <select
              value={destCode}
              onChange={(e) => setDestCode(e.target.value)}
              className="w-full rounded-xl bg-slate-900/90 border border-slate-700 px-3.5 py-2.5 text-sm font-bold text-white focus:border-amber-400 focus:outline-none"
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
            <div className="flex items-center justify-between text-xs font-bold text-slate-300 mb-1.5">
              <span>{lang === 'ar' ? 'مدة الرحلة' : 'Duration'}</span>
              <span className="text-amber-300 font-latin">
                {daysCount} {lang === 'ar' ? 'أيام' : 'Days'}
              </span>
            </div>
            <div className="rounded-xl bg-slate-900/80 border border-slate-800 px-3.5 py-3">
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
            <label className="block text-xs font-bold text-slate-300 mb-1.5">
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
                  className={`rounded-xl py-2.5 text-xs font-bold border transition-all ${
                    budgetTier === t.id
                      ? 'bg-amber-400/20 border-amber-400 text-amber-200'
                      : 'bg-slate-900/75 border-slate-800 text-slate-300 hover:border-slate-600'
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
              <label className="block text-xs font-bold text-slate-300 mb-1.5">
                {lang === 'ar' ? 'الأشخاص' : 'Guests'}
              </label>
              <div className="flex items-center justify-between rounded-xl bg-slate-900/90 border border-slate-700 px-2 py-2">
                <button
                  type="button"
                  onClick={() => setTravelers((t) => Math.max(1, t - 1))}
                  className="h-6 w-6 rounded-lg bg-slate-800 text-white hover:bg-amber-400 hover:text-slate-950 font-bold text-xs"
                >
                  -
                </button>
                <span className="font-latin font-bold text-sm">{travelers}</span>
                <button
                  type="button"
                  onClick={() => setTravelers((t) => Math.min(10, t + 1))}
                  className="h-6 w-6 rounded-lg bg-slate-800 text-white hover:bg-amber-400 hover:text-slate-950 font-bold text-xs"
                >
                  +
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={handleRebuildPlan}
              disabled={isGenerating}
              className="flex-1 self-end h-[44px] rounded-xl bg-gradient-to-r from-amber-300 via-amber-400 to-yellow-400 text-slate-950 font-black text-xs sm:text-sm shadow-[0_10px_28px_-6px_rgba(245,158,11,0.55)] hover:brightness-110 transition-all flex items-center justify-center gap-1.5 px-3"
            >
              <Sparkles className={`h-4 w-4 ${isGenerating ? 'animate-spin' : ''}`} />
              <span>{lang === 'ar' ? 'ابنِ الخطة' : 'Build Plan'}</span>
            </button>
          </div>
        </div>

        {/* Travel Style Chips + Halal Toggle */}
        <div className="mt-4 pt-4 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold text-slate-400">
              {lang === 'ar' ? 'أسلوب رحلتك:' : 'Vibe:'}
            </span>
            {STYLE_OPTIONS.map((opt) => {
              const selected = styles.includes(opt.id);
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => toggleStyle(opt.id)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-bold border transition-all ${
                    selected
                      ? 'bg-blue-500/20 border-blue-400 text-blue-100 shadow-sm'
                      : 'bg-slate-900/60 border-slate-800 text-slate-300 hover:border-slate-600'
                  }`}
                >
                  <span>{lang === 'ar' ? opt.ar : opt.en}</span>
                </button>
              );
            })}
          </div>

          <label className="inline-flex items-center gap-2 rounded-full bg-amber-400/10 border border-amber-400/35 px-3.5 py-1.5 text-xs font-bold text-amber-200 cursor-pointer">
            <input
              type="checkbox"
              checked={halalOnly}
              onChange={(e) => setHalalOnly(e.target.checked)}
              className="accent-amber-400 h-3.5 w-3.5"
            />
            <span>{lang === 'ar' ? 'أولوية المطاعم الحلال 100%' : '100% Halal Dining Priority'}</span>
          </label>
        </div>
      </div>

      {/* Loading State OR Complete A-to-Z Plan */}
      <AnimatePresence mode="wait">
        {isGenerating ? (
          <motion.div
            key="generating"
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.98 }}
            className="glass-panel rounded-3xl p-10 text-center space-y-4 border-amber-400/30"
          >
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-400/20 border border-amber-400/50 text-amber-300">
              <Compass className="h-8 w-8 animate-spin" />
            </div>
            <h3 className="text-xl font-black text-white">
              {lang === 'ar'
                ? 'جاري تجهيز خطة رحلتك...'
                : 'Building your itinerary...'}
            </h3>
            <p className="text-xs text-slate-400 max-w-md mx-auto">
              {lang === 'ar'
                ? 'نرتب المعالم اليومية حسب أسلوب سفرك، ونطابق الفنادق والميزانية ودليل الوصول والشنطة.'
                : 'Matching daily landmarks to your travel style, hotels, budget breakdown, and packing checklist.'}
            </p>
          </motion.div>
        ) : (
          <motion.div
            key={plan.id}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-5"
          >
            {/* Destination Master Hero Banner */}
            <div className="relative overflow-hidden rounded-3xl border border-slate-700/60 min-h-[220px] flex flex-col justify-end p-5 sm:p-7">
              {!heroImgFailed && (
                <img
                  src={dest.imageUrl}
                  alt={dest.cityEn}
                  onError={() => setHeroImgFailed(true)}
                  className="absolute inset-0 w-full h-full object-cover opacity-40"
                />
              )}
              <div
                className={`absolute inset-0 bg-gradient-to-t from-[#050814] via-[#060c20]/80 to-transparent`}
              />
              <div className={`absolute inset-0 bg-gradient-to-br ${dest.heroGradient} opacity-75`} />

              <div className="relative z-10 flex flex-col lg:flex-row lg:items-end justify-between gap-5">
                <div className="space-y-2 max-w-2xl">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="rounded-full bg-amber-400/20 border border-amber-400/45 px-3 py-1 font-bold text-amber-200">
                      {lang === 'ar'
                        ? `${plan.daysCount} أيام • ${plan.travelers} ${plan.travelers > 1 ? 'مسافرين' : 'مسافر'}`
                        : `${plan.daysCount} Days • ${plan.travelers} Travelers`}
                    </span>
                    <span className="rounded-full bg-slate-950/70 border border-slate-600/60 px-3 py-1 font-semibold text-slate-200 flex items-center gap-1.5">
                      <ThermometerSun className="h-3.5 w-3.5 text-amber-400" />
                      <span className="font-latin">{dest.avgTempC}°C</span> •{' '}
                      {lang === 'ar' ? dest.bestMonthsAr : dest.bestMonthsEn}
                    </span>
                  </div>
                  <h3 className="text-3xl sm:text-4xl font-black text-white">
                    {lang === 'ar'
                      ? `رحلة ${dest.cityAr} الكاملة من أ إلى ي`
                      : `Complete ${dest.cityEn} A-to-Z Blueprint`}
                  </h3>
                  <p className="text-sm text-slate-200/90">
                    {lang === 'ar' ? dest.taglineAr : dest.taglineEn}
                  </p>
                </div>

                {/* Live Budget Pill + Export Actions */}
                <div className="flex flex-col sm:items-end gap-3">
                  <div className="rounded-2xl bg-slate-950/80 backdrop-blur-md border border-amber-400/40 px-4 py-3 text-start sm:text-end">
                    <div className="text-[11px] text-slate-400">
                      {lang === 'ar'
                        ? 'التكلفة الإجمالية التقديرية (طيران + فندق + مصاريف)'
                        : 'Total Estimated Cost (Flights + Hotel + Daily)'}
                    </div>
                    <div className="font-latin text-2xl sm:text-3xl font-black text-gradient-aurora">
                      {formatMoney(budget.grandTotal, currency, lang)}
                    </div>
                    <div className="text-[11px] text-amber-300 font-latin">
                      {formatMoney(budget.perPerson, currency, lang)}{' '}
                      {lang === 'ar' ? '/ للشخص' : '/ per person'}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 no-print">
                    <button
                      type="button"
                      onClick={() => onSavePlan(plan)}
                      className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold border transition-all ${
                        isPlanSaved
                          ? 'bg-amber-400/25 border-amber-400 text-amber-200'
                          : 'bg-slate-900/85 border-slate-700 hover:border-amber-400 text-white'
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
                      className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900/85 border border-slate-700 hover:border-blue-400 px-3.5 py-2 text-xs font-bold text-slate-100 transition-all"
                    >
                      {copiedToast ? (
                        <Check className="h-3.5 w-3.5 text-amber-400" />
                      ) : (
                        <Copy className="h-3.5 w-3.5 text-blue-400" />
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
                      className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900/85 border border-slate-700 hover:border-amber-400 px-3.5 py-2 text-xs font-bold text-slate-100 transition-all"
                    >
                      <Printer className="h-3.5 w-3.5 text-amber-400" />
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
                  { id: 'itinerary', icon: CalendarDays, ar: 'الجدول اليومي بالساعة', en: 'Day-by-Day Plan' },
                  { id: 'budget', icon: Wallet, ar: 'الفنادق والميزانية الحية', en: 'Hotels & Budget' },
                  { id: 'transport', icon: TrainFront, ar: 'المطار والمواصلات', en: 'Airport & Transit' },
                  { id: 'essentials', icon: FileCheck2, ar: 'التأشيرة ودليل ما قبل السفر', en: 'Visa & Essentials' },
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
                    className={`shrink-0 inline-flex items-center gap-2 rounded-2xl px-4 py-2.5 text-xs sm:text-sm font-bold border transition-all ${
                      active
                        ? 'bg-gradient-to-r from-amber-400/22 to-blue-600/20 border-amber-400/75 text-white shadow-[0_8px_24px_-8px_rgba(245,158,11,0.45)]'
                        : 'glass-card text-slate-300 hover:text-white hover:border-slate-600'
                    }`}
                  >
                    <Icon className={`h-4 w-4 ${active ? 'text-amber-300' : 'text-slate-400'}`} />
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
                        className={`shrink-0 rounded-2xl px-4 py-2.5 text-start border transition-all ${
                          isAct
                            ? 'bg-amber-400 text-slate-950 border-amber-300 font-black shadow-lg shadow-amber-500/25'
                            : 'glass-card text-slate-300 hover:border-amber-400/50 hover:text-white'
                        }`}
                      >
                        <div className="text-xs font-extrabold">
                          {lang === 'ar' ? `اليوم ${d.dayNumber}` : `Day ${d.dayNumber}`}
                        </div>
                        <div
                          className={`text-[10px] font-latin ${
                            isAct ? 'text-slate-900/80' : 'text-slate-400'
                          }`}
                        >
                          {d.dateLabel}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Day Theme Banner + Add Activity Trigger */}
                <div className="glass-card rounded-3xl p-5 space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
                    <div>
                      <span className="text-xs font-bold text-amber-400">
                        {lang === 'ar'
                          ? `اليوم ${currentDayObj.dayNumber} من ${plan.daysCount} • ${currentDayObj.dateLabel}`
                          : `Day ${currentDayObj.dayNumber} of ${plan.daysCount} • ${currentDayObj.dateLabel}`}
                      </span>
                      <h4 className="text-lg sm:text-xl font-black text-white mt-0.5">
                        {lang === 'ar' ? currentDayObj.themeAr : currentDayObj.themeEn}
                      </h4>
                    </div>

                    <button
                      type="button"
                      onClick={() => setShowAddActivity((v) => !v)}
                      className="no-print inline-flex items-center gap-1.5 rounded-xl bg-blue-500/15 border border-blue-400/45 px-3.5 py-2 text-xs font-bold text-blue-200 hover:bg-blue-500/25 transition-all"
                    >
                      <Plus className="h-4 w-4" />
                      <span>{lang === 'ar' ? 'أضف نشاطاً مخصصاً' : 'Add Custom Activity'}</span>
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
                        className="overflow-hidden rounded-2xl bg-slate-900/90 border border-blue-400/35 p-4 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end"
                      >
                        <div className="sm:col-span-6">
                          <label className="text-[11px] text-slate-400 block mb-1">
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
                            className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-xs text-white focus:border-blue-400 focus:outline-none"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="text-[11px] text-slate-400 block mb-1">
                            {lang === 'ar' ? 'الوقت' : 'Time'}
                          </label>
                          <input
                            type="time"
                            value={newActTime}
                            onChange={(e) => setNewActTime(e.target.value)}
                            className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-xs text-white font-latin"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="text-[11px] text-slate-400 block mb-1">
                            {lang === 'ar'
                              ? `التكلفة (${CURRENCY_RATES[currency].symbolAr})`
                              : `Est. Cost (${currency})`}
                          </label>
                          <input
                            type="number"
                            min={0}
                            value={newActCost}
                            onChange={(e) => setNewActCost(Number(e.target.value))}
                            className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-xs text-white font-latin"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <button
                            type="submit"
                            className="w-full rounded-xl bg-amber-400 hover:bg-amber-300 py-2 text-xs font-black text-slate-950"
                          >
                            {lang === 'ar' ? 'إضافة' : 'Add'}
                          </button>
                        </div>
                      </motion.form>
                    )}
                  </AnimatePresence>

                  {/* Vertical Glowing Timeline */}
                  <div className="relative space-y-4 ps-4 sm:ps-6 before:absolute before:top-2 before:bottom-2 before:start-1.5 before:w-0.5 before:bg-gradient-to-b before:from-amber-400 before:via-blue-500 before:to-indigo-500/30">
                    {currentDayObj.activities.map((act, idx) => (
                      <motion.div
                        key={act.id}
                        initial={{ opacity: 0, x: lang === 'ar' ? 12 : -12 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: idx * 0.06 }}
                        className={`relative rounded-2xl p-4 border transition-all ${
                          act.completed
                            ? 'bg-amber-400/8 border-amber-400/35 opacity-75'
                            : 'bg-slate-900/75 border-slate-800 hover:border-slate-600'
                        }`}
                      >
                        {/* Timeline node dot */}
                        <span
                          className={`absolute top-5 -start-[23px] sm:-start-[31px] h-3.5 w-3.5 rounded-full border-2 border-[#050814] ${
                            act.completed ? 'bg-amber-400' : 'bg-blue-400'
                          }`}
                        />

                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="space-y-1.5 flex-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-latin text-xs font-black text-white bg-slate-800 px-2.5 py-0.5 rounded-lg">
                                {act.time}
                              </span>
                              <span
                                className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold border ${periodColor(
                                  act.period
                                )}`}
                              >
                                {periodLabel(act.period)}
                              </span>
                              {act.halalFriendly && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/15 border border-amber-400/40 px-2 py-0.5 text-[10px] font-bold text-amber-200">
                                  <Utensils className="h-2.5 w-2.5" />
                                  {lang === 'ar' ? 'حلال موثوق' : 'Halal Friendly'}
                                </span>
                              )}
                            </div>

                            <h5
                              className={`text-sm sm:text-base font-extrabold ${
                                act.completed ? 'line-through text-slate-400' : 'text-white'
                              }`}
                            >
                              {lang === 'ar' ? act.titleAr : act.titleEn}
                            </h5>
                            <p className="text-xs text-slate-300 leading-relaxed">
                              {lang === 'ar' ? act.descAr : act.descEn}
                            </p>

                            <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px] text-slate-400">
                              <span className="flex items-center gap-1">
                                <MapPin className="h-3.5 w-3.5 text-blue-400" />
                                {lang === 'ar' ? act.locationAr : act.locationEn}
                              </span>
                              <span className="font-latin font-bold text-amber-300">
                                {act.costSar === 0
                                  ? lang === 'ar'
                                    ? 'مجاني / مشمول'
                                    : 'Included'
                                  : `~${formatMoney(act.costSar, currency, lang)}`}
                              </span>
                            </div>

                            {/* Local Pro Tip */}
                            <div className="mt-2 rounded-xl bg-amber-400/8 border border-amber-400/20 px-3 py-2 text-[11px] text-amber-200/95 flex items-start gap-2">
                              <Lightbulb className="h-3.5 w-3.5 text-amber-400 shrink-0 mt-0.5" />
                              <span>{lang === 'ar' ? act.tipAr : act.tipEn}</span>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 no-print">
                            <button
                              type="button"
                              onClick={() => toggleActivityDone(currentDayObj.dayNumber, act.id)}
                              title={lang === 'ar' ? 'تم التنفيذ' : 'Mark Done'}
                              className={`h-8 w-8 rounded-xl border flex items-center justify-center transition-colors ${
                                act.completed
                                  ? 'bg-amber-400 text-slate-950 border-amber-300'
                                  : 'bg-slate-900 border-slate-700 text-slate-400 hover:border-amber-400 hover:text-amber-300'
                              }`}
                            >
                              <Check className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteActivity(currentDayObj.dayNumber, act.id)}
                              title={lang === 'ar' ? 'حذف' : 'Remove'}
                              className="h-8 w-8 rounded-xl bg-slate-900 border border-slate-700 text-slate-400 hover:border-rose-400 hover:text-rose-400 flex items-center justify-center transition-colors"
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

            {/* TAB 2: Live Interactive Budget & 3D Hotel Selection */}
            {activeTab === 'budget' && (
              <div className="space-y-5">
                {/* Visual Budget Breakdown Bar */}
                <div className="glass-card rounded-3xl p-5 sm:p-6 space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h4 className="text-lg font-black text-white">
                        {lang === 'ar'
                          ? 'توزيع الميزانية التفاعلي الكامل'
                          : 'Live Interactive Trip Budget Breakdown'}
                      </h4>
                      <p className="text-xs text-slate-400">
                        {lang === 'ar'
                          ? `محسوبة لـ ${plan.travelers} ${plan.travelers > 1 ? 'مسافرين' : 'مسافر'} • ${budget.nights} ليالٍ (${budget.rooms} ${budget.rooms > 1 ? 'غرف' : 'غرفة'})`
                          : `Calculated for ${plan.travelers} travelers • ${budget.nights} nights (${budget.rooms} room${budget.rooms > 1 ? 's' : ''})`}
                      </p>
                    </div>
                    <div className="text-end">
                      <div className="font-latin text-2xl font-black text-gradient-aurora">
                        {formatMoney(budget.grandTotal, currency, lang)}
                      </div>
                      <div className="text-xs text-slate-400 font-latin">
                        {formatMoney(budget.perPerson, currency, lang)}{' '}
                        {lang === 'ar' ? '/ للفرد' : '/ person'}
                      </div>
                    </div>
                  </div>

                  {/* Segmented Bar */}
                  <div className="h-4 w-full rounded-full overflow-hidden flex bg-slate-900">
                    {[
                      { val: budget.flightsTotal, cls: 'bg-amber-400' },
                      { val: budget.hotelsTotal, cls: 'bg-blue-500' },
                      { val: budget.foodTotal, cls: 'bg-indigo-400' },
                      { val: budget.activitiesTotal, cls: 'bg-violet-400' },
                      { val: budget.transportTotal, cls: 'bg-rose-400' },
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
                      { labelAr: 'تذاكر الطيران', labelEn: 'Flights', val: budget.flightsTotal, dot: 'bg-amber-400' },
                      { labelAr: 'الفندق والإقامة', labelEn: 'Hotels', val: budget.hotelsTotal, dot: 'bg-blue-500' },
                      { labelAr: 'المطاعم والمقاهي', labelEn: 'Food & Cafés', val: budget.foodTotal, dot: 'bg-indigo-400' },
                      { labelAr: 'الأنشطة والتذاكر', labelEn: 'Activities', val: budget.activitiesTotal, dot: 'bg-violet-400' },
                      { labelAr: 'المطار والمواصلات', labelEn: 'Transport', val: budget.transportTotal, dot: 'bg-rose-400' },
                    ].map((cat) => (
                      <div
                        key={cat.labelEn}
                        className="rounded-2xl bg-slate-900/75 border border-slate-800 p-3.5"
                      >
                        <div className="flex items-center gap-2 text-xs text-slate-400">
                          <span className={`h-2.5 w-2.5 rounded-full ${cat.dot}`} />
                          <span>{lang === 'ar' ? cat.labelAr : cat.labelEn}</span>
                        </div>
                        <div className="mt-1.5 font-latin text-base font-black text-white">
                          {formatMoney(cat.val, currency, lang)}
                        </div>
                        <div className="text-[10px] text-slate-500 font-latin">
                          {Math.round((cat.val / Math.max(1, budget.grandTotal)) * 100)}%
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* 3D Interactive Hotel Switcher */}
                <div className="space-y-3">
                  <h4 className="text-base font-black text-white flex items-center gap-2">
                    <BedDouble className="h-5 w-5 text-sky-400" />
                    {lang === 'ar'
                      ? 'ترشيحات الفنادق المختارة لك (اضغط للتبديل وإعادة حساب الميزانية فوراً)'
                      : 'Curated Hotel Picks (Click to Switch & Recalculate Total Budget)'}
                  </h4>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {plan.hotels.map((h) => {
                      const selected = h.id === plan.selectedHotelId;
                      return (
                        <TiltCard3D key={h.id} maxTilt={7} className="rounded-3xl">
                          <div
                            className={`h-full rounded-3xl p-5 border flex flex-col justify-between gap-4 transition-all ${
                              selected
                                ? 'bg-gradient-to-b from-amber-400/18 to-slate-950/90 border-amber-400 shadow-[0_18px_40px_-15px_rgba(245,158,11,0.4)]'
                                : 'glass-card hover:border-slate-600'
                            }`}
                          >
                            <div className="space-y-2.5">
                              <div className="flex items-center justify-between">
                                <span
                                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase ${
                                    h.tier === 'luxury'
                                      ? 'bg-amber-400/20 text-amber-300 border border-amber-400/40'
                                      : h.tier === 'comfort'
                                      ? 'bg-blue-500/20 text-blue-300 border border-blue-400/40'
                                      : 'bg-indigo-400/20 text-indigo-200 border border-indigo-400/40'
                                  }`}
                                >
                                  {h.tier === 'budget'
                                    ? lang === 'ar'
                                      ? 'اقتصادي ذكي'
                                      : 'Smart Budget'
                                    : h.tier === 'comfort'
                                    ? lang === 'ar'
                                      ? 'متوازن 5★'
                                      : 'Comfort'
                                    : lang === 'ar'
                                    ? 'فخامة استثنائية'
                                    : 'Ultra Luxury'}
                                </span>
                                <span className="flex items-center gap-1 text-xs font-bold text-amber-300 font-latin">
                                  <Star className="h-3.5 w-3.5 fill-amber-300" />
                                  {h.rating}
                                </span>
                              </div>

                              <div>
                                <h5 className="text-base font-black text-white">
                                  {lang === 'ar' ? h.nameAr : h.nameEn}
                                </h5>
                                <p className="text-xs text-slate-400 flex items-center gap-1 mt-0.5">
                                  <MapPin className="h-3 w-3 text-amber-400 shrink-0" />
                                  {lang === 'ar' ? h.areaAr : h.areaEn}
                                </p>
                              </div>

                              <p className="text-xs text-blue-100/90 bg-slate-900/70 rounded-xl p-2.5">
                                {lang === 'ar' ? h.highlightAr : h.highlightEn}
                              </p>

                              <div className="flex flex-wrap gap-1.5">
                                {(lang === 'ar' ? h.amenitiesAr : h.amenitiesEn).map((am) => (
                                  <span
                                    key={am}
                                    className="rounded-lg bg-slate-900/80 border border-slate-800 px-2 py-1 text-[10px] text-slate-300"
                                  >
                                    {am}
                                  </span>
                                ))}
                              </div>
                            </div>

                            <div className="pt-3 border-t border-slate-800 flex items-center justify-between gap-2">
                              <div>
                                <div className="font-latin text-lg font-black text-white">
                                  {formatMoney(h.pricePerNightSar, currency, lang)}
                                  <span className="text-[11px] font-normal text-slate-400">
                                    {lang === 'ar' ? ' / ليلة' : ' / night'}
                                  </span>
                                </div>
                                <div className="text-[11px] text-slate-400 font-latin">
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
                                className={`rounded-xl px-3.5 py-2 text-xs font-black transition-all ${
                                  selected
                                    ? 'bg-amber-400 text-slate-950'
                                    : 'bg-slate-800 text-white hover:bg-amber-400 hover:text-slate-950'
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
                <div className="glass-card rounded-3xl p-5 space-y-3">
                  <div className="h-11 w-11 rounded-2xl bg-amber-400/20 border border-amber-400/40 flex items-center justify-center text-amber-300">
                    <Plane className="h-5 w-5" />
                  </div>
                  <h4 className="text-base font-black text-white">
                    {lang === 'ar' ? 'من المطار إلى الفندق' : 'Airport to Hotel Transfer'}
                  </h4>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    {lang === 'ar' ? dest.airportTransferAr : dest.airportTransferEn}
                  </p>
                  <div className="rounded-xl bg-slate-900/80 border border-slate-800 px-3 py-2 text-xs font-bold text-amber-300 font-latin">
                    {lang === 'ar' ? 'التكلفة المتوقعة:' : 'Estimated fare:'}{' '}
                    {formatMoney(dest.airportTransferCostSar, currency, lang)}
                  </div>
                </div>

                <div className="glass-card rounded-3xl p-5 space-y-3">
                  <div className="h-11 w-11 rounded-2xl bg-sky-500/20 border border-sky-400/40 flex items-center justify-center text-sky-300">
                    <TrainFront className="h-5 w-5" />
                  </div>
                  <h4 className="text-base font-black text-white">
                    {lang === 'ar' ? 'التنقل اليومي داخل المدينة' : 'Getting Around Daily'}
                  </h4>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    {lang === 'ar' ? dest.localTransportAr : dest.localTransportEn}
                  </p>
                  <div className="rounded-xl bg-slate-900/80 border border-slate-800 px-3 py-2 text-xs font-bold text-sky-300 font-latin">
                    {lang === 'ar' ? 'متوسط المواصلات اليومية:' : 'Daily transit avg:'}{' '}
                    {formatMoney(dest.dailyTransportBaseSar, currency, lang)}
                  </div>
                </div>

                <div className="glass-card rounded-3xl p-5 space-y-3">
                  <div className="h-11 w-11 rounded-2xl bg-violet-500/20 border border-violet-400/40 flex items-center justify-center text-violet-300">
                    <Smartphone className="h-5 w-5" />
                  </div>
                  <h4 className="text-base font-black text-white">
                    {lang === 'ar' ? 'الإنترنت وشريحة eSIM' : 'Internet & eSIM Connectivity'}
                  </h4>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    {lang === 'ar' ? dest.esimTipAr : dest.esimTipEn}
                  </p>
                  <div className="rounded-xl bg-slate-900/80 border border-slate-800 px-3 py-2 text-xs font-semibold text-violet-200">
                    {lang === 'ar'
                      ? 'نصيحة: نزّل خرائط Google Maps Offline قبل إقلاع الطائرة!'
                      : 'Pro Tip: Download Google Maps offline area before boarding!'}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 4: Visa, Plugs, Currency, Emergency & Phrases */}
            {activeTab === 'essentials' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="glass-card rounded-2xl p-4 space-y-2 border-blue-500/30">
                    <div className="flex items-center gap-2 text-blue-300 text-xs font-bold">
                      <ShieldCheck className="h-4 w-4" />
                      {lang === 'ar' ? 'التأشيرة والدخول' : 'Visa & Entry'}
                    </div>
                    <p className="text-xs text-slate-200 leading-relaxed">
                      {lang === 'ar' ? dest.visaAr : dest.visaEn}
                    </p>
                  </div>

                  <div className="glass-card rounded-2xl p-4 space-y-2">
                    <div className="flex items-center gap-2 text-amber-300 text-xs font-bold">
                      <CreditCard className="h-4 w-4" />
                      {lang === 'ar' ? 'العملة المحلية' : 'Local Currency'}
                    </div>
                    <p className="text-sm font-black text-white">{dest.localCurrency}</p>
                    <p className="text-[11px] text-slate-400">
                      {lang === 'ar'
                        ? 'ادفع دائماً بالعملة المحلية عند أجهزة الدفع لتجنب رسوم التحويل.'
                        : 'Always select local currency at POS terminals to avoid DCC fees.'}
                    </p>
                  </div>

                  <div className="glass-card rounded-2xl p-4 space-y-2">
                    <div className="flex items-center gap-2 text-sky-300 text-xs font-bold">
                      <Plug className="h-4 w-4" />
                      {lang === 'ar' ? 'مقبس الكهرباء والطوارئ' : 'Power Plug & Emergency'}
                    </div>
                    <p className="text-sm font-black text-white">{dest.plugType}</p>
                    <p className="text-xs text-rose-300 font-bold">
                      {lang === 'ar' ? 'الطوارئ:' : 'Emergency:'}{' '}
                      <span className="font-latin">{dest.emergencyNumber}</span>
                    </p>
                  </div>

                  <div className="glass-card rounded-2xl p-4 space-y-2">
                    <div className="flex items-center gap-2 text-indigo-300 text-xs font-bold">
                      <ThermometerSun className="h-4 w-4" />
                      {lang === 'ar' ? 'الطقس وأفضل موسم' : 'Weather & Best Season'}
                    </div>
                    <p className="text-sm font-black text-white font-latin">
                      ~{dest.avgTempC}°C
                    </p>
                    <p className="text-xs text-slate-300">
                      {lang === 'ar' ? dest.bestMonthsAr : dest.bestMonthsEn}
                    </p>
                  </div>
                </div>

                {/* Essential Local Phrases */}
                <div className="glass-card rounded-3xl p-5 space-y-3">
                  <h4 className="text-sm font-black text-white">
                    {lang === 'ar'
                      ? `عبارات محلية مفيدة في ${dest.cityAr}`
                      : `Handy Local Phrases in ${dest.cityEn}`}
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {dest.phrases.map((ph, idx) => (
                      <div
                        key={idx}
                        className="rounded-2xl bg-slate-900/80 border border-slate-800 p-3.5"
                      >
                        <div className="text-[11px] text-slate-400">
                          {lang === 'ar' ? ph.meaningAr : ph.meaningEn}
                        </div>
                        <div className="text-base font-black text-amber-300 mt-1">
                          {ph.local}
                        </div>
                        <div className="text-xs text-slate-300 mt-0.5">{ph.pronunciation}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 5: Smart Interactive Packing Checklist */}
            {activeTab === 'packing' && (
              <div className="glass-card rounded-3xl p-5 sm:p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h4 className="text-lg font-black text-white flex items-center gap-2">
                      <Backpack className="h-5 w-5 text-amber-400" />
                      {lang === 'ar'
                        ? `قائمة تجهيز الشنطة الذكية لـ ${dest.cityAr}`
                        : `Smart Packing Checklist for ${dest.cityEn}`}
                    </h4>
                    <p className="text-xs text-slate-400 mt-0.5">
                      {lang === 'ar'
                        ? `تم تجهيز ${packingStats.done} من أصل ${packingStats.total} عنصر`
                        : `${packingStats.done} of ${packingStats.total} items packed`}
                    </p>
                  </div>

                  <div className="flex items-center gap-3 min-w-[180px]">
                    <div className="flex-1 h-2.5 rounded-full bg-slate-800 overflow-hidden">
                      <motion.div
                        animate={{ width: `${packingStats.pct}%` }}
                        className="h-full bg-gradient-to-r from-amber-400 to-blue-500"
                      />
                    </div>
                    <span className="font-latin text-sm font-black text-amber-300">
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
                        ? 'أضف غرضاً خاصاً لقائمتك (مثال: كاميرا، نظارة شمسية)...'
                        : 'Add a personal item to pack...'
                    }
                    className="flex-1 rounded-xl bg-slate-900/90 border border-slate-700 px-3.5 py-2 text-xs text-white focus:border-amber-400 focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="rounded-xl bg-amber-400 hover:bg-amber-300 px-4 py-2 text-xs font-black text-slate-950"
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
                      className={`flex items-center gap-3 rounded-2xl p-3.5 text-start border transition-all ${
                        item.checked
                          ? 'bg-amber-400/12 border-amber-400/45 text-slate-300'
                          : 'bg-slate-900/70 border-slate-800 text-white hover:border-slate-600'
                      }`}
                    >
                      <CheckCircle2
                        className={`h-5 w-5 shrink-0 transition-colors ${
                          item.checked ? 'text-amber-400' : 'text-slate-600'
                        }`}
                      />
                      <span
                        className={`text-xs font-semibold ${
                          item.checked ? 'line-through opacity-70' : ''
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
