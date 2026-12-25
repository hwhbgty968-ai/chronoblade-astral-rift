import type {
  BiomeDef,
  FusionDef,
  MetaBlessingDef,
  MetaSave,
  PassiveId,
  RelicDef,
  SkillDef,
  SkillId,
} from './types';

export const CANVAS_W = 480;
export const CANVAS_H = 270;
export const TILE = 16;
export const ARENA_COLS = 38;
export const ARENA_ROWS = 24;
export const WORLD_W = ARENA_COLS * TILE; // 608
export const WORLD_H = ARENA_ROWS * TILE; // 384

export const SKILLS: SkillDef[] = [
  {
    id: 'chrono',
    name: 'Chrono Rift',
    hotkey: '1',
    altKey: 'Q',
    element: 'chrono',
    cooldown: 9.0,
    manaCost: 24,
    color: '#38e8ff',
    accent: '#fbbf24',
    shortDesc: 'Open a time-dilation dome: foes & bullets slow 82% while you strike at 140% speed.',
    evolutions: [
      { id: 'chrono_reversal', skill: 'chrono', name: 'Bullet Reversal', desc: 'Frozen enemy bullets convert into homing Chrono Shards when the dome collapses.', cost: 1 },
      { id: 'chrono_haste', skill: 'chrono', name: 'Hyper-Acceleration', desc: '+35% attack speed & +25% crit chance while standing inside your Chrono Rift.', cost: 1 },
      { id: 'chrono_eternal', skill: 'chrono', name: 'Expanded Horizon', desc: '+2.4s dome duration and +28% radius.', cost: 1 },
    ],
  },
  {
    id: 'blink',
    name: 'Astral Blink Strike',
    hotkey: '2',
    altKey: 'E',
    element: 'lightning',
    cooldown: 5.5,
    manaCost: 18,
    color: '#60f3ff',
    accent: '#fef08a',
    shortDesc: 'Chain-teleport through up to 5 foes in lightning arcs, then trigger a delayed Judgment Slash.',
    evolutions: [
      { id: 'blink_conduit', skill: 'blink', name: 'Storm Conduit', desc: '+3 chain targets and Shock arcs jump to nearby enemies.', cost: 1 },
      { id: 'blink_reset', skill: 'blink', name: 'Execution Reset', desc: 'Killing a target with Blink refunds 55% cooldown and +22 Mana.', cost: 1 },
      { id: 'blink_rend', skill: 'blink', name: 'Judgment Rend', desc: 'Delayed Judgment Slash deals +70% critical damage.', cost: 1 },
    ],
  },
  {
    id: 'vortex',
    name: 'Singularity Vortex',
    hotkey: '3',
    altKey: 'R',
    element: 'void',
    cooldown: 8.5,
    manaCost: 26,
    color: '#34d399',
    accent: '#a7f3d0',
    shortDesc: 'Conjure a gravity black hole pulling enemies, projectiles & loot into a crushing implosion.',
    evolutions: [
      { id: 'vortex_twin', skill: 'vortex', name: 'Binary Singularity', desc: 'Spawns a second orbiting micro-vortex that doubles pull & crush area.', cost: 1 },
      { id: 'vortex_crush', skill: 'vortex', name: 'Tidal Implosion', desc: 'Final collapse deals +80% AoE burst and stuns survivors.', cost: 1 },
      { id: 'vortex_siphon', skill: 'vortex', name: 'Astral Siphon', desc: 'Restores +4 HP and +4 Mana for each enemy trapped in the vortex.', cost: 1 },
    ],
  },
  {
    id: 'solar',
    name: 'Solar Cataclysm',
    hotkey: '4',
    altKey: 'F',
    element: 'solar',
    cooldown: 7.5,
    manaCost: 22,
    color: '#ff9636',
    accent: '#fde047',
    shortDesc: 'Call an orbital flame beam leaving scorched earth + summon orbiting Solar Blades.',
    evolutions: [
      { id: 'solar_meteor', skill: 'solar', name: 'Meteor Rain', desc: 'Calls 3 extra flaming meteors around the primary impact zone.', cost: 1 },
      { id: 'solar_corona', skill: 'solar', name: 'Fivefold Corona', desc: 'Summons 5 faster orbiting Solar Blades instead of 3 (+40% blade DPS).', cost: 1 },
      { id: 'solar_wildfire', skill: 'solar', name: 'Wildfire Surge', desc: 'Burning enemies explode in fire waves and ignite nearby foes.', cost: 1 },
    ],
  },
  {
    id: 'cryo',
    name: 'Cryo Shatter Nova',
    hotkey: '5',
    altKey: 'C',
    element: 'cryo',
    cooldown: 6.5,
    manaCost: 20,
    color: '#7dd3fc',
    accent: '#e0f2fe',
    shortDesc: 'Unleash an absolute-zero frost ring that freezes foes solid (+60% shatter damage).',
    evolutions: [
      { id: 'cryo_spires', skill: 'cryo', name: 'Glacial Spires', desc: 'Raises 4 crystal ice pillars that shatter enemy projectiles on impact.', cost: 1 },
      { id: 'cryo_brittle', skill: 'cryo', name: 'Brittle Chain', desc: 'Frozen foes shatter into 6 piercing ice splinters on death.', cost: 1 },
      { id: 'cryo_aegis', skill: 'cryo', name: 'Permafrost Aegis', desc: 'Grants +24 Frost Shield and extends freeze duration by +1.5s.', cost: 1 },
    ],
  },
  {
    id: 'clone',
    name: 'Phantom Mirage',
    hotkey: '6',
    altKey: 'V',
    element: 'chrono',
    cooldown: 13.0,
    manaCost: 34,
    color: '#f59e0b',
    accent: '#67e8f9',
    shortDesc: 'Summon an AI Shadow Clone that mirrors attacks & skills. Press again to SWAP & detonate!',
    evolutions: [
      { id: 'clone_twin', skill: 'clone', name: 'Twin Timelines', desc: 'Summon TWO autonomous Shadow Clones simultaneously.', cost: 1 },
      { id: 'clone_echo', skill: 'clone', name: 'Resonant Echo', desc: 'Clones cast mini-bolts and mirror your melee slashes at 80% power.', cost: 1 },
      { id: 'clone_nova', skill: 'clone', name: 'Supernova Swap', desc: 'Detonating or swapping with a clone deals +110% Astral Nova damage.', cost: 1 },
    ],
  },
];

