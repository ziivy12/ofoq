import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  CheckCircle2,
  Compass,
  ExternalLink,
  Leaf,
  Luggage,
  Plane,
  ShieldCheck,
  Sparkles,
  Star,
  Utensils,
  Wifi,
  X,
} from 'lucide-react';
import type { CurrencyCode, FlightOffer, Language, ProviderQuote } from '../types/travel';
import { formatDuration, formatMoney } from '../utils/currency';
import { BoardingPass3D } from './BoardingPass3D';

interface FlightDealModalProps {
  offer: FlightOffer | null;
  departDate: string;
  passengers: number;
  lang: Language;
  currency: CurrencyCode;
  onClose: () => void;
  onPlanTripWithFlight: (offer: FlightOffer) => void;
}

export const FlightDealModal: React.FC<FlightDealModalProps> = ({
  offer,
  departDate,
  passengers,
  lang,
  currency,
  onClose,
  onPlanTripWithFlight,
}) => {
  const [bookedProvider, setBookedProvider] = useState<ProviderQuote | null>(null);
  const [bookingRef, setBookingRef] = useState<string>('');

  const handleBook = (quote: ProviderQuote) => {
    const refCode = `OFQ-${Math.random().toString(36).substring(2, 7).toUpperCase()}`;
    setBookingRef(refCode);
    setBookedProvider(quote);
  };

  return (
    <AnimatePresence>
      {offer && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-md p-3 sm:p-6 overflow-y-auto"
        >
          <motion.div
            initial={{ opacity: 0, y: 28, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 300, damping: 26 }}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-4xl max-h-[92vh] overflow-y-auto rounded-3xl glass-panel border-emerald-400/30 p-5 sm:p-7"
          >
            {/* Close Button */}
            <button
              type="button"
              onClick={() => {
                setBookedProvider(null);
                onClose();
              }}
              className="absolute top-4 end-4 h-9 w-9 rounded-full bg-slate-800/80 hover:bg-slate-700 text-slate-300 hover:text-white flex items-center justify-center transition-colors z-10"
            >
              <X className="h-4 w-4" />
            </button>

            {bookedProvider ? (
              /* Booking Confirmed Celebration View */
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="py-6 text-center space-y-5"
              >
                <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500/20 border border-emerald-400/50 text-emerald-300 shadow-[0_0_35px_rgba(16,185,129,0.45)]">
                  <CheckCircle2 className="h-9 w-9" />
                </div>
                <div>
                  <h3 className="text-2xl font-black text-white">
                    {lang === 'ar'
                      ? 'تم تجهيز عرض الحجز بأقل سعر!'
                      : 'Lowest-Fare Booking Ready!'}
                  </h3>
                  <p className="mt-1 text-sm text-slate-300">
                    {lang === 'ar'
                      ? `رقم المرجع عبر ${bookedProvider.provider.nameAr}: `
                      : `Reference via ${bookedProvider.provider.nameEn}: `}
                    <span className="font-latin font-extrabold text-emerald-300">{bookingRef}</span>
                  </p>
                </div>

                <div className="max-w-lg mx-auto text-start">
                  <BoardingPass3D
                    offer={offer}
                    departDate={departDate}
                    passengers={passengers}
                    lang={lang}
                    currency={currency}
                  />
                </div>

                <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setBookedProvider(null);
                      onClose();
                      onPlanTripWithFlight(offer);
                    }}
                    className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-400 to-sky-400 px-6 py-3 text-sm font-black text-slate-950 shadow-lg hover:brightness-110 transition-all"
                  >
                    <Compass className="h-4 w-4" />
                    {lang === 'ar'
                      ? 'الآن خطّط رحلتك كاملة من أ إلى ي لهذه التذكرة'
                      : 'Now Plan Your Full A-to-Z Trip for This Flight'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setBookedProvider(null)}
                    className="rounded-2xl border border-slate-700 bg-slate-900/80 px-5 py-3 text-sm font-bold text-slate-200 hover:bg-slate-800"
                  >
                    {lang === 'ar' ? 'العودة لمقارنة المواقع' : 'Back to Providers'}
                  </button>
                </div>
              </motion.div>
            ) : (
              <div className="space-y-6">
                {/* Header */}
                <div>
                  <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 border border-emerald-400/35 px-3 py-1 text-xs font-bold text-emerald-300 mb-2">
                    <Sparkles className="h-3.5 w-3.5" />
                    {lang === 'ar'
                      ? `مقارنة مباشرة عبر ${offer.providers.length} مواقع حجز`
                      : `Live comparison across ${offer.providers.length} booking sites`}
                  </div>
                  <h3 className="text-xl sm:text-2xl font-black text-white">
                    {lang === 'ar'
                      ? 'اختر أرخص موقع لحجز تذكرتك'
                      : 'Choose the Cheapest Provider to Book'}
                  </h3>
                </div>

                {/* Interactive 3D Boarding Pass Preview */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                  <div className="lg:col-span-7 space-y-4">
                    <BoardingPass3D
                      offer={offer}
                      departDate={departDate}
                      passengers={passengers}
                      lang={lang}
                      currency={currency}
                    />

                    {/* Included Perks & Return Segment */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                      <div className="rounded-2xl bg-slate-900/80 border border-slate-800 p-3 flex items-center gap-2">
                        <Luggage className="h-4 w-4 text-emerald-400 shrink-0" />
                        <div>
                          <div className="text-[10px] text-slate-400">
                            {lang === 'ar' ? 'الأمتعة' : 'Baggage'}
                          </div>
                          <div className="font-bold text-white font-latin">
                            {offer.baggageKg > 0
                              ? `${offer.baggageKg}kg + ${offer.carryOnKg}kg`
                              : `${offer.carryOnKg}kg Cabin`}
                          </div>
                        </div>
                      </div>
                      <div className="rounded-2xl bg-slate-900/80 border border-slate-800 p-3 flex items-center gap-2">
                        <Utensils className="h-4 w-4 text-amber-400 shrink-0" />
                        <div>
                          <div className="text-[10px] text-slate-400">
                            {lang === 'ar' ? 'الوجبات' : 'Meals'}
                          </div>
                          <div className="font-bold text-white">
                            {offer.hasMeal
                              ? lang === 'ar'
                                ? 'مشمولة حلال'
                                : 'Included'
                              : lang === 'ar'
                              ? 'اختياري'
                              : 'Paid'}
                          </div>
                        </div>
                      </div>
                      <div className="rounded-2xl bg-slate-900/80 border border-slate-800 p-3 flex items-center gap-2">
                        <Wifi className="h-4 w-4 text-sky-400 shrink-0" />
                        <div>
                          <div className="text-[10px] text-slate-400">Wi-Fi</div>
                          <div className="font-bold text-white">
                            {offer.hasWifi
                              ? lang === 'ar'
                                ? 'متاح على الطائرة'
                                : 'Onboard'
                              : lang === 'ar'
                              ? 'غير متاح'
                              : 'N/A'}
                          </div>
                        </div>
                      </div>
                      <div className="rounded-2xl bg-slate-900/80 border border-slate-800 p-3 flex items-center gap-2">
                        <Leaf className="h-4 w-4 text-teal-400 shrink-0" />
                        <div>
                          <div className="text-[10px] text-slate-400">CO₂</div>
                          <div className="font-bold text-white font-latin">{offer.co2Kg} kg</div>
                        </div>
                      </div>
                    </div>

                    {offer.inbound && (
                      <div className="rounded-2xl bg-slate-900/75 border border-slate-700/60 p-3.5 flex items-center justify-between text-xs">
                        <div className="flex items-center gap-2">
                          <Plane className="h-4 w-4 text-sky-400 rotate-180" />
                          <span className="font-bold text-white">
                            {lang === 'ar' ? 'رحلة العودة:' : 'Return Flight:'}
                          </span>
                          <span className="font-latin text-slate-300">
                            {offer.inbound.originCode} → {offer.inbound.destinationCode}
                          </span>
                        </div>
                        <div className="font-latin font-bold text-sky-300">
                          {offer.inbound.departureTime} – {offer.inbound.arrivalTime} (
                          {formatDuration(offer.inbound.durationMinutes, lang)})
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Wego-Style Multi-Provider Price List */}
                  <div className="lg:col-span-5 space-y-2.5">
                    <div className="text-xs font-bold text-slate-300 flex items-center justify-between px-1">
                      <span>
                        {lang === 'ar'
                          ? `الأسعار لـ ${passengers} ${passengers > 1 ? 'مسافرين' : 'مسافر'}`
                          : `Total for ${passengers} ${passengers > 1 ? 'travelers' : 'traveler'}`}
                      </span>
                      <span className="text-emerald-400">
                        {lang === 'ar' ? 'مرتبة من الأرخص' : 'Sorted lowest first'}
                      </span>
                    </div>

                    {offer.providers.map((q, idx) => {
                      const isCheapest = idx === 0;
                      return (
                        <div
                          key={q.provider.id}
                          className={`rounded-2xl p-3.5 border transition-all flex items-center justify-between gap-3 ${
                            isCheapest
                              ? 'bg-emerald-500/12 border-emerald-400/60 shadow-[0_0_25px_-8px_rgba(16,185,129,0.5)]'
                              : 'bg-slate-900/70 border-slate-700/60 hover:border-slate-500'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span
                                className="h-2.5 w-2.5 rounded-full shrink-0"
                                style={{ backgroundColor: q.provider.accentColor }}
                              />
                              <span className="font-bold text-sm text-white truncate">
                                {lang === 'ar' ? q.provider.nameAr : q.provider.nameEn}
                              </span>
                              {isCheapest && (
                                <span className="rounded-full bg-emerald-400 px-2 py-0.5 text-[10px] font-black text-slate-950">
                                  {lang === 'ar' ? 'الأرخص' : 'CHEAPEST'}
                                </span>
                              )}
                            </div>
                            <div className="mt-1 flex items-center gap-2 text-[11px] text-slate-400">
                              <span className="flex items-center gap-0.5 text-amber-300 font-latin">
                                <Star className="h-3 w-3 fill-amber-300" />
                                {q.provider.rating}
                              </span>
                              <span>•</span>
                              <span className="truncate">
                                {lang === 'ar' ? q.provider.badgeAr : q.provider.badgeEn}
                              </span>
                            </div>
                            {q.freeCancel && (
                              <div className="mt-1 flex items-center gap-1 text-[10px] text-emerald-300">
                                <ShieldCheck className="h-3 w-3" />
                                {lang === 'ar' ? 'إلغاء مجاني خلال 24 ساعة' : 'Free 24h cancellation'}
                              </div>
                            )}
                          </div>

                          <div className="text-end shrink-0">
                            <div className="font-latin text-base font-black text-white">
                              {formatMoney(q.priceSar * passengers, currency, lang)}
                            </div>
                            <button
                              type="button"
                              onClick={() => handleBook(q)}
                              className={`mt-1.5 inline-flex items-center gap-1 rounded-xl px-3.5 py-1.5 text-xs font-extrabold transition-all ${
                                isCheapest
                                  ? 'bg-emerald-400 text-slate-950 hover:bg-emerald-300'
                                  : 'bg-slate-800 text-white hover:bg-slate-700'
                              }`}
                            >
                              <span>{lang === 'ar' ? 'اختر العرض' : 'Select'}</span>
                              <ExternalLink className="h-3 w-3" />
                            </button>
                          </div>
                        </div>
                      );
                    })}

                    {/* Direct A-to-Z Trip Planner Handoff */}
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onPlanTripWithFlight(offer);
                      }}
                      className="w-full mt-2 rounded-2xl border border-sky-400/45 bg-gradient-to-r from-sky-500/20 via-emerald-500/20 to-teal-500/20 hover:from-sky-500/30 hover:to-emerald-500/30 p-3.5 text-xs font-bold text-white flex items-center justify-center gap-2 transition-all"
                    >
                      <Compass className="h-4 w-4 text-emerald-300" />
                      {lang === 'ar'
                        ? 'دمج التذكرة وتخطيط الرحلة كاملة من أ إلى ي'
                        : 'Bundle Flight & Build Full Trip Plan'}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
