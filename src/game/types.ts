export type SkillId = 'chrono' | 'blink' | 'vortex' | 'solar' | 'cryo' | 'clone';
export type PassiveId = 'blademaster' | 'chronomancer' | 'elementalist' | 'vanguard';
export type ElementType = 'physical' | 'chrono' | 'lightning' | 'void' | 'solar' | 'cryo';
export type RoomKind = 'combat' | 'elite' | 'relic' | 'forge' | 'fountain' | 'boss';
export type EnemyKind =
  | 'wisp'
  | 'stalker'
  | 'juggernaut'
  | 'pyro'
  | 'frost'
  | 'bomber'
  | 'sentinel'
  | 'boss_verdant'
  | 'boss_pyroclast'
  | 'boss_aeternus';

export type EliteAffix = 'voltaic' | 'vampiric' | 'frostbound' | 'temporal' | 'splitter';

export type FusionId =
  | 'supernova_quasar'
  | 'superconduct_shatter'
  | 'judgment_cut_end'
  | 'thermal_meltdown'
  | 'event_horizon'
  | 'dual_resonance';

export interface SkillEvolution {
  id: string;
  skill: SkillId;
  name: string;
  desc: string;
  cost: number;
}

export interface SkillDef {
  id: SkillId;
  name: string;
  hotkey: string;
  altKey: string;
  element: ElementType;
  cooldown: number;
  manaCost: number;
  color: string;
  accent: string;
  shortDesc: string;
  evolutions: SkillEvolution[];
}

export interface FusionDef {
  id: FusionId;
  name: string;
  pair: [SkillId, SkillId] | [SkillId, 'any'];
  color: string;
  desc: string;
  damageMult: number;
}

export interface RelicDef {
  id: string;
  name: string;
  rarity: 'rare' | 'epic' | 'mythic';
  color: string;
  desc: string;
}

export interface BiomeDef {
  id: number;
  name: string;
  subtitle: string;
  floorA: string;
  floorB: string;
  floorAccent: string;
  wallTop: string;
  wallFace: string;
  wallTrim: string;
  hazardColor: string;
  hazardGlow: string;
  ambientLight: string;
  torchColor: string;
  particleColor: string;
  bossKind: EnemyKind;
  bossName: string;
  bossTitle: string;
}

export interface MetaBlessingDef {
  id: 'vitality' | 'flow' | 'edge' | 'fortune';
  name: string;
  desc: string;
  maxRank: number;
  baseCost: number;
}

export interface MetaSave {
  shards: number;
  bestFloor: number;
  bestScore: number;
  bossesSlain: number;
  fusionsTriggered: number;
  runsPlayed: number;
  blessings: Record<MetaBlessingDef['id'], number>;
}

export interface StatusEffects {
  burn: number;
  burnDps: number;
  shock: number;
  freeze: number;
  temporal: number;
  voidMark: number;
  stun: number;
}

export interface ScarfNode {
  x: number;
  y: number;
}

export interface Player {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  facingX: number;
  facingY: number;
  aimAngle: number;
  hp: number;
  maxHp: number;
  shield: number;
  mana: number;
  maxMana: number;
  level: number;
  xp: number;
  xpNext: number;
  gold: number;
  skillPoints: number;
  weaponTier: number;
  comboStep: number;
  comboResetTimer: number;
  attackCooldown: number;
  dashTimer: number;
  dashCooldown: number;
  dashVx: number;
  dashVy: number;
  invulnTimer: number;
  parryTimer: number;
  parryCooldown: number;
  parryRiposteTimer: number;
  hurtFlash: number;
  walkCycle: number;
  phoenixUsed: boolean;
  scarf: ScarfNode[];
  cooldowns: Record<SkillId, number>;
  evolutions: Record<string, boolean>;
  passives: Record<PassiveId, number>;
  relics: string[];
  solarBladesTimer: number;
  solarBladesAngle: number;
  solarBladeCount: number;
}

