import { sound } from './audio';
import {
  DYE_MAP,
  GEAR_CATALOG,
  GEAR_MAP,
  GEAR_RESONANCES,
  MASTERY_XP_THRESHOLDS,
  MAX_MASTERY_RANK,
  STARTER_LOADOUT,
  getActiveResonances,
  getHoneGoldCost,
  getMasteryRank,
  type DyeId,
  type GearResonanceDef,
  type GearSlot,
  type OriginId,
} from './armory';
import { CUTSCENES, type CutsceneChoice, type CutsceneScript } from './story';
import {
  OPEN_REGION_MAP,
  OPEN_SPAWN_X,
  OPEN_SPAWN_Y,
  OPEN_WORLD_CAMPS,
  OPEN_WORLD_H,
  OPEN_WORLD_REGIONS,
  OPEN_WORLD_W,
  getRegionAt,
  type OpenRegionId,
} from './openWorld';
import {
  BIOMES,
  CANVAS_H,
  CANVAS_W,
  CURSED_PACTS,
  DIFFICULTY_MAP,
  FUSIONS,
  LORE_WHISPERS,
  META_BLESSINGS,
  PASSIVES,
  RELICS,
  SKILL_MAP,
  SKILLS,
  TILE,
  WORLD_H,
  WORLD_W,
  comboRankFromCount,
  getFusionPartner,
  loadMeta,
  saveMeta,
} from './catalogs';
import type {
  ActiveChoiceModal,
  Afterimage,
  BiomeDef,
  ChoiceOption,
  CursedPactDef,
  DestructibleProp,
  DifficultyDef,
  DifficultyId,
  ElementType,
  EliteAffix,
  Enemy,
  EnemyKind,
  FloatingText,
  FloorDecal,
  FusionDef,
  GameSnapshot,
  InputState,
  LightningBolt,
  MetaBlessingDef,
  MetaSave,
  Particle,
  PassiveId,
  PendingSpawn,
  Pickup,
  Player,
  Portal,
  Projectile,
  RoomKind,
  ShadowClone,
  ShockwaveRing,
  ShrineProp,
  SkillId,
  SkillZone,
  SlashArc,
  TorchProp,
  WallRect,
} from './types';

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function dist(ax: number, ay: number, bx: number, by: number): number {
  return Math.hypot(bx - ax, by - ay);
}

function angleDiff(a: number, b: number): number {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

function pointToSegmentDist(px: number, py: number, x1: number, y1: number, x2: number, y2: number): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 0.0001) return Math.hypot(px - x1, py - y1);
  const t = clamp(((px - x1) * dx + (py - y1) * dy) / lenSq, 0, 1);
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

export class GameEngine {
  public mode: 'title' | 'playing' | 'gameover' | 'victory' = 'title';
  public openWorld = false;
  public worldW = WORLD_W;
  public worldH = WORLD_H;
  public currentRegionId: OpenRegionId = 'sanctum';
  public bossesDefeatedInWorld: Record<string, boolean> = {};
  public paused = false;
  public meta: MetaSave = loadMeta();
  public difficulty: DifficultyId = this.meta.difficulty;
  public player!: Player;
  public floor = 1;
  public roomIndex = 1;
  public readonly roomsPerFloor = 5;
  public roomKind: RoomKind = 'combat';
  public roomCleared = false;
  public wave = 1;
  public totalWaves = 1;
  public score = 0;
  public kills = 0;
  public fusionsCount = 0;
  public parriesCount = 0;
  public shardsEarnedThisRun = 0;
  public elapsedSec = 0;

  public comboCount = 0;
  public comboTimer = 0;

  public camX = WORLD_W / 2 - CANVAS_W / 2;
  public camY = WORLD_H / 2 - CANVAS_H / 2;
  public shakeTime = 0;
  public shakeIntensity = 0;
  public hitStop = 0;
  public screenFlash = 0;
  public screenFlashColor = '#ffffff';
  public time = 0;

  public walls: WallRect[] = [];
  public torches: TorchProp[] = [];
  public decals: FloorDecal[] = [];
  public shrines: ShrineProp[] = [];
  public props: DestructibleProp[] = [];
  public enemies: Enemy[] = [];
  public pendingSpawns: PendingSpawn[] = [];
  public projectiles: Projectile[] = [];
  public zones: SkillZone[] = [];
  public clones: ShadowClone[] = [];
  public slashes: SlashArc[] = [];
  public bolts: LightningBolt[] = [];
  public rings: ShockwaveRing[] = [];
  public afterimages: Afterimage[] = [];
  public particles: Particle[] = [];
  public texts: FloatingText[] = [];
  public pickups: Pickup[] = [];
  public portals: Portal[] = [];

  public fusionBanner: { name: string; desc: string; color: string; timer: number } | null = null;
  public loreToast: { title: string; text: string; timer: number } | null = null;
  public lastSkillCast: { id: SkillId; x: number; y: number; timer: number } | null = null;
  public pendingModal: ActiveChoiceModal | null = null;
  public activeCutscene: CutsceneScript | null = null;
  public roomTitleBanner: { title: string; subtitle: string; timer: number } | null = null;

  public input: InputState = {
    up: false,
    down: false,
    left: false,
    right: false,
    attack: false,
    sprint: false,
    camYaw: 0,
    mouseX: CANVAS_W * 0.65,
    mouseY: CANVAS_H * 0.5,
    moveJoyX: 0,
    moveJoyY: 0,
  };

  private nextId = 1;
  private bloodTrialActive = false;
  private loreIndex = 0;
  private openBossIntroPlayed = new Set<string>();
  private lastStepHalfCycle = 0;
  private onUiChange?: () => void;

  constructor(onUiChange?: () => void) {
    this.onUiChange = onUiChange;
    this.initPlayer();
    this.buildRoom('combat', false);
  }

  public get biome(): BiomeDef {
    if (this.openWorld) {
      const reg = OPEN_REGION_MAP[this.currentRegionId] ?? OPEN_WORLD_REGIONS[0];
      return BIOMES[reg.biomeIndex];
    }
    return BIOMES[(this.floor - 1) % BIOMES.length];
  }

  public get diff(): DifficultyDef {
    return DIFFICULTY_MAP[this.difficulty];
  }

  public setDifficulty(id: DifficultyId): void {
    this.difficulty = id;
    this.meta.difficulty = id;
    saveMeta(this.meta);
    this.emitUi();
  }

  private emitUi(): void {
    this.onUiChange?.();
  }

  public initPlayer(): void {
    const b = this.meta.blessings;
    const maxHp = 100 + b.vitality * 15;
    const maxMana = 80 + b.flow * 12;
    const maxFlasks = 2 + b.flask;
    const px = this.openWorld ? OPEN_SPAWN_X : WORLD_W * 0.5;
    const py = this.openWorld ? OPEN_SPAWN_Y : WORLD_H - 94;

    const unlockedSkills: Record<SkillId, boolean> = {
      chrono: true,
      blink: true,
      vortex: b.grimoire >= 1,
      solar: b.grimoire >= 2,
      cryo: false,
      clone: false,
    };

    const starterOwned = [...new Set([...Object.values(STARTER_LOADOUT), ...this.meta.unlockedArmory])];
    const safeCosmetic: Record<GearSlot, string | null> = {
      weapon: this.meta.cosmeticEquipped.weapon && starterOwned.includes(this.meta.cosmeticEquipped.weapon) ? this.meta.cosmeticEquipped.weapon : null,
      helm: this.meta.cosmeticEquipped.helm && starterOwned.includes(this.meta.cosmeticEquipped.helm) ? this.meta.cosmeticEquipped.helm : null,
      armor: this.meta.cosmeticEquipped.armor && starterOwned.includes(this.meta.cosmeticEquipped.armor) ? this.meta.cosmeticEquipped.armor : null,
      cloak: this.meta.cosmeticEquipped.cloak && starterOwned.includes(this.meta.cosmeticEquipped.cloak) ? this.meta.cosmeticEquipped.cloak : null,
    };

    this.player = {
      x: px,
      y: py,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      r: 7,
      facingX: 0,
      facingY: -1,
      aimAngle: -Math.PI / 2,
      hp: maxHp,
      maxHp,
      shield: 0,
      mana: maxMana,
      maxMana,
      stamina: 100,
      maxStamina: 100,
      gliding: false,
      sprinting: false,
      flurryTimer: 0,
      lockTargetId: null,
      flasks: maxFlasks,
      maxFlasks,
      flaskCooldown: 0,
      level: 1,
      xp: 0,
      xpNext: 75,
      gold: 30,
      skillPoints: b.fortune >= 2 ? 1 : 0,
      weaponTier: 1,
      origin: null,
      equipped: { ...STARTER_LOADOUT },
      cosmeticEquipped: safeCosmetic,
      hiddenSlots: { ...this.meta.hiddenSlots },
      ownedGear: starterOwned,
      dye: 'astral_cyan',
      gearArtCooldown: 0,
      gearArtAnim: 0,
      hitCounter: 0,
      dashBuffTimer: 0,
      shieldRegenTimer: 0,
      comboStep: 0,
      comboResetTimer: 0,
      attackCooldown: 0,
      attackSwingTimer: 0,
      attackSwingDir: 1,
      dashTimer: 0,
      dashCooldown: 0,
      dashVx: 0,
      dashVy: 0,
      invulnTimer: 0,
      parryTimer: 0,
      parryCooldown: 0,
      parryRiposteTimer: 0,
      hazardTick: 0,
      hurtFlash: 0,
      walkCycle: 0,
      runBlend: 0,
      landSquash: 0,
      turnBank: 0,
      phoenixUsed: false,
      scarf: Array.from({ length: 10 }, (_, i) => ({ x: px, y: py + i * 3 })),
      scarfB: Array.from({ length: 8 }, (_, i) => ({ x: px + 2, y: py + i * 3 })),
      unlockedSkills,
      cooldowns: { chrono: 0, blink: 0, vortex: 0, solar: 0, cryo: 0, clone: 0 },
      evolutions: {},
      passives: { blademaster: 0, chronomancer: 0, elementalist: 0, vanguard: 0 },
      relics: [],
      pacts: [],
      solarBladesTimer: 0,
      solarBladesAngle: 0,
      solarBladeCount: 3,
    };

    // Apply starter gear / mastery maxHp & maxMana bonuses cleanly
    const gs = this.getGearStats();
    if (gs.maxHp > 0) {
      this.player.maxHp += gs.maxHp;
      this.player.hp = this.player.maxHp;
    }
    if (gs.maxMana > 0) {
      this.player.maxMana += gs.maxMana;
      this.player.mana = this.player.maxMana;
    }
  }

  public startNewRun(skipPrologue = false): void {
    this.openWorld = false;
    this.worldW = WORLD_W;
    this.worldH = WORLD_H;
    this.mode = 'playing';
    this.paused = false;
    this.floor = 1;
    this.roomIndex = 1;
    this.score = 0;
    this.kills = 0;
    this.fusionsCount = 0;
    this.parriesCount = 0;
    this.shardsEarnedThisRun = 0;
    this.elapsedSec = 0;
    this.comboCount = 0;
    this.comboTimer = 0;
    this.pendingModal = null;
    this.activeCutscene = null;
    this.fusionBanner = null;
    this.loreToast = null;
    this.lastSkillCast = null;
    this.bloodTrialActive = false;
    this.meta.runsPlayed += 1;
    saveMeta(this.meta);
    this.initPlayer();
    this.buildRoom('combat', true);
    if (!skipPrologue) {
      this.playCutscene('prologue');
    }
    sound.setBossMode(false);
    sound.play('portal');
    this.emitUi();
  }

  /**
   * Launch seamless Free-Roam Zelda Open World (2400x2400 across 4 interconnected regions,
   * patrolling enemy camps, shrines, bazaar, healing spring, and all 3 Colossal World Bosses!).
   */
  public startOpenWorld(skipPrologue = false): void {
    this.openWorld = true;
    this.worldW = OPEN_WORLD_W;
    this.worldH = OPEN_WORLD_H;
    this.currentRegionId = 'sanctum';
    this.bossesDefeatedInWorld = {};
    this.openBossIntroPlayed.clear();
    this.mode = 'playing';
    this.paused = false;
    this.floor = 1;
    this.roomIndex = 1;
    this.score = 0;
    this.kills = 0;
    this.fusionsCount = 0;
    this.parriesCount = 0;
    this.shardsEarnedThisRun = 0;
    this.elapsedSec = 0;
    this.comboCount = 0;
    this.comboTimer = 0;
    this.pendingModal = null;
    this.activeCutscene = null;
    this.fusionBanner = null;
    this.loreToast = null;
    this.lastSkillCast = null;
    this.bloodTrialActive = false;
    this.meta.runsPlayed += 1;
    saveMeta(this.meta);
    this.initPlayer();
    this.buildOpenWorld();
    if (!skipPrologue) {
      this.playCutscene('prologue');
    }
    sound.setBossMode(false);
    sound.play('portal');
    this.emitUi();
  }

  public buildOpenWorld(): void {
    this.openWorld = true;
    this.worldW = OPEN_WORLD_W;
    this.worldH = OPEN_WORLD_H;
    this.roomKind = 'combat';
    this.roomCleared = false;
    this.wave = 1;
    this.totalWaves = 1;
    this.enemies = [];
    this.pendingSpawns = [];
    this.projectiles = [];
    this.zones = [];
    this.clones = [];
    this.slashes = [];
    this.bolts = [];
    this.rings = [];
    this.afterimages = [];
    this.pickups = [];
    this.portals = [];
    this.props = [];
    this.decals = [];
    this.shrines = [];
    this.walls = [];
    this.torches = [];

    const edge = 36;
    this.walls.push(
      { x: 0, y: 0, w: OPEN_WORLD_W, h: edge, kind: 'wall' },
      { x: 0, y: OPEN_WORLD_H - edge, w: OPEN_WORLD_W, h: edge, kind: 'wall' },
      { x: 0, y: 0, w: edge, h: OPEN_WORLD_H, kind: 'wall' },
      { x: OPEN_WORLD_W - edge, y: 0, w: edge, h: OPEN_WORLD_H, kind: 'wall' }
    );

    // Sculpted Romanesque Corner Monolith Pillars framing the Sunken Emerald Sanctum courtyard (wide open sightline!)
    const sanctumPillars: [number, number][] = [
      [960, 1450],
      [1408, 1450],
      [960, 1140],
      [1408, 1140],
      [960, 880],
      [1408, 880],
      // Northern Sky-Bridge Pillars
      [1050, 620],
      [1318, 620],
      [1050, 310],
      [1318, 310],
      // Eastern Ember Forge Pillars
      [1740, 1040],
      [1740, 1340],
      [2120, 1040],
      [2120, 1340],
      // Western Sanctuary Grove Pillars
      [390, 1100],
      [690, 1100],
      [390, 1380],
      [690, 1380],
    ];
    for (const [px, py] of sanctumPillars) {
      this.walls.push({ x: px, y: py, w: 34, h: 34, kind: 'pillar' });
      this.torches.push({ x: px + 17, y: py + 17, phase: (px + py) * 0.03 });
    }

    // Volcanic magma hazards flanking the Obsidian Ember Forge causeway (avoidable by running or paragliding!)
    this.walls.push(
      { x: 1620, y: 1090, w: 96, h: 28, kind: 'hazard' },
      { x: 1620, y: 1310, w: 96, h: 28, kind: 'hazard' },
      { x: 1900, y: 1380, w: 120, h: 30, kind: 'hazard' }
    );

    // Interactive Open-World Shrines across all 4 Regions!
    this.shrines.push(
      // Western Sanctuary Grove: Safe Haven (Merchant Bazaar + Crimson Healing Fountain + Grimoire + Lore)
      { id: 'ow_merchant', kind: 'merchant_stall', x: 520, y: 1185, r: 16, used: false, label: 'RIFT BAZAAR', color: '#f5b942' },
      { id: 'ow_fountain', kind: 'fountain', x: 520, y: 1320, r: 16, used: false, label: 'HEALING SPRING', color: '#34d399' },
      { id: 'ow_grimoire_grove', kind: 'grimoire', x: 625, y: 1255, r: 15, used: false, label: 'ASTRAL GRIMOIRE', color: '#38e8ff' },
      // Central Sunken Sanctum Approach: Lore Monolith & Skill Grimoire
      { id: 'ow_lore_sanctum', kind: 'lore', x: 1090, y: 1495, r: 15, used: false, label: 'SANCTUM MONOLITH', color: '#38e8ff' },
      { id: 'ow_grimoire_sanctum', kind: 'grimoire', x: 1310, y: 1495, r: 15, used: false, label: 'ASTRAL GRIMOIRE', color: '#38e8ff' },
      // Eastern Ember Forge: Anvil & Grimoire
      { id: 'ow_anvil_forge', kind: 'anvil', x: 1715, y: 1150, r: 15, used: false, label: 'EMBER ANVIL', color: '#fb923c' },
      { id: 'ow_grimoire_forge', kind: 'grimoire', x: 1715, y: 1295, r: 15, used: false, label: 'ASTRAL GRIMOIRE', color: '#38e8ff' },
      // Northern Astral Citadel: Blood Altar & Lore Monolith
      { id: 'ow_altar_citadel', kind: 'blood_altar', x: 1105, y: 695, r: 15, used: false, label: 'CURSED ALTAR', color: '#f43f5e' },
      { id: 'ow_lore_citadel', kind: 'lore', x: 1295, y: 695, r: 15, used: false, label: 'CITADEL MONOLITH', color: '#f5b942' }
    );

    // Spawn Destructible Crates, Mana Urns & Explosive Kegs around the ruins
    const propSpots: [number, number, DestructibleProp['kind']][] = [
      [1055, 1380, 'urn'],
      [1345, 1380, 'crate'],
      [1065, 1210, 'barrel'],
      [1335, 1210, 'urn'],
      [650, 1170, 'crate'],
      [1790, 1180, 'barrel'],
      [1825, 1265, 'urn'],
      [1135, 595, 'urn'],
      [1265, 595, 'crate'],
    ];
    for (const [px, py, pKind] of propSpots) {
      this.props.push({ id: this.nextId++, kind: pKind, x: px, y: py, r: 8, hp: 20, maxHp: 20, hurtFlash: 0 });
    }

    // Spawn All 3 Colossal World Bosses in their Respective Open-World Sanctuaries!
    for (const reg of OPEN_WORLD_REGIONS) {
      if (reg.bossKind && reg.bossX !== undefined && reg.bossY !== undefined) {
        const prevFloor = this.floor;
        this.floor = reg.biomeIndex + 1;
        const boss = this.spawnEnemy(reg.bossKind, reg.bossX, reg.bossY, false);
        boss.homeX = reg.bossX;
        boss.homeY = reg.bossY;
        boss.aggroRadius = 290;
        boss.engaged = false;
        // Face South toward approaching Kaelen!
        boss.aimAngle = Math.PI * 0.5;
        this.floor = prevFloor;
      }
    }

    // Spawn Roaming Patrol Camps across the Open World
    for (const camp of OPEN_WORLD_CAMPS) {
      for (const spec of camp.enemies) {
        const mob = this.spawnEnemy(spec.kind, camp.x + spec.dx, camp.y + spec.dy, Boolean(spec.isElite));
        mob.homeX = camp.x + spec.dx;
        mob.homeY = camp.y + spec.dy;
        mob.aggroRadius = 185;
        mob.engaged = false;
      }
    }

    // Position Kaelen on the Southern Sunken Sanctum Promenade facing straight North toward the Verdant Colossus!
    this.player.x = OPEN_SPAWN_X;
    this.player.y = OPEN_SPAWN_Y;
    this.player.z = 0;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.facingX = 0;
    this.player.facingY = -1;
    this.player.aimAngle = -Math.PI * 0.5;
    this.input.camYaw = 0;
    for (let i = 0; i < this.player.scarf.length; i++) {
      this.player.scarf[i] = { x: this.player.x, y: this.player.y + i * 2.5 };
    }
    for (let i = 0; i < this.player.scarfB.length; i++) {
      this.player.scarfB[i] = { x: this.player.x + 2, y: this.player.y + i * 2.5 };
    }

    const gStats = this.getGearStats();
    if (gStats.roomShield > 0) {
      this.player.shield = Math.min(this.player.maxHp * 0.65, Math.max(this.player.shield, gStats.roomShield));
    }

    const startReg = OPEN_REGION_MAP.sanctum;
    this.currentRegionId = 'sanctum';
    this.roomTitleBanner = {
      title: startReg.name,
      subtitle: 'FREE-ROAM OPEN WORLD · PRESS [M] FOR WORLD MAP',
      timer: 4.0,
    };
  }

  public fastTravel(regionId: OpenRegionId): boolean {
    if (!this.openWorld) return false;
    const reg = OPEN_REGION_MAP[regionId];
    if (!reg) return false;
    this.player.x = reg.waypointX;
    this.player.y = reg.waypointY;
    this.player.z = 12;
    this.player.vz = 0;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.gliding = false;
    this.player.facingX = 0;
    this.player.facingY = -1;
    this.player.aimAngle = -Math.PI * 0.5;
    this.currentRegionId = regionId;
    this.floor = reg.biomeIndex + 1;
    this.spawnRing(reg.waypointX, reg.waypointY, 80, reg.color, 0.45, 3.5);
    this.burstParticles(reg.waypointX, reg.waypointY, 26, reg.color, 130);
    this.roomTitleBanner = { title: reg.name, subtitle: reg.subtitle, timer: 3.4 };
    sound.play('portal');
    this.emitUi();
    return true;
  }

  /**
   * Jump directly into any Act Warden's Story Cutscene + Live 3D Boss Encounter
   * (Verdant Colossus = 0, Pyroclast = 1, Aeternus = 2), equipping Kaelen cleanly if starting from Title!
   */
  public enterBossChallenge(actIndex: 0 | 1 | 2): void {
    if (this.openWorld) {
      // In Open World mode, warp straight to that Boss's Sanctuary!
      const targetReg: OpenRegionId = actIndex === 0 ? 'sanctum' : actIndex === 1 ? 'forge' : 'citadel';
      const reg = OPEN_REGION_MAP[targetReg];
      this.fastTravel(targetReg);
      // Respawn the boss if previously defeated so players can always re-challenge!
      if (reg.bossKind && !this.enemies.some((e) => e.kind === reg.bossKind)) {
        const b = this.spawnEnemy(reg.bossKind, reg.bossX ?? reg.cx, reg.bossY ?? reg.cy, false);
        b.homeX = b.x;
        b.homeY = b.y;
        b.aggroRadius = 290;
        b.engaged = true;
      }
      this.player.hp = this.player.maxHp;
      this.player.mana = this.player.maxMana;
      this.player.stamina = this.player.maxStamina;
      this.player.flasks = this.player.maxFlasks;
      const csId = actIndex === 0 ? 'act1_boss' : actIndex === 1 ? 'act2_boss' : 'act3_boss';
      this.openBossIntroPlayed.add(reg.bossKind ?? '');
      this.playCutscene(csId);
      sound.setBossMode(true);
      this.emitUi();
      return;
    }

    if (this.mode !== 'playing') {
      this.startNewRun(true);
    }
    this.floor = actIndex + 1;
    this.roomIndex = this.roomsPerFloor - 1;
    this.pendingModal = null;
    this.paused = false;
    // Ensure Kaelen is combat-ready for an epic boss duel
    this.player.hp = this.player.maxHp;
    this.player.mana = this.player.maxMana;
    this.player.stamina = this.player.maxStamina;
    this.player.flasks = this.player.maxFlasks;
    this.buildRoom('boss', true);
    this.emitUi();
  }

  // ===================== CUSTOM ARMOURY & STORY CUTSCENES =====================
  public playCutscene(id: CutsceneScript['id']): void {
    this.activeCutscene = CUTSCENES[id];
    if (!this.meta.cutscenesSeen.includes(id)) {
      this.meta.cutscenesSeen.push(id);
      saveMeta(this.meta);
    }
    sound.play('whisper');
    this.emitUi();
  }

  public resolveCutsceneChoice(choice: CutsceneChoice): void {
    const p = this.player;
    if (choice.effect === 'origin' && choice.originId) {
      this.applyOrigin(choice.originId);
    } else if (choice.effect === 'ward_shield') {
      p.shield += 38;
      if (this.floor >= 3) p.flasks = Math.min(p.maxFlasks, p.flasks + 1);
      this.addFloatingText(p.x, p.y - 20, '+38 RUNIC WARD', '#38e8ff', 1.15);
    } else if (choice.effect === 'boss_fury') {
      p.mana = Math.min(p.maxMana, p.mana + 30);
      p.parryRiposteTimer = 4.0;
      this.addFloatingText(p.x, p.y - 20, 'CRIT RIPOSTE READY!', '#fde047', 1.15);
    } else if (choice.effect === 'furnace_mana') {
      p.mana = p.maxMana;
      p.shield += 25;
      this.addFloatingText(p.x, p.y - 20, 'FURNACE INFUSION!', '#fb923c', 1.15);
    } else if (choice.effect === 'poise_break') {
      p.mana = p.maxMana;
      p.parryRiposteTimer = 3.5;
      const boss = this.enemies.find((e) => e.isBoss);
      if (boss && boss.maxPoise > 0) {
        boss.poise = Math.max(10, Math.round(boss.poise * 0.65));
      }
      this.addFloatingText(p.x, p.y - 20, 'WEAKNESS EXPOSED!', '#fde047', 1.15);
    }
    this.activeCutscene = null;
    sound.play('portal');
    this.emitUi();
  }

  public applyOrigin(originId: OriginId): void {
    const p = this.player;
    p.origin = originId;
    if (originId === 'oath_vengeance') {
      p.gold += 20;
      p.dye = 'crimson_oath';
    } else if (originId === 'oath_ward') {
      p.maxHp += 25;
      p.hp += 25;
      p.maxFlasks += 1;
      p.flasks += 1;
      p.dye = 'emerald_rift';
    } else if (originId === 'oath_horology') {
      p.maxMana += 20;
      p.mana += 20;
      p.skillPoints += 1;
      p.dye = 'astral_cyan';
    }
  }

  public getGearMasteryXp(gearId: string): number {
    return this.meta.gearMastery[gearId] ?? 0;
  }

  public getGearMasteryRank(gearId: string): number {
    return getMasteryRank(this.getGearMasteryXp(gearId));
  }

  public hasMastery(gearId: string, minRank: number): boolean {
    return this.getGearMasteryRank(gearId) >= minRank;
  }

  public hasEquipped(gearId: string): boolean {
    const eq = this.player.equipped;
    return eq.weapon === gearId || eq.helm === gearId || eq.armor === gearId || eq.cloak === gearId;
  }

  public getActiveResonances(): GearResonanceDef[] {
    return getActiveResonances(this.player.equipped);
  }

  public hasResonance(id: GearResonanceDef['id']): boolean {
    return this.getActiveResonances().some((r) => r.id === id);
  }

