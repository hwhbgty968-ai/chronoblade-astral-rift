import type { EnemyKind, SkillId } from './types';

/**
 * Hand-crafted Procedural 16-bit Pixel-Art Sprite Atlas.
 * Bakes crisp offscreen canvases from pixel grids with dark outlines, shading, and highlights
 * so every character, enemy, boss, prop, and skill icon looks like true indie 16-bit art.
 */

type PixelCanvas = HTMLCanvasElement;

function bakePixels(rows: string[], palette: Record<string, string>, scale = 1): PixelCanvas | null {
  if (typeof document === 'undefined') return null;
  const h = rows.length;
  const w = rows[0].length;
  const c = document.createElement('canvas');
  c.width = w * scale;
  c.height = h * scale;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.imageSmoothingEnabled = false;
  for (let y = 0; y < h; y++) {
    const row = rows[y];
    for (let x = 0; x < w; x++) {
      const ch = row[x];
      if (ch === '.' || ch === ' ') continue;
      const col = palette[ch];
      if (!col) continue;
      ctx.fillStyle = col;
      ctx.fillRect(x * scale, y * scale, scale, scale);
    }
  }
  return c;
}

const HERO_PALETTE: Record<string, string> = {
  K: '#090d16', // outline
  H: '#1e2c40', // dark hood
  h: '#334b6b', // hood highlight
  E: '#5eeeff', // glowing astral eyes
  S: '#38e8ff', // cyan scarf
  G: '#f5b942', // antique gold armor trim
  g: '#9a6b20', // gold shadow
  C: '#1b2638', // cloak body
  c: '#2a3c56', // cloak light
  B: '#0f1724', // boots
  W: '#e2f8ff', // blade shine
  T: '#38bdf8', // blade aura
};

const HERO_IDLE = [
  '.....KKKKKK.....',
  '....KhhhhhhK....',
  '...KhHHHHHHhK...',
  '...KHKEKKKEHK...',
  '...KHHHHHHHHK...',
  '..KGGSSSSSSGGK..',
  '..KgCSSSSSScGK..',
  '..KCCcCCCCcCCK..',
  '..KCcCCCCCCcCK..',
  '..KCCCGggGCCCK..',
  '...KCCCCCCCCK...',
  '...KCCK..KCCK...',
  '...KBBK..KBBK...',
  '...KBBK..KBBK...',
  '...KKKK..KKKK...',
  '................',
];

const HERO_RUN1 = [
  '.....KKKKKK.....',
  '....KhhhhhhK....',
  '...KhHHHHHHhK...',
  '...KHKEKKKEHK...',
  '...KHHHHHHHHK...',
  '..KGGSSSSSSGGK..',
  '..KgCSSSSSScGK..',
  '..KCCcCCCCcCCK..',
  '..KCCCGggGCCCK..',
  '...KCCCCCCCCK...',
  '..KCCK....KCCK..',
  '.KBBK......KBBK.',
  '.KKKK......KBBK.',
  '...........KKKK.',
  '................',
  '................',
];

const HERO_RUN2 = [
  '................',
  '.....KKKKKK.....',
  '....KhhhhhhK....',
  '...KhHHHHHHhK...',
  '...KHKEKKKEHK...',
  '...KHHHHHHHHK...',
  '..KGGSSSSSSGGK..',
  '..KgCSSSSSScGK..',
  '..KCCcCCCCcCCK..',
  '..KCCCGggGCCCK..',
  '...KCCCCCCCCK...',
  '....KCK..KCK....',
  '...KBBK..KBBK...',
  '...KKKK..KKKK...',
  '................',
  '................',
];

const CLONE_PALETTE: Record<string, string> = {
  ...HERO_PALETTE,
  H: '#143247',
  h: '#25617d',
  C: '#0e283b',
  c: '#1d4c66',
  G: '#38e8ff',
  g: '#0284c7',
  S: '#fde047',
  E: '#fef08a',
};

const WISP_GRID = [
  '.....KKKKKK.....',
  '...KKttttttKK...',
  '..KttTTTTTTttK..',
  '..KtTTWWWWTTtK..',
  '.KtTTWKKKKWTTtK.',
  '.KtTTWKGGKWTTtK.',
  '.KtTTWKKKKWTTtK.',
  '..KtTTTTTTTTtK..',
  '..KttTTTTTTttK..',
  '...KKtTTTTtKK...',
  '....KtKttKtK....',
  '....KK.KK.KK....',
  '................',
  '................',
  '................',
  '................',
];

