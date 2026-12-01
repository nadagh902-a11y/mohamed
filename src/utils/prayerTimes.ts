import {
  CalculationMethod,
  CalculationParameters,
  Coordinates,
  HighLatitudeRule,
  Madhab,
  PrayerTimes,
  Qibla,
} from 'adhan';
import {
  CalculationMethodId,
  MadhabId,
  PrayerId,
  PrayerLocation,
  PrayerSlotId,
} from '../types/tasbih';

export interface PrayerMethodOption {
  id: Exclude<CalculationMethodId, 'auto'>;
  label: string;
  shortLabel: string;
}

export const PRAYER_METHOD_OPTIONS: PrayerMethodOption[] = [
  { id: 'uoif', label: 'UOIF / France (12° / 12°)', shortLabel: 'UOIF 12°' },
  { id: 'algeria', label: 'Algérie · Ministère Affaires Religieuses (18° / 17°)', shortLabel: 'Algérie' },
  { id: 'morocco', label: 'Maroc · Habous (19° / 17°)', shortLabel: 'Maroc' },
  { id: 'mwl', label: 'Ligue Islamique Mondiale (18° / 17°)', shortLabel: 'MWL' },
  { id: 'egyptian', label: 'Égypte / Tunisie / Afrique (19.5° / 17.5°)', shortLabel: 'Égypte' },
  { id: 'umm_al_qura', label: 'Oumm al-Qoura · La Mecque', shortLabel: 'La Mecque' },
  { id: 'turkey', label: 'Turquie · Diyanet', shortLabel: 'Diyanet' },
  { id: 'isna', label: 'Amérique du Nord · ISNA (15°)', shortLabel: 'ISNA' },
  { id: 'karachi', label: 'Karachi (18° / 18°)', shortLabel: 'Karachi' },
];

export const PRAYER_META: Record<
  PrayerSlotId,
  { french: string; arabic: string; isAdhanPrayer: boolean }
> = {
  fajr: { french: 'Fajr', arabic: 'الفجر', isAdhanPrayer: true },
  sunrise: { french: 'Chourouq', arabic: 'الشروق', isAdhanPrayer: false },
  dhuhr: { french: 'Dhuhr', arabic: 'الظهر', isAdhanPrayer: true },
  asr: { french: 'Asr', arabic: 'العصر', isAdhanPrayer: true },
  maghrib: { french: 'Maghrib', arabic: 'المغرب', isAdhanPrayer: true },
  isha: { french: 'Isha', arabic: 'العشاء', isAdhanPrayer: true },
};

export const FALLBACK_CITIES: {
  city: string;
  country: string;
  latitude: number;
  longitude: number;
}[] = [
  { city: 'Paris', country: 'France', latitude: 48.8566, longitude: 2.3522 },
  { city: 'Lyon', country: 'France', latitude: 45.764, longitude: 4.8357 },
  { city: 'Marseille', country: 'France', latitude: 43.2965, longitude: 5.3698 },
  { city: 'Alger', country: 'Algérie', latitude: 36.7538, longitude: 3.0588 },
  { city: 'Oran', country: 'Algérie', latitude: 35.6971, longitude: -0.6308 },
  { city: 'Casablanca', country: 'Maroc', latitude: 33.5731, longitude: -7.5898 },
  { city: 'Tunis', country: 'Tunisie', latitude: 36.8065, longitude: 10.1815 },
  { city: 'Bruxelles', country: 'Belgique', latitude: 50.8503, longitude: 4.3517 },
  { city: 'La Mecque', country: 'Arabie saoudite', latitude: 21.4225, longitude: 39.8262 },
];

