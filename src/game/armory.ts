export type GearSlot = 'weapon' | 'helm' | 'armor' | 'cloak';
export type GearRarity = 'forged' | 'runic' | 'relic' | 'mythic';
export type DyeId = 'astral_cyan' | 'solar_gold' | 'crimson_oath' | 'emerald_rift' | 'lunar_silver';
export type OriginId = 'oath_vengeance' | 'oath_ward' | 'oath_horology';

export interface GearStats {
  swordDmg?: number;
  skillPower?: number;
  maxHp?: number;
  maxMana?: number;
  damageReduce?: number; // 0..0.45
  critChance?: number;
  critDamage?: number; // additive crit multiplier bonus (e.g. 0.25 -> +25% crit dmg)
  cdr?: number;
  manaRegen?: number;
  attackSpeed?: number; // e.g. 0.14 -> +14% faster combo swings
  reachMult?: number;
  poiseMult?: number;
  moveSpeed?: number;
  dashCdr?: number;
  parryWindow?: number; // bonus parry window fraction (e.g. 0.25 -> +25% wider parry)
  flaskPower?: number; // bonus flask healing fraction
  goldGain?: number;
  xpGain?: number;
  roomShield?: number;
  lifestealOnCrit?: number;
  thornsDmg?: number;
  manaOnHit?: number;
}

export interface GearAbilityDef {
  id: string;
  kind: 'active' | 'passive';
  name: string;
  color: string;
  cooldown?: number;
  manaCost?: number;
  desc: string;
}

export interface GearMasteryTechnique {
  rank: 1 | 3 | 5;
  id: string;
  name: string;
  desc: string;
  bonusStats?: GearStats;
}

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
  stats: GearStats;
  ability: GearAbilityDef;
  masteries: [GearMasteryTechnique, GearMasteryTechnique, GearMasteryTechnique];
}

