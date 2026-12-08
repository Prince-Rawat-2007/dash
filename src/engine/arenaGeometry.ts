import { AABB } from './collision';

export interface ArenaBlock extends AABB {
  color: string;
  accent?: string;
}

export const ARENA_SIZE = 60;
export const ARENA_HALF = ARENA_SIZE / 2;

export const ARENA_BLOCKS: ArenaBlock[] = [
  // Left & Right Wakanda Monolith Pillars (great for wall-run + peek-dash)
  {
    id: 'pillar-left',
    minX: -11.5,
    maxX: -8.5,
    minY: 0,
    maxY: 10,
    minZ: -8.5,
    maxZ: -5.5,
    color: '#191426',
    accent: '#9d4edd',
    wallClimbable: true,
  },
  {
    id: 'pillar-right',
    minX: 8.5,
    maxX: 11.5,
    minY: 0,
    maxY: 10,
    minZ: -8.5,
    maxZ: -5.5,
    color: '#191426',
    accent: '#9d4edd',
    wallClimbable: true,
  },
  // High-ground platform behind targets (for Subtle Step climb -> Dive)
  {
    id: 'high-ground-back',
    minX: -6,
    maxX: 6,
    minY: 0,
    maxY: 3.4,
    minZ: -19,
    maxZ: -14.5,
    color: '#1b172a',
    accent: '#7b2cbf',
    wallClimbable: true,
  },
  // Flank Wall-Run Corridors (Left & Right)
  {
    id: 'wall-run-left',
    minX: -16.5,
    maxX: -15,
    minY: 0,
    maxY: 6.5,
    minZ: -2,
    maxZ: 10,
    color: '#151220',
    accent: '#c77dff',
    wallClimbable: true,
  },
  {
    id: 'wall-run-right',
    minX: 15,
    maxX: 16.5,
    minY: 0,
    maxY: 6.5,
    minZ: -2,
    maxZ: 10,
    color: '#151220',
    accent: '#c77dff',
    wallClimbable: true,
  },
  // Low step box for vertical kick / spear angle drills
  {
    id: 'step-box-left',
    minX: -14.5,
    maxX: -11.5,
    minY: 0,
    maxY: 1.8,
    minZ: 1,
    maxZ: 4,
    color: '#1f1930',
    accent: '#5a189a',
    wallClimbable: true,
  },
];