  public getVisualLoadout(): { equipped: Record<GearSlot, string>; hidden: Record<GearSlot, boolean> } {
    const p = this.player;
    return {
      equipped: {
        weapon: p.cosmeticEquipped.weapon ?? p.equipped.weapon,
        helm: p.cosmeticEquipped.helm ?? p.equipped.helm,
        armor: p.cosmeticEquipped.armor ?? p.equipped.armor,
        cloak: p.cosmeticEquipped.cloak ?? p.equipped.cloak,
      },
      hidden: { ...p.hiddenSlots },
    };
  }

  public setCosmeticGear(slot: GearSlot, gearId: string | null): boolean {
    if (gearId !== null) {
      const item = GEAR_MAP[gearId];
      if (!item || item.slot !== slot || !this.player.ownedGear.includes(gearId)) return false;
    }
    this.player.cosmeticEquipped[slot] = gearId;
    this.meta.cosmeticEquipped[slot] = gearId;
    if (gearId !== null) {
      this.player.hiddenSlots[slot] = false;
      this.meta.hiddenSlots[slot] = false;
    }
    saveMeta(this.meta);
    sound.play('click');
    this.emitUi();
    return true;
  }

  public toggleHideSlot(slot: GearSlot): boolean {
    const next = !this.player.hiddenSlots[slot];
    this.player.hiddenSlots[slot] = next;
    this.meta.hiddenSlots[slot] = next;
    saveMeta(this.meta);
    sound.play('click');
    this.emitUi();
    return next;
  }

  public getGearStats() {
    const sum = {
      swordDmg: 0,
      skillPower: 0,
      maxHp: 0,
      maxMana: 0,
      damageReduce: 0,
      critChance: 0,
      critDamage: 0,
      cdr: 0,
      manaRegen: 0,
      attackSpeed: 0,
      reachMult: 0,
      poiseMult: 0,
      moveSpeed: 0,
      dashCdr: 0,
      parryWindow: 0,
      flaskPower: 0,
      goldGain: 0,
      xpGain: 0,
      roomShield: 0,
      lifestealOnCrit: 0,
      thornsDmg: 0,
      manaOnHit: 0,
    };
    const addStats = (s?: Partial<typeof sum>) => {
      if (!s) return;
      for (const [k, v] of Object.entries(s)) {
        if (typeof v === 'number' && k in sum) {
          (sum as Record<string, number>)[k] += v;
        }
      }
    };

    for (const slot of ['weapon', 'helm', 'armor', 'cloak'] as GearSlot[]) {
      const item = GEAR_MAP[this.player.equipped[slot]];
      if (!item) continue;
      addStats(item.stats);
      const rank = this.getGearMasteryRank(item.id);
      for (const tech of item.masteries) {
        if (rank >= tech.rank && tech.bonusStats) {
          addStats(tech.bonusStats);
        }
      }
    }

    for (const res of this.getActiveResonances()) {
      addStats(res.bonusStats);
    }

    return sum;
  }

  private applyGearStatDeltas(prev: { maxHp: number; maxMana: number }): void {
    const next = this.getGearStats();
    const deltaHp = next.maxHp - prev.maxHp;
    if (deltaHp !== 0) {
      this.player.maxHp = Math.max(45, this.player.maxHp + deltaHp);
      this.player.hp = clamp(this.player.hp + Math.max(0, deltaHp), 1, this.player.maxHp);
    }
    const deltaMp = next.maxMana - prev.maxMana;
    if (deltaMp !== 0) {
      this.player.maxMana = Math.max(40, this.player.maxMana + deltaMp);
      this.player.mana = clamp(this.player.mana + Math.max(0, deltaMp), 0, this.player.maxMana);
    }
  }

  public gainEquippedMasteryXp(amount: number): void {
    if (amount <= 0) return;
    const mult = this.hasResonance('covenant_vanguard') ? 1.3 : 1.0;
    const gain = Math.max(1, Math.round(amount * mult));
    const prev = this.getGearStats();
    let rankedUp = false;
    for (const slot of ['weapon', 'helm', 'armor', 'cloak'] as GearSlot[]) {
      const id = this.player.equipped[slot];
      const item = GEAR_MAP[id];
      if (!item) continue;
      const beforeRank = this.getGearMasteryRank(id);
      if (beforeRank >= MAX_MASTERY_RANK) continue;
      const nextXp = Math.min(MASTERY_XP_THRESHOLDS[MAX_MASTERY_RANK], (this.meta.gearMastery[id] ?? 0) + gain);
      this.meta.gearMastery[id] = nextXp;
      const afterRank = getMasteryRank(nextXp);
      if (afterRank > beforeRank) {
        rankedUp = true;
        const unlocked = item.masteries.find((m) => m.rank === afterRank);
        this.addFloatingText(
          this.player.x,
          this.player.y - 24,
          unlocked ? `HONED R${afterRank}: ${unlocked.name}!` : `${item.name.toUpperCase()} RANK ${afterRank}!`,
          '#fde047',
          1.2
        );
        this.spawnRing(this.player.x, this.player.y, 48, '#fde047', 0.35, 2.5);
        sound.play('levelup');
      }
    }
    if (rankedUp) {
      this.applyGearStatDeltas(prev);
    }
    saveMeta(this.meta);
  }

  public honeGear(gearId: string): boolean {
    const item = GEAR_MAP[gearId];
    if (!item || !this.player.ownedGear.includes(gearId)) return false;
    const curRank = this.getGearMasteryRank(gearId);
    if (curRank >= MAX_MASTERY_RANK) return false;
    const cost = getHoneGoldCost(curRank);
    if (this.player.gold < cost) return false;

    const prev = this.getGearStats();
    this.player.gold -= cost;
    const nextRank = curRank + 1;
    this.meta.gearMastery[gearId] = MASTERY_XP_THRESHOLDS[nextRank];
    saveMeta(this.meta);
    this.applyGearStatDeltas(prev);

    const unlocked = item.masteries.find((m) => m.rank === nextRank);
    this.addFloatingText(
      this.player.x,
      this.player.y - 22,
      unlocked ? `TECHNIQUE HONED: ${unlocked.name}!` : `HONED ${item.name} R${nextRank}!`,
      '#fde047',
      1.2
    );
    sound.play('levelup');
    this.emitUi();
    return true;
  }

  public getActiveDye() {
    return DYE_MAP[this.player.dye] ?? DYE_MAP.astral_cyan;
  }

  public setDye(dyeId: DyeId): void {
    this.player.dye = dyeId;
    sound.play('click');
    this.emitUi();
  }

  public grantGear(gearId: string, permanent = false): boolean {
    const item = GEAR_MAP[gearId];
    if (!item) return false;
    const isNew = !this.player.ownedGear.includes(gearId);
    if (isNew) {
      this.player.ownedGear.push(gearId);
      this.addFloatingText(this.player.x, this.player.y - 22, `ARMOURY: ${item.name} [I]`, item.trimColor, 1.15);
      sound.play('levelup');
    }
    if (permanent && !this.meta.unlockedArmory.includes(gearId)) {
      this.meta.unlockedArmory.push(gearId);
      saveMeta(this.meta);
    }
    this.emitUi();
    return isNew;
  }

  public equipGear(gearId: string): boolean {
    const item = GEAR_MAP[gearId];
    if (!item || !this.player.ownedGear.includes(gearId)) return false;
    const prev = this.getGearStats();
    const prevRes = new Set(this.getActiveResonances().map((r) => r.id));
    this.player.equipped[item.slot] = gearId;
    this.applyGearStatDeltas(prev);

    // Announce newly activated Gear Resonances!
    for (const r of this.getActiveResonances()) {
      if (!prevRes.has(r.id)) {
        this.addFloatingText(this.player.x, this.player.y - 26, `RESONANCE: ${r.name}!`, r.color, 1.25);
        sound.play('levelup');
      }
    }
    sound.play('click');
    this.emitUi();
    return true;
  }

  public buyGear(gearId: string): boolean {
    const item = GEAR_MAP[gearId];
    if (!item || this.player.ownedGear.includes(gearId)) return false;
    if (this.player.gold < item.costGold) return false;
    this.player.gold -= item.costGold;
    this.player.ownedGear.push(gearId);
    this.equipGear(gearId);
    sound.play('buy');
    this.addFloatingText(this.player.x, this.player.y - 20, `FORGED: ${item.name}!`, item.trimColor, 1.15);
    this.emitUi();
    return true;
  }

  public hasRelic(id: string): boolean {
    return this.player.relics.includes(id);
  }

  public hasPact(id: CursedPactDef['id']): boolean {
    return this.player.pacts.includes(id);
  }

  public hasEvo(id: string): boolean {
    return !!this.player.evolutions[id];
  }

  public isSkillUnlocked(id: SkillId): boolean {
    return !!this.player.unlockedSkills[id];
  }

  public getLockedSkills(): SkillId[] {
    return SKILLS.map((s) => s.id).filter((id) => !this.player.unlockedSkills[id]);
  }

  public unlockSkill(id: SkillId): boolean {
    if (this.player.unlockedSkills[id]) return false;
    this.player.unlockedSkills[id] = true;
    const def = SKILL_MAP[id];
    this.addFloatingText(this.player.x, this.player.y - 20, `AWAKENED: ${def.name.toUpperCase()}!`, def.color, 1.2);
    this.spawnRing(this.player.x, this.player.y, 58, def.color, 0.42, 3);
    this.burstParticles(this.player.x, this.player.y, 24, def.color, 140);
    sound.play('levelup');
    this.emitUi();
    return true;
  }

  public acceptPact(id: CursedPactDef['id']): boolean {
    if (this.hasPact(id)) return false;
    this.player.pacts.push(id);
    const def = CURSED_PACTS.find((c) => c.id === id)!;
    if (id === 'blood_oath') {
      this.player.maxHp = Math.max(45, Math.round(this.player.maxHp * 0.75));
      this.player.hp = Math.min(this.player.hp, this.player.maxHp);
    }
    this.addFloatingText(this.player.x, this.player.y - 20, `PACT SEALED: ${def.name}`, def.color, 1.15);
    this.spawnRing(this.player.x, this.player.y, 64, def.color, 0.4, 3);
    this.flash(def.color, 0.22);
    sound.play('boss');
    this.emitUi();
    return true;
  }

  public useFlask(): boolean {
    if (this.mode !== 'playing' || this.paused || this.pendingModal || this.activeCutscene) return false;
    const p = this.player;
    if (p.flasks <= 0 || p.flaskCooldown > 0 || p.hp >= p.maxHp) return false;
    const g = this.getGearStats();
    p.flasks -= 1;
    p.flaskCooldown = 1.0;
    const basePct = this.hasPact('executioner_vow') ? 0.27 : 0.38;
    const amount = Math.round(p.maxHp * basePct * (1 + g.flaskPower));
    p.hp = Math.min(p.maxHp, p.hp + amount);
    p.invulnTimer = Math.max(p.invulnTimer, 0.42);
    this.spawnRing(p.x, p.y, 36, '#4ade80', 0.32, 2.5);
    this.burstParticles(p.x, p.y, 18, '#4ade80', 100);
    this.addFloatingText(p.x, p.y - 16, `FLASK +${amount} HP`, '#4ade80', 1.15);

    // Sanctum Sentinel Plate R5: Unbreakable Bastion (+30 Shield on Flask)
    if (this.hasEquipped('arm_sanctum_plate') && this.hasMastery('arm_sanctum_plate', 5)) {
      p.shield = Math.min(p.maxHp * 0.65, p.shield + 30);
    }

    // Phoenix Sovereign Cape Passive: Solar Updraft (destroys nearby bullets & scorches foes!)
    if (this.hasEquipped('clk_phoenix_cape')) {
      const rad = this.hasResonance('phoenix_furnace') ? 86 : 64;
      this.spawnRing(p.x, p.y, rad, '#fb923c', 0.36, 3.2);
      this.burstParticles(p.x, p.y, 24, '#fb923c', 150);
      this.projectiles = this.projectiles.filter((pr) => pr.fromPlayer || dist(p.x, p.y, pr.x, pr.y) > rad);
      for (const e of [...this.enemies]) {
        if (dist(p.x, p.y, e.x, e.y) <= rad + e.r) {
          e.status.burn = Math.max(e.status.burn, 4.0);
          e.status.burnDps = Math.max(e.status.burnDps, 12 * this.getSkillPower());
          this.damageEnemy(e, 26 * this.getSkillPower(), false, 'solar', 0, 0, { poiseDmg: 14, ignoreShield: true });
        }
      }
      if (this.hasMastery('clk_phoenix_cape', 3) || this.hasResonance('phoenix_furnace')) {
        p.mana = Math.min(p.maxMana, p.mana + 30);
        for (const id of Object.keys(p.cooldowns) as SkillId[]) {
          p.cooldowns[id] = Math.max(0, p.cooldowns[id] - 2.0);
        }
      }
    } else if (this.hasResonance('phoenix_furnace')) {
      p.mana = Math.min(p.maxMana, p.mana + 30);
    }

    sound.play('flask');
    this.emitUi();
    return true;
  }

  public getCooldownScale(): number {
    const p = this.player;
    const g = this.getGearStats();
    let mult = 1 + p.passives.chronomancer * 0.12 + this.meta.blessings.flow * 0.08 + g.cdr;
    if (p.origin === 'oath_horology') mult += 0.16;
    if (this.hasRelic('hourglass')) mult += 0.2;
    if (this.hasPact('glass_clock')) mult += 0.38;
    if (this.isInsideOwnChrono(p.x, p.y) && this.hasEvo('chrono_haste')) mult += 0.22;
    if (this.hasEquipped('arm_sovereign_aegis') && this.hasMastery('arm_sovereign_aegis', 3) && p.shield > 0) mult += 0.15;
    return mult;
  }

  public getAttackSpeedScale(): number {
    const p = this.player;
    const g = this.getGearStats();
    let mult = 1 + g.attackSpeed;
    if (p.dashBuffTimer > 0) mult += 0.2;
    if (p.flurryTimer > 0) mult += 0.45;
    if (this.isInsideOwnChrono(p.x, p.y) && this.hasEvo('chrono_haste')) mult += 0.3;
    if (this.hasEquipped('arm_obsidian_drake') && this.hasMastery('arm_obsidian_drake', 5) && p.hp < p.maxHp * 0.5) mult += 0.2;
    return mult;
  }

  public getDamageGlobalMult(): number {
    const p = this.player;
    let m = 1 + this.meta.blessings.edge * 0.09;
    if (this.hasPact('blood_oath')) m *= 1.4;
    if (this.hasEquipped('arm_sovereign_aegis') && this.hasMastery('arm_sovereign_aegis', 3) && p.shield > 0) m *= 1.18;
    return m;
  }

  public getSkillPower(): number {
    const p = this.player;
    const g = this.getGearStats();
    return (
      (1 + p.passives.elementalist * 0.16 + (p.level - 1) * 0.06 + g.skillPower) *
      (1 + (p.weaponTier - 1) * 0.15) *
      this.getDamageGlobalMult()
    );
  }

  public getSwordDamage(): number {
    const p = this.player;
    const g = this.getGearStats();
    let dmg =
      (15 + (p.weaponTier - 1) * 6 + (p.level - 1) * 1.8) *
      (1 + p.passives.blademaster * 0.14 + g.swordDmg + (p.origin === 'oath_vengeance' ? 0.14 : 0)) *
      this.getDamageGlobalMult();
    if (this.hasRelic('whetstone')) dmg *= 1.15;
    if (this.hasEquipped('arm_obsidian_drake') && this.hasMastery('arm_obsidian_drake', 5) && p.hp < p.maxHp * 0.5) dmg *= 1.28;
    return dmg;
  }

  public getCritChance(): number {
    const p = this.player;
    const g = this.getGearStats();
    let c = 0.11 + p.passives.blademaster * 0.05 + g.critChance + (p.origin === 'oath_vengeance' ? 0.1 : 0);
    if (this.isInsideOwnChrono(p.x, p.y) && this.hasEvo('chrono_haste')) c += 0.2;
    if (p.dashBuffTimer > 0 && this.hasEquipped('hlm_tempest_visor') && this.hasMastery('hlm_tempest_visor', 5)) c += 0.15;
    if (p.parryRiposteTimer > 0 || p.flurryTimer > 0) c = 1;
    return Math.min(1, c);
  }

  public getCritDamageMult(): number {
    const g = this.getGearStats();
    const base = this.hasPact('executioner_vow') ? 2.1 : 1.65;
    return base + g.critDamage;
  }

  public isInsideOwnChrono(x: number, y: number): boolean {
    return this.zones.some((z) => z.kind === 'chrono' && dist(x, y, z.x, z.y) <= z.r);
  }

  public unlockEvolution(evoId: string): boolean {
    if (this.player.evolutions[evoId]) return false;
    const evo = SKILLS.flatMap((s) => s.evolutions).find((e) => e.id === evoId);
    if (!evo || this.player.skillPoints < evo.cost) return false;
    if (!this.isSkillUnlocked(evo.skill)) return false;
    this.player.skillPoints -= evo.cost;
    this.player.evolutions[evoId] = true;
    sound.play('levelup');
    this.addFloatingText(this.player.x, this.player.y - 16, `EVOLVED: ${evo.name}`, '#facc15', 1.1);
    this.emitUi();
    return true;
  }

