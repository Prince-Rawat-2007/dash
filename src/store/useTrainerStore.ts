import { create } from 'zustand';
import {
  BLACK_PANTHER_PRESETS,
  BlackPantherStats,
  LUNA_SNOW_STATS,
  PatchPresetId,
  TeamUpMode,
} from '../config/heroStats';
import { DEFAULT_MR_HFOV_DEG, computeCmPer360 } from '../config/sensitivity';
import { DrillId } from '../engine/drills';

export interface Keybinds {
  forward: string;
  backward: string;
  left: string;
  right: string;
  jump: string;
  spiritRend: string;
  spinningKick: string;
  ultimate: string;
  teamUp: string;
  resetDrill: string;
}

export interface TrainerSettings {
  dpi: number;
  sensX: number;
  sensY: number;
  syncSensXY: boolean;
  hFovDeg: number;
  rawMouseInput: boolean;
  patchPreset: PatchPresetId;
  teamUpOverride: TeamUpMode | 'preset';
  instantCooldowns: boolean;
  infiniteUltimate: boolean;
  timeScale: number; // 0.5, 0.75, 1.0
  botHpOverride: number; // 250, 275, 300
  botSpeedMultiplier: number;
  showHitboxes: boolean;
  audioEnabled: boolean;
  audioVolume: number;
  keybinds: Keybinds;
}

export interface CustomModelUrls {
  blackPanther: string | null;
  lunaSnow: string | null;
  blackPantherFlip180: boolean;
  lunaSnowFlip180: boolean;
}

export interface HudSnapshot {
  hp: number;
  shieldHp: number;
  bonusHp: number;
  maxBaseHp: number;
  maxShieldHp: number;
  spearCharges: number;
  spearMaxCharges: number;
  spearRechargeProgress: number; // 0..1
  spearCooldownRemaining: number;
  spiritRendCooldown: number;
  spiritRendMaxCooldown: number;
  spinningKickCooldown: number;
  spinningKickMaxCooldown: number;
  ultCharge: number; // 0..3300
  ultReady: boolean;
  teamUpCooldown: number;
  teamUpActive: boolean;
  cunningActive: boolean;
  isWallRunning: boolean;
  isAirborne: boolean;
  doubleJumpReady: boolean;
  isDashing: boolean;
  isKicking: boolean;
  activeMarksCount: number;
  lastHitMarkerType: 'none' | 'normal' | 'mark_reset' | 'kill';
  lastHitMarkerAt: number;
  lastDashStatusText: string;
}

export interface TelemetryStats {
  resetStreak: number;
  bestStreak: number;
  dashesUsed: number;
  dashesReset: number;
  dashesMissed: number;
  marksApplied: number;
  marksConsumed: number;
  kills: number;
  last180TimeMs: number | null;
  avg180TimeMs: number | null;
  last180ErrorDeg: number | null;
  avg180ErrorDeg: number | null;
  lastTtkMs: number | null;
  bestTtkMs: number | null;
  samples180: number;
}

export interface TrainerStore {
  activeDrill: DrillId;
  isPointerLocked: boolean;
  activeModal: 'none' | 'settings' | 'models' | 'guide';
  drillResetNonce: number;

  settings: TrainerSettings;
  customModels: CustomModelUrls;
  hud: HudSnapshot;
  telemetry: TelemetryStats;

  setActiveDrill: (drill: DrillId) => void;
  triggerDrillReset: () => void;
  setPointerLocked: (locked: boolean) => void;
  setActiveModal: (modal: 'none' | 'settings' | 'models' | 'guide') => void;
  updateSettings: (partial: Partial<TrainerSettings>) => void;
  updateKeybind: (action: keyof Keybinds, code: string) => void;
  setCustomModelUrl: (hero: 'blackPanther' | 'lunaSnow', url: string | null) => void;
  setModelFlip180: (hero: 'blackPanther' | 'lunaSnow', flip: boolean) => void;
  updateHud: (partial: Partial<HudSnapshot>) => void;
  record180Flick: (timeMs: number, signedAngleErrorDeg: number) => void;
  recordDashResult: (reset: boolean) => void;
  recordMarksApplied: (count: number) => void;
  recordKill: (ttkMs: number | null) => void;
  resetTelemetry: () => void;
}

