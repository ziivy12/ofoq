import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  BellPlus,
  Check,
  Clock,
  Compass,
  Filter,
  Flame,
  Luggage,
  Plane,
  SlidersHorizontal,
  Sparkles,
  TrendingDown,
  Wifi,
  Zap,
} from 'lucide-react';
import { AIRPORT_MAP } from '../data/airports';
import type {
  CurrencyCode,
  DatePricePoint,
  FlightOffer,
  Language,
  SearchParams,
} from '../types/travel';
import { formatDuration, formatMoney } from '../utils/currency';

interface FlightResultsSectionProps {
  params: SearchParams;
  offers: FlightOffer[];
  datePrices: DatePricePoint[];
  aiBuyAdvice: {
    action: 'buy_now' | 'wait';
    percentDiff: number;
    headlineAr: string;
    headlineEn: string;
    detailAr: string;
    detailEn: string;
  };
  isScanning: boolean;
  lang: Language;
  currency: CurrencyCode;
  onSelectDate: (isoDate: string) => void;
  onInspectOffer: (offer: FlightOffer) => void;
  onPlanWithOffer: (offer: FlightOffer) => void;
  onCreateAlert: (targetSar: number, currentSar: number) => void;
}

type SortMode = 'cheapest' | 'best' | 'fastest';