  public upgradePassive(id: PassiveId): boolean {
    const def = PASSIVES.find((p) => p.id === id);
    if (!def) return false;
    const cur = this.player.passives[id];
    if (cur >= def.maxRank || this.player.skillPoints < 1) return false;
    this.player.skillPoints -= 1;
    this.player.passives[id] = cur + 1;
    if (id === 'vanguard') {
      this.player.maxHp += 20;
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + 20);
      this.player.shield += 10;
    }
    sound.play('levelup');
    this.emitUi();
    return true;
  }

  public buyMetaBlessing(id: MetaBlessingDef['id']): boolean {
    const def = META_BLESSINGS.find((b) => b.id === id);
    if (!def) return false;
    const rank = this.meta.blessings[id];
    if (rank >= def.maxRank) return false;
    const cost = def.baseCost * (rank + 1);
    if (this.meta.shards < cost) return false;
    this.meta.shards -= cost;
    this.meta.blessings[id] = rank + 1;
    saveMeta(this.meta);
    sound.play('levelup');
    this.emitUi();
    return true;
  }

  public grantRelic(relicId: string): void {
    if (this.hasRelic(relicId)) return;
    this.player.relics.push(relicId);
    const def = RELICS.find((r) => r.id === relicId);
    if (relicId === 'mana_conduit') {
      this.player.maxMana += 35;
      this.player.mana = Math.min(this.player.maxMana, this.player.mana + 35);
    }
    if (def) {
      this.addFloatingText(this.player.x, this.player.y - 18, `RELIC: ${def.name}`, def.color, 1.15);
      this.spawnRing(this.player.x, this.player.y, 44, def.color, 0.35, 2);
    }
    sound.play('levelup');
    this.emitUi();
  }

  public addDecal(x: number, y: number, r: number, kind: FloorDecal['kind'], alpha = 0.42): void {
    this.decals.push({ x, y, r, kind, alpha });
    if (this.decals.length > 46) this.decals.shift();
  }

  // ===================== ROOM GENERATION & MULTI-WAVE ENCOUNTERS =====================
  public buildRoom(kind: RoomKind, announce = true): void {
    this.roomKind = kind;
    this.roomCleared = false;
    this.bloodTrialActive = false;
    this.wave = 1;
    this.totalWaves = 1;
    this.enemies = [];
    this.pendingSpawns = [];
    this.projectiles = [];
    this.zones = [];
    this.clones = [];
    this.slashes = [];
    this.bolts = [];
    this.rings = [];
    this.afterimages = [];
    this.pickups = [];
    this.portals = [];
    this.props = [];
    this.decals = [];
    this.shrines = [];
    this.walls = [];
    this.torches = [];

    const wallT = TILE;
    this.walls.push(
      { x: 0, y: 0, w: WORLD_W, h: wallT * 2, kind: 'wall' },
      { x: 0, y: WORLD_H - wallT, w: WORLD_W, h: wallT, kind: 'wall' },
      { x: 0, y: 0, w: wallT, h: WORLD_H, kind: 'wall' },
      { x: WORLD_W - wallT, y: 0, w: wallT, h: WORLD_H, kind: 'wall' }
    );

    for (const tx of [80, 200, 304, 408, 528]) {
      this.torches.push({ x: tx, y: 34, phase: tx * 0.13 });
    }
    for (const ty of [120, 260]) {
      this.torches.push({ x: 24, y: ty, phase: ty * 0.17 }, { x: WORLD_W - 24, y: ty, phase: ty * 0.23 });
    }

    const layoutIdx = (this.floor * 3 + this.roomIndex) % 4;
    if (kind !== 'fountain' && kind !== 'forge' && kind !== 'merchant') {
      if (layoutIdx === 0 || kind === 'boss') {
        for (const [px, py] of [
          [136, 108],
          [WORLD_W - 168, 108],
          [136, WORLD_H - 136],
          [WORLD_W - 168, WORLD_H - 136],
        ]) {
          this.walls.push({ x: px, y: py, w: 32, h: 32, kind: 'pillar' });
          this.torches.push({ x: px + 16, y: py + 12, phase: px * 0.05 });
        }
        if (kind !== 'boss') {
          this.walls.push({ x: WORLD_W / 2 - 42, y: 176, w: 84, h: 24, kind: 'hazard' });
        }
      } else if (layoutIdx === 1) {
        for (const px of [210, WORLD_W - 242]) {
          this.walls.push({ x: px, y: 156, w: 32, h: 64, kind: 'pillar' });
        }
        this.walls.push({ x: 84, y: 170, w: 56, h: 38, kind: 'hazard' });
        this.walls.push({ x: WORLD_W - 140, y: 170, w: 56, h: 38, kind: 'hazard' });
      } else if (layoutIdx === 2) {
        this.walls.push({ x: WORLD_W / 2 - 24, y: WORLD_H / 2 - 20, w: 48, h: 40, kind: 'pillar' });
        this.walls.push({ x: 112, y: 112, w: 28, h: 28, kind: 'pillar' });
        this.walls.push({ x: WORLD_W - 140, y: WORLD_H - 136, w: 28, h: 28, kind: 'pillar' });
        this.walls.push({ x: 112, y: WORLD_H - 134, w: 56, h: 26, kind: 'hazard' });
        this.walls.push({ x: WORLD_W - 168, y: 112, w: 56, h: 26, kind: 'hazard' });
      } else {
        this.walls.push({ x: 176, y: 96, w: 32, h: 32, kind: 'pillar' });
        this.walls.push({ x: WORLD_W - 208, y: 96, w: 32, h: 32, kind: 'pillar' });
        this.walls.push({ x: 176, y: WORLD_H - 128, w: 32, h: 32, kind: 'pillar' });
        this.walls.push({ x: WORLD_W - 208, y: WORLD_H - 128, w: 32, h: 32, kind: 'pillar' });
        this.walls.push({ x: WORLD_W / 2 - 40, y: 108, w: 80, h: 24, kind: 'hazard' });
      }
    }

    // Place Kaelen prominently above bottom skill bar with twin scarves flowing
    this.player.x = WORLD_W * 0.5;
    this.player.y = WORLD_H - 94;
    this.player.vx = 0;
    this.player.vy = 0;
    for (let i = 0; i < this.player.scarf.length; i++) {
      this.player.scarf[i] = { x: this.player.x - i * 2.5, y: this.player.y + i * 1.4 };
    }
    for (let i = 0; i < this.player.scarfB.length; i++) {
      this.player.scarfB[i] = { x: this.player.x - i * 2.2, y: this.player.y + 3 + i * 1.2 };
    }
    this.camX = clamp(this.player.x - CANVAS_W / 2, 0, WORLD_W - CANVAS_W);
    this.camY = clamp(this.player.y - CANVAS_H / 2, 0, WORLD_H - CANVAS_H);

    // Destructible crates, mana urns & explosive barrels
    const propCount = kind === 'boss' ? 4 : kind === 'merchant' || kind === 'fountain' || kind === 'forge' ? 3 : 6;
    const propKinds: DestructibleProp['kind'][] = ['crate', 'urn', 'barrel'];
    for (let i = 0; i < propCount; i++) {
      const pos = this.findSafeSpot(64, WORLD_W - 64, 72, WORLD_H - 96, 56);
      this.props.push({
        id: this.nextId++,
        kind: propKinds[i % propKinds.length],
        x: pos.x,
        y: pos.y,
        r: 8,
        hp: 20,
        maxHp: 20,
        hurtFlash: 0,
      });
    }

    // Interactive Lore Monolith in combat/sanctuary chambers for deep atmosphere
    if (kind === 'combat' || kind === 'fountain' || kind === 'forge') {
      this.shrines.push({
        id: `lore_${this.floor}_${this.roomIndex}`,
        kind: 'lore',
        x: 68,
        y: WORLD_H - 72,
        r: 12,
        used: false,
        label: 'LORE MONOLITH',
        color: '#38e8ff',
      });
    }

    // Reset twin scarves & apply Sovereign Aegis room shield
    for (let i = 0; i < this.player.scarfB.length; i++) {
      this.player.scarfB[i] = { x: this.player.x + 2, y: this.player.y + i * 2 };
    }
    const gStats = this.getGearStats();
    if (gStats.roomShield > 0) {
      this.player.shield = Math.min(this.player.maxHp * 0.65, Math.max(this.player.shield, gStats.roomShield));
    }

    // Spawn encounters
    if (kind === 'combat' || kind === 'elite' || kind === 'relic') {
      this.totalWaves =
        kind === 'elite'
          ? 2 + this.diff.extraWaves
          : Math.min(3, 1 + this.diff.extraWaves + (this.floor >= 2 && this.roomIndex >= 2 ? 1 : 0));
      this.wave = 1;
      this.spawnWave(1, true);
      sound.setBossMode(false);
    } else if (kind === 'boss') {
      this.totalWaves = 1;
      this.spawnEnemy(this.biome.bossKind, WORLD_W * 0.5, 114, false);
      sound.setBossMode(true);
      sound.play('boss');
      if (announce && this.mode === 'playing') {
        const bIdx = (this.floor - 1) % 3;
        this.playCutscene(bIdx === 0 ? 'act1_boss' : bIdx === 1 ? 'act2_boss' : 'act3_boss');
      }
    } else if (kind === 'forge' || kind === 'fountain' || kind === 'merchant') {
      this.roomCleared = true;
      this.spawnPortals();
      if (kind === 'merchant') {
        this.shrines.push({
          id: 'merchant_stall',
          kind: 'merchant_stall',
          x: WORLD_W * 0.5,
          y: WORLD_H * 0.5,
          r: 18,
          used: false,
          label: 'RIFT MERCHANT',
          color: '#f5b942',
        });
        this.openMerchantModal();
      } else if (kind === 'forge') {
        this.openForgeModal();
      } else {
        this.openFountainModal();
      }
    }

    if (announce) {
      const label =
        kind === 'boss'
          ? `BOSS: ${this.biome.bossName}`
          : kind === 'elite'
            ? 'ELITE RIFT GAUNTLET'
            : kind === 'relic'
              ? 'ANCIENT RELIC VAULT'
              : kind === 'merchant'
                ? 'WANDERING RIFT BAZAAR'
                : kind === 'forge'
                  ? 'ASTRAL FORGE SANCTUARY'
                  : kind === 'fountain'
                    ? 'CELESTIAL FOUNTAIN'
                    : `FLOOR ${this.floor} · CHAMBER ${this.roomIndex}`;
      const sub =
        this.totalWaves > 1
          ? `${this.biome.name} · ${this.totalWaves} WAVES · ${this.diff.name}`
          : `${this.biome.name} · ${this.diff.name}`;
      this.roomTitleBanner = { title: label, subtitle: sub, timer: 2.8 };
    }
    this.emitUi();
  }

  private getEnemyPool(): EnemyKind[] {
    if (this.floor === 1) {
      return ['wisp', 'stalker', 'aegis_knight', 'juggernaut', 'bomber', 'frost', 'hex_weaver'];
    }
    if (this.floor === 2) {
      return ['pyro', 'aegis_knight', 'hex_weaver', 'stalker', 'laser_obelisk', 'juggernaut', 'bomber', 'sentinel'];
    }
    return ['aegis_knight', 'hex_weaver', 'laser_obelisk', 'stalker', 'pyro', 'frost', 'sentinel', 'juggernaut', 'bomber'];
  }

  private spawnWave(waveNum: number, immediate: boolean): void {
    const pool = this.getEnemyPool();
    const affixes: EliteAffix[] = ['voltaic', 'vampiric', 'frostbound', 'temporal', 'splitter'];
    const baseCount =
      (this.roomKind === 'elite' ? 5 : 4) +
      Math.floor((this.floor - 1) * 1.5) +
      Math.floor(this.roomIndex * 0.5) +
      (waveNum > 1 ? 1 : 0);

    for (let i = 0; i < baseCount; i++) {
      const pos = this.findSafeSpot(56, WORLD_W - 56, 62, WORLD_H - 125, 86);
      const ek = pool[(i + this.floor * 2 + this.roomIndex + waveNum * 3) % pool.length];
      const isElite =
        (this.roomKind === 'elite' && i < 2) ||
        (waveNum >= 2 && i === 0) ||
        (this.roomKind === 'relic' && i === 0) ||
        (this.difficulty === 'abyssal' && i === 1);
      const affix = isElite ? affixes[(i + this.floor + waveNum) % affixes.length] : undefined;
      if (immediate) {
        this.spawnEnemy(ek, pos.x, pos.y, isElite, affix);
      } else {
        this.pendingSpawns.push({
          id: this.nextId++,
          kind: ek,
          x: pos.x,
          y: pos.y,
          isElite,
          affix,
          timer: 1.05,
          maxTimer: 1.05,
        });
      }
    }

    if (!immediate) {
      this.roomTitleBanner = {
        title: `WAVE ${waveNum} / ${this.totalWaves}`,
        subtitle: 'RIFT REINFORCEMENTS MATERIALIZING!',
        timer: 2.1,
      };
      sound.play('portal');
      this.emitUi();
    }
  }

  private findSafeSpot(minX: number, maxX: number, minY: number, maxY: number, minPlayerDist: number): { x: number; y: number } {
    for (let attempt = 0; attempt < 45; attempt++) {
      const x = minX + Math.random() * (maxX - minX);
      const y = minY + Math.random() * (maxY - minY);
      if (dist(x, y, this.player.x, this.player.y) < minPlayerDist) continue;
      if (this.collidesWall(x, y, 16, true)) continue;
      return { x, y };
    }
    return { x: WORLD_W * 0.5, y: 108 };
  }

  public spawnEnemy(kind: EnemyKind, x: number, y: number, isElite = false, affix?: EliteAffix): Enemy {
    const d = this.diff;
    const greedSpd = this.hasPact('greed_sigil') ? 1.15 : 1.0;
    const floorScale = 1 + (this.floor - 1) * 0.62 + (this.roomIndex - 1) * 0.14;
    const isBoss = kind.startsWith('boss_');
    const baseStats: Record<
      EnemyKind,
      { name: string; hp: number; poise: number; spd: number; dmg: number; r: number; xp: number; gold: number }
    > = {
      wisp: { name: 'Wisp Archer', hp: 72, poise: 0, spd: 64, dmg: 14, r: 8, xp: 20, gold: 12 },
      stalker: { name: 'Rift Stalker', hp: 86, poise: 0, spd: 96, dmg: 18, r: 8, xp: 26, gold: 16 },
      juggernaut: { name: 'Iron Juggernaut', hp: 165, poise: 65, spd: 48, dmg: 26, r: 11, xp: 34, gold: 22 },
      pyro: { name: 'Pyro Acolyte', hp: 82, poise: 0, spd: 54, dmg: 20, r: 8, xp: 26, gold: 16 },
      frost: { name: 'Frost Weaver', hp: 88, poise: 0, spd: 56, dmg: 17, r: 8, xp: 26, gold: 17 },
      bomber: { name: 'Void Bomber', hp: 66, poise: 0, spd: 106, dmg: 30, r: 8, xp: 24, gold: 15 },
      sentinel: { name: 'Chrono Sentinel', hp: 118, poise: 50, spd: 20, dmg: 20, r: 10, xp: 30, gold: 18 },
      aegis_knight: { name: 'Aegis Templar', hp: 148, poise: 80, spd: 56, dmg: 22, r: 10, xp: 34, gold: 24 },
      hex_weaver: { name: 'Rift Weaver', hp: 92, poise: 0, spd: 58, dmg: 16, r: 8, xp: 30, gold: 22 },
      laser_obelisk: { name: 'Astral Obelisk', hp: 125, poise: 60, spd: 0, dmg: 24, r: 10, xp: 32, gold: 22 },
      boss_verdant: { name: 'Verdant Colossus', hp: 1120, poise: 150, spd: 54, dmg: 25, r: 18, xp: 180, gold: 140 },
      boss_pyroclast: { name: 'Pyroclast', hp: 1580, poise: 180, spd: 66, dmg: 30, r: 18, xp: 250, gold: 195 },
      boss_aeternus: { name: 'Aeternus', hp: 2150, poise: 220, spd: 76, dmg: 34, r: 19, xp: 340, gold: 260 },
    };
    const st = baseStats[kind];
    const eliteMult = isElite ? 1.85 : 1;
    const hp = Math.round(st.hp * floorScale * eliteMult * d.enemyHp);
    const maxPoise = isBoss
      ? Math.round(st.poise * (1 + (this.floor - 1) * 0.25))
      : isElite
        ? Math.max(70, st.poise)
        : st.poise;
    const goldMult = (1 + this.meta.blessings.fortune * 0.25) * (this.hasPact('greed_sigil') ? 1.75 : 1);

    const e: Enemy = {
      id: this.nextId++,
      kind,
      name: isElite && affix ? `${affix.toUpperCase()} ${st.name}` : st.name,
      isBoss,
      isElite,
      affix,
      x,
      y,
      vx: 0,
      vy: 0,
      r: isElite ? st.r + 2 : st.r,
      hp,
      maxHp: hp,
      poise: maxPoise,
      maxPoise,
      staggerTimer: 0,
      speed: st.spd * d.enemySpd * greedSpd * (isElite && affix === 'temporal' ? 1.25 : 1),
      damage: Math.round(st.dmg * (1 + (this.floor - 1) * 0.3) * (isElite ? 1.25 : 1) * d.enemyDmg),
      xpValue: Math.round(st.xp * (isElite ? 1.8 : 1)),
      goldValue: Math.round(st.gold * (isElite ? 2.1 : 1) * goldMult),
      aiTimer: (0.4 + Math.random() * 0.65) / d.fireRate,
      aiState: 'chase',
      phase: 1,
      aimAngle: Math.atan2(this.player.y - y, this.player.x - x),
      shieldAngle: kind === 'aegis_knight' ? Math.atan2(this.player.y - y, this.player.x - x) : undefined,
      telegraphTimer: 0,
      telegraphMax: 0.55,
      telegraphX: x,
      telegraphY: y,
      telegraphRadius: 34,
      telegraphKind: 'circle',
      hurtFlash: 0,
      animTimer: Math.random() * 10,
      status: { burn: 0, burnDps: 0, shock: 0, freeze: 0, temporal: 0, voidMark: 0, stun: 0 },
      judgmentTimer: 0,
      judgmentDamage: 0,
      facingLeft: false,
      hazardTick: 0,
    };
    this.enemies.push(e);
    return e;
  }

  // ===================== COMBAT ACTIONS =====================
  public triggerAttack(): boolean {
    if (this.mode !== 'playing' || this.paused || this.pendingModal || this.activeCutscene) return false;
    const p = this.player;
    if (p.attackCooldown > 0) return false;

    const atkSpd = this.getAttackSpeedScale();
    const g = this.getGearStats();
    const dye = this.getActiveDye();
    const wpn = GEAR_MAP[p.equipped.weapon];

    p.comboStep = (p.comboStep % 3) + 1;
    p.comboResetTimer = 0.85;
    p.attackCooldown = (p.comboStep === 3 ? 0.35 : 0.23) / atkSpd;
    p.attackSwingTimer = 0.22;
    p.attackSwingDir = p.comboStep === 2 ? -1 : 1;

    const angle = p.aimAngle;
    const baseReach = (p.comboStep === 3 ? 44 : 36) * (1 + g.reachMult) * (this.hasRelic('whetstone') ? 1.2 : 1);
    const span = p.comboStep === 3 ? Math.PI * 1.15 : Math.PI * 0.82;
    const stepMult = p.comboStep === 3 ? 1.45 : p.comboStep === 2 ? 1.12 : 1.0;
    const dmg = this.getSwordDamage() * stepMult;
    const poiseDmg = (p.comboStep === 3 ? 20 : 8) * (1 + g.poiseMult) * (this.hasRelic('whetstone') ? 1.3 : 1);

    p.vx += Math.cos(angle) * (p.comboStep === 3 ? 88 : 50);
    p.vy += Math.sin(angle) * (p.comboStep === 3 ? 88 : 50);

    const slashColor =
      p.parryRiposteTimer > 0 || p.flurryTimer > 0
        ? '#fde047'
        : p.comboStep === 3
          ? '#fbbf24'
          : wpn?.energyColor ?? dye.bladeGlow;

    this.slashes.push({
      x: p.x + Math.cos(angle) * 6,
      y: p.y + Math.sin(angle) * 6,
      angle,
      radius: baseReach,
      span,
      color: slashColor,
      life: 0.17,
      maxLife: 0.17,
      thickness: p.comboStep === 3 ? 8 : 5,
    });

    sound.play(p.comboStep === 3 ? 'slash3' : p.comboStep === 2 ? 'slash2' : 'slash1');

    let hitAny = false;
    for (const e of [...this.enemies]) {
      const d = dist(p.x, p.y, e.x, e.y);
      if (d > baseReach + e.r) continue;
      const a = Math.atan2(e.y - p.y, e.x - p.x);
      if (Math.abs(angleDiff(angle, a)) > span * 0.58 && d > e.r + 12) continue;

      const isCrit = Math.random() < this.getCritChance();
      const dealt = this.damageEnemy(e, dmg, isCrit, 'physical', Math.cos(a) * 115, Math.sin(a) * 115, {
        poiseDmg,
        srcX: p.x,
        srcY: p.y,
      });
      if (dealt > 0) {
        hitAny = true;
        p.hitCounter += 1;
        p.mana = Math.min(p.maxMana, p.mana + (this.hasRelic('mana_conduit') ? 7 : 4) + g.manaOnHit);

        // Tempest Knight Visor Passive: Static Overclock (every 4th hit, or every 3rd hit at Mastery R3)
        if (this.hasEquipped('hlm_tempest_visor')) {
          const every = this.hasMastery('hlm_tempest_visor', 3) ? 3 : 4;
          if (p.hitCounter % every === 0) {
            const jumps = this.hasMastery('hlm_tempest_visor', 3) ? 4 : 2;
            this.fireChainLightning(e.x, e.y, dmg * 0.68, jumps);
          }
        }

        // Frostbite Odachi R5 Mastery: Absolute Zero iai (crit chills/freezes + mana)
        if (isCrit && this.hasEquipped('wpn_frost_odachi') && this.hasMastery('wpn_frost_odachi', 5)) {
          e.status.freeze = Math.max(e.status.freeze, e.isBoss ? 0.35 : 0.9);
          p.mana = Math.min(p.maxMana, p.mana + 3);
        }

        if (this.hasRelic('frost_crown') && p.comboStep === 3) {
          if (e.status.freeze > 0) {
            this.spawnIceSplinters(e.x, e.y, 4, dmg * 0.5);
          } else {
            e.status.freeze = Math.max(e.status.freeze, e.isBoss ? 0.35 : 0.8);
          }
        }
      }
    }

    for (const prop of [...this.props]) {
      if (dist(p.x, p.y, prop.x, prop.y) <= baseReach + prop.r) {
        const a = Math.atan2(prop.y - p.y, prop.x - p.x);
        if (Math.abs(angleDiff(angle, a)) <= span * 0.65) {
          this.damageProp(prop, dmg);
        }
      }
    }

    if (p.comboStep === 3 && this.hasRelic('storm_coil') && this.enemies.length > 0) {
      this.fireChainLightning(p.x, p.y, dmg * 0.75, 3);
    }

    if (p.comboStep === 3) {
      const bonusKatanaArc = this.hasEquipped('wpn_rift_katana') && this.hasMastery('wpn_rift_katana', 5);
      const offsets = bonusKatanaArc ? [-0.14, 0.14] : [0];
      for (const off of offsets) {
        const aa = angle + off;
        this.projectiles.push({
          id: this.nextId++,
          fromPlayer: true,
          x: p.x + Math.cos(aa) * 14,
          y: p.y + Math.sin(aa) * 14,
          vx: Math.cos(aa) * 260,
          vy: Math.sin(aa) * 260,
          r: 6,
          damage: dmg * 0.64,
          color: bonusKatanaArc ? '#38e8ff' : '#fbbf24',
          coreColor: '#ffffff',
          element: 'chrono',
          life: 0.44,
          pierce: 1,
          homing: false,
        });
      }
    }

    if (hitAny && p.parryRiposteTimer > 0) {
      p.parryRiposteTimer = 0;
    }

    for (const cl of this.clones) {
      const target = this.nearestEnemy(cl.x, cl.y, 120);
      const ca = target ? Math.atan2(target.y - cl.y, target.x - cl.x) : angle;
      const mult = this.hasEvo('clone_echo') ? 0.7 : 0.42;
      this.slashes.push({
        x: cl.x + Math.cos(ca) * 5,
        y: cl.y + Math.sin(ca) * 5,
        angle: ca,
        radius: 32,
        span: Math.PI * 0.82,
        color: '#67e8f9',
        life: 0.14,
        maxLife: 0.14,
        thickness: 4,
      });
      for (const e of [...this.enemies]) {
        if (dist(cl.x, cl.y, e.x, e.y) <= 36 + e.r) {
          this.damageEnemy(e, dmg * mult, false, 'chrono', 0, 0, { poiseDmg: 6, srcX: cl.x, srcY: cl.y });
        }
      }
    }

    return true;
  }

  // ===================== ACTIVE [G] WEAPON GEAR ARTS =====================
  public castGearArt(): boolean {
    if (this.mode !== 'playing' || this.paused || this.pendingModal || this.activeCutscene) return false;
    const p = this.player;
    const wpn = GEAR_MAP[p.equipped.weapon];
    if (!wpn) return false;
    const art = wpn.ability;
    const cost = art.manaCost ?? 16;
    const baseCd = art.cooldown ?? 7.0;

    if (p.gearArtCooldown > 0) return false;
    if (p.mana < cost) {
      this.addFloatingText(p.x, p.y - 16, `NEED ${cost} MP FOR ${art.name.toUpperCase()}`, '#94a3b8', 0.85);
      return false;
    }

    p.mana -= cost;
    p.gearArtCooldown = baseCd / this.getCooldownScale();
    p.gearArtAnim = 0.52;
    p.attackSwingTimer = 0.28;
    p.attackSwingDir = 1;

    const power = this.getSkillPower();
    const dmgBase = this.getSwordDamage() * 1.45 + 14 * power;
    const angle = p.aimAngle;

    if (art.id === 'art_iaijutsu') {
      // Iaijutsu Gale Cut: flash lunge + 2 (or 4 at R3) piercing lightning wind crescents!
      const isR3 = this.hasMastery('wpn_rift_katana', 3);
      if (isR3) p.invulnTimer = Math.max(p.invulnTimer, 0.36);
      this.moveCircle(p, Math.cos(angle) * 34, Math.sin(angle) * 34, false);
      const count = isR3 ? 4 : 2;
      for (let i = 0; i < count; i++) {
        const spread = (i - (count - 1) / 2) * 0.22;
        const a = angle + spread;
        this.projectiles.push({
          id: this.nextId++,
          fromPlayer: true,
          x: p.x + Math.cos(a) * 14,
          y: p.y + Math.sin(a) * 14,
          vx: Math.cos(a) * 310,
          vy: Math.sin(a) * 310,
          r: 7,
          damage: dmgBase * 0.9,
          color: '#38e8ff',
          coreColor: '#ffffff',
          element: 'lightning',
          life: 0.65,
          pierce: 4,
          homing: false,
        });
      }
      this.slashes.push({ x: p.x, y: p.y, angle, radius: 52, span: Math.PI * 1.25, color: '#38e8ff', life: 0.22, maxLife: 0.22, thickness: 8 });
      if (this.hasResonance('tempest_ronin')) {
        this.fireChainLightning(p.x, p.y, dmgBase * 0.85, 5);
      }
      sound.play('blink');
    } else if (art.id === 'art_anvil_slam') {
      // Solar Anvil Slam: earth-shattering molten cleave + huge Poise Break (+ Magma Fissure at R3)!
      const rad = this.hasResonance('emberlord_juggernaut') ? 96 : 70;
      const sx = clamp(p.x + Math.cos(angle) * 28, 24, this.worldW - 24);
      const sy = clamp(p.y + Math.sin(angle) * 28, 36, this.worldH - 24);
      this.spawnRing(sx, sy, rad, '#fb923c', 0.36, 4);
      this.addDecal(sx, sy, rad * 0.6, 'crack', 0.52);
      this.burstParticles(sx, sy, 28, '#fb923c', 175);
      this.shake(0.24, 6);
      for (const e of [...this.enemies]) {
        if (dist(sx, sy, e.x, e.y) <= rad + e.r) {
          e.status.burn = Math.max(e.status.burn, 4.5);
          e.status.burnDps = Math.max(e.status.burnDps, 12 * power);
          this.damageEnemy(e, dmgBase * 1.25, true, 'solar', Math.cos(angle) * 140, Math.sin(angle) * 140, {
            poiseDmg: 58 * (1 + this.getGearStats().poiseMult),
            ignoreShield: true,
          });
        }
      }
      if (this.hasMastery('wpn_sunbreaker', 3)) {
        this.triggerSolarImpact(sx, sy, rad * 0.72, dmgBase * 0.45, power);
      }
      sound.play('solar');
    } else if (art.id === 'art_glacial_waltz') {
      // Glacial Crescent Waltz: 360° frost cyclone + 6 piercing ice needles!
      const rad = 74;
      this.slashes.push({ x: p.x, y: p.y, angle, radius: rad, span: Math.PI * 2, color: '#7dd3fc', life: 0.24, maxLife: 0.24, thickness: 9 });
      this.spawnRing(p.x, p.y, rad, '#7dd3fc', 0.34, 3);
      this.spawnIceSplinters(p.x, p.y, 6, dmgBase * 0.55);
      const isR3 = this.hasMastery('wpn_frost_odachi', 3);
      if (isR3) p.shield = Math.min(p.maxHp * 0.65, p.shield + 14);
      for (const e of [...this.enemies]) {
        if (dist(p.x, p.y, e.x, e.y) <= rad + e.r) {
          const bonus = isR3 && e.status.freeze > 0 ? 1.45 : 1.0;
          e.status.freeze = Math.max(e.status.freeze, e.isBoss ? 0.65 : 2.1);
          this.damageEnemy(e, dmgBase * bonus, false, 'cryo', 0, 0, { poiseDmg: 30, ignoreShield: true });
        }
      }
      sound.play('cryo');
    } else {
      // Seventh Hour Sever: X-cross dimensional rift, erases nearby enemy bullets, plants Judgment marks!
      const rad = 98;
      this.slashes.push({ x: p.x, y: p.y, angle: angle - 0.55, radius: rad, span: Math.PI * 1.3, color: '#fde047', life: 0.24, maxLife: 0.24, thickness: 8 });
      this.slashes.push({ x: p.x, y: p.y, angle: angle + 0.55, radius: rad, span: Math.PI * 1.3, color: '#38e8ff', life: 0.24, maxLife: 0.24, thickness: 8 });
      this.spawnRing(p.x, p.y, rad, '#fde047', 0.38, 3.5);
      this.projectiles = this.projectiles.filter((pr) => pr.fromPlayer || dist(p.x, p.y, pr.x, pr.y) > rad);
      const isR5 = this.hasMastery('wpn_aeternus_edge', 5);
      for (const e of [...this.enemies]) {
        if (dist(p.x, p.y, e.x, e.y) <= rad + e.r) {
          this.damageEnemy(e, dmgBase * 1.1, true, 'chrono', 0, 0, { poiseDmg: isR5 ? 54 : 34, ignoreShield: true });
          e.judgmentTimer = 0.55;
          e.judgmentDamage = dmgBase * (isR5 ? 1.15 : 0.72);
        }
      }
      if (this.hasMastery('wpn_aeternus_edge', 3)) {
        for (const sid of Object.keys(p.cooldowns) as SkillId[]) {
          p.cooldowns[sid] = Math.max(0, p.cooldowns[sid] - 2.5);
        }
      }
      if (this.hasResonance('chrono_archon_regalia')) {
        this.zones.push({
          id: this.nextId++,
          kind: 'chrono',
          x: p.x,
          y: p.y,
          r: 82,
          life: 3.0,
          maxLife: 3.0,
          tickTimer: 0,
          damage: 0,
          fused: false,
        });
      }
      sound.play('judgment');
    }

    this.addFloatingText(p.x, p.y - 22, `⚔ ${art.name.toUpperCase()}!`, art.color, 1.2);
    this.triggerCinderRetaliation();
    if (this.hasEquipped('clk_starlight_wings')) {
      this.fireStarlightBarrage(this.hasResonance('seraph_seventh_hour') ? 8 : 5);
    }
    this.gainEquippedMasteryXp(10);
    this.emitUi();
    return true;
  }

  private triggerCinderRetaliation(): void {
    if (!this.hasEquipped('hlm_ember_crown')) return;
    const p = this.player;
    const isR3 = this.hasMastery('hlm_ember_crown', 3);
    const rad = isR3 ? 78 : 54;
    const power = this.getSkillPower();
    this.spawnRing(p.x, p.y, rad, '#fb923c', 0.28, 2.5);
    this.burstParticles(p.x, p.y, 16, '#fb923c', 135);
    for (const e of [...this.enemies]) {
      if (dist(p.x, p.y, e.x, e.y) <= rad + e.r) {
        e.status.burn = Math.max(e.status.burn, 3.6);
        e.status.burnDps = Math.max(e.status.burnDps, 10 * power);
        this.damageEnemy(e, 18 * power, false, 'solar', 0, 0, { poiseDmg: isR3 ? 22 : 8, ignoreShield: true });
      }
    }
  }

  private fireStarlightBarrage(count: number): void {
    const p = this.player;
    const pierce = this.hasMastery('clk_starlight_wings', 3) ? 1 : 0;
    const dmg = 18 * this.getSkillPower();
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + this.time;
      this.projectiles.push({
        id: this.nextId++,
        fromPlayer: true,
        x: p.x + Math.cos(a) * 10,
        y: p.y + Math.sin(a) * 10,
        vx: Math.cos(a) * 235,
        vy: Math.sin(a) * 235,
        r: 4.5,
        damage: dmg,
        color: '#60f3ff',
        coreColor: '#fde047',
        element: 'lightning',
        life: 1.8,
        pierce,
        homing: true,
      });
    }
  }

  // ===================== ZELDA JUMP / ASTRAL PARAGLIDER / LOCK-ON =====================
  public triggerJumpOrGlide(): boolean {
    if (this.mode !== 'playing' || this.paused || this.pendingModal || this.activeCutscene) return false;
    const p = this.player;
    if (p.z <= 0.5) {
      p.z = 0.6;
      p.vz = 158;
      p.gliding = false;
      this.burstParticles(p.x, p.y, 8, '#38e8ff', 70);
      sound.play('dash');
      return true;
    }
    if (!p.gliding && p.stamina >= 8) {
      p.gliding = true;
      p.vz = Math.max(p.vz, 12);
      this.spawnRing(p.x, p.y, 26, '#38e8ff', 0.25, 2);
      sound.play('chrono');
      return true;
    }
    if (p.gliding) {
      p.gliding = false;
      return true;
    }
    return false;
  }

  public toggleLockOn(): boolean {
    if (this.mode !== 'playing' || this.paused || this.pendingModal || this.activeCutscene) return false;
    const p = this.player;
    if (p.lockTargetId !== null) {
      p.lockTargetId = null;
      sound.play('click');
      return false;
    }
    const boss = this.enemies.find((e) => e.isBoss);
    const target = boss ?? this.nearestEnemy(p.x, p.y, 340);
    if (!target) return false;
    p.lockTargetId = target.id;
    sound.play('click');
    return true;
  }

  public triggerParry(): boolean {
    if (this.mode !== 'playing' || this.paused || this.pendingModal) return false;
    const p = this.player;
    if (p.parryCooldown > 0) return false;
    const g = this.getGearStats();
    const baseWin = this.hasRelic('aegis_mirror') ? 0.34 : 0.24;
    p.parryTimer = baseWin * (1 + g.parryWindow);
    p.parryCooldown = 1.12;
    this.spawnRing(p.x, p.y, 24, '#fde047', 0.22, 2);
    sound.play('click');

    let parried = false;
    for (const pr of this.projectiles) {
      if (!pr.fromPlayer && dist(p.x, p.y, pr.x, pr.y) <= 28 + pr.r) {
        this.reflectProjectile(pr);
        parried = true;
      }
    }
    if (parried) this.onParrySuccess(p.x, p.y);
    return true;
  }

  private reflectProjectile(pr: Projectile): void {
    pr.fromPlayer = true;
    pr.reflected = true;
    pr.homing = true;
    pr.damage = Math.max(36, pr.damage * 2.4 * this.getSkillPower());
    pr.color = '#fde047';
    pr.coreColor = '#ffffff';
    pr.life = 2.0;
    const target = this.nearestEnemy(pr.x, pr.y, 340);
    if (target) {
      const a = Math.atan2(target.y - pr.y, target.x - pr.x);
      const spd = Math.max(250, Math.hypot(pr.vx, pr.vy) * 1.45);
      pr.vx = Math.cos(a) * spd;
      pr.vy = Math.sin(a) * spd;
    } else {
      pr.vx = -pr.vx * 1.5;
      pr.vy = -pr.vy * 1.5;
    }
  }

  private onParrySuccess(x: number, y: number): void {
    const p = this.player;
    this.parriesCount += 1;
    p.mana = Math.min(p.maxMana, p.mana + p.maxMana * 0.32);
    p.invulnTimer = Math.max(p.invulnTimer, 0.45);
    p.parryRiposteTimer = this.hasEquipped('hlm_wanderer_hood') && this.hasMastery('hlm_wanderer_hood', 5) ? 4.0 : 2.5;
    p.parryCooldown = 0.22;
    if (this.hasRelic('aegis_mirror')) p.shield = Math.min(p.maxHp * 0.55, p.shield + 16);

    // Wanderer's Hood Passive: Oathkeeper's Focus + R3 Counter-Sight
    if (this.hasEquipped('hlm_wanderer_hood')) {
      p.mana = Math.min(p.maxMana, p.mana + 10);
      p.gearArtCooldown = Math.max(0, p.gearArtCooldown - 1.5);
      if (this.hasMastery('hlm_wanderer_hood', 3)) {
        p.shield = Math.min(p.maxHp * 0.65, p.shield + 16);
      }
    }

    // Astral Citadel Resonance: Perfect Parries fire 4 homing starlight bolts!
    if (this.hasResonance('astral_citadel')) {
      this.fireStarlightBarrage(4);
    }

    this.gainEquippedMasteryXp(18);
    this.hitStop = 0.085;
    this.shake(0.18, 5);
    this.flash('#fef08a', 0.22);
    this.spawnRing(x, y, 46, '#fde047', 0.28, 3);
    this.burstParticles(x, y, 16, '#fde047', 130);
    this.addFloatingText(x, y - 18, 'PERFECT PARRY!', '#fde047', 1.25);
    this.addCombo(3);
    sound.play('parry');
  }

  public triggerDash(): boolean {
    if (this.mode !== 'playing' || this.paused || this.pendingModal || this.activeCutscene) return false;
    const p = this.player;
    if (p.dashCooldown > 0 || p.dashTimer > 0) return false;
    const g = this.getGearStats();

    // Camera-relative dodge direction (camYaw = 0 matches cardinal N/S/E/W!)
    const rawX = (this.input.right ? 1 : 0) - (this.input.left ? 1 : 0) + this.input.moveJoyX;
    const rawY = (this.input.down ? 1 : 0) - (this.input.up ? 1 : 0) + this.input.moveJoyY;
    let dx = 0;
    let dy = 0;
    if (Math.hypot(rawX, rawY) < 0.1) {
      dx = Math.cos(p.aimAngle);
      dy = Math.sin(p.aimAngle);
    } else {
      const cy = Math.cos(this.input.camYaw);
      const sy = Math.sin(this.input.camYaw);
      dx = rawX * cy - rawY * sy;
      dy = rawX * sy + rawY * cy;
      const m = Math.hypot(dx, dy);
      dx /= m;
      dy /= m;
    }

    p.dashTimer = 0.15;
    const baseDashCd = this.hasRelic('phase_cloak') ? 0.7 : 0.95;
    p.dashCooldown = baseDashCd / (1 + g.dashCdr);
    p.invulnTimer = Math.max(p.invulnTimer, 0.24);
    p.dashVx = dx * 380;
    p.dashVy = dy * 380;
    p.stamina = Math.max(0, p.stamina - 14);
    p.dashBuffTimer = 2.5;

    // ZELDA FLURRY RUSH: Perfect-timed dodge right next to an enemy bullet or windup attack!
    const nearThreat =
      this.projectiles.some((pr) => !pr.fromPlayer && dist(p.x, p.y, pr.x, pr.y) <= 44 + pr.r) ||
      this.enemies.some((e) => dist(p.x, p.y, e.x, e.y) <= e.r + 36 && (e.telegraphTimer > 0 || e.aiState === 'attack' || e.aiState === 'windup'));
    if (nearThreat && p.flurryTimer <= 0) {
      p.flurryTimer = 2.4;
      this.flash('#38e8ff', 0.2);
      this.spawnRing(p.x, p.y, 56, '#fde047', 0.35, 3);
      this.addFloatingText(p.x, p.y - 24, '⚡ FLURRY RUSH!', '#fde047', 1.35);
      sound.play('parry');
    }

    // Ashen Warden Brigandine Passive: Nimble Footwork + R3 Skirmisher's Cadence
    if (this.hasEquipped('arm_ashen_brigandine')) {
      p.mana = Math.min(p.maxMana, p.mana + 6);
      if (this.hasMastery('arm_ashen_brigandine', 3)) {
        p.shield = Math.min(p.maxHp * 0.5, p.shield + 10);
      }
    }

    // Horizon Mantle Passive: Stardust Drift (slows & at R3 damages nearby chasers)
    if (this.hasEquipped('clk_horizon_mantle')) {
      const dmgDrift = this.hasMastery('clk_horizon_mantle', 3);
      for (const e of [...this.enemies]) {
        if (dist(p.x, p.y, e.x, e.y) <= 58 + e.r) {
          e.status.temporal = Math.max(e.status.temporal, 2.2);
          if (dmgDrift) this.damageEnemy(e, 18 * this.getSkillPower(), false, 'chrono', 0, 0, { ignoreShield: true });
        }
      }
    }

    // Wraithsilk Phantom Shroud Passive: Phantom Afterstrike
    if (this.hasEquipped('clk_wraithsilk')) {
      const isR3 = this.hasMastery('clk_wraithsilk', 3);
      for (const e of [...this.enemies]) {
        if (dist(p.x, p.y, e.x, e.y) <= 56 + e.r) {
          e.status.voidMark = Math.max(e.status.voidMark, 4.5);
          this.damageEnemy(e, 24 * this.getSkillPower(), isR3, 'void', 0, 0, { poiseDmg: 12, ignoreShield: true });
          if (isR3) p.mana = Math.min(p.maxMana, p.mana + 8);
        }
      }
    }

    // Starlight Seraph Mantle R5: Supernova Feathers
    if (this.hasEquipped('clk_starlight_wings') && this.hasMastery('clk_starlight_wings', 5)) {
      this.fireStarlightBarrage(3);
    }

    if (this.hasRelic('phase_cloak')) {
      const ox = p.x;
      const oy = p.y;
      this.spawnRing(ox, oy, 38, '#67e8f9', 0.26, 2);
      for (const e of [...this.enemies]) {
        if (dist(ox, oy, e.x, e.y) <= 42 + e.r) {
          this.damageEnemy(e, 22 * this.getSkillPower(), false, 'chrono', 0, 0, { poiseDmg: 10, ignoreShield: true });
        }
      }
    }
    this.burstParticles(p.x, p.y, 10, '#38e8ff', 80);
    sound.play('dash');
    return true;
  }

  // ===================== 6 ULTRA-ADVANCED SKILLS + 6 FUSION COMBOS =====================
  public castSkill(skillId: SkillId): boolean {
    if (this.mode !== 'playing' || this.paused || this.pendingModal) return false;
    const p = this.player;
    const def = SKILL_MAP[skillId];

    if (!this.isSkillUnlocked(skillId)) {
      this.addFloatingText(p.x, p.y - 16, 'SKILL LOCKED · AWAKEN IN RIFT', '#94a3b8', 0.85);
      sound.play('click');
      return false;
    }

    // Recast Phantom Mirage: SWAP positions & detonate!
    if (skillId === 'clone' && this.clones.length > 0) {
      const cl = this.clones[0];
      const ox = p.x;
      const oy = p.y;
      p.x = cl.x;
      p.y = cl.y;
      p.invulnTimer = Math.max(p.invulnTimer, 0.42);
      this.detonateClone(cl, this.hasEvo('clone_nova') ? 1.85 : 1.1);
      this.clones.shift();
      this.bolts.push({ points: this.jaggedPath(ox, oy, p.x, p.y, 6), color: '#fde047', life: 0.28, maxLife: 0.28, width: 2.5 });
      this.addFloatingText(p.x, p.y - 16, 'MIRAGE SWAP!', '#fde047', 1.15);
      sound.play('judgment');
      this.emitUi();
      return true;
    }

    if (p.cooldowns[skillId] > 0) return false;
    if (p.mana < def.manaCost) {
      this.addFloatingText(p.x, p.y - 14, 'LOW MANA · STRIKE OR PARRY', '#94a3b8', 0.85);
      return false;
    }

    p.mana -= def.manaCost;
    p.cooldowns[skillId] = def.cooldown / this.getCooldownScale();
    const power = this.getSkillPower();
    const targetX = clamp(this.camX + this.input.mouseX, 24, this.worldW - 24);
    const targetY = clamp(this.camY + this.input.mouseY, 40, this.worldH - 24);
    let castX = targetX;
    let castY = targetY;

    switch (skillId) {
      case 'chrono': {
        castX = p.x;
        castY = p.y;
        const r = this.hasEvo('chrono_eternal') ? 124 : 98;
        const dur = (this.hasEvo('chrono_eternal') ? 6.4 : 4.4) + (this.hasRelic('hourglass') ? 1.2 : 0);
        this.zones.push({
          id: this.nextId++,
          kind: 'chrono',
          x: castX,
          y: castY,
          r,
          life: dur,
          maxLife: dur,
          tickTimer: 0,
          damage: 0,
          fused: false,
        });
        this.spawnRing(castX, castY, r, '#38e8ff', 0.36, 3);
        this.flash('#38e8ff', 0.14);
        this.shake(0.14, 3);
        sound.play('chrono');
        break;
      }

      case 'blink': {
        const maxChain = this.hasEvo('blink_conduit') ? 7 : 4;
        const hitSet = new Set<number>();
        let cx = p.x;
        let cy = p.y;
        const chained: Enemy[] = [];
        for (let step = 0; step < maxChain; step++) {
          let best: Enemy | null = null;
          let bestD = 160;
          for (const e of this.enemies) {
            if (hitSet.has(e.id)) continue;
            const d = dist(cx, cy, e.x, e.y);
            if (d < bestD) {
              bestD = d;
              best = e;
            }
          }
          if (!best) break;
          hitSet.add(best.id);
          chained.push(best);
          this.bolts.push({ points: this.jaggedPath(cx, cy, best.x, best.y, 7), color: '#60f3ff', life: 0.32, maxLife: 0.32, width: 2.5 });
          this.afterimages.push({ x: cx, y: cy, facingLeft: p.facingX < 0, color: '#60f3ff', life: 0.35, maxLife: 0.35 });
          cx = best.x;
          cy = best.y;
        }
        if (chained.length === 0) {
          const a = Math.atan2(targetY - p.y, targetX - p.x);
          const nx = clamp(p.x + Math.cos(a) * 105, 24, this.worldW - 24);
          const ny = clamp(p.y + Math.sin(a) * 105, 40, this.worldH - 24);
          if (!this.collidesWall(nx, ny, p.r, false)) {
            this.bolts.push({ points: this.jaggedPath(p.x, p.y, nx, ny, 6), color: '#60f3ff', life: 0.25, maxLife: 0.25, width: 2 });
            p.x = nx;
            p.y = ny;
          }
          castX = p.x;
          castY = p.y;
        } else {
          const last = chained[chained.length - 1];
          // Land BEHIND the target — great for flanking Aegis Templars!
          const landX = clamp(last.x + (last.x > p.x ? 18 : -18), 24, this.worldW - 24);
          const landY = clamp(last.y, 40, this.worldH - 24);
          if (!this.collidesWall(landX, landY, p.r, false)) {
            p.x = landX;
            p.y = landY;
          }
          p.invulnTimer = Math.max(p.invulnTimer, 0.36);
          castX = last.x;
          castY = last.y;
          let killedAny = false;
          for (const e of chained) {
            e.status.shock = Math.max(e.status.shock, 3.8);
            const preHp = e.hp;
            this.damageEnemy(e, 22 * power, false, 'lightning', 0, 0, { poiseDmg: 14, ignoreShield: true });
            if (preHp > 0 && e.hp <= 0) killedAny = true;
            e.judgmentTimer = 0.48;
            e.judgmentDamage = (this.hasEvo('blink_rend') ? 40 : 25) * power;
            if (this.hasEvo('blink_conduit')) {
              this.fireChainLightning(e.x, e.y, 13 * power, 2, e.id);
            }
          }
          if (killedAny && this.hasEvo('blink_reset')) {
            p.cooldowns.blink *= 0.55;
            p.mana = Math.min(p.maxMana, p.mana + 16);
            this.addFloatingText(p.x, p.y - 22, 'BLINK RESET!', '#60f3ff', 1.05);
          }
        }
        this.hitStop = 0.045;
        this.shake(0.16, 4);
        sound.play('blink');
        break;
      }

      case 'vortex': {
        this.zones.push({
          id: this.nextId++,
          kind: 'vortex',
          x: castX,
          y: castY,
          r: 82,
          life: 3.4,
          maxLife: 3.4,
          tickTimer: 0,
          damage: 14 * power,
          fused: false,
        });
        this.addDecal(castX, castY, 34, 'void', 0.34);
        if (this.hasEvo('vortex_twin')) {
          const tx = clamp(castX + 46, 42, this.worldW - 42);
          const ty = clamp(castY - 22, 54, this.worldH - 42);
          this.zones.push({
            id: this.nextId++,
            kind: 'vortex',
            x: tx,
            y: ty,
            r: 62,
            life: 3.0,
            maxLife: 3.0,
            tickTimer: 0,
            damage: 11 * power,
            fused: false,
          });
          this.addDecal(tx, ty, 24, 'void', 0.28);
        }
        this.spawnRing(castX, castY, 82, '#34d399', 0.32, 2.5);
        sound.play('vortex');
        break;
      }

      case 'solar': {
        this.triggerSolarImpact(castX, castY, 50, 34 * power, power);
        if (this.hasEvo('solar_meteor')) {
          for (let i = 0; i < 3; i++) {
            const a = (i / 3) * Math.PI * 2 + Math.random() * 0.6;
            const mx = clamp(castX + Math.cos(a) * 46, 32, this.worldW - 32);
            const my = clamp(castY + Math.sin(a) * 46, 48, this.worldH - 32);
            this.triggerSolarImpact(mx, my, 36, 22 * power, power);
          }
        }
        p.solarBladesTimer = 6.8;
        p.solarBladeCount = this.hasEvo('solar_corona') ? 5 : 3;
        sound.play('solar');
        break;
      }

      case 'cryo': {
        castX = p.x;
        castY = p.y;
        const r = 88;
        const freezeDur = this.hasEvo('cryo_aegis') ? 3.4 : 2.2;
        if (this.hasEvo('cryo_aegis')) {
          p.shield = Math.min(p.maxHp * 0.6, p.shield + 18);
        }
        this.addDecal(castX, castY, 44, 'frost', 0.36);
        this.spawnRing(castX, castY, r, '#7dd3fc', 0.34, 3.5);
        this.burstParticles(castX, castY, 26, '#bae6fd', 150);
        for (const e of [...this.enemies]) {
          const d = dist(castX, castY, e.x, e.y);
          if (d <= r + e.r) {
            // Bosses resist freeze until staggered; regulars freeze solid!
            const fd = e.isBoss ? (e.staggerTimer > 0 ? freezeDur * 0.65 : freezeDur * 0.25) : freezeDur;
            e.status.freeze = Math.max(e.status.freeze, fd);
            this.damageEnemy(e, 26 * power, false, 'cryo', 0, 0, { poiseDmg: 22, ignoreShield: true });
          }
        }
        if (this.hasEvo('cryo_spires')) {
          for (let i = 0; i < 4; i++) {
            const a = (i / 4) * Math.PI * 2 + 0.4;
            this.zones.push({
              id: this.nextId++,
              kind: 'glacial_spire',
              x: clamp(castX + Math.cos(a) * 46, 30, this.worldW - 30),
              y: clamp(castY + Math.sin(a) * 46, 46, this.worldH - 30),
              r: 16,
              life: 6.2,
              maxLife: 6.2,
              tickTimer: 0,
              damage: 12 * power,
              fused: false,
            });
          }
        }
        this.shake(0.14, 3.5);
        sound.play('cryo');
        break;
      }

      case 'clone': {
        castX = p.x;
        castY = p.y;
        const count = this.hasEvo('clone_twin') ? 2 : 1;
        for (let i = 0; i < count; i++) {
          const a = p.aimAngle + (i === 0 ? 0.6 : -0.6);
          const cx = clamp(p.x + Math.cos(a) * 26, 26, this.worldW - 26);
          const cy = clamp(p.y + Math.sin(a) * 26, 44, this.worldH - 26);
          this.clones.push({
            id: this.nextId++,
            x: cx,
            y: cy,
            vx: 0,
            vy: 0,
            life: 8.5,
            maxLife: 8.5,
            attackTimer: 0.25,
            facingLeft: p.facingX < 0,
            walkCycle: 0,
            scarf: Array.from({ length: 6 }, () => ({ x: cx, y: cy })),
          });
          this.spawnRing(cx, cy, 32, '#f59e0b', 0.28, 2);
          this.burstParticles(cx, cy, 14, '#fde047', 90);
        }
        sound.play('clone');
        break;
      }
    }

    const prevFusions = this.fusionsCount;
    this.checkAndTriggerFusion(skillId, castX, castY);
    this.triggerCinderRetaliation();

    // Archon's Celestial Diadem Passive: Temporal Echo (30%/R5 50% CD refund + homing chrono shards!)
    if (this.hasEquipped('hlm_archon_halo')) {
      const chance = this.hasMastery('hlm_archon_halo', 5) ? 0.5 : 0.3;
      if (Math.random() < chance) {
        p.cooldowns[skillId] *= 0.65;
        const shards = this.hasMastery('hlm_archon_halo', 5) ? 3 : 1;
        this.fireStarlightBarrage(shards);
        this.addFloatingText(p.x, p.y - 20, 'TEMPORAL ECHO!', '#fde047', 1.0);
      }
    }

    // Starlight Seraph Mantle Passive: Constellation Barrage on Fusion Combo!
    if (this.fusionsCount > prevFusions && this.hasEquipped('clk_starlight_wings')) {
      this.fireStarlightBarrage(this.hasResonance('seraph_seventh_hour') ? 8 : 5);
      this.gainEquippedMasteryXp(20);
    } else {
      this.gainEquippedMasteryXp(6);
    }

    this.lastSkillCast = { id: skillId, x: castX, y: castY, timer: 3.6 };
    this.emitUi();
    return true;
  }

  private triggerSolarImpact(x: number, y: number, r: number, dmg: number, power: number): void {
    this.zones.push({
      id: this.nextId++,
      kind: 'solar',
      x,
      y,
      r,
      life: 3.8,
      maxLife: 3.8,
      tickTimer: 0,
      damage: 11 * power,
      fused: false,
    });
    this.addDecal(x, y, r * 0.72, 'scorch', 0.44);
    this.spawnRing(x, y, r, '#ff9636', 0.32, 3);
    this.burstParticles(x, y, 22, '#fb923c', 140);
    this.shake(0.18, 4.5);
    for (const e of [...this.enemies]) {
      if (dist(x, y, e.x, e.y) <= r + e.r) {
        e.status.burn = Math.max(e.status.burn, 4.2);
        e.status.burnDps = Math.max(e.status.burnDps, 9.5 * power);
        this.damageEnemy(e, dmg, false, 'solar', 0, 0, { poiseDmg: 18, ignoreShield: true });
      }
    }
  }

  private checkAndTriggerFusion(castSkill: SkillId, x: number, y: number): void {
    const power = this.getSkillPower() * (this.hasRelic('prism_core') ? 1.35 : 1.0);
    let triggered: FusionDef | null = null;

    if (castSkill !== 'clone' && this.clones.length > 0) {
      triggered = FUSIONS.find((f) => f.id === 'dual_resonance')!;
      for (const cl of this.clones) {
        this.spawnRing(cl.x, cl.y, 64, '#fde047', 0.35, 2.5);
        this.burstParticles(cl.x, cl.y, 18, '#fde047', 130);
        for (const e of [...this.enemies]) {
          if (dist(cl.x, cl.y, e.x, e.y) <= 70 + e.r) {
            this.damageEnemy(e, 34 * power, true, 'chrono', 0, 0, { poiseDmg: 28, ignoreShield: true });
          }
        }
      }
    }

    const prev = this.lastSkillCast && this.lastSkillCast.timer > 0 ? this.lastSkillCast.id : null;
    const candidate = prev ? getFusionPartner(prev, castSkill) : null;

    const vortexZone = this.zones.find((z) => z.kind === 'vortex' && !z.fused);
    const solarZone = this.zones.find((z) => z.kind === 'solar' && !z.fused);
    const chronoZone = this.zones.find((z) => z.kind === 'chrono' && !z.fused);

    if ((castSkill === 'solar' && vortexZone) || (castSkill === 'vortex' && solarZone) || candidate?.id === 'supernova_quasar') {
      const f = FUSIONS.find((q) => q.id === 'supernova_quasar')!;
      const zx = vortexZone?.x ?? solarZone?.x ?? x;
      const zy = vortexZone?.y ?? solarZone?.y ?? y;
      if (vortexZone) {
        vortexZone.kind = 'quasar';
        vortexZone.fused = true;
        vortexZone.r = 104;
        vortexZone.life = 3.8;
        vortexZone.maxLife = 3.8;
        vortexZone.damage = 28 * power;
      } else {
        this.zones.push({ id: this.nextId++, kind: 'quasar', x: zx, y: zy, r: 104, life: 3.8, maxLife: 3.8, tickTimer: 0, damage: 28 * power, fused: true });
      }
      this.addDecal(zx, zy, 52, 'scorch', 0.5);
      this.spawnRing(zx, zy, 120, f.color, 0.45, 4);
      this.burstParticles(zx, zy, 34, '#fde047', 190);
      for (const e of [...this.enemies]) {
        if (dist(zx, zy, e.x, e.y) <= 122 + e.r) {
          e.status.burn = Math.max(e.status.burn, 5);
          e.status.burnDps = Math.max(e.status.burnDps, 15 * power);
          this.damageEnemy(e, 54 * power, true, 'solar', 0, 0, { poiseDmg: 48, ignoreShield: true });
        }
      }
      triggered = f;
    } else if ((castSkill === 'blink' && this.enemies.some((e) => e.status.freeze > 0)) || candidate?.id === 'superconduct_shatter') {
      const f = FUSIONS.find((q) => q.id === 'superconduct_shatter')!;
      for (const e of [...this.enemies]) {
        if (e.status.freeze > 0 || dist(x, y, e.x, e.y) < 150) {
          this.spawnRing(e.x, e.y, 68, '#38bdf8', 0.34, 3);
          this.fireChainLightning(e.x, e.y, 44 * power, 4);
          this.damageEnemy(e, 46 * power, true, 'lightning', 0, 0, { poiseDmg: 42, ignoreShield: true });
        }
      }
      triggered = f;
    } else if ((castSkill === 'blink' && chronoZone) || (castSkill === 'chrono' && prev === 'blink') || candidate?.id === 'judgment_cut_end') {
      const f = FUSIONS.find((q) => q.id === 'judgment_cut_end')!;
      const cx = chronoZone?.x ?? this.player.x;
      const cy = chronoZone?.y ?? this.player.y;
      const cr = chronoZone?.r ?? 112;
      if (chronoZone) chronoZone.fused = true;
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        this.bolts.push({
          points: this.jaggedPath(cx + Math.cos(a) * cr, cy + Math.sin(a) * cr, cx - Math.cos(a) * cr, cy - Math.sin(a) * cr, 5),
          color: '#facc15',
          life: 0.42,
          maxLife: 0.42,
          width: 2.2,
        });
      }
      this.spawnRing(cx, cy, cr + 20, '#facc15', 0.45, 4);
      for (const e of [...this.enemies]) {
        if (dist(cx, cy, e.x, e.y) <= cr + 34) {
          this.damageEnemy(e, 60 * power, true, 'chrono', 0, 0, { poiseDmg: 52, ignoreShield: true });
        }
      }
      triggered = f;
    } else if (candidate?.id === 'thermal_meltdown') {
      const f = FUSIONS.find((q) => q.id === 'thermal_meltdown')!;
      this.spawnRing(x, y, 128, f.color, 0.46, 4.5);
      this.burstParticles(x, y, 36, '#fda4af', 200);
      for (const e of [...this.enemies]) {
        if (dist(x, y, e.x, e.y) <= 135 + e.r) {
          this.damageEnemy(e, 58 * power, true, 'solar', 0, 0, { poiseDmg: 46, ignoreShield: true });
        }
      }
      triggered = f;
    } else if ((castSkill === 'vortex' && chronoZone) || (castSkill === 'chrono' && vortexZone) || candidate?.id === 'event_horizon') {
      const f = FUSIONS.find((q) => q.id === 'event_horizon')!;
      if (vortexZone) {
        vortexZone.fused = true;
        vortexZone.life += 2.5;
        vortexZone.maxLife += 2.5;
        vortexZone.damage *= 1.7;
        vortexZone.r = Math.max(vortexZone.r, 110);
        this.spawnRing(vortexZone.x, vortexZone.y, 118, f.color, 0.42, 3.5);
      }
      for (const e of [...this.enemies]) {
        if (dist(x, y, e.x, e.y) <= 135) {
          e.status.temporal = Math.max(e.status.temporal, 4.2);
          this.damageEnemy(e, 44 * power, true, 'void', 0, 0, { poiseDmg: 40, ignoreShield: true });
        }
      }
      triggered = f;
    }

    if (triggered) {
      this.fusionsCount += 1;
      this.meta.fusionsTriggered += 1;
      this.score += 350;
      this.addCombo(5);
      this.hitStop = 0.09;
      this.shake(0.28, 7);
      this.flash(triggered.color, 0.24);
      if (this.hasRelic('prism_core')) {
        this.player.mana = Math.min(this.player.maxMana, this.player.mana + 22);
      }
      this.fusionBanner = { name: triggered.name, desc: triggered.desc, color: triggered.color, timer: 2.8 };
      sound.play('fusion');
    }
  }

  private detonateClone(cl: ShadowClone, mult = 1.0): void {
    const dmg = 42 * this.getSkillPower() * mult;
    this.spawnRing(cl.x, cl.y, 84, '#f59e0b', 0.36, 3.5);
    this.burstParticles(cl.x, cl.y, 26, '#fde047', 160);
    this.shake(0.18, 4.5);
    for (const e of [...this.enemies]) {
      if (dist(cl.x, cl.y, e.x, e.y) <= 88 + e.r) {
        this.damageEnemy(e, dmg, true, 'chrono', 0, 0, { poiseDmg: 35 * mult, ignoreShield: true });
      }
    }
  }

  private fireChainLightning(sx: number, sy: number, dmg: number, bounces: number, skipId = -1): void {
    const hit = new Set<number>(skipId >= 0 ? [skipId] : []);
    let cx = sx;
    let cy = sy;
    for (let i = 0; i < bounces; i++) {
      let best: Enemy | null = null;
      let bestD = 145;
      for (const e of this.enemies) {
        if (hit.has(e.id)) continue;
        const d = dist(cx, cy, e.x, e.y);
        if (d < bestD) {
          bestD = d;
          best = e;
        }
      }
      if (!best) break;
      hit.add(best.id);
      this.bolts.push({ points: this.jaggedPath(cx, cy, best.x, best.y, 6), color: '#60f3ff', life: 0.24, maxLife: 0.24, width: 2 });
      best.status.shock = Math.max(best.status.shock, 3.0);
      this.damageEnemy(best, dmg, false, 'lightning', 0, 0, { poiseDmg: 8, ignoreShield: true });
      cx = best.x;
      cy = best.y;
    }
  }

  private spawnIceSplinters(x: number, y: number, count: number, dmg: number): void {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + Math.random() * 0.25;
      this.projectiles.push({
        id: this.nextId++,
        fromPlayer: true,
        x,
        y,
        vx: Math.cos(a) * 235,
        vy: Math.sin(a) * 235,
        r: 4,
        damage: dmg,
        color: '#7dd3fc',
        coreColor: '#ffffff',
        element: 'cryo',
        life: 0.7,
        pierce: 1,
        homing: false,
      });
    }
  }

  // ===================== MAIN UPDATE TICK =====================
  public update(rawDt: number): void {
    const dt = Math.min(0.05, Math.max(0, rawDt));
    this.time += dt;
    if (this.mode !== 'playing' || this.paused || this.pendingModal || this.activeCutscene) return;

    this.elapsedSec += dt;

    if (this.fusionBanner) {
      this.fusionBanner.timer -= dt;
      if (this.fusionBanner.timer <= 0) this.fusionBanner = null;
    }
    if (this.loreToast) {
      this.loreToast.timer -= dt;
      if (this.loreToast.timer <= 0) this.loreToast = null;
    }
    if (this.roomTitleBanner) {
      this.roomTitleBanner.timer -= dt;
      if (this.roomTitleBanner.timer <= 0) this.roomTitleBanner = null;
    }
    if (this.lastSkillCast) {
      this.lastSkillCast.timer -= dt;
      if (this.lastSkillCast.timer <= 0) this.lastSkillCast = null;
    }
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.comboCount = 0;
    }
    if (this.shakeTime > 0) this.shakeTime = Math.max(0, this.shakeTime - dt);
    if (this.screenFlash > 0) this.screenFlash = Math.max(0, this.screenFlash - dt * 2.5);

    if (this.hitStop > 0) {
      this.hitStop = Math.max(0, this.hitStop - dt);
      return;
    }

    const worldDt = this.player.flurryTimer > 0 ? dt * 0.25 : dt;
    this.updatePendingSpawns(worldDt);
    this.updatePlayer(dt);
    this.updateClones(dt);
    this.updateZones(worldDt);
    this.updateEnemies(worldDt);
    this.updateProjectiles(worldDt);
    this.updatePickups(dt);
    this.updateVfx(dt);

    const lookX = (this.input.mouseX - CANVAS_W / 2) * 0.14;
    const lookY = (this.input.mouseY - CANVAS_H / 2) * 0.14;
    const targetCamX = clamp(this.player.x + lookX - CANVAS_W / 2, 0, Math.max(0, this.worldW - CANVAS_W));
    const targetCamY = clamp(this.player.y + lookY - CANVAS_H / 2, 0, Math.max(0, this.worldH - CANVAS_H));
    this.camX += (targetCamX - this.camX) * Math.min(1, dt * 8.5);
    this.camY += (targetCamY - this.camY) * Math.min(1, dt * 8.5);

    if (Math.random() < dt * 9 && this.particles.length < 180) {
      this.particles.push({
        x: this.camX + Math.random() * CANVAS_W,
        y: this.camY + Math.random() * CANVAS_H,
        vx: (Math.random() - 0.5) * 14,
        vy: -8 - Math.random() * 14,
        size: Math.random() < 0.5 ? 1.5 : 2,
        color: this.biome.particleColor,
        life: 1.8 + Math.random() * 1.4,
        maxLife: 3.2,
        glow: true,
      });
    }

    if (!this.openWorld && !this.roomCleared && this.enemies.length === 0 && this.pendingSpawns.length === 0) {
      if (this.wave < this.totalWaves) {
        this.wave += 1;
        this.spawnWave(this.wave, false);
      } else {
        this.onRoomCleared();
      }
    }
  }

  private updatePendingSpawns(dt: number): void {
    for (let i = this.pendingSpawns.length - 1; i >= 0; i--) {
      const sp = this.pendingSpawns[i];
      sp.timer -= dt;
      if (sp.timer <= 0) {
        this.pendingSpawns.splice(i, 1);
        this.spawnEnemy(sp.kind, sp.x, sp.y, sp.isElite, sp.affix);
        this.spawnRing(sp.x, sp.y, 26, sp.isElite ? '#f59e0b' : '#38e8ff', 0.25, 2);
        this.burstParticles(sp.x, sp.y, 12, sp.isElite ? '#f59e0b' : '#5eead4', 95);
      }
    }
  }

  private updatePlayer(dt: number): void {
    const p = this.player;
    const g = this.getGearStats();
    const inChrono = this.isInsideOwnChrono(p.x, p.y);
    const haste = inChrono ? 1.32 : 1.0;

    for (const id of Object.keys(p.cooldowns) as SkillId[]) {
      if (p.cooldowns[id] > 0) {
        p.cooldowns[id] = Math.max(0, p.cooldowns[id] - dt * (inChrono && this.hasEvo('chrono_haste') ? 1.22 : 1));
      }
    }
    p.gearArtCooldown = Math.max(0, p.gearArtCooldown - dt);
    p.gearArtAnim = Math.max(0, p.gearArtAnim - dt);
    p.flurryTimer = Math.max(0, p.flurryTimer - dt);
    p.dashBuffTimer = Math.max(0, p.dashBuffTimer - dt);
    p.attackCooldown = Math.max(0, p.attackCooldown - dt);
    p.attackSwingTimer = Math.max(0, p.attackSwingTimer - dt);
    p.dashCooldown = Math.max(0, p.dashCooldown - dt);
    p.flaskCooldown = Math.max(0, p.flaskCooldown - dt);
    p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    p.parryTimer = Math.max(0, p.parryTimer - dt);
    p.parryCooldown = Math.max(0, p.parryCooldown - dt);
    p.parryRiposteTimer = Math.max(0, p.parryRiposteTimer - dt);
    p.hurtFlash = Math.max(0, p.hurtFlash - dt * 4);
    p.landSquash = Math.max(0, p.landSquash - dt * 4.5);
    p.hazardTick = Math.max(0, p.hazardTick - dt);
    if (p.comboResetTimer > 0) {
      p.comboResetTimer -= dt;
      if (p.comboResetTimer <= 0) p.comboStep = 0;
    }

    // Sovereign Astral Aegis R5: Immortal Bastion (+4 Shield every 3s in combat)
    if (this.hasEquipped('arm_sovereign_aegis') && this.hasMastery('arm_sovereign_aegis', 5) && !this.roomCleared) {
      p.shieldRegenTimer += dt;
      if (p.shieldRegenTimer >= 3.0) {
        p.shieldRegenTimer = 0;
        if (p.shield < 45) p.shield = Math.min(45, p.shield + 4);
      }
    }

    let manaRegen = (4.4 + p.passives.chronomancer * 1.1) * (1 + g.manaRegen) * (inChrono ? 1.35 : 1);
    if (this.hasPact('glass_clock')) manaRegen *= 1.4;
    p.mana = Math.min(p.maxMana, p.mana + manaRegen * dt);

    // 3D Vertical Jump & Zelda Astral Paraglider Physics
    const wasAirborne = p.z > 2;
    if (p.z > 0 || p.vz > 0) {
      if (p.gliding && p.stamina > 0) {
        p.stamina = Math.max(0, p.stamina - 16 * dt);
        p.vz = Math.max(-22, p.vz - 120 * dt);
        if (p.stamina <= 0) p.gliding = false;
      } else {
        p.gliding = false;
        p.vz -= 440 * dt;
      }
      p.z += p.vz * dt;
      if (p.z <= 0) {
        p.z = 0;
        p.vz = 0;
        p.gliding = false;
        if (wasAirborne) {
          p.landSquash = 1.0;
          this.burstParticles(p.x, p.y, 7, '#7dd3fc', 48);
        }
      }
    }

    // Validate Z-Target Lock-On
    let lockedEnemy: Enemy | null = null;
    if (p.lockTargetId !== null) {
      lockedEnemy = this.enemies.find((e) => e.id === p.lockTargetId) ?? null;
      if (!lockedEnemy) p.lockTargetId = null;
    }

    if (p.dashTimer > 0) {
      p.dashTimer -= dt;
      this.moveCircle(p, p.dashVx * dt, p.dashVy * dt, false);
      this.afterimages.push({ x: p.x, y: p.y, facingLeft: p.facingX < 0, color: this.getActiveDye().scarfA, life: 0.22, maxLife: 0.22 });
    } else {
      const rawX = (this.input.right ? 1 : 0) - (this.input.left ? 1 : 0) + this.input.moveJoyX;
      const rawY = (this.input.down ? 1 : 0) - (this.input.up ? 1 : 0) + this.input.moveJoyY;
      const mag = Math.hypot(rawX, rawY);
      const inHazard = p.z < 10 && this.isInHazard(p.x, p.y, p.r * 0.7);
      const wantsSprint = this.input.sprint && mag > 0.1 && p.stamina > 4 && !p.gliding;
      p.sprinting = wantsSprint;
      if (wantsSprint) {
        p.stamina = Math.max(0, p.stamina - 22 * dt);
      } else if (!p.gliding) {
        p.stamina = Math.min(p.maxStamina, p.stamina + 28 * dt);
      }

      const dashSpdBuff = p.dashBuffTimer > 0 && this.hasEquipped('hlm_tempest_visor') && this.hasMastery('hlm_tempest_visor', 5) ? 0.15 : 0;
      const speedMult =
        (inHazard ? 0.68 : 1.0) *
        (1 + g.moveSpeed + dashSpdBuff) *
        (wantsSprint ? 1.34 : 1.0) *
        (p.gliding ? 1.2 : 1.0);

      if (mag > 0.05) {
        const cy = Math.cos(this.input.camYaw);
        const sy = Math.sin(this.input.camYaw);
        const nx = rawX / Math.max(1, mag);
        const ny = rawY / Math.max(1, mag);
        const mx = nx * cy - ny * sy;
        const my = nx * sy + ny * cy;
        const speed = 136 * haste * speedMult;
        p.vx += (mx * speed - p.vx) * Math.min(1, dt * 14);
        p.vy += (my * speed - p.vy) * Math.min(1, dt * 14);
        p.facingX = mx;
        p.facingY = my;
        if (!lockedEnemy) {
          const desiredAngle = Math.atan2(my, mx);
          const turnDelta = angleDiff(p.aimAngle, desiredAngle);
          p.aimAngle += turnDelta * Math.min(1, dt * 14);
          p.turnBank += (clamp(turnDelta * 0.5, -0.35, 0.35) - p.turnBank) * Math.min(1, dt * 10);
        }
        p.walkCycle += dt * (wantsSprint ? 15.5 : 11.2) * haste;
        // Emit subtle water-splash / stone-dust puff on every foot-plant while running on ground!
        if (p.z <= 1) {
          const halfCycle = Math.floor(p.walkCycle / Math.PI);
          if (halfCycle !== this.lastStepHalfCycle) {
            this.lastStepHalfCycle = halfCycle;
            this.particles.push({
              x: p.x + (Math.random() - 0.5) * 6,
              y: p.y + (Math.random() - 0.5) * 6,
              vx: -mx * 16 + (Math.random() - 0.5) * 14,
              vy: -my * 16 + (Math.random() - 0.5) * 14,
              size: wantsSprint ? 2.2 : 1.6,
              color: this.biome.id === 1 ? '#fb923c' : '#7dd3fc',
              life: 0.28,
              maxLife: 0.28,
              glow: true,
            });
          }
        }
      } else {
        p.vx *= Math.pow(0.001, dt);
        p.vy *= Math.pow(0.001, dt);
        p.turnBank *= Math.pow(0.01, dt);
      }

      const curSpeed = Math.hypot(p.vx, p.vy);
      const targetBlend = p.z > 2 ? 0 : clamp(curSpeed / 135, 0, 1);
      p.runBlend += (targetBlend - p.runBlend) * Math.min(1, dt * 12);

      this.moveCircle(p, p.vx * dt, p.vy * dt, false);

      // Dynamic Zelda Open-World Region Discovery & Biome Transition!
      if (this.openWorld) {
        const reg = getRegionAt(p.x, p.y);
        if (reg.id !== this.currentRegionId) {
          this.currentRegionId = reg.id;
          this.floor = reg.biomeIndex + 1;
          this.roomTitleBanner = { title: reg.name, subtitle: reg.subtitle, timer: 3.4 };
          this.emitUi();
        }
      }

      if (inHazard && p.hazardTick <= 0 && p.invulnTimer <= 0) {
        p.hazardTick = 0.55;
        this.damagePlayer(9 + this.floor * 3, p.x, p.y);
      }
    }

    // Smooth auto-aim onto Z-targeted enemy (or nearby foe when attacking in 3D!)
    if (lockedEnemy) {
      p.aimAngle = Math.atan2(lockedEnemy.y - p.y, lockedEnemy.x - p.x);
      p.facingX = Math.cos(p.aimAngle);
      p.facingY = Math.sin(p.aimAngle);
    } else if (this.input.attack) {
      const near = this.nearestEnemy(p.x, p.y, 92);
      if (near) {
        p.aimAngle = Math.atan2(near.y - p.y, near.x - p.x);
        p.facingX = Math.cos(p.aimAngle);
        p.facingY = Math.sin(p.aimAngle);
      }
    }

    if (this.input.attack && p.attackCooldown <= 0) {
      this.triggerAttack();
    }

    if (p.parryTimer > 0) {
      for (const pr of this.projectiles) {
        if (!pr.fromPlayer && dist(p.x, p.y, pr.x, pr.y) <= 24 + pr.r) {
          this.reflectProjectile(pr);
          this.onParrySuccess(p.x, p.y);
          p.parryTimer = 0;
          break;
        }
      }
    }

    if (p.solarBladesTimer > 0) {
      p.solarBladesTimer -= dt;
      p.solarBladesAngle += dt * (this.hasEvo('solar_corona') ? 6.2 : 4.4);
      const bladeR = 30;
      const dmg = (this.hasEvo('solar_corona') ? 13 : 9) * this.getSkillPower();
      for (let i = 0; i < p.solarBladeCount; i++) {
        const a = p.solarBladesAngle + (i / p.solarBladeCount) * Math.PI * 2;
        const bx = p.x + Math.cos(a) * bladeR;
        const by = p.y + Math.sin(a) * bladeR;
        for (const e of [...this.enemies]) {
          if (dist(bx, by, e.x, e.y) <= e.r + 7 && e.hurtFlash <= 0.05) {
            e.status.burn = Math.max(e.status.burn, 2.8);
            e.status.burnDps = Math.max(e.status.burnDps, 8 * this.getSkillPower());
            this.damageEnemy(e, dmg, false, 'solar', Math.cos(a) * 40, Math.sin(a) * 40, { poiseDmg: 4, srcX: bx, srcY: by });
          }
        }
      }
    }

    // Twin Verlet flowing luminous scarves (dissolving into stardust like the reference artwork!)
    const windX = -Math.cos(p.aimAngle) * 26 - p.vx * 0.25;
    const stepScarf = (nodes: { x: number; y: number }[], offY: number, phase: number, seg: number) => {
      nodes[0].x = p.x - (Math.cos(p.aimAngle) >= 0 ? 3 : -3);
      nodes[0].y = p.y - 4 + offY;
      for (let i = 1; i < nodes.length; i++) {
        const prev = nodes[i - 1];
        const cur = nodes[i];
        cur.x += windX * dt;
        cur.y += (Math.sin(this.time * 8.5 + i * 0.75 + phase) * 20 - 4) * dt;
        const dx = cur.x - prev.x;
        const dy = cur.y - prev.y;
        const d = Math.hypot(dx, dy) || 0.01;
        if (d > seg) {
          cur.x = prev.x + (dx / d) * seg;
          cur.y = prev.y + (dy / d) * seg;
        }
      }
    };
    stepScarf(p.scarf, -1, 0, 3.2);
    stepScarf(p.scarfB, 2, 1.8, 3.0);
  }

  private updateClones(dt: number): void {
    for (let i = this.clones.length - 1; i >= 0; i--) {
      const cl = this.clones[i];
      cl.life -= dt;
      if (cl.life <= 0) {
        this.detonateClone(cl, this.hasEvo('clone_nova') ? 1.65 : 0.9);
        this.clones.splice(i, 1);
        continue;
      }
      const target = this.nearestEnemy(cl.x, cl.y, 260);
      if (target) {
        const d = dist(cl.x, cl.y, target.x, target.y);
        const a = Math.atan2(target.y - cl.y, target.x - cl.x);
        cl.facingLeft = Math.cos(a) < 0;
        if (d > 26) {
          this.moveCircle({ x: cl.x, y: cl.y, r: 7 }, Math.cos(a) * 105 * dt, Math.sin(a) * 105 * dt, false, (nx, ny) => {
            cl.x = nx;
            cl.y = ny;
          });
          cl.walkCycle += dt * 9;
        }
        cl.attackTimer -= dt;
        if (cl.attackTimer <= 0 && d <= 48) {
          cl.attackTimer = 0.6;
          const mult = this.hasEvo('clone_echo') ? 0.65 : 0.4;
          this.slashes.push({ x: cl.x, y: cl.y, angle: a, radius: 32, span: Math.PI * 0.8, color: '#fde047', life: 0.14, maxLife: 0.14, thickness: 4 });
          this.damageEnemy(target, this.getSwordDamage() * mult, false, 'chrono', 0, 0, { poiseDmg: 6, srcX: cl.x, srcY: cl.y });
        }
      }
      cl.scarf[0].x = cl.x;
      cl.scarf[0].y = cl.y - 3;
      for (let k = 1; k < cl.scarf.length; k++) {
        const prev = cl.scarf[k - 1];
        const cur = cl.scarf[k];
        const dx = cur.x - prev.x;
        const dy = cur.y - prev.y;
        const d = Math.hypot(dx, dy) || 0.01;
        if (d > 3) {
          cur.x = prev.x + (dx / d) * 3;
          cur.y = prev.y + (dy / d) * 3;
        }
      }
    }
  }

  private updateZones(dt: number): void {
    for (let i = this.zones.length - 1; i >= 0; i--) {
      const z = this.zones[i];
      z.life -= dt;
      z.tickTimer -= dt;

      if (z.kind === 'vortex' || z.kind === 'quasar') {
        const pullForce = z.kind === 'quasar' ? 155 : 122;
        for (const e of this.enemies) {
          const d = dist(e.x, e.y, z.x, z.y);
          if (d < z.r + 36 && d > 4) {
            const resist = e.isBoss ? 0.15 : e.kind === 'laser_obelisk' ? 0 : 1.0;
            const a = Math.atan2(z.y - e.y, z.x - e.x);
            this.moveCircle(e, Math.cos(a) * pullForce * resist * dt, Math.sin(a) * pullForce * resist * dt, false);
            e.status.voidMark = Math.max(e.status.voidMark, 1.5);
          }
        }
        for (const pk of this.pickups) {
          const d = dist(pk.x, pk.y, z.x, z.y);
          if (d < z.r + 60 && d > 4) {
            const a = Math.atan2(z.y - pk.y, z.x - pk.x);
            pk.x += Math.cos(a) * 140 * dt;
            pk.y += Math.sin(a) * 140 * dt;
          }
        }
        if (z.tickTimer <= 0) {
          z.tickTimer = 0.38;
          for (const e of [...this.enemies]) {
            if (dist(e.x, e.y, z.x, z.y) <= z.r * 0.85 + e.r) {
              this.damageEnemy(e, z.damage, false, z.kind === 'quasar' ? 'solar' : 'void', 0, 0, { poiseDmg: 7, ignoreShield: true });
              if (this.hasEvo('vortex_siphon')) {
                this.player.hp = Math.min(this.player.maxHp, this.player.hp + 2);
                this.player.mana = Math.min(this.player.maxMana, this.player.mana + 3);
              }
            }
          }
        }
      } else if (z.kind === 'solar') {
        if (z.tickTimer <= 0) {
          z.tickTimer = 0.42;
          for (const e of [...this.enemies]) {
            if (dist(e.x, e.y, z.x, z.y) <= z.r + e.r) {
              e.status.burn = Math.max(e.status.burn, 3.0);
              e.status.burnDps = Math.max(e.status.burnDps, z.damage * 0.85);
              this.damageEnemy(e, z.damage, false, 'solar', 0, 0, { poiseDmg: 5, ignoreShield: true });
            }
          }
        }
      } else if (z.kind === 'glacial_spire') {
        for (let k = this.projectiles.length - 1; k >= 0; k--) {
          const pr = this.projectiles[k];
          if (!pr.fromPlayer && dist(pr.x, pr.y, z.x, z.y) <= z.r + pr.r) {
            this.burstParticles(pr.x, pr.y, 8, '#bae6fd', 90);
            this.projectiles.splice(k, 1);
          }
        }
      } else if (z.kind === 'pyro_telegraph') {
        if (z.life <= 0) {
          this.addDecal(z.x, z.y, z.r * 0.65, 'scorch', 0.32);
          this.spawnRing(z.x, z.y, z.r, '#f97316', 0.28, 3);
          this.burstParticles(z.x, z.y, 16, '#fb923c', 120);
          if (dist(this.player.x, this.player.y, z.x, z.y) <= z.r + this.player.r - 4) {
            this.damagePlayer(z.damage, z.x, z.y);
          }
          this.zones.splice(i, 1);
          continue;
        }
      }

      if (z.life <= 0) {
        if (z.kind === 'chrono' && this.hasEvo('chrono_reversal')) {
          for (const pr of this.projectiles) {
            if (!pr.fromPlayer && dist(pr.x, pr.y, z.x, z.y) <= z.r + 12) {
              this.reflectProjectile(pr);
              pr.color = '#38e8ff';
            }
          }
          this.addFloatingText(z.x, z.y - 12, 'TIME REVERSAL!', '#38e8ff', 1.1);
        } else if (z.kind === 'vortex' || z.kind === 'quasar') {
          const burstMult = this.hasEvo('vortex_crush') ? 1.6 : 1.0;
          const burstDmg = (z.kind === 'quasar' ? 50 : 32) * this.getSkillPower() * burstMult;
          this.spawnRing(z.x, z.y, z.r + 22, z.kind === 'quasar' ? '#fb923c' : '#34d399', 0.36, 3.5);
          this.burstParticles(z.x, z.y, 24, z.kind === 'quasar' ? '#fde047' : '#6ee7b7', 165);
          this.shake(0.18, 4.5);
          for (const e of [...this.enemies]) {
            if (dist(e.x, e.y, z.x, z.y) <= z.r + 22 + e.r) {
              if (this.hasEvo('vortex_crush') && !e.isBoss) e.status.stun = Math.max(e.status.stun, 1.3);
              this.damageEnemy(e, burstDmg, true, z.kind === 'quasar' ? 'solar' : 'void', 0, 0, {
                poiseDmg: this.hasEvo('vortex_crush') ? 45 : 22,
                ignoreShield: true,
              });
            }
          }
        }
        this.zones.splice(i, 1);
      }
    }
  }

  private updateEnemies(dt: number): void {
    const p = this.player;
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      const inChrono = this.isInsideOwnChrono(e.x, e.y);
      const isStaggered = e.staggerTimer > 0;
      const timeScale =
        e.status.freeze > 0 || e.status.stun > 0 || isStaggered
          ? 0
          : inChrono
            ? e.isBoss
              ? 0.38
              : 0.22
            : e.status.temporal > 0
              ? 0.55
              : 1.0;
      const edt = dt * timeScale;

      e.hurtFlash = Math.max(0, e.hurtFlash - dt * 5);
      e.hazardTick = Math.max(0, e.hazardTick - dt);
      e.animTimer += edt * 6;

      if (e.staggerTimer > 0) {
        e.staggerTimer = Math.max(0, e.staggerTimer - dt);
        if (e.staggerTimer <= 0 && e.maxPoise > 0) {
          e.poise = e.maxPoise;
        }
      } else if (e.maxPoise > 0 && e.poise < e.maxPoise) {
        e.poise = Math.min(e.maxPoise, e.poise + dt * 4.5);
      }

      // Arena Hazard damage on non-flying enemies (drag them in with Vortex!)
      if (!e.isBoss && e.kind !== 'wisp' && e.kind !== 'laser_obelisk' && this.isInHazard(e.x, e.y, e.r * 0.6)) {
        if (e.hazardTick <= 0) {
          e.hazardTick = 0.45;
          this.damageEnemy(e, 18 + this.floor * 6, false, 'solar', 0, 0, { ignoreShield: true });
          if (!this.enemies.includes(e)) continue;
        }
      }

      if (e.judgmentTimer > 0) {
        e.judgmentTimer -= dt;
        if (e.judgmentTimer <= 0) {
          this.slashes.push({ x: e.x, y: e.y, angle: -Math.PI * 0.25, radius: 24, span: Math.PI * 1.4, color: '#fde047', life: 0.2, maxLife: 0.2, thickness: 4 });
          this.spawnRing(e.x, e.y, 26, '#60f3ff', 0.2, 2);
          sound.play('judgment');
          this.damageEnemy(e, e.judgmentDamage, true, 'lightning', 0, 0, {
            poiseDmg: this.hasEvo('blink_rend') ? 32 : 14,
            ignoreShield: true,
          });
          if (!this.enemies.includes(e)) continue;
        }
      }

      const st = e.status;
      if (st.burn > 0) {
        st.burn -= dt;
        const burnDmg = st.burnDps * (this.hasRelic('void_catalyst') ? 1.45 : 1) * dt;
        e.hp -= burnDmg;
        if (Math.random() < dt * 6) {
          this.particles.push({ x: e.x + (Math.random() - 0.5) * 10, y: e.y - 4, vx: 0, vy: -24, size: 2, color: '#fb923c', life: 0.35, maxLife: 0.35, glow: true });
        }
        if (this.hasEvo('solar_wildfire') && Math.random() < dt * 2) {
          for (const other of this.enemies) {
            if (other.id !== e.id && dist(e.x, e.y, other.x, other.y) < 42) {
              other.status.burn = Math.max(other.status.burn, 2.5);
              other.status.burnDps = Math.max(other.status.burnDps, st.burnDps * 0.8);
            }
          }
        }
        if (e.hp <= 0) {
          this.killEnemy(e);
          continue;
        }
      }
      if (st.freeze > 0) st.freeze = Math.max(0, st.freeze - dt);
      if (st.shock > 0) st.shock = Math.max(0, st.shock - dt);
      if (st.temporal > 0) st.temporal = Math.max(0, st.temporal - dt);
      if (st.voidMark > 0) st.voidMark = Math.max(0, st.voidMark - dt);
      if (st.stun > 0) st.stun = Math.max(0, st.stun - dt);

      if (Math.hypot(e.vx, e.vy) > 4) {
        this.moveCircle(e, e.vx * dt, e.vy * dt, false);
        e.vx *= Math.pow(0.002, dt);
        e.vy *= Math.pow(0.002, dt);
      }

      if (timeScale <= 0) {
        e.healTargetId = undefined;
        continue;
      }

      let tx = p.x;
      let ty = p.y;
      if (this.clones.length > 0 && dist(e.x, e.y, this.clones[0].x, this.clones[0].y) < dist(e.x, e.y, p.x, p.y) * 1.15) {
        tx = this.clones[0].x;
        ty = this.clones[0].y;
      }
      const dToTarget = dist(e.x, e.y, tx, ty);
      const aToTarget = Math.atan2(ty - e.y, tx - e.x);
      e.facingLeft = Math.cos(aToTarget) < 0;

      // Open World Zelda Exploration: patrolling enemies & colossal bosses guard their sanctuaries until Kaelen enters range or attacks!
      if (this.openWorld) {
        const aggroR = e.aggroRadius ?? (e.isBoss ? 290 : 185);
        const hx = e.homeX ?? e.x;
        const hy = e.homeY ?? e.y;
        const dHome = dist(e.x, e.y, hx, hy);

        if (!e.engaged && (dToTarget <= aggroR || e.hp < e.maxHp)) {
          e.engaged = true;
          if (e.isBoss) {
            sound.setBossMode(true);
            if (!this.openBossIntroPlayed.has(e.kind)) {
              this.openBossIntroPlayed.add(e.kind);
              const csId =
                e.kind === 'boss_verdant' ? 'act1_boss' : e.kind === 'boss_pyroclast' ? 'act2_boss' : 'act3_boss';
              this.playCutscene(csId);
              return;
            }
          }
        } else if (e.engaged && dToTarget > aggroR * 1.9 && dHome > 40) {
          e.engaged = false;
          e.telegraphTimer = 0;
          e.activeAbilityName = undefined;
          if (e.isBoss) sound.setBossMode(false);
        }

        if (!e.engaged) {
          if (dHome > 16) {
            const backA = Math.atan2(hy - e.y, hx - e.x);
            e.aimAngle = backA;
            this.moveCircle(e, Math.cos(backA) * e.speed * 0.45 * edt, Math.sin(backA) * e.speed * 0.45 * edt, false);
          } else {
            // Stand majestically facing approaching Kaelen!
            e.aimAngle = e.isBoss ? Math.PI * 0.5 : aToTarget;
          }
          continue;
        }
      }

      if (e.isBoss) {
        this.updateBossAi(e, edt, tx, ty, dToTarget, aToTarget);
      } else {
        this.updateMobAi(e, edt, tx, ty, dToTarget, aToTarget);
      }

      for (const other of this.enemies) {
        if (other.id <= e.id) continue;
        const dd = dist(e.x, e.y, other.x, other.y);
        const minD = e.r + other.r + 2;
        if (dd > 0.01 && dd < minD) {
          const push = (minD - dd) * 0.35;
          const ux = (e.x - other.x) / dd;
          const uy = (e.y - other.y) / dd;
          if (e.kind !== 'laser_obelisk') this.moveCircle(e, ux * push, uy * push, false);
          if (other.kind !== 'laser_obelisk') this.moveCircle(other, -ux * push, -uy * push, false);
        }
      }
    }
  }

  private updateMobAi(e: Enemy, dt: number, tx: number, ty: number, d: number, a: number): void {
    const fr = this.diff.fireRate * (this.hasPact('greed_sigil') ? 1.15 : 1);
    e.aiTimer -= dt * fr;
    if (e.telegraphTimer > 0) {
      e.telegraphTimer -= dt;
      if (e.telegraphTimer <= 0) {
        this.executeMobTelegraph(e, tx, ty, a);
      }
      return;
    }

    switch (e.kind) {
      case 'wisp': {
        const moveSign = d < 75 ? -0.78 : d > 130 ? 1 : 0.15;
        this.moveCircle(e, Math.cos(a) * e.speed * moveSign * dt, Math.sin(a) * e.speed * moveSign * dt, false);
        if (e.aiTimer <= 0) {
          e.aiTimer = 1.55;
          this.fireEnemyBullet(e.x, e.y, a, 168, e.damage, '#38bdf8', 'chrono');
          if (this.difficulty === 'abyssal' || e.isElite) {
            this.fireEnemyBullet(e.x, e.y, a + 0.18, 162, e.damage * 0.85, '#38bdf8', 'chrono');
            this.fireEnemyBullet(e.x, e.y, a - 0.18, 162, e.damage * 0.85, '#38bdf8', 'chrono');
          }
        }
        break;
      }
      case 'stalker': {
        this.moveCircle(e, Math.cos(a) * e.speed * dt, Math.sin(a) * e.speed * dt, false);
        if (d < 26 && e.aiTimer <= 0) {
          e.aiTimer = 1.05;
          this.startTelegraph(e, 'circle', e.x + Math.cos(a) * 14, e.y + Math.sin(a) * 14, 26, 0.3);
        } else if (e.aiTimer <= 0 && d > 88) {
          const nx = clamp(tx - Math.cos(a) * 32, 28, this.worldW - 28);
          const ny = clamp(ty - Math.sin(a) * 32, 44, this.worldH - 28);
          if (!this.collidesWall(nx, ny, e.r, false)) {
            this.burstParticles(e.x, e.y, 8, '#f43f5e', 70);
            e.x = nx;
            e.y = ny;
            this.spawnRing(nx, ny, 22, '#f43f5e', 0.22, 2);
          }
          e.aiTimer = 1.9;
        }
        break;
      }
      case 'juggernaut': {
        this.moveCircle(e, Math.cos(a) * e.speed * dt, Math.sin(a) * e.speed * dt, true);
        if (d < 50 && e.aiTimer <= 0) {
          e.aiTimer = 1.7;
          this.startTelegraph(e, 'circle', e.x, e.y, 50, 0.5);
        }
        break;
      }
      case 'aegis_knight': {
        // Slowly tracks hero with front-facing energy shield (can be flanked by dashing behind!)
        if (e.shieldAngle === undefined) e.shieldAngle = a;
        e.shieldAngle += angleDiff(e.shieldAngle, a) * Math.min(1, dt * 2.1);
        this.moveCircle(e, Math.cos(a) * e.speed * dt, Math.sin(a) * e.speed * dt, true);
        if (d < 44 && e.aiTimer <= 0) {
          e.aiTimer = 1.6;
          this.startTelegraph(e, 'circle', e.x + Math.cos(e.shieldAngle) * 20, e.y + Math.sin(e.shieldAngle) * 20, 32, 0.42);
        }
        break;
      }
      case 'hex_weaver': {
        // Keeps distance & channels healing tether onto the most injured ally!
        const ms = d < 95 ? -0.7 : d > 155 ? 0.85 : 0.1;
        this.moveCircle(e, Math.cos(a) * e.speed * ms * dt, Math.sin(a) * e.speed * ms * dt, true);
        let injured: Enemy | null = null;
        let lowestFrac = 0.96;
        for (const ally of this.enemies) {
          if (ally.id === e.id || ally.kind === 'hex_weaver') continue;
          const frac = ally.hp / ally.maxHp;
          if (frac < lowestFrac && dist(e.x, e.y, ally.x, ally.y) < 160) {
            lowestFrac = frac;
            injured = ally;
          }
        }
        if (injured) {
          e.healTargetId = injured.id;
          injured.hp = Math.min(injured.maxHp, injured.hp + injured.maxHp * 0.055 * dt);
        } else {
          e.healTargetId = undefined;
        }
        if (e.aiTimer <= 0) {
          e.aiTimer = 2.0;
          this.fireEnemyBullet(e.x, e.y, a, 128, e.damage, '#34d399', 'void');
        }
        break;
      }
      case 'laser_obelisk': {
        // Locks a crimson targeting sightline then fires a searing laser beam!
        if ((e.laserFire ?? 0) > 0) {
          e.laserFire! -= dt;
          e.laserAngle = (e.laserAngle ?? a) + dt * 0.65;
          const lx2 = e.x + Math.cos(e.laserAngle) * 240;
          const ly2 = e.y + Math.sin(e.laserAngle) * 240;
          if (pointToSegmentDist(this.player.x, this.player.y, e.x, e.y, lx2, ly2) <= this.player.r + 5) {
            this.damagePlayer(e.damage * 0.85, e.x, e.y, e);
          }
        } else if ((e.laserCharge ?? 0) > 0) {
          e.laserCharge! -= dt;
          e.laserAngle = (e.laserAngle ?? a) + angleDiff(e.laserAngle ?? a, a) * Math.min(1, dt * 3.5);
          if (e.laserCharge! <= 0) {
            e.laserFire = 0.55;
            sound.play('laser');
            this.shake(0.14, 3);
          }
        } else if (e.aiTimer <= 0) {
          e.laserAngle = a;
          e.laserCharge = 1.05;
          e.aiTimer = 2.9;
        }
        break;
      }
      case 'pyro': {
        if (d > 110) this.moveCircle(e, Math.cos(a) * e.speed * dt, Math.sin(a) * e.speed * dt, true);
        if (e.aiTimer <= 0) {
          e.aiTimer = 1.85;
          this.zones.push({ id: this.nextId++, kind: 'pyro_telegraph', x: tx, y: ty, r: 32, life: 0.85, maxLife: 0.85, tickTimer: 0, damage: e.damage, fused: false });
        }
        break;
      }
      case 'frost': {
        const ms = d < 85 ? -0.55 : 0.75;
        this.moveCircle(e, Math.cos(a) * e.speed * ms * dt, Math.sin(a) * e.speed * ms * dt, true);
        if (e.aiTimer <= 0) {
          e.aiTimer = 1.85;
          for (const spread of [-0.28, 0, 0.28]) {
            this.fireEnemyBullet(e.x, e.y, a + spread, 152, e.damage, '#7dd3fc', 'cryo');
          }
        }
        break;
      }
      case 'bomber': {
        this.moveCircle(e, Math.cos(a) * e.speed * dt, Math.sin(a) * e.speed * dt, false);
        if (d < 32) {
          this.startTelegraph(e, 'circle', e.x, e.y, 46, 0.38);
        }
        break;
      }
      case 'sentinel': {
        e.aimAngle += dt * 1.35;
        if (e.aiTimer <= 0) {
          e.aiTimer = 1.15;
          const arms = this.difficulty === 'abyssal' ? 6 : 4;
          for (let k = 0; k < arms; k++) {
            this.fireEnemyBullet(e.x, e.y, e.aimAngle + (k * Math.PI * 2) / arms, 142, e.damage, '#f5b942', 'chrono');
          }
        }
        break;
      }
    }
  }

  private announceBossAbility(
    e: Enemy,
    name: string,
    color: string,
    animKind: NonNullable<Enemy['castAnimKind']>,
    animDur: number,
    isUltimate = false
  ): void {
    e.activeAbilityName = name;
    e.activeAbilityColor = color;
    e.activeAbilityIsUltimate = isUltimate;
    e.abilityBannerTimer = isUltimate ? 2.6 : 1.9;
    e.castAnimKind = animKind;
    e.castAnimTimer = animDur;
    this.addFloatingText(
      e.x,
      e.y - 30,
      isUltimate ? `✦ ULTIMATE · ${name}` : `⚡ ${name}`,
      color,
      isUltimate ? 1.25 : 1.05
    );
    if (isUltimate) {
      this.flash(color, 0.2);
      this.shake(0.28, 5.2);
      sound.play('boss');
    } else {
      sound.play('chrono');
    }
  }

  private updateBossAi(e: Enemy, dt: number, tx: number, ty: number, d: number, a: number): void {
    const prevPhase = e.phase;
    const hpFrac = e.hp / e.maxHp;
    e.phase = hpFrac < 0.34 ? 3 : hpFrac < 0.67 ? 2 : 1;

    if (e.abilityBannerTimer && e.abilityBannerTimer > 0) {
      e.abilityBannerTimer = Math.max(0, e.abilityBannerTimer - dt);
      if (e.abilityBannerTimer <= 0) {
        e.activeAbilityName = undefined;
        e.activeAbilityIsUltimate = false;
      }
    }
    if (e.castAnimTimer && e.castAnimTimer > 0) {
      e.castAnimTimer = Math.max(0, e.castAnimTimer - dt);
    }

    // Dramatic Phase Shift Transition!
    if (e.phase > prevPhase) {
      this.spawnRing(e.x, e.y, 136, e.phase === 3 ? '#f43f5e' : '#f5b942', 0.48, 4.2);
      this.shake(0.32, 6.8);
      this.flash(e.phase === 3 ? '#f43f5e' : '#f5b942', 0.25);
      this.addFloatingText(
        e.x,
        e.y - 26,
        e.phase === 3 ? 'PHASE III · ASTRAL OVERDRIVE!' : 'PHASE II · AWAKENED POWER!',
        '#fde047',
        1.35
      );
      sound.play('boss');
      // Immediately queue the Boss's Signature Ultimate Power on Phase Shift!
      e.bossAttackIndex = 3;
      e.aiTimer = Math.min(e.aiTimer, 0.35);
      // Summon 2 minions via Rift Spawn Runes on Phase 2/3!
      for (let m = 0; m < 2; m++) {
        const pos = this.findSafeSpot(72, this.worldW - 72, 72, this.worldH - 120, 75);
        const mKind: EnemyKind = e.kind === 'boss_pyroclast' ? 'pyro' : e.kind === 'boss_aeternus' ? 'stalker' : 'wisp';
        this.pendingSpawns.push({ id: this.nextId++, kind: mKind, x: pos.x, y: pos.y, isElite: false, timer: 1.1, maxTimer: 1.1 });
      }
    }

    const phasePace = e.phase === 3 ? 1.55 : e.phase === 2 ? 1.28 : 1.0;
    e.aiTimer -= dt * phasePace * this.diff.fireRate;

    if (e.telegraphTimer > 0) {
      e.telegraphTimer -= dt;
      if (e.telegraphTimer <= 0) {
        this.executeBossTelegraph(e, tx, ty, a);
      }
      return;
    }

    const stride = d > 62 ? 1.0 : 0.4;
    this.moveCircle(
      e,
      Math.cos(a) * e.speed * (e.phase === 3 ? 1.18 : 1) * stride * dt,
      Math.sin(a) * e.speed * (e.phase === 3 ? 1.18 : 1) * stride * dt,
      false
    );

    if (e.aiTimer <= 0) {
      // Deterministic rotating attack cycle so every boss showcases ALL 4 signature abilities!
      const poolCount = e.phase >= 2 ? 4 : 3;
      const roll = (e.bossAttackIndex ?? 0) % poolCount;
      e.bossAttackIndex = (roll + 1) % poolCount;

      if (e.kind === 'boss_verdant') {
        if (roll === 0) {
          // POWER: SANCTUM TIDAL SLAM — lifts massive mossy fists high, slams drowned flagstones!
          this.announceBossAbility(e, 'SANCTUM TIDAL SLAM', '#2dd4bf', 'slam', 0.95);
          this.startTelegraph(e, 'circle', e.x, e.y, e.phase === 3 ? 92 : 80, 0.62);
          e.aiTimer = 1.65;
        } else if (roll === 1) {
          // SKILL: RUNIC RING BARRAGE — 6 glowing cyan rune rings flare & fire twin-spiral volleys!
          this.announceBossAbility(e, 'RUNIC RING BARRAGE', '#38e8ff', 'barrage', 1.1);
          const count = e.phase === 3 ? 16 : e.phase === 2 ? 12 : 10;
          for (let k = 0; k < count; k++) {
            const ang = a + (k / count) * Math.PI * 2;
            this.fireEnemyBullet(e.x, e.y, ang, 152, e.damage * 0.84, '#38e8ff', 'void');
            if (e.phase >= 2 && k % 2 === 0) {
              this.fireEnemyBullet(e.x, e.y, ang + 0.16, 118, e.damage * 0.72, '#2dd4bf', 'chrono');
            }
          }
          this.spawnRing(e.x, e.y, 76, '#38e8ff', 0.35, 3);
          e.aiTimer = 1.45;
        } else if (roll === 2) {
          // ABILITY: DROWNED RUNE GEYSERS — carves glowing cyan floor runes that erupt in water columns!
          this.announceBossAbility(e, 'DROWNED RUNE GEYSERS', '#5eead4', 'geysers', 0.95);
          const gCount = e.phase === 3 ? 5 : e.phase === 2 ? 4 : 3;
          for (let k = 0; k < gCount; k++) {
            const ang = (k / gCount) * Math.PI * 2 + this.time * 0.6;
            const spread = k === 0 ? 0 : 48 + Math.random() * 34;
            const rx = clamp(tx + Math.cos(ang) * spread, 44, this.worldW - 44);
            const ry = clamp(ty + Math.sin(ang) * spread, 56, this.worldH - 44);
            this.zones.push({
              id: this.nextId++,
              kind: 'pyro_telegraph',
              x: rx,
              y: ry,
              r: 34,
              life: 0.82,
              maxLife: 0.82,
              tickTimer: 0,
              damage: e.damage,
              fused: false,
            });
          }
          e.aiTimer = 1.72;
        } else {
          // ULTIMATE (Phase II+): SIX-RING SEAL PRISON — 6-point cyan sanctuary cage + converging wave!
          this.announceBossAbility(e, 'SIX-RING SEAL PRISON', '#fde047', 'ultimate', 1.45, true);
          for (let k = 0; k < 6; k++) {
            const ang = (k / 6) * Math.PI * 2 + this.time * 0.4;
            const rx = clamp(tx + Math.cos(ang) * 66, 44, this.worldW - 44);
            const ry = clamp(ty + Math.sin(ang) * 66, 56, this.worldH - 44);
            this.zones.push({
              id: this.nextId++,
              kind: 'pyro_telegraph',
              x: rx,
              y: ry,
              r: 32,
              life: 0.96,
              maxLife: 0.96,
              tickTimer: 0,
              damage: e.damage * 1.15,
              fused: false,
            });
            this.fireEnemyBullet(e.x, e.y, ang, 145, e.damage * 0.85, '#38e8ff', 'chrono');
          }
          this.spawnRing(e.x, e.y, 128, '#38e8ff', 0.5, 4);
          e.aiTimer = 2.05;
        }
      } else if (e.kind === 'boss_pyroclast') {
        if (roll === 0) {
          // SKILL: SEVEN-CROWN METEOR RAIN — raises molten greatsword & rains volcanic impacts!
          this.announceBossAbility(e, 'SEVEN-CROWN METEOR RAIN', '#fb923c', 'slam', 0.92);
          this.startTelegraph(e, 'circle', tx, ty, 70, 0.56);
          for (let k = 0; k < (e.phase >= 2 ? 4 : 2); k++) {
            const rx = clamp(tx + (Math.random() - 0.5) * 120, 44, this.worldW - 44);
            const ry = clamp(ty + (Math.random() - 0.5) * 100, 56, this.worldH - 44);
            this.zones.push({ id: this.nextId++, kind: 'pyro_telegraph', x: rx, y: ry, r: 30, life: 0.85, maxLife: 0.85, tickTimer: 0, damage: e.damage, fused: false });
          }
          e.aiTimer = 1.58;
        } else if (roll === 1) {
          // ABILITY: CINDER VORTEX NOVA — double-helix solar flares radiating outward!
          this.announceBossAbility(e, 'CINDER VORTEX NOVA', '#fde047', 'barrage', 1.05);
          const count = e.phase === 3 ? 18 : e.phase === 2 ? 14 : 10;
          for (let k = 0; k < count; k++) {
            const ang = this.time * 1.4 + (k / count) * Math.PI * 2;
            this.fireEnemyBullet(e.x, e.y, ang, 170, e.damage * 0.86, k % 2 === 0 ? '#fb923c' : '#fde047', 'solar');
          }
          this.spawnRing(e.x, e.y, 82, '#fb923c', 0.34, 3);
          e.aiTimer = 1.38;
        } else if (roll === 2) {
          // POWER: MOLTEN CRUCIBLE CROSS — intersects fiery fault-lines across the Forge!
          this.announceBossAbility(e, 'MOLTEN CRUCIBLE CROSS', '#f97316', 'geysers', 0.95);
          for (let s = -2; s <= 2; s++) {
            this.zones.push({ id: this.nextId++, kind: 'pyro_telegraph', x: clamp(e.x + s * 42, 40, this.worldW - 40), y: e.y, r: 28, life: 0.78, maxLife: 0.78, tickTimer: 0, damage: e.damage, fused: false });
            if (s !== 0) {
              this.zones.push({ id: this.nextId++, kind: 'pyro_telegraph', x: e.x, y: clamp(e.y + s * 42, 54, this.worldH - 40), r: 28, life: 0.78, maxLife: 0.78, tickTimer: 0, damage: e.damage, fused: false });
            }
          }
          e.aiTimer = 1.8;
        } else {
          // ULTIMATE (Phase II+): CALDERA CATACLYSM — diagonal magma cross + blazing flare ring!
          this.announceBossAbility(e, 'CALDERA CATACLYSM', '#f43f5e', 'ultimate', 1.45, true);
          for (let s = -2; s <= 2; s++) {
            if (s === 0) continue;
            this.zones.push({ id: this.nextId++, kind: 'pyro_telegraph', x: clamp(e.x + s * 36, 42, this.worldW - 42), y: clamp(e.y + s * 36, 54, this.worldH - 42), r: 30, life: 0.86, maxLife: 0.86, tickTimer: 0, damage: e.damage * 1.15, fused: false });
            this.zones.push({ id: this.nextId++, kind: 'pyro_telegraph', x: clamp(e.x + s * 36, 42, this.worldW - 42), y: clamp(e.y - s * 36, 54, this.worldH - 42), r: 30, life: 0.86, maxLife: 0.86, tickTimer: 0, damage: e.damage * 1.15, fused: false });
          }
          for (let k = 0; k < 12; k++) {
            this.fireEnemyBullet(e.x, e.y, (k / 12) * Math.PI * 2, 160, e.damage * 0.9, '#f43f5e', 'solar');
          }
          e.aiTimer = 2.05;
        }
      } else {
        if (roll === 0) {
          // SKILL: SEVENTH HOUR BLINK-SEVER — golden lightning teleport + twin-blade shockwave!
          this.announceBossAbility(e, 'SEVENTH HOUR BLINK-SEVER', '#f5b942', 'blink', 0.9);
          const nx = clamp(tx + Math.cos(a + Math.PI * 0.5) * 34, 44, this.worldW - 44);
          const ny = clamp(ty + Math.sin(a + Math.PI * 0.5) * 34, 58, this.worldH - 44);
          this.bolts.push({ points: this.jaggedPath(e.x, e.y, nx, ny, 7), color: '#f5b942', life: 0.42, maxLife: 0.42, width: 3.4 });
          e.x = nx;
          e.y = ny;
          this.startTelegraph(e, 'circle', e.x, e.y, 78, 0.52);
          e.aiTimer = 1.5;
        } else if (roll === 1) {
          // POWER: ASTROLABE CLOCKHAND SWEEP — sweeping radial clock-hand waves!
          this.announceBossAbility(e, 'ASTROLABE CLOCKHAND SWEEP', '#38e8ff', 'barrage', 1.15);
          const arms = e.phase === 3 ? 20 : e.phase === 2 ? 16 : 12;
          for (let k = 0; k < arms; k++) {
            const ang = (k / arms) * Math.PI * 2 + this.time * 0.9;
            this.fireEnemyBullet(e.x, e.y, ang, 168, e.damage * 0.85, k % 2 === 0 ? '#f5b942' : '#38e8ff', 'chrono');
          }
          this.spawnRing(e.x, e.y, 92, '#f5b942', 0.36, 3.2);
          e.aiTimer = 1.38;
        } else if (roll === 2) {
          // ABILITY: CHRONO-FRACTURE RINGS — golden-cyan rift zones around Kaelen!
          this.announceBossAbility(e, 'CHRONO-FRACTURE RINGS', '#c084fc', 'geysers', 0.95);
          const count = e.phase === 3 ? 6 : 4;
          for (let k = 0; k < count; k++) {
            const ang = (k / count) * Math.PI * 2 + this.time;
            this.zones.push({
              id: this.nextId++,
              kind: 'pyro_telegraph',
              x: clamp(tx + Math.cos(ang) * 44, 40, this.worldW - 40),
              y: clamp(ty + Math.sin(ang) * 44, 56, this.worldH - 40),
              r: 30,
              life: 0.8,
              maxLife: 0.8,
              tickTimer: 0,
              damage: e.damage,
              fused: false,
            });
          }
          e.aiTimer = 1.65;
        } else {
          // ULTIMATE (Phase II+): FROZEN SECOND · WORLD STOP — chimes the Astral Clock & detonates 6 Judgement Rifts!
          this.announceBossAbility(e, 'FROZEN SECOND · WORLD STOP', '#fde047', 'ultimate', 1.55, true);
          for (let k = 0; k < 6; k++) {
            const ang = (k / 6) * Math.PI * 2 + 0.3;
            const rx = clamp(tx + Math.cos(ang) * 56, 44, this.worldW - 44);
            const ry = clamp(ty + Math.sin(ang) * 56, 56, this.worldH - 44);
            this.bolts.push({ points: this.jaggedPath(e.x, e.y, rx, ry, 5), color: '#fde047', life: 0.45, maxLife: 0.45, width: 2.5 });
            this.zones.push({
              id: this.nextId++,
              kind: 'pyro_telegraph',
              x: rx,
              y: ry,
              r: 34,
              life: 0.98,
              maxLife: 0.98,
              tickTimer: 0,
              damage: e.damage * 1.18,
              fused: false,
            });
          }
          this.spawnRing(e.x, e.y, 145, '#fde047', 0.55, 4.5);
          e.aiTimer = 2.15;
        }
      }
    }
  }

  private startTelegraph(e: Enemy, kind: Enemy['telegraphKind'], x: number, y: number, r: number, dur: number): void {
    e.telegraphKind = kind;
    e.telegraphX = x;
    e.telegraphY = y;
    e.telegraphRadius = r;
    e.telegraphTimer = dur;
    e.telegraphMax = dur;
  }

  private executeMobTelegraph(e: Enemy, _tx: number, _ty: number, _a: number): void {
    this.spawnRing(e.telegraphX, e.telegraphY, e.telegraphRadius, '#f43f5e', 0.25, 2.5);
    if (dist(this.player.x, this.player.y, e.telegraphX, e.telegraphY) <= e.telegraphRadius + this.player.r - 3) {
      this.damagePlayer(e.damage, e.x, e.y, e);
    }
    if (e.kind === 'bomber') {
      this.addDecal(e.x, e.y, 28, 'scorch', 0.4);
      this.burstParticles(e.x, e.y, 20, '#f97316', 140);
      this.shake(0.16, 4);
      for (const other of [...this.enemies]) {
        if (other.id !== e.id && dist(e.x, e.y, other.x, other.y) <= e.telegraphRadius + other.r) {
          this.damageEnemy(other, e.damage * 1.4, false, 'solar', 0, 0, { ignoreShield: true });
        }
      }
      this.killEnemy(e, false);
    }
  }

  private executeBossTelegraph(e: Enemy, _tx: number, _ty: number, _a: number): void {
    const col = e.kind === 'boss_pyroclast' ? '#fb923c' : e.kind === 'boss_aeternus' ? '#f5b942' : '#38e8ff';
    this.addDecal(e.telegraphX, e.telegraphY, e.telegraphRadius * 0.58, 'crack', 0.44);
    this.spawnRing(e.telegraphX, e.telegraphY, e.telegraphRadius, col, 0.4, 4.0);
    this.spawnRing(e.telegraphX, e.telegraphY, e.telegraphRadius * 0.55, '#ffffff', 0.25, 2.4);
    this.burstParticles(e.telegraphX, e.telegraphY, 30, col, 165);
    this.shake(0.26, 6.2);
    // Jumping/Paragliding high over Sanctum Tidal Slam dodges ground shockwaves (Zelda verticality!)
    const airborneDodge = e.kind === 'boss_verdant' && this.player.z > 20;
    if (!airborneDodge && dist(this.player.x, this.player.y, e.telegraphX, e.telegraphY) <= e.telegraphRadius + this.player.r - 4) {
      this.damagePlayer(e.damage, e.x, e.y, e);
    } else if (airborneDodge && dist(this.player.x, this.player.y, e.telegraphX, e.telegraphY) <= e.telegraphRadius) {
      this.addFloatingText(this.player.x, this.player.y - 24, 'AERIAL LEAP DODGE!', '#38e8ff', 0.95);
    }
  }

  private fireEnemyBullet(x: number, y: number, angle: number, speed: number, damage: number, color: string, element: ElementType): void {
    this.projectiles.push({
      id: this.nextId++,
      fromPlayer: false,
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      r: 4,
      damage,
      color,
      coreColor: '#ffffff',
      element,
      life: 3.4,
      pierce: 0,
      homing: false,
    });
  }

  private updateProjectiles(dt: number): void {
    const p = this.player;
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      const inChrono = !pr.fromPlayer && this.isInsideOwnChrono(pr.x, pr.y);
      pr.frozenInChrono = inChrono;
      const scale = inChrono ? 0.18 : 1.0;
      const pdt = dt * scale;
      pr.life -= pdt;
      if (pr.life <= 0) {
        this.projectiles.splice(i, 1);
        continue;
      }

      if (pr.homing && pr.fromPlayer) {
        const target = this.nearestEnemy(pr.x, pr.y, 260);
        if (target) {
          const want = Math.atan2(target.y - pr.y, target.x - pr.x);
          const cur = Math.atan2(pr.vy, pr.vx);
          const spd = Math.hypot(pr.vx, pr.vy);
          const next = cur + angleDiff(cur, want) * Math.min(1, dt * 8);
          pr.vx = Math.cos(next) * spd;
          pr.vy = Math.sin(next) * spd;
        }
      }

      pr.x += pr.vx * pdt;
      pr.y += pr.vy * pdt;

      if (this.collidesWall(pr.x, pr.y, pr.r, false)) {
        this.burstParticles(pr.x, pr.y, 5, pr.color, 65);
        this.projectiles.splice(i, 1);
        continue;
      }

      if (pr.fromPlayer) {
        let consumed = false;
        for (const e of [...this.enemies]) {
          if (dist(pr.x, pr.y, e.x, e.y) <= pr.r + e.r) {
            this.damageEnemy(e, pr.damage, !!pr.reflected, pr.element, pr.vx * 0.15, pr.vy * 0.15, {
              poiseDmg: pr.reflected ? 42 : 10,
              ignoreShield: !!pr.reflected,
              srcX: pr.x - pr.vx * 0.05,
              srcY: pr.y - pr.vy * 0.05,
            });
            if (pr.pierce > 0) {
              pr.pierce -= 1;
            } else {
              consumed = true;
              break;
            }
          }
        }
        if (consumed) {
          this.projectiles.splice(i, 1);
          continue;
        }
      } else {
        if (dist(pr.x, pr.y, p.x, p.y) <= pr.r + p.r) {
          if (p.parryTimer > 0) {
            this.reflectProjectile(pr);
            this.onParrySuccess(p.x, p.y);
            p.parryTimer = 0;
          } else {
            this.damagePlayer(pr.damage, pr.x, pr.y);
            this.projectiles.splice(i, 1);
          }
        }
      }
    }
  }

  // ===================== DAMAGE, POISE BREAK, SHIELD BLOCK & LOOT =====================
  public damageEnemy(
    e: Enemy,
    rawDmg: number,
    isCrit: boolean,
    element: ElementType,
    kbX: number,
    kbY: number,
    opts?: { poiseDmg?: number; ignoreShield?: boolean; srcX?: number; srcY?: number }
  ): number {
    if (e.hp <= 0) return 0;

    // Aegis Templar directional frontal Energy Shield blocks 80% of frontal attacks!
    if (
      e.kind === 'aegis_knight' &&
      e.shieldAngle !== undefined &&
      !opts?.ignoreShield &&
      e.status.freeze <= 0 &&
      e.status.stun <= 0 &&
      e.staggerTimer <= 0 &&
      opts?.srcX !== undefined &&
      opts?.srcY !== undefined
    ) {
      const hitFromAngle = Math.atan2(opts.srcY - e.y, opts.srcX - e.x);
      if (Math.abs(angleDiff(e.shieldAngle, hitFromAngle)) < 1.08) {
        const blockedDmg = Math.max(1, Math.round(rawDmg * 0.2));
        e.hp -= blockedDmg;
        this.addFloatingText(e.x, e.y - e.r - 6, `BLOCKED (${blockedDmg})`, '#38bdf8', 0.85);
        this.burstParticles(e.x + Math.cos(e.shieldAngle) * 9, e.y + Math.sin(e.shieldAngle) * 9, 8, '#38e8ff', 95);
        sound.play('block');
        if (e.hp <= 0) this.killEnemy(e);
        return blockedDmg;
      }
    }

    let dmg = rawDmg;
    if (e.status.freeze > 0) dmg *= this.hasResonance('winter_sovereign') ? 1.8 : 1.45;
    if (e.status.voidMark > 0) dmg *= 1.2;
    if (e.staggerTimer > 0) dmg *= 1.5;
    if (this.hasRelic('berserker_seal') && (e.hp < e.maxHp * 0.45 || e.staggerTimer > 0)) dmg *= 1.25;
    if (isCrit) {
      dmg *= this.getCritDamageMult();
      if (this.hasPact('executioner_vow')) {
        this.player.mana = Math.min(this.player.maxMana, this.player.mana + 6);
      }
    }
    dmg = Math.max(1, Math.round(dmg));

    e.hp -= dmg;
    e.hurtFlash = 1.0;

    // Boss & Elite Poise / Stagger System!
    if (e.maxPoise > 0 && e.staggerTimer <= 0 && (opts?.poiseDmg ?? 0) > 0) {
      e.poise -= opts!.poiseDmg!;
      if (e.poise <= 0) {
        e.poise = 0;
        e.staggerTimer = e.isBoss ? 3.2 : 2.2;
        e.telegraphTimer = 0;
        e.laserCharge = 0;
        e.laserFire = 0;
        this.hitStop = 0.08;
        this.shake(0.24, 6);
        this.spawnRing(e.x, e.y, e.r + 36, '#fde047', 0.36, 3.5);
        this.burstParticles(e.x, e.y, 24, '#fde047', 160);
        this.addFloatingText(e.x, e.y - e.r - 14, 'STAGGER BREAK! +50% DMG', '#fde047', 1.3);
        this.gainEquippedMasteryXp(24);
        if (this.hasResonance('emberlord_juggernaut') || (this.hasEquipped('wpn_sunbreaker') && this.hasMastery('wpn_sunbreaker', 5))) {
          this.player.shield = Math.min(this.player.maxHp * 0.65, this.player.shield + 18);
          this.spawnRing(e.x, e.y, 72, '#fb923c', 0.35, 3);
        }
        sound.play('stagger');
      }
    }

    const kbResist = e.isBoss ? 0.08 : e.kind === 'laser_obelisk' ? 0 : e.kind === 'juggernaut' || e.kind === 'aegis_knight' ? 0.25 : 1.0;
    e.vx += kbX * kbResist;
    e.vy += kbY * kbResist;

    if (e.status.shock > 0 && element !== 'lightning') {
      const other = this.nearestEnemy(e.x, e.y, 88, e.id);
      if (other) {
        this.bolts.push({ points: this.jaggedPath(e.x, e.y, other.x, other.y, 4), color: '#60f3ff', life: 0.16, maxLife: 0.16, width: 1.5 });
        other.hp -= Math.round(dmg * 0.3);
        other.hurtFlash = 0.8;
        if (other.hp <= 0) this.killEnemy(other);
      }
    }

    if (isCrit && this.hasRelic('vampiric_fang')) {
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + 2);
    }

    // Seraph of the Seventh Hour Resonance: Starlight hits heal +2 HP
    if (element === 'lightning' && this.hasResonance('seraph_seventh_hour')) {
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + 2);
    }

    const col = isCrit ? '#fde047' : element === 'solar' ? '#fb923c' : element === 'cryo' ? '#7dd3fc' : element === 'lightning' ? '#60f3ff' : element === 'void' ? '#34d399' : '#f8fafc';
    this.addFloatingText(e.x + (Math.random() - 0.5) * 10, e.y - e.r - 4, isCrit ? `${dmg}!` : `${dmg}`, col, isCrit ? 1.2 : 0.95);
    this.burstParticles(e.x, e.y, isCrit ? 9 : 5, col, isCrit ? 110 : 75);
    this.addCombo(1);

    if (isCrit) {
      const ls = this.getGearStats().lifestealOnCrit;
      if (ls > 0) this.player.hp = Math.min(this.player.maxHp, this.player.hp + ls);

      // Obsidian Drake Cuirass Passive: Dragonblood Furnace + R3 Cinder Leech
      if (this.hasEquipped('arm_obsidian_drake') && element !== 'solar') {
        e.status.burn = Math.max(e.status.burn, 3.2);
        e.status.burnDps = Math.max(e.status.burnDps, 9 * this.getSkillPower());
        this.spawnRing(e.x, e.y, 34, '#f97316', 0.22, 2);
        if (this.hasMastery('arm_obsidian_drake', 3)) {
          this.player.dashCooldown = Math.max(0, this.player.dashCooldown - 0.6);
        }
      }

      this.hitStop = Math.max(this.hitStop, 0.028);
      this.shake(0.09, 2.5);
      sound.play('crit');
    } else {
      sound.play('hit');
    }

    if (e.hp <= 0) {
      this.killEnemy(e);
    }
    return dmg;
  }

  private killEnemy(e: Enemy, grantRewards = true): void {
    const idx = this.enemies.indexOf(e);
    if (idx === -1) return;
    this.enemies.splice(idx, 1);

    this.addDecal(e.x, e.y, e.isBoss ? 34 : 12, 'blood', e.isBoss ? 0.45 : 0.3);
    this.burstParticles(e.x, e.y, e.isBoss ? 48 : 16, e.isBoss ? '#f5b942' : '#5eead4', e.isBoss ? 210 : 120);
    this.spawnRing(e.x, e.y, e.isBoss ? 96 : 28, e.isBoss ? '#fde047' : '#38e8ff', 0.3, e.isBoss ? 4 : 2);

    if (e.status.freeze > 0) {
      const cnt = this.hasEvo('cryo_brittle') ? 6 : 3;
      this.spawnIceSplinters(e.x, e.y, cnt, 22 * this.getSkillPower());
      this.addFloatingText(e.x, e.y - 12, 'SHATTER!', '#7dd3fc', 1.1);
      sound.play('cryo');
    }

    if (e.isElite && e.affix === 'splitter') {
      this.spawnEnemy('wisp', e.x - 14, e.y, false);
      this.spawnEnemy('wisp', e.x + 14, e.y, false);
    }

    if (!grantRewards) return;
    this.kills += 1;
    this.score += (e.isBoss ? 1800 : e.isElite ? 260 : 75) * (1 + Math.floor(this.comboCount / 10) * 0.25);

    // Award live Gear Mastery XP to all 4 equipped pieces!
    this.gainEquippedMasteryXp(e.isBoss ? 120 : e.isElite ? 35 : 14);

    // Gear Mastery Kill Triggers
    if (this.hasEquipped('hlm_archon_halo') && this.hasMastery('hlm_archon_halo', 3)) {
      this.player.mana = Math.min(this.player.maxMana, this.player.mana + 6);
      for (const sid of Object.keys(this.player.cooldowns) as SkillId[]) {
        this.player.cooldowns[sid] = Math.max(0, this.player.cooldowns[sid] - 0.6);
      }
    }
    if (e.status.burn > 0 && this.hasEquipped('hlm_ember_crown') && this.hasMastery('hlm_ember_crown', 5)) {
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + 4);
      this.player.mana = Math.min(this.player.maxMana, this.player.mana + 6);
    }
    if (e.status.voidMark > 0 && this.hasEquipped('clk_wraithsilk') && this.hasMastery('clk_wraithsilk', 5)) {
      this.player.dashCooldown = 0;
    }

    if (this.hasRelic('vampiric_fang')) {
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + 3);
    }

    const g = this.getGearStats();
    this.gainXp(e.xpValue);
    const goldDrop = Math.max(1, Math.round(e.goldValue * (1 + g.goldGain)));
    this.pickups.push({ id: this.nextId++, kind: 'gold', x: e.x, y: e.y, vx: (Math.random() - 0.5) * 45, vy: (Math.random() - 0.5) * 45, value: goldDrop, bob: Math.random() * 6 });

    // Elites can drop unowned Runic/Relic custom armor into your Armoury!
    if (e.isElite && Math.random() < 0.48) {
      const pool = GEAR_CATALOG.filter((item) => (item.rarity === 'runic' || item.rarity === 'relic') && !this.player.ownedGear.includes(item.id));
      if (pool.length > 0) {
        this.grantGear(pool[Math.floor(Math.random() * pool.length)].id, false);
      }
    }

    if (e.isBoss) {
      const shardMult = this.diff.shardMult * (this.hasPact('greed_sigil') ? 1.35 : 1);
      const shards = Math.round((28 + this.floor * 14) * shardMult);
      this.shardsEarnedThisRun += shards;
      this.meta.shards += shards;
      this.meta.bossesSlain += 1;
      saveMeta(this.meta);
      this.player.skillPoints += 2;
      this.player.flasks = Math.min(this.player.maxFlasks, this.player.flasks + 1);
      this.pickups.push({ id: this.nextId++, kind: 'chest', x: e.x, y: e.y + 8, vx: 0, vy: 0, value: 1, bob: 0 });

      // Guaranteed Custom Armoury Boss Trophy Drop (permanently unlocked in your Armoury!)
      const lockedHighGear = GEAR_CATALOG.filter((item) => (item.rarity === 'mythic' || item.rarity === 'relic') && !this.player.ownedGear.includes(item.id));
      if (lockedHighGear.length > 0) {
        this.grantGear(lockedHighGear[Math.floor(Math.random() * lockedHighGear.length)].id, true);
      }

      if (this.getLockedSkills().length > 0) {
        this.shrines.push({
          id: `boss_grimoire_${this.floor}_${this.nextId++}`,
          kind: 'grimoire',
          x: this.openWorld ? e.x + 28 : WORLD_W * 0.5 + 54,
          y: this.openWorld ? e.y : WORLD_H * 0.5,
          r: 14,
          used: false,
          label: 'ASTRAL GRIMOIRE',
          color: '#38e8ff',
        });
      }
      this.addFloatingText(e.x, e.y - 24, `+${shards} ASTRAL SHARDS & +1 FLASK!`, '#fde047', 1.35);
      this.hitStop = 0.14;
      this.shake(0.4, 8);
      sound.setBossMode(false);
      sound.play('fusion');

      if (this.openWorld) {
        this.bossesDefeatedInWorld[e.kind] = true;
        const slainCount = Object.values(this.bossesDefeatedInWorld).filter(Boolean).length;
        if (slainCount >= 3) {
          this.playCutscene('act3_victory');
        }
      } else if (e.kind === 'boss_aeternus' && this.floor === 3) {
        // Defeating Aeternus on Floor 3 triggers the Epilogue Story Cutscene!
        this.playCutscene('act3_victory');
      }
    } else if (Math.random() < 0.16) {
      this.pickups.push({
        id: this.nextId++,
        kind: Math.random() < 0.35 ? 'hp' : 'mana',
        x: e.x + 4,
        y: e.y,
        vx: (Math.random() - 0.5) * 40,
        vy: -25,
        value: 16,
        bob: 0,
      });
    }
    this.emitUi();
  }

  public damagePlayer(rawDmg: number, srcX: number, srcY: number, attacker?: Enemy): void {
    const p = this.player;
    if (p.invulnTimer > 0) return;

    if (p.parryTimer > 0) {
      if (attacker) {
        attacker.status.stun = Math.max(attacker.status.stun, attacker.isBoss ? 0.8 : 2.0);
        const poiseBonus = (p.origin === 'oath_ward' ? 58 : 45) * (1 + this.getGearStats().poiseMult);
        this.damageEnemy(attacker, this.getSwordDamage() * 1.45, true, 'chrono', (attacker.x - p.x) * 4, (attacker.y - p.y) * 4, {
          poiseDmg: poiseBonus,
          ignoreShield: true,
        });
      }
      this.onParrySuccess(p.x, p.y);
      p.parryTimer = 0;
      return;
    }

    const g = this.getGearStats();
    const drCap = this.hasResonance('astral_citadel') ? 0.58 : 0.45;
    const armorDR = Math.min(drCap, g.damageReduce);
    let dmg = Math.max(1, Math.round(rawDmg * (1 - armorDR) * (this.hasPact('glass_clock') ? 1.28 : 1)));
    const shownDmg = dmg;
    const hadShield = p.shield > 0;
    if (p.shield > 0) {
      const absorb = Math.min(p.shield, dmg);
      p.shield -= absorb;
      dmg -= absorb;
    }
    p.hp -= dmg;
    p.invulnTimer = 0.48;
    p.hurtFlash = 1.0;
    this.comboCount = Math.max(0, Math.floor(this.comboCount * 0.45));
    const a = Math.atan2(p.y - srcY, p.x - srcX);
    p.vx += Math.cos(a) * 140;
    p.vy += Math.sin(a) * 140;
    this.shake(0.22, 6);
    this.flash('#ef4444', 0.26);
    this.addFloatingText(p.x, p.y - 16, `-${shownDmg}`, '#f87171', 1.15);
    sound.play('hurt');

    // Thorns & Sanctum Sentinel Plate Passive: Tidal Bulwark
    if (g.thornsDmg > 0 && attacker && attacker.hp > 0) {
      this.damageEnemy(attacker, g.thornsDmg, false, 'physical', (attacker.x - p.x) * 3, (attacker.y - p.y) * 3, { ignoreShield: true });
    }
    if (this.hasEquipped('arm_sanctum_plate')) {
      this.spawnRing(p.x, p.y, 64, '#2dd4bf', 0.3, 2.8);
      for (const e of [...this.enemies]) {
        if (dist(p.x, p.y, e.x, e.y) <= 68 + e.r) {
          const ea = Math.atan2(e.y - p.y, e.x - p.x);
          if (this.hasResonance('winter_sovereign')) {
            e.status.freeze = Math.max(e.status.freeze, e.isBoss ? 0.5 : 1.6);
          } else if (this.hasMastery('arm_sanctum_plate', 3)) {
            e.status.temporal = Math.max(e.status.temporal, 1.8);
          }
          this.damageEnemy(e, Math.max(16, g.thornsDmg), false, 'cryo', Math.cos(ea) * 140, Math.sin(ea) * 140, { ignoreShield: true });
        }
      }
      if (this.hasMastery('arm_sanctum_plate', 3)) {
        p.shield = Math.min(p.maxHp * 0.65, p.shield + 12);
      }
    }

    // Sovereign Astral Aegis Passive: Astral Bastion golden stun wave when Shield shatters!
    if (hadShield && p.shield <= 0 && this.hasEquipped('arm_sovereign_aegis')) {
      this.spawnRing(p.x, p.y, 92, '#fde047', 0.38, 3.5);
      this.addFloatingText(p.x, p.y - 24, 'ASTRAL BASTION PULSE!', '#fde047', 1.2);
      for (const e of [...this.enemies]) {
        if (dist(p.x, p.y, e.x, e.y) <= 96 + e.r) {
          e.status.stun = Math.max(e.status.stun, e.isBoss ? 0.8 : 1.8);
          e.status.temporal = Math.max(e.status.temporal, 3.0);
        }
      }
    }

    if (p.hp <= 0) {
      if (this.hasRelic('phoenix_ash') && !p.phoenixUsed) {
        p.phoenixUsed = true;
        p.hp = Math.round(p.maxHp * 0.45);
        p.invulnTimer = 1.8;
        this.spawnRing(p.x, p.y, 120, '#fb923c', 0.45, 4);
        this.burstParticles(p.x, p.y, 38, '#fde047', 190);
        this.addFloatingText(p.x, p.y - 24, 'PHOENIX REBIRTH!', '#fb923c', 1.35);
        for (const e of [...this.enemies]) {
          if (dist(p.x, p.y, e.x, e.y) <= 130) {
            this.damageEnemy(e, 60 * this.getSkillPower(), true, 'solar', 0, 0, { poiseDmg: 45, ignoreShield: true });
          }
        }
        sound.play('fusion');
        this.emitUi();
        return;
      }

      p.hp = 0;
      const shardMult = this.diff.shardMult * (this.hasPact('greed_sigil') ? 1.35 : 1);
      const bonusShards = Math.round(Math.max(8, Math.floor(this.score / 220) + this.floor * 8) * shardMult);
      this.shardsEarnedThisRun += bonusShards;
      this.meta.shards += bonusShards;
      this.meta.bestFloor = Math.max(this.meta.bestFloor, this.floor);
      this.meta.bestScore = Math.max(this.meta.bestScore, Math.round(this.score));
      saveMeta(this.meta);
      this.mode = 'gameover';
      sound.setBossMode(false);
    }
    this.emitUi();
  }

  private damageProp(prop: DestructibleProp, dmg: number): void {
    prop.hp -= dmg;
    prop.hurtFlash = 1;
    if (prop.hp > 0) return;
    const idx = this.props.indexOf(prop);
    if (idx !== -1) this.props.splice(idx, 1);
    sound.play('break');
    this.burstParticles(prop.x, prop.y, 12, prop.kind === 'urn' ? '#38bdf8' : prop.kind === 'barrel' ? '#f97316' : '#a16207', 100);
    if (prop.kind === 'barrel') {
      this.addDecal(prop.x, prop.y, 30, 'scorch', 0.42);
      this.spawnRing(prop.x, prop.y, 68, '#fb923c', 0.3, 3);
      this.shake(0.18, 5);
      for (const e of [...this.enemies]) {
        if (dist(prop.x, prop.y, e.x, e.y) <= 72 + e.r) {
          this.damageEnemy(e, 48 * this.getSkillPower(), true, 'solar', 0, 0, { poiseDmg: 28, ignoreShield: true });
        }
      }
    } else if (prop.kind === 'urn') {
      this.pickups.push({ id: this.nextId++, kind: 'mana', x: prop.x, y: prop.y, vx: 0, vy: -18, value: 24, bob: 0 });
    } else if (Math.random() < 0.65) {
      this.pickups.push({ id: this.nextId++, kind: 'gold', x: prop.x, y: prop.y, vx: 0, vy: -18, value: 16, bob: 0 });
    }
  }

  private gainXp(amount: number): void {
    const p = this.player;
    const g = this.getGearStats();
    p.xp += Math.max(1, Math.round(amount * (1 + g.xpGain)));
    while (p.xp >= p.xpNext) {
      p.xp -= p.xpNext;
      p.level += 1;
      p.xpNext = Math.round(p.xpNext * 1.36 + 30);
      p.skillPoints += 1;
      p.maxHp += 8;
      p.hp = Math.min(p.maxHp, p.hp + 18);
      p.mana = p.maxMana;
      this.spawnRing(p.x, p.y, 64, '#fde047', 0.4, 3);
      this.burstParticles(p.x, p.y, 24, '#fde047', 130);
      this.addFloatingText(p.x, p.y - 22, `LEVEL ${p.level}! +1 SKILL PT`, '#fde047', 1.25);
      sound.play('levelup');
    }
  }

  private updatePickups(dt: number): void {
    const p = this.player;
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const pk = this.pickups[i];
      pk.bob += dt * 4.5;
      pk.x += pk.vx * dt;
      pk.y += pk.vy * dt;
      pk.vx *= Math.pow(0.01, dt);
      pk.vy *= Math.pow(0.01, dt);

      const d = dist(p.x, p.y, pk.x, pk.y);
      if (pk.kind !== 'chest' && d < 58) {
        const a = Math.atan2(p.y - pk.y, p.x - pk.x);
        pk.x += Math.cos(a) * 195 * dt;
        pk.y += Math.sin(a) * 195 * dt;
      }
      if (d <= p.r + 10) {
        if (pk.kind === 'hp') {
          p.hp = Math.min(p.maxHp, p.hp + pk.value);
          this.addFloatingText(p.x, p.y - 14, `+${pk.value} HP`, '#4ade80', 0.95);
        } else if (pk.kind === 'mana') {
          p.mana = Math.min(p.maxMana, p.mana + pk.value);
          this.addFloatingText(p.x, p.y - 14, `+${pk.value} MP`, '#38e8ff', 0.95);
        } else if (pk.kind === 'flask') {
          p.flasks = Math.min(p.maxFlasks, p.flasks + pk.value);
          this.addFloatingText(p.x, p.y - 14, `+${pk.value} FLASK`, '#f43f5e', 1.05);
        } else if (pk.kind === 'gold') {
          p.gold += pk.value;
          this.addFloatingText(p.x, p.y - 14, `+${pk.value}g`, '#facc15', 0.9);
        } else if (pk.kind === 'chest') {
          this.openRelicDraftModal();
        }
        sound.play('pickup');
        this.pickups.splice(i, 1);
        this.emitUi();
      }
    }
  }

  private onRoomCleared(): void {
    this.roomCleared = true;
    const p = this.player;
    if (p.passives.vanguard > 0) {
      p.shield = Math.min(p.maxHp * 0.6, p.shield + p.passives.vanguard * 10);
    }
    this.score += 200 * this.floor;
    const shardMult = this.diff.shardMult * (this.hasPact('greed_sigil') ? 1.35 : 1);
    const shardDrop = Math.round((5 + this.floor * 3) * shardMult);
    this.shardsEarnedThisRun += shardDrop;
    this.meta.shards += shardDrop;
    this.meta.bestFloor = Math.max(this.meta.bestFloor, this.floor);
    this.meta.bestScore = Math.max(this.meta.bestScore, Math.round(this.score));
    saveMeta(this.meta);

    if (this.roomKind === 'relic' || this.roomKind === 'elite' || this.bloodTrialActive) {
      this.pickups.push({ id: this.nextId++, kind: 'chest', x: WORLD_W * 0.5, y: WORLD_H * 0.45, vx: 0, vy: 0, value: 1, bob: 0 });
      if (this.bloodTrialActive) {
        p.gold += 85;
        this.addFloatingText(p.x, p.y - 34, 'BLOOD TRIAL TRIUMPH! +85g', '#ef4444', 1.25);
        this.bloodTrialActive = false;
      }
    }

    // Progressive Skill Awakening Pedestal after Chamber 1 (or Chamber 3) if skills remain locked!
    if ((this.roomIndex === 1 || this.roomIndex === 3) && this.getLockedSkills().length > 0 && this.roomKind !== 'boss') {
      this.shrines.push({
        id: `grimoire_${this.floor}_${this.roomIndex}`,
        kind: 'grimoire',
        x: WORLD_W * 0.5,
        y: WORLD_H * 0.54,
        r: 14,
        used: false,
        label: 'ASTRAL GRIMOIRE',
        color: '#38e8ff',
      });
    }

    // Spawn an optional Cursed Blood Altar after clearing Combat chambers (for high-risk pacts / trials!)
    if (this.roomKind === 'combat' && this.roomIndex >= 1 && !this.shrines.some((s) => s.kind === 'blood_altar')) {
      this.shrines.push({
        id: `blood_${this.floor}_${this.roomIndex}`,
        kind: 'blood_altar',
        x: this.worldW - 78,
        y: WORLD_H * 0.54,
        r: 14,
        used: false,
        label: 'CURSED ALTAR',
        color: '#ef4444',
      });
    }

    this.spawnPortals();
    this.addFloatingText(p.x, p.y - 24, 'CHAMBER CLEARED!', '#5eead4', 1.25);
    sound.play('portal');
    this.emitUi();
  }

  private spawnPortals(): void {
    this.portals = [];
    const y = 66;
    if (this.roomKind === 'boss') {
      this.portals.push({
        id: 'next_floor',
        x: WORLD_W * 0.5,
        y,
        r: 18,
        nextRoom: 'combat',
        label: `ASCEND TO FLOOR ${this.floor + 1}`,
        sublabel: BIOMES[this.floor % BIOMES.length].name,
        color: '#f5b942',
        nextFloor: true,
      });
      return;
    }

    if (this.roomIndex >= this.roomsPerFloor - 1) {
      this.portals.push({
        id: 'boss_gate',
        x: WORLD_W * 0.5,
        y,
        r: 19,
        nextRoom: 'boss',
        label: `BOSS GATE: ${this.biome.bossName}`,
        sublabel: '3-Phase Boss · Poise Break · Mythic Chest & Shards',
        color: '#ef4444',
        nextFloor: false,
      });
      return;
    }

    const choices: { kind: RoomKind; label: string; sub: string; color: string }[] = [
      { kind: 'relic', label: 'RELIC VAULT', sub: 'Multi-Wave Guardians · Draft 1 of 3 Relics', color: '#38e8ff' },
      { kind: 'elite', label: 'ELITE RIFT', sub: 'Deadly Elites · 2x Gold, XP & Relic Chest', color: '#f97316' },
      { kind: 'merchant', label: 'RIFT BAZAAR', sub: 'Spend Gold: Awaken Skills, Relics & Flasks', color: '#f5b942' },
      { kind: 'forge', label: 'ASTRAL FORGE', sub: 'Temper Chronoblade or Infuse +2 Skill Points', color: '#fbbf24' },
      { kind: 'fountain', label: 'STARLIGHT FOUNTAIN', sub: 'Refill Flasks, Restore HP/MP & +1 Skill Pt', color: '#34d399' },
    ];
    const seed = (this.floor * 7 + this.roomIndex * 3) % choices.length;
    const picks = [choices[seed], choices[(seed + 1) % choices.length], choices[(seed + 2) % choices.length]];
    // Always ensure Merchant Bazaar appears on Chamber 2 so Gold feels immediately rewarding!
    if (this.roomIndex === 2 && !picks.some((c) => c.kind === 'merchant')) {
      picks[1] = choices[2];
    }
    const xs = [WORLD_W * 0.25, WORLD_W * 0.5, WORLD_W * 0.75];
    picks.forEach((c, idx) => {
      this.portals.push({
        id: `portal_${idx}`,
        x: xs[idx],
        y,
        r: 16,
        nextRoom: c.kind,
        label: c.label,
        sublabel: c.sub,
        color: c.color,
        nextFloor: false,
      });
    });
  }

  public getNearPortal(): Portal | null {
    for (const pt of this.portals) {
      if (dist(this.player.x, this.player.y, pt.x, pt.y) <= pt.r + 22) return pt;
    }
    return null;
  }

  public getNearShrine(): ShrineProp | null {
    for (const sh of this.shrines) {
      if ((!sh.used || sh.kind === 'merchant_stall' || sh.kind === 'fountain') && dist(this.player.x, this.player.y, sh.x, sh.y) <= sh.r + 24) {
        return sh;
      }
    }
    return null;
  }

  public interactShrine(): boolean {
    const sh = this.getNearShrine();
    if (!sh || this.pendingModal) return false;
    if (sh.kind === 'lore') {
      sh.used = true;
      const list = LORE_WHISPERS[this.biome.id] ?? LORE_WHISPERS[0];
      const entry = list[this.loreIndex % list.length];
      this.loreIndex += 1;
      this.loreToast = { title: entry.title, text: entry.text, timer: 6.5 };
      this.gainXp(24);
      this.addFloatingText(sh.x, sh.y - 16, '+24 XP · CHRONICLE DISCOVERED', '#38e8ff', 1.0);
      sound.play('whisper');
      this.emitUi();
      return true;
    }
    if (sh.kind === 'grimoire') {
      sh.used = true;
      this.openSkillAwakenModal();
      return true;
    }
    if (sh.kind === 'blood_altar') {
      sh.used = true;
      this.openBloodAltarModal();
      return true;
    }
    if (sh.kind === 'merchant_stall') {
      this.openMerchantModal();
      return true;
    }
    if (sh.kind === 'fountain') {
      this.player.hp = this.player.maxHp;
      this.player.mana = this.player.maxMana;
      this.player.stamina = this.player.maxStamina;
      this.player.flasks = this.player.maxFlasks;
      this.burstParticles(sh.x, sh.y, 18, '#34d399', 80);
      this.rings.push({ x: sh.x, y: sh.y, r: 8, maxR: 54, color: '#34d399', life: 0.42, maxLife: 0.42, lineWidth: 2.5 });
      this.addFloatingText(sh.x, sh.y - 18, 'HEALING SPRING · FULL RESTORE', '#34d399', 1.1);
      sound.play('flask');
      this.emitUi();
      return true;
    }
    if (sh.kind === 'anvil') {
      sh.used = true;
      this.player.weaponTier += 1;
      this.burstParticles(sh.x, sh.y, 22, '#fb923c', 95);
      this.rings.push({ x: sh.x, y: sh.y, r: 8, maxR: 58, color: '#fb923c', life: 0.42, maxLife: 0.42, lineWidth: 2.6 });
      this.addFloatingText(sh.x, sh.y - 18, `EMBER ANVIL · BLADE TIER +${this.player.weaponTier}`, '#fb923c', 1.15);
      sound.play('levelup');
      this.emitUi();
      return true;
    }
    return false;
  }

  public interactPortal(): boolean {
    const pt = this.getNearPortal();
    if (!pt || this.pendingModal) return false;
    if (pt.nextFloor) {
      this.floor += 1;
      this.roomIndex = 1;
      this.meta.bestFloor = Math.max(this.meta.bestFloor, this.floor);
      saveMeta(this.meta);
    } else {
      this.roomIndex += 1;
    }
    this.buildRoom(pt.nextRoom, true);
    sound.play('portal');
    return true;
  }

  public interactNearby(): boolean {
    if (this.interactShrine()) return true;
    return this.interactPortal();
  }

  // ===================== INTERACTIVE MODALS (GRIMOIRE, MERCHANT, BLOOD ALTAR, RELICS) =====================
  public openSkillAwakenModal(): void {
    const locked = this.getLockedSkills();
    if (locked.length === 0) {
      this.player.skillPoints += 1;
      this.addFloatingText(this.player.x, this.player.y - 18, 'ALL SKILLS AWAKENED · +1 SP', '#fde047', 1.1);
      return;
    }
    const choices = locked.slice(0, 3).map((sid) => {
      const def = SKILL_MAP[sid];
      return {
        id: `awaken_${sid}`,
        title: `Awaken: ${def.name} [${def.hotkey}/${def.altKey}]`,
        subtitle: def.shortDesc,
        tag: `${def.element.toUpperCase()} GRIMOIRE`,
        color: def.color,
        apply: () => {
          this.unlockSkill(sid);
          this.pendingModal = null;
          this.emitUi();
        },
      };
    });
    this.pendingModal = {
      title: 'ASTRAL GRIMOIRE AWAKENING',
      subtitle: 'Unseal a forbidden Ultra-Skill to unlock new Spellweaving Fusion Combos',
      options: choices,
    };
    this.emitUi();
  }

  public openBloodAltarModal(): void {
    const availablePacts = CURSED_PACTS.filter((c) => !this.hasPact(c.id));
    const options: ChoiceOption[] = [];
    if (availablePacts.length > 0) {
      const pact = availablePacts[Math.floor(Math.random() * availablePacts.length)];
      options.push({
        id: `pact_${pact.id}`,
        title: `Seal Pact: ${pact.name}`,
        subtitle: `BOON: ${pact.boon} · CURSE: ${pact.curse}`,
        tag: 'CURSED PACT',
        color: pact.color,
        apply: () => {
          this.acceptPact(pact.id);
          this.pendingModal = null;
          this.emitUi();
        },
      });
    }
    options.push({
      id: 'blood_trial',
      title: 'Invoke Blood Trial',
      subtitle: 'Re-seal chamber & battle 2 relentless Elites for a Mythic Relic Chest + 85 Gold!',
      tag: 'HIGH RISK TRIAL',
      color: '#f97316',
      apply: () => {
        this.pendingModal = null;
        this.roomCleared = false;
        this.bloodTrialActive = true;
        this.portals = [];
        this.wave = this.totalWaves;
        const pool = this.getEnemyPool();
        const affixes: EliteAffix[] = ['voltaic', 'vampiric', 'frostbound', 'temporal'];
        for (let k = 0; k < 2; k++) {
          const pos = this.findSafeSpot(72, WORLD_W - 72, 72, WORLD_H - 120, 88);
          this.pendingSpawns.push({
            id: this.nextId++,
            kind: pool[(k + this.floor) % pool.length],
            x: pos.x,
            y: pos.y,
            isElite: true,
            affix: affixes[(k + this.floor) % affixes.length],
            timer: 1.0,
            maxTimer: 1.0,
          });
        }
        this.roomTitleBanner = { title: 'CURSED BLOOD TRIAL', subtitle: 'SURVIVE THE ELITE AMBUSH FOR RELIC & GOLD!', timer: 2.5 };
        sound.play('boss');
        this.emitUi();
      },
    });
    this.pendingModal = {
      title: 'CURSED BLOOD ALTAR',
      subtitle: 'Power demands sacrifice — or step away untouched',
      canClose: true,
      options,
    };
    this.emitUi();
  }

  public openMerchantModal(): void {
    const locked = this.getLockedSkills();
    const availRelic = RELICS.filter((r) => !this.hasRelic(r.id))[Math.floor(Math.random() * Math.max(1, RELICS.filter((r) => !this.hasRelic(r.id)).length))];
    const options: ChoiceOption[] = [];

    if (locked.length > 0) {
      const sid = locked[0];
      const def = SKILL_MAP[sid];
      const price = 65;
      options.push({
        id: `shop_skill_${sid}`,
        title: `Grimoire: ${def.name}`,
        subtitle: `Permanently awaken ${def.name} [${def.hotkey}/${def.altKey}] this run.`,
        tag: `${price}g · GRIMOIRE`,
        color: def.color,
        costGold: price,
        apply: () => {
          if (this.player.gold < price || !this.pendingModal) return;
          this.player.gold -= price;
          this.unlockSkill(sid);
          const opt = this.pendingModal.options.find((o) => o.id === `shop_skill_${sid}`);
          if (opt) opt.sold = true;
          sound.play('buy');
          this.emitUi();
        },
      });
    }

    if (availRelic) {
      const price = 90;
      options.push({
        id: `shop_relic_${availRelic.id}`,
        title: availRelic.name,
        subtitle: availRelic.desc,
        tag: `${price}g · ${availRelic.rarity.toUpperCase()} RELIC`,
        color: availRelic.color,
        costGold: price,
        apply: () => {
          if (this.player.gold < price || !this.pendingModal) return;
          this.player.gold -= price;
          this.grantRelic(availRelic.id);
          const opt = this.pendingModal.options.find((o) => o.id === `shop_relic_${availRelic.id}`);
          if (opt) opt.sold = true;
          sound.play('buy');
          this.emitUi();
        },
      });
    }

    const temperPrice = 70 + (this.player.weaponTier - 1) * 35;
    options.push({
      id: 'shop_temper',
      title: `Temper Blade → Tier ${this.player.weaponTier + 1}`,
      subtitle: '+6 Base Sword DMG & +15% All Skill & Fusion Power',
      tag: `${temperPrice}g · FORGE`,
      color: '#f5b942',
      costGold: temperPrice,
      apply: () => {
        if (this.player.gold < temperPrice || !this.pendingModal) return;
        this.player.gold -= temperPrice;
        this.player.weaponTier += 1;
        this.addFloatingText(this.player.x, this.player.y - 18, `BLADE TIER ${this.player.weaponTier}!`, '#f5b942', 1.2);
        const opt = this.pendingModal.options.find((o) => o.id === 'shop_temper');
        if (opt) opt.sold = true;
        sound.play('buy');
        this.emitUi();
      },
    });

    const flaskPrice = 35;
    options.push({
      id: 'shop_flask',
      title: 'Refill Crimson Flasks + 30% HP',
      subtitle: 'Restore all Crimson Flask charges and mend 30% Max HP',
      tag: `${flaskPrice}g · ALCHEMY`,
      color: '#4ade80',
      costGold: flaskPrice,
      apply: () => {
        if (this.player.gold < flaskPrice || !this.pendingModal) return;
        this.player.gold -= flaskPrice;
        this.player.flasks = this.player.maxFlasks;
        this.player.hp = Math.min(this.player.maxHp, this.player.hp + Math.round(this.player.maxHp * 0.3));
        const opt = this.pendingModal.options.find((o) => o.id === 'shop_flask');
        if (opt) opt.sold = true;
        sound.play('buy');
        this.emitUi();
      },
    });

    this.pendingModal = {
      title: 'WANDERING RIFT BAZAAR',
      subtitle: `Your Gold: ${this.player.gold}g · Purchase upgrades then click LEAVE BAZAAR`,
      canClose: true,
      isMerchant: true,
      options,
    };
    this.emitUi();
  }

  public closePendingModal(): void {
    if (this.pendingModal?.canClose) {
      this.pendingModal = null;
      sound.play('click');
      this.emitUi();
    }
  }

  public openRelicDraftModal(): void {
    const available = RELICS.filter((r) => !this.hasRelic(r.id));
    const shuffled = [...available].sort(() => Math.random() - 0.5).slice(0, 3);
    if (shuffled.length === 0) {
      this.player.skillPoints += 1;
      this.player.gold += 80;
      this.addFloatingText(this.player.x, this.player.y - 18, '+1 SKILL PT & +80g', '#fde047', 1.15);
      return;
    }
    const options: ChoiceOption[] = shuffled.map((r) => ({
      id: r.id,
      title: r.name,
      subtitle: r.desc,
      tag: r.rarity.toUpperCase(),
      color: r.color,
      apply: () => {
        this.grantRelic(r.id);
        this.pendingModal = null;
        this.emitUi();
      },
    }));
    this.pendingModal = { title: 'ASTRAL RELIC VAULT', subtitle: 'Choose 1 synergistic Relic to empower your build', options };
    this.emitUi();
  }

  private openForgeModal(): void {
    const options: ChoiceOption[] = [
      {
        id: 'forge_blade',
        title: `Temper Chronoblade (Tier ${this.player.weaponTier + 1})`,
        subtitle: '+6 Base Sword DMG & +15% All Skill & Fusion Power',
        tag: 'WEAPON FORGE',
        color: '#f5b942',
        apply: () => {
          this.player.weaponTier += 1;
          this.addFloatingText(this.player.x, this.player.y - 18, `BLADE TIER ${this.player.weaponTier}!`, '#f5b942', 1.2);
          sound.play('levelup');
          this.pendingModal = null;
          this.emitUi();
        },
      },
      {
        id: 'forge_mastery',
        title: 'Astral Core Infusion',
        subtitle: 'Gain +2 Skill Points immediately to unlock Skill Evolutions',
        tag: 'MASTERY',
        color: '#38e8ff',
        apply: () => {
          this.player.skillPoints += 2;
          this.addFloatingText(this.player.x, this.player.y - 18, '+2 SKILL POINTS!', '#38e8ff', 1.2);
          sound.play('levelup');
          this.pendingModal = null;
          this.emitUi();
        },
      },
      {
        id: 'forge_aegis',
        title: 'Runic Plate Reinforcement',
        subtitle: '+28 Max HP, +30 Shield, and restore 45% HP',
        tag: 'VANGUARD',
        color: '#34d399',
        apply: () => {
          this.player.maxHp += 28;
          this.player.hp = Math.min(this.player.maxHp, this.player.hp + Math.round(this.player.maxHp * 0.45));
          this.player.shield += 30;
          sound.play('levelup');
          this.pendingModal = null;
          this.emitUi();
        },
      },
    ];
    this.pendingModal = { title: 'ASTRAL FORGE ANVIL', subtitle: 'Temper your blade or infuse Astral Mastery', options };
  }

  private openFountainModal(): void {
    const options: ChoiceOption[] = [
      {
        id: 'fountain_restore',
        title: 'Drink Starlight Nectar',
        subtitle: 'Restore 100% HP & Mana, Refill All Crimson Flasks + Gain +1 Skill Point',
        tag: 'RESTORE',
        color: '#34d399',
        apply: () => {
          this.player.hp = this.player.maxHp;
          this.player.mana = this.player.maxMana;
          this.player.flasks = this.player.maxFlasks;
          this.player.skillPoints += 1;
          sound.play('levelup');
          this.pendingModal = null;
          this.emitUi();
        },
      },
      {
        id: 'fountain_relic',
        title: 'Claim Sunken Relic',
        subtitle: 'Open a 3-choice Relic Draft + Refill 1 Crimson Flask',
        tag: 'RELIC',
        color: '#38e8ff',
        apply: () => {
          this.player.flasks = Math.min(this.player.maxFlasks, this.player.flasks + 1);
          this.pendingModal = null;
          this.openRelicDraftModal();
        },
      },
    ];
    this.pendingModal = { title: 'CELESTIAL FOUNTAIN', subtitle: 'A tranquil pocket outside flowing time', options };
  }

  // ===================== COLLISION, HAZARDS, VFX & SNAPSHOT =====================
  public isInHazard(x: number, y: number, r: number): boolean {
    for (const w of this.walls) {
      if (w.kind !== 'hazard') continue;
      const cx = clamp(x, w.x, w.x + w.w);
      const cy = clamp(y, w.y, w.y + w.h);
      if (dist(x, y, cx, cy) < r) return true;
    }
    return false;
  }

  public collidesWall(x: number, y: number, r: number, blockHazard: boolean): boolean {
    for (const w of this.walls) {
      if (w.kind === 'hazard' && !blockHazard) continue;
      const cx = clamp(x, w.x, w.x + w.w);
      const cy = clamp(y, w.y, w.y + w.h);
      if (dist(x, y, cx, cy) < r) return true;
    }
    return false;
  }

  private moveCircle(
    ent: { x: number; y: number; r: number },
    dx: number,
    dy: number,
    blockHazard: boolean,
    write?: (nx: number, ny: number) => void
  ): void {
    let nx = ent.x + dx;
    let ny = ent.y;
    if (this.collidesWall(nx, ny, ent.r, blockHazard)) nx = ent.x;
    ny = ent.y + dy;
    if (this.collidesWall(nx, ny, ent.r, blockHazard)) ny = ent.y;
    if (write) write(nx, ny);
    else {
      ent.x = nx;
      ent.y = ny;
    }
  }

  private nearestEnemy(x: number, y: number, maxDist: number, skipId = -1): Enemy | null {
    let best: Enemy | null = null;
    let bestD = maxDist;
    for (const e of this.enemies) {
      if (e.id === skipId) continue;
      const d = dist(x, y, e.x, e.y);
      if (d < bestD) {
        bestD = d;
        best = e;
      }
    }
    return best;
  }

  private updateVfx(dt: number): void {
    for (let i = this.slashes.length - 1; i >= 0; i--) {
      this.slashes[i].life -= dt;
      if (this.slashes[i].life <= 0) this.slashes.splice(i, 1);
    }
    for (let i = this.bolts.length - 1; i >= 0; i--) {
      this.bolts[i].life -= dt;
      if (this.bolts[i].life <= 0) this.bolts.splice(i, 1);
    }
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.life -= dt;
      const t = 1 - Math.max(0, r.life / r.maxLife);
      r.r = r.maxR * (1 - Math.pow(1 - t, 3));
      if (r.life <= 0) this.rings.splice(i, 1);
    }
    for (let i = this.afterimages.length - 1; i >= 0; i--) {
      this.afterimages[i].life -= dt;
      if (this.afterimages[i].life <= 0) this.afterimages.splice(i, 1);
    }
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= Math.pow(0.08, dt);
      pt.vy *= Math.pow(0.08, dt);
      if (pt.life <= 0) this.particles.splice(i, 1);
    }
    for (let i = this.texts.length - 1; i >= 0; i--) {
      const t = this.texts[i];
      t.life -= dt;
      t.y += t.vy * dt;
      if (t.life <= 0) this.texts.splice(i, 1);
    }
    for (const pr of this.props) {
      if (pr.hurtFlash > 0) pr.hurtFlash = Math.max(0, pr.hurtFlash - dt * 5);
    }
  }

  private addCombo(n: number): void {
    this.comboCount += n;
    this.comboTimer = 4.0;
  }

  private shake(dur: number, intensity: number): void {
    this.shakeTime = Math.max(this.shakeTime, dur);
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
  }

  private flash(color: string, alpha: number): void {
    this.screenFlashColor = color;
    this.screenFlash = Math.max(this.screenFlash, alpha);
  }

  private spawnRing(x: number, y: number, maxR: number, color: string, dur: number, lineWidth = 2): void {
    this.rings.push({ x, y, r: 4, maxR, color, life: dur, maxLife: dur, lineWidth });
  }

  private burstParticles(x: number, y: number, count: number, color: string, speed: number): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = (0.35 + Math.random() * 0.75) * speed;
      const life = 0.25 + Math.random() * 0.35;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: 1.5 + Math.random() * 2,
        color,
        life,
        maxLife: life,
        glow: true,
      });
    }
  }

  private addFloatingText(x: number, y: number, text: string, color: string, scale = 1): void {
    this.texts.push({ x, y, vy: -26, text, color, scale, life: 0.95, maxLife: 0.95 });
  }

  private jaggedPath(x0: number, y0: number, x1: number, y1: number, segs: number): { x: number; y: number }[] {
    const pts = [{ x: x0, y: y0 }];
    for (let i = 1; i < segs; i++) {
      const t = i / segs;
      pts.push({
        x: x0 + (x1 - x0) * t + (Math.random() - 0.5) * 14,
        y: y0 + (y1 - y0) * t + (Math.random() - 0.5) * 14,
      });
    }
    pts.push({ x: x1, y: y1 });
    return pts;
  }

  public getSnapshot(): GameSnapshot {
    let bossEnt: Enemy | undefined;
    if (this.openWorld) {
      let bestD = 440;
      for (const e of this.enemies) {
        if (!e.isBoss) continue;
        const d = dist(this.player.x, this.player.y, e.x, e.y);
        if ((e.engaged || d <= 360) && d < bestD) {
          bestD = d;
          bossEnt = e;
        }
      }
    } else {
      bossEnt = this.enemies.find((e) => e.isBoss);
    }

    const bossBiome =
      bossEnt?.kind === 'boss_pyroclast'
        ? BIOMES[1]
        : bossEnt?.kind === 'boss_aeternus'
          ? BIOMES[2]
          : bossEnt?.kind === 'boss_verdant'
            ? BIOMES[0]
            : this.biome;

    const reg = OPEN_REGION_MAP[this.currentRegionId] ?? OPEN_WORLD_REGIONS[0];
    const wpn = GEAR_MAP[this.player.equipped.weapon] ?? GEAR_MAP.wpn_rift_katana;
    const art = wpn.ability;
    return {
      mode: this.mode,
      openWorld: this.openWorld,
      regionName: this.openWorld ? reg.name : this.biome.name,
      regionSubtitle: this.openWorld ? reg.subtitle : this.biome.subtitle,
      wardensSlainWorld: Object.values(this.bossesDefeatedInWorld).filter(Boolean).length,
      paused: this.paused,
      difficulty: this.difficulty,
      floor: this.floor,
      roomIndex: this.roomIndex,
      roomsPerFloor: this.roomsPerFloor,
      roomKind: this.roomKind,
      roomCleared: this.roomCleared,
      wave: this.wave,
      totalWaves: this.totalWaves,
      biome: this.biome,
      score: Math.round(this.score),
      kills: this.kills,
      fusionsCount: this.fusionsCount,
      parriesCount: this.parriesCount,
      comboCount: this.comboCount,
      comboRank: comboRankFromCount(this.comboCount),
      comboTimer: this.comboTimer,
      elapsedSec: this.elapsedSec,
      stamina: this.player.stamina,
      maxStamina: this.player.maxStamina,
      gliding: this.player.gliding,
      flurryTimer: this.player.flurryTimer,
      activeResonances: this.getActiveResonances().map((r) => r.name),
      gearArt: {
        id: art.id,
        name: art.name,
        color: art.color,
        cooldown: this.player.gearArtCooldown,
        maxCooldown: art.cooldown ?? 7.0,
        manaCost: art.manaCost ?? 16,
        desc: art.desc,
      },
      boss: bossEnt
        ? {
            kind: bossEnt.kind,
            name: bossBiome.bossName,
            title: bossBiome.bossTitle,
            hp: Math.max(0, Math.round(bossEnt.hp)),
            maxHp: bossEnt.maxHp,
            poise: Math.max(0, Math.round(bossEnt.poise)),
            maxPoise: bossEnt.maxPoise,
            staggerTimer: bossEnt.staggerTimer,
            phase: bossEnt.phase,
            abilityName: bossEnt.activeAbilityName ?? null,
            abilityColor: bossEnt.activeAbilityColor ?? '#38e8ff',
            abilityIsUltimate: Boolean(bossEnt.activeAbilityIsUltimate),
          }
        : null,
      fusionBanner: this.fusionBanner ? { ...this.fusionBanner } : null,
      loreToast: this.loreToast ? { ...this.loreToast } : null,
      lastSkillCast: this.lastSkillCast ? { id: this.lastSkillCast.id, timer: this.lastSkillCast.timer } : null,
      nearPortal: this.getNearPortal(),
      nearShrine: this.getNearShrine(),
      pendingModal: this.pendingModal,
      activeCutscene: this.activeCutscene,
      shardsEarnedThisRun: this.shardsEarnedThisRun,
    };
  }
}
