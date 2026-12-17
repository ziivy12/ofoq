import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeftRight,
  ArrowUpDown,
  Calendar,
  ChevronDown,
  MapPin,
  PlaneLanding,
  PlaneTakeoff,
  Search,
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

/* Shared field styles */
const FIELD_BASE =
  'w-full h-full min-w-0 text-start rounded-xl bg-white border px-3.5 py-2.5 transition-colors';
const FIELD_IDLE = 'border-slate-200 hover:border-slate-300';
const FIELD_ACTIVE = 'border-brand-500 ring-2 ring-brand-100';
const FIELD_LABEL = 'flex items-center gap-1.5 text-xs font-semibold text-slate-500';
const DROPDOWN_ANIM = {
  initial: { opacity: 0, y: 4 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: 4 },
  transition: { duration: 0.15 },
};
const DROPDOWN_PANEL =
  'absolute top-full mt-2 z-50 rounded-xl bg-white border border-slate-200 shadow-[var(--shadow-float)]';
const SEARCH_INPUT =
  'w-full rounded-lg bg-white border border-slate-200 px-3 py-2 text-sm text-ink placeholder-slate-400 focus:border-brand-500 focus:ring-2 focus:ring-brand-100 focus:outline-none mb-2';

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
      premium: { ar: 'السياحية المميزة', en: 'Premium Economy' },
      business: { ar: 'رجال الأعمال', en: 'Business' },
      first: { ar: 'الدرجة الأولى', en: 'First' },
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
        className="rounded-2xl bg-white border border-slate-200 shadow-[var(--shadow-raised)] p-4 sm:p-5"
      >
        {/* Top Row: Trip Type + Popular destinations */}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-lg bg-slate-100 p-1">
            {(['roundtrip', 'oneway'] as TripType[]).map((tt) => (
              <button
                key={tt}
                type="button"
                onClick={() => onChange({ ...params, tripType: tt })}
                aria-pressed={params.tripType === tt}
                className={`rounded-md px-4 py-1.5 text-sm font-semibold transition-colors ${
                  params.tripType === tt
                    ? 'bg-brand-600 text-white shadow-sm'
                    : 'text-slate-600 hover:text-ink'
                }`}
              >
                {tt === 'roundtrip'
                  ? lang === 'ar'
                    ? 'ذهاب وعودة'
                    : 'Round trip'
                  : lang === 'ar'
                  ? 'ذهاب فقط'
                  : 'One way'}
              </button>
            ))}
          </div>

          <div className="flex min-w-0 max-w-full items-center gap-1.5 overflow-x-auto pb-0.5">
            <span className="text-xs text-slate-500 shrink-0 me-1">
              {lang === 'ar' ? 'وجهات شائعة:' : 'Popular:'}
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
                  className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium transition-colors border ${
                    active
                      ? 'bg-brand-50 border-brand-300 text-brand-700'
                      : 'bg-white border-slate-200 text-slate-600 hover:border-brand-300 hover:text-brand-700'
                  }`}
                >
                  {lang === 'ar' ? ap.cityAr : ap.cityEn}
                </button>
              );
            })}
          </div>
        </div>

        {/* Main Inputs Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-stretch">
          {/* Origin + Swap + Destination */}
          <div className="sm:col-span-2 lg:col-span-4 grid grid-cols-1 sm:grid-cols-2 gap-3 relative min-w-0">
            {/* Origin Selector */}
            <div className="relative min-w-0">
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setOpenDropdown(openDropdown === 'origin' ? null : 'origin');
                }}
                className={`${FIELD_BASE} ${openDropdown === 'origin' ? FIELD_ACTIVE : FIELD_IDLE}`}
              >
                <div className={FIELD_LABEL}>
                  <PlaneTakeoff className="h-3.5 w-3.5 text-brand-600" />
                  <span>{lang === 'ar' ? 'من' : 'From'}</span>
                </div>
                <div className="mt-1 flex items-baseline justify-between gap-2 min-w-0">
                  <span className="font-semibold text-ink text-base truncate">
                    {lang === 'ar' ? origin.cityAr : origin.cityEn}
                  </span>
                  <span className="font-latin text-xs font-semibold text-brand-700 bg-brand-50 px-1.5 py-0.5 rounded-md shrink-0">
                    {origin.code}
                  </span>
                </div>
                <div className="text-xs text-slate-500 truncate mt-0.5 pe-10 sm:pe-0">
                  {lang === 'ar' ? origin.airportNameAr : origin.airportNameEn}
                </div>
              </button>

              <AnimatePresence>
                {openDropdown === 'origin' && (
                  <motion.div
                    {...DROPDOWN_ANIM}
                    className={`${DROPDOWN_PANEL} start-0 w-full sm:w-80 p-2.5`}
                  >
                    <input
                      type="text"
                      autoFocus
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder={
                        lang === 'ar'
                          ? 'ابحث باسم المدينة أو رمز المطار'
                          : 'Search city or airport code'
                      }
                      className={SEARCH_INPUT}
                    />
                    <div className="max-h-60 overflow-y-auto space-y-0.5 pe-1">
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
                          className={`w-full flex items-center justify-between rounded-lg px-3 py-2 text-start text-sm transition-colors ${
                            ap.code === params.originCode
                              ? 'bg-brand-50 text-brand-800'
                              : 'hover:bg-slate-50 text-ink'
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <MapPin className="h-4 w-4 text-slate-400 shrink-0" />
                            <div className="min-w-0">
                              <div className="font-semibold truncate">
                                {lang === 'ar' ? ap.cityAr : ap.cityEn}
                              </div>
                              <div className="text-xs text-slate-500 truncate">
                                {lang === 'ar' ? ap.countryAr : ap.countryEn}
                              </div>
                            </div>
                          </div>
                          <span className="font-latin text-xs font-semibold text-slate-600 ms-2 shrink-0">
                            {ap.code}
                          </span>
                        </button>
                      ))}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Swap Button (end-aligned on mobile, centred between fields from sm) */}
            <div className="pointer-events-none absolute inset-x-0 top-1/2 z-20 flex -translate-y-1/2 justify-end pe-3 sm:justify-center sm:pe-0">
              <button
                type="button"
                onClick={handleSwap}
                aria-label={lang === 'ar' ? 'تبديل المطارات' : 'Swap airports'}
                className="pointer-events-auto flex h-9 w-9 items-center justify-center rounded-full bg-white border border-slate-200 text-brand-700 shadow-sm hover:border-brand-400 hover:bg-brand-50 transition-colors"
              >
                <motion.span
                  className="flex"
                  animate={{ rotate: swapSpin }}
                  transition={{ duration: 0.25, ease: 'easeOut' }}
                >
                  <ArrowUpDown className="h-4 w-4 sm:hidden" />
                  <ArrowLeftRight className="hidden h-4 w-4 sm:block" />
                </motion.span>
              </button>
            </div>

            {/* Destination Selector */}
            <div className="relative min-w-0">
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setOpenDropdown(openDropdown === 'dest' ? null : 'dest');
                }}
                className={`${FIELD_BASE} ${openDropdown === 'dest' ? FIELD_ACTIVE : FIELD_IDLE}`}
              >
                <div className={FIELD_LABEL}>
                  <PlaneLanding className="h-3.5 w-3.5 text-brand-600" />
                  <span>{lang === 'ar' ? 'إلى' : 'To'}</span>
                </div>
                <div className="mt-1 flex items-baseline justify-between gap-2 min-w-0">
                  <span className="font-semibold text-ink text-base truncate">
                    {lang === 'ar' ? dest.cityAr : dest.cityEn}
                  </span>
                  <span className="font-latin text-xs font-semibold text-brand-700 bg-brand-50 px-1.5 py-0.5 rounded-md shrink-0">
                    {dest.code}
                  </span>
                </div>
                <div className="text-xs text-slate-500 truncate mt-0.5">
                  {lang === 'ar' ? dest.countryAr : dest.countryEn}
                </div>
              </button>

              <AnimatePresence>
                {openDropdown === 'dest' && (
                  <motion.div
                    {...DROPDOWN_ANIM}
                    className={`${DROPDOWN_PANEL} start-0 w-full sm:w-80 p-2.5`}
                  >
                    <input
                      type="text"
                      autoFocus
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder={
                        lang === 'ar'
                          ? 'ابحث عن وجهة: طوكيو، إسطنبول، المالديف'
                          : 'Search destination: Tokyo, London, Maldives'
                      }
                      className={SEARCH_INPUT}
                    />
                    <div className="max-h-60 overflow-y-auto space-y-0.5 pe-1">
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
                          className={`w-full flex items-center justify-between rounded-lg px-3 py-2 text-start text-sm transition-colors ${
                            ap.code === params.destinationCode
                              ? 'bg-brand-50 text-brand-800'
                              : 'hover:bg-slate-50 text-ink'
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <MapPin className="h-4 w-4 text-slate-400 shrink-0" />
                            <div className="min-w-0">
                              <div className="font-semibold truncate">
                                {lang === 'ar' ? ap.cityAr : ap.cityEn}
                              </div>
                              <div className="text-xs text-slate-500 truncate">
                                {lang === 'ar' ? ap.countryAr : ap.countryEn}
                              </div>
                            </div>
                          </div>
                          <span className="font-latin text-xs font-semibold text-slate-600 ms-2 shrink-0">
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
          <div className="sm:col-span-2 lg:col-span-4 grid grid-cols-1 sm:grid-cols-2 gap-3 min-w-0">
            <label
              className={`${FIELD_BASE} ${FIELD_IDLE} focus-within:border-brand-500 focus-within:ring-2 focus-within:ring-brand-100 cursor-pointer flex flex-col justify-between`}
            >
              <span className={FIELD_LABEL}>
                <Calendar className="h-3.5 w-3.5 text-brand-600" />
                {lang === 'ar' ? 'تاريخ المغادرة' : 'Depart'}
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
                className="mt-1 bg-transparent text-sm font-semibold text-ink font-latin focus:outline-none w-full min-w-0"
              />
            </label>

            <label
              className={`${FIELD_BASE} flex flex-col justify-between ${
                params.tripType === 'oneway'
                  ? 'border-slate-200 bg-slate-50 opacity-60 cursor-not-allowed'
                  : `${FIELD_IDLE} focus-within:border-brand-500 focus-within:ring-2 focus-within:ring-brand-100 cursor-pointer`
              }`}
            >
              <span className={FIELD_LABEL}>
                <Calendar className="h-3.5 w-3.5 text-brand-600" />
                {lang === 'ar' ? 'تاريخ العودة' : 'Return'}
              </span>
              <input
                type="date"
                disabled={params.tripType === 'oneway'}
                min={params.departDate}
                value={params.returnDate}
                onChange={(e) => onChange({ ...params, returnDate: e.target.value })}
                className="mt-1 bg-transparent text-sm font-semibold text-ink font-latin focus:outline-none w-full min-w-0 disabled:cursor-not-allowed disabled:text-slate-400"
              />
            </label>
          </div>

          {/* Travelers & Cabin */}
          <div className="lg:col-span-2 relative min-w-0">
            <button
              type="button"
              onClick={() => setOpenDropdown(openDropdown === 'pax' ? null : 'pax')}
              className={`${FIELD_BASE} ${openDropdown === 'pax' ? FIELD_ACTIVE : FIELD_IDLE} flex flex-col justify-between`}
            >
              <div className={`${FIELD_LABEL} w-full justify-between`}>
                <span className="flex items-center gap-1.5">
                  <Users className="h-3.5 w-3.5 text-brand-600" />
                  {lang === 'ar' ? 'المسافرون والدرجة' : 'Travellers & cabin'}
                </span>
                <ChevronDown
                  className={`h-4 w-4 shrink-0 text-slate-400 transition-transform ${
                    openDropdown === 'pax' ? 'rotate-180' : ''
                  }`}
                />
              </div>
              <div className="mt-1 text-base font-semibold text-ink truncate w-full">
                {params.passengers} {lang === 'ar' ? (params.passengers > 1 ? 'مسافرين' : 'مسافر') : params.passengers > 1 ? 'Adults' : 'Adult'}
              </div>
              <div className="text-xs text-slate-500 truncate w-full">{cabinLabel(params.cabin)}</div>
            </button>

            <AnimatePresence>
              {openDropdown === 'pax' && (
                <motion.div
                  {...DROPDOWN_ANIM}
                  className={`${DROPDOWN_PANEL} end-0 w-full sm:w-72 p-4 space-y-4`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-sm font-semibold text-ink">
                      {lang === 'ar' ? 'عدد المسافرين' : 'Passengers'}
                    </span>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        aria-label={lang === 'ar' ? 'إنقاص' : 'Decrease'}
                        onClick={() =>
                          onChange({ ...params, passengers: Math.max(1, params.passengers - 1) })
                        }
                        className="h-8 w-8 rounded-lg border border-slate-300 bg-white text-ink font-semibold hover:border-brand-500 hover:text-brand-700 transition-colors disabled:opacity-40"
                        disabled={params.passengers <= 1}
                      >
                        -
                      </button>
                      <span className="font-latin font-semibold text-base text-ink w-4 text-center">
                        {params.passengers}
                      </span>
                      <button
                        type="button"
                        aria-label={lang === 'ar' ? 'زيادة' : 'Increase'}
                        onClick={() =>
                          onChange({ ...params, passengers: Math.min(9, params.passengers + 1) })
                        }
                        className="h-8 w-8 rounded-lg border border-slate-300 bg-white text-ink font-semibold hover:border-brand-500 hover:text-brand-700 transition-colors disabled:opacity-40"
                        disabled={params.passengers >= 9}
                      >
                        +
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="text-xs font-semibold text-slate-500">
                      {lang === 'ar' ? 'درجة السفر' : 'Cabin class'}
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {(['economy', 'premium', 'business', 'first'] as CabinClass[]).map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => onChange({ ...params, cabin: c })}
                          className={`rounded-lg px-2.5 py-2 text-xs font-semibold transition-colors border ${
                            params.cabin === c
                              ? 'bg-brand-50 border-brand-500 text-brand-700'
                              : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'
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
                    className="w-full rounded-lg bg-brand-600 py-2 text-sm font-semibold text-white hover:bg-brand-700 transition-colors"
                  >
                    {lang === 'ar' ? 'تم' : 'Done'}
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Search Submit Button */}
          <div className="lg:col-span-2 min-w-0">
            <button
              type="submit"
              disabled={isSearching}
              className="btn-primary w-full h-full min-h-[56px] rounded-xl px-5 text-base shadow-sm disabled:cursor-wait disabled:opacity-80"
            >
              <Search className={`h-5 w-5 ${isSearching ? 'animate-pulse' : ''}`} />
              <span>
                {isSearching
                  ? lang === 'ar'
                    ? 'جارٍ البحث…'
                    : 'Searching…'
                  : lang === 'ar'
                  ? 'بحث'
                  : 'Search'}
              </span>
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
