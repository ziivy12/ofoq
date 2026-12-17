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
import { Globe3D } from './components/Globe3D';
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
  const [currency, setCurrency] = useState<CurrencyCode>('SAR');
  const [activeView, setActiveView] = useState<ActiveView>('flights');
  const [isScanning, setIsScanning] = useState(false);
  const [inspectingOffer, setInspectingOffer] = useState<FlightOffer | null>(null);
  const [savedDrawerOpen, setSavedDrawerOpen] = useState(false);

  const [searchParams, setSearchParams] = useState<SearchParams>(() => ({
    tripType: 'roundtrip',
    originCode: 'RUH',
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
      originCode: 'RUH',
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

  return (
    <div className="min-h-screen flex flex-col text-slate-100">
      {/* Top Sticky Floating Glass Navbar */}
      <header className="sticky top-0 z-40 border-b border-slate-800/70 bg-[#030712]/80 backdrop-blur-xl no-print">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          {/* Brand Logo */}
          <button
            type="button"
            onClick={() => {
              setActiveView('flights');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="flex items-center gap-2.5 group"
          >
            <div className="relative flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-400 via-teal-400 to-sky-500 text-slate-950 shadow-[0_0_24px_rgba(16,185,129,0.45)] group-hover:scale-105 transition-transform">
              <Plane className="h-5 w-5 -rotate-45" />
            </div>
            <div className="text-start leading-none">
              <div className="flex items-center gap-1.5">
                <span className="text-lg font-black tracking-tight text-white">
                  {lang === 'ar' ? 'أُفق' : 'OFOQ'}
                </span>
                <span className="font-latin text-[10px] font-extrabold rounded-md bg-emerald-400/20 border border-emerald-400/40 px-1.5 py-0.5 text-emerald-300">
                  3D
                </span>
              </div>
              <span className="text-[10px] text-slate-400 font-medium">
                {lang === 'ar' ? 'مقارنة الطيران وتخطيط الرحلات' : 'Flight Search & Trip Planning'}
              </span>
            </div>
          </button>

          {/* Center Navigation Tabs */}
          <nav className="hidden md:flex items-center gap-1 rounded-full bg-slate-900/80 border border-slate-800 p-1">
            {(
              [
                { id: 'flights' as ActiveView, icon: Plane, ar: 'أرخص تذاكر الطيران', en: 'Cheapest Flights' },
                { id: 'planner' as ActiveView, icon: Compass, ar: 'تخطيط الرحلة أ – ي', en: 'A-to-Z Planner' },
                { id: 'explore' as ActiveView, icon: Globe2, ar: 'اكتشف أرخص الوجهات', en: '3D Budget Deals' },
              ]
            ).map((nav) => {
              const Icon = nav.icon;
              const active = activeView === nav.id;
              return (
                <button
                  key={nav.id}
                  type="button"
                  onClick={() => {
                    setActiveView(nav.id);
                    document.getElementById('workspace-stage')?.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className={`relative rounded-full px-4 py-1.5 text-xs font-bold flex items-center gap-1.5 transition-all ${
                    active ? 'text-slate-950' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="nav-pill"
                      transition={{ type: 'spring', stiffness: 360, damping: 28 }}
                      className="absolute inset-0 rounded-full bg-gradient-to-r from-emerald-400 to-teal-400"
                    />
                  )}
                  <Icon className="relative z-10 h-3.5 w-3.5" />
                  <span className="relative z-10">{lang === 'ar' ? nav.ar : nav.en}</span>
                </button>
              );
            })}
          </nav>

          {/* Right Controls: Saved Hub + Currency + Language */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSavedDrawerOpen(true)}
              className="relative inline-flex items-center gap-1.5 rounded-xl bg-slate-900/90 border border-slate-700/80 hover:border-emerald-400/60 px-3 py-2 text-xs font-bold text-slate-200 transition-colors"
            >
              <Bookmark className="h-3.5 w-3.5 text-emerald-400" />
              <span className="hidden sm:inline">
                {lang === 'ar' ? 'رحلاتي' : 'Saved'}
              </span>
              {savedPlans.length + alerts.length > 0 && (
                <span className="font-latin flex h-4 min-w-[16px] items-center justify-center rounded-full bg-emerald-400 px-1 text-[10px] font-black text-slate-950">
                  {savedPlans.length + alerts.length}
                </span>
              )}
            </button>

            <select
              aria-label="Currency"
              value={currency}
              onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
              className="rounded-xl bg-slate-900/90 border border-slate-700/80 px-2.5 py-2 text-xs font-bold font-latin text-emerald-300 focus:border-emerald-400 focus:outline-none cursor-pointer"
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
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900/90 border border-slate-700/80 hover:border-sky-400/60 px-3 py-2 text-xs font-bold text-slate-100 transition-colors"
            >
              <Languages className="h-3.5 w-3.5 text-sky-400" />
              <span>{lang === 'ar' ? 'EN' : 'عربي'}</span>
            </button>
          </div>
        </div>

        {/* Mobile Bottom Tab Strip inside Header */}
        <div className="flex md:hidden border-t border-slate-800/70 px-3 py-2 gap-1.5 overflow-x-auto">
          {(
            [
              { id: 'flights' as ActiveView, ar: 'الطيران', en: 'Flights' },
              { id: 'planner' as ActiveView, ar: 'خطة أ-ي', en: 'Trip Plan' },
              { id: 'explore' as ActiveView, ar: 'استكشف', en: 'Explore' },
            ]
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveView(tab.id)}
              className={`flex-1 rounded-xl py-1.5 text-xs font-bold transition-all ${
                activeView === tab.id
                  ? 'bg-emerald-400 text-slate-950'
                  : 'bg-slate-900/80 text-slate-300'
              }`}
            >
              {lang === 'ar' ? tab.ar : tab.en}
            </button>
          ))}
        </div>
      </header>

      {/* HERO 3D STAGE */}
      <section className="relative overflow-hidden pt-6 pb-8 sm:pt-10 sm:pb-12 no-print">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center">
            {/* Editorial Copy + Quick Stats */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55 }}
              className="lg:col-span-6 space-y-5"
            >
              <div className="inline-flex items-center gap-2 rounded-full bg-emerald-500/12 border border-emerald-400/35 px-3.5 py-1.5 text-xs font-bold text-emerald-300">
                <Globe2 className="h-3.5 w-3.5" />
                <span>
                  {lang === 'ar'
                    ? 'مقارنة تذاكر الطيران وتخطيط الرحلات على خريطة 3D'
                    : 'Live Flight Comparison & Full Trip Planning'}
                </span>
              </div>

              <h1 className="text-3xl sm:text-5xl lg:text-[52px] font-black leading-[1.18] tracking-tight text-white">
                {lang === 'ar' ? (
                  <>
                    قارن أرخص التذاكر
                    <br />
                    <span className="text-gradient-aurora">وخطّط رحلتك كاملة من أ إلى ي</span>
                  </>
                ) : (
                  <>
                    Compare Flight Fares
                    <br />
                    <span className="text-gradient-aurora">& Plan Your Entire Trip A–Z</span>
                  </>
                )}
              </h1>

              <p className="text-sm sm:text-base text-slate-300/90 leading-relaxed max-w-xl">
                {lang === 'ar'
                  ? 'ابحث وقارن أسعار التذاكر عبر أبرز شركات الطيران ومواقع الحجز، ثم أنشئ جدول رحلتك اليومي مع الفنادق، الميزانية التقديرية، المواصلات، متطلبات الدخول وقائمة الشنطة في مكان واحد.'
                  : 'Compare flight fares across airlines and booking partners, then build a day-by-day itinerary with curated hotels, live budget tracking, transit notes, entry requirements, and packing lists.'}
              </p>

              {/* Quick Live Route Pill + One-Click Jump to Planner */}
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    const cheapestOffer = searchResult.offers[0];
                    if (cheapestOffer) handlePlanWithFlight(cheapestOffer);
                  }}
                  className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-sky-500/20 to-emerald-500/20 border border-emerald-400/45 hover:border-emerald-300 px-4 py-2.5 text-xs sm:text-sm font-extrabold text-white transition-all shadow-[0_8px_28px_-10px_rgba(16,185,129,0.45)]"
                >
                  <Compass className="h-4 w-4 text-emerald-300" />
                  <span>
                    {lang === 'ar'
                      ? `خطّط رحلة ${destAirport?.cityAr} من أ إلى ي`
                      : `Plan Full ${destAirport?.cityEn} A-Z Trip`}
                  </span>
                  <span className="font-latin rounded-full bg-emerald-400/20 px-2 py-0.5 text-[11px] text-emerald-300">
                    {formatMoney(searchResult.cheapestOverallSar, currency, lang)}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setActiveView('explore');
                    document
                      .getElementById('workspace-stage')
                      ?.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className="inline-flex items-center gap-2 rounded-2xl bg-slate-900/80 border border-slate-700 hover:border-amber-400/60 px-4 py-2.5 text-xs sm:text-sm font-bold text-amber-200 transition-all"
                >
                  <Globe2 className="h-4 w-4 text-amber-400" />
                  <span>
                    {lang === 'ar' ? 'استكشف الوجهات حسب ميزانيتك' : 'Explore by Budget'}
                  </span>
                </button>
              </div>

              {/* Trust Metrics */}
              <div className="grid grid-cols-3 gap-3 pt-2 max-w-lg">
                {[
                  {
                    icon: TrendingDown,
                    val: '6+',
                    ar: 'مواقع حجز تُقارن فورياً',
                    en: 'Booking Sites Scanned',
                    color: 'text-emerald-400',
                  },
                  {
                    icon: Globe2,
                    val: '18',
                    ar: 'وجهة عالمية بدليل أ-ي',
                    en: 'Curated A-Z Guides',
                    color: 'text-sky-400',
                  },
                  {
                    icon: ShieldCheck,
                    val: '100%',
                    ar: 'حلال ومخصّص لرحلتك',
                    en: 'Tailored & Transparent',
                    color: 'text-amber-400',
                  },
                ].map((stat) => {
                  const Icon = stat.icon;
                  return (
                    <div
                      key={stat.en}
                      className="rounded-2xl bg-slate-900/60 border border-slate-800/80 p-3"
                    >
                      <div className="flex items-center gap-1.5">
                        <Icon className={`h-4 w-4 ${stat.color}`} />
                        <span className="font-latin text-lg font-black text-white">
                          {stat.val}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5 leading-snug">
                        {lang === 'ar' ? stat.ar : stat.en}
                      </div>
                    </div>
                  );
                })}
              </div>
            </motion.div>

            {/* Interactive 3D Globe Showcase */}
            <motion.div
              initial={{ opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.65 }}
              className="lg:col-span-6 h-[350px] sm:h-[430px] lg:h-[470px] relative"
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

          {/* Floating Wego-Style Search Bar */}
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

      {/* MAIN DYNAMIC WORKSPACE STAGE */}
      <main id="workspace-stage" className="flex-1 mx-auto w-full max-w-7xl px-4 sm:px-6 pb-16">
        {/* Contextual Workspace Switcher Banner */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 pb-4 no-print">
          <div className="flex items-center gap-2">
            {(
              [
                {
                  id: 'flights' as ActiveView,
                  icon: Plane,
                  ar: `الرحلات المتاحة (${searchResult.offers.length})`,
                  en: `Flight Deals (${searchResult.offers.length})`,
                },
                {
                  id: 'planner' as ActiveView,
                  icon: Compass,
                  ar: 'مخطط الرحلة من أ إلى ي',
                  en: 'A-to-Z Trip Planner',
                },
                {
                  id: 'explore' as ActiveView,
                  icon: Globe2,
                  ar: 'أرخص الوجهات 3D',
                  en: '3D Budget Deals',
                },
              ]
            ).map((tab) => {
              const Icon = tab.icon;
              const active = activeView === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveView(tab.id)}
                  className={`inline-flex items-center gap-2 rounded-2xl px-4 py-2.5 text-xs sm:text-sm font-extrabold border transition-all ${
                    active
                      ? 'bg-emerald-500/18 border-emerald-400 text-emerald-200 shadow-[0_8px_24px_-10px_rgba(16,185,129,0.55)]'
                      : 'bg-slate-900/60 border-slate-800 text-slate-400 hover:text-white hover:border-slate-700'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{lang === 'ar' ? tab.ar : tab.en}</span>
                </button>
              );
            })}
          </div>

          <div className="text-xs text-slate-400">
            {lang === 'ar' ? (
              <>
                المسار النشط:{' '}
                <span className="font-bold text-white">
                  {originAirport?.cityAr} ← {destAirport?.cityAr}
                </span>{' '}
                (<span className="font-latin text-emerald-300">{searchResult.distanceKm} km</span>)
              </>
            ) : (
              <>
                Active Route:{' '}
                <span className="font-bold text-white">
                  {originAirport?.cityEn} → {destAirport?.cityEn}
                </span>{' '}
                (<span className="font-latin text-emerald-300">{searchResult.distanceKm} km</span>)
              </>
            )}
          </div>
        </div>

        <AnimatePresence mode="wait">
          {activeView === 'flights' && (
            <motion.div
              key="view-flights"
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.25 }}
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
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.25 }}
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
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.25 }}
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
                  setActiveView('flights');
                  triggerScanEffect();
                  document
                    .getElementById('workspace-stage')
                    ?.scrollIntoView({ behavior: 'smooth' });
                }}
                onSelectForPlan={handlePlanFromExplore}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Clean Sleek Footer */}
      <footer className="border-t border-slate-800/80 bg-[#02050e] py-8 no-print">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-400">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-300">
              <Plane className="h-4 w-4 -rotate-45" />
            </span>
            <div>
              <span className="font-black text-white">
                {lang === 'ar' ? 'أُفق (OFOQ)' : 'OFOQ Travel'}
              </span>{' '}
              —{' '}
              {lang === 'ar'
                ? 'مقارنة تذاكر الطيران وتخطيط الرحلات من أ إلى ي'
                : 'Flight Fare Comparison & A-to-Z Trip Planning'}
            </div>
          </div>
          <div className="text-[11px] text-slate-500">
            {lang === 'ar'
              ? '© 2026 أُفق — الأسعار المعروضة تقديرية لأغراض البحث وتخطيط الميزانية.'
              : '© 2026 Ofoq — Estimated fares shown for route comparison & trip budgeting.'}
          </div>
        </div>
      </footer>

      {/* Multi-Provider Flight Comparison Modal + 3D Boarding Pass */}
      <FlightDealModal
        offer={inspectingOffer}
        departDate={searchParams.departDate}
        passengers={searchParams.passengers}
        lang={lang}
        currency={currency}
        onClose={() => setInspectingOffer(null)}
        onPlanTripWithFlight={handlePlanWithFlight}
      />

      {/* Saved Trips & Price Alerts Drawer */}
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