const STALKER_GRID = [
  '....KKKKKKKK....',
  '...KddddddddK...',
  '..KdDDDDDDDDdK..',
  '..KDKRKKKKRKDK..',
  '..KDDDDDDDDDDK..',
  '...KddDDDDddK...',
  '..KaaKDDDDKaaK..',
  '.KaAKDDDDDDKAaK.',
  '.KAK.KDDDDK.KAK.',
  '..K..KDDDK...K..',
  '....KDDKDDK.....',
  '...KddK.KddK....',
  '...KKK...KKK....',
  '................',
  '................',
  '................',
];

const JUGGERNAUT_GRID = [
  '...KKKKKKKKKK...',
  '..KmmmmmmmmmmK..',
  '.KmMMMMMMMMMMmK.',
  '.KMMKGGKKGGKMMK.',
  'KmmMMMMMMMMMMmmK',
  'KmMMmGGGGGGmMMmK',
  'KMMMmMMMMMMmMMMK',
  'KMMMmMmmmmMmMMMK',
  'KmmMMmMMMMmMMmmK',
  '.KMMMmmmmmmMMMK.',
  '.KMMMMKKKKMMMMK.',
  '..KMMK....KMMK..',
  '..KmmK....KmmK..',
  '..KKKK....KKKK..',
  '................',
  '................',
];

const PYRO_GRID = [
  '......KKKK......',
  '.....KffffK.....',
  '....KfFFFFfK....',
  '...KrrRRRRrrK...',
  '..KrRRKYYKRRrK..',
  '..KrRRRRRRRRrK..',
  '..KrrRGGGGrrRK..',
  '..KrrrrrrrrrrK..',
  '.KfKrrrrrrrrKfK.',
  '.KK.KrrrrrrK.KK.',
  '....KrrKKrrK....',
  '...KrrK..KrrK...',
  '...KKK....KKK...',
  '................',
  '................',
  '................',
];

const FROST_GRID = [
  '......KKKK......',
  '.....KiiiiK.....',
  '...KKiIIIIiKK...',
  '..KiiIWWWWIIiK..',
  '..KiIKKKKKKIiK..',
  '.KiIIKCCCCKIIiK.',
  '..KiIIIIIIIIiK..',
  '..KiiIIIIIIiiK..',
  '...KiiiIIiiiK...',
  '....KiKiiKiK....',
  '...KiK.KK.KiK...',
  '...KK......KK...',
  '................',
  '................',
  '................',
  '................',
];

const BOMBER_GRID = [
  '.......KK.......',
  '......KYYK......',
  '.....KKooKK.....',
  '...KKbbbbbbKK...',
  '..KbbBBBBBBbbK..',
  '.KbbBBOOOOBBbbK.',
  '.KbBBOYYYYOBBbK.',
  '.KbBBOOOOOOBBbK.',
  '.KbbBBBBBBBBbbK.',
  '..KbbBBBBBBbbK..',
  '...KKbBKKBbKK...',
  '...KbbK..KbbK...',
  '...KKK....KKK...',
  '................',
  '................',
  '................',
];

const SENTINEL_GRID = [
  '....KKKKKKKK....',
  '...KggGGGGggK...',
  '..KgGGCCCCGGgK..',
  '..KGGCKKKKCGGK..',
  '.KGGCKWWWWKCGGK.',
  '.KGGCKWWWWKCGGK.',
  '..KGGCKKKKCGGK..',
  '..KgGGCCCCGGgK..',
  '...KggGGGGggK...',
  '..KmmKKKKKKmmK..',
  '.KmmK......KmmK.',
  '.KKK........KKK.',
  '................',
  '................',
  '................',
  '................',
];

