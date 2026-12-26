import type { EnemyKind } from './types';

export type OpenRegionId = 'sanctum' | 'grove' | 'forge' | 'citadel';

export interface OpenWorldRegion {
  id: OpenRegionId;
  name: string;
  subtitle: string;
  biomeIndex: 0 | 1 | 2;
  cx: number;
  cy: number;
  radius: number;
  waypointX: number;
  waypointY: number;
  color: string;
  bossKind?: EnemyKind;
  bossName?: string;
  bossX?: number;
  bossY?: number;
}

export const OPEN_WORLD_W = 2400;
export const OPEN_WORLD_H = 2400;
export const OPEN_SPAWN_X = 1200;
export const OPEN_SPAWN_Y = 1480;

export const OPEN_WORLD_REGIONS: OpenWorldRegion[] = [
  {
    id: 'sanctum',
    name: 'SUNKEN EMERALD SANCTUM',
    subtitle: 'Drowned Romanesque Courtyard · Domain of the Verdant Colossus',
    biomeIndex: 0,
    cx: 1200,
    cy: 1200,
    radius: 520,
    waypointX: 1200,
    waypointY: 1480,
    color: '#38e8ff',
    bossKind: 'boss_verdant',
    bossName: 'Verdant Colossus',
    bossX: 1200,
    bossY: 1020,
  },
  {
    id: 'grove',
    name: 'SANCTUARY GROVE & BAZAAR',
    subtitle: 'Safe Haven · Rift Merchant, Healing Spring & Skill Grimoire',
    biomeIndex: 0,
    cx: 540,
    cy: 1240,
    radius: 360,
    waypointX: 590,
    waypointY: 1260,
    color: '#34d399',
  },
  {
    id: 'forge',
    name: 'OBSIDIAN EMBER FORGE',
    subtitle: 'Volcanic Caldera Overpass · Domain of Pyroclast',
    biomeIndex: 1,
    cx: 1880,
    cy: 1200,
    radius: 420,
    waypointX: 1700,
    waypointY: 1220,
    color: '#fb923c',
    bossKind: 'boss_pyroclast',
    bossName: 'Pyroclast',
    bossX: 1960,
    bossY: 1160,
  },
  {
    id: 'citadel',
    name: 'ASTRAL CHRONO-CITADEL',
    subtitle: 'Shattered Sky-Bridge · Domain of Archon Aeternus',
    biomeIndex: 2,
    cx: 1200,
    cy: 460,
    radius: 460,
    waypointX: 1200,
    waypointY: 680,
    color: '#f5b942',
    bossKind: 'boss_aeternus',
    bossName: 'Aeternus',
    bossX: 1200,
    bossY: 420,
  },
];

export const OPEN_REGION_MAP: Record<OpenRegionId, OpenWorldRegion> = Object.fromEntries(
  OPEN_WORLD_REGIONS.map((r) => [r.id, r])
) as Record<OpenRegionId, OpenWorldRegion>;

export function getRegionAt(x: number, y: number): OpenWorldRegion {
  let best = OPEN_WORLD_REGIONS[0];
  let bestDist = Infinity;
  for (const r of OPEN_WORLD_REGIONS) {
    const d = Math.hypot(x - r.cx, y - r.cy) / r.radius;
    if (d < bestDist) {
      bestDist = d;
      best = r;
    }
  }
  return best;
}

export interface OpenWorldSpawnCamp {
  x: number;
  y: number;
  enemies: { kind: EnemyKind; dx: number; dy: number; isElite?: boolean }[];
}

export const OPEN_WORLD_CAMPS: OpenWorldSpawnCamp[] = [
  // Southern Sanctum Ruin Approach (patrolling along the colonnade galleries so the central vista to the Colossus stays majestic!)
  {
    x: 965,
    y: 1315,
    enemies: [
      { kind: 'wisp', dx: -16, dy: -12 },
      { kind: 'stalker', dx: 18, dy: 8 },
    ],
  },
  {
    x: 1435,
    y: 1315,
    enemies: [
      { kind: 'wisp', dx: 16, dy: -10 },
      { kind: 'aegis_knight', dx: -18, dy: 10 },
    ],
  },
  // Western Road to Sanctuary Grove
  {
    x: 840,
    y: 1250,
    enemies: [
      { kind: 'stalker', dx: -14, dy: -18 },
      { kind: 'frost', dx: 20, dy: 14 },
    ],
  },
  // Eastern Volcanic Causeway to Ember Forge
  {
    x: 1580,
    y: 1210,
    enemies: [
      { kind: 'pyro', dx: -16, dy: -16 },
      { kind: 'juggernaut', dx: 18, dy: 12, isElite: true },
      { kind: 'bomber', dx: 0, dy: 24 },
    ],
  },
  {
    x: 1820,
    y: 1420,
    enemies: [
      { kind: 'pyro', dx: -18, dy: 0 },
      { kind: 'aegis_knight', dx: 18, dy: -14 },
    ],
  },
  // Northern Starlit Sky-Bridge to Chrono-Citadel
  {
    x: 1080,
    y: 780,
    enemies: [
      { kind: 'sentinel', dx: -16, dy: -10 },
      { kind: 'hex_weaver', dx: 22, dy: 16 },
    ],
  },
  {
    x: 1320,
    y: 760,
    enemies: [
      { kind: 'aegis_knight', dx: -14, dy: 10, isElite: true },
      { kind: 'frost', dx: 20, dy: -14 },
    ],
  },
];
