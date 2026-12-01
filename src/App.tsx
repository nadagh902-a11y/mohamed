import {
  Bell,
  BookOpen,
  BarChart3,
  CircleDot,
  Clock,
  Moon,
  PenLine,
  RotateCcw,
  Sun,
  Undo2,
  Volume2,
  VolumeX,
  Smartphone,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AdhanAlarmOverlay } from './components/AdhanAlarmOverlay';
import { BeadRing } from './components/BeadRing';
import { DhikrPanel } from './components/DhikrPanel';
import { HistoryPanel } from './components/HistoryPanel';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PrayerPanel } from './components/PrayerPanel';
import { PWAInstallButton } from './components/PWAInstallButton';
import { TopBar } from './components/TopBar';
import { BEAD_MATERIALS, DEFAULT_DHIKR_PRESETS, TARGET_OPTIONS } from './data/presets';
import {
  AdhanSoundId,
  AppView,
  BeadMaterialId,
  CalculationMethodId,
  DhikrPreset,
  DhikrProgress,
  MadhabId,
  PrayerAlarmSettings,
  PrayerId,
  PrayerLocation,
  TasbihPreferences,
} from './types/tasbih';
import { playAdhanCall, stopAdhanCall } from './utils/adhanAudio';
import {
  computeDailyPrayerSchedule,
  formatCountdown,
  PRAYER_META,
  reverseGeocodeCity,
} from './utils/prayerTimes';
import {
  playBeadClick,
  playCycleChime,
  playUndoTick,
  triggerHaptic,
} from './utils/sound';

const STORAGE_KEY = 'tesbih_app_state_v1';
const TRIGGERED_ALARM_KEY = 'tesbih_triggered_adhan_v1';

interface PersistedState {
  activeDhikrId: string;
  customPresets: DhikrPreset[];
  customTargets: Record<string, number>;
  progressById: Record<string, DhikrProgress>;
  dailyHistory: Record<string, number>;
  preferences: TasbihPreferences;
  prayerAlarm: PrayerAlarmSettings;
}

function getTodayKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

const DEFAULT_PREFERENCES: TasbihPreferences = {
  soundEnabled: true,
  vibrationEnabled: true,
  darkMode: false,
  beadMaterial: 'jade',
  autoAdvanceCycle: true,
  dailyGoal: 300,
};

const DEFAULT_PRAYER_SOUNDS: Record<PrayerId, AdhanSoundId> = {
  fajr: 'madinah',
  dhuhr: 'madinah',
  asr: 'madinah',
  maghrib: 'madinah',
  isha: 'madinah',
};

const DEFAULT_PRAYER_ALARM: PrayerAlarmSettings = {
  masterEnabled: true,
  sound: 'madinah',
  prayerSounds: DEFAULT_PRAYER_SOUNDS,
  offsetMinutes: 0,
  prayers: {
    fajr: true,
    dhuhr: true,
    asr: true,
    maghrib: true,
    isha: true,
  },
  calculationMethod: 'auto',
  madhab: 'shafi',
  notificationsEnabled: true,
  keepScreenAwake: false,
  location: null,
};

function loadInitialState(): PersistedState {
  if (typeof window === 'undefined') {
    return {
      activeDhikrId: DEFAULT_DHIKR_PRESETS[0].id,
      customPresets: [],
      customTargets: {},
      progressById: {},
      dailyHistory: {},
      preferences: DEFAULT_PREFERENCES,
      prayerAlarm: DEFAULT_PRAYER_ALARM,
    };
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      const parsedAlarm = parsed.prayerAlarm;
      const fallbackSound = parsedAlarm?.sound || DEFAULT_PRAYER_ALARM.sound;
      return {
        activeDhikrId: parsed.activeDhikrId || DEFAULT_DHIKR_PRESETS[0].id,
        customPresets: Array.isArray(parsed.customPresets) ? parsed.customPresets : [],
        customTargets: parsed.customTargets || {},
        progressById: parsed.progressById || {},
        dailyHistory: parsed.dailyHistory || {},
        preferences: { ...DEFAULT_PREFERENCES, ...(parsed.preferences || {}) },
        prayerAlarm: {
          ...DEFAULT_PRAYER_ALARM,
          ...(parsedAlarm || {}),
          prayerSounds: {
            fajr: parsedAlarm?.prayerSounds?.fajr || fallbackSound,
            dhuhr: parsedAlarm?.prayerSounds?.dhuhr || fallbackSound,
            asr: parsedAlarm?.prayerSounds?.asr || fallbackSound,
            maghrib: parsedAlarm?.prayerSounds?.maghrib || fallbackSound,
            isha: parsedAlarm?.prayerSounds?.isha || fallbackSound,
          },
          prayers: {
            ...DEFAULT_PRAYER_ALARM.prayers,
            ...(parsedAlarm?.prayers || {}),
          },
        },
      };
    }
  } catch {
    // Fallback to clean defaults on corrupt storage
  }

  return {
    activeDhikrId: DEFAULT_DHIKR_PRESETS[0].id,
    customPresets: [],
    customTargets: {},
    progressById: {},
    dailyHistory: {},
    preferences: DEFAULT_PREFERENCES,
    prayerAlarm: DEFAULT_PRAYER_ALARM,
  };
}

