import { AdhanSoundId } from '../types/tasbih';

const AUDIO_BASE = `${import.meta.env.BASE_URL}audio`;

export const ADHAN_SOUND_OPTIONS: {
  id: AdhanSoundId;
  label: string;
  shortLabel: string;
  description: string;
  audioSrc?: string;
}[] = [
  {
    id: 'madinah',
    label: 'Adhan de Médine (Al-Masjid an-Nabawi)',
    shortLabel: 'Médine',
    description: 'Appel authentique de la Mosquée du Prophète ﷺ',
    audioSrc: `${AUDIO_BASE}/adhan-madinah.mp3`,
  },
  {
    id: 'abdelbaset',
    label: 'Adhan de Cheikh Abdelbaset Abdessamad',
    shortLabel: 'Abdelbaset',
    description: 'Récitation emblématique de Cheikh Abdelbaset',
    audioSrc: `${AUDIO_BASE}/adhan-abdelbaset.mp3`,
  },
  {
    id: 'alger',
    label: 'Adhan d’Alger Centre (style algérois)',
    shortLabel: 'Alger Centre',
    description: 'Mélodie traditionnelle des mosquées d’Alger',
    audioSrc: `${AUDIO_BASE}/adhan-alger.mp3`,
  },
  {
    id: 'hijaz',
    label: 'Mélodie douce (Maqam Hijaz)',
    shortLabel: 'Hijaz doux',
    description: 'Carillon mélodique inspiré du Maqam Hijaz',
  },
  {
    id: 'fajr_alarm',
    label: 'Réveil Fajr progressif',
    shortLabel: 'Réveil Fajr',
    description: 'Sonnerie montante claire conçue pour le réveil du matin',
  },
  {
    id: 'chime',
    label: 'Carillon discret',
    shortLabel: 'Carillon',
    description: 'Trois accords doux pour un rappel silencieux',
  },
];

let adhanCtx: AudioContext | null = null;
let activeNodes: AudioNode[] = [];
let activeTimers: number[] = [];
let activeHtmlAudio: HTMLAudioElement | null = null;
let isPlayingState = false;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!adhanCtx) {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (AudioCtx) {
      adhanCtx = new AudioCtx();
    }
  }
  if (adhanCtx && adhanCtx.state === 'suspended') {
    adhanCtx.resume().catch(() => {});
  }
  return adhanCtx;
}

export function isAdhanPlaying(): boolean {
  return isPlayingState;
}

export function stopAdhanCall(): void {
  isPlayingState = false;
  activeTimers.forEach((id) => window.clearTimeout(id));
  activeTimers = [];

  if (activeHtmlAudio) {
    try {
      activeHtmlAudio.pause();
      activeHtmlAudio.currentTime = 0;
      activeHtmlAudio.onended = null;
      activeHtmlAudio.onerror = null;
      activeHtmlAudio.src = '';
    } catch {
      // Ignore cleanup errors
    }
    activeHtmlAudio = null;
  }

  activeNodes.forEach((node) => {
    try {
      if ('stop' in node && typeof (node as OscillatorNode).stop === 'function') {
        (node as OscillatorNode).stop();
      }
      node.disconnect();
    } catch {
      // Ignore already-stopped nodes
    }
  });
  activeNodes = [];
}

function scheduleTone(
  ctx: AudioContext,
  destination: AudioNode,
  freq: number,
  startOffsetSec: number,
  durationSec: number,
  volume: number,
  wave: OscillatorType = 'triangle',
  withVibrato = false
): void {
  const startTime = ctx.currentTime + startOffsetSec;
  const osc = ctx.createOscillator();
  const harmonic = ctx.createOscillator();
  const filter = ctx.createBiquadFilter();
  const gain = ctx.createGain();
  const harmGain = ctx.createGain();

  osc.type = wave;
  osc.frequency.setValueAtTime(freq, startTime);

  harmonic.type = 'sine';
  harmonic.frequency.setValueAtTime(freq * 2, startTime);

  if (withVibrato) {
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.setValueAtTime(5.2, startTime);
    lfoGain.gain.setValueAtTime(freq * 0.008, startTime);
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);
    lfo.start(startTime);
    lfo.stop(startTime + durationSec + 0.05);
    activeNodes.push(lfo, lfoGain);
  }

  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(1450, startTime);
  filter.Q.setValueAtTime(1.2, startTime);

  const attack = Math.min(0.14, durationSec * 0.25);
  const release = Math.min(0.35, durationSec * 0.4);
  gain.gain.setValueAtTime(0.0001, startTime);
  gain.gain.linearRampToValueAtTime(volume, startTime + attack);
  gain.gain.setValueAtTime(
    volume * 0.88,
    Math.max(startTime + attack, startTime + durationSec - release)
  );
  gain.gain.exponentialRampToValueAtTime(0.0001, startTime + durationSec);

  harmGain.gain.setValueAtTime(0.28, startTime);

  osc.connect(filter);
  harmonic.connect(harmGain);
  harmGain.connect(filter);
  filter.connect(gain);
  gain.connect(destination);

  osc.start(startTime);
  osc.stop(startTime + durationSec + 0.04);
  harmonic.start(startTime);
  harmonic.stop(startTime + durationSec + 0.04);

  activeNodes.push(osc, harmonic, filter, gain, harmGain);
}