export interface Enemy {
  id: number;
  kind: EnemyKind;
  name: string;
  isBoss: boolean;
  isElite: boolean;
  affix?: EliteAffix;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  hp: number;
  maxHp: number;
  speed: number;
  damage: number;
  xpValue: number;
  goldValue: number;
  aiTimer: number;
  aiState: 'chase' | 'windup' | 'attack' | 'recover' | 'teleport' | 'charge';
  phase: number;
  aimAngle: number;
  telegraphTimer: number;
  telegraphMax: number;
  telegraphX: number;
  telegraphY: number;
  telegraphRadius: number;
  telegraphKind: 'circle' | 'line' | 'cone' | 'ring';
  hurtFlash: number;
  animTimer: number;
  status: StatusEffects;
  judgmentTimer: number;
  judgmentDamage: number;
  facingLeft: boolean;
}

export interface Projectile {
  id: number;
  fromPlayer: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  damage: number;
  color: string;
  coreColor: string;
  element: ElementType;
  life: number;
  pierce: number;
  homing: boolean;
  splitOnEnd?: boolean;
  frozenInChrono?: boolean;
  reflected?: boolean;
}

export interface SkillZone {
  id: number;
  kind: 'chrono' | 'vortex' | 'solar' | 'quasar' | 'glacial_spire' | 'pyro_telegraph';
  x: number;
  y: number;
  r: number;
  life: number;
  maxLife: number;
  tickTimer: number;
  damage: number;
  fused: boolean;
  ownerClone?: boolean;
}

export interface ShadowClone {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  attackTimer: number;
  facingLeft: boolean;
  walkCycle: number;
  scarf: ScarfNode[];
}

export interface SlashArc {
  x: number;
  y: number;
  angle: number;
  radius: number;
  span: number;
  color: string;
  life: number;
  maxLife: number;
  thickness: number;
}

export interface LightningBolt {
  points: { x: number; y: number }[];
  color: string;
  life: number;
  maxLife: number;
  width: number;
}

export interface ShockwaveRing {
  x: number;
  y: number;
  r: number;
  maxR: number;
  color: string;
  life: number;
  maxLife: number;
  lineWidth: number;
}

export interface Afterimage {
  x: number;
  y: number;
  facingLeft: boolean;
  color: string;
  life: number;
  maxLife: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
  glow: boolean;
  gravity?: number;
}

export interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  scale: number;
  life: number;
  maxLife: number;
}

export interface DestructibleProp {
  id: number;
  kind: 'crate' | 'urn' | 'barrel';
  x: number;
  y: number;
  r: number;
  hp: number;
  maxHp: number;
  hurtFlash: number;
}

export interface Pickup {
  id: number;
  kind: 'hp' | 'mana' | 'gold' | 'shard' | 'chest';
  x: number;
  y: number;
  vx: number;
  vy: number;
  value: number;
  bob: number;
}

export interface Portal {
  id: string;
  x: number;
  y: number;
  r: number;
  nextRoom: RoomKind;
  label: string;
  sublabel: string;
  color: string;
  nextFloor: boolean;
}

export interface WallRect {
  x: number;
  y: number;
  w: number;
  h: number;
  kind: 'wall' | 'pillar' | 'hazard';
}

export interface TorchProp {
  x: number;
  y: number;
  phase: number;
}

export interface ChoiceOption {
  id: string;
  title: string;
  subtitle: string;
  tag: string;
  color: string;
  apply: () => void;
}

export interface ActiveChoiceModal {
  title: string;
  subtitle: string;
  options: ChoiceOption[];
}

export interface InputState {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
  attack: boolean;
  mouseX: number; // world-normalized canvas x (0..480)
  mouseY: number; // world-normalized canvas y (0..270)
  moveJoyX: number;
  moveJoyY: number;
}

export interface GameSnapshot {
  mode: 'title' | 'playing' | 'gameover' | 'victory';
  paused: boolean;
  floor: number;
  roomIndex: number;
  roomsPerFloor: number;
  roomKind: RoomKind;
  roomCleared: boolean;
  biome: BiomeDef;
  score: number;
  kills: number;
  fusionsCount: number;
  parriesCount: number;
  comboCount: number;
  comboRank: string;
  comboTimer: number;
  elapsedSec: number;
  boss: { name: string; title: string; hp: number; maxHp: number; phase: number } | null;
  fusionBanner: { name: string; desc: string; color: string; timer: number } | null;
  lastSkillCast: { id: SkillId; timer: number } | null;
  nearPortal: Portal | null;
  pendingModal: ActiveChoiceModal | null;
  shardsEarnedThisRun: number;
}
