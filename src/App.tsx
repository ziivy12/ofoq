import { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Bookmark,
  Compass,
  Globe2,
  Languages,
  Plane,
  ShieldCheck,
  TrendingDown,
} from 'lucide-react';
import { ExploreDealsSection } from './components/ExploreDealsSection';
import { FlightDealModal } from './components/FlightDealModal';
import { FlightResultsSection } from './components/FlightResultsSection';
import { FlightSearchBar } from './components/FlightSearchBar';
import { Globe3D } from './components/LazyGlobe';
import { LogoMark } from './components/LogoMark';
import { SavedHubDrawer } from './components/SavedHubDrawer';
import { TripPlannerSection } from './components/TripPlannerSection';
import { AIRPORT_MAP } from './data/airports';
import {
  generateDatePriceMatrix,
  getExploreDeals,
  searchFlights,
} from './engine/flightEngine';
import { generateAtoZTripPlan } from './engine/tripPlannerEngine';
import type {
  CurrencyCode,
  FlightOffer,
  Language,
  PriceAlert,
  SearchParams,
  TripPlan,
} from './types/travel';
import { CURRENCY_RATES, formatMoney } from './utils/currency';

type ActiveView = 'flights' | 'planner' | 'explore';

function futureIsoDate(daysAhead: number): string {
  const dt = new Date();
  dt.setDate(dt.getDate() + daysAhead);
  return dt.toISOString().slice(0, 10);
}

const STORAGE_PLANS_KEY = 'ofoq_saved_plans_v1';
const STORAGE_ALERTS_KEY = 'ofoq_price_alerts_v1';

