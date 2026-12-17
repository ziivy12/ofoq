import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Compass, Flame, Globe2, Plane, SlidersHorizontal, Sparkles } from 'lucide-react';
import { AIRPORT_MAP } from '../data/airports';
import type { CurrencyCode, Language } from '../types/travel';
import { formatDuration, formatMoney } from '../utils/currency';
import { Globe3D } from './LazyGlobe';
import { TiltCard3D } from './TiltCard3D';

export interface ExploreDealItem {
  destinationCode: string;
  cheapestRoundTripSar: number;
  directAvailable: boolean;
  flightTimeMin: number;
  distanceKm: number;
  discountPercent: number;
}

interface ExploreDealsSectionProps {
  originCode: string;
  activeDestinationCode: string;
  deals: ExploreDealItem[];
  lang: Language;
  currency: CurrencyCode;
  onSelectForFlights: (destCode: string) => void;
  onSelectForPlan: (destCode: string, ticketPriceSar: number) => void;
  onGlobeFocus: (destCode: string) => void;
}

export const ExploreDealsSection: React.FC<ExploreDealsSectionProps> = ({
  originCode,
  activeDestinationCode,
  deals,
  lang,
  currency,
  onSelectForFlights,
  onSelectForPlan,
  onGlobeFocus,
}) => {
  const [maxBudgetSar, setMaxBudgetSar] = useState<number>(3600);
  const [regionFilter, setRegionFilter] = useState<string>('all');
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});

  const origin = AIRPORT_MAP[originCode];

  const priceMap = useMemo(
    () =>
      Object.fromEntries(deals.map((d) => [d.destinationCode, d.cheapestRoundTripSar])),
    [deals]
  );

  const filteredDeals = useMemo(() => {
    return deals.filter((d) => {
      if (d.cheapestRoundTripSar > maxBudgetSar) return false;
      if (regionFilter !== 'all') {
        const ap = AIRPORT_MAP[d.destinationCode];
        if (!ap) return false;
        if (regionFilter === 'gulf_mena' && ap.region !== 'gulf' && ap.region !== 'mena')
          return false;
        if (regionFilter !== 'gulf_mena' && ap.region !== regionFilter) return false;
      }
      return true;
    });
  }, [deals, maxBudgetSar, regionFilter]);

  const cheapestPrice = useMemo(
    () =>
      filteredDeals.length > 0
        ? Math.min(...filteredDeals.map((d) => d.cheapestRoundTripSar))
        : null,
    [filteredDeals]
  );

  return (
    <section id="explore-deals" className="space-y-6">
      {/* Budget explorer header + globe */}
      <div className="glass-panel rounded-2xl p-4 sm:p-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-5 space-y-4 min-w-0">
            <div className="inline-flex items-center gap-2 rounded-full bg-brand-50 border border-brand-100 px-3 py-1 text-xs font-semibold text-brand-700">
              <Globe2 className="h-3.5 w-3.5" />
              {lang === 'ar' ? 'استكشف الوجهات' : 'Explore'}
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold text-ink leading-tight">
              {lang === 'ar'
                ? `إلى أين يمكنك السفر من ${origin?.cityAr} الآن؟`
                : `Where can you fly from ${origin?.cityEn} right now?`}
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              {lang === 'ar'
                ? 'حدّد ميزانيتك لتذكرة الذهاب والعودة لترى الوجهات المتاحة ضمنها، ثم اختر مدينة لعرض أرخص الرحلات أو لتخطيط رحلتك.'
                : 'Set your round-trip budget to see which destinations fit, then pick a city to compare fares or plan your trip.'}
            </p>

            {/* Budget slider */}
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold">
                <span className="text-slate-600 flex items-center gap-1.5 min-w-0">
                  <SlidersHorizontal className="h-3.5 w-3.5 text-brand-600 shrink-0" />
                  {lang === 'ar' ? 'أقصى ميزانية لتذكرة الذهاب والعودة' : 'Max round-trip budget'}
                </span>
                <span className="font-latin text-base font-bold text-ink">
                  {formatMoney(maxBudgetSar, currency, lang)}
                </span>
              </div>
              <input
                type="range"
                min={700}
                max={4800}
                step={100}
                value={maxBudgetSar}
                onChange={(e) => setMaxBudgetSar(Number(e.target.value))}
                className="w-full ofoq-range"
              />
              <div className="flex justify-between gap-2 text-xs text-slate-500 font-latin">
                <span>{formatMoney(700, currency, lang)}</span>
                <span className="text-brand-700 font-semibold text-center">
                  {filteredDeals.length}{' '}
                  {lang === 'ar' ? 'وجهة ضمن ميزانيتك' : 'destinations in budget'}
                </span>
                <span>{formatMoney(4800, currency, lang)}</span>
              </div>
            </div>

            {/* Region filter pills */}
            <div className="flex flex-wrap gap-2">
              {[
                { id: 'all', ar: 'كل العالم', en: 'Worldwide' },
                { id: 'gulf_mena', ar: 'الخليج والعرب', en: 'GCC & MENA' },
                { id: 'europe', ar: 'أوروبا', en: 'Europe' },
                { id: 'asia', ar: 'آسيا', en: 'Asia' },
                { id: 'islands', ar: 'جزر وشواطئ', en: 'Islands' },
              ].map((reg) => (
                <button
                  key={reg.id}
                  type="button"
                  onClick={() => setRegionFilter(reg.id)}
                  className={`rounded-full px-3 py-1.5 text-xs font-semibold border transition-colors ${
                    regionFilter === reg.id
                      ? 'bg-brand-50 border-brand-600 text-brand-700'
                      : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  {lang === 'ar' ? reg.ar : reg.en}
                </button>
              ))}
            </div>
          </div>

          <div className="lg:col-span-7 h-[300px] sm:h-[400px] rounded-xl overflow-hidden bg-slate-50 border border-slate-200 min-w-0">
            <Globe3D
              originCode={originCode}
              destinationCode={activeDestinationCode}
              onSelectDestination={(code) => onGlobeFocus(code)}
              lang={lang}
              currency={currency}
              explorePrices={priceMap}
              maxBudgetSar={maxBudgetSar}
              mode="explorer"
            />
          </div>
        </div>
      </div>

      {/* Destination deals grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredDeals.map((deal, idx) => {
          const ap = AIRPORT_MAP[deal.destinationCode];
          if (!ap) return null;
          const isCheapest = cheapestPrice !== null && deal.cheapestRoundTripSar === cheapestPrice;
          return (
            <motion.div
              key={deal.destinationCode}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25, delay: Math.min(idx * 0.03, 0.2) }}
            >
              <TiltCard3D maxTilt={2} className="rounded-xl h-full">
                <div className="h-full rounded-xl bg-white border border-slate-200 shadow-[var(--shadow-card)] hover:shadow-[var(--shadow-raised)] hover:border-slate-300 overflow-hidden transition-all flex flex-col">
                  {/* Cover image */}
                  <div className="relative h-40 overflow-hidden bg-slate-100">
                    {!brokenImages[ap.code] && (
                      <img
                        src={ap.imageUrl}
                        alt={ap.cityEn}
                        onError={() =>
                          setBrokenImages((prev) => ({ ...prev, [ap.code]: true }))
                        }
                        className="w-full h-full object-cover transition-transform duration-500 hover:scale-105"
                      />
                    )}

                    {/* Badges */}
                    <div className="absolute top-3 inset-x-3 flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-xs font-semibold text-emerald-700 shadow-sm">
                        <Flame className="h-3 w-3" />
                        <span className="font-latin">-{deal.discountPercent}%</span>
                      </span>
                      <span className="rounded-full bg-white/95 px-2.5 py-1 text-xs font-semibold text-ink font-latin shadow-sm truncate">
                        {ap.code} • {formatDuration(deal.flightTimeMin, lang)}
                      </span>
                    </div>
                  </div>

                  {/* Body + actions */}
                  <div className="p-4 space-y-3 flex-1 flex flex-col justify-between">
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <h3 className="text-lg font-bold text-ink truncate">
                            {lang === 'ar' ? ap.cityAr : ap.cityEn}
                          </h3>
                          <p className="text-xs text-slate-500 truncate">
                            {lang === 'ar' ? ap.countryAr : ap.countryEn}
                          </p>
                        </div>
                        <div className="text-end shrink-0">
                          <div className="text-xs text-slate-500">
                            {lang === 'ar' ? 'تبدأ من' : 'From'}
                          </div>
                          <div
                            className={`font-latin text-lg font-bold ${
                              isCheapest ? 'text-accent-600' : 'text-ink'
                            }`}
                          >
                            {formatMoney(deal.cheapestRoundTripSar, currency, lang)}
                          </div>
                        </div>
                      </div>
                      <p className="text-sm text-slate-600 line-clamp-2 leading-relaxed">
                        {lang === 'ar' ? ap.taglineAr : ap.taglineEn}
                      </p>
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="rounded-md bg-brand-50 border border-brand-100 px-2 py-0.5 text-brand-700 font-medium">
                          {deal.directAvailable
                            ? lang === 'ar'
                              ? 'رحلات مباشرة'
                              : 'Direct available'
                            : lang === 'ar'
                            ? 'توقف واحد'
                            : '1 stop'}
                        </span>
                        <span className="rounded-md bg-slate-50 border border-slate-200 px-2 py-0.5 text-slate-600">
                          {lang === 'ar' ? `أفضل وقت: ${ap.bestMonthsAr}` : `Best: ${ap.bestMonthsEn}`}
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => onSelectForFlights(ap.code)}
                        className="btn-primary rounded-lg py-2 px-3 text-xs min-w-0"
                      >
                        <Plane className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">{lang === 'ar' ? 'عرض الرحلات' : 'View flights'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onSelectForPlan(ap.code, deal.cheapestRoundTripSar)}
                        className="btn-secondary rounded-lg py-2 px-3 text-xs min-w-0"
                      >
                        <Compass className="h-3.5 w-3.5 text-brand-600 shrink-0" />
                        <span className="truncate">{lang === 'ar' ? 'خطّط الرحلة' : 'Plan trip'}</span>
                      </button>
                    </div>
                  </div>
                </div>
              </TiltCard3D>
            </motion.div>
          );
        })}
      </div>

      {filteredDeals.length === 0 && (
        <div className="glass-card rounded-xl p-8 text-center space-y-2">
          <Sparkles className="h-7 w-7 text-brand-600 mx-auto" />
          <p className="text-sm font-semibold text-ink">
            {lang === 'ar'
              ? 'لا توجد وجهات ضمن هذه الميزانية. جرّب رفع الحد الأقصى.'
              : 'No destinations fit this budget. Try raising the maximum.'}
          </p>
        </div>
      )}
    </section>
  );
};