export interface GearResonanceDef {
  id:
    | 'tempest_ronin'
    | 'emberlord_juggernaut'
    | 'winter_sovereign'
    | 'chrono_archon_regalia'
    | 'seraph_seventh_hour'
    | 'phoenix_furnace'
    | 'covenant_vanguard'
    | 'astral_citadel';
  name: string;
  color: string;
  /** Every group in `groups` must have at least one item equipped (so `[ ['a'], ['b','c'] ]` means item 'a' + ('b' OR 'c')). */
  groups: string[][];
  pairLabel: string;
  desc: string;
  bonusStats: GearStats;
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

export const MAX_MASTERY_RANK = 5;
export const MASTERY_XP_THRESHOLDS = [0, 80, 190, 340, 540, 800] as const;

export function getMasteryRank(xp: number): number {
  let rank = 0;
  for (let r = 1; r <= MAX_MASTERY_RANK; r++) {
    if (xp >= MASTERY_XP_THRESHOLDS[r]) rank = r;
  }
  return rank;
}

export function getHoneGoldCost(currentRank: number): number {
  const costs = [35, 55, 80, 110, 150];
  return costs[Math.min(costs.length - 1, Math.max(0, currentRank))];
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
  // ============== WEAPONS (EACH GRANTS AN ACTIVE [G] GEAR ART + 3 HONING TECHNIQUES) ==============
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
    desc: '+10% Attack Speed, +2 Mana on Hit, balanced lightning rune-blade.',
    lore: 'Issued to Kaelen on the eve of the Sundering. Its fuller still drinks stray lightning from the Clock.',
    stats: { attackSpeed: 0.1, manaOnHit: 2 },
    ability: {
      id: 'art_iaijutsu',
      kind: 'active',
      name: 'Iaijutsu Gale Cut',
      color: '#38e8ff',
      cooldown: 6.0,
      manaCost: 14,
      desc: 'Active [G]: Flash-step forward unleashing twin piercing lightning wind crescents that bypass frontal shields.',
    },
    masteries: [
      {
        rank: 1,
        id: 'm_katana_1',
        name: 'Razor Quench',
        desc: '+12% Attack Speed & +10% Crit Damage.',
        bonusStats: { attackSpeed: 0.12, critDamage: 0.1 },
      },
      {
        rank: 3,
        id: 'm_katana_3',
        name: 'Gale Double-Draw',
        desc: 'Iaijutsu Gale Cut fires 4 piercing wind arcs & grants 0.35s invulnerability.',
        bonusStats: { swordDmg: 0.1 },
      },
      {
        rank: 5,
        id: 'm_katana_5',
        name: 'Storm Sovereign Kata',
        desc: 'Every 3rd sword combo strike triggers an extra lightning wind crescent automatically.',
        bonusStats: { critChance: 0.12, attackSpeed: 0.1 },
      },
    ],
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
    desc: '+22% Blade DMG, +40% Poise Break, +16% Reach, +20% Crit DMG.',
    lore: 'Quenched in the Ember Forge’s first furnace; its weight cracks Templar shields like dry clay.',
    stats: { swordDmg: 0.22, poiseMult: 0.4, reachMult: 0.16, critDamage: 0.2 },
    ability: {
      id: 'art_anvil_slam',
      kind: 'active',
      name: 'Solar Anvil Slam',
      color: '#fb923c',
      cooldown: 7.5,
      manaCost: 18,
      desc: 'Active [G]: Overhead molten cleave that shatters Boss/Templar Poise, pierces shields & inflicts heavy Burn.',
    },
    masteries: [
      {
        rank: 1,
        id: 'm_sun_1',
        name: 'Sunder Bevel',
        desc: '+25% Poise Break & +12% Blade DMG.',
        bonusStats: { poiseMult: 0.25, swordDmg: 0.12 },
      },
      {
        rank: 3,
        id: 'm_sun_3',
        name: 'Magma Fissure',
        desc: 'Solar Anvil Slam leaves a scorching Solar Zone that burns enemies for 4s.',
        bonusStats: { skillPower: 0.14 },
      },
      {
        rank: 5,
        id: 'm_sun_5',
        name: 'Forgebreaker Execution',
        desc: 'Breaking an enemy’s Poise erupts a fiery nova and restores +18 Shield.',
        bonusStats: { critDamage: 0.25, swordDmg: 0.12 },
      },
    ],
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
    desc: '+26% Reach, +18% Blade DMG, +14% Crit Chance, +12% Parry Window.',
    lore: 'Long as a winter shadow—forged from a single sliver of frozen sanctuary tide.',
    stats: { swordDmg: 0.18, reachMult: 0.26, critChance: 0.14, parryWindow: 0.12 },
    ability: {
      id: 'art_glacial_waltz',
      kind: 'active',
      name: 'Glacial Crescent Waltz',
      color: '#7dd3fc',
      cooldown: 7.0,
      manaCost: 16,
      desc: 'Active [G]: 360° frost-steel cyclone that chills & freezes nearby foes and fires 6 piercing ice needles.',
    },
    masteries: [
      {
        rank: 1,
        id: 'm_frost_1',
        name: 'Rime Honing',
        desc: '+14% Reach, +8% Crit Chance & +10% Attack Speed.',
        bonusStats: { reachMult: 0.14, critChance: 0.08, attackSpeed: 0.1 },
      },
      {
        rank: 3,
        id: 'm_frost_3',
        name: 'Permafrost Rend',
        desc: 'Glacial Crescent Waltz detonates Frozen foes for bonus shatter bursts & +14 Frost Shield.',
        bonusStats: { skillPower: 0.14 },
      },
      {
        rank: 5,
        id: 'm_frost_5',
        name: 'Absolute Zero iai',
        desc: 'Critical blade hits apply Chill/Freeze buildup and restore +3 Mana.',
        bonusStats: { critDamage: 0.22, manaOnHit: 3 },
      },
    ],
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
    desc: '+34% Blade DMG, +24% Skill Power, +18% CDR, +14% Crit, +20% Reach, +3 Mana/Hit.',
    lore: 'A shard of the Great Clock’s minute hand bound to obsidian steel. Every swing bends causality.',
    stats: { swordDmg: 0.34, skillPower: 0.24, cdr: 0.18, critChance: 0.14, reachMult: 0.2, manaOnHit: 3 },
    ability: {
      id: 'art_seventh_sever',
      kind: 'active',
      name: 'Seventh Hour Sever',
      color: '#fde047',
      cooldown: 9.5,
      manaCost: 22,
      desc: 'Active [G]: Cuts an X-shaped space-time rift across nearby foes, erasing enemy projectiles & planting delayed Judgment marks.',
    },
    masteries: [
      {
        rank: 1,
        id: 'm_aet_1',
        name: 'Escapement Balance',
        desc: '+14% Cooldown Speed & +15% Attack Speed.',
        bonusStats: { cdr: 0.14, attackSpeed: 0.15 },
      },
      {
        rank: 3,
        id: 'm_aet_3',
        name: 'Causality Loop',
        desc: 'Seventh Hour Sever trims 2.5s off ALL active skill cooldowns on cast.',
        bonusStats: { skillPower: 0.16 },
      },
      {
        rank: 5,
        id: 'm_aet_5',
        name: 'Sovereign Judgment',
        desc: 'Delayed Judgment marks deal +40% true damage & heavy Boss Poise break.',
        bonusStats: { swordDmg: 0.16, critDamage: 0.28 },
      },
    ],
  },

