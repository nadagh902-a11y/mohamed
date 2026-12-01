import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  CalculationMethodId,
  MadhabId,
  PrayerLocation,
} from '../types/tasbih';
import { computeMonthlyPrayerCalendar } from '../utils/prayerTimes';

interface MawakitCalendarProps {
  now: Date;
  location: PrayerLocation;
  calculationMethod: CalculationMethodId;
  madhab: MadhabId;
}

export function MawakitCalendar({
  now,
  location,
  calculationMethod,
  madhab,
}: MawakitCalendarProps) {
  const [viewYear, setViewYear] = useState(() => now.getFullYear());
  const [viewMonth, setViewMonth] = useState(() => now.getMonth());

  const calendar = useMemo(
    () =>
      computeMonthlyPrayerCalendar(
        viewYear,
        viewMonth,
        location,
        calculationMethod,
        madhab,
        now
      ),
    [viewYear, viewMonth, location, calculationMethod, madhab, now]
  );

  const isCurrentMonth =
    viewYear === now.getFullYear() && viewMonth === now.getMonth();

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleResetToToday = () => {
    setViewYear(now.getFullYear());
    setViewMonth(now.getMonth());
  };

  return (
    <section
      aria-label="Calendrier mensuel Mawakit Salat"
      className="rounded-3xl border border-[#132A23]/10 bg-white p-4 sm:p-6 dark:border-[#EBF0ED]/10 dark:bg-[#131C19]"
    >
      {/* Header & Month Navigation */}
      <div className="flex flex-col gap-3 border-b border-[#132A23]/8 pb-4 sm:flex-row sm:items-center sm:justify-between dark:border-[#EBF0ED]/8">
        <div>
          <div className="flex items-center gap-2">
            <Calendar
              className="h-4 w-4 text-[#1B5E48] dark:text-[#34A87E]"
              aria-hidden="true"
            />
            <h2 className="font-display text-xl font-semibold capitalize text-[#132A23] dark:text-[#EBF0ED] sm:text-2xl">
              Mawakit Salat · {calendar.monthTitle}
            </h2>
          </div>
          <p className="mt-1 text-xs text-[#132A23]/60 dark:text-[#EBF0ED]/60">
            {location.city}
            {calendar.hijriSpan ? ` · ${calendar.hijriSpan}` : ''} ·{' '}
            {calendar.effectiveMethodLabel}
          </p>
        </div>

        <div className="flex items-center gap-1.5 self-start sm:self-auto">
          <button
            type="button"
            onClick={handlePrevMonth}
            aria-label="Mois précédent"
            className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border border-[#132A23]/12 bg-[#F7F8F6] text-[#132A23] transition-colors hover:bg-[#132A23]/8 dark:border-[#EBF0ED]/12 dark:bg-[#0C1210] dark:text-[#EBF0ED]"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>

          {!isCurrentMonth && (
            <button
              type="button"
              onClick={handleResetToToday}
              className="min-h-[40px] rounded-xl border border-[#132A23]/12 bg-[#F7F8F6] px-3 py-1.5 text-xs font-medium text-[#132A23] transition-colors hover:bg-[#132A23]/8 dark:border-[#EBF0ED]/12 dark:bg-[#0C1210] dark:text-[#EBF0ED] whitespace-nowrap shrink-0"
            >
              Mois actuel
            </button>
          )}

          <button
            type="button"
            onClick={handleNextMonth}
            aria-label="Mois suivant"
            className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border border-[#132A23]/12 bg-[#F7F8F6] text-[#132A23] transition-colors hover:bg-[#132A23]/8 dark:border-[#EBF0ED]/12 dark:bg-[#0C1210] dark:text-[#EBF0ED]"
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Responsive Mawakit Table */}
      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[560px] border-collapse text-left">
          <thead>
            <tr className="border-b border-[#132A23]/10 text-[11px] font-medium text-[#132A23]/60 dark:border-[#EBF0ED]/10 dark:text-[#EBF0ED]/60">
              <th className="py-2.5 pr-3 pl-2">Jour</th>
              <th className="px-2 py-2.5">
                Fajr <span className="font-arabic text-xs">الفجر</span>
              </th>
              <th className="px-2 py-2.5">
                Chourouq <span className="font-arabic text-xs">الشروق</span>
              </th>
              <th className="px-2 py-2.5">
                Dhuhr <span className="font-arabic text-xs">الظهر</span>
              </th>
              <th className="px-2 py-2.5">
                Asr <span className="font-arabic text-xs">العصر</span>
              </th>
              <th className="px-2 py-2.5">
                Maghrib <span className="font-arabic text-xs">المغرب</span>
              </th>
              <th className="px-2 py-2.5 pr-2">
                Isha <span className="font-arabic text-xs">العشاء</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#132A23]/6 dark:divide-[#EBF0ED]/6">
            {calendar.days.map((row) => (
              <tr
                key={row.day}
                className={
                  row.isToday
                    ? 'bg-[#1B5E48]/10 font-semibold text-[#132A23] dark:bg-[#34A87E]/15 dark:text-[#EBF0ED]'
                    : row.isFriday
                      ? 'bg-[#B5893A]/[0.05] text-[#132A23] dark:bg-[#D4AF6A]/[0.06] dark:text-[#EBF0ED]'
                      : 'text-[#132A23]/85 hover:bg-[#132A23]/[0.025] dark:text-[#EBF0ED]/85 dark:hover:bg-[#EBF0ED]/[0.03]'
                }
              >
                <td className="py-2.5 pr-3 pl-2 text-xs whitespace-nowrap">
                  <div className="flex items-center gap-2">
                    <span
                      className={`capitalize ${
                        row.isToday
                          ? 'text-[#1B5E48] dark:text-[#34A87E]'
                          : row.isFriday
                            ? 'font-medium text-[#9A7126] dark:text-[#D4AF6A]'
                            : 'text-[#132A23]/60 dark:text-[#EBF0ED]/60'
                      }`}
                    >
                      {row.weekdayShort}
                    </span>
                    <span className="font-mono tabular-nums">{row.day}</span>
                    {row.hijriDay && (
                      <span className="font-mono text-[11px] text-[#132A23]/45 tabular-nums dark:text-[#EBF0ED]/45">
                        · {row.hijriDay} h.
                      </span>
                    )}
                    {row.isToday && (
                      <span className="text-[11px] font-medium text-[#1B5E48] dark:text-[#34A87E]">
                        (Aujourd’hui)
                      </span>
                    )}
                  </div>
                </td>
                <td className="px-2 py-2.5 font-mono text-xs tabular-nums">
                  {row.fajr}
                </td>
                <td className="px-2 py-2.5 font-mono text-xs text-[#132A23]/55 tabular-nums dark:text-[#EBF0ED]/55">
                  {row.sunrise}
                </td>
                <td className="px-2 py-2.5 font-mono text-xs tabular-nums">
                  {row.dhuhr}
                </td>
                <td className="px-2 py-2.5 font-mono text-xs tabular-nums">
                  {row.asr}
                </td>
                <td className="px-2 py-2.5 font-mono text-xs tabular-nums">
                  {row.maghrib}
                </td>
                <td className="px-2 py-2.5 pr-2 font-mono text-xs tabular-nums">
                  {row.isha}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
