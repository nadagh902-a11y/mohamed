import {
  Bell,
  BellOff,
  Calendar,
  Compass,
  LocateFixed,
  MapPin,
  Play,
  Search,
  Square,
  Sunrise,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { ALGERIA_WILAYAS, INTERNATIONAL_CITIES } from '../data/locations';
import {
  AdhanSoundId,
  CalculationMethodId,
  MadhabId,
  PrayerAlarmSettings,
  PrayerId,
  PrayerLocation,
} from '../types/tasbih';
import { ADHAN_SOUND_OPTIONS } from '../utils/adhanAudio';
import {
  DailyPrayerSchedule,
  formatArabicDate,
  formatCoordsLabel,
  formatCountdown,
  formatGregorianDateFr,
  PRAYER_METHOD_OPTIONS,
} from '../utils/prayerTimes';
import { MawakitCalendar } from './MawakitCalendar';

interface PrayerPanelProps {
  now: Date;
  settings: PrayerAlarmSettings;
  schedule: DailyPrayerSchedule | null;
  gpsLoading: boolean;
  gpsError: string | null;
  previewSoundId: AdhanSoundId | null;
  notificationPermission: NotificationPermission | 'unsupported';
  wakeLockSupported: boolean;
  wakeLockActive: boolean;
  onRequestGps: () => void;
  onSelectManualCity: (location: PrayerLocation) => void;
  onToggleMasterAlarm: () => void;
  onTogglePrayerAlarm: (prayerId: PrayerId) => void;
  onChangeSound: (sound: AdhanSoundId) => void;
  onApplySoundToAll: (sound: AdhanSoundId) => void;
  onChangePrayerSound: (prayerId: PrayerId, sound: AdhanSoundId) => void;
  onChangeOffset: (offset: number) => void;
  onChangeMethod: (method: CalculationMethodId) => void;
  onChangeMadhab: (madhab: MadhabId) => void;
  onTogglePreviewSound: (soundId: AdhanSoundId) => void;
  onTriggerTestAlarmOverlay: () => void;
  onRequestNotificationPermission: () => void;
  onToggleKeepScreenAwake: () => void;
}

const OFFSET_OPTIONS = [
  { value: 0, label: 'À l’heure' },
  { value: -5, label: '-5 min' },
  { value: -10, label: '-10 min' },
  { value: -15, label: '-15 min' },
];

export function PrayerPanel({
  now,
  settings,
  schedule,
  gpsLoading,
  gpsError,
  previewSoundId,
  notificationPermission,
  wakeLockSupported,
  wakeLockActive,
  onRequestGps,
  onSelectManualCity,
  onToggleMasterAlarm,
  onTogglePrayerAlarm,
  onChangeSound,
  onApplySoundToAll,
  onChangePrayerSound,
  onChangeOffset,
  onChangeMethod,
  onChangeMadhab,
  onTogglePreviewSound,
  onTriggerTestAlarmOverlay,
  onRequestNotificationPermission,
  onToggleKeepScreenAwake,
}: PrayerPanelProps) {
  const [cityPickerOpen, setCityPickerOpen] = useState(false);
  const [cityRegion, setCityRegion] = useState<'dz' | 'intl'>('dz');
  const [cityQuery, setCityQuery] = useState('');
  const [subTab, setSubTab] = useState<'today' | 'calendar'>('today');

  const filteredCities = useMemo(() => {
    const source = cityRegion === 'dz' ? ALGERIA_WILAYAS : INTERNATIONAL_CITIES;
    const normalizedQuery = cityQuery
      .trim()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
    if (!normalizedQuery) return source;
    return source.filter((item) => {
      const normalizedCity = item.city
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '');
      const normalizedCountry = item.country
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '');
      return (
        normalizedCity.includes(normalizedQuery) ||
        normalizedCountry.includes(normalizedQuery) ||
        (item.code && item.code.includes(normalizedQuery)) ||
        (item.arabic && item.arabic.includes(cityQuery.trim()))
      );
    });
  }, [cityRegion, cityQuery]);

  const hijriDate = formatArabicDate(now);
  const gregorianDate = formatGregorianDateFr(now);
  const location = settings.location;

  const msToNext = schedule
    ? Math.max(0, schedule.nextPrayer.time.getTime() - now.getTime())
    : 0;

  return (
    <div className="space-y-6">
      {/* Top Overview: GPS Location + Next Prayer Countdown */}
      <section className="rounded-3xl border border-[#132A23]/10 bg-white p-5 sm:p-7 dark:border-[#EBF0ED]/10 dark:bg-[#131C19]">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          {/* Left: Location & Date */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#132A23]/60 dark:text-[#EBF0ED]/60">
              <span className="capitalize">{gregorianDate}</span>
              {hijriDate && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{hijriDate}</span>
                </>
              )}
            </div>

            <div className="flex flex-wrap items-baseline gap-2.5">
              <h1 className="font-display text-2xl font-semibold tracking-tight text-[#132A23] dark:text-[#EBF0ED] sm:text-3xl">
                {location ? location.city : 'Localisation requise'}
              </h1>
              {location?.country && (
                <span className="text-sm text-[#132A23]/60 dark:text-[#EBF0ED]/60">
                  {location.country}
                </span>
              )}
            </div>

            {location && (
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#132A23]/60 tabular-nums dark:text-[#EBF0ED]/60">
                <span>
                  {location.source === 'gps' ? 'GPS automatique' : 'Ville sélectionnée'}
                </span>
                <span aria-hidden="true">·</span>
                <span>{formatCoordsLabel(location.latitude, location.longitude)}</span>
                {schedule && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1">
                      <Compass className="h-3.5 w-3.5" aria-hidden="true" />
                      Qibla {schedule.qiblaDegrees}° {schedule.qiblaCardinal}
                    </span>
                  </>
                )}
              </div>
            )}

            {/* GPS & Manual City Actions */}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={onRequestGps}
                disabled={gpsLoading}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#1B5E48] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#154A39] disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-[#1B5E48] dark:bg-[#34A87E] dark:text-[#0C1210] dark:hover:bg-[#2C936E] whitespace-nowrap shrink-0"
              >
                <LocateFixed
                  className={`h-4 w-4 ${gpsLoading ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                <span>
                  {gpsLoading
                    ? 'Recherche GPS…'
                    : location?.source === 'gps'
                      ? 'Actualiser le GPS'
                      : 'Localiser par GPS'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setCityPickerOpen((prev) => !prev)}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#132A23]/12 bg-[#F7F8F6] px-4 py-2 text-xs font-medium text-[#132A23] transition-colors hover:bg-[#132A23]/6 focus-visible:outline-2 focus-visible:outline-[#1B5E48] dark:border-[#EBF0ED]/12 dark:bg-[#0C1210] dark:text-[#EBF0ED] dark:hover:bg-[#EBF0ED]/10 whitespace-nowrap shrink-0"
              >
                <MapPin className="h-4 w-4" aria-hidden="true" />
                <span>{cityPickerOpen ? 'Fermer la liste' : 'Choisir wilaya / ville'}</span>
              </button>
            </div>

            {gpsError && (
              <p className="text-xs text-[#B5893A] dark:text-[#D4AF6A]">{gpsError}</p>
            )}
          </div>

          {/* Right: Next Prayer Focal Counter */}
          {schedule && (
            <div className="rounded-2xl border border-[#132A23]/10 bg-[#F7F8F6] px-5 py-4 dark:border-[#EBF0ED]/10 dark:bg-[#0C1210] lg:min-w-[290px]">
              <div className="flex items-center justify-between gap-4">
                <span className="text-xs font-medium text-[#132A23]/65 dark:text-[#EBF0ED]/65">
                  {schedule.nextPrayer.isTomorrow
                    ? 'Prochaine prière (demain)'
                    : 'Prochaine prière'}
                </span>
                <span dir="rtl" className="font-arabic text-lg text-[#1B5E48] dark:text-[#34A87E]">
                  {schedule.nextPrayer.arabic}
                </span>
              </div>

              <div className="mt-1 flex items-baseline justify-between gap-4">
                <span className="font-display text-2xl font-semibold text-[#132A23] dark:text-[#EBF0ED]">
                  {schedule.nextPrayer.french}
                </span>
                <span className="font-mono text-2xl font-semibold text-[#1B5E48] tabular-nums dark:text-[#34A87E]">
                  {schedule.nextPrayer.formattedTime}
                </span>
              </div>

              <div className="mt-2 border-t border-[#132A23]/8 pt-2 font-mono text-xs text-[#132A23]/70 tabular-nums dark:border-[#EBF0ED]/8 dark:text-[#EBF0ED]/70">
                Dans {formatCountdown(msToNext)}
              </div>
            </div>
          )}
        </div>

        {/* Manual Wilaya & City Picker */}
        {cityPickerOpen && (
          <div className="mt-5 border-t border-[#132A23]/8 pt-4 dark:border-[#EBF0ED]/8">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="inline-flex items-center gap-1 rounded-xl bg-[#F7F8F6] p-1 dark:bg-[#0C1210]">
                <button
                  type="button"
                  onClick={() => {
                    setCityRegion('dz');
                    setCityQuery('');
                  }}
                  className={`min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    cityRegion === 'dz'
                      ? 'bg-white text-[#1B5E48] shadow-xs dark:bg-[#1A2622] dark:text-[#34A87E]'
                      : 'text-[#132A23]/65 dark:text-[#EBF0ED]/65'
                  }`}
                >
                  Algérie (58 wilayas)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCityRegion('intl');
                    setCityQuery('');
                  }}
                  className={`min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    cityRegion === 'intl'
                      ? 'bg-white text-[#1B5E48] shadow-xs dark:bg-[#1A2622] dark:text-[#34A87E]'
                      : 'text-[#132A23]/65 dark:text-[#EBF0ED]/65'
                  }`}
                >
                  Autres villes
                </button>
              </div>

              <div className="relative flex-1 sm:max-w-xs">
                <Search
                  className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#132A23]/40 dark:text-[#EBF0ED]/40"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={cityQuery}
                  onChange={(e) => setCityQuery(e.target.value)}
                  placeholder={
                    cityRegion === 'dz'
                      ? 'Rechercher une wilaya ou un n° (ex. 16, Oran)…'
                      : 'Rechercher une ville…'
                  }
                  className="min-h-[40px] w-full rounded-xl border border-[#132A23]/12 bg-[#F7F8F6] py-2 pr-3 pl-9 text-xs text-[#132A23] placeholder:text-[#132A23]/45 focus:border-[#1B5E48] focus:outline-none dark:border-[#EBF0ED]/12 dark:bg-[#0C1210] dark:text-[#EBF0ED] dark:placeholder:text-[#EBF0ED]/40"
                />
              </div>
            </div>

            {filteredCities.length === 0 ? (
              <p className="mt-3 text-xs text-[#132A23]/55 dark:text-[#EBF0ED]/55">
                Aucune localisation trouvée pour « {cityQuery} ».
              </p>
            ) : (
              <div className="mt-3 grid max-h-64 grid-cols-2 gap-2 overflow-y-auto pr-1 sm:grid-cols-3 lg:grid-cols-4">
                {filteredCities.map((c) => {
                  const isSelected =
                    location &&
                    location.source === 'manual' &&
                    location.city === c.city;
                  return (
                    <button
                      key={`${c.code || ''}-${c.city}`}
                      type="button"
                      onClick={() => {
                        onSelectManualCity({
                          latitude: c.latitude,
                          longitude: c.longitude,
                          city: c.city,
                          country: c.country,
                          source: 'manual',
                          updatedAt: Date.now(),
                        });
                        setCityPickerOpen(false);
                      }}
                      className={`flex min-h-[42px] items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs font-medium transition-colors ${
                        isSelected
                          ? 'bg-[#1B5E48] text-white dark:bg-[#34A87E] dark:text-[#0C1210]'
                          : 'border border-[#132A23]/12 bg-[#F7F8F6] text-[#132A23]/85 hover:border-[#132A23]/25 hover:text-[#132A23] dark:border-[#EBF0ED]/12 dark:bg-[#0C1210] dark:text-[#EBF0ED]/85 dark:hover:text-[#EBF0ED]'
                      }`}
                    >
                      <span className="truncate">
                        {c.code ? (
                          <span
                            className={`mr-1.5 font-mono text-[11px] tabular-nums ${
                              isSelected
                                ? 'opacity-80'
                                : 'text-[#132A23]/50 dark:text-[#EBF0ED]/50'
                            }`}
                          >
                            {c.code}
                          </span>
                        ) : null}
                        {c.city}
                      </span>
                      {c.arabic && (
                        <span
                          dir="rtl"
                          className={`font-arabic text-xs shrink-0 ${
                            isSelected
                              ? 'opacity-90'
                              : 'text-[#132A23]/55 dark:text-[#EBF0ED]/55'
                          }`}
                        >
                          {c.arabic}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </section>

      {/* Sub-view Switcher: Aujourd'hui vs Calendrier Mawakit Salat */}
      <div
        role="tablist"
        aria-label="Vue des horaires de prière"
        className="inline-flex w-full sm:w-auto items-center gap-1 rounded-2xl border border-[#132A23]/10 bg-white p-1.5 dark:border-[#EBF0ED]/10 dark:bg-[#131C19]"
      >
        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'today'}
          onClick={() => setSubTab('today')}
          className={`flex-1 sm:flex-initial min-h-[40px] rounded-xl px-4 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
            subTab === 'today'
              ? 'bg-[#1B5E48] text-white dark:bg-[#34A87E] dark:text-[#0C1210]'
              : 'text-[#132A23]/70 hover:text-[#132A23] dark:text-[#EBF0ED]/70 dark:hover:text-[#EBF0ED]'
          }`}
        >
          Aujourd’hui & Réveil
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'calendar'}
          onClick={() => setSubTab('calendar')}
          className={`inline-flex flex-1 sm:flex-initial min-h-[40px] items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
            subTab === 'calendar'
              ? 'bg-[#1B5E48] text-white dark:bg-[#34A87E] dark:text-[#0C1210]'
              : 'text-[#132A23]/70 hover:text-[#132A23] dark:text-[#EBF0ED]/70 dark:hover:text-[#EBF0ED]'
          }`}
        >
          <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Calendrier Mawakit Salat</span>
        </button>
      </div>

      {subTab === 'calendar' ? (
        location ? (
          <MawakitCalendar
            now={now}
            location={location}
            calculationMethod={settings.calculationMethod}
            madhab={settings.madhab}
          />
        ) : (
          <section className="rounded-3xl border border-[#132A23]/10 bg-white p-8 text-center dark:border-[#EBF0ED]/10 dark:bg-[#131C19]">
            <p className="text-sm text-[#132A23]/70 dark:text-[#EBF0ED]/70">
              Activez le GPS ou choisissez une ville ci-dessus pour afficher le calendrier mensuel Mawakit Salat.
            </p>
          </section>
        )
      ) : (
        /* Main 2-column grid on desktop: Prayer Times + Per-Prayer Sound & Adhan Settings */
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
          {/* Prayer Times Schedule with Per-Prayer Ringtones */}
          <section className="rounded-3xl border border-[#132A23]/10 bg-white p-5 sm:p-6 dark:border-[#EBF0ED]/10 dark:bg-[#131C19] lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[#132A23]/8 dark:border-[#EBF0ED]/8">
              <div>
                <h2 className="font-display text-xl font-semibold text-[#132A23] dark:text-[#EBF0ED]">
                  Horaires & sonneries du jour
                </h2>
                {schedule && (
                  <p className="text-xs text-[#132A23]/55 dark:text-[#EBF0ED]/55">
                    Méthode : {schedule.effectiveMethodLabel} ·{' '}
                    {settings.madhab === 'hanafi' ? 'Asr Hanafi' : 'Asr standard'}
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={onToggleMasterAlarm}
                aria-pressed={settings.masterEnabled}
                className={`inline-flex min-h-[40px] items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  settings.masterEnabled
                    ? 'bg-[#1B5E48]/12 text-[#1B5E48] dark:bg-[#34A87E]/18 dark:text-[#34A87E]'
                    : 'border border-[#132A23]/12 bg-[#F7F8F6] text-[#132A23]/65 dark:border-[#EBF0ED]/12 dark:bg-[#0C1210] dark:text-[#EBF0ED]/65'
                }`}
              >
                {settings.masterEnabled ? (
                  <>
                    <Bell className="h-4 w-4" aria-hidden="true" />
                    <span>Réveil Adhan activé</span>
                  </>
                ) : (
                  <>
                    <BellOff className="h-4 w-4" aria-hidden="true" />
                    <span>Réveil Adhan coupé</span>
                  </>
                )}
              </button>
            </div>

            {!schedule ? (
              <div className="py-10 text-center">
                <p className="text-sm text-[#132A23]/70 dark:text-[#EBF0ED]/70">
                  Activez le GPS ou choisissez une ville ci-dessus pour calculer vos horaires de prière précis.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[#132A23]/8 dark:divide-[#EBF0ED]/8">
                {schedule.slots.map((slot) => {
                  const isNext =
                    !schedule.nextPrayer.isTomorrow &&
                    schedule.nextPrayer.id === slot.id;
                  const isSunrise = !slot.isAdhanPrayer;
                  const prayerId = slot.id as PrayerId;
                  const alarmOn =
                    !isSunrise &&
                    settings.masterEnabled &&
                    settings.prayers[prayerId];

                  const prayerSound =
                    !isSunrise
                      ? settings.prayerSounds?.[prayerId] || settings.sound
                      : settings.sound;
                  const isThisPreviewPlaying = previewSoundId === prayerSound;

                  const adjustedTime =
                    !isSunrise && settings.offsetMinutes !== 0
                      ? new Date(slot.time.getTime() + settings.offsetMinutes * 60_000)
                      : null;

                  return (
                    <div
                      key={slot.id}
                      className={`flex flex-col gap-2.5 py-3.5 px-2.5 rounded-xl transition-colors sm:flex-row sm:items-center sm:justify-between ${
                        isNext
                          ? 'bg-[#1B5E48]/[0.06] dark:bg-[#34A87E]/[0.08]'
                          : ''
                      }`}
                    >
                      {/* Left: Prayer Name & Time */}
                      <div className="flex items-center justify-between gap-3 sm:min-w-[180px]">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span
                              className={`text-sm font-semibold ${
                                isNext
                                  ? 'text-[#1B5E48] dark:text-[#34A87E]'
                                  : 'text-[#132A23] dark:text-[#EBF0ED]'
                              }`}
                            >
                              {slot.french}
                            </span>
                            <span
                              dir="rtl"
                              className="font-arabic text-base text-[#132A23]/70 dark:text-[#EBF0ED]/70"
                            >
                              {slot.arabic}
                            </span>
                            {isNext && (
                              <span className="text-xs font-medium text-[#B5893A] dark:text-[#D4AF6A]">
                                · Prochaine
                              </span>
                            )}
                          </div>
                          {adjustedTime && alarmOn && (
                            <p className="text-[11px] text-[#132A23]/55 tabular-nums dark:text-[#EBF0ED]/55">
                              Réveil à{' '}
                              {adjustedTime.toLocaleTimeString('fr-FR', {
                                hour: '2-digit',
                                minute: '2-digit',
                                hour12: false,
                              })}
                            </p>
                          )}
                        </div>

                        <span
                          className={`font-mono text-lg font-semibold tabular-nums sm:hidden ${
                            isNext
                              ? 'text-[#1B5E48] dark:text-[#34A87E]'
                              : 'text-[#132A23] dark:text-[#EBF0ED]'
                          }`}
                        >
                          {slot.formattedTime}
                        </span>
                      </div>

                      {/* Right: Desktop Time + Per-Prayer Sound Selector + Bell Toggle */}
                      <div className="flex items-center justify-between gap-2 sm:justify-end">
                        <span
                          className={`hidden font-mono text-lg font-semibold tabular-nums sm:inline sm:mr-2 ${
                            isNext
                              ? 'text-[#1B5E48] dark:text-[#34A87E]'
                              : 'text-[#132A23] dark:text-[#EBF0ED]'
                          }`}
                        >
                          {slot.formattedTime}
                        </span>

                        {isSunrise ? (
                          <span
                            title="Lever du soleil (pas d’Adhan)"
                            className="inline-flex min-h-[40px] items-center gap-1.5 text-xs text-[#132A23]/45 dark:text-[#EBF0ED]/45"
                          >
                            <Sunrise className="h-4 w-4" aria-hidden="true" />
                            <span>Lever du soleil</span>
                          </span>
                        ) : (
                          <>
                            <select
                              aria-label={`Sonnerie pour ${slot.french}`}
                              value={prayerSound}
                              onChange={(e) =>
                                onChangePrayerSound(
                                  prayerId,
                                  e.target.value as AdhanSoundId
                                )
                              }
                              className="min-h-[40px] flex-1 sm:flex-initial sm:w-[140px] rounded-xl border border-[#132A23]/12 bg-[#F7F8F6] px-2.5 py-1.5 text-xs font-medium text-[#132A23] focus:border-[#1B5E48] focus:outline-none dark:border-[#EBF0ED]/12 dark:bg-[#0C1210] dark:text-[#EBF0ED]"
                            >
                              {ADHAN_SOUND_OPTIONS.map((opt) => (
                                <option key={opt.id} value={opt.id}>
                                  {opt.shortLabel}
                                </option>
                              ))}
                            </select>

                            <button
                              type="button"
                              onClick={() => onTogglePreviewSound(prayerSound)}
                              aria-label={
                                isThisPreviewPlaying
                                  ? `Arrêter l’écoute de ${slot.french}`
                                  : `Écouter la sonnerie de ${slot.french}`
                              }
                              title="Écouter cette sonnerie"
                              className={`flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border transition-colors ${
                                isThisPreviewPlaying
                                  ? 'border-[#B5893A]/40 bg-[#B5893A]/12 text-[#8C6622] dark:border-[#D4AF6A]/40 dark:bg-[#D4AF6A]/15 dark:text-[#D4AF6A]'
                                  : 'border-[#132A23]/12 bg-[#F7F8F6] text-[#132A23]/65 hover:text-[#132A23] dark:border-[#EBF0ED]/12 dark:bg-[#0C1210] dark:text-[#EBF0ED]/65'
                              }`}
                            >
                              {isThisPreviewPlaying ? (
                                <Square className="h-3.5 w-3.5" aria-hidden="true" />
                              ) : (
                                <Play className="h-3.5 w-3.5" aria-hidden="true" />
                              )}
                            </button>

                            <button
                              type="button"
                              onClick={() => onTogglePrayerAlarm(prayerId)}
                              aria-pressed={settings.prayers[prayerId]}
                              aria-label={
                                settings.prayers[prayerId]
                                  ? `Désactiver l’Adhan pour ${slot.french}`
                                  : `Activer l’Adhan pour ${slot.french}`
                              }
                              title={
                                settings.prayers[prayerId]
                                  ? `Adhan activé pour ${slot.french}`
                                  : `Adhan désactivé pour ${slot.french}`
                              }
                              className={`flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border transition-colors focus-visible:outline-2 focus-visible:outline-[#1B5E48] ${
                                alarmOn
                                  ? 'border-[#1B5E48]/25 bg-[#1B5E48]/12 text-[#1B5E48] dark:border-[#34A87E]/30 dark:bg-[#34A87E]/15 dark:text-[#34A87E]'
                                  : 'border-[#132A23]/12 bg-[#F7F8F6] text-[#132A23]/40 hover:text-[#132A23] dark:border-[#EBF0ED]/12 dark:bg-[#0C1210] dark:text-[#EBF0ED]/40'
                              }`}
                            >
                              {settings.prayers[prayerId] ? (
                                <Bell className="h-4 w-4" aria-hidden="true" />
                              ) : (
                                <BellOff className="h-4 w-4" aria-hidden="true" />
                              )}
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Adhan Sound Library, Offset, Calculation Method & Wake Options */}
          <section className="space-y-5 rounded-3xl border border-[#132A23]/10 bg-white p-5 sm:p-6 dark:border-[#EBF0ED]/10 dark:bg-[#131C19] lg:col-span-5">
            <div>
              <h2 className="font-display text-xl font-semibold text-[#132A23] dark:text-[#EBF0ED]">
                Réveil & Appel (Adhan)
              </h2>
              <p className="mt-1 text-xs text-[#132A23]/60 dark:text-[#EBF0ED]/60">
                Personnalisez chaque prière dans le tableau ou appliquez un Adhan à toutes les prières.
              </p>
            </div>

            {/* Sound Selector */}
            <div className="space-y-2">
              <span className="block text-xs font-medium text-[#132A23]/75 dark:text-[#EBF0ED]/75">
                Bibliothèque des sonneries
              </span>
              <div className="space-y-2">
                {ADHAN_SOUND_OPTIONS.map((opt) => {
                  const selected = settings.sound === opt.id;
                  const playingThis = previewSoundId === opt.id;
                  return (
                    <div
                      key={opt.id}
                      className={`flex items-center justify-between gap-2 rounded-xl border p-2.5 transition-colors ${
                        selected
                          ? 'border-[#1B5E48]/40 bg-[#1B5E48]/8 dark:border-[#34A87E]/45 dark:bg-[#34A87E]/12'
                          : 'border-[#132A23]/10 bg-[#F7F8F6] dark:border-[#EBF0ED]/10 dark:bg-[#0C1210]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => onChangeSound(opt.id)}
                        className="min-w-0 flex-1 text-left"
                      >
                        <div className="text-xs font-semibold text-[#132A23] dark:text-[#EBF0ED]">
                          {opt.label}
                        </div>
                        <div className="mt-0.5 text-[11px] text-[#132A23]/60 dark:text-[#EBF0ED]/60">
                          {opt.description}
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => onTogglePreviewSound(opt.id)}
                        aria-label={
                          playingThis ? `Arrêter ${opt.shortLabel}` : `Écouter ${opt.shortLabel}`
                        }
                        className="flex min-h-[38px] min-w-[38px] shrink-0 items-center justify-center rounded-lg border border-[#132A23]/12 bg-white text-[#132A23]/75 hover:text-[#132A23] dark:border-[#EBF0ED]/12 dark:bg-[#131C19] dark:text-[#EBF0ED]/75"
                      >
                        {playingThis ? (
                          <Square className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <Play className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => onApplySoundToAll(settings.sound)}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[#132A23]/15 bg-[#F7F8F6] px-3.5 py-2 text-xs font-medium text-[#132A23] transition-colors hover:bg-[#132A23]/8 dark:border-[#EBF0ED]/15 dark:bg-[#0C1210] dark:text-[#EBF0ED]"
                >
                  <span>Appliquer à toutes les prières</span>
                </button>

                <button
                  type="button"
                  onClick={onTriggerTestAlarmOverlay}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[#B5893A]/35 bg-[#B5893A]/10 px-3.5 py-2 text-xs font-medium text-[#8C6622] transition-colors hover:bg-[#B5893A]/18 dark:border-[#D4AF6A]/35 dark:bg-[#D4AF6A]/10 dark:text-[#D4AF6A]"
                >
                  <Bell className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Tester le réveil</span>
                </button>
              </div>
            </div>

            {/* Pre-alarm offset */}
            <div className="border-t border-[#132A23]/8 pt-4 dark:border-[#EBF0ED]/8">
              <span className="block text-xs font-medium text-[#132A23]/75 dark:text-[#EBF0ED]/75">
                Déclenchement du réveil
              </span>
              <div className="mt-2 grid grid-cols-4 gap-1.5 rounded-xl bg-[#F7F8F6] p-1 dark:bg-[#0C1210]">
                {OFFSET_OPTIONS.map((opt) => {
                  const active = settings.offsetMinutes === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => onChangeOffset(opt.value)}
                      className={`min-h-[36px] rounded-lg px-2 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-white text-[#1B5E48] shadow-xs dark:bg-[#1A2622] dark:text-[#34A87E]'
                          : 'text-[#132A23]/65 hover:text-[#132A23] dark:text-[#EBF0ED]/65'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Notifications & Night Mode Wake Lock */}
            <div className="space-y-2.5 border-t border-[#132A23]/8 pt-4 dark:border-[#EBF0ED]/8">
              <span className="block text-xs font-medium text-[#132A23]/75 dark:text-[#EBF0ED]/75">
                Fiabilité sur téléphone
              </span>

              {notificationPermission !== 'unsupported' && (
                <div className="flex items-center justify-between gap-3 rounded-xl bg-[#F7F8F6] px-3.5 py-2.5 dark:bg-[#0C1210]">
                  <div className="text-xs">
                    <div className="font-medium text-[#132A23] dark:text-[#EBF0ED]">
                      Notifications système
                    </div>
                    <div className="text-[11px] text-[#132A23]/55 dark:text-[#EBF0ED]/55">
                      {notificationPermission === 'granted'
                        ? 'Autorisées pour les rappels de prière'
                        : notificationPermission === 'denied'
                          ? 'Bloquées dans les réglages du navigateur'
                          : 'Affiche une alerte à l’heure de la prière'}
                    </div>
                  </div>
                  {notificationPermission !== 'granted' &&
                    notificationPermission !== 'denied' && (
                      <button
                        type="button"
                        onClick={onRequestNotificationPermission}
                        className="min-h-[36px] rounded-lg bg-[#1B5E48] px-3 py-1.5 text-xs font-medium text-white dark:bg-[#34A87E] dark:text-[#0C1210] whitespace-nowrap shrink-0"
                      >
                        Autoriser
                      </button>
                    )}
                </div>
              )}

              {wakeLockSupported && (
                <div className="flex items-center justify-between gap-3 rounded-xl bg-[#F7F8F6] px-3.5 py-2.5 dark:bg-[#0C1210]">
                  <div className="text-xs">
                    <div className="font-medium text-[#132A23] dark:text-[#EBF0ED]">
                      Mode veille de nuit (Fajr)
                    </div>
                    <div className="text-[11px] text-[#132A23]/55 dark:text-[#EBF0ED]/55">
                      {wakeLockActive
                        ? 'Écran maintenu actif pour ne pas couper l’Adhan'
                        : 'Empêche le téléphone de mettre l’écran en veille'}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={onToggleKeepScreenAwake}
                    aria-pressed={settings.keepScreenAwake}
                    className={`min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      settings.keepScreenAwake
                        ? 'bg-[#1B5E48] text-white dark:bg-[#34A87E] dark:text-[#0C1210]'
                        : 'border border-[#132A23]/15 bg-white text-[#132A23]/80 dark:border-[#EBF0ED]/15 dark:bg-[#131C19] dark:text-[#EBF0ED]/80'
                    }`}
                  >
                    {settings.keepScreenAwake ? 'Actif' : 'Activer'}
                  </button>
                </div>
              )}
            </div>

            {/* Calculation Method & Madhab */}
            <div className="space-y-3 border-t border-[#132A23]/8 pt-4 dark:border-[#EBF0ED]/8">
              <div>
                <label
                  htmlFor="prayer-method-select"
                  className="block text-xs font-medium text-[#132A23]/75 dark:text-[#EBF0ED]/75"
                >
                  Méthode de calcul
                </label>
                <select
                  id="prayer-method-select"
                  value={settings.calculationMethod}
                  onChange={(e) =>
                    onChangeMethod(e.target.value as CalculationMethodId)
                  }
                  className="mt-1.5 min-h-[42px] w-full rounded-xl border border-[#132A23]/15 bg-[#F7F8F6] px-3 py-2 text-xs text-[#132A23] focus:border-[#1B5E48] focus:outline-none dark:border-[#EBF0ED]/15 dark:bg-[#0C1210] dark:text-[#EBF0ED]"
                >
                  <option value="auto">Automatique selon votre position GPS</option>
                  {PRAYER_METHOD_OPTIONS.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <span className="block text-xs font-medium text-[#132A23]/75 dark:text-[#EBF0ED]/75">
                  Calcul du Asr
                </span>
                <div className="mt-1.5 grid grid-cols-2 gap-1.5 rounded-xl bg-[#F7F8F6] p-1 dark:bg-[#0C1210]">
                  <button
                    type="button"
                    onClick={() => onChangeMadhab('shafi')}
                    className={`min-h-[36px] rounded-lg px-3 py-1 text-xs font-medium transition-colors ${
                      settings.madhab === 'shafi'
                        ? 'bg-white text-[#1B5E48] shadow-xs dark:bg-[#1A2622] dark:text-[#34A87E]'
                        : 'text-[#132A23]/65 dark:text-[#EBF0ED]/65'
                    }`}
                  >
                    Standard (Maliki / Shafi)
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeMadhab('hanafi')}
                    className={`min-h-[36px] rounded-lg px-3 py-1 text-xs font-medium transition-colors ${
                      settings.madhab === 'hanafi'
                        ? 'bg-white text-[#1B5E48] shadow-xs dark:bg-[#1A2622] dark:text-[#34A87E]'
                        : 'text-[#132A23]/65 dark:text-[#EBF0ED]/65'
                    }`}
                  >
                    Hanafi
                  </button>
                </div>
              </div>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
