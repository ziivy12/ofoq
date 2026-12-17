import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Bell, Bookmark, Compass, Trash2, X } from 'lucide-react';
import { AIRPORT_MAP } from '../data/airports';
import { calculateTripBudget } from '../engine/tripPlannerEngine';
import type { CurrencyCode, Language, PriceAlert, TripPlan } from '../types/travel';
import { formatMoney } from '../utils/currency';

interface SavedHubDrawerProps {
  open: boolean;
  onClose: () => void;
  savedPlans: TripPlan[];
  alerts: PriceAlert[];
  lang: Language;
  currency: CurrencyCode;
  onLoadPlan: (plan: TripPlan) => void;
  onDeletePlan: (id: string) => void;
  onDeleteAlert: (id: string) => void;
}

export const SavedHubDrawer: React.FC<SavedHubDrawerProps> = ({
  open,
  onClose,
  savedPlans,
  alerts,
  lang,
  currency,
  onLoadPlan,
  onDeletePlan,
  onDeleteAlert,
}) => {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex justify-end"
        >
          <motion.div
            initial={{ x: lang === 'ar' ? -360 : 360 }}
            animate={{ x: 0 }}
            exit={{ x: lang === 'ar' ? -360 : 360 }}
            transition={{ type: 'spring', stiffness: 300, damping: 30 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md h-full glass-panel border-s border-slate-700/60 p-5 overflow-y-auto space-y-6"
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-4">
              <h3 className="text-lg font-black text-white flex items-center gap-2">
                <Bookmark className="h-5 w-5 text-emerald-400" />
                {lang === 'ar' ? 'رحلاتي وتنبيهات الأسعار' : 'My Trips & Price Alerts'}
              </h3>
              <button
                type="button"
                onClick={onClose}
                className="h-8 w-8 rounded-full bg-slate-800 text-slate-300 hover:text-white flex items-center justify-center"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Saved Trip Plans */}
            <div className="space-y-3">
              <div className="text-xs font-extrabold text-emerald-300 flex items-center gap-1.5">
                <Compass className="h-4 w-4" />
                {lang === 'ar'
                  ? `خطط الرحلات المحفوظة (${savedPlans.length})`
                  : `Saved A-to-Z Trip Plans (${savedPlans.length})`}
              </div>

              {savedPlans.length === 0 ? (
                <div className="rounded-2xl bg-slate-900/60 border border-slate-800 p-4 text-xs text-slate-400 text-center">
                  {lang === 'ar'
                    ? 'لم تحفظ أي خطة رحلة بعد — اضغط "حفظ الرحلة" من مخطط الرحلات لتجدها هنا دائماً!'
                    : 'No saved trips yet — hit "Save Trip" inside the A-to-Z planner!'}
                </div>
              ) : (
                savedPlans.map((p) => {
                  const dest = AIRPORT_MAP[p.destinationCode];
                  const b = calculateTripBudget(p);
                  return (
                    <div
                      key={p.id}
                      className="rounded-2xl bg-slate-900/80 border border-slate-800 p-3.5 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-extrabold text-white truncate">
                          {lang === 'ar'
                            ? `رحلة ${dest?.cityAr} (${p.daysCount} أيام)`
                            : `${dest?.cityEn} Trip (${p.daysCount} Days)`}
                        </div>
                        <div className="text-[11px] text-slate-400 font-latin">
                          {p.startDate} • {formatMoney(b.grandTotal, currency, lang)}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            onLoadPlan(p);
                            onClose();
                          }}
                          className="rounded-lg bg-emerald-400 px-3 py-1.5 text-[11px] font-black text-slate-950"
                        >
                          {lang === 'ar' ? 'فتح' : 'Open'}
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeletePlan(p.id)}
                          className="h-7 w-7 rounded-lg bg-slate-800 text-slate-400 hover:text-rose-400 flex items-center justify-center"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Active Price Drop Alerts */}
            <div className="space-y-3">
              <div className="text-xs font-extrabold text-amber-300 flex items-center gap-1.5">
                <Bell className="h-4 w-4" />
                {lang === 'ar'
                  ? `تنبيهات انخفاض الأسعار (${alerts.length})`
                  : `Active Fare Alerts (${alerts.length})`}
              </div>

              {alerts.length === 0 ? (
                <div className="rounded-2xl bg-slate-900/60 border border-slate-800 p-4 text-xs text-slate-400 text-center">
                  {lang === 'ar'
                    ? 'فعّل تنبيه السعر لأي مسار طيران وسنراقب لك أرخص هبوط في الأسعار.'
                    : 'Activate a price drop alert on any route to track deals.'}
                </div>
              ) : (
                alerts.map((al) => {
                  const o = AIRPORT_MAP[al.originCode];
                  const d = AIRPORT_MAP[al.destinationCode];
                  return (
                    <div
                      key={al.id}
                      className="rounded-2xl bg-slate-900/80 border border-amber-400/30 p-3.5 flex items-center justify-between gap-3"
                    >
                      <div>
                        <div className="text-xs font-extrabold text-white">
                          {lang === 'ar'
                            ? `${o?.cityAr} ← ${d?.cityAr}`
                            : `${o?.cityEn} → ${d?.cityEn}`}{' '}
                          <span className="font-latin text-amber-300">
                            ({al.originCode}-{al.destinationCode})
                          </span>
                        </div>
                        <div className="text-[11px] text-emerald-300 font-latin mt-0.5">
                          {lang === 'ar' ? 'السعر المستهدف:' : 'Target:'}{' '}
                          {formatMoney(al.targetPriceSar, currency, lang)}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onDeleteAlert(al.id)}
                        className="h-7 w-7 rounded-lg bg-slate-800 text-slate-400 hover:text-rose-400 flex items-center justify-center"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