export const FlightResultsSection: React.FC<FlightResultsSectionProps> = ({
  params,
  offers,
  datePrices,
  aiBuyAdvice,
  isScanning,
  lang,
  currency,
  onSelectDate,
  onInspectOffer,
  onPlanWithOffer,
  onCreateAlert,
}) => {
  const [sortBy, setSortBy] = useState<SortMode>('cheapest');
  const [stopsFilter, setStopsFilter] = useState<'all' | 'direct' | 'one'>('all');
  const [baggageOnly, setBaggageOnly] = useState(false);
  const [selectedAirlines, setSelectedAirlines] = useState<string[]>([]);
  const [maxPriceLimit, setMaxPriceLimit] = useState<number | null>(null);
  const [alertSaved, setAlertSaved] = useState(false);
  const [showMobileFilters, setShowMobileFilters] = useState(false);

  const origin = AIRPORT_MAP[params.originCode];
  const dest = AIRPORT_MAP[params.destinationCode];

  const priceBounds = useMemo(() => {
    if (offers.length === 0) return { min: 300, max: 5000 };
    const prices = offers.map((o) => o.cheapestPriceSar);
    return { min: Math.min(...prices), max: Math.max(...prices) };
  }, [offers]);

  const effectiveMaxPrice = maxPriceLimit ?? priceBounds.max;

  const uniqueAirlines = useMemo(() => {
    const map = new Map<string, { code: string; nameAr: string; nameEn: string; minSar: number; color: string }>();
    offers.forEach((o) => {
      const existing = map.get(o.airline.code);
      if (!existing || o.cheapestPriceSar < existing.minSar) {
        map.set(o.airline.code, {
          code: o.airline.code,
          nameAr: o.airline.nameAr,
          nameEn: o.airline.nameEn,
          minSar: o.cheapestPriceSar,
          color: o.airline.primaryColor,
        });
      }
    });
    return Array.from(map.values()).sort((a, b) => a.minSar - b.minSar);
  }, [offers]);

  const filteredOffers = useMemo(() => {
    const list = offers.filter((o) => {
      if (stopsFilter === 'direct' && o.outbound.stops !== 0) return false;
      if (stopsFilter === 'one' && o.outbound.stops > 1) return false;
      if (baggageOnly && o.baggageKg === 0) return false;
      if (selectedAirlines.length > 0 && !selectedAirlines.includes(o.airline.code)) return false;
      if (o.cheapestPriceSar > effectiveMaxPrice) return false;
      return true;
    });

    if (sortBy === 'cheapest') {
      list.sort((a, b) => a.cheapestPriceSar - b.cheapestPriceSar);
    } else if (sortBy === 'fastest') {
      list.sort((a, b) => a.outbound.durationMinutes - b.outbound.durationMinutes);
    } else {
      list.sort((a, b) => b.score - a.score);
    }
    return list;
  }, [offers, stopsFilter, baggageOnly, selectedAirlines, effectiveMaxPrice, sortBy]);

  const summaryStats = useMemo(() => {
    const cheapest = [...offers].sort((a, b) => a.cheapestPriceSar - b.cheapestPriceSar)[0];
    const fastest = [...offers].sort(
      (a, b) => a.outbound.durationMinutes - b.outbound.durationMinutes
    )[0];
    const best = [...offers].sort((a, b) => b.score - a.score)[0];
    return { cheapest, fastest, best };
  }, [offers]);

  const toggleAirline = (code: string) => {
    setSelectedAirlines((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]
    );
  };

  const maxDatePrice = Math.max(...datePrices.map((d) => d.priceSar), 1);

  return (
    <section id="flights-results" className="space-y-5">
      {/* Scanning Progress Bar */}
      <AnimatePresence>
        {isScanning && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <div className="glass-card rounded-2xl p-4 border-emerald-400/40">
              <div className="flex items-center justify-between text-xs font-bold text-emerald-300 mb-2">
                <span className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 animate-spin" />
                  {lang === 'ar'
                    ? 'جاري مسح ومقارنة الأسعار عبر 12 شركة طيران و6 مواقع حجز...'
                    : 'Scanning & comparing live fares across 12 airlines & 6 booking partners...'}
                </span>
                <span className="font-latin">LIVE</span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                <motion.div
                  initial={{ width: '10%' }}
                  animate={{ width: '100%' }}
                  transition={{ duration: 0.65, ease: 'easeOut' }}
                  className="h-full bg-gradient-to-r from-emerald-400 via-teal-300 to-sky-400"
                />
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* AI Price Insight Banner + Price Alert Button */}
      <div className="glass-card rounded-2xl p-4 sm:p-5 border-emerald-500/25 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-300">
            <TrendingDown className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="rounded-full bg-emerald-400/20 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300">
                {lang === 'ar' ? 'مؤشر توقيت الحجز' : 'Fare Trend'}
              </span>
              <h3 className="text-sm sm:text-base font-extrabold text-white">
                {lang === 'ar' ? aiBuyAdvice.headlineAr : aiBuyAdvice.headlineEn}
              </h3>
            </div>
            <p className="mt-1 text-xs text-slate-400">
              {lang === 'ar' ? aiBuyAdvice.detailAr : aiBuyAdvice.detailEn}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            const current = priceBounds.min;
            onCreateAlert(Math.round(current * 0.9), current);
            setAlertSaved(true);
            setTimeout(() => setAlertSaved(false), 3000);
          }}
          className={`shrink-0 inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold border transition-all ${
            alertSaved
              ? 'bg-emerald-500/25 border-emerald-400 text-emerald-200'
              : 'bg-slate-900/80 border-slate-700 hover:border-amber-400/60 text-amber-200 hover:bg-amber-400/10'
          }`}
        >
          {alertSaved ? <Check className="h-4 w-4" /> : <BellPlus className="h-4 w-4" />}
          <span>
            {alertSaved
              ? lang === 'ar'
                ? 'تم تفعيل تنبيه انخفاض السعر!'
                : 'Price Drop Alert Active!'
              : lang === 'ar'
              ? 'فعّل تنبيه انخفاض السعر'
              : 'Track Price Drops'}
          </span>
        </button>
      </div>

      {/* Flexible 15-Day Cheapest Dates Price Bar Chart */}
      <div className="glass-card rounded-2xl p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3.5">
          <div>
            <h4 className="text-sm font-extrabold text-white flex items-center gap-2">
              <Flame className="h-4 w-4 text-emerald-400" />
              {lang === 'ar'
                ? `تقويم أرخص الأيام: ${origin?.cityAr} ← ${dest?.cityAr}`
                : `Flexible Cheapest Days: ${origin?.cityEn} → ${dest?.cityEn}`}
            </h4>
            <p className="text-[11px] text-slate-400 mt-0.5">
              {lang === 'ar'
                ? 'اضغط على أي يوم أخضر للحصول على أرخص تذكرة فوراً'
                : 'Click any green bar to lock in the cheapest travel day instantly'}
            </p>
          </div>
          <div className="flex items-center gap-3 text-[11px] text-slate-400">
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
              {lang === 'ar' ? 'الأرخص' : 'Cheapest'}
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-sky-400" />
              {lang === 'ar' ? 'متوسط' : 'Average'}
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-rose-400/80" />
              {lang === 'ar' ? 'مرتفع' : 'Peak'}
            </span>
          </div>
        </div>

        <div className="flex items-end gap-1.5 sm:gap-2 overflow-x-auto pb-1 pt-2">
          {datePrices.map((pt) => {
            const isSelected = pt.date === params.departDate;
            const barPct = Math.max(26, Math.round((pt.priceSar / maxDatePrice) * 100));
            const barColor =
              pt.level === 'cheap'
                ? 'from-emerald-400 to-teal-500'
                : pt.level === 'mid'
                ? 'from-sky-400 to-blue-500'
                : 'from-rose-400 to-orange-500';
            return (
              <button
                key={pt.date}
                type="button"
                onClick={() => onSelectDate(pt.date)}
                className={`group flex-1 min-w-[60px] flex flex-col items-center rounded-xl p-1.5 transition-all border ${
                  isSelected
                    ? 'bg-emerald-500/15 border-emerald-400 shadow-[0_0_20px_-6px_rgba(16,185,129,0.6)]'
                    : 'bg-slate-900/50 border-transparent hover:border-slate-700 hover:bg-slate-800/60'
                }`}
              >
                <span
                  className={`font-latin text-[10px] font-bold mb-1.5 ${
                    pt.level === 'cheap'
                      ? 'text-emerald-300'
                      : isSelected
                      ? 'text-white'
                      : 'text-slate-300'
                  }`}
                >
                  {formatMoney(pt.priceSar, currency, lang)}
                </span>
                <div className="h-14 w-full flex items-end justify-center px-1.5">
                  <motion.div
                    initial={{ height: 0 }}
                    animate={{ height: `${barPct}%` }}
                    transition={{ duration: 0.4 }}
                    className={`w-full max-w-[26px] rounded-t-md bg-gradient-to-t ${barColor} ${
                      isSelected ? 'opacity-100' : 'opacity-70 group-hover:opacity-100'
                    }`}
                  />
                </div>
                <span className="mt-1.5 text-[10px] font-bold text-slate-200">
                  {lang === 'ar' ? pt.dayShortAr : pt.dayShortEn}
                </span>
                <span className="text-[10px] text-slate-400 font-latin">
                  {pt.dayNum} {lang === 'ar' ? pt.monthShortAr : pt.monthShortEn}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Split: Filters Sidebar + Results List */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Mobile Filter Toggle */}
        <div className="lg:hidden">
          <button
            type="button"
            onClick={() => setShowMobileFilters((s) => !s)}
            className="w-full glass-card rounded-2xl px-4 py-3 text-xs font-bold text-white flex items-center justify-between"
          >
            <span className="flex items-center gap-2">
              <SlidersHorizontal className="h-4 w-4 text-emerald-400" />
              {lang === 'ar' ? 'تصفية النتائج' : 'Filter Flights'}
            </span>
            <span className="text-emerald-300 font-latin">
              {filteredOffers.length} / {offers.length}
            </span>
          </button>
        </div>

        {/* Filters Sidebar */}
        <aside
          className={`lg:col-span-3 space-y-4 ${showMobileFilters ? 'block' : 'hidden lg:block'}`}
        >
          <div className="glass-card rounded-2xl p-4 space-y-5 sticky top-20">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-extrabold text-white flex items-center gap-2">
                <Filter className="h-4 w-4 text-emerald-400" />
                {lang === 'ar' ? 'تصفية ذكية' : 'Smart Filters'}
              </h4>
              <button
                type="button"
                onClick={() => {
                  setStopsFilter('all');
                  setBaggageOnly(false);
                  setSelectedAirlines([]);
                  setMaxPriceLimit(null);
                }}
                className="text-[11px] font-semibold text-emerald-400 hover:underline"
              >
                {lang === 'ar' ? 'إعادة ضبط' : 'Reset'}
              </button>
            </div>

            {/* Stops */}
            <div className="space-y-2">
              <div className="text-xs font-bold text-slate-300">
                {lang === 'ar' ? 'محطات التوقف' : 'Stops'}
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: 'all', ar: 'الكل', en: 'Any' },
                    { id: 'direct', ar: 'مباشر', en: 'Direct' },
                    { id: 'one', ar: 'توقف ≤ 1', en: '≤ 1 Stop' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setStopsFilter(opt.id)}
                    className={`rounded-xl py-2 text-[11px] font-bold border transition-all ${
                      stopsFilter === opt.id
                        ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                        : 'bg-slate-900/70 border-slate-800 text-slate-300 hover:border-slate-600'
                    }`}
                  >
                    {lang === 'ar' ? opt.ar : opt.en}
                  </button>
                ))}
              </div>
            </div>

            {/* Price Range */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-300">
                  {lang === 'ar' ? 'أقصى سعر للتذكرة' : 'Max Fare'}
                </span>
                <span className="font-latin font-extrabold text-emerald-300">
                  {formatMoney(effectiveMaxPrice, currency, lang)}
                </span>
              </div>
              <input
                type="range"
                min={priceBounds.min}
                max={priceBounds.max}
                step={25}
                value={effectiveMaxPrice}
                onChange={(e) => setMaxPriceLimit(Number(e.target.value))}
                className="w-full ofoq-range"
              />
              <div className="flex justify-between text-[10px] text-slate-500 font-latin">
                <span>{formatMoney(priceBounds.min, currency, lang)}</span>
                <span>{formatMoney(priceBounds.max, currency, lang)}</span>
              </div>
            </div>

            {/* Checked Baggage Toggle */}
            <label className="flex items-center justify-between rounded-xl bg-slate-900/70 border border-slate-800 p-3 cursor-pointer">
              <span className="flex items-center gap-2 text-xs font-bold text-slate-200">
                <Luggage className="h-4 w-4 text-emerald-400" />
                {lang === 'ar' ? 'شامل شحن الحقائب' : 'Checked Bag Included'}
              </span>
              <input
                type="checkbox"
                checked={baggageOnly}
                onChange={(e) => setBaggageOnly(e.target.checked)}
                className="h-4 w-4 accent-emerald-400 rounded"
              />
            </label>

            {/* Airlines List */}
            <div className="space-y-2">
              <div className="text-xs font-bold text-slate-300">
                {lang === 'ar' ? 'شركات الطيران' : 'Airlines'}
              </div>
              <div className="space-y-1.5 max-h-56 overflow-y-auto pe-1">
                {uniqueAirlines.map((al) => {
                  const checked = selectedAirlines.includes(al.code);
                  return (
                    <button
                      key={al.code}
                      type="button"
                      onClick={() => toggleAirline(al.code)}
                      className={`w-full flex items-center justify-between rounded-xl px-2.5 py-2 text-xs border transition-all ${
                        checked
                          ? 'bg-emerald-500/15 border-emerald-400/60 text-white'
                          : 'bg-slate-900/50 border-slate-800/80 text-slate-300 hover:border-slate-700'
                      }`}
                    >
                      <span className="flex items-center gap-2 truncate">
                        <span
                          className="h-2.5 w-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: al.color }}
                        />
                        <span className="truncate font-semibold">
                          {lang === 'ar' ? al.nameAr : al.nameEn}
                        </span>
                      </span>
                      <span className="font-latin text-[11px] text-emerald-300 shrink-0 ms-2">
                        {formatMoney(al.minSar, currency, lang)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </aside>

        {/* Results Column */}
        <div className="lg:col-span-9 space-y-4">
          {/* Wego-Style Sort Summary Cards (Cheapest / Best Value / Fastest) */}
          <div className="grid grid-cols-3 gap-2.5">
            {(
              [
                {
                  id: 'cheapest' as SortMode,
                  titleAr: 'الأرخص',
                  titleEn: 'Cheapest',
                  icon: Sparkles,
                  priceSar: summaryStats.cheapest?.cheapestPriceSar,
                  sub: summaryStats.cheapest
                    ? formatDuration(summaryStats.cheapest.outbound.durationMinutes, lang)
                    : '',
                },
                {
                  id: 'best' as SortMode,
                  titleAr: 'الأفضل قيمة',
                  titleEn: 'Best Value',
                  icon: Zap,
                  priceSar: summaryStats.best?.cheapestPriceSar,
                  sub: summaryStats.best
                    ? `${summaryStats.best.score}/100`
                    : '',
                },
                {
                  id: 'fastest' as SortMode,
                  titleAr: 'الأسرع',
                  titleEn: 'Fastest',
                  icon: Clock,
                  priceSar: summaryStats.fastest?.cheapestPriceSar,
                  sub: summaryStats.fastest
                    ? formatDuration(summaryStats.fastest.outbound.durationMinutes, lang)
                    : '',
                },
              ]
            ).map((tab) => {
              const Icon = tab.icon;
              const active = sortBy === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSortBy(tab.id)}
                  className={`rounded-2xl p-3 sm:p-3.5 text-start border transition-all ${
                    active
                      ? 'bg-gradient-to-br from-emerald-500/20 to-sky-500/10 border-emerald-400/70 shadow-[0_10px_30px_-12px_rgba(16,185,129,0.5)]'
                      : 'glass-card hover:border-slate-600'
                  }`}
                >
                  <div className="flex items-center gap-1.5 text-xs font-bold text-slate-200">
                    <Icon className={`h-3.5 w-3.5 ${active ? 'text-emerald-300' : 'text-slate-400'}`} />
                    <span>{lang === 'ar' ? tab.titleAr : tab.titleEn}</span>
                  </div>
                  {tab.priceSar && (
                    <div className="mt-1 font-latin text-sm sm:text-lg font-black text-white">
                      {formatMoney(tab.priceSar, currency, lang)}
                    </div>
                  )}
                  <div className="text-[11px] text-slate-400 font-latin">{tab.sub}</div>
                </button>
              );
            })}
          </div>

          {/* Flight Offer Cards */}
          {filteredOffers.length === 0 ? (
            <div className="glass-card rounded-3xl p-10 text-center space-y-3">
              <Plane className="h-10 w-10 text-slate-500 mx-auto" />
              <h4 className="text-base font-bold text-white">
                {lang === 'ar'
                  ? 'لا توجد رحلات مطابقة للفلتر الحالي'
                  : 'No flights match your current filters'}
              </h4>
              <button
                type="button"
                onClick={() => {
                  setStopsFilter('all');
                  setBaggageOnly(false);
                  setSelectedAirlines([]);
                  setMaxPriceLimit(null);
                }}
                className="rounded-xl bg-emerald-500 px-5 py-2 text-xs font-extrabold text-slate-950"
              >
                {lang === 'ar' ? 'عرض جميع الرحلات' : 'Show All Flights'}
              </button>
            </div>
          ) : (
            <div className="space-y-3.5">
              {filteredOffers.map((offer, idx) => (
                <motion.article
                  key={offer.id}
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3, delay: Math.min(idx * 0.045, 0.35) }}
                  className="glass-card glass-card-hover rounded-3xl p-4 sm:p-5 relative overflow-hidden"
                >
                  {/* Top Badge Ribbon */}
                  {offer.badge && (
                    <div className="mb-3 flex items-center justify-between flex-wrap gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-black ${
                          offer.badge === 'cheapest'
                            ? 'bg-emerald-400 text-slate-950'
                            : offer.badge === 'fastest'
                            ? 'bg-sky-400 text-slate-950'
                            : 'bg-amber-400 text-slate-950'
                        }`}
                      >
                        <Sparkles className="h-3 w-3" />
                        {offer.badge === 'cheapest'
                          ? lang === 'ar'
                            ? 'أرخص تذكرة مضمونة'
                            : 'Cheapest Guaranteed'
                          : offer.badge === 'fastest'
                          ? lang === 'ar'
                            ? 'أسرع رحلة'
                            : 'Fastest Route'
                          : lang === 'ar'
                          ? 'الأفضل قيمة وتقييماً'
                          : 'Best Overall Value'}
                      </span>

                      <span className="text-[11px] font-semibold text-emerald-300">
                        {lang === 'ar'
                          ? `توفير ${formatMoney(offer.savingsSar, currency, lang)} مقارنة بمتوسط السوق`
                          : `Save ${formatMoney(offer.savingsSar, currency, lang)} vs avg fare`}
                      </span>
                    </div>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
                    {/* Airline + Legs */}
                    <div className="md:col-span-8 space-y-3.5">
                      {/* Outbound Leg */}
                      <div className="flex items-center gap-3 sm:gap-4">
                        <div
                          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl font-latin font-black text-white shadow-lg text-sm"
                          style={{
                            background: `linear-gradient(135deg, ${offer.airline.primaryColor}, ${offer.airline.secondaryColor})`,
                          }}
                        >
                          {offer.airline.code}
                        </div>

                        <div className="flex-1 grid grid-cols-3 items-center gap-2">
                          <div>
                            <div className="font-latin text-lg sm:text-xl font-black text-white">
                              {offer.outbound.departureTime}
                            </div>
                            <div className="font-latin text-xs font-bold text-slate-400">
                              {offer.outbound.originCode}
                            </div>
                          </div>

                          <div className="text-center">
                            <div className="text-[11px] font-semibold text-slate-300">
                              {formatDuration(offer.outbound.durationMinutes, lang)}
                            </div>
                            <div className="my-1 flex items-center gap-1">
                              <span className="h-1.5 w-1.5 rounded-full bg-slate-500" />
                              <div className="h-[2px] flex-1 bg-gradient-to-r from-slate-600 via-emerald-400 to-slate-600 relative">
                                {offer.outbound.stops > 0 && (
                                  <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 h-2 w-2 rounded-full bg-amber-400 ring-2 ring-slate-950" />
                                )}
                              </div>
                              <Plane className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                            </div>
                            <div
                              className={`text-[11px] font-bold ${
                                offer.outbound.stops === 0 ? 'text-emerald-400' : 'text-amber-300'
                              }`}
                            >
                              {offer.outbound.stops === 0
                                ? lang === 'ar'
                                  ? 'مباشر'
                                  : 'Direct'
                                : lang === 'ar'
                                ? `توقف واحد • ${offer.outbound.layoverCode}`
                                : `1 stop • ${offer.outbound.layoverCode}`}
                            </div>
                          </div>

                          <div className="text-end">
                            <div className="font-latin text-lg sm:text-xl font-black text-white">
                              {offer.outbound.arrivalTime}
                              {offer.outbound.nextDayArrival && (
                                <sup className="text-[10px] text-rose-400 ms-0.5">+1</sup>
                              )}
                            </div>
                            <div className="font-latin text-xs font-bold text-slate-400">
                              {offer.outbound.destinationCode}
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Return Leg (if roundtrip) */}
                      {offer.inbound && (
                        <div className="flex items-center gap-3 sm:gap-4 pt-2.5 border-t border-slate-800/80">
                          <div className="w-12 text-center text-[10px] font-bold text-sky-400 shrink-0">
                            {lang === 'ar' ? 'العودة' : 'RETURN'}
                          </div>
                          <div className="flex-1 grid grid-cols-3 items-center gap-2 text-slate-300">
                            <div>
                              <span className="font-latin text-sm font-bold text-white">
                                {offer.inbound.departureTime}
                              </span>
                              <span className="font-latin text-[11px] text-slate-400 ms-1.5">
                                {offer.inbound.originCode}
                              </span>
                            </div>
                            <div className="text-center text-[11px] text-slate-400">
                              {formatDuration(offer.inbound.durationMinutes, lang)} •{' '}
                              <span className={offer.inbound.stops === 0 ? 'text-emerald-400' : 'text-amber-300'}>
                                {offer.inbound.stops === 0
                                  ? lang === 'ar'
                                    ? 'مباشر'
                                    : 'Direct'
                                  : lang === 'ar'
                                  ? `توقف (${offer.inbound.layoverCode})`
                                  : `1 stop`}
                              </span>
                            </div>
                            <div className="text-end">
                              <span className="font-latin text-sm font-bold text-white">
                                {offer.inbound.arrivalTime}
                              </span>
                              <span className="font-latin text-[11px] text-slate-400 ms-1.5">
                                {offer.inbound.destinationCode}
                              </span>
                            </div>
                          </div>
                        </div>
                      )}

                      {/* Meta Perks + Wego Mini Provider Strip */}
                      <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px] text-slate-400">
                        <span className="font-bold text-slate-200">
                          {lang === 'ar' ? offer.airline.nameAr : offer.airline.nameEn}
                        </span>
                        <span>•</span>
                        <span className="font-latin">{offer.outbound.aircraft}</span>
                        <span>•</span>
                        <span className="inline-flex items-center gap-1 text-emerald-300">
                          <Luggage className="h-3 w-3" />
                          {offer.baggageKg > 0
                            ? `${offer.baggageKg}kg`
                            : lang === 'ar'
                            ? 'حقيبة يد فقط'
                            : 'Cabin only'}
                        </span>
                        {offer.hasWifi && (
                          <span className="inline-flex items-center gap-1 text-sky-300">
                            <Wifi className="h-3 w-3" /> Wi-Fi
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Right Price & Wego Comparison CTA Column */}
                    <div className="md:col-span-4 md:border-s border-slate-800/80 md:ps-4 flex flex-col justify-between gap-3">
                      <div className="flex md:flex-col items-baseline md:items-end justify-between">
                        <div className="text-[11px] text-slate-400">
                          {lang === 'ar'
                            ? `أرخص سعر عبر ${offer.providers[0].provider.nameAr}`
                            : `Lowest via ${offer.providers[0].provider.nameEn}`}
                        </div>
                        <div className="text-end">
                          <span className="font-latin text-xs text-slate-500 line-through me-2">
                            {formatMoney(offer.avgMarketPriceSar, currency, lang)}
                          </span>
                          <span className="font-latin text-2xl font-black text-gradient-aurora">
                            {formatMoney(offer.cheapestPriceSar, currency, lang)}
                          </span>
                        </div>
                        {params.passengers > 1 && (
                          <div className="text-[11px] text-slate-400 font-latin">
                            {lang === 'ar' ? 'الإجمالي:' : 'Total:'}{' '}
                            {formatMoney(offer.cheapestPriceSar * params.passengers, currency, lang)}
                          </div>
                        )}
                      </div>

                      {/* Mini Wego Provider Preview Pills */}
                      <div className="flex flex-wrap gap-1 justify-end">
                        {offer.providers.slice(0, 3).map((q, pIdx) => (
                          <span
                            key={q.provider.id}
                            className={`rounded-lg px-2 py-0.5 text-[10px] font-semibold border ${
                              pIdx === 0
                                ? 'bg-emerald-500/15 border-emerald-400/50 text-emerald-300'
                                : 'bg-slate-900/70 border-slate-800 text-slate-400'
                            }`}
                          >
                            {lang === 'ar' ? q.provider.nameAr : q.provider.nameEn}:{' '}
                            <span className="font-latin">{formatMoney(q.priceSar, currency, lang)}</span>
                          </span>
                        ))}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-1 gap-2">
                        <button
                          type="button"
                          onClick={() => onInspectOffer(offer)}
                          className="w-full rounded-xl bg-gradient-to-r from-emerald-400 to-teal-400 hover:brightness-110 py-2.5 px-4 text-xs font-black text-slate-950 shadow-lg shadow-emerald-500/20 transition-all"
                        >
                          {lang === 'ar'
                            ? `قارن ${offer.providers.length} مواقع واحجز`
                            : `Compare ${offer.providers.length} Sites & Book`}
                        </button>
                        <button
                          type="button"
                          onClick={() => onPlanWithOffer(offer)}
                          className="w-full rounded-xl bg-slate-900/90 hover:bg-sky-500/15 border border-slate-700 hover:border-sky-400/60 py-2 px-3 text-xs font-bold text-sky-200 flex items-center justify-center gap-1.5 transition-all"
                        >
                          <Compass className="h-3.5 w-3.5 text-sky-400" />
                          <span>
                            {lang === 'ar' ? 'خطّط الرحلة من أ إلى ي' : 'Plan Full A-Z Trip'}
                          </span>
                        </button>
                      </div>
                    </div>
                  </div>
                </motion.article>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
