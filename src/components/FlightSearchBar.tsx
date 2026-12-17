import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeftRight,
  Calendar,
  ChevronDown,
  MapPin,
  PlaneLanding,
  PlaneTakeoff,
  Search,
  Sparkles,
  Users,
} from 'lucide-react';
import { AIRPORTS, AIRPORT_MAP } from '../data/airports';
import type { CabinClass, Language, SearchParams, TripType } from '../types/travel';

interface FlightSearchBarProps {
  params: SearchParams;
  onChange: (next: SearchParams) => void;
  onSearch: () => void;
  lang: Language;
  isSearching?: boolean;
}

const POPULAR_QUICK_CODES = ['IST', 'TYO', 'LHR', 'DXB', 'MLE', 'ZRH', 'CDG', 'DPS'];

export const FlightSearchBar: React.FC<FlightSearchBarProps> = ({
  params,
  onChange,
  onSearch,
  lang,
  isSearching = false,
}) => {
  const [openDropdown, setOpenDropdown] = useState<'origin' | 'dest' | 'pax' | null>(null);
  const [query, setQuery] = useState('');
  const [swapSpin, setSwapSpin] = useState(0);
  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setOpenDropdown(null);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const origin = AIRPORT_MAP[params.originCode] ?? AIRPORTS[0];
  const dest = AIRPORT_MAP[params.destinationCode] ?? AIRPORTS[4];

  const filteredAirports = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return AIRPORTS;
    return AIRPORTS.filter(
      (a) =>
        a.code.toLowerCase().includes(q) ||
        a.cityAr.includes(q) ||
        a.cityEn.toLowerCase().includes(q) ||
        a.countryAr.includes(q) ||
        a.countryEn.toLowerCase().includes(q)
    );
  }, [query]);

  const handleSwap = () => {
    setSwapSpin((s) => s + 180);
    onChange({
      ...params,
      originCode: params.destinationCode,
      destinationCode: params.originCode,
    });
  };

  const cabinLabel = (c: CabinClass) => {
    const map: Record<CabinClass, { ar: string; en: string }> = {
      economy: { ar: 'السياحية', en: 'Economy' },
      premium: { ar: 'السياحية المميزة', en: 'Premium Eco' },
      business: { ar: 'رجال الأعمال', en: 'Business' },
      first: { ar: 'الدرجة الأولى', en: 'First Class' },
    };
    return lang === 'ar' ? map[c].ar : map[c].en;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setOpenDropdown(null);
    onSearch();
  };

  return (
    <div ref={wrapperRef} className="relative z-30">
      <form
        onSubmit={handleSubmit}
        className="glass-panel rounded-3xl p-4 sm:p-5 border-emerald-400/20"
      >
        {/* Top Row: Trip Type + Quick Popular Chips */}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-full bg-slate-900/90 p-1 border border-slate-700/60">
            {(['roundtrip', 'oneway'] as TripType[]).map((tt) => (
              <button
                key={tt}
                type="button"
                onClick={() => onChange({ ...params, tripType: tt })}
                className={`rounded-full px-4 py-1.5 text-xs font-bold transition-all ${
                  params.tripType === tt
                    ? 'bg-gradient-to-r from-emerald-500 to-teal-400 text-slate-950 shadow-md shadow-emerald-500/25'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {tt === 'roundtrip'
                  ? lang === 'ar'
                    ? 'ذهاب وعودة'
                    : 'Round-Trip'
                  : lang === 'ar'
                  ? 'ذهاب فقط'
                  : 'One-Way'}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 max-w-full">
            <span className="text-[11px] text-slate-400 flex items-center gap-1 shrink-0 me-1">
              <Sparkles className="h-3.5 w-3.5 text-amber-400" />
              {lang === 'ar' ? 'الأكثر طلباً:' : 'Trending:'}
            </span>
            {POPULAR_QUICK_CODES.filter((c) => c !== params.originCode).slice(0, 5).map((code) => {
              const ap = AIRPORT_MAP[code];
              const active = params.destinationCode === code;
              return (
                <button
                  key={code}
                  type="button"
                  onClick={() => {
                    onChange({ ...params, destinationCode: code });
                  }}
                  className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold transition-all border ${
                    active
                      ? 'bg-emerald-500/20 border-emerald-400/70 text-emerald-200'
                      : 'bg-slate-900/60 border-slate-700/60 text-slate-300 hover:border-emerald-400/50 hover:text-white'
                  }`}
                >
                  {lang === 'ar' ? ap.cityAr : ap.cityEn}
                </button>
              );
            })}
          </div>
        </div>

        {/* Main Inputs Grid */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-stretch">
          {/* Origin + Swap + Destination */}
          <div className="md:col-span-5 grid grid-cols-1 sm:grid-cols-2 gap-2.5 relative">
            {/* Origin Selector */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setOpenDropdown(openDropdown === 'origin' ? null : 'origin');
                }}
                className="w-full h-full text-start rounded-2xl bg-slate-900/75 hover:bg-slate-900 border border-slate-700/70 hover:border-emerald-400/50 px-3.5 py-2.5 transition-all"
              >
                <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                  <PlaneTakeoff className="h-3.5 w-3.5 text-amber-400" />
                  <span>{lang === 'ar' ? 'من (المغادرة)' : 'From'}</span>
                </div>
                <div className="mt-1 flex items-baseline justify-between gap-2">
                  <span className="font-bold text-white text-sm sm:text-base truncate">
                    {lang === 'ar' ? origin.cityAr : origin.cityEn}
                  </span>
                  <span className="font-latin text-xs font-extrabold text-amber-300 bg-amber-400/15 px-1.5 py-0.5 rounded-md">
                    {origin.code}
                  </span>
                </div>
                <div className="text-[11px] text-slate-400 truncate mt-0.5">
                  {lang === 'ar' ? origin.airportNameAr : origin.airportNameEn}
                </div>
              </button>

              <AnimatePresence>
                {openDropdown === 'origin' && (
                  <motion.div
                    initial={{ opacity: 0, y: 8, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 8, scale: 0.98 }}
                    className="absolute top-full mt-2 start-0 z-50 w-72 sm:w-80 rounded-2xl glass-panel border-emerald-400/30 p-2.5 shadow-2xl"
                  >
                    <input
                      type="text"
                      autoFocus
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder={
                        lang === 'ar'
                          ? 'ابحث باسم المدينة أو رمز المطار...'
                          : 'Search city or IATA code...'
                      }
                      className="w-full rounded-xl bg-slate-950/90 border border-slate-700 px-3 py-2 text-xs text-white placeholder-slate-400 focus:border-emerald-400 focus:outline-none mb-2"
                    />
                    <div className="max-h-60 overflow-y-auto space-y-1 pe-1">
                      {filteredAirports.map((ap) => (
                        <button
                          key={ap.code}
                          type="button"
                          onClick={() => {
                            onChange({
                              ...params,
                              originCode: ap.code,
                              destinationCode:
                                ap.code === params.destinationCode
                                  ? params.originCode
                                  : params.destinationCode,
                            });
                            setOpenDropdown(null);
                          }}
                          className={`w-full flex items-center justify-between rounded-xl px-3 py-2 text-start text-xs transition-colors ${
                            ap.code === params.originCode
                              ? 'bg-emerald-500/20 text-emerald-200'
                              : 'hover:bg-slate-800/80 text-slate-200'
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <MapPin className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                            <div className="truncate">
                              <div className="font-bold">
                                {lang === 'ar' ? ap.cityAr : ap.cityEn}
                              </div>
                              <div className="text-[10px] text-slate-400 truncate">
                                {lang === 'ar' ? ap.countryAr : ap.countryEn}
                              </div>
                            </div>
                          </div>
                          <span className="font-latin font-bold text-amber-300 ms-2">
                            {ap.code}
                          </span>
                        </button>
                      ))}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Animated Floating Swap Button */}
            <button
              type="button"
              onClick={handleSwap}
              aria-label="Swap airports"
              className="hidden sm:flex absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-20 h-9 w-9 items-center justify-center rounded-full bg-slate-950 border border-emerald-400/50 text-emerald-300 shadow-lg hover:bg-emerald-500 hover:text-slate-950 transition-colors"
            >
              <motion.span
                animate={{ rotate: swapSpin }}
                transition={{ type: 'spring', stiffness: 260, damping: 18 }}
              >
                <ArrowLeftRight className="h-4 w-4" />
              </motion.span>
            </button>

            {/* Destination Selector */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setOpenDropdown(openDropdown === 'dest' ? null : 'dest');
                }}
                className="w-full h-full text-start rounded-2xl bg-slate-900/75 hover:bg-slate-900 border border-slate-700/70 hover:border-emerald-400/50 px-3.5 py-2.5 transition-all"
              >
                <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                  <PlaneLanding className="h-3.5 w-3.5 text-emerald-400" />
                  <span>{lang === 'ar' ? 'إلى (الوجهة)' : 'To'}</span>
                </div>
                <div className="mt-1 flex items-baseline justify-between gap-2">
                  <span className="font-bold text-white text-sm sm:text-base truncate">
                    {lang === 'ar' ? dest.cityAr : dest.cityEn}
                  </span>
                  <span className="font-latin text-xs font-extrabold text-emerald-300 bg-emerald-400/15 px-1.5 py-0.5 rounded-md">
                    {dest.code}
                  </span>
                </div>
                <div className="text-[11px] text-slate-400 truncate mt-0.5">
                  {lang === 'ar' ? dest.countryAr : dest.countryEn}
                </div>
              </button>

              <AnimatePresence>
                {openDropdown === 'dest' && (
                  <motion.div
                    initial={{ opacity: 0, y: 8, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 8, scale: 0.98 }}
                    className="absolute top-full mt-2 end-0 sm:start-0 z-50 w-72 sm:w-80 rounded-2xl glass-panel border-emerald-400/30 p-2.5 shadow-2xl"
                  >
                    <input
                      type="text"
                      autoFocus
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder={
                        lang === 'ar'
                          ? 'ابحث عن وجهتك: طوكيو، إسطنبول، المالديف...'
                          : 'Search destination: Tokyo, London, Maldives...'
                      }
                      className="w-full rounded-xl bg-slate-950/90 border border-slate-700 px-3 py-2 text-xs text-white placeholder-slate-400 focus:border-emerald-400 focus:outline-none mb-2"
                    />
                    <div className="max-h-60 overflow-y-auto space-y-1 pe-1">
                      {filteredAirports.map((ap) => (
                        <button
                          key={ap.code}
                          type="button"
                          onClick={() => {
                            onChange({
                              ...params,
                              destinationCode: ap.code,
                              originCode:
                                ap.code === params.originCode
                                  ? params.destinationCode
                                  : params.originCode,
                            });
                            setOpenDropdown(null);
                          }}
                          className={`w-full flex items-center justify-between rounded-xl px-3 py-2 text-start text-xs transition-colors ${
                            ap.code === params.destinationCode
                              ? 'bg-emerald-500/20 text-emerald-200'
                              : 'hover:bg-slate-800/80 text-slate-200'
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <MapPin className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                            <div className="truncate">
                              <div className="font-bold">
                                {lang === 'ar' ? ap.cityAr : ap.cityEn}
                              </div>
                              <div className="text-[10px] text-slate-400 truncate">
                                {lang === 'ar' ? ap.countryAr : ap.countryEn}
                              </div>
                            </div>
                          </div>
                          <span className="font-latin font-bold text-emerald-300 ms-2">
                            {ap.code}
                          </span>
                        </button>
                      ))}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>

          {/* Dates */}
          <div className="md:col-span-3 grid grid-cols-2 gap-2">
            <label className="rounded-2xl bg-slate-900/75 hover:bg-slate-900 border border-slate-700/70 hover:border-emerald-400/50 px-3 py-2.5 transition-all cursor-pointer flex flex-col justify-between">
              <span className="flex items-center gap-1.5 text-[11px] text-slate-400">
                <Calendar className="h-3.5 w-3.5 text-sky-400" />
                {lang === 'ar' ? 'المغادرة' : 'Depart'}
              </span>
              <input
                type="date"
                value={params.departDate}
                onChange={(e) => {
                  const nextDep = e.target.value;
                  let nextRet = params.returnDate;
                  if (nextDep && nextRet && nextDep > nextRet) {
                    const dt = new Date(`${nextDep}T12:00:00`);
                    dt.setDate(dt.getDate() + 5);
                    nextRet = dt.toISOString().slice(0, 10);
                  }
                  onChange({ ...params, departDate: nextDep, returnDate: nextRet });
                }}
                className="mt-1 bg-transparent text-xs sm:text-sm font-bold text-white font-latin focus:outline-none w-full"
              />
            </label>

            <label
              className={`rounded-2xl bg-slate-900/75 border border-slate-700/70 px-3 py-2.5 transition-all flex flex-col justify-between ${
                params.tripType === 'oneway'
                  ? 'opacity-45 cursor-not-allowed'
                  : 'hover:bg-slate-900 hover:border-emerald-400/50 cursor-pointer'
              }`}
            >
              <span className="flex items-center gap-1.5 text-[11px] text-slate-400">
                <Calendar className="h-3.5 w-3.5 text-sky-400" />
                {lang === 'ar' ? 'العودة' : 'Return'}
              </span>
              <input
                type="date"
                disabled={params.tripType === 'oneway'}
                min={params.departDate}
                value={params.returnDate}
                onChange={(e) => onChange({ ...params, returnDate: e.target.value })}
                className="mt-1 bg-transparent text-xs sm:text-sm font-bold text-white font-latin focus:outline-none w-full disabled:cursor-not-allowed"
              />
            </label>
          </div>

          {/* Travelers & Cabin */}
          <div className="md:col-span-2 relative">
            <button
              type="button"
              onClick={() => setOpenDropdown(openDropdown === 'pax' ? null : 'pax')}
              className="w-full h-full text-start rounded-2xl bg-slate-900/75 hover:bg-slate-900 border border-slate-700/70 hover:border-emerald-400/50 px-3.5 py-2.5 transition-all flex flex-col justify-between"
            >
              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <span className="flex items-center gap-1.5">
                  <Users className="h-3.5 w-3.5 text-violet-400" />
                  {lang === 'ar' ? 'المسافرون' : 'Travelers'}
                </span>
                <ChevronDown className="h-3.5 w-3.5" />
              </div>
              <div className="mt-1 text-sm font-bold text-white truncate">
                {params.passengers} {lang === 'ar' ? (params.passengers > 1 ? 'مسافرين' : 'مسافر') : params.passengers > 1 ? 'Guests' : 'Guest'}
              </div>
              <div className="text-[11px] text-emerald-300 truncate">{cabinLabel(params.cabin)}</div>
            </button>

            <AnimatePresence>
              {openDropdown === 'pax' && (
                <motion.div
                  initial={{ opacity: 0, y: 8, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 8, scale: 0.98 }}
                  className="absolute top-full mt-2 end-0 z-50 w-64 rounded-2xl glass-panel border-emerald-400/30 p-4 shadow-2xl space-y-4"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-white">
                      {lang === 'ar' ? 'عدد المسافرين' : 'Passengers'}
                    </span>
                    <div className="flex items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() =>
                          onChange({ ...params, passengers: Math.max(1, params.passengers - 1) })
                        }
                        className="h-7 w-7 rounded-full bg-slate-800 text-white hover:bg-emerald-500 hover:text-slate-950 font-bold"
                      >
                        -
                      </button>
                      <span className="font-latin font-bold text-sm w-4 text-center">
                        {params.passengers}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          onChange({ ...params, passengers: Math.min(9, params.passengers + 1) })
                        }
                        className="h-7 w-7 rounded-full bg-slate-800 text-white hover:bg-emerald-500 hover:text-slate-950 font-bold"
                      >
                        +
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="text-xs font-bold text-slate-300">
                      {lang === 'ar' ? 'درجة السفر' : 'Cabin Class'}
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {(['economy', 'premium', 'business', 'first'] as CabinClass[]).map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => onChange({ ...params, cabin: c })}
                          className={`rounded-xl px-2.5 py-2 text-[11px] font-bold transition-all border ${
                            params.cabin === c
                              ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                              : 'bg-slate-900/70 border-slate-700/70 text-slate-300 hover:border-slate-500'
                          }`}
                        >
                          {cabinLabel(c)}
                        </button>
                      ))}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setOpenDropdown(null)}
                    className="w-full rounded-xl bg-emerald-500 py-2 text-xs font-extrabold text-slate-950 hover:bg-emerald-400 transition-colors"
                  >
                    {lang === 'ar' ? 'تأكيد' : 'Done'}
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Search Submit Button */}
          <div className="md:col-span-2">
            <button
              type="submit"
              disabled={isSearching}
              className="group relative overflow-hidden w-full h-full min-h-[58px] rounded-2xl bg-gradient-to-r from-emerald-400 via-teal-400 to-sky-400 text-slate-950 font-black text-sm shadow-[0_12px_32px_-8px_rgba(16,185,129,0.7)] hover:shadow-[0_16px_40px_-8px_rgba(16,185,129,0.9)] transition-all active:scale-[0.98] flex items-center justify-center gap-2 px-4"
            >
              <span className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/40 to-transparent group-hover:animate-shimmer-sweep" />
              <Search className={`h-4 w-4 ${isSearching ? 'animate-spin' : ''}`} />
              <span>{lang === 'ar' ? 'ابحث وقارن' : 'Compare Now'}</span>
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