export const SKILL_MAP: Record<SkillId, SkillDef> = Object.fromEntries(
  SKILLS.map((s) => [s.id, s])
) as Record<SkillId, SkillDef>;

export const FUSIONS: FusionDef[] = [
  {
    id: 'supernova_quasar',
    name: 'SUPERNOVA QUASAR',
    pair: ['vortex', 'solar'],
    color: '#fb923c',
    desc: 'Gravity + Solar: Ignites the black hole into a blazing quasar star!',
    damageMult: 2.6,
  },
  {
    id: 'superconduct_shatter',
    name: 'SUPERCONDUCT SHATTER',
    pair: ['cryo', 'blink'],
    color: '#38bdf8',
    desc: 'Cryo + Lightning: Frozen foes detonate in arena-wide chain lightning!',
    damageMult: 2.4,
  },
  {
    id: 'judgment_cut_end',
    name: 'JUDGMENT CUT END',
    pair: ['chrono', 'blink'],
    color: '#facc15',
    desc: 'Chrono + Blink: Slices the entire Chrono Dome with 8 dimension cuts!',
    damageMult: 2.7,
  },
  {
    id: 'thermal_meltdown',
    name: 'THERMAL MELTDOWN',
    pair: ['solar', 'cryo'],
    color: '#f43f5e',
    desc: 'Solar + Cryo: Catastrophic steam shockwave dealing 2.5x true damage!',
    damageMult: 2.5,
  },
  {
    id: 'event_horizon',
    name: 'EVENT HORIZON',
    pair: ['vortex', 'chrono'],
    color: '#2dd4bf',
    desc: 'Gravity + Chrono: Locks the black hole in time (+3s) and doubles crush DPS!',
    damageMult: 2.2,
  },
  {
    id: 'dual_resonance',
    name: 'DUAL RESONANCE',
    pair: ['clone', 'any'],
    color: '#fde047',
    desc: 'Mirage + Any Skill: Every active Shadow Clone echoes your skill cast!',
    damageMult: 1.75,
  },
];

