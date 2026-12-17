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
          transition={{ duration: 0.2 }}
          onClick={onClose}
          className="fixed inset-0 z-50 bg-ink/50 flex justify-end"
        >
          <motion.div
            initial={{ x: lang === 'ar' ? -360 : 360 }}
            animate={{ x: 0 }}
            exit={{ x: lang === 'ar' ? -360 : 360 }}
            transition={{ type: 'tween', ease: 'easeOut', duration: 0.25 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md h-full bg-white border-s border-slate-200 shadow-[var(--shadow-float)] p-5 overflow-y-auto space-y-6"
          >
            <div className="flex items-center justify-between gap-3 border-b border-slate-200 pb-4">
              <h3 className="text-lg font-bold text-ink flex items-center gap-2 min-w-0">
                <Bookmark className="h-5 w-5 text-brand-600 shrink-0" />
                <span className="truncate">
                  {lang === 'ar' ? 'رحلاتي وتنبيهات الأسعار' : 'My trips & price alerts'}
                </span>
              </h3>
              <button
                type="button"
                onClick={onClose}
                aria-label={lang === 'ar' ? 'إغلاق' : 'Close'}
                className="h-9 w-9 shrink-0 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-ink flex items-center justify-center transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Saved trip plans */}
            <div className="space-y-3">
              <div className="text-sm font-semibold text-ink flex items-center gap-1.5">
                <Compass className="h-4 w-4 text-brand-600" />
                {lang === 'ar'
                  ? `خطط الرحلات المحفوظة (${savedPlans.length})`
                  : `Saved trip plans (${savedPlans.length})`}
              </div>

              {savedPlans.length === 0 ? (
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 text-sm text-slate-500 text-center">
                  {lang === 'ar'
                    ? 'لم تحفظ أي خطة رحلة بعد. اضغط "حفظ الرحلة" في مخطط الرحلة لتظهر هنا.'
                    : 'No saved trips yet. Use "Save trip" in the Trip planner to keep one here.'}
                </div>
              ) : (
                savedPlans.map((p) => {
                  const dest = AIRPORT_MAP[p.destinationCode];
                  const b = calculateTripBudget(p);
                  return (
                    <div
                      key={p.id}
                      className="rounded-xl bg-white border border-slate-200 shadow-[var(--shadow-card)] p-3.5 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-ink truncate">
                          {lang === 'ar'
                            ? `رحلة ${dest?.cityAr} (${p.daysCount} أيام)`
                            : `${dest?.cityEn} trip (${p.daysCount} days)`}
                        </div>
                        <div className="text-xs text-slate-500 font-latin">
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
                          className="rounded-lg bg-brand-600 hover:bg-brand-700 px-3 py-1.5 text-xs font-semibold text-white transition-colors"
                        >
                          {lang === 'ar' ? 'فتح' : 'Open'}
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeletePlan(p.id)}
                          aria-label={lang === 'ar' ? 'حذف' : 'Delete'}
                          className="h-8 w-8 rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 flex items-center justify-center transition-colors"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Active price alerts */}
            <div className="space-y-3">
              <div className="text-sm font-semibold text-ink flex items-center gap-1.5">
                <Bell className="h-4 w-4 text-brand-600" />
                {lang === 'ar'
                  ? `تنبيهات انخفاض الأسعار (${alerts.length})`
                  : `Price alerts (${alerts.length})`}
              </div>

              {alerts.length === 0 ? (
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 text-sm text-slate-500 text-center">
                  {lang === 'ar'
                    ? 'فعّل تنبيه السعر لأي مسار وسنُعلمك عند انخفاض السعر.'
                    : 'Turn on a price alert for any route and we’ll let you know when fares drop.'}
                </div>
              ) : (
                alerts.map((al) => {
                  const o = AIRPORT_MAP[al.originCode];
                  const d = AIRPORT_MAP[al.destinationCode];
                  return (
                    <div
                      key={al.id}
                      className="rounded-xl bg-white border border-slate-200 shadow-[var(--shadow-card)] p-3.5 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-ink truncate">
                          {lang === 'ar'
                            ? `${o?.cityAr} ← ${d?.cityAr}`
                            : `${o?.cityEn} → ${d?.cityEn}`}{' '}
                          <span className="font-latin text-xs font-medium text-slate-500">
                            ({al.originCode}-{al.destinationCode})
                          </span>
                        </div>
                        <div className="text-xs text-slate-600 font-latin mt-0.5">
                          {lang === 'ar' ? 'السعر المستهدف:' : 'Target:'}{' '}
                          <span className="font-semibold text-brand-700">
                            {formatMoney(al.targetPriceSar, currency, lang)}
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onDeleteAlert(al.id)}
                        aria-label={lang === 'ar' ? 'حذف' : 'Delete'}
                        className="h-8 w-8 shrink-0 rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 flex items-center justify-center transition-colors"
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