export function App() {
  const [lang, setLang] = useState<Language>('ar');
  const [currency, setCurrency] = useState<CurrencyCode>('OMR');
  const [activeView, setActiveView] = useState<ActiveView>(() => {
    const v = new URLSearchParams(window.location.search).get('view');
    return v === 'planner' || v === 'explore' ? v : 'flights';
  });
  const [isScanning, setIsScanning] = useState(false);
  const [inspectingOffer, setInspectingOffer] = useState<FlightOffer | null>(null);
  const [savedDrawerOpen, setSavedDrawerOpen] = useState(false);

  const [searchParams, setSearchParams] = useState<SearchParams>(() => ({
    tripType: 'roundtrip',
    originCode: 'MCT',
    destinationCode: 'IST',
    departDate: futureIsoDate(18),
    returnDate: futureIsoDate(24),
    passengers: 2,
    cabin: 'economy',
  }));

  // Saved trips & alerts from localStorage
  const [savedPlans, setSavedPlans] = useState<TripPlan[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_PLANS_KEY);
      return raw ? (JSON.parse(raw) as TripPlan[]) : [];
    } catch {
      return [];
    }
  });

  const [alerts, setAlerts] = useState<PriceAlert[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_ALERTS_KEY);
      return raw ? (JSON.parse(raw) as PriceAlert[]) : [];
    } catch {
      return [];
    }
  });

  // Active A-to-Z Trip Plan
  const [activePlan, setActivePlan] = useState<TripPlan>(() =>
    generateAtoZTripPlan({
      originCode: 'MCT',
      destinationCode: 'IST',
      startDate: futureIsoDate(18),
      daysCount: 6,
      travelers: 2,
      budgetTier: 'comfort',
      styles: ['culture', 'shopping', 'family'],
      halalOnly: true,
    })
  );

  // Sync HTML dir & lang dynamically for seamless RTL/LTR
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  }, [lang]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_PLANS_KEY, JSON.stringify(savedPlans));
    } catch {
      // ignore quota
    }
  }, [savedPlans]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_ALERTS_KEY, JSON.stringify(alerts));
    } catch {
      // ignore quota
    }
  }, [alerts]);

  // Live Wego-style flight search results + flexible date chart + explore deals
  const searchResult = useMemo(() => searchFlights(searchParams), [searchParams]);

  const datePrices = useMemo(
    () =>
      generateDatePriceMatrix(
        searchParams.originCode,
        searchParams.destinationCode,
        searchParams.departDate,
        searchParams.tripType,
        searchParams.cabin
      ),
    [
      searchParams.originCode,
      searchParams.destinationCode,
      searchParams.departDate,
      searchParams.tripType,
      searchParams.cabin,
    ]
  );

  const exploreDeals = useMemo(
    () => getExploreDeals(searchParams.originCode),
    [searchParams.originCode]
  );

  const explorePriceMap = useMemo(
    () =>
      Object.fromEntries(exploreDeals.map((d) => [d.destinationCode, d.cheapestRoundTripSar])),
    [exploreDeals]
  );

  const triggerScanEffect = () => {
    setIsScanning(true);
    setTimeout(() => setIsScanning(false), 680);
  };

  const handleSearchSubmit = () => {
    setActiveView('flights');
    triggerScanEffect();
    setTimeout(() => {
      document.getElementById('workspace-stage')?.scrollIntoView({ behavior: 'smooth' });
    }, 80);
  };

  const handleGlobeSelectDestination = (destCode: string) => {
    if (destCode === searchParams.originCode) return;
    setSearchParams((prev) => ({ ...prev, destinationCode: destCode }));
    triggerScanEffect();
  };

  const handlePlanWithFlight = (offer: FlightOffer) => {
    const startDt = new Date(`${searchParams.departDate}T12:00:00`);
    const endDt = new Date(`${searchParams.returnDate}T12:00:00`);
    const diffDays = Math.round((endDt.getTime() - startDt.getTime()) / (1000 * 3600 * 24));
    const daysCount =
      searchParams.tripType === 'roundtrip' && diffDays >= 3 && diffDays <= 14 ? diffDays : 6;

    const generated = generateAtoZTripPlan({
      originCode: offer.outbound.originCode,
      destinationCode: offer.outbound.destinationCode,
      startDate: searchParams.departDate,
      daysCount,
      travelers: searchParams.passengers,
      budgetTier:
        offer.cabin === 'business' || offer.cabin === 'first' ? 'luxury' : 'comfort',
      styles: ['culture', 'shopping', 'relax'],
      halalOnly: true,
      flightCostPerPersonSar: offer.cheapestPriceSar,
      selectedAirlineAr: offer.airline.nameAr,
      selectedAirlineEn: offer.airline.nameEn,
    });

    setActivePlan(generated);
    setActiveView('planner');
    setTimeout(() => {
      document.getElementById('workspace-stage')?.scrollIntoView({ behavior: 'smooth' });
    }, 80);
  };

  const handlePlanFromExplore = (destCode: string, ticketPriceSar: number) => {
    setSearchParams((prev) => ({ ...prev, destinationCode: destCode }));
    const generated = generateAtoZTripPlan({
      originCode: searchParams.originCode,
      destinationCode: destCode,
      startDate: searchParams.departDate,
      daysCount: 6,
      travelers: searchParams.passengers,
      budgetTier: 'comfort',
      styles: ['adventure', 'culture', 'shopping'],
      halalOnly: true,
      flightCostPerPersonSar: ticketPriceSar,
    });
    setActivePlan(generated);
    setActiveView('planner');
    setTimeout(() => {
      document.getElementById('workspace-stage')?.scrollIntoView({ behavior: 'smooth' });
    }, 80);
  };

  const handleSavePlan = (plan: TripPlan) => {
    setSavedPlans((prev) => {
      const exists = prev.some((p) => p.id === plan.id);
      if (exists) return prev.map((p) => (p.id === plan.id ? plan : p));
      return [plan, ...prev];
    });
  };

  const handleCreateAlert = (targetSar: number, currentSar: number) => {
    const nextAlert: PriceAlert = {
      id: `al-${Date.now()}`,
      originCode: searchParams.originCode,
      destinationCode: searchParams.destinationCode,
      targetPriceSar: targetSar,
      currentPriceSar: currentSar,
      createdAt: new Date().toISOString(),
    };
    setAlerts((prev) => [nextAlert, ...prev]);
  };

  const originAirport = AIRPORT_MAP[searchParams.originCode];
  const destAirport = AIRPORT_MAP[searchParams.destinationCode];
  const isCurrentPlanSaved = savedPlans.some((p) => p.id === activePlan.id);

  const navItems: { id: ActiveView; icon: typeof Plane; ar: string; en: string }[] = [
    { id: 'flights', icon: Plane, ar: 'رحلات الطيران', en: 'Flights' },
    { id: 'planner', icon: Compass, ar: 'مخطط الرحلة', en: 'Trip planner' },
    { id: 'explore', icon: Globe2, ar: 'استكشف الوجهات', en: 'Explore' },
  ];

  const goToView = (view: ActiveView) => {
    setActiveView(view);
    document.getElementById('workspace-stage')?.scrollIntoView({ behavior: 'smooth' });
  };

  const t = (ar: string, en: string) => (lang === 'ar' ? ar : en);

  return (
    <div className="min-h-screen flex flex-col bg-canvas text-ink">
      {/* Header */}
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/90 backdrop-blur-md no-print">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              setActiveView('flights');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="flex items-center gap-2.5 min-w-0"
            aria-label={t('أُفق — الصفحة الرئيسية', 'Ofoq — Home')}
          >
            <LogoMark className="h-9 w-9 shrink-0" />
            <div className="text-start leading-tight min-w-0">
              <div className="text-lg font-bold tracking-tight text-ink">
                {t('أُفق', 'Ofoq')}
              </div>
              <div className="hidden sm:block text-xs text-slate-500 truncate">
                {t('سافر أبعد، بسعر أذكى', 'Fly further, pay smarter')}
              </div>
            </div>
          </button>

          <nav className="hidden md:flex items-center gap-1" aria-label={t('التنقل الرئيسي', 'Main')}>
            {navItems.map((nav) => {
              const Icon = nav.icon;
              const active = activeView === nav.id;
              return (
                <button
                  key={nav.id}
                  type="button"
                  onClick={() => goToView(nav.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`relative inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-semibold transition-colors ${
                    active
                      ? 'text-brand-700 bg-brand-50'
                      : 'text-slate-600 hover:text-ink hover:bg-slate-100'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{t(nav.ar, nav.en)}</span>
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSavedDrawerOpen(true)}
              className="relative inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white hover:border-brand-400 hover:bg-brand-50 px-3 py-2 text-sm font-semibold text-slate-700 transition-colors"
            >
              <Bookmark className="h-4 w-4 text-brand-600" />
              <span className="hidden sm:inline">{t('رحلاتي', 'Saved')}</span>
              {savedPlans.length + alerts.length > 0 && (
                <span className="font-latin flex h-5 min-w-[20px] items-center justify-center rounded-full bg-accent-500 px-1 text-[11px] font-semibold text-white">
                  {savedPlans.length + alerts.length}
                </span>
              )}
            </button>

            <select
              aria-label={t('العملة', 'Currency')}
              value={currency}
              onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-sm font-semibold font-latin text-slate-700 hover:border-brand-400 focus:border-brand-500 focus:outline-none cursor-pointer"
            >
              {(Object.keys(CURRENCY_RATES) as CurrencyCode[]).map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setLang((l) => (l === 'ar' ? 'en' : 'ar'))}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white hover:border-brand-400 hover:bg-brand-50 px-3 py-2 text-sm font-semibold text-slate-700 transition-colors"
              aria-label={t('Switch to English', 'التبديل إلى العربية')}
            >
              <Languages className="h-4 w-4 text-brand-600" />
              <span>{lang === 'ar' ? 'EN' : 'عربي'}</span>
            </button>
          </div>
        </div>

        {/* Mobile tabs */}
        <div className="flex md:hidden border-t border-slate-200 px-3 py-2 gap-1.5">
          {navItems.map((tab) => {
            const active = activeView === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveView(tab.id)}
                className={`flex-1 min-w-0 truncate rounded-lg py-2 text-xs font-semibold transition-colors ${
                  active ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-600'
                }`}
              >
                {t(tab.ar, tab.en)}
              </button>
            );
          })}
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden no-print bg-gradient-to-b from-brand-50 via-white to-canvas">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 pt-8 pb-10 sm:pt-12 sm:pb-14 space-y-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4 }}
              className="lg:col-span-6 space-y-6 min-w-0"
            >
              <div className="inline-flex items-center gap-2 rounded-full border border-brand-200 bg-white px-3 py-1 text-xs font-semibold text-brand-700">
                <span className="h-1.5 w-1.5 rounded-full bg-accent-500" />
                {t('مقارنة أسعار وتخطيط رحلات في مكان واحد', 'Fare comparison & trip planning in one place')}
              </div>

              <h1 className="text-[2rem] leading-[1.25] sm:text-5xl sm:leading-[1.2] font-bold tracking-tight text-ink text-balance">
                {lang === 'ar' ? (
                  <>
                    سافر أبعد،{' '}
                    <span className="text-brand-600">بسعر أذكى</span>
                  </>
                ) : (
                  <>
                    Fly further,{' '}
                    <span className="text-brand-600">pay smarter</span>
                  </>
                )}
              </h1>

              <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-xl">
                {t(
                  'نقارن لك أسعار التذاكر من شركات الطيران ومواقع الحجز، ثم نبني لك خطة رحلة يوماً بيوم تشمل الفنادق والميزانية والمواصلات ومتطلبات الدخول.',
                  'We compare fares across airlines and booking sites, then build a day-by-day plan with hotels, budget, transport and entry requirements.'
                )}
              </p>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    const cheapestOffer = searchResult.offers[0];
                    if (cheapestOffer) handlePlanWithFlight(cheapestOffer);
                  }}
                  className="btn-primary px-5 py-3 text-sm"
                >
                  <Compass className="h-4 w-4" />
                  <span>
                    {t(`خطّط رحلتك إلى ${destAirport?.cityAr ?? ''}`, `Plan a trip to ${destAirport?.cityEn ?? ''}`)}
                  </span>
                  <span className="font-latin rounded-md bg-white/20 px-2 py-0.5 text-xs">
                    {t('من ', 'from ')}
                    {formatMoney(searchResult.cheapestOverallSar, currency, lang)}
                  </span>
                </button>

                <button type="button" onClick={() => goToView('explore')} className="btn-secondary px-5 py-3 text-sm">
                  <Globe2 className="h-4 w-4 text-brand-600" />
                  <span>{t('استكشف حسب ميزانيتك', 'Explore by budget')}</span>
                </button>
              </div>

              <dl className="grid grid-cols-3 gap-3 max-w-lg pt-2">
                {[
                  { icon: TrendingDown, val: '6+', ar: 'مواقع حجز نقارنها', en: 'Booking sites compared' },
                  { icon: Globe2, val: '20', ar: 'وجهة بدليل سفر كامل', en: 'Destination guides' },
                  { icon: ShieldCheck, val: '0', ar: 'رسوم خفية', en: 'Hidden fees' },
                ].map((stat) => {
                  const Icon = stat.icon;
                  return (
                    <div key={stat.en} className="rounded-xl border border-slate-200 bg-white p-3 shadow-[var(--shadow-card)]">
                      <dt className="sr-only">{t(stat.ar, stat.en)}</dt>
                      <dd className="flex items-center gap-1.5">
                        <Icon className="h-4 w-4 text-brand-600" />
                        <span className="font-latin text-lg font-bold text-ink">{stat.val}</span>
                      </dd>
                      <div className="text-xs text-slate-500 mt-0.5 leading-snug">{t(stat.ar, stat.en)}</div>
                    </div>
                  );
                })}
              </dl>
            </motion.div>

            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.5 }}
              className="lg:col-span-6 h-[320px] sm:h-[420px] lg:h-[460px] relative min-w-0"
            >
              <Globe3D
                originCode={searchParams.originCode}
                destinationCode={searchParams.destinationCode}
                onSelectDestination={handleGlobeSelectDestination}
                lang={lang}
                currency={currency}
                explorePrices={explorePriceMap}
                mode="hero"
              />
            </motion.div>
          </div>

          <FlightSearchBar
            params={searchParams}
            onChange={(next) => {
              setSearchParams(next);
            }}
            onSearch={handleSearchSubmit}
            lang={lang}
            isSearching={isScanning}
          />
        </div>
      </section>

      {/* Workspace */}
      <main id="workspace-stage" className="flex-1 mx-auto w-full max-w-7xl px-4 sm:px-6 pt-8 pb-16 scroll-mt-20">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 no-print">
          <div className="flex items-center gap-1 overflow-x-auto -mb-px">
            {navItems.map((tab) => {
              const Icon = tab.icon;
              const active = activeView === tab.id;
              const label =
                tab.id === 'flights'
                  ? t(`${tab.ar} (${searchResult.offers.length})`, `${tab.en} (${searchResult.offers.length})`)
                  : t(tab.ar, tab.en);
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveView(tab.id)}
                  className={`inline-flex shrink-0 items-center gap-2 border-b-2 px-4 py-3 text-sm font-semibold transition-colors ${
                    active
                      ? 'border-brand-600 text-brand-700'
                      : 'border-transparent text-slate-500 hover:text-ink hover:border-slate-300'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>

          <div className="pb-3 text-sm text-slate-500">
            {t('المسار:', 'Route:')}{' '}
            <span className="font-semibold text-ink">
              {lang === 'ar'
                ? `${originAirport?.cityAr} ← ${destAirport?.cityAr}`
                : `${originAirport?.cityEn} → ${destAirport?.cityEn}`}
            </span>{' '}
            <span className="font-latin text-slate-400">· {searchResult.distanceKm.toLocaleString('en-US')} km</span>
          </div>
        </div>

        <AnimatePresence mode="wait">
          {activeView === 'flights' && (
            <motion.div
              key="view-flights"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
            >
              <FlightResultsSection
                params={searchParams}
                offers={searchResult.offers}
                datePrices={datePrices}
                aiBuyAdvice={searchResult.aiBuyAdvice}
                isScanning={isScanning}
                lang={lang}
                currency={currency}
                onSelectDate={(iso) => {
                  setSearchParams((prev) => ({ ...prev, departDate: iso }));
                  triggerScanEffect();
                }}
                onInspectOffer={(offer) => setInspectingOffer(offer)}
                onPlanWithOffer={handlePlanWithFlight}
                onCreateAlert={handleCreateAlert}
              />
            </motion.div>
          )}

          {activeView === 'planner' && (
            <motion.div
              key="view-planner"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
            >
              <TripPlannerSection
                key={activePlan.id}
                plan={activePlan}
                onUpdatePlan={setActivePlan}
                onSavePlan={handleSavePlan}
                isPlanSaved={isCurrentPlanSaved}
                lang={lang}
                currency={currency}
                onDestinationChangeGlobe={(code) =>
                  setSearchParams((prev) => ({ ...prev, destinationCode: code }))
                }
              />
            </motion.div>
          )}

          {activeView === 'explore' && (
            <motion.div
              key="view-explore"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
            >
              <ExploreDealsSection
                originCode={searchParams.originCode}
                activeDestinationCode={searchParams.destinationCode}
                deals={exploreDeals}
                lang={lang}
                currency={currency}
                onGlobeFocus={(code) =>
                  setSearchParams((prev) => ({ ...prev, destinationCode: code }))
                }
                onSelectForFlights={(code) => {
                  setSearchParams((prev) => ({ ...prev, destinationCode: code }));
                  goToView('flights');
                  triggerScanEffect();
                }}
                onSelectForPlan={handlePlanFromExplore}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white no-print">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 py-10 grid grid-cols-1 sm:grid-cols-3 gap-8 text-sm">
          <div className="space-y-3">
            <div className="flex items-center gap-2.5">
              <LogoMark className="h-8 w-8" />
              <span className="text-base font-bold text-ink">{t('أُفق', 'Ofoq')}</span>
            </div>
            <p className="text-slate-500 leading-relaxed max-w-xs">
              {t(
                'نقارن أسعار الطيران ونخطط رحلتك كاملة، بشفافية وبدون رسوم خفية.',
                'Compare fares and plan your whole trip — transparent, with no hidden fees.'
              )}
            </p>
          </div>
          <div>
            <h2 className="font-semibold text-ink mb-3">{t('الخدمات', 'Product')}</h2>
            <ul className="space-y-2 text-slate-500">
              {navItems.map((n) => (
                <li key={n.id}>
                  <button type="button" onClick={() => goToView(n.id)} className="hover:text-brand-700 transition-colors">
                    {t(n.ar, n.en)}
                  </button>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h2 className="font-semibold text-ink mb-3">{t('ملاحظة', 'Note')}</h2>
            <p className="text-slate-500 leading-relaxed">
              {t(
                'الأسعار المعروضة تقديرية لأغراض المقارنة وتخطيط الميزانية، والسعر النهائي يحدده موقع الحجز.',
                'Fares shown are estimates for comparison and budgeting; the final price is set by the booking site.'
              )}
            </p>
          </div>
        </div>
        <div className="border-t border-slate-100">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 py-4 text-xs text-slate-400">
            © {new Date().getFullYear()} {t('أُفق. جميع الحقوق محفوظة.', 'Ofoq. All rights reserved.')}
          </div>
        </div>
      </footer>

      <FlightDealModal
        offer={inspectingOffer}
        departDate={searchParams.departDate}
        passengers={searchParams.passengers}
        lang={lang}
        currency={currency}
        onClose={() => setInspectingOffer(null)}
        onPlanTripWithFlight={handlePlanWithFlight}
      />

      <SavedHubDrawer
        open={savedDrawerOpen}
        onClose={() => setSavedDrawerOpen(false)}
        savedPlans={savedPlans}
        alerts={alerts}
        lang={lang}
        currency={currency}
        onLoadPlan={(p) => {
          setActivePlan(p);
          setSearchParams((prev) => ({
            ...prev,
            originCode: p.originCode,
            destinationCode: p.destinationCode,
          }));
          setActiveView('planner');
        }}
        onDeletePlan={(id) => setSavedPlans((prev) => prev.filter((p) => p.id !== id))}
        onDeleteAlert={(id) => setAlerts((prev) => prev.filter((a) => a.id !== id))}
      />
    </div>
  );
}

export default App;
