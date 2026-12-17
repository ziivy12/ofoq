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

const PERK_CARD = 'rounded-xl bg-slate-50 border border-slate-200 p-3 flex items-center gap-2 min-w-0';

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
          transition={{ duration: 0.15 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 backdrop-blur-sm p-3 sm:p-6 overflow-y-auto"
        >
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            className="relative w-full max-w-4xl max-h-[92vh] overflow-y-auto overflow-x-hidden rounded-2xl bg-white border border-slate-200 shadow-[var(--shadow-float)] p-4 sm:p-6"
          >
            {/* Close Button */}
            <button
              type="button"
              aria-label={lang === 'ar' ? 'إغلاق' : 'Close'}
              onClick={() => {
                setBookedProvider(null);
                onClose();
              }}
              className="absolute top-4 end-4 h-9 w-9 rounded-full bg-white border border-slate-200 text-slate-500 hover:bg-slate-100 hover:text-ink flex items-center justify-center transition-colors z-10"
            >
              <X className="h-4 w-4" />
            </button>

            {bookedProvider ? (
              /* Booking Confirmed View */
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.2 }}
                className="py-4 text-center space-y-5"
              >
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
                  <CheckCircle2 className="h-8 w-8" />
                </div>
                <div className="px-2">
                  <h3 className="text-xl sm:text-2xl font-bold text-ink">
                    {lang === 'ar' ? 'عرض الحجز جاهز' : 'Your booking is ready'}
                  </h3>
                  <p className="mt-1 text-sm text-slate-600">
                    {lang === 'ar'
                      ? `رقم المرجع عبر ${bookedProvider.provider.nameAr}: `
                      : `Reference via ${bookedProvider.provider.nameEn}: `}
                    <span className="font-latin font-semibold text-ink">{bookingRef}</span>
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
                    className="btn-primary px-5 py-2.5 text-sm"
                  >
                    <Compass className="h-4 w-4" />
                    {lang === 'ar' ? 'خطّط بقية رحلتك' : 'Plan the rest of your trip'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setBookedProvider(null)}
                    className="btn-secondary px-5 py-2.5 text-sm"
                  >
                    {lang === 'ar' ? 'العودة إلى المقارنة' : 'Back to providers'}
                  </button>
                </div>
              </motion.div>
            ) : (
              <div className="space-y-6">
                {/* Header */}
                <div className="pe-12">
                  <div className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700 mb-2">
                    {lang === 'ar'
                      ? `مقارنة بين ${offer.providers.length} مواقع حجز`
                      : `Compared across ${offer.providers.length} booking sites`}
                  </div>
                  <h3 className="text-xl sm:text-2xl font-bold text-ink">
                    {lang === 'ar' ? 'اختر موقع الحجز' : 'Choose where to book'}
                  </h3>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                  <div className="lg:col-span-7 space-y-4 min-w-0">
                    <BoardingPass3D
                      offer={offer}
                      departDate={departDate}
                      passengers={passengers}
                      lang={lang}
                      currency={currency}
                    />

                    {/* Included Perks */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-sm">
                      <div className={PERK_CARD}>
                        <Luggage className="h-4 w-4 text-brand-600 shrink-0" />
                        <div className="min-w-0">
                          <div className="text-xs text-slate-500">
                            {lang === 'ar' ? 'الأمتعة' : 'Baggage'}
                          </div>
                          <div className="font-semibold text-ink font-latin truncate">
                            {offer.baggageKg > 0
                              ? `${offer.baggageKg}kg + ${offer.carryOnKg}kg`
                              : `${offer.carryOnKg}kg Cabin`}
                          </div>
                        </div>
                      </div>
                      <div className={PERK_CARD}>
                        <Utensils className="h-4 w-4 text-brand-600 shrink-0" />
                        <div className="min-w-0">
                          <div className="text-xs text-slate-500">
                            {lang === 'ar' ? 'الوجبات' : 'Meals'}
                          </div>
                          <div className="font-semibold text-ink truncate">
                            {offer.hasMeal
                              ? lang === 'ar'
                                ? 'مشمولة'
                                : 'Included'
                              : lang === 'ar'
                              ? 'مدفوعة'
                              : 'Paid'}
                          </div>
                        </div>
                      </div>
                      <div className={PERK_CARD}>
                        <Wifi className="h-4 w-4 text-brand-600 shrink-0" />
                        <div className="min-w-0">
                          <div className="text-xs text-slate-500">Wi-Fi</div>
                          <div className="font-semibold text-ink truncate">
                            {offer.hasWifi
                              ? lang === 'ar'
                                ? 'متاح'
                                : 'Onboard'
                              : lang === 'ar'
                              ? 'غير متاح'
                              : 'N/A'}
                          </div>
                        </div>
                      </div>
                      <div className={PERK_CARD}>
                        <Leaf className="h-4 w-4 text-emerald-600 shrink-0" />
                        <div className="min-w-0">
                          <div className="text-xs text-slate-500">CO₂</div>
                          <div className="font-semibold text-ink font-latin truncate">{offer.co2Kg} kg</div>
                        </div>
                      </div>
                    </div>

                    {offer.inbound && (
                      <div className="rounded-xl bg-white border border-slate-200 p-3.5 flex flex-wrap items-center justify-between gap-2 text-sm">
                        <div className="flex items-center gap-2 min-w-0">
                          <Plane className="h-4 w-4 text-brand-600 rotate-180 shrink-0" />
                          <span className="font-semibold text-ink">
                            {lang === 'ar' ? 'رحلة العودة:' : 'Return flight:'}
                          </span>
                          <span className="font-latin text-slate-600">
                            {offer.inbound.originCode} → {offer.inbound.destinationCode}
                          </span>
                        </div>
                        <div className="font-latin font-semibold text-ink">
                          {offer.inbound.departureTime} – {offer.inbound.arrivalTime}{' '}
                          <span className="font-normal text-slate-500">
                            ({formatDuration(offer.inbound.durationMinutes, lang)})
                          </span>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Multi-Provider Price List */}
                  <div className="lg:col-span-5 space-y-2.5 min-w-0">
                    <div className="text-xs font-semibold text-slate-500 flex flex-wrap items-center justify-between gap-2 px-1">
                      <span>
                        {lang === 'ar'
                          ? `الأسعار لـ ${passengers} ${passengers > 1 ? 'مسافرين' : 'مسافر'}`
                          : `Total for ${passengers} ${passengers > 1 ? 'travellers' : 'traveller'}`}
                      </span>
                      <span className="font-medium">
                        {lang === 'ar' ? 'من الأرخص للأغلى' : 'Lowest price first'}
                      </span>
                    </div>

                    {offer.providers.map((q, idx) => {
                      const isCheapest = idx === 0;
                      return (
                        <div
                          key={q.provider.id}
                          className={`rounded-xl p-3.5 border transition-colors flex items-center justify-between gap-3 ${
                            isCheapest
                              ? 'bg-accent-50 border-accent-200'
                              : 'bg-white border-slate-200 hover:border-slate-300'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap min-w-0">
                              <span
                                className="h-2.5 w-2.5 rounded-full shrink-0"
                                style={{ backgroundColor: q.provider.accentColor }}
                              />
                              <span className="font-semibold text-sm text-ink truncate">
                                {lang === 'ar' ? q.provider.nameAr : q.provider.nameEn}
                              </span>
                              {isCheapest && (
                                <span className="rounded-full bg-accent-500 px-2 py-0.5 text-[11px] font-semibold text-white">
                                  {lang === 'ar' ? 'الأرخص' : 'Cheapest'}
                                </span>
                              )}
                            </div>
                            <div className="mt-1 flex items-center gap-2 text-xs text-slate-500 min-w-0">
                              <span className="flex items-center gap-0.5 text-slate-600 font-latin shrink-0">
                                <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                                {q.provider.rating}
                              </span>
                              <span>•</span>
                              <span className="truncate">
                                {lang === 'ar' ? q.provider.badgeAr : q.provider.badgeEn}
                              </span>
                            </div>
                            {q.freeCancel && (
                              <div className="mt-1 flex items-center gap-1 text-xs text-emerald-600">
                                <ShieldCheck className="h-3 w-3 shrink-0" />
                                {lang === 'ar' ? 'إلغاء مجاني خلال 24 ساعة' : 'Free 24h cancellation'}
                              </div>
                            )}
                          </div>

                          <div className="text-end shrink-0">
                            <div
                              className={`font-latin text-base font-bold ${
                                isCheapest ? 'text-accent-600' : 'text-ink'
                              }`}
                            >
                              {formatMoney(q.priceSar * passengers, currency, lang)}
                            </div>
                            <button
                              type="button"
                              onClick={() => handleBook(q)}
                              className={`mt-1.5 inline-flex items-center gap-1 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                                isCheapest
                                  ? 'bg-accent-500 text-white hover:bg-accent-600'
                                  : 'bg-white border border-slate-300 text-ink hover:border-brand-500 hover:bg-brand-50'
                              }`}
                            >
                              <span>{lang === 'ar' ? 'اختر' : 'Select'}</span>
                              <ExternalLink className="h-3 w-3" />
                            </button>
                          </div>
                        </div>
                      );
                    })}

                    {/* Trip Planner Handoff */}
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onPlanTripWithFlight(offer);
                      }}
                      className="btn-secondary w-full mt-2 p-3 text-sm"
                    >
                      <Compass className="h-4 w-4 text-brand-600" />
                      {lang === 'ar' ? 'أضف هذه الرحلة إلى مخطط الرحلة' : 'Add this flight to the trip planner'}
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