export function resolveAutoMethodId(
  latitude: number,
  longitude: number
): Exclude<CalculationMethodId, 'auto'> {
  // Algeria
  if (latitude >= 18 && latitude <= 37.5 && longitude >= -8.8 && longitude <= 12) {
    return 'algeria';
  }
  // Morocco
  if (latitude >= 21 && latitude <= 36.2 && longitude >= -17.2 && longitude < -1) {
    return 'morocco';
  }
  // Tunisia / Libya / Egypt
  if (latitude >= 21 && latitude <= 37.5 && longitude > 7.5 && longitude <= 36) {
    return 'egyptian';
  }
  // France / Belgium / Switzerland / Luxembourg
  if (latitude >= 41.2 && latitude <= 51.6 && longitude >= -5.5 && longitude <= 10.5) {
    return 'uoif';
  }
  // Turkey
  if (latitude >= 35.5 && latitude <= 42.5 && longitude >= 25.5 && longitude <= 45) {
    return 'turkey';
  }
  // Arabian Peninsula
  if (latitude >= 12 && latitude <= 32.5 && longitude >= 34 && longitude <= 60) {
    return 'umm_al_qura';
  }
  // North America
  if (longitude <= -50 && latitude >= 15) {
    return 'isna';
  }
  // South Asia
  if (latitude >= 5 && latitude <= 37.5 && longitude >= 60 && longitude <= 98) {
    return 'karachi';
  }
  return 'mwl';
}

function buildCalculationParams(
  effectiveMethod: Exclude<CalculationMethodId, 'auto'>,
  madhab: MadhabId,
  coordinates: Coordinates
): CalculationParameters {
  let params: CalculationParameters;

  switch (effectiveMethod) {
    case 'uoif':
      params = CalculationMethod.Other();
      params.fajrAngle = 12;
      params.ishaAngle = 12;
      break;
    case 'algeria':
      params = CalculationMethod.Other();
      params.fajrAngle = 18;
      params.ishaAngle = 17;
      break;
    case 'morocco':
      params = CalculationMethod.Other();
      params.fajrAngle = 19;
      params.ishaAngle = 17;
      params.adjustments.maghrib = 5;
      break;
    case 'egyptian':
      params = CalculationMethod.Egyptian();
      break;
    case 'umm_al_qura':
      params = CalculationMethod.UmmAlQura();
      break;
    case 'turkey':
      params = CalculationMethod.Turkey();
      break;
    case 'isna':
      params = CalculationMethod.NorthAmerica();
      break;
    case 'karachi':
      params = CalculationMethod.Karachi();
      break;
    case 'mwl':
    default:
      params = CalculationMethod.MuslimWorldLeague();
      break;
  }

  params.madhab = madhab === 'hanafi' ? Madhab.Hanafi : Madhab.Shafi;
  params.highLatitudeRule = HighLatitudeRule.recommended(coordinates);
  return params;
}

export interface ComputedPrayerSlot {
  id: PrayerSlotId;
  french: string;
  arabic: string;
  time: Date;
  formattedTime: string;
  isAdhanPrayer: boolean;
}

export interface DailyPrayerSchedule {
  slots: ComputedPrayerSlot[];
  nextPrayer: {
    id: PrayerId;
    french: string;
    arabic: string;
    time: Date;
    formattedTime: string;
    isTomorrow: boolean;
  };
  currentPrayerId: PrayerSlotId | null;
  effectiveMethodId: Exclude<CalculationMethodId, 'auto'>;
  effectiveMethodLabel: string;
  qiblaDegrees: number;
  qiblaCardinal: string;
}