const AEGIS_KNIGHT_GRID = [
  '....KKKKKKKK....',
  '...KggGGGGggK...',
  '..KgGGmmmmGGgK..',
  '..KGmmKKKKmmGK..',
  '.KKGmmKCCKmmGKK.',
  'KSSKKmmmmmmKKGGK',
  'KSWWKmmGGmmKmmGK',
  'KSWWKmmmmmmKmmGK',
  'KSWWKmmGGmmKmmGK',
  'KSSKKmmmmmmKKGGK',
  '.KK.KmmKKmmK.KK.',
  '....KmmK.KmmK...',
  '...KmmK...KmmK..',
  '...KKK.....KKK..',
  '................',
  '................',
];

const HEX_WEAVER_GRID = [
  '.....KKKKKK.....',
  '....KppppppK....',
  '...KpPPPPPPpK...',
  '...KPKRKKRKPK...',
  '..KpPPKKKKPPpK..',
  '..KppPGGGGPppK..',
  '.KeKppPPPPppKeK.',
  '.KeKppppppppKeK.',
  '..K.KppGGppK.K..',
  '....KppppppK....',
  '...KppKppKppK...',
  '...KKK.KK.KKK...',
  '................',
  '................',
  '................',
  '................',
];

const LASER_OBELISK_GRID = [
  '......KKKK......',
  '.....KggggK.....',
  '....KgGGGGgK....',
  '...KgGCCCCGgK...',
  '...KGCKWWKCGK...',
  '..KgGCKWWKCGgK..',
  '..KgGCCCCCCGgK..',
  '...KgGGGGGGgK...',
  '...KggmmmmggK...',
  '....KgmmmmgK....',
  '.....KmmmmK.....',
  '......KmmK......',
  '.....KCCCCK.....',
  '......KKKK......',
  '................',
  '................',
];

const BOSS_GRID = [
  '......KKKKKKKKKKKK......',
  '....KKggggggggggggKK....',
  '...KgGGGGCCCCCCGGGGgK...',
  '..KgGGCCCCCCCCCCCCGGgK..',
  '.KgGCCKKKKKKKKKKKKCCGgK.',
  '.KGGCKAAAKKKKKKAAAKCGGK.',
  'KGGCKAAAAKWWWWKAAAAKCGGK',
  'KGGCKAAAKWWWWWWKAAAKCGGK',
  'KGGCKKKKKKKKKKKKKKKKCGGK',
  'KgGGCCCCCCCCCCCCCCCCGGgK',
  '.KGGGgGGGGGGGGGGGGgGGGK.',
  '.KmMMMggggggggggggMMMmK.',
  'KmMMMMMMMMMMMMMMMMMMMMmK',
  'KMMmMMGGGGGGGGGGGGMMmMMK',
  'KMMmMMGCCCCCCCCCCGMmMMMK',
  'KMMmMMGCWWWWWWWWCGMmMMMK',
  'KmMMMMGCCCCCCCCCCGMMMMmK',
  '.KMMMMGGGGGGGGGGGGMMMMK.',
  '.KmmmmMMMMMMMMMMMMmmmmK.',
  '..KKKKmmmmKKKKmmmmKKKK..',
  '.....KmmmK....KmmmK.....',
  '....KmmmK......KmmmK....',
  '....KKKK........KKKK....',
  '........................',
];

const CRATE_GRID = [
  '.KKKKKKKKKKKKKK.',
  'KbbbbbbbbbbbbbbK',
  'KbBBBBBBBBBBBBbK',
  'KbBbbBBBBBBbbBbK',
  'KbBBbbBBBBbbBBbK',
  'KbBBBbbBBbbBBBbK',
  'KbBBBBbbbbBBBBbK',
  'KbBBBBbbbbBBBBbK',
  'KbBBBbbBBbbBBBbK',
  'KbBBbbBBBBbbBBbK',
  'KbBbbBBBBBBbbBbK',
  'KbBBBBBBBBBBBBbK',
  'KbbbbbbbbbbbbbbK',
  '.KKKKKKKKKKKKKK.',
];

const URN_GRID = [
  '....KKKKKKKK....',
  '...KccccccccK...',
  '....KccccccK....',
  '...KccCCCCccK...',
  '..KccCWWWWCccK..',
  '..KcCCWWWWCCcK..',
  '..KcCCCCCCCCcK..',
  '..KccCCCCCCccK..',
  '...KccCCCCccK...',
  '...KccccccccK...',
  '....KccccccK....',
  '...KKKKKKKKKK...',
];

