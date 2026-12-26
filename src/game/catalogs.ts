import type {
  BiomeDef,
  CursedPactDef,
  DifficultyDef,
  DifficultyId,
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

export const DIFFICULTIES: DifficultyDef[] = [
  {
    id: 'initiate',
    name: 'INITIATE',
    color: '#34d399',
    desc: 'Tactical standard difficulty — learn parries, poise breaks & skill fusions.',
    enemyHp: 1.0,
    enemyDmg: 0.92,
    enemySpd: 0.96,
    fireRate: 1.0,
    extraWaves: 0,
    shardMult: 1.0,
  },
  {
    id: 'nightmare',
    name: 'NIGHTMARE',
    color: '#f5b942',
    desc: 'Default — Relentless multi-wave chambers, deadly elites & bosses (+40% Shards).',
    enemyHp: 1.38,
    enemyDmg: 1.24,
    enemySpd: 1.12,
    fireRate: 1.25,
    extraWaves: 1,
    shardMult: 1.4,
  },
  {
    id: 'abyssal',
    name: 'ABYSSAL',
    color: '#f43f5e',
    desc: 'Brutal endgame torment — relentless bullet-hell elites & lethal bosses (+90% Shards).',
    enemyHp: 1.85,
    enemyDmg: 1.56,
    enemySpd: 1.22,
    fireRate: 1.45,
    extraWaves: 1,
    shardMult: 1.9,
  },
];

export const DIFFICULTY_MAP: Record<DifficultyId, DifficultyDef> = Object.fromEntries(
  DIFFICULTIES.map((d) => [d.id, d])
) as Record<DifficultyId, DifficultyDef>;

export const SKILLS: SkillDef[] = [
  {
    id: 'chrono',
    name: 'Chrono Rift',
    hotkey: '1',
    altKey: 'Q',
    element: 'chrono',
    cooldown: 11.0,
    manaCost: 28,
    color: '#38e8ff',
    accent: '#fbbf24',
    shortDesc: 'Open a time-dilation dome: foes & bullets slow 78% while you move & strike faster.',
    evolutions: [
      { id: 'chrono_reversal', skill: 'chrono', name: 'Bullet Reversal', desc: 'Frozen enemy bullets convert into homing Chrono Shards when the dome collapses.', cost: 1 },
      { id: 'chrono_haste', skill: 'chrono', name: 'Hyper-Acceleration', desc: '+30% attack speed & +20% crit chance while standing inside your Chrono Rift.', cost: 1 },
      { id: 'chrono_eternal', skill: 'chrono', name: 'Expanded Horizon', desc: '+2.0s dome duration and +24% radius.', cost: 1 },
    ],
  },
  {
    id: 'blink',
    name: 'Astral Blink Strike',
    hotkey: '2',
    altKey: 'E',
    element: 'lightning',
    cooldown: 7.2,
    manaCost: 24,
    color: '#60f3ff',
    accent: '#fef08a',
    shortDesc: 'Chain-teleport through up to 4 foes in lightning arcs, leaving a delayed Judgment Slash.',
    evolutions: [
      { id: 'blink_conduit', skill: 'blink', name: 'Storm Conduit', desc: '+3 chain targets and Shock arcs jump to nearby enemies.', cost: 1 },
      { id: 'blink_reset', skill: 'blink', name: 'Execution Reset', desc: 'Killing a target with Blink refunds 45% cooldown and +16 Mana.', cost: 1 },
      { id: 'blink_rend', skill: 'blink', name: 'Judgment Rend', desc: 'Delayed Judgment Slash deals +55% critical damage & heavy Boss Poise damage.', cost: 1 },
    ],
  },
  {
    id: 'vortex',
    name: 'Singularity Vortex',
    hotkey: '3',
    altKey: 'R',
    element: 'void',
    cooldown: 10.5,
    manaCost: 30,
    color: '#34d399',
    accent: '#a7f3d0',
    shortDesc: 'Conjure a gravity well pulling foes & loot into a crushing implosion (drags into hazards!).',
    evolutions: [
      { id: 'vortex_twin', skill: 'vortex', name: 'Binary Singularity', desc: 'Spawns a second micro-vortex that doubles pull & crush coverage.', cost: 1 },
      { id: 'vortex_crush', skill: 'vortex', name: 'Tidal Implosion', desc: 'Final collapse deals +60% AoE burst, shatters Poise & stuns survivors.', cost: 1 },
      { id: 'vortex_siphon', skill: 'vortex', name: 'Astral Siphon', desc: 'Restores +2 HP and +3 Mana for each enemy crushed by the vortex.', cost: 1 },
    ],
  },
  {
    id: 'solar',
    name: 'Solar Cataclysm',
    hotkey: '4',
    altKey: 'F',
    element: 'solar',
    cooldown: 9.5,
    manaCost: 28,
    color: '#ff9636',
    accent: '#fde047',
    shortDesc: 'Call an orbital flame beam leaving scorched earth + summon orbiting Solar Blades.',
    evolutions: [
      { id: 'solar_meteor', skill: 'solar', name: 'Meteor Rain', desc: 'Calls 3 extra flaming meteors around the primary impact zone.', cost: 1 },
      { id: 'solar_corona', skill: 'solar', name: 'Fivefold Corona', desc: 'Summons 5 faster orbiting Solar Blades instead of 3 (+35% blade DPS).', cost: 1 },
      { id: 'solar_wildfire', skill: 'solar', name: 'Wildfire Surge', desc: 'Burning enemies spread scorching flame waves to nearby foes.', cost: 1 },
    ],
  },
  {
    id: 'cryo',
    name: 'Cryo Shatter Nova',
    hotkey: '5',
    altKey: 'C',
    element: 'cryo',
    cooldown: 8.5,
    manaCost: 26,
    color: '#7dd3fc',
    accent: '#e0f2fe',
    shortDesc: 'Unleash an absolute-zero frost ring that freezes foes solid (+45% shatter damage).',
    evolutions: [
      { id: 'cryo_spires', skill: 'cryo', name: 'Glacial Spires', desc: 'Raises 4 crystal ice pillars that intercept & shatter enemy projectiles.', cost: 1 },
      { id: 'cryo_brittle', skill: 'cryo', name: 'Brittle Chain', desc: 'Frozen foes shatter into 6 piercing ice splinters on death.', cost: 1 },
      { id: 'cryo_aegis', skill: 'cryo', name: 'Permafrost Aegis', desc: 'Grants +18 Frost Shield and extends freeze duration by +1.2s.', cost: 1 },
    ],
  },
  {
    id: 'clone',
    name: 'Phantom Mirage',
    hotkey: '6',
    altKey: 'V',
    element: 'chrono',
    cooldown: 14.5,
    manaCost: 36,
    color: '#f59e0b',
    accent: '#67e8f9',
    shortDesc: 'Summon an AI Shadow Clone that draws aggro & mirrors combos. Recast to SWAP & detonate!',
    evolutions: [
      { id: 'clone_twin', skill: 'clone', name: 'Twin Timelines', desc: 'Summon TWO autonomous Shadow Clones simultaneously.', cost: 1 },
      { id: 'clone_echo', skill: 'clone', name: 'Resonant Echo', desc: 'Clones mirror your sword combos at 70% power.', cost: 1 },
      { id: 'clone_nova', skill: 'clone', name: 'Supernova Swap', desc: 'Swapping or detonating a clone deals +85% Astral Nova & heavy Poise damage.', cost: 1 },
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
    damageMult: 1.9,
  },
  {
    id: 'superconduct_shatter',
    name: 'SUPERCONDUCT SHATTER',
    pair: ['cryo', 'blink'],
    color: '#38bdf8',
    desc: 'Cryo + Lightning: Frozen foes detonate in chaining arc-lightning!',
    damageMult: 1.8,
  },
  {
    id: 'judgment_cut_end',
    name: 'JUDGMENT CUT END',
    pair: ['chrono', 'blink'],
    color: '#facc15',
    desc: 'Chrono + Blink: Slices the Chrono Dome with 8 dimensional rifts & breaks Poise!',
    damageMult: 1.95,
  },
  {
    id: 'thermal_meltdown',
    name: 'THERMAL MELTDOWN',
    pair: ['solar', 'cryo'],
    color: '#f43f5e',
    desc: 'Solar + Cryo: Catastrophic thermal shockwave dealing true armor-piercing damage!',
    damageMult: 1.85,
  },
  {
    id: 'event_horizon',
    name: 'EVENT HORIZON',
    pair: ['vortex', 'chrono'],
    color: '#2dd4bf',
    desc: 'Gravity + Chrono: Locks the black hole in time (+2.5s) and intensifies crush DPS!',
    damageMult: 1.75,
  },
  {
    id: 'dual_resonance',
    name: 'DUAL RESONANCE',
    pair: ['clone', 'any'],
    color: '#fde047',
    desc: 'Mirage + Any Skill: Every active Shadow Clone pulses an astral shockwave!',
    damageMult: 1.6,
  },
];

export const PASSIVES: { id: PassiveId; name: string; color: string; desc: string; maxRank: number }[] = [
  { id: 'blademaster', name: 'Blademaster', color: '#f97316', desc: '+14% Sword DMG & +5% Crit Chance per rank', maxRank: 5 },
  { id: 'chronomancer', name: 'Chronomancer', color: '#38bdf8', desc: '+12% Cooldown Speed & +18% Mana Regen per rank', maxRank: 5 },
  { id: 'elementalist', name: 'Elementalist', color: '#2dd4bf', desc: '+16% Skill & Fusion DMG per rank', maxRank: 5 },
  { id: 'vanguard', name: 'Vanguard', color: '#eab308', desc: '+20 Max HP & +10 Shield on room clear per rank', maxRank: 5 },
];

export const RELICS: RelicDef[] = [
  { id: 'hourglass', name: 'Hourglass of Eons', rarity: 'mythic', color: '#38e8ff', desc: 'All skill cooldowns tick 20% faster and Chrono Rift lasts +1.2s.' },
  { id: 'vampiric_fang', name: 'Crimson Fang', rarity: 'epic', color: '#f43f5e', desc: 'Heal 3 HP on every kill and 2 HP on every critical hit.' },
  { id: 'storm_coil', name: 'Voltaic Coil', rarity: 'rare', color: '#facc15', desc: 'Every 3rd sword strike fires a bouncing chain-lightning bolt.' },
  { id: 'prism_core', name: 'Prism Resonator', rarity: 'mythic', color: '#2dd4bf', desc: 'Spellweaving Fusion Combos deal +35% extra damage and restore 22 Mana.' },
  { id: 'phase_cloak', name: 'Phaseweave Cloak', rarity: 'epic', color: '#67e8f9', desc: 'Dashing leaves an explosive Astral Decoy and has 25% shorter cooldown.' },
  { id: 'phoenix_ash', name: 'Phoenix Ember', rarity: 'mythic', color: '#fb923c', desc: 'Once per run, survive lethal damage with 45% HP and a blazing fire nova.' },
  { id: 'berserker_seal', name: 'Executioner Seal', rarity: 'rare', color: '#ef4444', desc: '+25% damage against enemies below 45% HP and Staggered bosses.' },
  { id: 'frost_crown', name: 'Crown of Rime', rarity: 'epic', color: '#7dd3fc', desc: '3rd sword strike chills foes; striking Frozen foes triggers frost splinters.' },
  { id: 'whetstone', name: 'Starforged Whetstone', rarity: 'rare', color: '#fbbf24', desc: '+20% melee blade reach, +15% sword DMG & +30% Poise break.' },
  { id: 'aegis_mirror', name: 'Aegis Mirror', rarity: 'epic', color: '#eab308', desc: 'Perfect Parry window widened by 40% and grants +16 Shield on deflect.' },
  { id: 'mana_conduit', name: 'Astral Conduit', rarity: 'rare', color: '#34d399', desc: '+35 Max Mana and melee hits restore +3 bonus Mana.' },
  { id: 'void_catalyst', name: 'Entropy Catalyst', rarity: 'mythic', color: '#14b8a6', desc: 'Burn/Shock/Void effects deal +45% damage and weaken enemy armor.' },
];

export const CURSED_PACTS: CursedPactDef[] = [
  {
    id: 'blood_oath',
    name: 'Oath of Ruin',
    color: '#ef4444',
    boon: '+40% All Sword, Skill & Fusion Damage',
    curse: '-25% Maximum HP permanently this run',
  },
  {
    id: 'glass_clock',
    name: 'Fractured Chronometer',
    color: '#38e8ff',
    boon: '+38% Cooldown Speed & +40% Mana Regen',
    curse: 'Take +28% increased damage from all hits',
  },
  {
    id: 'executioner_vow',
    name: 'Vow of Bloodshed',
    color: '#f5b942',
    boon: 'Critical strikes deal +45% bonus damage & restore +6 Mana',
    curse: 'Crimson Flask healing reduced by 30%',
  },
  {
    id: 'greed_sigil',
    name: 'Gilded Burden',
    color: '#facc15',
    boon: '+75% Gold & +35% Astral Shards earned',
    curse: 'All enemies move & attack 15% faster',
  },
];

export const LORE_WHISPERS: Record<number, { title: string; text: string }[]> = {
  0: [
    { title: 'CHRONICLE I · THE DROWNED CLOCK', text: '"When the tides swallowed the First Sanctum, its wardens froze their own hearts rather than surrender the Hourglass."' },
    { title: 'WHISPER OF THE TIDE', text: '"Strike a Templar from behind—or break their stance with a Perfect Parry. Steel remembers hesitation."' },
    { title: 'INSCRIPTION OF THE RIFT', text: '"Two elements woven within three heartbeats fracture reality itself. Listen for the resonance."' },
  ],
  1: [
    { title: 'CHRONICLE II · THE EMBER FOUNDRY', text: '"Pyroclast forged seven crowns in living magma; six melted their kings, and the seventh fused to his spine."' },
    { title: 'ASHEN WARNING', text: '"Beware the Rift Weavers—cut their crimson tethers before their wards turn skirmishes into sieges."' },
    { title: 'FORGEMASTER’S OATH', text: '"The molten channels burn both hunter and hunted. Drag your foes into the flame with Gravity."' },
  ],
  2: [
    { title: 'CHRONICLE III · THE FRACTURED CITADEL', text: '"At the apex of time stands Aeternus, endlessly replaying the final second before the sky broke."' },
    { title: 'ARCHON’S ECHO', text: '"Even an immortal Archon can be staggered. Deflect his clockwork volleys and shatter his poise."' },
    { title: 'LAST INSCRIPTION', text: '"Beyond Floor III lies the Endless Rift—where every cycle grows hungrier, faster, and richer in Astral Shards."' },
  ],
};

export const BIOMES: BiomeDef[] = [
  {
    id: 0,
    name: 'SUNKEN EMERALD SANCTUM',
    subtitle: 'Floor I · Ancient Tidal Ruins',
    weather: 'rain',
    floorA: '#1b2b2e',
    floorB: '#203337',
    floorAccent: '#2b4d4b',
    wallTop: '#2c4246',
    wallFace: '#142023',
    wallTrim: '#48b89f',
    hazardColor: '#0c5c6b',
    hazardGlow: '#38e8ff',
    ambientLight: 'rgba(8, 22, 28, 0.42)',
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
    weather: 'embers',
    floorA: '#261a1a',
    floorB: '#2f201f',
    floorAccent: '#4b2a21',
    wallTop: '#422c28',
    wallFace: '#1c1111',
    wallTrim: '#f97316',
    hazardColor: '#b93815',
    hazardGlow: '#fb923c',
    ambientLight: 'rgba(28, 10, 6, 0.44)',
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
    weather: 'starlight',
    floorA: '#161f30',
    floorB: '#1b263b',
    floorAccent: '#293c59',
    wallTop: '#2b3b57',
    wallFace: '#0e1523',
    wallTrim: '#f5b942',
    hazardColor: '#1e3a5f',
    hazardGlow: '#fbbf24',
    ambientLight: 'rgba(6, 12, 26, 0.46)',
    torchColor: '#fbbf24',
    particleColor: '#fde68a',
    bossKind: 'boss_aeternus',
    bossName: 'AETERNUS',
    bossTitle: 'Archon of Fractured Time',
  },
];

export const META_BLESSINGS: MetaBlessingDef[] = [
  { id: 'vitality', name: 'Astral Vitality', desc: '+15 Starting Max HP per rank', maxRank: 5, baseCost: 35 },
  { id: 'flow', name: 'Chrono Flow', desc: '+12 Starting Max Mana & +8% CDR per rank', maxRank: 5, baseCost: 40 },
  { id: 'edge', name: 'Rift-Forged Edge', desc: '+9% All Damage per rank', maxRank: 5, baseCost: 45 },
  { id: 'fortune', name: 'Rift Scavenger', desc: '+25% Gold & start with +1 Skill Point at rank 2+', maxRank: 3, baseCost: 55 },
  { id: 'flask', name: 'Alchemist Belt', desc: '+1 Max Crimson Flask charge per rank', maxRank: 3, baseCost: 60 },
  { id: 'grimoire', name: 'Grimoire Memory', desc: 'Begin runs with +1 additional awakened Ultra-Skill per rank', maxRank: 2, baseCost: 85 },
];

export const DEFAULT_META: MetaSave = {
  shards: 0,
  bestFloor: 1,
  bestScore: 0,
  bossesSlain: 0,
  fusionsTriggered: 0,
  runsPlayed: 0,
  difficulty: 'nightmare',
  blessings: { vitality: 0, flow: 0, edge: 0, fortune: 0, flask: 0, grimoire: 0 },
  unlockedArmory: [],
  cutscenesSeen: [],
  gearMastery: {},
  cosmeticEquipped: { weapon: null, helm: null, armor: null, cloak: null },
  hiddenSlots: { weapon: false, helm: false, armor: false, cloak: false },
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
      difficulty: parsed.difficulty && parsed.difficulty in DIFFICULTY_MAP ? parsed.difficulty : DEFAULT_META.difficulty,
      blessings: { ...DEFAULT_META.blessings, ...(parsed.blessings ?? {}) },
      unlockedArmory: Array.isArray(parsed.unlockedArmory) ? parsed.unlockedArmory : [],
      cutscenesSeen: Array.isArray(parsed.cutscenesSeen) ? parsed.cutscenesSeen : [],
      gearMastery: parsed.gearMastery && typeof parsed.gearMastery === 'object' ? { ...parsed.gearMastery } : {},
      cosmeticEquipped: { ...DEFAULT_META.cosmeticEquipped, ...(parsed.cosmeticEquipped ?? {}) },
      hiddenSlots: { ...DEFAULT_META.hiddenSlots, ...(parsed.hiddenSlots ?? {}) },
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