const SETTINGS_STORAGE_KEY = 'wakanda-dash-lab-settings-v1';

const DEFAULT_KEYBINDS: Keybinds = {
  forward: 'KeyW',
  backward: 'KeyS',
  left: 'KeyA',
  right: 'KeyD',
  jump: 'Space',
  spiritRend: 'ShiftLeft',
  spinningKick: 'KeyE',
  ultimate: 'KeyQ',
  teamUp: 'KeyC',
  resetDrill: 'KeyR',
};

const DEFAULT_SETTINGS: TrainerSettings = {
  dpi: 800,
  sensX: 1.5,
  sensY: 1.5,
  syncSensXY: true,
  hFovDeg: DEFAULT_MR_HFOV_DEG,
  rawMouseInput: true,
  patchPreset: 'current_2026',
  teamUpOverride: 'preset',
  instantCooldowns: false,
  infiniteUltimate: true,
  timeScale: 1.0,
  botHpOverride: LUNA_SNOW_STATS.hp,
  botSpeedMultiplier: 1.0,
  showHitboxes: false,
  audioEnabled: true,
  audioVolume: 0.45,
  keybinds: DEFAULT_KEYBINDS,
};

function loadInitialSettings(): TrainerSettings {
  if (typeof window === 'undefined') return DEFAULT_SETTINGS;
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<TrainerSettings>;
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      keybinds: {
        ...DEFAULT_KEYBINDS,
        ...(parsed.keybinds ?? {}),
      },
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function persistSettings(settings: TrainerSettings) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage quota failures
  }
}

const initialSettings = loadInitialSettings();

export function getEffectiveStats(settings: TrainerSettings): BlackPantherStats {
  const base = BLACK_PANTHER_PRESETS[settings.patchPreset];
  return {
    ...base,
    defaultTeamUp:
      settings.teamUpOverride === 'preset' ? base.defaultTeamUp : settings.teamUpOverride,
  };
}

export function getCmPer360(settings: TrainerSettings): number {
  return computeCmPer360(settings.dpi, settings.sensX);
}

const initialStats = getEffectiveStats(initialSettings);