const BARREL_GRID = [
  '...KKKKKKKKKK...',
  '..KrrrrrrrrrrK..',
  '.KrRRRRRRRRRRrK.',
  '.KmmmmmmmmmmmmK.',
  '.KrRRYYYYYYRRrK.',
  '.KrRRYrrrrYRRrK.',
  '.KrRRYYYYYYRRrK.',
  '.KrRRRRRRRRRRrK.',
  '.KmmmmmmmmmmmmK.',
  '.KrRRRRRRRRRRrK.',
  '..KrrrrrrrrrrK..',
  '...KKKKKKKKKK...',
];

// Crisp 12x12 pixel skill icons for HUD hotbar
const SKILL_ICON_GRIDS: Record<SkillId, { grid: string[]; pal: Record<string, string> }> = {
  chrono: {
    grid: [
      '...GGGGGG...',
      '.GGCCCCCCGG.',
      '.GC......CG.',
      'GC...WW...CG',
      'GC...WW...CG',
      'GC...WWWG.CG',
      'GC.....WW.CG',
      'GC........CG',
      '.GC......CG.',
      '.GGCCCCCCGG.',
      '...GGGGGG...',
      '............',
    ],
    pal: { G: '#f5b942', C: '#38e8ff', W: '#ffffff' },
  },
  blink: {
    grid: [
      '......CCCC..',
      '.....CWWC...',
      '....CWWC....',
      '...CWWC.....',
      '..CWWWWWWC..',
      '.CWWWWWWC...',
      '.....CWWC...',
      '....CWWC....',
      '...CWWC.....',
      '..CWWC......',
      '.CYYC.......',
      '..CC........',
    ],
    pal: { C: '#38bdf8', W: '#ffffff', Y: '#fde047' },
  },
  vortex: {
    grid: [
      '...TTTTTT...',
      '.TT......TT.',
      '.T..WWWW..T.',
      'T..WKKKKW..T',
      'T.WKKKKKKW.T',
      'T.WKKWWKKW.T',
      'T.WKKKKKKW.T',
      'T..WKKKKW..T',
      '.T..WWWW..T.',
      '.TT......TT.',
      '...TTTTTT...',
      '............',
    ],
    pal: { T: '#34d399', W: '#a7f3d0', K: '#051914' },
  },
  solar: {
    grid: [
      '.....YY.....',
      '..O..YY..O..',
      '...OYYYYO...',
      '..OYYWWYYO..',
      '.OYYWWWWYYO.',
      'YYYWWWWWWYYY',
      '.OYYWWWWYYO.',
      '..OYYWWYYO..',
      '...OYYYYO...',
      '..O..YY..O..',
      '.....YY.....',
      '............',
    ],
    pal: { O: '#f97316', Y: '#facc15', W: '#fffbeb' },
  },
  cryo: {
    grid: [
      '.....CC.....',
      '..C..WW..C..',
      '...CWWWWC...',
      '.C..CWWC..C.',
      '..CW.WW.WC..',
      'CWWWWWWWWWWC',
      '..CW.WW.WC..',
      '.C..CWWC..C.',
      '...CWWWWC...',
      '..C..WW..C..',
      '.....CC.....',
      '............',
    ],
    pal: { C: '#38bdf8', W: '#e0f2fe' },
  },
  clone: {
    grid: [
      '..GGG..CCC..',
      '.GYYG..CWWC.',
      '..GGG..CCC..',
      '.GGGG..CCCC.',
      'GGYYG..CWWCC',
      'GGGGG..CCCCC',
      '.GGGG..CCCC.',
      '.G..G..C..C.',
      '.G..G..C..C.',
      '............',
      '............',
      '............',
    ],
    pal: { G: '#f59e0b', Y: '#fef08a', C: '#38e8ff', W: '#e0f2fe' },
  },
};

export interface SpriteAtlas {
  heroIdle: PixelCanvas | null;
  heroRun: (PixelCanvas | null)[];
  cloneIdle: PixelCanvas | null;
  enemies: Record<EnemyKind, PixelCanvas | null>;
  props: { crate: PixelCanvas | null; urn: PixelCanvas | null; barrel: PixelCanvas | null };
  skillIcons: Record<SkillId, string>;
}

