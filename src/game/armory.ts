export type GearSlot = 'weapon' | 'helm' | 'armor' | 'cloak';
export type GearRarity = 'forged' | 'runic' | 'relic' | 'mythic';
export type DyeId = 'astral_cyan' | 'solar_gold' | 'crimson_oath' | 'emerald_rift' | 'lunar_silver';
export type OriginId = 'oath_vengeance' | 'oath_ward' | 'oath_horology';

export interface GearItem {
  id: string;
  slot: GearSlot;
  name: string;
  rarity: GearRarity;
  style: string; // drives live articulated armor/weapon geometry on the character!
  primaryColor: string;
  trimColor: string;
  energyColor: string;
  costGold: number;
  desc: string;
  lore: string;
  stats: {
    swordDmg?: number;
    skillPower?: number;
    maxHp?: number;
    damageReduce?: number; // 0..0.35
    critChance?: number;
    cdr?: number;
    manaRegen?: number;
    reachMult?: number;
    poiseMult?: number;
    moveSpeed?: number;
    roomShield?: number;
    lifestealOnCrit?: number;
  };
}

export interface DyeDef {
  id: DyeId;
  name: string;
  scarfA: string;
  scarfB: string;
  bladeGlow: string;
  trimGlow: string;
}

export interface OriginDef {
  id: OriginId;
  name: string;
  title: string;
  color: string;
  quote: string;
  boonDesc: string;
}

export const RARITY_COLOR: Record<GearRarity, string> = {
  forged: '#94a3b8',
  runic: '#38bdf8',
  relic: '#f5b942',
  mythic: '#fb7185',
};

export const ARMOR_DYES: DyeDef[] = [
  { id: 'astral_cyan', name: 'Astral Cyan', scarfA: '#38e8ff', scarfB: '#f5b942', bladeGlow: '#38e8ff', trimGlow: '#67e8f9' },
  { id: 'solar_gold', name: 'Solar Sovereign', scarfA: '#fde047', scarfB: '#f97316', bladeGlow: '#fbbf24', trimGlow: '#fde047' },
  { id: 'crimson_oath', name: 'Crimson Oath', scarfA: '#fb7185', scarfB: '#f59e0b', bladeGlow: '#f43f5e', trimGlow: '#fda4af' },
  { id: 'emerald_rift', name: 'Emerald Rift', scarfA: '#34d399', scarfB: '#38e8ff', bladeGlow: '#2dd4bf', trimGlow: '#6ee7b7' },
  { id: 'lunar_silver', name: 'Lunar Silver', scarfA: '#e2e8f0', scarfB: '#7dd3fc', bladeGlow: '#f8fafc', trimGlow: '#bae6fd' },
];

export const DYE_MAP: Record<DyeId, DyeDef> = Object.fromEntries(ARMOR_DYES.map((d) => [d.id, d])) as Record<DyeId, DyeDef>;

export const ORIGINS: OriginDef[] = [
  {
    id: 'oath_vengeance',
    name: 'Oath of the Shattered Blade',
    title: 'Sworn Duelist',
    color: '#fb7185',
    quote: '"I will carve the Seventh Hour back from the Archon’s ribs."',
    boonDesc: '+14% Blade Damage, +10% Crit Chance, +20 Starting Gold',
  },
  {
    id: 'oath_ward',
    name: 'Oath of the Last Warden',
    title: 'Aegis Sentinel',
    color: '#34d399',
    quote: '"So long as one bridge still stands above the abyss, I will hold it."',
    boonDesc: '+25 Max HP, +1 Crimson Flask Charge, +25% Parry Poise Break',
  },
  {
    id: 'oath_horology',
    name: 'Oath of Forbidden Time',
    title: 'Rift Horologist',
    color: '#38e8ff',
    quote: '"If time itself is broken, then I shall rewrite its gears."',
    boonDesc: '+20 Max Mana, +16% Cooldown Speed, +1 Starting Skill Point',
  },
];