export function formatTimeHHMM(date: Date): string {
  return date.toLocaleTimeString('fr-FR', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

export function formatCountdown(msRemaining: number): string {
  const totalSec = Math.max(0, Math.floor(msRemaining / 1000));
  const hours = Math.floor(totalSec / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;
  return `${String(hours).padStart(2, '0')} h ${String(minutes).padStart(2, '0')} min ${String(seconds).padStart(2, '0')} s`;
}

function getCardinalDirection(deg: number): string {
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'];
  return dirs[Math.round(deg / 45) % 8];
}

export function computeDailyPrayerSchedule(
  now: Date,
  location: PrayerLocation,
  methodId: CalculationMethodId,
  madhab: MadhabId
): DailyPrayerSchedule {
  const coordinates = new Coordinates(location.latitude, location.longitude);
  const effectiveMethodId =
    methodId === 'auto'
      ? resolveAutoMethodId(location.latitude, location.longitude)
      : methodId;

  const params = buildCalculationParams(effectiveMethodId, madhab, coordinates);
  const todayTimes = new PrayerTimes(coordinates, now, params);

  const tomorrowDate = new Date(now);
  tomorrowDate.setDate(tomorrowDate.getDate() + 1);
  const tomorrowTimes = new PrayerTimes(coordinates, tomorrowDate, params);

  const slots: ComputedPrayerSlot[] = [
    {
      id: 'fajr',
      ...PRAYER_META.fajr,
      time: todayTimes.fajr,
      formattedTime: formatTimeHHMM(todayTimes.fajr),
    },
    {
      id: 'sunrise',
      ...PRAYER_META.sunrise,
      time: todayTimes.sunrise,
      formattedTime: formatTimeHHMM(todayTimes.sunrise),
    },
    {
      id: 'dhuhr',
      ...PRAYER_META.dhuhr,
      time: todayTimes.dhuhr,
      formattedTime: formatTimeHHMM(todayTimes.dhuhr),
    },
    {
      id: 'asr',
      ...PRAYER_META.asr,
      time: todayTimes.asr,
      formattedTime: formatTimeHHMM(todayTimes.asr),
    },
    {
      id: 'maghrib',
      ...PRAYER_META.maghrib,
      time: todayTimes.maghrib,
      formattedTime: formatTimeHHMM(todayTimes.maghrib),
    },
    {
      id: 'isha',
      ...PRAYER_META.isha,
      time: todayTimes.isha,
      formattedTime: formatTimeHHMM(todayTimes.isha),
    },
  ];

  const adhanPrayers = slots.filter((s) => s.isAdhanPrayer) as (ComputedPrayerSlot & {
    id: PrayerId;
  })[];

  const upcomingToday = adhanPrayers.find((s) => s.time.getTime() > now.getTime());
  const nextPrayer = upcomingToday
    ? {
        id: upcomingToday.id,
        french: upcomingToday.french,
        arabic: upcomingToday.arabic,
        time: upcomingToday.time,
        formattedTime: upcomingToday.formattedTime,
        isTomorrow: false,
      }
    : {
        id: 'fajr' as PrayerId,
        french: PRAYER_META.fajr.french,
        arabic: PRAYER_META.fajr.arabic,
        time: tomorrowTimes.fajr,
        formattedTime: formatTimeHHMM(tomorrowTimes.fajr),
        isTomorrow: true,
      };

  // Current active window
  let currentPrayerId: PrayerSlotId | null = null;
  for (let i = slots.length - 1; i >= 0; i--) {
    if (now.getTime() >= slots[i].time.getTime()) {
      currentPrayerId = slots[i].id;
      break;
    }
  }

  const methodOption = PRAYER_METHOD_OPTIONS.find((m) => m.id === effectiveMethodId);
  const qiblaDeg = Math.round(Qibla(coordinates));

  return {
    slots,
    nextPrayer,
    currentPrayerId,
    effectiveMethodId,
    effectiveMethodLabel: methodOption?.shortLabel || 'MWL',
    qiblaDegrees: qiblaDeg,
    qiblaCardinal: getCardinalDirection(qiblaDeg),
  };
}

export function formatCoordsLabel(lat: number, lon: number): string {
  const latDir = lat >= 0 ? 'N' : 'S';
  const lonDir = lon >= 0 ? 'E' : 'O';
  return `${Math.abs(lat).toFixed(2)}° ${latDir}, ${Math.abs(lon).toFixed(2)}° ${lonDir}`;
}

export async function reverseGeocodeCity(
  latitude: number,
  longitude: number
): Promise<{ city: string; country?: string }> {
  const fallback = { city: formatCoordsLabel(latitude, longitude) };
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return fallback;
  }

  try {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 4000);
    const res = await fetch(
      `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${encodeURIComponent(
        latitude
      )}&longitude=${encodeURIComponent(longitude)}&localityLanguage=fr`,
      { signal: controller.signal }
    );
    window.clearTimeout(timeout);
    if (!res.ok) return fallback;
    const data = (await res.json()) as {
      city?: string;
      locality?: string;
      principalSubdivision?: string;
      countryName?: string;
    };
    const city = data.city || data.locality || data.principalSubdivision;
    if (!city) return fallback;
    return {
      city,
      country: data.countryName,
    };
  } catch {
    return fallback;
  }
}

export function formatArabicDate(date: Date): string {
  try {
    return new Intl.DateTimeFormat('fr-FR-u-ca-islamic', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(date);
  } catch {
    return '';
  }
}

export function formatGregorianDateFr(date: Date): string {
  return new Intl.DateTimeFormat('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(date);
}

export interface MonthlyPrayerDay {
  day: number;
  date: Date;
  weekdayShort: string;
  hijriDay: string;
  isToday: boolean;
  isFriday: boolean;
  fajr: string;
  sunrise: string;
  dhuhr: string;
  asr: string;
  maghrib: string;
  isha: string;
}

export interface MonthlyPrayerCalendar {
  year: number;
  monthIndex: number; // 0-11
  monthTitle: string;
  hijriSpan: string;
  effectiveMethodLabel: string;
  days: MonthlyPrayerDay[];
}

function getHijriMonthYear(date: Date): string {
  try {
    return new Intl.DateTimeFormat('fr-FR-u-ca-islamic', {
      month: 'long',
      year: 'numeric',
    }).format(date);
  } catch {
    return '';
  }
}

function getHijriDayNumber(date: Date): string {
  try {
    return new Intl.DateTimeFormat('fr-FR-u-ca-islamic', {
      day: 'numeric',
    }).format(date);
  } catch {
    return '';
  }
}

export function computeMonthlyPrayerCalendar(
  year: number,
  monthIndex: number,
  location: PrayerLocation,
  methodId: CalculationMethodId,
  madhab: MadhabId,
  today: Date
): MonthlyPrayerCalendar {
  const coordinates = new Coordinates(location.latitude, location.longitude);
  const effectiveMethodId =
    methodId === 'auto'
      ? resolveAutoMethodId(location.latitude, location.longitude)
      : methodId;
  const params = buildCalculationParams(effectiveMethodId, madhab, coordinates);
  const methodOption = PRAYER_METHOD_OPTIONS.find((m) => m.id === effectiveMethodId);

  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const days: MonthlyPrayerDay[] = [];

  for (let d = 1; d <= daysInMonth; d++) {
    const date = new Date(year, monthIndex, d, 12, 0, 0);
    const times = new PrayerTimes(coordinates, date, params);
    const isToday =
      today.getFullYear() === year &&
      today.getMonth() === monthIndex &&
      today.getDate() === d;
    const isFriday = date.getDay() === 5;
    const weekdayShort = new Intl.DateTimeFormat('fr-FR', {
      weekday: 'short',
    })
      .format(date)
      .replace('.', '');

    days.push({
      day: d,
      date,
      weekdayShort,
      hijriDay: getHijriDayNumber(date),
      isToday,
      isFriday,
      fajr: formatTimeHHMM(times.fajr),
      sunrise: formatTimeHHMM(times.sunrise),
      dhuhr: formatTimeHHMM(times.dhuhr),
      asr: formatTimeHHMM(times.asr),
      maghrib: formatTimeHHMM(times.maghrib),
      isha: formatTimeHHMM(times.isha),
    });
  }

  const firstDate = new Date(year, monthIndex, 1, 12, 0, 0);
  const lastDate = new Date(year, monthIndex, daysInMonth, 12, 0, 0);
  const monthTitle = new Intl.DateTimeFormat('fr-FR', {
    month: 'long',
    year: 'numeric',
  }).format(firstDate);

  const hStart = getHijriMonthYear(firstDate);
  const hEnd = getHijriMonthYear(lastDate);
  const hijriSpan =
    hStart && hEnd && hStart !== hEnd ? `${hStart} — ${hEnd}` : hStart || hEnd;

  return {
    year,
    monthIndex,
    monthTitle,
    hijriSpan,
    effectiveMethodLabel: methodOption?.shortLabel || 'MWL',
    days,
  };
}