function playSynthesizedCall(
  soundId: 'hijaz' | 'chime' | 'fajr_alarm',
  options?: { loop?: boolean; onEnded?: () => void }
): void {
  const ctx = getCtx();
  if (!ctx) {
    options?.onEnded?.();
    return;
  }

  isPlayingState = true;

  const master = ctx.createGain();
  master.gain.setValueAtTime(0.9, ctx.currentTime);

  const delay = ctx.createDelay(1.0);
  delay.delayTime.setValueAtTime(0.24, ctx.currentTime);
  const feedback = ctx.createGain();
  feedback.gain.setValueAtTime(0.22, ctx.currentTime);
  const echoFilter = ctx.createBiquadFilter();
  echoFilter.type = 'lowpass';
  echoFilter.frequency.setValueAtTime(1100, ctx.currentTime);

  master.connect(ctx.destination);
  master.connect(delay);
  delay.connect(echoFilter);
  echoFilter.connect(feedback);
  feedback.connect(delay);
  echoFilter.connect(ctx.destination);

  activeNodes.push(master, delay, feedback, echoFilter);

  let totalDurationSec = 0;

  if (soundId === 'chime') {
    const notes: [number, number, number][] = [
      [392.0, 0.0, 1.3],
      [493.88, 0.25, 1.3],
      [587.33, 0.5, 1.8],
      [392.0, 2.3, 1.4],
      [523.25, 2.55, 1.5],
      [659.25, 2.8, 2.2],
    ];
    notes.forEach(([f, start, dur]) => {
      scheduleTone(ctx, master, f, start, dur, 0.14, 'sine', false);
    });
    totalDurationSec = 5.4;
  } else if (soundId === 'fajr_alarm') {
    const motif: [number, number, number, number][] = [
      [293.66, 0.0, 0.75, 0.18],
      [369.99, 0.72, 0.65, 0.21],
      [392.0, 1.35, 1.25, 0.24],
      [440.0, 2.75, 0.75, 0.24],
      [392.0, 3.45, 0.55, 0.21],
      [369.99, 3.98, 0.6, 0.2],
      [311.13, 4.55, 0.6, 0.18],
      [293.66, 5.15, 1.4, 0.22],
      [587.33, 7.0, 0.45, 0.19],
      [739.99, 7.45, 0.45, 0.2],
      [783.99, 7.9, 1.15, 0.22],
      [587.33, 9.3, 0.45, 0.18],
      [440.0, 9.8, 1.3, 0.2],
    ];
    motif.forEach(([f, start, dur, vol]) => {
      scheduleTone(ctx, master, f, start, dur, vol, 'triangle', true);
    });
    totalDurationSec = 11.6;
  } else {
    const hijazPhrase: [number, number, number, number][] = [
      [293.66, 0.0, 0.9, 0.15],
      [369.99, 0.85, 0.85, 0.18],
      [392.0, 1.65, 1.8, 0.2],
      [440.0, 3.8, 0.9, 0.21],
      [392.0, 4.65, 0.65, 0.19],
      [369.99, 5.25, 0.7, 0.18],
      [311.13, 5.9, 0.65, 0.16],
      [293.66, 6.5, 1.7, 0.18],
      [369.99, 8.7, 0.75, 0.17],
      [392.0, 9.4, 0.75, 0.19],
      [466.16, 10.1, 1.0, 0.21],
      [440.0, 11.05, 0.85, 0.2],
      [392.0, 11.85, 0.7, 0.18],
      [369.99, 12.5, 0.75, 0.17],
      [311.13, 13.2, 0.7, 0.15],
      [293.66, 13.85, 2.2, 0.18],
    ];
    hijazPhrase.forEach(([f, start, dur, vol]) => {
      scheduleTone(ctx, master, f, start, dur, vol, 'sine', true);
    });
    totalDurationSec = 16.5;
  }

  const endTimer = window.setTimeout(() => {
    if (!isPlayingState) return;
    if (options?.loop) {
      playSynthesizedCall(soundId, options);
    } else {
      stopAdhanCall();
      options?.onEnded?.();
    }
  }, totalDurationSec * 1000);

  activeTimers.push(endTimer);
}

/**
 * Plays authentic bundled Adhan MP3s (Madinah, Abdelbaset, Alger) with automatic
 * fallback to synthesized Hijaz melody if browser audio playback fails.
 */
export function playAdhanCall(
  soundId: AdhanSoundId,
  options?: { loop?: boolean; onEnded?: () => void }
): void {
  stopAdhanCall();

  const option = ADHAN_SOUND_OPTIONS.find((o) => o.id === soundId);
  if (option?.audioSrc && typeof Audio !== 'undefined') {
    isPlayingState = true;
    const audio = new Audio(option.audioSrc);
    audio.loop = Boolean(options?.loop);
    audio.preload = 'auto';
    activeHtmlAudio = audio;

    audio.onended = () => {
      if (!options?.loop) {
        isPlayingState = false;
        activeHtmlAudio = null;
        options?.onEnded?.();
      }
    };

    audio.onerror = () => {
      if (activeHtmlAudio === audio) {
        activeHtmlAudio = null;
        playSynthesizedCall('hijaz', options);
      }
    };

    audio.play().catch(() => {
      if (activeHtmlAudio === audio) {
        activeHtmlAudio = null;
        playSynthesizedCall('hijaz', options);
      }
    });
    return;
  }

  const synthId =
    soundId === 'chime' || soundId === 'fajr_alarm' ? soundId : 'hijaz';
  playSynthesizedCall(synthId, options);
}
