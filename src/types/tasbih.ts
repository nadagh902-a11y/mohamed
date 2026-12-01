export type BeadMaterialId = 'jade' | 'olivier' | 'onyx' | 'ambre';

export interface BeadMaterial {
  id: BeadMaterialId;
  label: string;
  beadFill: string;
  beadHighlight: string;
  beadStroke: string;
  dividerFill: string;
  cordColor: string;
  darkBeadFill: string;
  darkBeadHighlight: string;
  darkBeadStroke: string;
  darkDividerFill: string;
  darkCordColor: string;
}

export interface SequenceStep {
  label: string;
  arabic: string;
  transliteration: string;
  meaning: string;
  target: number;
}

export interface DhikrPreset {
  id: string;
  title: string;
  arabic: string;
  transliteration: string;
  meaning: string;
  defaultTarget: number; // 0 represents infinite mode
  isCustom?: boolean;
  sequence?: SequenceStep[];
}

export interface DhikrProgress {
  count: number;
  cycles: number;
  totalAllTime: number;
  sequenceStepIndex?: number;
}

export interface DailyHistoryEntry {
  date: string; // YYYY-MM-DD
  total: number;
}

export type AppView = 'compteur' | 'prieres' | 'invocations' | 'historique';

export type PrayerId = 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha';

export type PrayerSlotId = 'fajr' | 'sunrise' | 'dhuhr' | 'asr' | 'maghrib' | 'isha';

export type CalculationMethodId =
  | 'auto'
  | 'uoif'
  | 'mwl'
  | 'algeria'
  | 'morocco'
  | 'egyptian'
  | 'umm_al_qura'
  | 'turkey'
  | 'isna'
  | 'karachi';

export type MadhabId = 'shafi' | 'hanafi';

export type AdhanSoundId =
  | 'madinah'
  | 'abdelbaset'
  | 'alger'
  | 'hijaz'
  | 'chime'
  | 'fajr_alarm';

export interface PrayerLocation {
  latitude: number;
  longitude: number;
  city: string;
  country?: string;
  source: 'gps' | 'manual';
  updatedAt: number;
}

export interface PrayerAlarmSettings {
  masterEnabled: boolean;
  sound: AdhanSoundId;
  prayerSounds: Record<PrayerId, AdhanSoundId>;
  offsetMinutes: number; // 0 = exact time, -5, -10, -15
  prayers: Record<PrayerId, boolean>;
  calculationMethod: CalculationMethodId;
  madhab: MadhabId;
  notificationsEnabled: boolean;
  keepScreenAwake: boolean;
  location: PrayerLocation | null;
}

export interface TasbihPreferences {
  soundEnabled: boolean;
  vibrationEnabled: boolean;
  darkMode: boolean;
  beadMaterial: BeadMaterialId;
  autoAdvanceCycle: boolean;
  dailyGoal: number;
}
