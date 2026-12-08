import { Vec3 } from './collision';

export type DrillId =
  | 'ghost_dash_180'
  | 'chain_reset_flow'
  | 'moving_skating'
  | 'kill_combo_275'
  | 'wall_dive_arena';

export type BotMovementMode = 'static' | 'strafe_walk' | 'smooth_skate' | 'random_kite';

export interface BotSpawnConfig {
  id: string;
  position: Vec3;
  movement: BotMovementMode;
  strafeWidth?: number;
  strafeSpeedScale?: number;
  startMarked?: boolean;
}

export interface DrillConfig {
  id: DrillId;
  name: string;
  subtitle: string;
  description: string;
  goalHint: string;
  playerSpawn: Vec3;
  playerYaw: number; // radians, 0 faces -Z
  bots: BotSpawnConfig[];
  respawnDelay: number; // seconds after death
  defaultBotHp: number;
  suggestedInstantCooldowns?: boolean;
}

export const DRILLS: Record<DrillId, DrillConfig> = {
  ghost_dash_180: {
    id: 'ghost_dash_180',
    name: 'Ghost Dash 180°',
    subtitle: 'Mark → Dash Through → 180° Flick → Dash Back',
    description:
      'Build 180-degree flick muscle memory. Spear Luna Snow, Spirit Rend through her, snap 180°, and Spirit Rend back through immediately.',
    goalHint: 'RMB (Spear) → Shift (Dash) → 180° Flick → Shift (Ghost Dash)',
    playerSpawn: { x: 0, y: 0, z: 6 },
    playerYaw: 0,
    bots: [
      {
        id: 'luna-center',
        position: { x: 0, y: 0, z: -2 },
        movement: 'static',
      },
    ],
    respawnDelay: 0.9,
    defaultBotHp: 275,
  },
  chain_reset_flow: {
    id: 'chain_reset_flow',
    name: 'Chain Reset Flow',
    subtitle: 'Multi-Target Vibranium Mark Routing',
    description:
      '4 Luna Snow targets positioned across wide angles. Chain Spirit Rend resets using Spear Toss, Spinning Kick (E), and Bast’s Descent (Q) without dropping a reset.',
    goalHint: 'Keep Reset Streak alive across all 4 targets!',
    playerSpawn: { x: 0, y: 0, z: 8 },
    playerYaw: 0,
    bots: [
      { id: 'luna-1', position: { x: -4.5, y: 0, z: -1 }, movement: 'static' },
      { id: 'luna-2', position: { x: 4.5, y: 0, z: -2.5 }, movement: 'static' },
      { id: 'luna-3', position: { x: -2.5, y: 0, z: -10 }, movement: 'static' },
      { id: 'luna-4', position: { x: 5.5, y: 0, z: -11 }, movement: 'static' },
    ],
    respawnDelay: 1.4,
    defaultBotHp: 275,
  },
  moving_skating: {
    id: 'moving_skating',
    name: 'Moving & Smooth Skate',
    subtitle: '6.0 m/s Strafe & 9.6 m/s Ice Skate Tracking',
    description:
      'Practice leading 60 m/s Spear Tosses and landing 50 m/s Spirit Rends against strafing (6.0 m/s) and Smooth Skating (9.6 m/s) Luna Snow bots.',
    goalHint: 'Lead your spear + adjust dash angle mid-combo',
    playerSpawn: { x: 0, y: 0, z: 8 },
    playerYaw: 0,
    bots: [
      {
        id: 'luna-strafe',
        position: { x: -4, y: 0, z: -3 },
        movement: 'strafe_walk',
        strafeWidth: 6.5,
      },
      {
        id: 'luna-skate',
        position: { x: 4, y: 0, z: -8 },
        movement: 'smooth_skate',
        strafeWidth: 9.0,
      },
    ],
    respawnDelay: 1.2,
    defaultBotHp: 275,
  },
  kill_combo_275: {
    id: 'kill_combo_275',
    name: '275 HP Kill-Combo Lab',
    subtitle: 'Exact TTK & Breakpoint Execution',
    description:
      'Execute fast Marvel Rivals 275 HP burst combos (e.g. Spear 45 + Dash 80 + Spear 45 + Dash 80 + Claw 35 = 285, or Spear + Dash + Kick 75 + Dash = 280).',
    goalHint: 'Minimize Time-to-Kill (TTK) on 275 HP Luna Snow',
    playerSpawn: { x: 0, y: 0, z: 6.5 },
    playerYaw: 0,
    bots: [
      {
        id: 'luna-ttk',
        position: { x: 0, y: 0, z: -3.5 },
        movement: 'strafe_walk',
        strafeWidth: 3.0,
      },
    ],
    respawnDelay: 0.75,
    defaultBotHp: 275,
  },
  wall_dive_arena: {
    id: 'wall_dive_arena',
    name: 'Wall-Crawl & Omni Dive',
    subtitle: 'Subtle Step (10 m/s) + Omnidirectional Kick',
    description:
      'Hold Space on Wakandan pillars or flank walls to wall-run at 10 m/s, double jump off, throw Spears from height, and angle omnidirectional Spinning Kicks downward.',
    goalHint: 'Hold Space on walls → Detach Double Jump → Dive onto backline',
    playerSpawn: { x: -13, y: 0, z: 8 },
    playerYaw: -0.35,
    bots: [
      {
        id: 'luna-high',
        position: { x: 0, y: 3.4, z: -16.5 },
        movement: 'strafe_walk',
        strafeWidth: 4.0,
      },
      {
        id: 'luna-low-1',
        position: { x: -3.5, y: 0, z: -7 },
        movement: 'random_kite',
      },
      {
        id: 'luna-low-2',
        position: { x: 4, y: 0, z: -6 },
        movement: 'strafe_walk',
        strafeWidth: 5.0,
      },
    ],
    respawnDelay: 1.5,
    defaultBotHp: 275,
  },
};

export const DRILL_LIST = Object.values(DRILLS);