export const GEAR_CATALOG: GearItem[] = [
  // ============== WEAPONS ==============
  {
    id: 'wpn_rift_katana',
    slot: 'weapon',
    name: 'Rift-Touched Katana',
    rarity: 'forged',
    style: 'katana',
    primaryColor: '#cbd5e1',
    trimColor: '#f5b942',
    energyColor: '#38e8ff',
    costGold: 0,
    desc: 'Balanced curved rune-blade humming with cyan astral lightning.',
    lore: 'Issued to Kaelen on the eve of the Sundering. Its fuller still drinks stray lightning from the Clock.',
    stats: {},
  },
  {
    id: 'wpn_sunbreaker',
    slot: 'weapon',
    name: 'Gilded Sunbreaker',
    rarity: 'runic',
    style: 'greatblade',
    primaryColor: '#7c2d12',
    trimColor: '#f59e0b',
    energyColor: '#fb923c',
    costGold: 75,
    desc: '+22% Blade DMG, +35% Poise Break, wide blazing solar edge.',
    lore: 'Quenched in the Ember Forge’s first furnace; its weight cracks Templar shields like dry clay.',
    stats: { swordDmg: 0.22, poiseMult: 0.35, reachMult: 0.14 },
  },
  {
    id: 'wpn_frost_odachi',
    slot: 'weapon',
    name: 'Frostbite Odachi',
    rarity: 'relic',
    style: 'odachi',
    primaryColor: '#0369a1',
    trimColor: '#bae6fd',
    energyColor: '#7dd3fc',
    costGold: 105,
    desc: '+24% Reach, +18% Blade DMG, +12% Crit Chance, glacial blade edge.',
    lore: 'Long as a winter shadow—forged from a single sliver of frozen sanctuary tide.',
    stats: { swordDmg: 0.18, reachMult: 0.24, critChance: 0.12 },
  },
  {
    id: 'wpn_aeternus_edge',
    slot: 'weapon',
    name: 'Hourglass Sovereign Blade',
    rarity: 'mythic',
    style: 'astral_glaive',
    primaryColor: '#1e293b',
    trimColor: '#fde047',
    energyColor: '#38e8ff',
    costGold: 155,
    desc: '+34% Blade DMG, +24% Skill Power, +18% CDR, +14% Crit & Starlight Arc.',
    lore: 'A shard of the Great Clock’s minute hand bound to obsidian steel. Every swing bends causality.',
    stats: { swordDmg: 0.34, skillPower: 0.24, cdr: 0.18, critChance: 0.14, reachMult: 0.2 },
  },

  // ============== HELMS / HEADGEAR ==============
  {
    id: 'hlm_wanderer_hood',
    slot: 'helm',
    name: 'Wanderer’s Weathered Hood',
    rarity: 'forged',
    style: 'hood',
    primaryColor: '#1e293b',
    trimColor: '#c9963b',
    energyColor: '#38e8ff',
    costGold: 0,
    desc: 'Deep cowl shadowing Kaelen’s glowing astral eyes.',
    lore: 'Worn through seven ruined bridges; smells faintly of ozone and temple rain.',
    stats: {},
  },
  {
    id: 'hlm_tempest_visor',
    slot: 'helm',
    name: 'Tempest Knight Visor',
    rarity: 'runic',
    style: 'visor',
    primaryColor: '#334155',
    trimColor: '#38bdf8',
    energyColor: '#60f3ff',
    costGold: 65,
    desc: '+14% Crit Chance, +10% Move Speed, sleek winged astral helm.',
    lore: 'Slotted with sapphire crystal lenses that slow incoming projectiles to the wearer’s eye.',
    stats: { critChance: 0.14, moveSpeed: 0.1 },
  },
  {
    id: 'hlm_ember_crown',
    slot: 'helm',
    name: 'Emberlord Horned Crown',
    rarity: 'relic',
    style: 'horned_crown',
    primaryColor: '#291512',
    trimColor: '#f97316',
    energyColor: '#fde047',
    costGold: 95,
    desc: '+24% Skill & Fusion Power, +15 Max HP, smoldering iron horns.',
    lore: 'Claimed from the shattered crucibles of Floor II; whispers with furnace fury.',
    stats: { skillPower: 0.24, maxHp: 15 },
  },
  {
    id: 'hlm_archon_halo',
    slot: 'helm',
    name: 'Archon’s Celestial Diadem',
    rarity: 'mythic',
    style: 'halo_crown',
    primaryColor: '#172542',
    trimColor: '#f5b942',
    energyColor: '#38e8ff',
    costGold: 145,
    desc: '+22% Cooldown Speed, +35% Mana Regen, +22% Skill Power, orbiting golden halo.',
    lore: 'A miniature astrolabe hovers behind the wearer’s brow, siphoning stray seconds from thin air.',
    stats: { cdr: 0.22, manaRegen: 0.35, skillPower: 0.22 },
  },

  // ============== ARMOR / CUIRASS ==============
  {
    id: 'arm_ashen_brigandine',
    slot: 'armor',
    name: 'Ashen Warden Brigandine',
    rarity: 'forged',
    style: 'brigandine',
    primaryColor: '#232e42',
    trimColor: '#b48234',
    energyColor: '#38e8ff',
    costGold: 0,
    desc: 'Layered leather & engraved bronze pauldrons built for agile swordplay.',
    lore: 'Standard war-coat of the Covenant Horologists—light enough to outrun falling ruins.',
    stats: {},
  },
  {
    id: 'arm_sanctum_plate',
    slot: 'armor',
    name: 'Sanctum Sentinel Plate',
    rarity: 'runic',
    style: 'heavy_plate',
    primaryColor: '#1b363a',
    trimColor: '#48b89f',
    energyColor: '#2dd4bf',
    costGold: 75,
    desc: '+35 Max HP, 14% Damage Reduction, fluted emerald-silver pauldrons.',
    lore: 'Carved with tidal wards that turn glancing blows into harmless mist.',
    stats: { maxHp: 35, damageReduce: 0.14 },
  },
  {
    id: 'arm_obsidian_drake',
    slot: 'armor',
    name: 'Obsidian Drake Cuirass',
    rarity: 'relic',
    style: 'drake_mail',
    primaryColor: '#261414',
    trimColor: '#fb923c',
    energyColor: '#f97316',
    costGold: 110,
    desc: '+28 Max HP, 16% Damage Reduction, +15% Blade DMG, +3 HP heal on Crits.',
    lore: 'Volcanic scales overlapping like forged dragon ribs—hungry for battle heat.',
    stats: { maxHp: 28, damageReduce: 0.16, swordDmg: 0.15, lifestealOnCrit: 3 },
  },
  {
    id: 'arm_sovereign_aegis',
    slot: 'armor',
    name: 'Sovereign Astral Aegis',
    rarity: 'mythic',
    style: 'sovereign_plate',
    primaryColor: '#131d33',
    trimColor: '#fde047',
    energyColor: '#38e8ff',
    costGold: 155,
    desc: '+50 Max HP, 22% Damage Reduction, +26 Shield every chamber, ornate gold filigree.',
    lore: 'The ceremonial war-armor of the First Chronoblade, awakened only when the Clock fractures.',
    stats: { maxHp: 50, damageReduce: 0.22, roomShield: 26 },
  },

  // ============== CLOAKS & ASTRAL SCARVES ==============
  {
    id: 'clk_horizon_mantle',
    slot: 'cloak',
    name: 'Tattered Horizon Mantle',
    rarity: 'forged',
    style: 'tattered',
    primaryColor: '#1b2434',
    trimColor: '#c9963b',
    energyColor: '#38e8ff',
    costGold: 0,
    desc: 'Wind-whipped dark mantle with twin stardust-dissolving ribbons.',
    lore: 'Woven from astral silk; its frayed edges still remember the wind of the Old World.',
    stats: {},
  },
  {
    id: 'clk_wraithsilk',
    slot: 'cloak',
    name: 'Wraithsilk Phantom Shroud',
    rarity: 'runic',
    style: 'twin_tail',
    primaryColor: '#102736',
    trimColor: '#38e8ff',
    energyColor: '#2dd4bf',
    costGold: 65,
    desc: '+14% Move Speed, +14% Cooldown Speed, twin translucent rift tails.',
    lore: 'Phases half a blink out of reality whenever its wearer lunges.',
    stats: { moveSpeed: 0.14, cdr: 0.14 },
  },
  {
    id: 'clk_phoenix_cape',
    slot: 'cloak',
    name: 'Phoenix Sovereign Cape',
    rarity: 'relic',
    style: 'royal_cape',
    primaryColor: '#3b1512',
    trimColor: '#f5b942',
    energyColor: '#fb923c',
    costGold: 100,
    desc: '+22% Skill & Fusion Power, +15 Max HP, blazing amber-gold mantle.',
    lore: 'Ash falls harmlessly off its weave; ignites with golden sparks during Fusion Combos.',
    stats: { skillPower: 0.22, maxHp: 15 },
  },
  {
    id: 'clk_starlight_wings',
    slot: 'cloak',
    name: 'Starlight Seraph Mantle',
    rarity: 'mythic',
    style: 'seraph_wings',
    primaryColor: '#17233b',
    trimColor: '#fde047',
    energyColor: '#60f3ff',
    costGold: 150,
    desc: '+30% Mana Regen, +18% All DMG, +12% Move Speed, luminous astral wing ribbons.',
    lore: 'Stitched from fallen constellation threads; leaves a trail of living stardust.',
    stats: { manaRegen: 0.3, swordDmg: 0.18, skillPower: 0.18, moveSpeed: 0.12 },
  },
];

export const GEAR_MAP: Record<string, GearItem> = Object.fromEntries(GEAR_CATALOG.map((g) => [g.id, g]));

export const STARTER_LOADOUT: Record<GearSlot, string> = {
  weapon: 'wpn_rift_katana',
  helm: 'hlm_wanderer_hood',
  armor: 'arm_ashen_brigandine',
  cloak: 'clk_horizon_mantle',
};