  // ============== HELMS / HEADGEAR (PASSIVE ABILITY + 3 HONING TECHNIQUES) ==============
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
    desc: '+15% XP Gain, +15% Gold Gain, +15% Parry Window.',
    lore: 'Worn through seven ruined bridges; smells faintly of ozone and temple rain.',
    stats: { xpGain: 0.15, goldGain: 0.15, parryWindow: 0.15 },
    ability: {
      id: 'pas_oath_focus',
      kind: 'passive',
      name: 'Oathkeeper’s Focus',
      color: '#38e8ff',
      desc: 'Passive: Perfect Parries restore +10 extra Mana & trim 1.5s off Gear Art cooldown.',
    },
    masteries: [
      {
        rank: 1,
        id: 'm_hood_1',
        name: 'Wayfarer’s Eye',
        desc: '+20% Gold Gain & +20% XP Gain.',
        bonusStats: { goldGain: 0.2, xpGain: 0.2 },
      },
      {
        rank: 3,
        id: 'm_hood_3',
        name: 'Counter-Sight',
        desc: 'Perfect Parries also grant +16 Runic Shield & widen Parry Window +20%.',
        bonusStats: { parryWindow: 0.2 },
      },
      {
        rank: 5,
        id: 'm_hood_5',
        name: 'Unbroken Vigil',
        desc: 'Parry Riposte crit window lasts +1.5s longer and boosts Crit DMG +25%.',
        bonusStats: { critDamage: 0.25, moveSpeed: 0.08 },
      },
    ],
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
    desc: '+14% Crit Chance, +12% Attack Speed, +10% Move Speed, +18% Dash CDR.',
    lore: 'Slotted with sapphire crystal lenses that slow incoming projectiles to the wearer’s eye.',
    stats: { critChance: 0.14, attackSpeed: 0.12, moveSpeed: 0.1, dashCdr: 0.18 },
    ability: {
      id: 'pas_static_overclock',
      kind: 'passive',
      name: 'Static Overclock',
      color: '#60f3ff',
      desc: 'Passive: Every 4th blade hit discharges chaining arc-lightning to 2 nearby enemies.',
    },
    masteries: [
      {
        rank: 1,
        id: 'm_visor_1',
        name: 'Sapphire Calibration',
        desc: '+10% Crit Chance & +10% Attack Speed.',
        bonusStats: { critChance: 0.1, attackSpeed: 0.1 },
      },
      {
        rank: 3,
        id: 'm_visor_3',
        name: 'Arc Cascade',
        desc: 'Static Overclock triggers every 3rd hit & jumps to 4 targets with Shock.',
        bonusStats: { skillPower: 0.12 },
      },
      {
        rank: 5,
        id: 'm_visor_5',
        name: 'Lightning Reflex',
        desc: 'Dashing grants +15% Crit Chance & +15% Move Speed for 2.5s.',
        bonusStats: { dashCdr: 0.2, critDamage: 0.2 },
      },
    ],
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
    desc: '+24% Skill & Fusion Power, +20 Max HP, +20% Flask Healing, +15% Crit DMG.',
    lore: 'Claimed from the shattered crucibles of Floor II; whispers with furnace fury.',
    stats: { skillPower: 0.24, maxHp: 20, flaskPower: 0.2, critDamage: 0.15 },
    ability: {
      id: 'pas_cinder_retaliation',
      kind: 'passive',
      name: 'Cinder Retaliation',
      color: '#fb923c',
      desc: 'Passive: Casting any Ultra-Skill or Gear Art erupts an ember blast around Kaelen that ignites foes.',
    },
    masteries: [
      {
        rank: 1,
        id: 'm_crown_1',
        name: 'Smelted Horns',
        desc: '+15% Skill Power & +18 Max HP.',
        bonusStats: { skillPower: 0.15, maxHp: 18 },
      },
      {
        rank: 3,
        id: 'm_crown_3',
        name: 'Pyroclasm Wave',
        desc: 'Cinder Retaliation blast radius +45% & shatters Boss Poise.',
        bonusStats: { poiseMult: 0.2 },
      },
      {
        rank: 5,
        id: 'm_crown_5',
        name: 'Crown of Seven Furnaces',
        desc: 'Killing a Burning enemy restores +4 HP & +6 Mana.',
        bonusStats: { skillPower: 0.18, flaskPower: 0.15 },
      },
    ],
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
    desc: '+22% CDR, +35% Mana Regen, +25 Max Mana, +22% Skill Power, +20% XP Gain.',
    lore: 'A miniature astrolabe hovers behind the wearer’s brow, siphoning stray seconds from thin air.',
    stats: { cdr: 0.22, manaRegen: 0.35, maxMana: 25, skillPower: 0.22, xpGain: 0.2 },
    ability: {
      id: 'pas_temporal_echo',
      kind: 'passive',
      name: 'Temporal Echo',
      color: '#fde047',
      desc: 'Passive: Casting any skill has a 30% chance to refund 35% of its cooldown & fire a homing Chrono Shard.',
    },
    masteries: [
      {
        rank: 1,
        id: 'm_halo_1',
        name: 'Astrolabe Tuning',
        desc: '+20 Max Mana & +25% Mana Regen.',
        bonusStats: { maxMana: 20, manaRegen: 0.25 },
      },
      {
        rank: 3,
        id: 'm_halo_3',
        name: 'Second Stealer',
        desc: 'Every kill restores +6 Mana & reduces all active skill cooldowns by 0.6s.',
        bonusStats: { cdr: 0.14 },
      },
      {
        rank: 5,
        id: 'm_halo_5',
        name: 'Harmonic Singularity',
        desc: 'Temporal Echo procs rise to 50% and fire 3 homing Chrono Shards.',
        bonusStats: { skillPower: 0.2, cdr: 0.12 },
      },
    ],
  },

  // ============== ARMOR / CUIRASS (PASSIVE ABILITY + 3 HONING TECHNIQUES) ==============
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
    desc: '+8% Move Speed, +12% Dash CDR, +6% Armor DR, +10% Flask Power.',
    lore: 'Standard war-coat of the Covenant Horologists—light enough to outrun falling ruins.',
    stats: { moveSpeed: 0.08, dashCdr: 0.12, damageReduce: 0.06, flaskPower: 0.1 },
    ability: {
      id: 'pas_nimble_footwork',
      kind: 'passive',
      name: 'Nimble Footwork',
      color: '#94a3b8',
      desc: 'Passive: Phantom Dash restores +6 Mana & accelerates your next sword combo by +20%.',
    },
    masteries: [
      {
        rank: 1,
        id: 'm_brig_1',
        name: 'Reinforced Weave',
        desc: '+18 Max HP & +6% Damage Reduction.',
        bonusStats: { maxHp: 18, damageReduce: 0.06 },
      },
      {
        rank: 3,
        id: 'm_brig_3',
        name: 'Skirmisher’s Cadence',
        desc: 'Dashing also grants +10 Runic Shield & reduces Dash CD by 18%.',
        bonusStats: { dashCdr: 0.18 },
      },
      {
        rank: 5,
        id: 'm_brig_5',
        name: 'Covenant Veteran',
        desc: '+15% All Damage & +20% Flask Healing.',
        bonusStats: { swordDmg: 0.15, skillPower: 0.15, flaskPower: 0.2 },
      },
    ],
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
    desc: '+38 Max HP, 15% Armor DR, 28 Thorns DMG, +20% Parry Window, +20% Flask Power.',
    lore: 'Carved with tidal wards that turn glancing blows into harmless mist.',
    stats: { maxHp: 38, damageReduce: 0.15, thornsDmg: 28, parryWindow: 0.2, flaskPower: 0.2 },
    ability: {
      id: 'pas_tidal_bulwark',
      kind: 'passive',
      name: 'Tidal Bulwark',
      color: '#2dd4bf',
      desc: 'Passive: Taking damage unleashes a turquoise shockwave dealing Thorns damage & pushing back nearby foes.',
    },
    masteries: [
      {
        rank: 1,
        id: 'm_plate_1',
        name: 'Stone Stance',
        desc: '+22 Max HP & +25% Parry Poise Break.',
        bonusStats: { maxHp: 22, poiseMult: 0.25 },
      },
      {
        rank: 3,
        id: 'm_plate_3',
        name: 'Undertow Ward',
        desc: 'Tidal Bulwark shockwave chills enemies & grants +12 Shield when triggered.',
        bonusStats: { damageReduce: 0.06, thornsDmg: 20 },
      },
      {
        rank: 5,
        id: 'm_plate_5',
        name: 'Unbreakable Bastion',
        desc: 'Drinking a Crimson Flask also grants +30 Runic Shield.',
        bonusStats: { maxHp: 30, flaskPower: 0.25 },
      },
    ],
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
    desc: '+30 Max HP, 16% Armor DR, +16% Blade DMG, +20% Crit DMG, +3 HP Crit Lifesteal.',
    lore: 'Volcanic scales overlapping like forged dragon ribs—hungry for battle heat.',
    stats: { maxHp: 30, damageReduce: 0.16, swordDmg: 0.16, critDamage: 0.2, lifestealOnCrit: 3 },
    ability: {
      id: 'pas_dragonblood',
      kind: 'passive',
      name: 'Dragonblood Furnace',
      color: '#f97316',
      desc: 'Passive: Critical hits heal HP and vent a scorching volcanic ember ring around your target.',
    },
    masteries: [
      {
        rank: 1,
        id: 'm_drake_1',
        name: 'Tempered Scales',
        desc: '+10% Crit Chance & +20 Thorns DMG.',
        bonusStats: { critChance: 0.1, thornsDmg: 20 },
      },
      {
        rank: 3,
        id: 'm_drake_3',
        name: 'Cinder Leech',
        desc: 'Critical strikes restore +3 extra HP & cut Dash cooldown by 0.6s.',
        bonusStats: { lifestealOnCrit: 3 },
      },
      {
        rank: 5,
        id: 'm_drake_5',
        name: 'Wyrmheart Overdrive',
        desc: 'Below 50% HP, gain +28% Blade DMG & +20% Attack Speed.',
        bonusStats: { swordDmg: 0.14, maxHp: 25 },
      },
    ],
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
    desc: '+55 Max HP, 22% Armor DR, +28 Room Shield, 35 Thorns DMG, +15% Gold Gain.',
    lore: 'The ceremonial war-armor of the First Chronoblade, awakened only when the Clock fractures.',
    stats: { maxHp: 55, damageReduce: 0.22, roomShield: 28, thornsDmg: 35, goldGain: 0.15 },
    ability: {
      id: 'pas_astral_bastion',
      kind: 'passive',
      name: 'Astral Bastion',
      color: '#fde047',
      desc: 'Passive: Enter every chamber with Runic Shield; when your Shield shatters, unleash a golden Stun & Time-Slow wave!',
    },
    masteries: [
      {
        rank: 1,
        id: 'm_sov_1',
        name: 'Gilded Filigree',
        desc: '+18 Room Shield & +20% Gold Gain.',
        bonusStats: { roomShield: 18, goldGain: 0.2 },
      },
      {
        rank: 3,
        id: 'm_sov_3',
        name: 'Aegis Resonance',
        desc: 'While you have any Shield active, gain +18% All Damage & +15% CDR.',
        bonusStats: { cdr: 0.12 },
      },
      {
        rank: 5,
        id: 'm_sov_5',
        name: 'Immortal Bastion',
        desc: 'Passively regenerate +4 Runic Shield every 3s during combat (up to 45).',
        bonusStats: { maxHp: 35, damageReduce: 0.06 },
      },
    ],
  },

  // ============== CLOAKS & ASTRAL SCARVES (PASSIVE ABILITY + 3 HONING TECHNIQUES) ==============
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
    desc: '+8% Move Speed, +15% Mana Regen, +15% XP Gain, +15% Gold Gain.',
    lore: 'Woven from astral silk; its frayed edges still remember the wind of the Old World.',
    stats: { moveSpeed: 0.08, manaRegen: 0.15, xpGain: 0.15, goldGain: 0.15 },
    ability: {
      id: 'pas_stardust_drift',
      kind: 'passive',
      name: 'Stardust Drift',
      color: '#38e8ff',
      desc: 'Passive: Dashing scatters luminous stardust motes that slow chasing enemies by 40%.',
    },
    masteries: [
      {
        rank: 1,
        id: 'm_hor_1',
        name: 'Starweave Stitch',
        desc: '+10% Move Speed & +20% Mana Regen.',
        bonusStats: { moveSpeed: 0.1, manaRegen: 0.2 },
      },
      {
        rank: 3,
        id: 'm_hor_3',
        name: 'Horizon Trail',
        desc: 'Stardust Drift motes explode for Astral damage when enemies touch them.',
        bonusStats: { skillPower: 0.12 },
      },
      {
        rank: 5,
        id: 'm_hor_5',
        name: 'Memory of Veyra',
        desc: '+25% Gold & XP Gain and +18 Max Mana.',
        bonusStats: { goldGain: 0.25, xpGain: 0.25, maxMana: 18 },
      },
    ],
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
    desc: '+16% Move Speed, +14% CDR, +28% Dash CDR, +10% Crit Chance.',
    lore: 'Phases half a blink out of reality whenever its wearer lunges.',
    stats: { moveSpeed: 0.16, cdr: 0.14, dashCdr: 0.28, critChance: 0.1 },
    ability: {
      id: 'pas_phantom_afterstrike',
      kind: 'passive',
      name: 'Phantom Afterstrike',
      color: '#2dd4bf',
      desc: 'Passive: Dashing near or through an enemy slices them with Void energy & applies Void Mark (+20% damage taken).',
    },
    masteries: [
      {
        rank: 1,
        id: 'm_wraith_1',
        name: 'Mist Step',
        desc: '+22% Dash Cooldown Speed & +8% Move Speed.',
        bonusStats: { dashCdr: 0.22, moveSpeed: 0.08 },
      },
      {
        rank: 3,
        id: 'm_wraith_3',
        name: 'Void Ambush',
        desc: 'Phantom Afterstrike guarantees a Critical Hit & restores +8 Mana.',
        bonusStats: { critDamage: 0.18 },
      },
      {
        rank: 5,
        id: 'm_wraith_5',
        name: 'Shadowstep Reset',
        desc: 'Killing a Void-Marked foe immediately resets Phantom Dash cooldown!',
        bonusStats: { attackSpeed: 0.14, critChance: 0.1 },
      },
    ],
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
    desc: '+22% Skill & Fusion Power, +18 Max HP, +35% Flask Healing, +20% Gold Gain.',
    lore: 'Ash falls harmlessly off its weave; ignites with golden sparks during Fusion Combos.',
    stats: { skillPower: 0.22, maxHp: 18, flaskPower: 0.35, goldGain: 0.2 },
    ability: {
      id: 'pas_solar_updraft',
      kind: 'passive',
      name: 'Solar Updraft',
      color: '#fb923c',
      desc: 'Passive: Drinking a Crimson Flask unleashes a blazing flame ring that destroys nearby enemy bullets & scorches foes.',
    },
    masteries: [
      {
        rank: 1,
        id: 'm_phx_1',
        name: 'Cinder Plume',
        desc: '+25% Flask Healing & +15% Skill Power.',
        bonusStats: { flaskPower: 0.25, skillPower: 0.15 },
      },
      {
        rank: 3,
        id: 'm_phx_3',
        name: 'Rebirth Surge',
        desc: 'Solar Updraft also restores +30 Mana & trims 2s off all cooldowns.',
        bonusStats: { maxHp: 20 },
      },
      {
        rank: 5,
        id: 'm_phx_5',
        name: 'Ashen Sovereign',
        desc: 'Clearing a chamber has a 45% chance to refill +1 Crimson Flask charge.',
        bonusStats: { skillPower: 0.18, manaRegen: 0.2 },
      },
    ],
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
    desc: '+32% Mana Regen, +20 Max Mana, +18% All DMG, +14% Move Speed, +20% Parry Window.',
    lore: 'Stitched from fallen constellation threads; leaves a trail of living stardust.',
    stats: { manaRegen: 0.32, maxMana: 20, swordDmg: 0.18, skillPower: 0.18, moveSpeed: 0.14, parryWindow: 0.2 },
    ability: {
      id: 'pas_constellation_barrage',
      kind: 'passive',
      name: 'Constellation Barrage',
      color: '#60f3ff',
      desc: 'Passive: Every Spellweaving Fusion Combo or Active Gear Art launches 5 homing starlight missiles!',
    },
    masteries: [
      {
        rank: 1,
        id: 'm_star_1',
        name: 'Astral Feathers',
        desc: '+14% Skill Power & +25% Mana Regen.',
        bonusStats: { skillPower: 0.14, manaRegen: 0.25 },
      },
      {
        rank: 3,
        id: 'm_star_3',
        name: 'Celestial Salvo',
        desc: 'Constellation Barrage missiles pierce +1 enemy & inflict Shock.',
        bonusStats: { critChance: 0.1 },
      },
      {
        rank: 5,
        id: 'm_star_5',
        name: 'Supernova Feathers',
        desc: 'Phantom Dash also launches 3 homing starlight feathers at nearby foes!',
        bonusStats: { moveSpeed: 0.12, skillPower: 0.16 },
      },
    ],
  },
];

