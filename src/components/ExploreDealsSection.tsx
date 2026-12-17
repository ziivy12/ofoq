import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Compass, Flame, Globe2, Plane, SlidersHorizontal, Sparkles } from 'lucide-react';
import { AIRPORT_MAP } from '../data/airports';
import type { CurrencyCode, Language } from '../types/travel';
import { formatDuration, formatMoney } from '../utils/currency';
import { Globe3D } from './Globe3D';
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

  return (
    <section id="explore-deals" className="space-y-6">
      {/* Interactive 3D Budget Explorer Header + Globe */}
      <div className="glass-panel rounded-3xl p-5 sm:p-6 border-emerald-400/20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-5 space-y-4">
            <div className="inline-flex items-center gap-2 rounded-full bg-amber-400/15 border border-amber-400/35 px-3 py-1 text-xs font-bold text-amber-300">
              <Globe2 className="h-3.5 w-3.5" />
              {lang === 'ar'
                ? 'خريطة 3D لاستكشاف أرخص الوجهات حسب ميزانيتك'
                : '3D Budget Explorer Map'}
            </div>
            <h2 className="text-2xl sm:text-3xl font-black text-white leading-tight">
              {lang === 'ar'
                ? `إلى أين يمكنك السفر من ${origin?.cityAr} الآن؟`
                : `Where can you fly from ${origin?.cityEn} right now?`}
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              {lang === 'ar'
                ? 'حرّك شريط الميزانية لتضيء الكرة الأرضية ثلاثية الأبعاد بالوجهات المتاحة بسعر أقل من ميزانيتك، واضغط على أي مدينة لرؤية أرخص تذاكرها أو تخطيط رحلتها بالكامل!'
                : 'Slide your max flight budget to illuminate every reachable city on the 3D globe, then jump straight into cheapest fares or an A-to-Z trip plan!'}
            </p>

            {/* Budget Slider */}
            <div className="rounded-2xl bg-slate-900/80 border border-slate-700/70 p-4 space-y-2.5">
              <div className="flex items-center justify-between text-xs font-bold">
                <span className="text-slate-300 flex items-center gap-1.5">
                  <SlidersHorizontal className="h-3.5 w-3.5 text-emerald-400" />
                  {lang === 'ar' ? 'أقصى ميزانية لتذكرة الذهاب والعودة' : 'Max Round-Trip Ticket Budget'}
                </span>
                <span className="font-latin text-base font-black text-emerald-300">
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
              <div className="flex justify-between text-[11px] text-slate-400 font-latin">
                <span>{formatMoney(700, currency, lang)}</span>
                <span className="text-emerald-300 font-bold">
                  {filteredDeals.length}{' '}
                  {lang === 'ar' ? 'وجهة ضمن ميزانيتك' : 'destinations in budget'}
                </span>
                <span>{formatMoney(4800, currency, lang)}</span>
              </div>
            </div>

            {/* Region Filter Pills */}
            <div className="flex flex-wrap gap-1.5">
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
                  className={`rounded-full px-3 py-1.5 text-xs font-bold border transition-all ${
                    regionFilter === reg.id
                      ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                      : 'bg-slate-900/70 border-slate-800 text-slate-300 hover:border-slate-600'
                  }`}
                >
                  {lang === 'ar' ? reg.ar : reg.en}
                </button>
              ))}
            </div>
          </div>

          <div className="lg:col-span-7 h-[340px] sm:h-[400px] rounded-3xl overflow-hidden bg-slate-950/60 border border-slate-800/80">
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

      {/* 3D Tilt Destination Deals Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {filteredDeals.map((deal, idx) => {
          const ap = AIRPORT_MAP[deal.destinationCode];
          if (!ap) return null;
          return (
            <motion.div
              key={deal.destinationCode}
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: Math.min(idx * 0.05, 0.35) }}
            >
              <TiltCard3D maxTilt={8} className="rounded-3xl h-full">
                <div
                  onMouseEnter={() => onGlobeFocus(deal.destinationCode)}
                  className="h-full rounded-3xl glass-card overflow-hidden border-slate-700/60 hover:border-emerald-400/60 transition-all flex flex-col justify-between"
                >
                  {/* Visual Cover */}
                  <div className="relative h-44 overflow-hidden">
                    {!brokenImages[ap.code] && (
                      <img
                        src={ap.imageUrl}
                        alt={ap.cityEn}
                        onError={() =>
                          setBrokenImages((prev) => ({ ...prev, [ap.code]: true }))
                        }
                        className="w-full h-full object-cover transition-transform duration-700 hover:scale-110"
                      />
                    )}
                    <div
                      className={`absolute inset-0 bg-gradient-to-t from-[#050d1e] via-[#050d1e]/40 to-transparent`}
                    />
                    <div
                      className={`absolute inset-0 bg-gradient-to-br ${ap.heroGradient} opacity-45`}
                    />

                    {/* Badges */}
                    <div className="absolute top-3 inset-x-3 flex items-center justify-between">
                      <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/90 px-2.5 py-1 text-[11px] font-black text-white shadow-lg">
                        <Flame className="h-3 w-3" />
                        -{deal.discountPercent}%
                      </span>
                      <span className="rounded-full bg-slate-950/80 backdrop-blur-md border border-slate-600/60 px-2.5 py-1 text-[11px] font-bold text-emerald-300 font-latin">
                        {ap.code} • {formatDuration(deal.flightTimeMin, lang)}
                      </span>
                    </div>

                    <div className="absolute bottom-3 inset-x-4 flex items-end justify-between">
                      <div>
                        <h3 className="text-xl font-black text-white">
                          {lang === 'ar' ? ap.cityAr : ap.cityEn}
                        </h3>
                        <p className="text-xs text-slate-300">
                          {lang === 'ar' ? ap.countryAr : ap.countryEn}
                        </p>
                      </div>
                      <div className="text-end">
                        <div className="text-[10px] text-slate-300">
                          {lang === 'ar' ? 'تبدأ من' : 'From'}
                        </div>
                        <div className="font-latin text-xl font-black text-emerald-300">
                          {formatMoney(deal.cheapestRoundTripSar, currency, lang)}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Body + Actions */}
                  <div className="p-4 space-y-3.5 flex-1 flex flex-col justify-between">
                    <div className="space-y-2">
                      <p className="text-xs text-slate-300 line-clamp-2 leading-relaxed">
                        {lang === 'ar' ? ap.taglineAr : ap.taglineEn}
                      </p>
                      <div className="flex flex-wrap items-center gap-2 text-[11px]">
                        <span className="rounded-lg bg-emerald-500/12 border border-emerald-400/30 px-2 py-0.5 text-emerald-300 font-semibold">
                          {deal.directAvailable
                            ? lang === 'ar'
                              ? '✈ رحلات مباشرة'
                              : '✈ Direct available'
                            : lang === 'ar'
                            ? 'توقف واحد مريح'
                            : '1 smooth stop'}
                        </span>
                        <span className="rounded-lg bg-slate-900/80 border border-slate-800 px-2 py-0.5 text-slate-300">
                          {lang === 'ar' ? `أفضل وقت: ${ap.bestMonthsAr}` : `Best: ${ap.bestMonthsEn}`}
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => onSelectForFlights(ap.code)}
                        className="rounded-xl bg-emerald-400 hover:bg-emerald-300 py-2 px-3 text-xs font-black text-slate-950 flex items-center justify-center gap-1.5 transition-all"
                      >
                        <Plane className="h-3.5 w-3.5" />
                        <span>{lang === 'ar' ? 'أرخص التذاكر' : 'Cheap Fares'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onSelectForPlan(ap.code, deal.cheapestRoundTripSar)}
                        className="rounded-xl bg-slate-900 hover:bg-sky-500/20 border border-slate-700 hover:border-sky-400 py-2 px-3 text-xs font-bold text-sky-200 flex items-center justify-center gap-1.5 transition-all"
                      >
                        <Compass className="h-3.5 w-3.5 text-sky-400" />
                        <span>{lang === 'ar' ? 'خطة أ-ي' : 'Plan A-Z'}</span>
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
        <div className="glass-card rounded-3xl p-10 text-center space-y-2">
          <Sparkles className="h-8 w-8 text-amber-400 mx-auto" />
          <p className="text-sm font-bold text-white">
            {lang === 'ar'
              ? 'ارفع شريط الميزانية قليلاً لتظهر لك عشرات الوجهات العالمية!'
              : 'Raise your budget slider slightly to unlock more global destinations!'}
          </p>
        </div>
      )}
    </section>
  );
};
