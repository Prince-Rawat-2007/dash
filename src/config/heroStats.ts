export type PatchPresetId = 'current_2026' | 'legacy_classic';
export type TeamUpMode = 'gamma_armor' | 'dimensional_shortcut' | 'none';

export interface BlackPantherStats {
  label: string;
  baseHp: number;
  shieldHp: number;
  walkSpeed: number; // m/s
  wallRunSpeed: number; // m/s
  jumpVelocity: number; // m/s
  gravity: number; // m/s^2
  doubleJumpCooldown: number; // s
  capsuleRadius: number; // m
  capsuleHeight: number; // m

  // Vibranium Claws (LMB)
  clawsDamage: number;
  clawsInterval: number; // s
  clawsRange: number; // m
  clawsRadius: number; // m

  // Spear Toss (RMB)
  spearDamage: number;
  spearSpeed: number; // m/s
  spearGravity: number; // m/s^2
  spearAoeRadius: number; // m
  spearCharges: number;
  spearCooldown: number; // s

  // Spirit Rend (Shift)
  spiritRendDamage: number;
  spiritRendSpeed: number; // m/s
  spiritRendDuration: number; // s
  spiritRendMaxDistance: number; // m
  spiritRendCooldown: number; // s
  spiritRendBonusHp: number;
  spiritRendMaxBonusHp: number;
  spiritRendTunnelRadius: number; // m

  // Spinning Kick (E)
  spinningKickDamage: number;
  spinningKickSpeed: number; // m/s
  spinningKickDuration: number; // s
  spinningKickMaxDistance: number; // m
  spinningKickCooldown: number; // s
  spinningKickRadius: number; // m
  spinningKickOmnidirectional: boolean;

  // Bast's Descent (Q)
  ultDamage: number;
  ultEnergyCost: number;
  ultLength: number; // m
  ultWidth: number; // m
  ultHeight: number; // m
  ultAngleDeg: number; // degrees
  ultStartupTime: number; // s

  // Passives & Mark
  vibraniumMarkDuration: number; // s (0 = infinite until consumed)
  cunningThresholdHp: number;
  cunningDamageMultiplier: number;

  // Team-Up
  defaultTeamUp: TeamUpMode;
  gammaShieldHp: number;
  gammaThresholdHp: number;
  gammaCooldown: number;
  dimensionalRewindSeconds: number;
  dimensionalCooldown: number;
  dimensionalBonusHp: number;
  dimensionalExplodeRadius: number;
}

export interface LunaSnowStats {
  hp: number;
  walkSpeed: number; // m/s
  skateSpeed: number; // m/s (Smooth Skate passive)
  skateRampSeconds: number;
  capsuleRadius: number;
  capsuleHeight: number;
  absoluteZeroSpeed: number;
  absoluteZeroRadius: number;
  absoluteZeroCooldown: number;
  freezeDuration: number;
}

export const BLACK_PANTHER_PRESETS: Record<PatchPresetId, BlackPantherStats> = {
  current_2026: {
    label: 'Current Patch (2026 — 275 HP / Omni Kick / 5s Spear)',
    baseHp: 150,
    shieldHp: 125,
    walkSpeed: 7.0,
    wallRunSpeed: 10.0,
    jumpVelocity: 8.2,
    gravity: 22.0,
    doubleJumpCooldown: 0,
    capsuleRadius: 0.48,
    capsuleHeight: 1.85,

    clawsDamage: 35,
    clawsInterval: 0.44,
    clawsRange: 3.0,
    clawsRadius: 1.5,

    spearDamage: 45,
    spearSpeed: 60.0,
    spearGravity: 11.5,
    spearAoeRadius: 5.0,
    spearCharges: 2,
    spearCooldown: 5.0,

    spiritRendDamage: 80,
    spiritRendSpeed: 50.0,
    spiritRendDuration: 0.3,
    spiritRendMaxDistance: 15.0,
    spiritRendCooldown: 10.0,
    spiritRendBonusHp: 25,
    spiritRendMaxBonusHp: 75,
    spiritRendTunnelRadius: 1.35,

    spinningKickDamage: 75,
    spinningKickSpeed: 15.0,
    spinningKickDuration: 1.1,
    spinningKickMaxDistance: 16.0,
    spinningKickCooldown: 8.0,
    spinningKickRadius: 1.5,
    spinningKickOmnidirectional: true,

    ultDamage: 150,
    ultEnergyCost: 3300,
    ultLength: 22.0,
    ultWidth: 20.0,
    ultHeight: 7.0,
    ultAngleDeg: 150,
    ultStartupTime: 0.45,

    vibraniumMarkDuration: 6.0,
    cunningThresholdHp: 100,
    cunningDamageMultiplier: 1.2,

    defaultTeamUp: 'gamma_armor',
    gammaShieldHp: 100,
    gammaThresholdHp: 100,
    gammaCooldown: 45.0,
    dimensionalRewindSeconds: 3.0,
    dimensionalCooldown: 30.0,
    dimensionalBonusHp: 50,
    dimensionalExplodeRadius: 5.0,
  },
  legacy_classic: {
    label: 'Classic Patch (300 HP / 8s Dash / Dimensional Shortcut)',
    baseHp: 300,
    shieldHp: 0,
    walkSpeed: 7.0,
    wallRunSpeed: 10.0,
    jumpVelocity: 8.2,
    gravity: 22.0,
    doubleJumpCooldown: 3.0,
    capsuleRadius: 0.48,
    capsuleHeight: 1.85,

    clawsDamage: 35,
    clawsInterval: 0.44,
    clawsRange: 3.0,
    clawsRadius: 1.5,

    spearDamage: 45,
    spearSpeed: 60.0,
    spearGravity: 11.5,
    spearAoeRadius: 5.0,
    spearCharges: 2,
    spearCooldown: 6.0,

    spiritRendDamage: 80,
    spiritRendSpeed: 50.0,
    spiritRendDuration: 0.3,
    spiritRendMaxDistance: 15.0,
    spiritRendCooldown: 8.0,
    spiritRendBonusHp: 30,
    spiritRendMaxBonusHp: 75,
    spiritRendTunnelRadius: 1.35,

    spinningKickDamage: 70,
    spinningKickSpeed: 15.0,
    spinningKickDuration: 1.1,
    spinningKickMaxDistance: 16.0,
    spinningKickCooldown: 8.0,
    spinningKickRadius: 1.5,
    spinningKickOmnidirectional: false,

    ultDamage: 150,
    ultEnergyCost: 3300,
    ultLength: 22.0,
    ultWidth: 20.0,
    ultHeight: 7.0,
    ultAngleDeg: 150,
    ultStartupTime: 0.45,

    vibraniumMarkDuration: 6.0,
    cunningThresholdHp: 100,
    cunningDamageMultiplier: 1.2,

    defaultTeamUp: 'dimensional_shortcut',
    gammaShieldHp: 100,
    gammaThresholdHp: 100,
    gammaCooldown: 45.0,
    dimensionalRewindSeconds: 3.0,
    dimensionalCooldown: 30.0,
    dimensionalBonusHp: 50,
    dimensionalExplodeRadius: 5.0,
  },
};

export const LUNA_SNOW_STATS: LunaSnowStats = {
  hp: 275,
  walkSpeed: 6.0,
  skateSpeed: 9.6,
  skateRampSeconds: 1.2,
  capsuleRadius: 0.45,
  capsuleHeight: 1.78,
  absoluteZeroSpeed: 40.0,
  absoluteZeroRadius: 0.45,
  absoluteZeroCooldown: 12.0,
  freezeDuration: 2.0,
};