export const PASSIVES: { id: PassiveId; name: string; color: string; desc: string; maxRank: number }[] = [
  { id: 'blademaster', name: 'Blademaster', color: '#f97316', desc: '+18% Sword DMG & +6% Crit Chance per rank', maxRank: 5 },
  { id: 'chronomancer', name: 'Chronomancer', color: '#38bdf8', desc: '+14% Cooldown Speed & +20% Mana Regen per rank', maxRank: 5 },
  { id: 'elementalist', name: 'Elementalist', color: '#2dd4bf', desc: '+22% Skill & Fusion DMG per rank', maxRank: 5 },
  { id: 'vanguard', name: 'Vanguard', color: '#eab308', desc: '+28 Max HP & +12 Shield on room clear per rank', maxRank: 5 },
];

export const RELICS: RelicDef[] = [
  { id: 'hourglass', name: 'Hourglass of Eons', rarity: 'mythic', color: '#38e8ff', desc: 'All skill cooldowns tick 25% faster and Chrono Rift lasts +1.5s.' },
  { id: 'vampiric_fang', name: 'Crimson Fang', rarity: 'epic', color: '#f43f5e', desc: 'Heal 5 HP on every kill and 2 HP on every critical hit.' },
  { id: 'storm_coil', name: 'Voltaic Coil', rarity: 'rare', color: '#facc15', desc: 'Every 3rd sword strike fires a bouncing chain-lightning bolt.' },
  { id: 'prism_core', name: 'Prism Resonator', rarity: 'mythic', color: '#2dd4bf', desc: 'Spellweaving Fusion Combos deal +45% extra damage and restore 30 Mana.' },
  { id: 'phase_cloak', name: 'Phaseweave Cloak', rarity: 'epic', color: '#67e8f9', desc: 'Dashing leaves an explosive Astral Decoy and has 30% shorter cooldown.' },
  { id: 'phoenix_ash', name: 'Phoenix Ember', rarity: 'mythic', color: '#fb923c', desc: 'Once per run, survive lethal damage with 55% HP and a massive fire nova.' },
  { id: 'berserker_seal', name: 'Executioner Seal', rarity: 'rare', color: '#ef4444', desc: '+30% damage against enemies below 45% HP and bosses.' },
  { id: 'frost_crown', name: 'Crown of Rime', rarity: 'epic', color: '#7dd3fc', desc: 'Sword combos chill enemies; hitting Frozen foes triggers bonus frost spikes.' },
  { id: 'whetstone', name: 'Starforged Whetstone', rarity: 'rare', color: '#fbbf24', desc: '+25% melee blade reach and +20% base sword damage.' },
  { id: 'aegis_mirror', name: 'Aegis Mirror', rarity: 'epic', color: '#eab308', desc: 'Perfect Parry window widened by 50% and grants +20 Shield on deflect.' },
  { id: 'mana_conduit', name: 'Astral Conduit', rarity: 'rare', color: '#34d399', desc: '+45 Max Mana and melee hits restore +4 bonus Mana.' },
  { id: 'void_catalyst', name: 'Entropy Catalyst', rarity: 'mythic', color: '#14b8a6', desc: 'Status effects deal +50% damage and trigger small AoE blasts on expiry.' },
];