let cachedAtlas: SpriteAtlas | null = null;

export function getSpriteAtlas(): SpriteAtlas {
  if (cachedAtlas) return cachedAtlas;
  const enemies: Record<EnemyKind, PixelCanvas | null> = {
    wisp: bakePixels(WISP_GRID, { K: '#0a1219', t: '#0e7490', T: '#38bdf8', W: '#e0f2fe', G: '#fde047' }),
    stalker: bakePixels(STALKER_GRID, { K: '#0a0f18', d: '#1e293b', D: '#334155', R: '#f43f5e', a: '#38e8ff', A: '#ffffff' }),
    juggernaut: bakePixels(JUGGERNAUT_GRID, { K: '#0d0e12', m: '#3f4859', M: '#64748b', G: '#f59e0b' }),
    pyro: bakePixels(PYRO_GRID, { K: '#170a08', r: '#7c2d12', R: '#ea580c', f: '#fb923c', F: '#fef08a', Y: '#fde047', G: '#f59e0b' }),
    frost: bakePixels(FROST_GRID, { K: '#091520', i: '#0284c7', I: '#7dd3fc', W: '#f0f9ff', C: '#38e8ff' }),
    bomber: bakePixels(BOMBER_GRID, { K: '#170a08', b: '#451a03', B: '#991b1b', O: '#f97316', o: '#ea580c', Y: '#fef08a' }),
    sentinel: bakePixels(SENTINEL_GRID, { K: '#0a0f18', g: '#92400e', G: '#f5b942', C: '#38e8ff', W: '#ffffff', m: '#334155' }),
    aegis_knight: bakePixels(AEGIS_KNIGHT_GRID, { K: '#0a0e16', g: '#b45309', G: '#f5b942', m: '#475569', S: '#0ea5e9', W: '#e0f2fe', C: '#38e8ff' }),
    hex_weaver: bakePixels(HEX_WEAVER_GRID, { K: '#091114', p: '#115e59', P: '#0f766e', R: '#fb7185', G: '#f5b942', e: '#34d399' }),
    laser_obelisk: bakePixels(LASER_OBELISK_GRID, { K: '#080c16', g: '#a16207', G: '#f5b942', C: '#f43f5e', W: '#fffbeb', m: '#334155' }),
    boss_verdant: bakePixels(BOSS_GRID, { K: '#071412', g: '#115e59', G: '#14b8a6', C: '#2dd4bf', A: '#5eead4', W: '#ffffff', m: '#1f3a36', M: '#2e5950' }),
    boss_pyroclast: bakePixels(BOSS_GRID, { K: '#180806', g: '#9a3412', G: '#f97316', C: '#fb923c', A: '#fde047', W: '#fffbeb', m: '#3b1914', M: '#5c261d' }),
    boss_aeternus: bakePixels(BOSS_GRID, { K: '#070c1a', g: '#b45309', G: '#f5b942', C: '#38e8ff', A: '#fef08a', W: '#ffffff', m: '#1e2c48', M: '#304870' }),
  };

  const skillIcons = {} as Record<SkillId, string>;
  for (const id of Object.keys(SKILL_ICON_GRIDS) as SkillId[]) {
    const { grid, pal } = SKILL_ICON_GRIDS[id];
    const c = bakePixels(grid, pal, 3);
    skillIcons[id] = c ? c.toDataURL() : '';
  }

  cachedAtlas = {
    heroIdle: bakePixels(HERO_IDLE, HERO_PALETTE),
    heroRun: [bakePixels(HERO_RUN1, HERO_PALETTE), bakePixels(HERO_RUN2, HERO_PALETTE)],
    cloneIdle: bakePixels(HERO_IDLE, CLONE_PALETTE),
    enemies,
    props: {
      crate: bakePixels(CRATE_GRID, { K: '#1a1109', b: '#5c3c1e', B: '#8c5e35' }),
      urn: bakePixels(URN_GRID, { K: '#091820', c: '#0e7490', C: '#38bdf8', W: '#e0f2fe' }),
      barrel: bakePixels(BARREL_GRID, { K: '#1a0a08', r: '#7f1d1d', R: '#dc2626', m: '#475569', Y: '#facc15' }),
    },
    skillIcons,
  };
  return cachedAtlas;
}
