import { BellOff, Clock, Volume2 } from 'lucide-react';
import { PrayerId } from '../types/tasbih';
import { PRAYER_META } from '../utils/prayerTimes';

interface AdhanAlarmOverlayProps {
  prayerId: PrayerId;
  scheduledTimeLabel: string;
  cityLabel: string;
  isTestPreview?: boolean;
  onStop: () => void;
  onSnooze: () => void;
}

export function AdhanAlarmOverlay({
  prayerId,
  scheduledTimeLabel,
  cityLabel,
  isTestPreview = false,
  onStop,
  onSnooze,
}: AdhanAlarmOverlayProps) {
  const meta = PRAYER_META[prayerId];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="adhan-overlay-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0C1210]/80 px-4 backdrop-blur-md"
    >
      <div className="w-full max-w-md rounded-3xl border border-[#EBF0ED]/15 bg-[#131C19] p-6 text-center text-[#EBF0ED] shadow-2xl sm:p-8">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#B5893A]/20 text-[#D4AF6A]">
          <Volume2 className="h-7 w-7" aria-hidden="true" />
        </div>

        <p className="mt-4 text-xs font-medium text-[#D4AF6A]">
          {isTestPreview ? 'Aperçu du réveil Adhan' : 'Appel à la prière'}
          {cityLabel ? ` · ${cityLabel}` : ''}
        </p>

        <p dir="rtl" className="mt-3 font-arabic text-4xl leading-relaxed text-[#EBF0ED]">
          أذان {meta.arabic}
        </p>

        <h2
          id="adhan-overlay-title"
          className="mt-1 font-display text-3xl font-semibold tracking-tight text-white"
        >
          Prière du {meta.french}
        </h2>

        <p className="mt-2 font-mono text-2xl font-semibold text-[#34A87E] tabular-nums">
          {scheduledTimeLabel}
        </p>

        <p dir="rtl" className="mt-3 font-arabic text-lg text-[#EBF0ED]/70">
          حي على الصلاة · حي على الفلاح
        </p>

        <div className="mt-7 flex flex-col gap-3 sm:flex-row">
          <button
            type="button"
            onClick={onStop}
            className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#1B5E48] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#154A39] focus-visible:outline-2 focus-visible:outline-[#34A87E]"
          >
            <BellOff className="h-4 w-4" aria-hidden="true" />
            <span>Arrêter l’Adhan</span>
          </button>

          {!isTestPreview && (
            <button
              type="button"
              onClick={onSnooze}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-[#EBF0ED]/15 bg-[#0C1210] px-4 py-3 text-sm font-medium text-[#EBF0ED] transition-colors hover:bg-[#EBF0ED]/10 focus-visible:outline-2 focus-visible:outline-[#34A87E]"
            >
              <Clock className="h-4 w-4" aria-hidden="true" />
              <span>+5 min</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