export const GEAR_MAP: Record<string, GearItem> = Object.fromEntries(GEAR_CATALOG.map((g) => [g.id, g]));

export const STARTER_LOADOUT: Record<GearSlot, string> = {
  weapon: 'wpn_rift_katana',
  helm: 'hlm_wanderer_hood',
  armor: 'arm_ashen_brigandine',
  cloak: 'clk_horizon_mantle',
};

/**
 * 8 Specific Cross-Gear Resonances:
 * Equipping linked weapons, helms, armor & cloaks activates unique mechanical & stat synergies!
 * (Works from REAL equipped gear — so you can transmog/hide armor visually and still keep resonances!)
 */
export const GEAR_RESONANCES: GearResonanceDef[] = [
  {
    id: 'tempest_ronin',
    name: 'TEMPEST RONIN',
    color: '#38e8ff',
    groups: [['wpn_rift_katana'], ['hlm_tempest_visor', 'clk_wraithsilk']],
    pairLabel: 'Rift Katana + Tempest Visor or Wraithsilk',
    desc: 'Iaijutsu Gale Cut chains arc-lightning across all struck foes · +18% Attack Speed & +15% Crit Rate.',
    bonusStats: { attackSpeed: 0.18, critChance: 0.15, dashCdr: 0.15 },
  },
  {
    id: 'emberlord_juggernaut',
    name: 'EMBERLORD JUGGERNAUT',
    color: '#fb923c',
    groups: [['wpn_sunbreaker'], ['hlm_ember_crown', 'arm_obsidian_drake']],
    pairLabel: 'Sunbreaker + Ember Crown or Obsidian Drake',
    desc: 'Solar Anvil Slam radius +40%, Poise Breaks grant +12 Shield & +25% Crit Damage.',
    bonusStats: { poiseMult: 0.25, critDamage: 0.25, swordDmg: 0.15 },
  },
  {
    id: 'winter_sovereign',
    name: 'WINTER SOVEREIGN',
    color: '#7dd3fc',
    groups: [['wpn_frost_odachi'], ['arm_sanctum_plate', 'clk_wraithsilk']],
    pairLabel: 'Frost Odachi + Sanctum Plate or Wraithsilk',
    desc: 'Tidal Bulwark freezes melee attackers solid · +25% Skill Power & +20% Parry Window.',
    bonusStats: { skillPower: 0.25, parryWindow: 0.2, reachMult: 0.12 },
  },
  {
    id: 'chrono_archon_regalia',
    name: 'CHRONO ARCHON REGALIA',
    color: '#fde047',
    groups: [['wpn_aeternus_edge'], ['hlm_archon_halo', 'arm_sovereign_aegis']],
    pairLabel: 'Hourglass Blade + Archon Diadem or Sovereign Aegis',
    desc: 'Seventh Hour Sever spawns a mini Chrono Rift dome · +20% CDR & +25% Skill/Fusion Power.',
    bonusStats: { cdr: 0.2, skillPower: 0.25, maxMana: 25 },
  },
  {
    id: 'seraph_seventh_hour',
    name: 'SERAPH OF THE SEVENTH HOUR',
    color: '#60f3ff',
    groups: [['clk_starlight_wings'], ['hlm_archon_halo', 'wpn_aeternus_edge']],
    pairLabel: 'Starlight Seraph + Archon Diadem or Hourglass Blade',
    desc: 'Constellation Barrage fires 8 stars instead of 5 and heals +2 HP per star hit · +30% Mana Regen.',
    bonusStats: { manaRegen: 0.3, skillPower: 0.18, moveSpeed: 0.1 },
  },
  {
    id: 'phoenix_furnace',
    name: 'PHOENIX FURNACE',
    color: '#f43f5e',
    groups: [['clk_phoenix_cape'], ['hlm_ember_crown', 'arm_obsidian_drake']],
    pairLabel: 'Phoenix Cape + Ember Crown or Obsidian Drake',
    desc: 'Crimson Flask heals +35% more HP & restores +30 Mana · +25 Max HP & +2 HP Crit Lifesteal.',
    bonusStats: { flaskPower: 0.35, maxHp: 25, lifestealOnCrit: 2 },
  },
  {
    id: 'covenant_vanguard',
    name: 'COVENANT VANGUARD',
    color: '#34d399',
    groups: [['hlm_wanderer_hood'], ['arm_ashen_brigandine'], ['clk_horizon_mantle']],
    pairLabel: 'Wanderer Hood + Ashen Brigandine + Horizon Mantle',
    desc: 'Classic Covenant Set: +22% All DMG, +25% Gold & XP Gain, +10% Armor DR & +30% Mastery XP!',
    bonusStats: { swordDmg: 0.22, skillPower: 0.22, goldGain: 0.25, xpGain: 0.25, damageReduce: 0.1 },
  },
  {
    id: 'astral_citadel',
    name: 'ASTRAL CITADEL',
    color: '#f5b942',
    groups: [['arm_sovereign_aegis'], ['clk_starlight_wings']],
    pairLabel: 'Sovereign Aegis + Starlight Seraph Mantle',
    desc: 'Perfect Parries fire 4 homing starlight bolts · +30% Parry Window & +20 Room Shield.',
    bonusStats: { parryWindow: 0.3, roomShield: 20, damageReduce: 0.08 },
  },
];

export function getActiveResonances(equipped: Record<GearSlot, string>): GearResonanceDef[] {
  const eqSet = new Set(Object.values(equipped));
  return GEAR_RESONANCES.filter((res) => res.groups.every((group) => group.some((id) => eqSet.has(id))));
}