export const useTrainerStore = create<TrainerStore>((set) => ({
  activeDrill: 'ghost_dash_180',
  isPointerLocked: false,
  activeModal: 'none',
  drillResetNonce: 0,

  settings: initialSettings,
  customModels: {
    blackPanther: null,
    lunaSnow: null,
    blackPantherFlip180: true,
    lunaSnowFlip180: true,
  },
  hud: {
    hp: initialStats.baseHp,
    shieldHp: initialStats.shieldHp,
    bonusHp: 0,
    maxBaseHp: initialStats.baseHp,
    maxShieldHp: initialStats.shieldHp,
    spearCharges: initialStats.spearCharges,
    spearMaxCharges: initialStats.spearCharges,
    spearRechargeProgress: 1,
    spearCooldownRemaining: 0,
    spiritRendCooldown: 0,
    spiritRendMaxCooldown: initialStats.spiritRendCooldown,
    spinningKickCooldown: 0,
    spinningKickMaxCooldown: initialStats.spinningKickCooldown,
    ultCharge: initialStats.ultEnergyCost,
    ultReady: true,
    teamUpCooldown: 0,
    teamUpActive: false,
    cunningActive: false,
    isWallRunning: false,
    isAirborne: false,
    doubleJumpReady: true,
    isDashing: false,
    isKicking: false,
    activeMarksCount: 0,
    lastHitMarkerType: 'none',
    lastHitMarkerAt: 0,
    lastDashStatusText: '',
  },
  telemetry: {
    resetStreak: 0,
    bestStreak: 0,
    dashesUsed: 0,
    dashesReset: 0,
    dashesMissed: 0,
    marksApplied: 0,
    marksConsumed: 0,
    kills: 0,
    last180TimeMs: null,
    avg180TimeMs: null,
    last180ErrorDeg: null,
    avg180ErrorDeg: null,
    lastTtkMs: null,
    bestTtkMs: null,
    samples180: 0,
  },

  setActiveDrill: (drill) =>
    set((state) => ({
      activeDrill: drill,
      drillResetNonce: state.drillResetNonce + 1,
    })),

  triggerDrillReset: () =>
    set((state) => ({
      drillResetNonce: state.drillResetNonce + 1,
    })),

  setPointerLocked: (locked) => set({ isPointerLocked: locked }),

  setActiveModal: (modal) => set({ activeModal: modal }),

  updateSettings: (partial) =>
    set((state) => {
      const next: TrainerSettings = {
        ...state.settings,
        ...partial,
      };
      if (next.syncSensXY && partial.sensX !== undefined && partial.sensY === undefined) {
        next.sensY = partial.sensX;
      }
      persistSettings(next);
      return { settings: next };
    }),

  updateKeybind: (action, code) =>
    set((state) => {
      const next: TrainerSettings = {
        ...state.settings,
        keybinds: {
          ...state.settings.keybinds,
          [action]: code,
        },
      };
      persistSettings(next);
      return { settings: next };
    }),

  setCustomModelUrl: (hero, url) =>
    set((state) => ({
      customModels: {
        ...state.customModels,
        [hero]: url,
      },
    })),

  setModelFlip180: (hero, flip) =>
    set((state) => ({
      customModels: {
        ...state.customModels,
        [hero === 'blackPanther' ? 'blackPantherFlip180' : 'lunaSnowFlip180']: flip,
      },
    })),

  updateHud: (partial) =>
    set((state) => ({
      hud: { ...state.hud, ...partial },
    })),

  record180Flick: (timeMs, signedAngleErrorDeg) =>
    set((state) => {
      const t = state.telemetry;
      const n = t.samples180;
      const absErr = Math.abs(signedAngleErrorDeg);
      const nextAvgTime =
        t.avg180TimeMs === null ? timeMs : (t.avg180TimeMs * n + timeMs) / (n + 1);
      const nextAvgErr =
        t.avg180ErrorDeg === null ? absErr : (t.avg180ErrorDeg * n + absErr) / (n + 1);
      return {
        telemetry: {
          ...t,
          last180TimeMs: timeMs,
          avg180TimeMs: nextAvgTime,
          last180ErrorDeg: signedAngleErrorDeg,
          avg180ErrorDeg: nextAvgErr,
          samples180: n + 1,
        },
      };
    }),

  recordDashResult: (reset) =>
    set((state) => {
      const t = state.telemetry;
      const nextStreak = reset ? t.resetStreak + 1 : 0;
      return {
        telemetry: {
          ...t,
          dashesUsed: t.dashesUsed + 1,
          dashesReset: t.dashesReset + (reset ? 1 : 0),
          dashesMissed: t.dashesMissed + (reset ? 0 : 1),
          marksConsumed: t.marksConsumed + (reset ? 1 : 0),
          resetStreak: nextStreak,
          bestStreak: Math.max(t.bestStreak, nextStreak),
        },
      };
    }),

  recordMarksApplied: (count) =>
    set((state) => ({
      telemetry: {
        ...state.telemetry,
        marksApplied: state.telemetry.marksApplied + count,
      },
    })),

  recordKill: (ttkMs) =>
    set((state) => {
      const t = state.telemetry;
      const bestTtkMs =
        ttkMs === null
          ? t.bestTtkMs
          : t.bestTtkMs === null
            ? ttkMs
            : Math.min(t.bestTtkMs, ttkMs);
      return {
        telemetry: {
          ...t,
          kills: t.kills + 1,
          lastTtkMs: ttkMs ?? t.lastTtkMs,
          bestTtkMs,
        },
      };
    }),

  resetTelemetry: () =>
    set({
      telemetry: {
        resetStreak: 0,
        bestStreak: 0,
        dashesUsed: 0,
        dashesReset: 0,
        dashesMissed: 0,
        marksApplied: 0,
        marksConsumed: 0,
        kills: 0,
        last180TimeMs: null,
        avg180TimeMs: null,
        last180ErrorDeg: null,
        avg180ErrorDeg: null,
        lastTtkMs: null,
        bestTtkMs: null,
        samples180: 0,
      },
    }),
}));
