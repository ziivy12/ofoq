import React from 'react';
import { Luggage, Plane, ShieldCheck, Sparkles, Wifi } from 'lucide-react';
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
    <TiltCard3D maxTilt={11} className="rounded-3xl">
      <div className="relative overflow-hidden rounded-3xl border border-emerald-400/35 bg-gradient-to-br from-[#0b1933] via-[#0a1328] to-[#061826] p-5 shadow-[0_25px_65px_-18px_rgba(16,185,129,0.45)]">
        {/* Holographic sheen bands */}
        <div
          className="pointer-events-none absolute -top-24 -right-24 h-56 w-56 rounded-full blur-3xl opacity-35"
          style={{ background: offer.airline.primaryColor }}
        />
        <div className="pointer-events-none absolute -bottom-24 -left-20 h-48 w-48 rounded-full bg-emerald-400/20 blur-3xl" />

        {/* Header Strip */}
        <div className="relative flex items-center justify-between border-b border-dashed border-slate-600/60 pb-4">
          <div className="flex items-center gap-3">
            <div
              className="flex h-11 w-11 items-center justify-center rounded-2xl font-latin font-black text-white shadow-lg text-sm"
              style={{
                background: `linear-gradient(135deg, ${offer.airline.primaryColor}, ${offer.airline.secondaryColor})`,
              }}
            >
              {offer.airline.code}
            </div>
            <div>
              <div className="text-sm font-bold text-white">
                {lang === 'ar' ? offer.airline.nameAr : offer.airline.nameEn}
              </div>
              <div className="text-[11px] text-slate-400 font-latin">
                {offer.outbound.flightNumber} • {offer.outbound.aircraft}
              </div>
            </div>
          </div>

          <div className="text-end">
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 border border-emerald-400/40 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300">
              <Sparkles className="h-3 w-3" />
              {lang === 'ar' ? `وفّر ${offer.savingsPercent}%` : `Save ${offer.savingsPercent}%`}
            </span>
            <div className="mt-1 text-lg font-black text-white font-latin">
              {formatMoney(offer.cheapestPriceSar * passengers, currency, lang)}
            </div>
          </div>
        </div>

        {/* Big Route Display */}
        <div className="relative my-5 grid grid-cols-3 items-center gap-2">
          <div>
            <div className="font-latin text-3xl sm:text-4xl font-black tracking-tight text-white">
              {offer.outbound.originCode}
            </div>
            <div className="text-xs text-slate-300 mt-0.5">
              {lang === 'ar' ? origin?.cityAr : origin?.cityEn}
            </div>
            <div className="font-latin text-sm font-bold text-amber-300 mt-1">
              {offer.outbound.departureTime}
            </div>
          </div>

          <div className="flex flex-col items-center">
            <span className="text-[11px] text-slate-400 font-medium mb-1">
              {formatDuration(offer.outbound.durationMinutes, lang)}
            </span>
            <div className="relative flex w-full items-center">
              <span className="h-2 w-2 rounded-full bg-amber-400" />
              <div className="h-[2px] flex-1 bg-gradient-to-r from-amber-400 via-emerald-400 to-sky-400" />
              <Plane className="mx-1 h-4 w-4 text-emerald-300 shrink-0" />
              <div className="h-[2px] flex-1 bg-gradient-to-r from-emerald-400 to-sky-400" />
              <span className="h-2 w-2 rounded-full bg-sky-400" />
            </div>
            <span className="mt-1 text-[10px] text-emerald-300 font-semibold">
              {offer.outbound.stops === 0
                ? lang === 'ar'
                  ? 'رحلة مباشرة'
                  : 'Direct Flight'
                : lang === 'ar'
                ? `توقف واحد (${offer.outbound.layoverCode})`
                : `1 Stop (${offer.outbound.layoverCode})`}
            </span>
          </div>

          <div className="text-end">
            <div className="font-latin text-3xl sm:text-4xl font-black tracking-tight text-white">
              {offer.outbound.destinationCode}
            </div>
            <div className="text-xs text-slate-300 mt-0.5">
              {lang === 'ar' ? dest?.cityAr : dest?.cityEn}
            </div>
            <div className="font-latin text-sm font-bold text-emerald-300 mt-1">
              {offer.outbound.arrivalTime}
              {offer.outbound.nextDayArrival && <sup className="text-[10px] text-rose-300 ms-1">+1</sup>}
            </div>
          </div>
        </div>

        {/* Ticket Perforation Cutouts */}
        <div className="relative my-3 flex items-center">
          <div className="-ms-8 h-6 w-6 rounded-full bg-[#030712] border-e border-emerald-400/25" />
          <div className="flex-1 border-t border-dashed border-slate-600/70 mx-2" />
          <div className="-me-8 h-6 w-6 rounded-full bg-[#030712] border-s border-emerald-400/25" />
        </div>

        {/* Bottom Metadata & Barcode */}
        <div className="relative flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="grid grid-cols-3 gap-4 text-xs">
            <div>
              <div className="text-[10px] text-slate-400">{lang === 'ar' ? 'التاريخ' : 'DATE'}</div>
              <div className="font-latin font-bold text-slate-100">{departDate}</div>
            </div>
            <div>
              <div className="text-[10px] text-slate-400">{lang === 'ar' ? 'الأمتعة' : 'BAGGAGE'}</div>
              <div className="font-latin font-bold text-slate-100 flex items-center gap-1">
                <Luggage className="h-3.5 w-3.5 text-emerald-400" />
                {offer.baggageKg > 0 ? `${offer.baggageKg}kg` : '7kg'}
              </div>
            </div>
            <div>
              <div className="text-[10px] text-slate-400">{lang === 'ar' ? 'أرخص مزوّد' : 'BEST VIA'}</div>
              <div className="font-bold text-emerald-300 truncate max-w-[110px]">
                {lang === 'ar' ? topQuote.provider.nameAr : topQuote.provider.nameEn}
              </div>
            </div>
          </div>

          {/* Stylized Boarding Barcode */}
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1.5 text-[11px] text-slate-300">
              {offer.hasWifi && <Wifi className="h-3.5 w-3.5 text-sky-400" />}
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
            </div>
            <div className="flex h-9 items-end gap-[2px] rounded-lg bg-white/95 px-2 py-1">
              {[3, 1, 2, 1, 4, 2, 1, 3, 2, 1, 2, 3, 1, 2, 1, 3].map((w, idx) => (
                <span
                  key={idx}
                  className="bg-slate-950 h-full inline-block"
                  style={{ width: `${w}px` }}
                />
              ))}
            </div>
          </div>
        </div>
      </div>
    </TiltCard3D>
  );
};