export const BIOMES: BiomeDef[] = [
  {
    id: 0,
    name: 'SUNKEN EMERALD SANCTUM',
    subtitle: 'Floor I · Ancient Tidal Ruins',
    floorA: '#1d2d30',
    floorB: '#22363a',
    floorAccent: '#2e514f',
    wallTop: '#2c4246',
    wallFace: '#162326',
    wallTrim: '#48b89f',
    hazardColor: '#0e697a',
    hazardGlow: '#38e8ff',
    ambientLight: 'rgba(10, 24, 30, 0.34)',
    torchColor: '#38e8ff',
    particleColor: '#5eead4',
    bossKind: 'boss_verdant',
    bossName: 'VERDANT COLOSSUS',
    bossTitle: 'Warden of the Sunken Vault',
  },
  {
    id: 1,
    name: 'OBSIDIAN EMBER FORGE',
    subtitle: 'Floor II · Volcanic Rift Foundry',
    floorA: '#281d1d',
    floorB: '#312322',
    floorAccent: '#4b2d24',
    wallTop: '#422c28',
    wallFace: '#1e1313',
    wallTrim: '#f97316',
    hazardColor: '#b93815',
    hazardGlow: '#fb923c',
    ambientLight: 'rgba(28, 12, 8, 0.36)',
    torchColor: '#ff9233',
    particleColor: '#fdba74',
    bossKind: 'boss_pyroclast',
    bossName: 'PYROCLAST',
    bossTitle: 'The Sovereign of Molten Ash',
  },
  {
    id: 2,
    name: 'ASTRAL CHRONO-CITADEL',
    subtitle: 'Floor III · Fractured Horizon',
    floorA: '#182132',
    floorB: '#1d283d',
    floorAccent: '#2b3e5c',
    wallTop: '#2b3b57',
    wallFace: '#101726',
    wallTrim: '#f5b942',
    hazardColor: '#1e3a5f',
    hazardGlow: '#fbbf24',
    ambientLight: 'rgba(8, 14, 28, 0.38)',
    torchColor: '#fbbf24',
    particleColor: '#fde68a',
    bossKind: 'boss_aeternus',
    bossName: 'AETERNUS',
    bossTitle: 'Archon of Fractured Time',
  },
];

export const META_BLESSINGS: MetaBlessingDef[] = [
  { id: 'vitality', name: 'Astral Vitality', desc: '+20 Starting Max HP per rank', maxRank: 5, baseCost: 30 },
  { id: 'flow', name: 'Chrono Flow', desc: '+15 Starting Max Mana & +10% CDR per rank', maxRank: 5, baseCost: 35 },
  { id: 'edge', name: 'Rift-Forged Edge', desc: '+12% All Damage per rank', maxRank: 5, baseCost: 40 },
  { id: 'fortune', name: 'Rift Scavenger', desc: 'Start with +1 Skill Point (rank 1+) & +25% Gold', maxRank: 3, baseCost: 50 },
];

export const DEFAULT_META: MetaSave = {
  shards: 0,
  bestFloor: 1,
  bestScore: 0,
  bossesSlain: 0,
  fusionsTriggered: 0,
  runsPlayed: 0,
  blessings: { vitality: 0, flow: 0, edge: 0, fortune: 0 },
};

const SAVE_KEY = 'chronoblade_astral_rift_v1';

export function loadMeta(): MetaSave {
  try {
    if (typeof localStorage === 'undefined') return structuredClone(DEFAULT_META);
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return structuredClone(DEFAULT_META);
    const parsed = JSON.parse(raw) as Partial<MetaSave>;
    return {
      ...DEFAULT_META,
      ...parsed,
      blessings: { ...DEFAULT_META.blessings, ...(parsed.blessings ?? {}) },
    };
  } catch {
    return structuredClone(DEFAULT_META);
  }
}

export function saveMeta(meta: MetaSave): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(SAVE_KEY, JSON.stringify(meta));
    }
  } catch {
    // Ignore storage quota / private mode issues
  }
}

export function getFusionPartner(skillA: SkillId, skillB: SkillId): FusionDef | null {
  if (skillA === skillB) return null;
  for (const f of FUSIONS) {
    const [p0, p1] = f.pair;
    if (p1 === 'any') {
      if (skillA === p0 || skillB === p0) return f;
    } else if ((skillA === p0 && skillB === p1) || (skillA === p1 && skillB === p0)) {
      return f;
    }
  }
  return null;
}

export function comboRankFromCount(count: number): string {
  if (count >= 45) return 'SSS';
  if (count >= 30) return 'SS';
  if (count >= 20) return 'S';
  if (count >= 13) return 'A';
  if (count >= 8) return 'B';
  if (count >= 4) return 'C';
  return 'D';
}
