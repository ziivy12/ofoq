import React from 'react';
import { Luggage, Plane, ShieldCheck, Wifi } from 'lucide-react';
import { AIRPORT_MAP } from '../data/airports';
import type { CurrencyCode, FlightOffer, Language } from '../types/travel';
import { formatDuration, formatMoney } from '../utils/currency';
import { TiltCard3D } from './TiltCard3D';

interface BoardingPass3DProps {
  offer: FlightOffer;
  departDate: string;
  passengers: number;
  lang: Language;
  currency: CurrencyCode;
}

export const BoardingPass3D: React.FC<BoardingPass3DProps> = ({
  offer,
  departDate,
  passengers,
  lang,
  currency,
}) => {
  const origin = AIRPORT_MAP[offer.outbound.originCode];
  const dest = AIRPORT_MAP[offer.outbound.destinationCode];
  const topQuote = offer.providers[0];

  return (
    <TiltCard3D maxTilt={5} className="rounded-2xl">
      <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[var(--shadow-raised)]">
        {/* Header Strip */}
        <div className="flex flex-wrap items-center justify-between gap-3 bg-brand-700 px-5 py-4 text-white">
          <div className="flex min-w-0 items-center gap-3">
            <div
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-white/30 font-latin text-sm font-bold text-white"
              style={{ backgroundColor: offer.airline.primaryColor }}
            >
              {offer.airline.code}
            </div>
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold">
                {lang === 'ar' ? offer.airline.nameAr : offer.airline.nameEn}
              </div>
              <div className="truncate font-latin text-xs text-brand-100">
                {offer.outbound.flightNumber} • {offer.outbound.aircraft}
              </div>
            </div>
          </div>

          <div className="text-end">
            <span className="inline-flex items-center rounded-full bg-white/15 px-2.5 py-0.5 text-xs font-semibold text-white">
              {lang === 'ar' ? `وفّر ${offer.savingsPercent}%` : `Save ${offer.savingsPercent}%`}
            </span>
            <div className="mt-1 font-latin text-lg font-bold text-white">
              {formatMoney(offer.cheapestPriceSar * passengers, currency, lang)}
            </div>
          </div>
        </div>

        <div className="px-5 pb-5">
          {/* Route Display */}
          <div className="my-5 grid grid-cols-3 items-center gap-2">
            <div className="min-w-0">
              <div className="font-latin text-3xl font-bold tracking-tight text-ink">
                {offer.outbound.originCode}
              </div>
              <div className="mt-0.5 truncate text-xs text-slate-500">
                {lang === 'ar' ? origin?.cityAr : origin?.cityEn}
              </div>
              <div className="mt-1 font-latin text-sm font-semibold text-ink">
                {offer.outbound.departureTime}
              </div>
            </div>

            <div className="flex min-w-0 flex-col items-center">
              <span className="mb-1 text-xs text-slate-500">
                {formatDuration(offer.outbound.durationMinutes, lang)}
              </span>
              <div className="relative flex w-full items-center">
                <span className="h-2 w-2 shrink-0 rounded-full border-2 border-brand-600 bg-white" />
                <div className="h-px flex-1 bg-slate-300" />
                <Plane className="mx-1 h-4 w-4 shrink-0 text-brand-600 rtl:-scale-x-100" />
                <div className="h-px flex-1 bg-slate-300" />
                <span className="h-2 w-2 shrink-0 rounded-full bg-brand-600" />
              </div>
              <span
                className={`mt-1 text-center text-xs font-medium ${
                  offer.outbound.stops === 0 ? 'text-emerald-600' : 'text-slate-500'
                }`}
              >
                {offer.outbound.stops === 0
                  ? lang === 'ar'
                    ? 'مباشرة'
                    : 'Direct'
                  : lang === 'ar'
                  ? `توقف واحد (${offer.outbound.layoverCode})`
                  : `1 stop (${offer.outbound.layoverCode})`}
              </span>
            </div>

            <div className="min-w-0 text-end">
              <div className="font-latin text-3xl font-bold tracking-tight text-ink">
                {offer.outbound.destinationCode}
              </div>
              <div className="mt-0.5 truncate text-xs text-slate-500">
                {lang === 'ar' ? dest?.cityAr : dest?.cityEn}
              </div>
              <div className="mt-1 font-latin text-sm font-semibold text-ink">
                {offer.outbound.arrivalTime}
                {offer.outbound.nextDayArrival && (
                  <sup className="ms-1 text-xs font-semibold text-rose-600">+1</sup>
                )}
              </div>
            </div>
          </div>

          {/* Ticket Perforation */}
          <div className="relative my-3 flex items-center">
            <div className="-ms-8 h-6 w-6 shrink-0 rounded-full border border-slate-200 bg-white" />
            <div className="mx-2 flex-1 border-t border-dashed border-slate-300" />
            <div className="-me-8 h-6 w-6 shrink-0 rounded-full border border-slate-200 bg-white" />
          </div>

          {/* Bottom Metadata & Barcode */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="grid min-w-0 grid-cols-3 gap-4 text-sm">
              <div className="min-w-0">
                <div className="text-xs text-slate-500">{lang === 'ar' ? 'التاريخ' : 'Date'}</div>
                <div className="font-latin font-semibold text-ink">{departDate}</div>
              </div>
              <div className="min-w-0">
                <div className="text-xs text-slate-500">{lang === 'ar' ? 'الأمتعة' : 'Baggage'}</div>
                <div className="flex items-center gap-1 font-latin font-semibold text-ink">
                  <Luggage className="h-3.5 w-3.5 text-brand-600" />
                  {offer.baggageKg > 0 ? `${offer.baggageKg}kg` : '7kg'}
                </div>
              </div>
              <div className="min-w-0">
                <div className="text-xs text-slate-500">{lang === 'ar' ? 'أرخص موقع' : 'Best via'}</div>
                <div className="max-w-[110px] truncate font-semibold text-brand-700">
                  {lang === 'ar' ? topQuote.provider.nameAr : topQuote.provider.nameEn}
                </div>
              </div>
            </div>

            {/* Barcode */}
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1.5 text-slate-400">
                {offer.hasWifi && <Wifi className="h-3.5 w-3.5" />}
                <ShieldCheck className="h-3.5 w-3.5" />
              </div>
              <div className="flex h-9 items-end gap-[2px] rounded-md border border-slate-200 bg-white px-2 py-1">
                {[3, 1, 2, 1, 4, 2, 1, 3, 2, 1, 2, 3, 1, 2, 1, 3].map((w, idx) => (
                  <span key={idx} className="inline-block h-full bg-ink" style={{ width: `${w}px` }} />
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </TiltCard3D>
  );
};