export default function App() {
  const [state, setState] = useState<PersistedState>(loadInitialState);
  const [activeView, setActiveView] = useState<AppView>(() => {
    if (typeof window === 'undefined') return 'compteur';
    const param = new URLSearchParams(window.location.search).get('view');
    if (
      param === 'compteur' ||
      param === 'prieres' ||
      param === 'invocations' ||
      param === 'historique'
    ) {
      return param;
    }
    return 'compteur';
  });
  const [zenMode, setZenMode] = useState(false);
  const [totalTapIndex, setTotalTapIndex] = useState(0);
  const [justCompletedCycle, setJustCompletedCycle] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [customTargetOpen, setCustomTargetOpen] = useState(false);
  const [customTargetValue, setCustomTargetValue] = useState('33');
  const [quickWriteOpen, setQuickWriteOpen] = useState(false);
  const [quickWriteText, setQuickWriteText] = useState('');
  const [quickWriteTarget, setQuickWriteTarget] = useState<number>(33);

  // Prayer times, GPS & Adhan alarm state
  const [now, setNow] = useState<Date>(() => new Date());
  const [gpsLoading, setGpsLoading] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [previewSoundId, setPreviewSoundId] = useState<AdhanSoundId | null>(null);
  const [activeAlarm, setActiveAlarm] = useState<{
    prayerId: PrayerId;
    scheduledTimeLabel: string;
    isTestPreview: boolean;
  } | null>(null);
  const [snoozeTarget, setSnoozeTarget] = useState<{
    prayerId: PrayerId;
    scheduledTimeLabel: string;
    triggerAtMs: number;
  } | null>(null);
  const [notificationPermission, setNotificationPermission] = useState<
    NotificationPermission | 'unsupported'
  >(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      return 'unsupported';
    }
    return Notification.permission;
  });
  const [wakeLockActive, setWakeLockActive] = useState(false);

  const cycleTimerRef = useRef<number | null>(null);
  const wakeLockRef = useRef<WakeLockSentinel | null>(null);
  const autoGpsAttemptedRef = useRef(false);
  const todayKey = getTodayKey();

  // Sync dark mode class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (state.preferences.darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [state.preferences.darkMode]);

  // Persist state to localStorage
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [state]);

  // 1-second clock tick for live prayer countdown & Adhan alarm triggers
  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const prayerSchedule = useMemo(() => {
    if (!state.prayerAlarm.location) return null;
    return computeDailyPrayerSchedule(
      now,
      state.prayerAlarm.location,
      state.prayerAlarm.calculationMethod,
      state.prayerAlarm.madhab
    );
  }, [
    now,
    state.prayerAlarm.location,
    state.prayerAlarm.calculationMethod,
    state.prayerAlarm.madhab,
  ]);

  const requestGpsLocation = useCallback((silent = false) => {
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      if (!silent) {
        setGpsError('La géolocalisation GPS n’est pas disponible sur cet appareil.');
      }
      return;
    }

    setGpsLoading(true);
    if (!silent) setGpsError(null);

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const { latitude, longitude } = position.coords;
        const resolved = await reverseGeocodeCity(latitude, longitude);
        const nextLocation: PrayerLocation = {
          latitude,
          longitude,
          city: resolved.city,
          country: resolved.country,
          source: 'gps',
          updatedAt: Date.now(),
        };
        setState((prev) => ({
          ...prev,
          prayerAlarm: {
            ...prev.prayerAlarm,
            location: nextLocation,
          },
        }));
        setGpsError(null);
        setGpsLoading(false);
      },
      (err) => {
        setGpsLoading(false);
        if (silent) return;
        if (err.code === err.PERMISSION_DENIED) {
          setGpsError(
            'Autorisation GPS refusée. Vous pouvez autoriser la localisation dans votre navigateur ou choisir une ville manuellement.'
          );
        } else if (err.code === err.TIMEOUT) {
          setGpsError(
            'Délai GPS dépassé. Réessayez ou choisissez une ville manuellement.'
          );
        } else {
          setGpsError(
            'Position GPS introuvable pour le moment. Vous pouvez choisir une ville manuellement.'
          );
        }
      },
      {
        enableHighAccuracy: false,
        timeout: 10000,
        maximumAge: 600000,
      }
    );
  }, []);

  // Automatically request GPS when opening Prières without location, or refresh stale GPS (> 6h)
  useEffect(() => {
    if (autoGpsAttemptedRef.current) return;
    const loc = state.prayerAlarm.location;
    if (!loc && activeView === 'prieres') {
      autoGpsAttemptedRef.current = true;
      requestGpsLocation(true);
    } else if (
      loc &&
      loc.source === 'gps' &&
      Date.now() - loc.updatedAt > 6 * 3600_000
    ) {
      autoGpsAttemptedRef.current = true;
      requestGpsLocation(true);
    }
  }, [activeView, state.prayerAlarm.location, requestGpsLocation]);

  // Also silently fetch GPS on initial load if permission is already granted
  useEffect(() => {
    if (state.prayerAlarm.location) return;
    if (typeof navigator === 'undefined' || !navigator.permissions?.query) return;
    navigator.permissions
      .query({ name: 'geolocation' })
      .then((perm) => {
        if (perm.state === 'granted' && !autoGpsAttemptedRef.current) {
          autoGpsAttemptedRef.current = true;
          requestGpsLocation(true);
        }
      })
      .catch(() => {});
  }, [state.prayerAlarm.location, requestGpsLocation]);

  const wakeLockSupported =
    typeof navigator !== 'undefined' && 'wakeLock' in navigator;

  // Screen Wake Lock for night Fajr alarm mode
  useEffect(() => {
    if (!wakeLockSupported) return;
    let released = false;

    const acquire = async () => {
      if (!state.prayerAlarm.keepScreenAwake) {
        if (wakeLockRef.current) {
          try {
            await wakeLockRef.current.release();
          } catch {}
          wakeLockRef.current = null;
        }
        setWakeLockActive(false);
        return;
      }
      try {
        const sentinel = await navigator.wakeLock.request('screen');
        if (released) {
          await sentinel.release();
          return;
        }
        wakeLockRef.current = sentinel;
        setWakeLockActive(true);
        sentinel.addEventListener('release', () => {
          setWakeLockActive(false);
        });
      } catch {
        setWakeLockActive(false);
      }
    };

    acquire();

    const onVisibility = () => {
      if (document.visibilityState === 'visible' && state.prayerAlarm.keepScreenAwake) {
        acquire();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      released = true;
      document.removeEventListener('visibilitychange', onVisibility);
      if (wakeLockRef.current) {
        wakeLockRef.current.release().catch(() => {});
        wakeLockRef.current = null;
      }
    };
  }, [state.prayerAlarm.keepScreenAwake, wakeLockSupported]);

  const fireAdhanAlarm = useCallback(
    (prayerId: PrayerId, scheduledTimeLabel: string, isTestPreview = false) => {
      setPreviewSoundId(null);
      setActiveAlarm({ prayerId, scheduledTimeLabel, isTestPreview });
      const chosenSound =
        state.prayerAlarm.prayerSounds?.[prayerId] || state.prayerAlarm.sound;
      playAdhanCall(chosenSound, { loop: !isTestPreview });
      if (state.preferences.vibrationEnabled) {
        triggerHaptic([300, 180, 300, 180, 450]);
      }

      if (!isTestPreview && typeof window !== 'undefined' && 'Notification' in window) {
        if (Notification.permission === 'granted') {
          const meta = PRAYER_META[prayerId];
          const title = `Appel à la prière · ${meta.french} (${scheduledTimeLabel})`;
          const body = `${meta.arabic} — Il est l’heure de la prière du ${meta.french}.`;
          const iconUrl = `${import.meta.env.BASE_URL}pwa-192x192.png`;
          if ('serviceWorker' in navigator) {
            navigator.serviceWorker.ready
              .then((reg) =>
                reg.showNotification(title, {
                  body,
                  icon: iconUrl,
                  tag: `adhan-${prayerId}`,
                })
              )
              .catch(() => {
                new Notification(title, { body, icon: iconUrl });
              });
          } else {
            new Notification(title, { body, icon: iconUrl });
          }
        }
      }
    },
    [
      state.prayerAlarm.prayerSounds,
      state.prayerAlarm.sound,
      state.preferences.vibrationEnabled,
    ]
  );

  // Check every second if a prayer alarm or snooze alarm should trigger
  useEffect(() => {
    const nowMs = now.getTime();

    if (snoozeTarget && nowMs >= snoozeTarget.triggerAtMs) {
      const target = snoozeTarget;
      setSnoozeTarget(null);
      fireAdhanAlarm(target.prayerId, target.scheduledTimeLabel, false);
      return;
    }

    if (!prayerSchedule || !state.prayerAlarm.masterEnabled) return;

    let alreadyTriggered = '';
    try {
      alreadyTriggered = window.localStorage.getItem(TRIGGERED_ALARM_KEY) || '';
    } catch {}

    for (const slot of prayerSchedule.slots) {
      if (!slot.isAdhanPrayer) continue;
      const prayerId = slot.id as PrayerId;
      if (!state.prayerAlarm.prayers[prayerId]) continue;

      const triggerTimeMs =
        slot.time.getTime() + state.prayerAlarm.offsetMinutes * 60_000;
      const diffMs = nowMs - triggerTimeMs;
      const triggerKey = `${todayKey}_${prayerId}_${state.prayerAlarm.offsetMinutes}`;

      if (diffMs >= 0 && diffMs < 55_000 && alreadyTriggered !== triggerKey) {
        try {
          window.localStorage.setItem(TRIGGERED_ALARM_KEY, triggerKey);
        } catch {}
        fireAdhanAlarm(prayerId, slot.formattedTime, false);
        break;
      }
    }
  }, [
    now,
    todayKey,
    prayerSchedule,
    snoozeTarget,
    state.prayerAlarm.masterEnabled,
    state.prayerAlarm.prayers,
    state.prayerAlarm.offsetMinutes,
    fireAdhanAlarm,
  ]);

  const handleStopAlarm = useCallback(() => {
    stopAdhanCall();
    setActiveAlarm(null);
    setPreviewSoundId(null);
  }, []);

  const handleSnoozeAlarm = useCallback(() => {
    if (!activeAlarm) return;
    stopAdhanCall();
    setSnoozeTarget({
      prayerId: activeAlarm.prayerId,
      scheduledTimeLabel: activeAlarm.scheduledTimeLabel,
      triggerAtMs: Date.now() + 5 * 60_000,
    });
    setActiveAlarm(null);
  }, [activeAlarm]);

  const handleTogglePreviewSound = useCallback(
    (soundId: AdhanSoundId) => {
      if (previewSoundId === soundId) {
        stopAdhanCall();
        setPreviewSoundId(null);
      } else {
        setPreviewSoundId(soundId);
        playAdhanCall(soundId, {
          loop: false,
          onEnded: () => setPreviewSoundId(null),
        });
      }
    },
    [previewSoundId]
  );

  const handleRequestNotificationPermission = useCallback(async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    try {
      const result = await Notification.requestPermission();
      setNotificationPermission(result);
    } catch {}
  }, []);

  const allPresets = useMemo(
    () => [...DEFAULT_DHIKR_PRESETS, ...state.customPresets],
    [state.customPresets]
  );

  const activePreset = useMemo(
    () => allPresets.find((p) => p.id === state.activeDhikrId) || allPresets[0],
    [allPresets, state.activeDhikrId]
  );

  const activeProgress: DhikrProgress = useMemo(
    () =>
      state.progressById[activePreset.id] || {
        count: 0,
        cycles: 0,
        totalAllTime: 0,
        sequenceStepIndex: 0,
      },
    [state.progressById, activePreset.id]
  );

  const sequenceStepIndex = activePreset.sequence
    ? Math.min(activeProgress.sequenceStepIndex ?? 0, activePreset.sequence.length - 1)
    : 0;
  const activeSequenceStep = activePreset.sequence
    ? activePreset.sequence[sequenceStepIndex]
    : null;

  const activeTarget = activeSequenceStep
    ? activeSequenceStep.target
    : state.customTargets[activePreset.id] !== undefined
      ? state.customTargets[activePreset.id]
      : activePreset.defaultTarget;

  const activeMaterial = useMemo(
    () =>
      BEAD_MATERIALS.find((m) => m.id === state.preferences.beadMaterial) ||
      BEAD_MATERIALS[0],
    [state.preferences.beadMaterial]
  );

  const triggerCycleFeedback = useCallback(() => {
    setJustCompletedCycle(true);
    if (cycleTimerRef.current) {
      window.clearTimeout(cycleTimerRef.current);
    }
    cycleTimerRef.current = window.setTimeout(() => {
      setJustCompletedCycle(false);
    }, 900);
  }, []);

  const handleIncrement = useCallback(() => {
    setConfirmReset(false);
    setTotalTapIndex((prev) => prev + 1);

    const willRollOver = activeTarget > 0 && activeProgress.count >= activeTarget;
    const predictedNextStepIdx =
      willRollOver && activePreset.sequence
        ? (sequenceStepIndex + 1) % activePreset.sequence.length
        : sequenceStepIndex;
    const predictedNextTarget = activePreset.sequence
      ? activePreset.sequence[predictedNextStepIdx].target
      : activeTarget;
    const predictedNextCount = willRollOver ? 1 : activeProgress.count + 1;
    const completedCycleNow =
      predictedNextTarget > 0 && predictedNextCount === predictedNextTarget;
    const isEvery11 =
      predictedNextCount > 0 && predictedNextCount % 11 === 0 && !completedCycleNow;

    if (completedCycleNow) {
      triggerCycleFeedback();
      if (state.preferences.soundEnabled) playCycleChime();
      if (state.preferences.vibrationEnabled) triggerHaptic([24, 45, 24]);
    } else {
      if (state.preferences.soundEnabled) playBeadClick(isEvery11);
      if (state.preferences.vibrationEnabled) triggerHaptic(isEvery11 ? 22 : 12);
    }

    setState((prev) => {
      const presets = [...DEFAULT_DHIKR_PRESETS, ...prev.customPresets];
      const preset = presets.find((p) => p.id === prev.activeDhikrId) || presets[0];
      const currentProg: DhikrProgress = prev.progressById[preset.id] || {
        count: 0,
        cycles: 0,
        totalAllTime: 0,
        sequenceStepIndex: 0,
      };

      const stepIdx = preset.sequence
        ? Math.min(currentProg.sequenceStepIndex ?? 0, preset.sequence.length - 1)
        : 0;
      const step = preset.sequence ? preset.sequence[stepIdx] : null;
      const target = step
        ? step.target
        : prev.customTargets[preset.id] !== undefined
          ? prev.customTargets[preset.id]
          : preset.defaultTarget;

      let nextCount = currentProg.count + 1;
      let nextCycles = currentProg.cycles;
      let nextStepIdx = stepIdx;

      if (target > 0) {
        if (currentProg.count >= target) {
          nextCount = 1;
          if (preset.sequence) {
            nextStepIdx = (stepIdx + 1) % preset.sequence.length;
          }
          const nextTarget = preset.sequence
            ? preset.sequence[nextStepIdx].target
            : target;
          if (nextCount === nextTarget) {
            if (!preset.sequence || nextStepIdx === preset.sequence.length - 1) {
              nextCycles += 1;
            }
          }
        } else if (nextCount === target) {
          if (!preset.sequence || stepIdx === preset.sequence.length - 1) {
            nextCycles += 1;
          }
        }
      }

      const today = getTodayKey();
      const updatedToday = (prev.dailyHistory[today] || 0) + 1;

      return {
        ...prev,
        progressById: {
          ...prev.progressById,
          [preset.id]: {
            count: nextCount,
            cycles: nextCycles,
            totalAllTime: currentProg.totalAllTime + 1,
            sequenceStepIndex: preset.sequence ? nextStepIdx : undefined,
          },
        },
        dailyHistory: {
          ...prev.dailyHistory,
          [today]: updatedToday,
        },
      };
    });
  }, [
    activeTarget,
    activeProgress.count,
    activePreset.sequence,
    sequenceStepIndex,
    state.preferences.soundEnabled,
    state.preferences.vibrationEnabled,
    triggerCycleFeedback,
  ]);

  const handleUndo = useCallback(() => {
    setConfirmReset(false);
    if (activeProgress.count <= 0) return;

    setState((prev) => {
      const preset = allPresets.find((p) => p.id === prev.activeDhikrId) || allPresets[0];
      const currentProg = prev.progressById[preset.id];
      if (!currentProg || currentProg.count <= 0) return prev;

      const stepIdx = preset.sequence
        ? Math.min(currentProg.sequenceStepIndex ?? 0, preset.sequence.length - 1)
        : 0;
      const step = preset.sequence ? preset.sequence[stepIdx] : null;
      const target = step
        ? step.target
        : prev.customTargets[preset.id] !== undefined
          ? prev.customTargets[preset.id]
          : preset.defaultTarget;

      const wasAtTarget = target > 0 && currentProg.count === target;
      const shouldDecrementCycle =
        wasAtTarget &&
        currentProg.cycles > 0 &&
        (!preset.sequence || stepIdx === preset.sequence.length - 1);

      const today = getTodayKey();
      const currentDaily = prev.dailyHistory[today] || 0;

      return {
        ...prev,
        progressById: {
          ...prev.progressById,
          [preset.id]: {
            ...currentProg,
            count: currentProg.count - 1,
            cycles: shouldDecrementCycle ? currentProg.cycles - 1 : currentProg.cycles,
            totalAllTime: Math.max(0, currentProg.totalAllTime - 1),
          },
        },
        dailyHistory: {
          ...prev.dailyHistory,
          [today]: Math.max(0, currentDaily - 1),
        },
      };
    });

    if (state.preferences.soundEnabled) playUndoTick();
    if (state.preferences.vibrationEnabled) triggerHaptic(8);
  }, [activeProgress.count, allPresets, state.preferences.soundEnabled, state.preferences.vibrationEnabled]);

  const handleResetCurrent = useCallback(() => {
    setState((prev) => {
      const currentProg = prev.progressById[activePreset.id];
      if (!currentProg) return prev;
      return {
        ...prev,
        progressById: {
          ...prev.progressById,
          [activePreset.id]: {
            ...currentProg,
            count: 0,
            sequenceStepIndex: activePreset.sequence ? 0 : undefined,
          },
        },
      };
    });
    setConfirmReset(false);
    setJustCompletedCycle(false);
    if (state.preferences.vibrationEnabled) triggerHaptic(15);
  }, [activePreset.id, activePreset.sequence, state.preferences.vibrationEnabled]);

  const handleSelectTarget = (targetVal: number) => {
    if (activePreset.sequence) return;
    setCustomTargetOpen(false);
    setState((prev) => ({
      ...prev,
      customTargets: {
        ...prev.customTargets,
        [activePreset.id]: targetVal,
      },
    }));
  };

  const handleApplyCustomTarget = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Math.max(1, Math.min(99999, parseInt(customTargetValue, 10) || 33));
    handleSelectTarget(parsed);
  };

  const handleSelectSequenceStep = (idx: number) => {
    if (!activePreset.sequence) return;
    setConfirmReset(false);
    setState((prev) => {
      const currentProg = prev.progressById[activePreset.id] || {
        count: 0,
        cycles: 0,
        totalAllTime: 0,
        sequenceStepIndex: 0,
      };
      return {
        ...prev,
        progressById: {
          ...prev.progressById,
          [activePreset.id]: {
            ...currentProg,
            count: 0,
            sequenceStepIndex: idx,
          },
        },
      };
    });
  };

  const handleSelectDhikr = (id: string) => {
    setConfirmReset(false);
    setCustomTargetOpen(false);
    setState((prev) => ({ ...prev, activeDhikrId: id }));
    if (activeView === 'invocations') {
      setActiveView('compteur');
    }
  };

  const handleAddCustomDhikr = (item: Omit<DhikrPreset, 'id' | 'isCustom'>) => {
    const newId = `custom-${Date.now()}`;
    const newPreset: DhikrPreset = {
      ...item,
      id: newId,
      isCustom: true,
    };
    setState((prev) => ({
      ...prev,
      customPresets: [...prev.customPresets, newPreset],
      activeDhikrId: newId,
    }));
    setActiveView('compteur');
  };

  const handleQuickWriteSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = quickWriteText.trim();
    if (!trimmed) return;
    const hasArabic = /[\u0600-\u06FF]/.test(trimmed);
    handleAddCustomDhikr({
      title: trimmed,
      arabic: hasArabic ? trimmed : '',
      transliteration: '',
      meaning: 'Tasbih personnalisé',
      defaultTarget: quickWriteTarget,
    });
    setQuickWriteText('');
    setQuickWriteTarget(33);
    setQuickWriteOpen(false);
  };

  const handleDeleteCustomDhikr = (id: string) => {
    setState((prev) => {
      const nextCustom = prev.customPresets.filter((p) => p.id !== id);
      const nextActive =
        prev.activeDhikrId === id ? DEFAULT_DHIKR_PRESETS[0].id : prev.activeDhikrId;
      return {
        ...prev,
        customPresets: nextCustom,
        activeDhikrId: nextActive,
      };
    });
  };

  const handleClearHistory = () => {
    setState((prev) => ({
      ...prev,
      progressById: {},
      dailyHistory: {},
    }));
  };

  const togglePreference = (key: 'soundEnabled' | 'vibrationEnabled' | 'darkMode') => {
    setState((prev) => ({
      ...prev,
      preferences: {
        ...prev.preferences,
        [key]: !prev.preferences[key],
      },
    }));
  };

  const setBeadMaterial = (materialId: BeadMaterialId) => {
    setState((prev) => ({
      ...prev,
      preferences: {
        ...prev.preferences,
        beadMaterial: materialId,
      },
    }));
  };

  const setDailyGoal = (goal: number) => {
    setState((prev) => ({
      ...prev,
      preferences: {
        ...prev.preferences,
        dailyGoal: goal,
      },
    }));
  };

  // Keyboard shortcuts on desktop
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.key === 'Escape' && zenMode) {
        setZenMode(false);
        return;
      }

      if (activeView === 'compteur' || zenMode) {
        if (e.code === 'Space' && tag !== 'BUTTON') {
          e.preventDefault();
          handleIncrement();
        } else if (e.key === 'Backspace') {
          e.preventDefault();
          handleUndo();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeView, zenMode, handleIncrement, handleUndo]);

  const todayCount = state.dailyHistory[todayKey] ?? 0;
  const totalAllTime = Object.values(state.progressById).reduce(
    (sum, p) => sum + (p.totalAllTime || 0),
    0
  );

  const displayedArabic = activeSequenceStep ? activeSequenceStep.arabic : activePreset.arabic;
  const displayedTitle = activeSequenceStep ? activeSequenceStep.label : activePreset.title;
  const displayedSub = activeSequenceStep
    ? `${activeSequenceStep.transliteration} · ${activeSequenceStep.meaning}`
    : [activePreset.transliteration, activePreset.meaning].filter(Boolean).join(' · ');

  const isTargetReached = activeTarget > 0 && activeProgress.count >= activeTarget;
  const nextStepPreview =
    isTargetReached && activePreset.sequence
      ? activePreset.sequence[(sequenceStepIndex + 1) % activePreset.sequence.length].label
      : null;

  return (
    <div className="min-h-screen bg-[#F7F8F6] text-[#132A23] transition-colors duration-200 dark:bg-[#0C1210] dark:text-[#EBF0ED]">
      <TopBar
        activeView={activeView}
        onSelectView={setActiveView}
        zenMode={zenMode}
        onToggleZenMode={() => setZenMode((prev) => !prev)}
      />

      {/* Zen / Distraction-free Tap Surface */}
      {zenMode ? (
        <main
          onClick={handleIncrement}
          className="flex min-h-[calc(100vh-56px)] touch-manipulation cursor-pointer flex-col items-center justify-between px-4 py-8 select-none"
        >
          <div className="max-w-xl text-center">
            {displayedArabic && (
              <p
                dir="rtl"
                className="font-arabic text-3xl leading-relaxed text-[#132A23] dark:text-[#EBF0ED] sm:text-4xl"
              >
                {displayedArabic}
              </p>
            )}
            {displayedTitle !== displayedArabic ? (
              <h1 className="mt-2 font-display text-2xl font-semibold text-[#132A23] dark:text-[#EBF0ED] sm:text-3xl">
                {displayedTitle}
              </h1>
            ) : (
              <h1 className="sr-only">{displayedTitle}</h1>
            )}
            <p className="mt-1 text-xs text-[#132A23]/60 dark:text-[#EBF0ED]/60">
              Touchez n’importe où sur l’écran ou appuyez sur Espace
            </p>
          </div>

          <div onClick={(e) => e.stopPropagation()} className="my-6">
            <BeadRing
              count={activeProgress.count}
              target={activeTarget}
              totalTapIndex={totalTapIndex}
              material={activeMaterial}
              darkMode={state.preferences.darkMode}
              justCompletedCycle={justCompletedCycle}
              onIncrement={handleIncrement}
            />
          </div>

          <div
            onClick={(e) => e.stopPropagation()}
            className="flex items-center gap-3"
          >
            <button
              type="button"
              onClick={handleUndo}
              disabled={activeProgress.count <= 0}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#132A23]/12 bg-white px-4 py-2 text-xs font-medium text-[#132A23] disabled:opacity-40 dark:border-[#EBF0ED]/12 dark:bg-[#131C19] dark:text-[#EBF0ED]"
            >
              <Undo2 className="h-4 w-4" aria-hidden="true" />
              <span>-1</span>
            </button>

            <button
              type="button"
              onClick={handleResetCurrent}
              disabled={activeProgress.count <= 0}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#132A23]/12 bg-white px-4 py-2 text-xs font-medium text-[#132A23] disabled:opacity-40 dark:border-[#EBF0ED]/12 dark:bg-[#131C19] dark:text-[#EBF0ED]"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>Remettre à zéro</span>
            </button>
          </div>
        </main>
      ) : (
        <main className="mx-auto max-w-6xl px-3 pt-2.5 pb-16 sm:px-6 lg:py-8 lg:pb-12">
          {/* Mobile / Tablet Navigation (< lg) placed at top so bottom badges never overlap tabs */}
          <nav
            aria-label="Navigation mobile"
            className="mb-3 grid grid-cols-4 gap-1 rounded-2xl border border-[#132A23]/10 bg-white p-1 dark:border-[#EBF0ED]/10 dark:bg-[#131C19] lg:hidden"
          >
            <button
              type="button"
              onClick={() => setActiveView('compteur')}
              className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1.5 text-[11px] font-medium transition-colors ${
                activeView === 'compteur'
                  ? 'bg-[#1B5E48] text-white dark:bg-[#34A87E] dark:text-[#0C1210]'
                  : 'text-[#132A23]/65 hover:text-[#132A23] dark:text-[#EBF0ED]/65'
              }`}
            >
              <CircleDot className="h-4 w-4" aria-hidden="true" />
              <span>Compteur</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveView('prieres')}
              className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1.5 text-[11px] font-medium transition-colors ${
                activeView === 'prieres'
                  ? 'bg-[#1B5E48] text-white dark:bg-[#34A87E] dark:text-[#0C1210]'
                  : 'text-[#132A23]/65 hover:text-[#132A23] dark:text-[#EBF0ED]/65'
              }`}
            >
              <Clock className="h-4 w-4" aria-hidden="true" />
              <span>Prières</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveView('invocations')}
              className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1.5 text-[11px] font-medium transition-colors ${
                activeView === 'invocations'
                  ? 'bg-[#1B5E48] text-white dark:bg-[#34A87E] dark:text-[#0C1210]'
                  : 'text-[#132A23]/65 hover:text-[#132A23] dark:text-[#EBF0ED]/65'
              }`}
            >
              <BookOpen className="h-4 w-4" aria-hidden="true" />
              <span>Invocations</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveView('historique')}
              className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1.5 text-[11px] font-medium transition-colors ${
                activeView === 'historique'
                  ? 'bg-[#1B5E48] text-white dark:bg-[#34A87E] dark:text-[#0C1210]'
                  : 'text-[#132A23]/65 hover:text-[#132A23] dark:text-[#EBF0ED]/65'
              }`}
            >
              <BarChart3 className="h-4 w-4" aria-hidden="true" />
              <span>Historique</span>
            </button>
          </nav>

          {activeView === 'compteur' && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start lg:gap-8">
              {/* Left / Center Tactile Counter Studio */}
              <section
                aria-label="Compteur de tesbih"
                className="flex flex-col items-center rounded-3xl border border-[#132A23]/10 bg-white px-3.5 py-4 sm:px-8 sm:py-8 dark:border-[#EBF0ED]/10 dark:bg-[#131C19] lg:col-span-7"
              >
                {/* Invocation Header */}
                <div className="w-full max-w-lg text-center">
                  <div className="mb-2 flex items-center justify-center sm:mb-3">
                    <button
                      type="button"
                      onClick={() => setQuickWriteOpen((prev) => !prev)}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[#132A23]/12 bg-[#F7F8F6] px-3 py-1.5 text-xs font-medium text-[#132A23]/80 transition-colors hover:bg-[#132A23]/6 hover:text-[#132A23] focus-visible:outline-2 focus-visible:outline-[#1B5E48] dark:border-[#EBF0ED]/12 dark:bg-[#0C1210] dark:text-[#EBF0ED]/80 dark:hover:bg-[#EBF0ED]/10"
                    >
                      <PenLine className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{quickWriteOpen ? 'Fermer la saisie' : 'Écrire un tasbih'}</span>
                    </button>
                  </div>

                  {quickWriteOpen && (
                    <form
                      onSubmit={handleQuickWriteSubmit}
                      className="mb-4 rounded-2xl border border-[#132A23]/12 bg-[#F7F8F6] p-3.5 text-left dark:border-[#EBF0ED]/12 dark:bg-[#0C1210]"
                    >
                      <label
                        htmlFor="quick-write-tasbih"
                        className="block text-xs font-medium text-[#132A23]/75 dark:text-[#EBF0ED]/75"
                      >
                        Écrivez votre tasbih (arabe ou français)
                      </label>
                      <div className="mt-1.5 flex flex-col gap-2 sm:flex-row">
                        <input
                          id="quick-write-tasbih"
                          type="text"
                          dir="auto"
                          autoFocus
                          value={quickWriteText}
                          onChange={(e) => setQuickWriteText(e.target.value)}
                          placeholder="Ex. : سبحان الله وبحمده"
                          className="min-h-[42px] flex-1 rounded-xl border border-[#132A23]/15 bg-white px-3 py-2 text-base text-[#132A23] placeholder:text-[#132A23]/40 focus:border-[#1B5E48] focus:outline-none dark:border-[#EBF0ED]/15 dark:bg-[#131C19] dark:text-[#EBF0ED] dark:placeholder:text-[#EBF0ED]/35 dark:focus:border-[#34A87E]"
                        />
                        <button
                          type="submit"
                          disabled={!quickWriteText.trim()}
                          className="min-h-[42px] rounded-xl bg-[#1B5E48] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#154A39] disabled:opacity-45 dark:bg-[#34A87E] dark:text-[#0C1210] dark:hover:bg-[#2C936E] whitespace-nowrap shrink-0"
                        >
                          Ajouter
                        </button>
                      </div>
                      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] font-medium text-[#132A23]/60 dark:text-[#EBF0ED]/60">
                          Objectif :
                        </span>
                        {[
                          { val: 33, label: '33' },
                          { val: 99, label: '99' },
                          { val: 100, label: '100' },
                          { val: 0, label: 'Libre' },
                        ].map((opt) => (
                          <button
                            key={opt.val}
                            type="button"
                            onClick={() => setQuickWriteTarget(opt.val)}
                            className={`min-h-[32px] rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                              quickWriteTarget === opt.val
                                ? 'bg-[#1B5E48] text-white dark:bg-[#34A87E] dark:text-[#0C1210]'
                                : 'bg-white text-[#132A23]/70 hover:text-[#132A23] dark:bg-[#131C19] dark:text-[#EBF0ED]/70'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </form>
                  )}

                  {displayedArabic && (
                    <p
                      dir="rtl"
                      className="font-arabic text-2xl leading-snug text-[#132A23] dark:text-[#EBF0ED] sm:text-4xl sm:leading-relaxed"
                    >
                      {displayedArabic}
                    </p>
                  )}
                  {displayedTitle !== displayedArabic ? (
                    <h1 className="mt-1 font-display text-2xl font-semibold tracking-tight text-balance text-[#132A23] dark:text-[#EBF0ED] sm:mt-2 sm:text-4xl">
                      {displayedTitle}
                    </h1>
                  ) : (
                    <h1 className="sr-only">{displayedTitle}</h1>
                  )}
                  {displayedSub && (
                    <p className="mt-1 text-xs leading-relaxed text-[#132A23]/65 dark:text-[#EBF0ED]/65 sm:mt-1.5 sm:text-sm">
                      {displayedSub}
                    </p>
                  )}

                  {/* Sequence Stepper for Tesbih après la prière */}
                  {activePreset.sequence && (
                    <div
                      role="tablist"
                      aria-label="Étapes du tesbih après la prière"
                      className="mt-2.5 inline-flex flex-wrap items-center justify-center gap-1 rounded-xl bg-[#F7F8F6] p-1 dark:bg-[#0C1210] sm:mt-4"
                    >
                      {activePreset.sequence.map((step, idx) => {
                        const active = idx === sequenceStepIndex;
                        const shortLabel =
                          idx < 3 ? step.arabic : 'التهليل';
                        return (
                          <button
                            key={step.label}
                            type="button"
                            role="tab"
                            aria-selected={active}
                            onClick={() => handleSelectSequenceStep(idx)}
                            className={`min-h-[32px] rounded-lg px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 sm:min-h-[36px] sm:px-3 sm:py-1.5 sm:text-xs ${
                              active
                                ? 'bg-white text-[#1B5E48] shadow-xs dark:bg-[#1A2622] dark:text-[#34A87E]'
                                : 'text-[#132A23]/60 hover:text-[#132A23] dark:text-[#EBF0ED]/60 dark:hover:text-[#EBF0ED]'
                            }`}
                          >
                            <span className="font-mono">{idx + 1}.</span>{' '}
                            <span className="font-arabic text-xs sm:text-sm">{shortLabel}</span>{' '}
                            <span className="font-mono">({step.target})</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Cycle Completion Quiet Notice (Fixed min-height prevents layout jump) */}
                <div className="mt-2 flex min-h-[20px] items-center justify-center text-center sm:mt-3 sm:min-h-[24px]">
                  {isTargetReached ? (
                    <p className="text-xs font-medium text-[#B5893A] dark:text-[#D4AF6A]">
                      {nextStepPreview
                        ? `Cycle terminé · Touchez pour passer à ${nextStepPreview}`
                        : 'Cycle terminé · Touchez pour entamer un nouveau tour'}
                    </p>
                  ) : (
                    <p className="text-[11px] text-[#132A23]/50 tabular-nums dark:text-[#EBF0ED]/50 sm:text-xs">
                      {activeProgress.cycles > 0
                        ? `${activeProgress.cycles} ${activeProgress.cycles > 1 ? 'cycles complétés' : 'cycle complété'}`
                        : 'Touchez le cercle pour compter'}
                    </p>
                  )}
                </div>

                {/* Main Tactile Bead Ring */}
                <div className="my-1 sm:my-2">
                  <BeadRing
                    count={activeProgress.count}
                    target={activeTarget}
                    totalTapIndex={totalTapIndex}
                    material={activeMaterial}
                    darkMode={state.preferences.darkMode}
                    justCompletedCycle={justCompletedCycle}
                    onIncrement={handleIncrement}
                  />
                </div>

                {/* Primary Tactile Actions: Undo & Reset */}
                <div className="mt-2 flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={handleUndo}
                    disabled={activeProgress.count <= 0}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#132A23]/12 bg-[#F7F8F6] px-4 py-2 text-xs font-medium text-[#132A23] transition-colors hover:bg-[#132A23]/8 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-[#1B5E48] dark:border-[#EBF0ED]/12 dark:bg-[#0C1210] dark:text-[#EBF0ED] dark:hover:bg-[#EBF0ED]/10"
                  >
                    <Undo2 className="h-4 w-4" aria-hidden="true" />
                    <span>Annuler (-1)</span>
                  </button>

                  {!confirmReset ? (
                    <button
                      type="button"
                      onClick={() => {
                        if (activeProgress.count > 0) {
                          setConfirmReset(true);
                        }
                      }}
                      disabled={activeProgress.count <= 0}
                      className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#132A23]/12 bg-[#F7F8F6] px-4 py-2 text-xs font-medium text-[#132A23] transition-colors hover:bg-[#132A23]/8 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-[#1B5E48] dark:border-[#EBF0ED]/12 dark:bg-[#0C1210] dark:text-[#EBF0ED] dark:hover:bg-[#EBF0ED]/10"
                    >
                      <RotateCcw className="h-4 w-4" aria-hidden="true" />
                      <span>Réinitialiser</span>
                    </button>
                  ) : (
                    <div className="flex items-center gap-1.5 rounded-xl border border-[#B5893A]/40 bg-[#B5893A]/10 px-2.5 py-1 dark:border-[#D4AF6A]/40 dark:bg-[#D4AF6A]/10">
                      <button
                        type="button"
                        onClick={handleResetCurrent}
                        className="min-h-[36px] rounded-lg bg-[#132A23] px-3 py-1 text-xs font-medium text-white dark:bg-[#EBF0ED] dark:text-[#0C1210]"
                      >
                        Confirmer zéro
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmReset(false)}
                        className="min-h-[36px] rounded-lg px-2.5 py-1 text-xs font-medium text-[#132A23]/70 dark:text-[#EBF0ED]/70"
                      >
                        Annuler
                      </button>
                    </div>
                  )}
                </div>

                {/* Hairline Separator */}
                <div className="my-6 h-px w-full bg-[#132A23]/8 dark:bg-[#EBF0ED]/8" />

                {/* Workspace Preferences & Target Selector */}
                <div className="flex w-full flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  {/* Target Selector (for non-sequence dhikrs) */}
                  {!activePreset.sequence ? (
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-medium text-[#132A23]/60 dark:text-[#EBF0ED]/60">
                        Objectif
                      </span>
                      <div className="flex items-center gap-1 rounded-xl bg-[#F7F8F6] p-1 dark:bg-[#0C1210]">
                        {TARGET_OPTIONS.map((opt) => {
                          const isSelected = activeTarget === opt.value && !customTargetOpen;
                          return (
                            <button
                              key={opt.value}
                              type="button"
                              onClick={() => handleSelectTarget(opt.value)}
                              className={`min-h-[36px] min-w-[38px] rounded-lg px-2.5 py-1 font-mono text-xs font-medium transition-colors tabular-nums ${
                                isSelected
                                  ? 'bg-white text-[#1B5E48] shadow-xs dark:bg-[#1A2622] dark:text-[#34A87E]'
                                  : 'text-[#132A23]/65 hover:text-[#132A23] dark:text-[#EBF0ED]/65 dark:hover:text-[#EBF0ED]'
                              }`}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                        <button
                          type="button"
                          onClick={() => {
                            setCustomTargetValue(String(activeTarget || 33));
                            setCustomTargetOpen((prev) => !prev);
                          }}
                          className={`min-h-[36px] rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                            customTargetOpen ||
                            ![33, 99, 100, 0].includes(activeTarget)
                              ? 'bg-white text-[#1B5E48] shadow-xs dark:bg-[#1A2622] dark:text-[#34A87E]'
                              : 'text-[#132A23]/65 hover:text-[#132A23] dark:text-[#EBF0ED]/65 dark:hover:text-[#EBF0ED]'
                          }`}
                        >
                          {![33, 99, 100, 0].includes(activeTarget)
                            ? activeTarget
                            : 'Autre'}
                        </button>
                      </div>

                      {customTargetOpen && (
                        <form onSubmit={handleApplyCustomTarget} className="flex items-center gap-1.5">
                          <input
                            type="number"
                            min={1}
                            max={99999}
                            value={customTargetValue}
                            onChange={(e) => setCustomTargetValue(e.target.value)}
                            aria-label="Objectif personnalisé"
                            className="w-20 rounded-lg border border-[#132A23]/15 bg-[#F7F8F6] px-2.5 py-1.5 font-mono text-xs tabular-nums focus:border-[#1B5E48] focus:outline-none dark:border-[#EBF0ED]/15 dark:bg-[#0C1210]"
                          />
                          <button
                            type="submit"
                            className="min-h-[36px] rounded-lg bg-[#1B5E48] px-3 py-1 text-xs font-medium text-white dark:bg-[#34A87E] dark:text-[#0C1210]"
                          >
                            OK
                          </button>
                        </form>
                      )}
                    </div>
                  ) : (
                    <div className="text-xs text-[#132A23]/60 dark:text-[#EBF0ED]/60">
                      Étape {sequenceStepIndex + 1} sur {activePreset.sequence.length}
                    </div>
                  )}

                  {/* Sensory & Material Controls */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    {/* Bead Material Swatches */}
                    <div
                      role="group"
                      aria-label="Matière des perles"
                      className="mr-1 flex items-center gap-1.5 rounded-xl bg-[#F7F8F6] px-2 py-1.5 dark:bg-[#0C1210]"
                    >
                      {BEAD_MATERIALS.map((mat) => {
                        const selected = state.preferences.beadMaterial === mat.id;
                        return (
                          <button
                            key={mat.id}
                            type="button"
                            onClick={() => setBeadMaterial(mat.id)}
                            title={`Perles en ${mat.label}`}
                            aria-label={`Perles en ${mat.label}`}
                            aria-pressed={selected}
                            className={`flex h-7 w-7 items-center justify-center rounded-full transition-transform ${
                              selected
                                ? 'scale-110 ring-2 ring-[#132A23] ring-offset-2 ring-offset-[#F7F8F6] dark:ring-[#EBF0ED] dark:ring-offset-[#0C1210]'
                                : 'opacity-70 hover:opacity-100'
                            }`}
                          >
                            <span
                              className="h-4 w-4 rounded-full"
                              style={{
                                backgroundColor: state.preferences.darkMode
                                  ? mat.darkBeadFill
                                  : mat.beadFill,
                              }}
                            />
                          </button>
                        );
                      })}
                    </div>

                    <button
                      type="button"
                      onClick={() => togglePreference('soundEnabled')}
                      aria-pressed={state.preferences.soundEnabled}
                      title={state.preferences.soundEnabled ? 'Désactiver le son' : 'Activer le son'}
                      aria-label={state.preferences.soundEnabled ? 'Son activé' : 'Son désactivé'}
                      className={`flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border transition-colors ${
                        state.preferences.soundEnabled
                          ? 'border-[#1B5E48]/25 bg-[#1B5E48]/10 text-[#1B5E48] dark:border-[#34A87E]/30 dark:bg-[#34A87E]/15 dark:text-[#34A87E]'
                          : 'border-[#132A23]/12 bg-[#F7F8F6] text-[#132A23]/55 dark:border-[#EBF0ED]/12 dark:bg-[#0C1210] dark:text-[#EBF0ED]/55'
                      }`}
                    >
                      {state.preferences.soundEnabled ? (
                        <Volume2 className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <VolumeX className="h-4 w-4" aria-hidden="true" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => togglePreference('vibrationEnabled')}
                      aria-pressed={state.preferences.vibrationEnabled}
                      title={
                        state.preferences.vibrationEnabled
                          ? 'Désactiver la vibration'
                          : 'Activer la vibration'
                      }
                      aria-label={
                        state.preferences.vibrationEnabled
                          ? 'Vibration activée'
                          : 'Vibration désactivée'
                      }
                      className={`flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border transition-colors ${
                        state.preferences.vibrationEnabled
                          ? 'border-[#1B5E48]/25 bg-[#1B5E48]/10 text-[#1B5E48] dark:border-[#34A87E]/30 dark:bg-[#34A87E]/15 dark:text-[#34A87E]'
                          : 'border-[#132A23]/12 bg-[#F7F8F6] text-[#132A23]/55 dark:border-[#EBF0ED]/12 dark:bg-[#0C1210] dark:text-[#EBF0ED]/55'
                      }`}
                    >
                      <Smartphone className="h-4 w-4" aria-hidden="true" />
                    </button>

                    <button
                      type="button"
                      onClick={() => togglePreference('darkMode')}
                      aria-pressed={state.preferences.darkMode}
                      title={
                        state.preferences.darkMode
                          ? 'Passer en mode clair'
                          : 'Passer en mode sombre'
                      }
                      aria-label={
                        state.preferences.darkMode
                          ? 'Mode sombre activé'
                          : 'Mode clair activé'
                      }
                      className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border border-[#132A23]/12 bg-[#F7F8F6] text-[#132A23]/75 transition-colors hover:text-[#132A23] dark:border-[#EBF0ED]/12 dark:bg-[#0C1210] dark:text-[#EBF0ED]/75 dark:hover:text-[#EBF0ED]"
                    >
                      {state.preferences.darkMode ? (
                        <Sun className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <Moon className="h-4 w-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>
              </section>

              {/* Right Column on Desktop (Summary + Quick Dhikr List) */}
              <aside className="space-y-6 lg:col-span-5">
                {/* Today's Quiet Metrics */}
                <div className="rounded-2xl border border-[#132A23]/10 bg-white p-5 dark:border-[#EBF0ED]/10 dark:bg-[#131C19]">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-display text-xl font-semibold text-[#132A23] dark:text-[#EBF0ED]">
                      Bilan du jour
                    </h2>
                    <button
                      type="button"
                      onClick={() => setActiveView('historique')}
                      className="text-xs font-medium text-[#1B5E48] hover:underline dark:text-[#34A87E]"
                    >
                      Voir l’historique
                    </button>
                  </div>

                  <div className="mt-4 grid grid-cols-3 gap-4 border-t border-[#132A23]/8 pt-4 dark:border-[#EBF0ED]/8">
                    <div>
                      <div className="text-xs text-[#132A23]/60 dark:text-[#EBF0ED]/60">
                        Aujourd’hui
                      </div>
                      <div className="mt-1 font-mono text-xl font-semibold text-[#132A23] tabular-nums dark:text-[#EBF0ED]">
                        {todayCount.toLocaleString('fr-FR')}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-[#132A23]/60 dark:text-[#EBF0ED]/60">
                        Cycles actifs
                      </div>
                      <div className="mt-1 font-mono text-xl font-semibold text-[#132A23] tabular-nums dark:text-[#EBF0ED]">
                        {activeProgress.cycles.toLocaleString('fr-FR')}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-[#132A23]/60 dark:text-[#EBF0ED]/60">
                        Total global
                      </div>
                      <div className="mt-1 font-mono text-xl font-semibold text-[#132A23] tabular-nums dark:text-[#EBF0ED]">
                        {totalAllTime.toLocaleString('fr-FR')}
                      </div>
                    </div>
                  </div>

                  {/* Subtle daily goal progress inside Bilan du jour */}
                  <div className="mt-4 border-t border-[#132A23]/8 pt-3.5 dark:border-[#EBF0ED]/8">
                    <div className="flex items-center justify-between text-xs text-[#132A23]/60 tabular-nums dark:text-[#EBF0ED]/60">
                      <span>Objectif du jour</span>
                      <span>
                        {todayCount.toLocaleString('fr-FR')} / {state.preferences.dailyGoal.toLocaleString('fr-FR')}
                      </span>
                    </div>
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#132A23]/8 dark:bg-[#EBF0ED]/10">
                      <div
                        style={{
                          width: `${Math.min(
                            100,
                            Math.max(
                              todayCount > 0 ? 3 : 0,
                              Math.round((todayCount / Math.max(1, state.preferences.dailyGoal)) * 100)
                            )
                          )}%`,
                        }}
                        className={`h-full rounded-full transition-all duration-200 ${
                          todayCount >= state.preferences.dailyGoal
                            ? 'bg-[#B5893A] dark:bg-[#D4AF6A]'
                            : 'bg-[#1B5E48] dark:bg-[#34A87E]'
                        }`}
                      />
                    </div>
                  </div>
                </div>

                {/* Next Prayer Quick Strip inside Counter Sidebar */}
                <div className="rounded-2xl border border-[#132A23]/10 bg-white p-4 sm:p-5 dark:border-[#EBF0ED]/10 dark:bg-[#131C19]">
                  {prayerSchedule ? (
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 text-xs text-[#132A23]/60 dark:text-[#EBF0ED]/60">
                          <Bell className="h-3.5 w-3.5 text-[#1B5E48] dark:text-[#34A87E]" aria-hidden="true" />
                          <span>
                            {prayerSchedule.nextPrayer.isTomorrow
                              ? 'Prochaine prière (demain)'
                              : 'Prochaine prière'}
                          </span>
                          {state.prayerAlarm.location && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="truncate">{state.prayerAlarm.location.city}</span>
                            </>
                          )}
                        </div>
                        <div className="mt-1 flex items-baseline gap-2">
                          <span className="font-display text-lg font-semibold text-[#132A23] dark:text-[#EBF0ED]">
                            {prayerSchedule.nextPrayer.french}
                          </span>
                          <span className="font-mono text-base font-semibold text-[#1B5E48] tabular-nums dark:text-[#34A87E]">
                            {prayerSchedule.nextPrayer.formattedTime}
                          </span>
                          <span className="font-mono text-xs text-[#132A23]/55 tabular-nums dark:text-[#EBF0ED]/55">
                            · {formatCountdown(Math.max(0, prayerSchedule.nextPrayer.time.getTime() - now.getTime()))}
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setActiveView('prieres')}
                        className="min-h-[38px] rounded-xl border border-[#132A23]/12 bg-[#F7F8F6] px-3 py-1.5 text-xs font-medium text-[#132A23] transition-colors hover:bg-[#132A23]/6 dark:border-[#EBF0ED]/12 dark:bg-[#0C1210] dark:text-[#EBF0ED] whitespace-nowrap shrink-0"
                      >
                        Horaires
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-3">
                      <div className="text-xs text-[#132A23]/70 dark:text-[#EBF0ED]/70">
                        Horaires de prière GPS et réveil Adhan
                      </div>
                      <button
                        type="button"
                        onClick={() => setActiveView('prieres')}
                        className="min-h-[38px] rounded-xl bg-[#1B5E48] px-3.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#154A39] dark:bg-[#34A87E] dark:text-[#0C1210] whitespace-nowrap shrink-0"
                      >
                        Configurer
                      </button>
                    </div>
                  )}
                </div>

                {/* PWA Install Prompt / Guide */}
                <PWAInstallButton />

                {/* Desktop Quick Invocation Switcher */}
                <div className="hidden lg:block">
                  <DhikrPanel
                    presets={allPresets}
                    activeDhikrId={activePreset.id}
                    progressById={state.progressById}
                    onSelectDhikr={handleSelectDhikr}
                    onAddCustomDhikr={handleAddCustomDhikr}
                    onDeleteCustomDhikr={handleDeleteCustomDhikr}
                  />
                </div>
              </aside>
            </div>
          )}

          {activeView === 'prieres' && (
            <div className="mx-auto max-w-5xl">
              <PrayerPanel
                now={now}
                settings={state.prayerAlarm}
                schedule={prayerSchedule}
                gpsLoading={gpsLoading}
                gpsError={gpsError}
                previewSoundId={previewSoundId}
                notificationPermission={notificationPermission}
                wakeLockSupported={wakeLockSupported}
                wakeLockActive={wakeLockActive}
                onRequestGps={() => requestGpsLocation(false)}
                onSelectManualCity={(loc) => {
                  setGpsError(null);
                  setState((prev) => ({
                    ...prev,
                    prayerAlarm: {
                      ...prev.prayerAlarm,
                      location: loc,
                    },
                  }));
                }}
                onToggleMasterAlarm={() =>
                  setState((prev) => ({
                    ...prev,
                    prayerAlarm: {
                      ...prev.prayerAlarm,
                      masterEnabled: !prev.prayerAlarm.masterEnabled,
                    },
                  }))
                }
                onTogglePrayerAlarm={(prayerId) =>
                  setState((prev) => ({
                    ...prev,
                    prayerAlarm: {
                      ...prev.prayerAlarm,
                      prayers: {
                        ...prev.prayerAlarm.prayers,
                        [prayerId]: !prev.prayerAlarm.prayers[prayerId],
                      },
                    },
                  }))
                }
                onChangeSound={(sound: AdhanSoundId) => {
                  stopAdhanCall();
                  setPreviewSoundId(null);
                  setState((prev) => ({
                    ...prev,
                    prayerAlarm: {
                      ...prev.prayerAlarm,
                      sound,
                    },
                  }));
                }}
                onApplySoundToAll={(sound: AdhanSoundId) => {
                  setState((prev) => ({
                    ...prev,
                    prayerAlarm: {
                      ...prev.prayerAlarm,
                      sound,
                      prayerSounds: {
                        fajr: sound,
                        dhuhr: sound,
                        asr: sound,
                        maghrib: sound,
                        isha: sound,
                      },
                    },
                  }));
                }}
                onChangePrayerSound={(prayerId: PrayerId, sound: AdhanSoundId) => {
                  setState((prev) => ({
                    ...prev,
                    prayerAlarm: {
                      ...prev.prayerAlarm,
                      prayerSounds: {
                        ...prev.prayerAlarm.prayerSounds,
                        [prayerId]: sound,
                      },
                    },
                  }));
                }}
                onChangeOffset={(offsetMinutes: number) =>
                  setState((prev) => ({
                    ...prev,
                    prayerAlarm: {
                      ...prev.prayerAlarm,
                      offsetMinutes,
                    },
                  }))
                }
                onChangeMethod={(calculationMethod: CalculationMethodId) =>
                  setState((prev) => ({
                    ...prev,
                    prayerAlarm: {
                      ...prev.prayerAlarm,
                      calculationMethod,
                    },
                  }))
                }
                onChangeMadhab={(madhab: MadhabId) =>
                  setState((prev) => ({
                    ...prev,
                    prayerAlarm: {
                      ...prev.prayerAlarm,
                      madhab,
                    },
                  }))
                }
                onTogglePreviewSound={handleTogglePreviewSound}
                onTriggerTestAlarmOverlay={() => {
                  const targetPrayer = prayerSchedule?.nextPrayer.id || 'fajr';
                  const targetTime = prayerSchedule?.nextPrayer.formattedTime || '05:42';
                  fireAdhanAlarm(targetPrayer, targetTime, true);
                }}
                onRequestNotificationPermission={handleRequestNotificationPermission}
                onToggleKeepScreenAwake={() =>
                  setState((prev) => ({
                    ...prev,
                    prayerAlarm: {
                      ...prev.prayerAlarm,
                      keepScreenAwake: !prev.prayerAlarm.keepScreenAwake,
                    },
                  }))
                }
              />
            </div>
          )}

          {activeView === 'invocations' && (
            <div className="mx-auto max-w-3xl">
              <DhikrPanel
                presets={allPresets}
                activeDhikrId={activePreset.id}
                progressById={state.progressById}
                onSelectDhikr={handleSelectDhikr}
                onAddCustomDhikr={handleAddCustomDhikr}
                onDeleteCustomDhikr={handleDeleteCustomDhikr}
              />
            </div>
          )}

          {activeView === 'historique' && (
            <div className="mx-auto max-w-4xl">
              <HistoryPanel
                presets={allPresets}
                progressById={state.progressById}
                dailyHistory={state.dailyHistory}
                todayKey={todayKey}
                dailyGoal={state.preferences.dailyGoal}
                onUpdateDailyGoal={setDailyGoal}
                onClearHistory={handleClearHistory}
              />
            </div>
          )}
        </main>
      )}

      {/* Quiet Desktop Footer */}
      {!zenMode && (
        <footer className="hidden border-t border-[#132A23]/8 py-5 text-center text-xs text-[#132A23]/45 dark:border-[#EBF0ED]/8 dark:text-[#EBF0ED]/45 lg:block">
          Tesbih · Sauvegarde locale automatique · Raccourcis : Espace (+1), Retour arrière (-1), Échap (Épuré)
        </footer>
      )}

      {activeAlarm && (
        <AdhanAlarmOverlay
          prayerId={activeAlarm.prayerId}
          scheduledTimeLabel={activeAlarm.scheduledTimeLabel}
          cityLabel={state.prayerAlarm.location?.city || ''}
          isTestPreview={activeAlarm.isTestPreview}
          onStop={handleStopAlarm}
          onSnooze={handleSnoozeAlarm}
        />
      )}

      <OfflineIndicator />
    </div>
  );
}
