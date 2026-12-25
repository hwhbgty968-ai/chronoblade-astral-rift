import { sound } from './audio';
import {
  BIOMES,
  CANVAS_H,
  CANVAS_W,
  FUSIONS,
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
  DestructibleProp,
  ElementType,
  EliteAffix,
  Enemy,
  EnemyKind,
  FloatingText,
  FusionDef,
  GameSnapshot,
  InputState,
  LightningBolt,
  MetaBlessingDef,
  MetaSave,
  Particle,
  PassiveId,
  Pickup,
  Player,
  Portal,
  Projectile,
  RoomKind,
  ShadowClone,
  ShockwaveRing,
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

export class GameEngine {
  public mode: 'title' | 'playing' | 'gameover' | 'victory' = 'title';
  public paused = false;
  public meta: MetaSave = loadMeta();
  public player!: Player;
  public floor = 1;
  public roomIndex = 1;
  public readonly roomsPerFloor = 4;
  public roomKind: RoomKind = 'combat';
  public roomCleared = false;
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
  public props: DestructibleProp[] = [];
  public enemies: Enemy[] = [];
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
  public lastSkillCast: { id: SkillId; x: number; y: number; timer: number } | null = null;
  public pendingModal: ActiveChoiceModal | null = null;
  public roomTitleBanner: { title: string; subtitle: string; timer: number } | null = null;

  public input: InputState = {
    up: false,
    down: false,
    left: false,
    right: false,
    attack: false,
    mouseX: CANVAS_W * 0.65,
    mouseY: CANVAS_H * 0.5,
    moveJoyX: 0,
    moveJoyY: 0,
  };

  private nextId = 1;
  private onUiChange?: () => void;

  constructor(onUiChange?: () => void) {
    this.onUiChange = onUiChange;
    this.initPlayer();
    this.buildRoom('combat', false);
  }

  public get biome(): BiomeDef {
    return BIOMES[(this.floor - 1) % BIOMES.length];
  }

  private emitUi(): void {
    this.onUiChange?.();
  }

  public initPlayer(): void {
    const b = this.meta.blessings;
    const maxHp = 135 + b.vitality * 20;
    const maxMana = 100 + b.flow * 15;
    const px = WORLD_W * 0.5;
    const py = WORLD_H * 0.72;
    this.player = {
      x: px,
      y: py,
      vx: 0,
      vy: 0,
      r: 7,
      facingX: 1,
      facingY: 0,
      aimAngle: 0,
      hp: maxHp,
      maxHp,
      shield: 15,
      mana: maxMana,
      maxMana,
      level: 1,
      xp: 0,
      xpNext: 65,
      gold: 30,
      skillPoints: 1 + (b.fortune > 0 ? 1 : 0),
      weaponTier: 1,
      comboStep: 0,
      comboResetTimer: 0,
      attackCooldown: 0,
      dashTimer: 0,
      dashCooldown: 0,
      dashVx: 0,
      dashVy: 0,
      invulnTimer: 0,
      parryTimer: 0,
      parryCooldown: 0,
      parryRiposteTimer: 0,
      hurtFlash: 0,
      walkCycle: 0,
      phoenixUsed: false,
      scarf: Array.from({ length: 8 }, (_, i) => ({ x: px - i * 3, y: py })),
      cooldowns: { chrono: 0, blink: 0, vortex: 0, solar: 0, cryo: 0, clone: 0 },
      evolutions: {},
      passives: { blademaster: 0, chronomancer: 0, elementalist: 0, vanguard: 0 },
      relics: [],
      solarBladesTimer: 0,
      solarBladesAngle: 0,
      solarBladeCount: 3,
    };
  }

  public startNewRun(): void {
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
    this.fusionBanner = null;
    this.lastSkillCast = null;
    this.meta.runsPlayed += 1;
    saveMeta(this.meta);
    this.initPlayer();
    this.buildRoom('combat', true);
    sound.setBossMode(false);
    sound.play('portal');
    this.emitUi();
  }

  public hasRelic(id: string): boolean {
    return this.player.relics.includes(id);
  }

  public hasEvo(id: string): boolean {
    return !!this.player.evolutions[id];
  }

  public getCooldownScale(): number {
    const p = this.player;
    let mult = 1 + p.passives.chronomancer * 0.14 + this.meta.blessings.flow * 0.1;
    if (this.hasRelic('hourglass')) mult += 0.25;
    if (this.isInsideOwnChrono(p.x, p.y) && this.hasEvo('chrono_haste')) mult += 0.25;
    return mult;
  }

  public getSkillPower(): number {
    const p = this.player;
    return (1 + p.passives.elementalist * 0.22 + (p.level - 1) * 0.08 + this.meta.blessings.edge * 0.12) * (1 + (p.weaponTier - 1) * 0.16);
  }

  public getSwordDamage(): number {
    const p = this.player;
    let dmg = (20 + (p.weaponTier - 1) * 8 + (p.level - 1) * 2.5) * (1 + p.passives.blademaster * 0.18 + this.meta.blessings.edge * 0.12);
    if (this.hasRelic('whetstone')) dmg *= 1.2;
    return dmg;
  }

  public getCritChance(): number {
    const p = this.player;
    let c = 0.14 + p.passives.blademaster * 0.06;
    if (this.isInsideOwnChrono(p.x, p.y) && this.hasEvo('chrono_haste')) c += 0.25;
    if (p.parryRiposteTimer > 0) c = 1;
    return Math.min(1, c);
  }

  public isInsideOwnChrono(x: number, y: number): boolean {
    return this.zones.some((z) => z.kind === 'chrono' && dist(x, y, z.x, z.y) <= z.r);
  }

  public unlockEvolution(evoId: string): boolean {
    if (this.player.evolutions[evoId]) return false;
    const evo = SKILLS.flatMap((s) => s.evolutions).find((e) => e.id === evoId);
    if (!evo || this.player.skillPoints < evo.cost) return false;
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
      this.player.maxHp += 28;
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + 28);
      this.player.shield += 12;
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
      this.player.maxMana += 45;
      this.player.mana = Math.min(this.player.maxMana, this.player.mana + 45);
    }
    if (def) {
      this.addFloatingText(this.player.x, this.player.y - 18, `RELIC: ${def.name}`, def.color, 1.15);
      this.spawnRing(this.player.x, this.player.y, 44, def.color, 0.35, 2);
    }
    sound.play('levelup');
    this.emitUi();
  }

  // ===================== ROOM GENERATION =====================
  public buildRoom(kind: RoomKind, announce = true): void {
    this.roomKind = kind;
    this.roomCleared = false;
    this.enemies = [];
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
    this.walls = [];
    this.torches = [];

    // Perimeter walls (2 tiles thick top for perspective bevel, 1 tile sides/bottom)
    const wallT = TILE;
    this.walls.push(
      { x: 0, y: 0, w: WORLD_W, h: wallT * 2, kind: 'wall' },
      { x: 0, y: WORLD_H - wallT, w: WORLD_W, h: wallT, kind: 'wall' },
      { x: 0, y: 0, w: wallT, h: WORLD_H, kind: 'wall' },
      { x: WORLD_W - wallT, y: 0, w: wallT, h: WORLD_H, kind: 'wall' }
    );

    // Atmospheric wall braziers
    for (const tx of [80, 200, 304, 408, 528]) {
      this.torches.push({ x: tx, y: 34, phase: tx * 0.13 });
    }
    for (const ty of [120, 260]) {
      this.torches.push({ x: 24, y: ty, phase: ty * 0.17 }, { x: WORLD_W - 24, y: ty, phase: ty * 0.23 });
    }

    // Interior arena pillars / architecture variation
    const layoutIdx = (this.floor * 3 + this.roomIndex) % 4;
    if (kind !== 'fountain' && kind !== 'forge') {
      if (layoutIdx === 0 || kind === 'boss') {
        // 4 classic corner sanctuary pillars
        for (const [px, py] of [[136, 108], [WORLD_W - 168, 108], [136, WORLD_H - 136], [WORLD_W - 168, WORLD_H - 136]]) {
          this.walls.push({ x: px, y: py, w: 32, h: 32, kind: 'pillar' });
          this.torches.push({ x: px + 16, y: py + 12, phase: px * 0.05 });
        }
      } else if (layoutIdx === 1) {
        // Dual central colonnade + side hazards
        for (const px of [210, WORLD_W - 242]) {
          this.walls.push({ x: px, y: 156, w: 32, h: 64, kind: 'pillar' });
        }
        this.walls.push({ x: 84, y: 170, w: 56, h: 38, kind: 'hazard' });
        this.walls.push({ x: WORLD_W - 140, y: 170, w: 56, h: 38, kind: 'hazard' });
      } else if (layoutIdx === 2) {
        // Central obsidian altar + diagonal cover
        this.walls.push({ x: WORLD_W / 2 - 24, y: WORLD_H / 2 - 20, w: 48, h: 40, kind: 'pillar' });
        this.walls.push({ x: 112, y: 112, w: 28, h: 28, kind: 'pillar' });
        this.walls.push({ x: WORLD_W - 140, y: WORLD_H - 136, w: 28, h: 28, kind: 'pillar' });
      } else {
        // Flanking elemental channels + pillars
        this.walls.push({ x: 176, y: 96, w: 32, h: 32, kind: 'pillar' });
        this.walls.push({ x: WORLD_W - 208, y: 96, w: 32, h: 32, kind: 'pillar' });
        this.walls.push({ x: 176, y: WORLD_H - 128, w: 32, h: 32, kind: 'pillar' });
        this.walls.push({ x: WORLD_W - 208, y: WORLD_H - 128, w: 32, h: 32, kind: 'pillar' });
        this.walls.push({ x: WORLD_W / 2 - 36, y: 108, w: 72, h: 22, kind: 'hazard' });
      }
    }

    // Place player safely at south gate
    this.player.x = WORLD_W * 0.5;
    this.player.y = WORLD_H - 52;
    this.player.vx = 0;
    this.player.vy = 0;
    for (let i = 0; i < this.player.scarf.length; i++) {
      this.player.scarf[i] = { x: this.player.x, y: this.player.y + i * 2 };
    }
    this.camX = clamp(this.player.x - CANVAS_W / 2, 0, WORLD_W - CANVAS_W);
    this.camY = clamp(this.player.y - CANVAS_H / 2, 0, WORLD_H - CANVAS_H);

    // Destructible crates, mana urns & explosive barrels!
    const propCount = kind === 'boss' ? 4 : 7;
    const propKinds: DestructibleProp['kind'][] = ['crate', 'urn', 'barrel'];
    for (let i = 0; i < propCount; i++) {
      const pos = this.findSafeSpot(64, WORLD_W - 64, 72, WORLD_H - 96, 56);
      this.props.push({
        id: this.nextId++,
        kind: propKinds[i % propKinds.length],
        x: pos.x,
        y: pos.y,
        r: 8,
        hp: 18,
        maxHp: 18,
        hurtFlash: 0,
      });
    }

    // Spawn enemies or special sanctuary interactables
    if (kind === 'combat' || kind === 'elite' || kind === 'relic') {
      const count = (kind === 'elite' ? 5 : 4) + this.floor * 2 + Math.floor(this.roomIndex * 0.7);
      const pool: EnemyKind[] =
        this.floor === 1
          ? ['wisp', 'stalker', 'juggernaut', 'bomber', 'frost']
          : this.floor === 2
            ? ['pyro', 'stalker', 'juggernaut', 'bomber', 'sentinel', 'wisp']
            : ['stalker', 'pyro', 'frost', 'sentinel', 'juggernaut', 'bomber', 'wisp'];

      const affixes: EliteAffix[] = ['voltaic', 'vampiric', 'frostbound', 'temporal', 'splitter'];
      for (let i = 0; i < count; i++) {
        const pos = this.findSafeSpot(56, WORLD_W - 56, 62, WORLD_H - 135, 95);
        const ek = pool[(i + this.floor + this.roomIndex) % pool.length];
        const isElite = (kind === 'elite' && i < 2) || (kind === 'relic' && i === 0) || (this.floor >= 2 && i === 0);
        this.spawnEnemy(ek, pos.x, pos.y, isElite, isElite ? affixes[(i + this.floor) % affixes.length] : undefined);
      }
      sound.setBossMode(false);
    } else if (kind === 'boss') {
      const b = this.biome;
      this.spawnEnemy(b.bossKind, WORLD_W * 0.5, 118, false);
      sound.setBossMode(true);
      sound.play('boss');
    } else if (kind === 'forge' || kind === 'fountain') {
      // Sanctuary chamber: immediately cleared + present interactive choice modal!
      this.roomCleared = true;
      this.spawnPortals();
      if (kind === 'forge') this.openForgeModal();
      else this.openFountainModal();
    }

    if (announce) {
      const label =
        kind === 'boss'
          ? `BOSS: ${this.biome.bossName}`
          : kind === 'elite'
            ? 'ELITE RIFT GAUNTLET'
            : kind === 'relic'
              ? 'ANCIENT RELIC VAULT'
              : kind === 'forge'
                ? 'ASTRAL FORGE SANCTUARY'
                : kind === 'fountain'
                  ? 'CELESTIAL FOUNTAIN'
                  : `FLOOR ${this.floor} · CHAMBER ${this.roomIndex}`;
      this.roomTitleBanner = { title: label, subtitle: this.biome.name, timer: 2.7 };
    }
    this.emitUi();
  }

  private findSafeSpot(minX: number, maxX: number, minY: number, maxY: number, minPlayerDist: number): { x: number; y: number } {
    for (let attempt = 0; attempt < 40; attempt++) {
      const x = minX + Math.random() * (maxX - minX);
      const y = minY + Math.random() * (maxY - minY);
      if (dist(x, y, this.player.x, this.player.y) < minPlayerDist) continue;
      if (this.collidesWall(x, y, 14, true)) continue;
      return { x, y };
    }
    return { x: WORLD_W * 0.5, y: 110 };
  }

  public spawnEnemy(kind: EnemyKind, x: number, y: number, isElite = false, affix?: EliteAffix): Enemy {
    const scale = 1 + (this.floor - 1) * 0.42 + (this.roomIndex - 1) * 0.1;
    const isBoss = kind.startsWith('boss_');
    const baseStats: Record<EnemyKind, { name: string; hp: number; spd: number; dmg: number; r: number; xp: number; gold: number }> = {
      wisp: { name: 'Wisp Archer', hp: 52, spd: 56, dmg: 12, r: 8, xp: 18, gold: 10 },
      stalker: { name: 'Rift Stalker', hp: 62, spd: 86, dmg: 15, r: 8, xp: 24, gold: 14 },
      juggernaut: { name: 'Iron Juggernaut', hp: 115, spd: 42, dmg: 22, r: 11, xp: 30, gold: 18 },
      pyro: { name: 'Pyro Acolyte', hp: 60, spd: 48, dmg: 17, r: 8, xp: 24, gold: 14 },
      frost: { name: 'Frost Weaver', hp: 64, spd: 50, dmg: 15, r: 8, xp: 24, gold: 15 },
      bomber: { name: 'Void Bomber', hp: 46, spd: 94, dmg: 26, r: 8, xp: 22, gold: 13 },
      sentinel: { name: 'Chrono Sentinel', hp: 84, spd: 18, dmg: 18, r: 10, xp: 28, gold: 16 },
      boss_verdant: { name: 'Verdant Colossus', hp: 680, spd: 46, dmg: 22, r: 18, xp: 160, gold: 120 },
      boss_pyroclast: { name: 'Pyroclast', hp: 920, spd: 58, dmg: 26, r: 18, xp: 220, gold: 170 },
      boss_aeternus: { name: 'Aeternus', hp: 1180, spd: 68, dmg: 28, r: 19, xp: 300, gold: 240 },
    };
    const st = baseStats[kind];
    const eliteMult = isElite ? 1.75 : 1;
    const hp = Math.round(st.hp * scale * eliteMult);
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
      speed: st.spd * (isElite && affix === 'temporal' ? 1.25 : 1),
      damage: Math.round(st.dmg * (1 + (this.floor - 1) * 0.25) * (isElite ? 1.2 : 1)),
      xpValue: Math.round(st.xp * (isElite ? 1.8 : 1)),
      goldValue: Math.round(st.gold * (isElite ? 2 : 1) * (1 + this.meta.blessings.fortune * 0.25)),
      aiTimer: 0.5 + Math.random() * 0.8,
      aiState: 'chase',
      phase: 1,
      aimAngle: 0,
      telegraphTimer: 0,
      telegraphMax: 0.6,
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
    };
    this.enemies.push(e);
    return e;
  }

  // ===================== COMBAT ACTIONS =====================
  public triggerAttack(): boolean {
    if (this.mode !== 'playing' || this.paused || this.pendingModal) return false;
    const p = this.player;
    if (p.attackCooldown > 0) return false;

    const inChrono = this.isInsideOwnChrono(p.x, p.y);
    const haste = inChrono ? (this.hasEvo('chrono_haste') ? 1.75 : 1.4) : 1.0;

    p.comboStep = (p.comboStep % 3) + 1;
    p.comboResetTimer = 0.9;
    p.attackCooldown = (p.comboStep === 3 ? 0.34 : 0.22) / haste;

    const angle = p.aimAngle;
    const baseReach = (p.comboStep === 3 ? 44 : 36) * (this.hasRelic('whetstone') ? 1.25 : 1);
    const span = p.comboStep === 3 ? Math.PI * 1.15 : Math.PI * 0.78;
    const stepMult = p.comboStep === 3 ? 1.48 : p.comboStep === 2 ? 1.12 : 1.0;
    const dmg = this.getSwordDamage() * stepMult;

    // Slight forward combat lunge for crispy action feel
    p.vx += Math.cos(angle) * (p.comboStep === 3 ? 95 : 55);
    p.vy += Math.sin(angle) * (p.comboStep === 3 ? 95 : 55);

    this.slashes.push({
      x: p.x + Math.cos(angle) * 6,
      y: p.y + Math.sin(angle) * 6,
      angle,
      radius: baseReach,
      span,
      color: p.parryRiposteTimer > 0 ? '#fde047' : p.comboStep === 3 ? '#fbbf24' : '#38e8ff',
      life: 0.16,
      maxLife: 0.16,
      thickness: p.comboStep === 3 ? 8 : 5,
    });

    sound.play(p.comboStep === 3 ? 'slash3' : p.comboStep === 2 ? 'slash2' : 'slash1');

    // Hit enemies in arc
    let hitAny = false;
    for (const e of [...this.enemies]) {
      const d = dist(p.x, p.y, e.x, e.y);
      if (d > baseReach + e.r) continue;
      const a = Math.atan2(e.y - p.y, e.x - p.x);
      if (Math.abs(angleDiff(angle, a)) > span * 0.58 && d > e.r + 12) continue;

      const isCrit = Math.random() < this.getCritChance();
      const dealt = this.damageEnemy(e, dmg, isCrit, 'physical', Math.cos(a) * 120, Math.sin(a) * 120);
      if (dealt > 0) {
        hitAny = true;
        // Restore mana on melee strike!
        p.mana = Math.min(p.maxMana, p.mana + (this.hasRelic('mana_conduit') ? 9 : 5));
        if (this.hasRelic('frost_crown')) {
          if (e.status.freeze > 0) {
            this.spawnIceSplinters(e.x, e.y, 4, dmg * 0.55);
          } else {
            e.status.freeze = Math.max(e.status.freeze, 0.7);
          }
        }
      }
    }

    // Break nearby crates/urns/barrels
    for (const prop of [...this.props]) {
      if (dist(p.x, p.y, prop.x, prop.y) <= baseReach + prop.r) {
        const a = Math.atan2(prop.y - p.y, prop.x - p.x);
        if (Math.abs(angleDiff(angle, a)) <= span * 0.65) {
          this.damageProp(prop, dmg);
        }
      }
    }

    // 3rd combo hit + Voltaic Coil relic fires chain lightning!
    if (p.comboStep === 3 && this.hasRelic('storm_coil') && this.enemies.length > 0) {
      this.fireChainLightning(p.x, p.y, dmg * 0.85, 3);
    }

    // 3rd combo hit fires an astral crescent wave projectile!
    if (p.comboStep === 3) {
      this.projectiles.push({
        id: this.nextId++,
        fromPlayer: true,
        x: p.x + Math.cos(angle) * 14,
        y: p.y + Math.sin(angle) * 14,
        vx: Math.cos(angle) * 260,
        vy: Math.sin(angle) * 260,
        r: 7,
        damage: dmg * 0.72,
        color: '#fbbf24',
        coreColor: '#ffffff',
        element: 'chrono',
        life: 0.45,
        pierce: 2,
        homing: false,
      });
    }

    if (hitAny && p.parryRiposteTimer > 0) {
      p.parryRiposteTimer = 0;
    }

    // Active Shadow Clones mirror your sword strike!
    for (const cl of this.clones) {
      const target = this.nearestEnemy(cl.x, cl.y, 120);
      const ca = target ? Math.atan2(target.y - cl.y, target.x - cl.x) : angle;
      const mult = this.hasEvo('clone_echo') ? 0.8 : 0.48;
      this.slashes.push({
        x: cl.x + Math.cos(ca) * 5,
        y: cl.y + Math.sin(ca) * 5,
        angle: ca,
        radius: 34,
        span: Math.PI * 0.85,
        color: '#67e8f9',
        life: 0.14,
        maxLife: 0.14,
        thickness: 4,
      });
      for (const e of [...this.enemies]) {
        if (dist(cl.x, cl.y, e.x, e.y) <= 38 + e.r) {
          this.damageEnemy(e, dmg * mult, false, 'chrono', 0, 0);
        }
      }
    }

    return true;
  }

  public triggerParry(): boolean {
    if (this.mode !== 'playing' || this.paused || this.pendingModal) return false;
    const p = this.player;
    if (p.parryCooldown > 0) return false;
    const win = this.hasRelic('aegis_mirror') ? 0.36 : 0.24;
    p.parryTimer = win;
    p.parryCooldown = 1.05;
    this.spawnRing(p.x, p.y, 24, '#fde047', 0.22, 2);
    sound.play('click');

    // Immediate projectile check for super-responsive parry deflections!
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
    pr.damage = Math.max(38, pr.damage * 2.6 * this.getSkillPower());
    pr.color = '#fde047';
    pr.coreColor = '#ffffff';
    pr.life = 2.0;
    const target = this.nearestEnemy(pr.x, pr.y, 320);
    if (target) {
      const a = Math.atan2(target.y - pr.y, target.x - pr.x);
      const spd = Math.max(240, Math.hypot(pr.vx, pr.vy) * 1.45);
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
    p.mana = Math.min(p.maxMana, p.mana + p.maxMana * 0.4);
    p.invulnTimer = Math.max(p.invulnTimer, 0.45);
    p.parryRiposteTimer = 2.5;
    p.parryCooldown = 0.2;
    if (this.hasRelic('aegis_mirror')) p.shield = Math.min(p.maxHp * 0.6, p.shield + 20);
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
    if (this.mode !== 'playing' || this.paused || this.pendingModal) return false;
    const p = this.player;
    if (p.dashCooldown > 0 || p.dashTimer > 0) return false;

    let dx = (this.input.right ? 1 : 0) - (this.input.left ? 1 : 0) + this.input.moveJoyX;
    let dy = (this.input.down ? 1 : 0) - (this.input.up ? 1 : 0) + this.input.moveJoyY;
    if (Math.hypot(dx, dy) < 0.1) {
      dx = Math.cos(p.aimAngle);
      dy = Math.sin(p.aimAngle);
    } else {
      const m = Math.hypot(dx, dy);
      dx /= m;
      dy /= m;
    }

    p.dashTimer = 0.15;
    p.dashCooldown = this.hasRelic('phase_cloak') ? 0.52 : 0.78;
    p.invulnTimer = Math.max(p.invulnTimer, 0.24);
    p.dashVx = dx * 370;
    p.dashVy = dy * 370;

    // Phaseweave Cloak relic leaves an explosive astral burst behind!
    if (this.hasRelic('phase_cloak')) {
      const ox = p.x;
      const oy = p.y;
      this.spawnRing(ox, oy, 38, '#67e8f9', 0.26, 2);
      for (const e of [...this.enemies]) {
        if (dist(ox, oy, e.x, e.y) <= 42 + e.r) {
          this.damageEnemy(e, 26 * this.getSkillPower(), false, 'chrono', 0, 0);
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

    // Special recast for Phantom Mirage: SWAP positions with clone & trigger Supernova!
    if (skillId === 'clone' && this.clones.length > 0) {
      const cl = this.clones[0];
      const ox = p.x;
      const oy = p.y;
      p.x = cl.x;
      p.y = cl.y;
      p.invulnTimer = Math.max(p.invulnTimer, 0.45);
      this.detonateClone(cl, this.hasEvo('clone_nova') ? 2.1 : 1.2);
      this.clones.shift();
      this.bolts.push({ points: this.jaggedPath(ox, oy, p.x, p.y, 6), color: '#fde047', life: 0.28, maxLife: 0.28, width: 2.5 });
      this.addFloatingText(p.x, p.y - 16, 'MIRAGE SWAP!', '#fde047', 1.15);
      sound.play('judgment');
      this.emitUi();
      return true;
    }

    if (p.cooldowns[skillId] > 0) return false;
    if (p.mana < def.manaCost) {
      this.addFloatingText(p.x, p.y - 14, 'LOW MANA', '#94a3b8', 0.9);
      return false;
    }

    p.mana -= def.manaCost;
    p.cooldowns[skillId] = def.cooldown / this.getCooldownScale();
    const power = this.getSkillPower();
    const targetX = clamp(this.camX + this.input.mouseX, 24, WORLD_W - 24);
    const targetY = clamp(this.camY + this.input.mouseY, 40, WORLD_H - 24);
    let castX = targetX;
    let castY = targetY;

    switch (skillId) {
      case 'chrono': {
        castX = p.x;
        castY = p.y;
        const r = this.hasEvo('chrono_eternal') ? 132 : 104;
        const dur = (this.hasEvo('chrono_eternal') ? 7.2 : 4.8) + (this.hasRelic('hourglass') ? 1.5 : 0);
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
        const maxChain = this.hasEvo('blink_conduit') ? 8 : 5;
        const hitSet = new Set<number>();
        let cx = p.x;
        let cy = p.y;
        const chained: Enemy[] = [];
        for (let step = 0; step < maxChain; step++) {
          let best: Enemy | null = null;
          let bestD = 165;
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
          // Teleport cleanly toward cursor even if no enemies in range!
          const a = Math.atan2(targetY - p.y, targetX - p.x);
          const nx = clamp(p.x + Math.cos(a) * 110, 24, WORLD_W - 24);
          const ny = clamp(p.y + Math.sin(a) * 110, 40, WORLD_H - 24);
          if (!this.collidesWall(nx, ny, p.r, false)) {
            this.bolts.push({ points: this.jaggedPath(p.x, p.y, nx, ny, 6), color: '#60f3ff', life: 0.25, maxLife: 0.25, width: 2 });
            p.x = nx;
            p.y = ny;
          }
          castX = p.x;
          castY = p.y;
        } else {
          const last = chained[chained.length - 1];
          // Land cleanly beside final target
          const landX = clamp(last.x + (last.x > p.x ? 16 : -16), 24, WORLD_W - 24);
          const landY = clamp(last.y, 40, WORLD_H - 24);
          if (!this.collidesWall(landX, landY, p.r, false)) {
            p.x = landX;
            p.y = landY;
          }
          p.invulnTimer = Math.max(p.invulnTimer, 0.4);
          castX = last.x;
          castY = last.y;
          let killedAny = false;
          for (const e of chained) {
            e.status.shock = Math.max(e.status.shock, 4.0);
            const preHp = e.hp;
            this.damageEnemy(e, 28 * power, false, 'lightning', 0, 0);
            if (preHp > 0 && e.hp <= 0) killedAny = true;
            // Delayed samurai Judgment Slash!
            e.judgmentTimer = 0.45;
            e.judgmentDamage = (this.hasEvo('blink_rend') ? 54 : 32) * power;
            if (this.hasEvo('blink_conduit')) {
              this.fireChainLightning(e.x, e.y, 16 * power, 2, e.id);
            }
          }
          if (killedAny && this.hasEvo('blink_reset')) {
            p.cooldowns.blink *= 0.45;
            p.mana = Math.min(p.maxMana, p.mana + 22);
            this.addFloatingText(p.x, p.y - 22, 'BLINK RESET!', '#60f3ff', 1.05);
          }
        }
        this.hitStop = 0.05;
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
          r: 86,
          life: 3.6,
          maxLife: 3.6,
          tickTimer: 0,
          damage: 18 * power,
          fused: false,
        });
        if (this.hasEvo('vortex_twin')) {
          this.zones.push({
            id: this.nextId++,
            kind: 'vortex',
            x: clamp(castX + 46, 42, WORLD_W - 42),
            y: clamp(castY - 22, 54, WORLD_H - 42),
            r: 64,
            life: 3.2,
            maxLife: 3.2,
            tickTimer: 0,
            damage: 14 * power,
            fused: false,
          });
        }
        this.spawnRing(castX, castY, 86, '#34d399', 0.32, 2.5);
        sound.play('vortex');
        break;
      }

      case 'solar': {
        this.triggerSolarImpact(castX, castY, 54, 46 * power, power);
        if (this.hasEvo('solar_meteor')) {
          for (let i = 0; i < 3; i++) {
            const a = (i / 3) * Math.PI * 2 + Math.random() * 0.6;
            const mx = clamp(castX + Math.cos(a) * 48, 32, WORLD_W - 32);
            const my = clamp(castY + Math.sin(a) * 48, 48, WORLD_H - 32);
            this.triggerSolarImpact(mx, my, 38, 30 * power, power);
          }
        }
        // Orbiting Solar Blades around player!
        p.solarBladesTimer = 7.5;
        p.solarBladeCount = this.hasEvo('solar_corona') ? 5 : 3;
        sound.play('solar');
        break;
      }

      case 'cryo': {
        castX = p.x;
        castY = p.y;
        const r = 92;
        const freezeDur = this.hasEvo('cryo_aegis') ? 4.2 : 2.7;
        if (this.hasEvo('cryo_aegis')) {
          p.shield = Math.min(p.maxHp * 0.7, p.shield + 24);
        }
        this.spawnRing(castX, castY, r, '#7dd3fc', 0.34, 3.5);
        this.burstParticles(castX, castY, 26, '#bae6fd', 150);
        for (const e of [...this.enemies]) {
          const d = dist(castX, castY, e.x, e.y);
          if (d <= r + e.r) {
            e.status.freeze = Math.max(e.status.freeze, e.isBoss ? freezeDur * 0.45 : freezeDur);
            this.damageEnemy(e, 34 * power, false, 'cryo', 0, 0);
          }
        }
        if (this.hasEvo('cryo_spires')) {
          for (let i = 0; i < 4; i++) {
            const a = (i / 4) * Math.PI * 2 + 0.4;
            this.zones.push({
              id: this.nextId++,
              kind: 'glacial_spire',
              x: clamp(castX + Math.cos(a) * 46, 30, WORLD_W - 30),
              y: clamp(castY + Math.sin(a) * 46, 46, WORLD_H - 30),
              r: 16,
              life: 6.5,
              maxLife: 6.5,
              tickTimer: 0,
              damage: 14 * power,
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
          const cx = clamp(p.x + Math.cos(a) * 26, 26, WORLD_W - 26);
          const cy = clamp(p.y + Math.sin(a) * 26, 44, WORLD_H - 26);
          this.clones.push({
            id: this.nextId++,
            x: cx,
            y: cy,
            vx: 0,
            vy: 0,
            life: 9.0,
            maxLife: 9.0,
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

    // Check SPELLWEAVING FUSION COMBOS!
    this.checkAndTriggerFusion(skillId, castX, castY);
    this.lastSkillCast = { id: skillId, x: castX, y: castY, timer: 3.8 };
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
      life: 4.0,
      maxLife: 4.0,
      tickTimer: 0,
      damage: 14 * power,
      fused: false,
    });
    this.spawnRing(x, y, r, '#ff9636', 0.32, 3);
    this.burstParticles(x, y, 22, '#fb923c', 140);
    this.shake(0.18, 4.5);
    for (const e of [...this.enemies]) {
      if (dist(x, y, e.x, e.y) <= r + e.r) {
        e.status.burn = Math.max(e.status.burn, 4.5);
        e.status.burnDps = Math.max(e.status.burnDps, 12 * power);
        this.damageEnemy(e, dmg, false, 'solar', 0, 0);
      }
    }
  }

  private checkAndTriggerFusion(castSkill: SkillId, x: number, y: number): void {
    const power = this.getSkillPower() * (this.hasRelic('prism_core') ? 1.45 : 1.0);
    let triggered: FusionDef | null = null;

    // 1. Dual Resonance if active Shadow Clone exists when casting any other skill!
    if (castSkill !== 'clone' && this.clones.length > 0) {
      triggered = FUSIONS.find((f) => f.id === 'dual_resonance')!;
      for (const cl of this.clones) {
        this.spawnRing(cl.x, cl.y, 68, '#fde047', 0.35, 2.5);
        this.burstParticles(cl.x, cl.y, 18, '#fde047', 130);
        for (const e of [...this.enemies]) {
          if (dist(cl.x, cl.y, e.x, e.y) <= 74 + e.r) {
            this.damageEnemy(e, 44 * power, true, 'chrono', 0, 0);
          }
        }
      }
    }

    // 2. Check recent skill chain OR active overlapping zone!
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
        vortexZone.r = 112;
        vortexZone.life = 4.2;
        vortexZone.maxLife = 4.2;
        vortexZone.damage = 38 * power;
      } else {
        this.zones.push({ id: this.nextId++, kind: 'quasar', x: zx, y: zy, r: 112, life: 4.2, maxLife: 4.2, tickTimer: 0, damage: 38 * power, fused: true });
      }
      this.spawnRing(zx, zy, 128, f.color, 0.45, 4);
      this.burstParticles(zx, zy, 36, '#fde047', 190);
      for (const e of [...this.enemies]) {
        if (dist(zx, zy, e.x, e.y) <= 132 + e.r) {
          e.status.burn = Math.max(e.status.burn, 5);
          e.status.burnDps = Math.max(e.status.burnDps, 20 * power);
          this.damageEnemy(e, 74 * power, true, 'solar', 0, 0);
        }
      }
      triggered = f;
    } else if ((castSkill === 'blink' && this.enemies.some((e) => e.status.freeze > 0)) || candidate?.id === 'superconduct_shatter') {
      const f = FUSIONS.find((q) => q.id === 'superconduct_shatter')!;
      for (const e of [...this.enemies]) {
        if (e.status.freeze > 0 || dist(x, y, e.x, e.y) < 160) {
          this.spawnRing(e.x, e.y, 72, '#38bdf8', 0.34, 3);
          this.fireChainLightning(e.x, e.y, 68 * power, 5);
          this.damageEnemy(e, 64 * power, true, 'lightning', 0, 0);
        }
      }
      triggered = f;
    } else if ((castSkill === 'blink' && chronoZone) || (castSkill === 'chrono' && prev === 'blink') || candidate?.id === 'judgment_cut_end') {
      const f = FUSIONS.find((q) => q.id === 'judgment_cut_end')!;
      const cx = chronoZone?.x ?? this.player.x;
      const cy = chronoZone?.y ?? this.player.y;
      const cr = chronoZone?.r ?? 120;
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
      this.spawnRing(cx, cy, cr + 24, '#facc15', 0.45, 4);
      for (const e of [...this.enemies]) {
        if (dist(cx, cy, e.x, e.y) <= cr + 40) {
          this.damageEnemy(e, 86 * power, true, 'chrono', 0, 0);
        }
      }
      triggered = f;
    } else if (candidate?.id === 'thermal_meltdown') {
      const f = FUSIONS.find((q) => q.id === 'thermal_meltdown')!;
      this.spawnRing(x, y, 136, f.color, 0.46, 4.5);
      this.burstParticles(x, y, 40, '#fda4af', 200);
      for (const e of [...this.enemies]) {
        if (dist(x, y, e.x, e.y) <= 145 + e.r) {
          this.damageEnemy(e, 82 * power, true, 'solar', 0, 0);
        }
      }
      triggered = f;
    } else if ((castSkill === 'vortex' && chronoZone) || (castSkill === 'chrono' && vortexZone) || candidate?.id === 'event_horizon') {
      const f = FUSIONS.find((q) => q.id === 'event_horizon')!;
      if (vortexZone) {
        vortexZone.fused = true;
        vortexZone.life += 3.0;
        vortexZone.maxLife += 3.0;
        vortexZone.damage *= 2;
        vortexZone.r = Math.max(vortexZone.r, 118);
        this.spawnRing(vortexZone.x, vortexZone.y, 124, f.color, 0.42, 3.5);
      }
      for (const e of [...this.enemies]) {
        if (dist(x, y, e.x, e.y) <= 145) {
          e.status.temporal = Math.max(e.status.temporal, 4.5);
          this.damageEnemy(e, 58 * power, true, 'void', 0, 0);
        }
      }
      triggered = f;
    }

    if (triggered) {
      this.fusionsCount += 1;
      this.meta.fusionsTriggered += 1;
      this.score += 350;
      this.addCombo(5);
      this.hitStop = 0.095;
      this.shake(0.28, 7);
      this.flash(triggered.color, 0.26);
      if (this.hasRelic('prism_core')) {
        this.player.mana = Math.min(this.player.maxMana, this.player.mana + 30);
      }
      this.fusionBanner = { name: triggered.name, desc: triggered.desc, color: triggered.color, timer: 2.8 };
      sound.play('fusion');
    }
  }

  private detonateClone(cl: ShadowClone, mult = 1.0): void {
    const dmg = 55 * this.getSkillPower() * mult;
    this.spawnRing(cl.x, cl.y, 88, '#f59e0b', 0.36, 3.5);
    this.burstParticles(cl.x, cl.y, 28, '#fde047', 160);
    this.shake(0.18, 4.5);
    for (const e of [...this.enemies]) {
      if (dist(cl.x, cl.y, e.x, e.y) <= 92 + e.r) {
        this.damageEnemy(e, dmg, true, 'chrono', 0, 0);
      }
    }
  }

  private fireChainLightning(sx: number, sy: number, dmg: number, bounces: number, skipId = -1): void {
    const hit = new Set<number>(skipId >= 0 ? [skipId] : []);
    let cx = sx;
    let cy = sy;
    for (let i = 0; i < bounces; i++) {
      let best: Enemy | null = null;
      let bestD = 150;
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
      this.damageEnemy(best, dmg, false, 'lightning', 0, 0);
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
    if (this.mode !== 'playing' || this.paused || this.pendingModal) return;

    this.elapsedSec += dt;

    if (this.fusionBanner) {
      this.fusionBanner.timer -= dt;
      if (this.fusionBanner.timer <= 0) this.fusionBanner = null;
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

    this.updatePlayer(dt);
    this.updateClones(dt);
    this.updateZones(dt);
    this.updateEnemies(dt);
    this.updateProjectiles(dt);
    this.updatePickups(dt);
    this.updateVfx(dt);

    // Camera smoothly tracks hero with gentle mouse look-ahead
    const lookX = (this.input.mouseX - CANVAS_W / 2) * 0.14;
    const lookY = (this.input.mouseY - CANVAS_H / 2) * 0.14;
    const targetCamX = clamp(this.player.x + lookX - CANVAS_W / 2, 0, WORLD_W - CANVAS_W);
    const targetCamY = clamp(this.player.y + lookY - CANVAS_H / 2, 0, WORLD_H - CANVAS_H);
    this.camX += (targetCamX - this.camX) * Math.min(1, dt * 8.5);
    this.camY += (targetCamY - this.camY) * Math.min(1, dt * 8.5);

    // Ambient biome floating dust/fireflies/embers
    if (Math.random() < dt * 8 && this.particles.length < 180) {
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

    // Check room clear!
    if (!this.roomCleared && this.enemies.length === 0) {
      this.onRoomCleared();
    }
  }

  private updatePlayer(dt: number): void {
    const p = this.player;
    const inChrono = this.isInsideOwnChrono(p.x, p.y);
    const haste = inChrono ? 1.38 : 1.0;

    // Timers & regen
    const cdr = this.getCooldownScale();
    for (const id of Object.keys(p.cooldowns) as SkillId[]) {
      if (p.cooldowns[id] > 0) p.cooldowns[id] = Math.max(0, p.cooldowns[id] - dt * (inChrono && this.hasEvo('chrono_haste') ? 1.25 : 1));
    }
    void cdr;
    p.attackCooldown = Math.max(0, p.attackCooldown - dt);
    p.dashCooldown = Math.max(0, p.dashCooldown - dt);
    p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    p.parryTimer = Math.max(0, p.parryTimer - dt);
    p.parryCooldown = Math.max(0, p.parryCooldown - dt);
    p.parryRiposteTimer = Math.max(0, p.parryRiposteTimer - dt);
    p.hurtFlash = Math.max(0, p.hurtFlash - dt * 4);
    if (p.comboResetTimer > 0) {
      p.comboResetTimer -= dt;
      if (p.comboResetTimer <= 0) p.comboStep = 0;
    }

    const manaRegen = (8.5 + p.passives.chronomancer * 1.9) * (inChrono ? 1.5 : 1);
    p.mana = Math.min(p.maxMana, p.mana + manaRegen * dt);

    // Update aim toward mouse cursor
    const worldMx = this.camX + this.input.mouseX;
    const worldMy = this.camY + this.input.mouseY;
    p.aimAngle = Math.atan2(worldMy - p.y, worldMx - p.x);

    // Movement
    if (p.dashTimer > 0) {
      p.dashTimer -= dt;
      this.moveCircle(p, p.dashVx * dt, p.dashVy * dt, false);
      this.afterimages.push({ x: p.x, y: p.y, facingLeft: p.facingX < 0, color: '#38e8ff', life: 0.22, maxLife: 0.22 });
    } else {
      let mx = (this.input.right ? 1 : 0) - (this.input.left ? 1 : 0) + this.input.moveJoyX;
      let my = (this.input.down ? 1 : 0) - (this.input.up ? 1 : 0) + this.input.moveJoyY;
      const mag = Math.hypot(mx, my);
      if (mag > 0.05) {
        mx /= Math.max(1, mag);
        my /= Math.max(1, mag);
        const speed = 132 * haste;
        p.vx += (mx * speed - p.vx) * Math.min(1, dt * 15);
        p.vy += (my * speed - p.vy) * Math.min(1, dt * 15);
        p.facingX = mx;
        p.facingY = my;
        p.walkCycle += dt * 10 * haste;
      } else {
        p.vx *= Math.pow(0.001, dt);
        p.vy *= Math.pow(0.001, dt);
      }
      this.moveCircle(p, p.vx * dt, p.vy * dt, true);
    }

    // Continuous attack if holding LMB/J
    if (this.input.attack && p.attackCooldown <= 0) {
      this.triggerAttack();
    }

    // Active Parry window catches incoming bullets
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

    // Orbiting Solar Blades (Skill 4 bonus!)
    if (p.solarBladesTimer > 0) {
      p.solarBladesTimer -= dt;
      p.solarBladesAngle += dt * (this.hasEvo('solar_corona') ? 6.4 : 4.5);
      const bladeR = 30;
      const dmg = (this.hasEvo('solar_corona') ? 16 : 11) * this.getSkillPower();
      for (let i = 0; i < p.solarBladeCount; i++) {
        const a = p.solarBladesAngle + (i / p.solarBladeCount) * Math.PI * 2;
        const bx = p.x + Math.cos(a) * bladeR;
        const by = p.y + Math.sin(a) * bladeR;
        for (const e of [...this.enemies]) {
          if (dist(bx, by, e.x, e.y) <= e.r + 7 && e.hurtFlash <= 0.05) {
            e.status.burn = Math.max(e.status.burn, 3.0);
            e.status.burnDps = Math.max(e.status.burnDps, 10 * this.getSkillPower());
            this.damageEnemy(e, dmg, false, 'solar', Math.cos(a) * 45, Math.sin(a) * 45);
          }
        }
      }
    }

    // Verlet flowing astral scarf trail!
    p.scarf[0].x = p.x - (p.facingX >= 0 ? 3 : -3);
    p.scarf[0].y = p.y - 3;
    for (let i = 1; i < p.scarf.length; i++) {
      const prev = p.scarf[i - 1];
      const cur = p.scarf[i];
      cur.x -= p.facingX * 14 * dt;
      cur.y += Math.sin(this.time * 9 + i * 0.8) * 14 * dt;
      const dx = cur.x - prev.x;
      const dy = cur.y - prev.y;
      const d = Math.hypot(dx, dy) || 0.01;
      const seg = 3.2;
      if (d > seg) {
        cur.x = prev.x + (dx / d) * seg;
        cur.y = prev.y + (dy / d) * seg;
      }
    }
  }

  private updateClones(dt: number): void {
    for (let i = this.clones.length - 1; i >= 0; i--) {
      const cl = this.clones[i];
      cl.life -= dt;
      if (cl.life <= 0) {
        this.detonateClone(cl, this.hasEvo('clone_nova') ? 1.85 : 1.0);
        this.clones.splice(i, 1);
        continue;
      }
      const target = this.nearestEnemy(cl.x, cl.y, 260);
      if (target) {
        const d = dist(cl.x, cl.y, target.x, target.y);
        const a = Math.atan2(target.y - cl.y, target.x - cl.x);
        cl.facingLeft = Math.cos(a) < 0;
        if (d > 26) {
          this.moveCircle({ x: cl.x, y: cl.y, r: 7 }, Math.cos(a) * 105 * dt, Math.sin(a) * 105 * dt, true, (nx, ny) => {
            cl.x = nx;
            cl.y = ny;
          });
          cl.walkCycle += dt * 9;
        }
        cl.attackTimer -= dt;
        if (cl.attackTimer <= 0 && d <= 48) {
          cl.attackTimer = 0.55;
          const mult = this.hasEvo('clone_echo') ? 0.72 : 0.45;
          this.slashes.push({ x: cl.x, y: cl.y, angle: a, radius: 32, span: Math.PI * 0.8, color: '#fde047', life: 0.14, maxLife: 0.14, thickness: 4 });
          this.damageEnemy(target, this.getSwordDamage() * mult, false, 'chrono', 0, 0);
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
        // Pull enemies and pickups smoothly toward singularity core!
        const pullForce = z.kind === 'quasar' ? 165 : 130;
        for (const e of this.enemies) {
          const d = dist(e.x, e.y, z.x, z.y);
          if (d < z.r + 36 && d > 4) {
            const resist = e.isBoss ? 0.25 : 1.0;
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
          z.tickTimer = 0.35;
          for (const e of [...this.enemies]) {
            if (dist(e.x, e.y, z.x, z.y) <= z.r * 0.85 + e.r) {
              this.damageEnemy(e, z.damage, false, z.kind === 'quasar' ? 'solar' : 'void', 0, 0);
              if (this.hasEvo('vortex_siphon')) {
                this.player.hp = Math.min(this.player.maxHp, this.player.hp + 4);
                this.player.mana = Math.min(this.player.maxMana, this.player.mana + 4);
              }
            }
          }
        }
      } else if (z.kind === 'solar') {
        if (z.tickTimer <= 0) {
          z.tickTimer = 0.4;
          for (const e of [...this.enemies]) {
            if (dist(e.x, e.y, z.x, z.y) <= z.r + e.r) {
              e.status.burn = Math.max(e.status.burn, 3.0);
              e.status.burnDps = Math.max(e.status.burnDps, z.damage * 0.9);
              this.damageEnemy(e, z.damage, false, 'solar', 0, 0);
            }
          }
        }
      } else if (z.kind === 'glacial_spire') {
        // Crystal ice pillars block & shatter incoming enemy projectiles!
        for (let k = this.projectiles.length - 1; k >= 0; k--) {
          const pr = this.projectiles[k];
          if (!pr.fromPlayer && dist(pr.x, pr.y, z.x, z.y) <= z.r + pr.r) {
            this.burstParticles(pr.x, pr.y, 8, '#bae6fd', 90);
            this.projectiles.splice(k, 1);
          }
        }
      } else if (z.kind === 'pyro_telegraph') {
        if (z.life <= 0) {
          // Enemy delayed flame rune detonates!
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
        // Collapse finishers!
        if (z.kind === 'chrono' && this.hasEvo('chrono_reversal')) {
          for (const pr of this.projectiles) {
            if (!pr.fromPlayer && dist(pr.x, pr.y, z.x, z.y) <= z.r + 12) {
              this.reflectProjectile(pr);
              pr.color = '#38e8ff';
            }
          }
          this.addFloatingText(z.x, z.y - 12, 'TIME REVERSAL!', '#38e8ff', 1.1);
        } else if (z.kind === 'vortex' || z.kind === 'quasar') {
          const burstMult = this.hasEvo('vortex_crush') ? 1.8 : 1.0;
          const burstDmg = (z.kind === 'quasar' ? 68 : 42) * this.getSkillPower() * burstMult;
          this.spawnRing(z.x, z.y, z.r + 22, z.kind === 'quasar' ? '#fb923c' : '#34d399', 0.36, 3.5);
          this.burstParticles(z.x, z.y, 24, z.kind === 'quasar' ? '#fde047' : '#6ee7b7', 165);
          this.shake(0.18, 4.5);
          for (const e of [...this.enemies]) {
            if (dist(e.x, e.y, z.x, z.y) <= z.r + 22 + e.r) {
              if (this.hasEvo('vortex_crush')) e.status.stun = Math.max(e.status.stun, 1.4);
              this.damageEnemy(e, burstDmg, true, z.kind === 'quasar' ? 'solar' : 'void', 0, 0);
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
      const timeScale = e.status.freeze > 0 || e.status.stun > 0 ? 0 : inChrono ? 0.18 : e.status.temporal > 0 ? 0.55 : 1.0;
      const edt = dt * timeScale;

      e.hurtFlash = Math.max(0, e.hurtFlash - dt * 5);
      e.animTimer += edt * 6;

      // Delayed Astral Blink Judgment Slash!
      if (e.judgmentTimer > 0) {
        e.judgmentTimer -= dt;
        if (e.judgmentTimer <= 0) {
          this.slashes.push({ x: e.x, y: e.y, angle: -Math.PI * 0.25, radius: 24, span: Math.PI * 1.4, color: '#fde047', life: 0.2, maxLife: 0.2, thickness: 4 });
          this.spawnRing(e.x, e.y, 26, '#60f3ff', 0.2, 2);
          sound.play('judgment');
          this.damageEnemy(e, e.judgmentDamage, true, 'lightning', 0, 0);
          if (!this.enemies.includes(e)) continue;
        }
      }

      // Status effects DoT & timers
      const st = e.status;
      if (st.burn > 0) {
        st.burn -= dt;
        const burnDmg = st.burnDps * (this.hasRelic('void_catalyst') ? 1.5 : 1) * dt;
        e.hp -= burnDmg;
        if (Math.random() < dt * 6) this.particles.push({ x: e.x + (Math.random() - 0.5) * 10, y: e.y - 4, vx: 0, vy: -24, size: 2, color: '#fb923c', life: 0.35, maxLife: 0.35, glow: true });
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

      // Apply knockback decay
      if (Math.hypot(e.vx, e.vy) > 4) {
        this.moveCircle(e, e.vx * dt, e.vy * dt, false);
        e.vx *= Math.pow(0.002, dt);
        e.vy *= Math.pow(0.002, dt);
      }

      if (timeScale <= 0) continue;

      // Pick target (Shadow Clones draw aggro!)
      let tx = p.x;
      let ty = p.y;
      if (this.clones.length > 0 && dist(e.x, e.y, this.clones[0].x, this.clones[0].y) < dist(e.x, e.y, p.x, p.y) * 1.15) {
        tx = this.clones[0].x;
        ty = this.clones[0].y;
      }
      const dToTarget = dist(e.x, e.y, tx, ty);
      const aToTarget = Math.atan2(ty - e.y, tx - e.x);
      e.facingLeft = Math.cos(aToTarget) < 0;

      if (e.isBoss) {
        this.updateBossAi(e, edt, tx, ty, dToTarget, aToTarget);
      } else {
        this.updateMobAi(e, edt, tx, ty, dToTarget, aToTarget);
      }

      // Soft separation between enemies
      for (const other of this.enemies) {
        if (other.id <= e.id) continue;
        const dd = dist(e.x, e.y, other.x, other.y);
        const minD = e.r + other.r + 2;
        if (dd > 0.01 && dd < minD) {
          const push = (minD - dd) * 0.35;
          const ux = (e.x - other.x) / dd;
          const uy = (e.y - other.y) / dd;
          this.moveCircle(e, ux * push, uy * push, false);
          this.moveCircle(other, -ux * push, -uy * push, false);
        }
      }
    }
  }

  private updateMobAi(e: Enemy, dt: number, tx: number, ty: number, d: number, a: number): void {
    e.aiTimer -= dt;
    if (e.telegraphTimer > 0) {
      e.telegraphTimer -= dt;
      if (e.telegraphTimer <= 0) {
        this.executeMobTelegraph(e, tx, ty, a);
      }
      return;
    }

    switch (e.kind) {
      case 'wisp': {
        const moveSign = d < 75 ? -0.75 : d > 130 ? 1 : 0.15;
        this.moveCircle(e, Math.cos(a) * e.speed * moveSign * dt, Math.sin(a) * e.speed * moveSign * dt, false);
        if (e.aiTimer <= 0) {
          e.aiTimer = 1.85;
          this.fireEnemyBullet(e.x, e.y, a, 145, e.damage, '#38bdf8', 'chrono');
        }
        break;
      }
      case 'stalker': {
        this.moveCircle(e, Math.cos(a) * e.speed * dt, Math.sin(a) * e.speed * dt, false);
        if (d < 24 && e.aiTimer <= 0) {
          e.aiTimer = 1.25;
          this.startTelegraph(e, 'circle', e.x + Math.cos(a) * 14, e.y + Math.sin(a) * 14, 24, 0.34);
        } else if (e.aiTimer <= 0 && d > 95) {
          // Teleport flank with visible warning ring!
          const nx = clamp(tx - Math.cos(a) * 34, 28, WORLD_W - 28);
          const ny = clamp(ty - Math.sin(a) * 34, 44, WORLD_H - 28);
          if (!this.collidesWall(nx, ny, e.r, false)) {
            this.burstParticles(e.x, e.y, 8, '#f43f5e', 70);
            e.x = nx;
            e.y = ny;
            this.spawnRing(nx, ny, 22, '#f43f5e', 0.22, 2);
          }
          e.aiTimer = 2.4;
        }
        break;
      }
      case 'juggernaut': {
        this.moveCircle(e, Math.cos(a) * e.speed * dt, Math.sin(a) * e.speed * dt, false);
        if (d < 46 && e.aiTimer <= 0) {
          e.aiTimer = 2.1;
          this.startTelegraph(e, 'circle', e.x, e.y, 46, 0.58);
        }
        break;
      }
      case 'pyro': {
        if (d > 110) this.moveCircle(e, Math.cos(a) * e.speed * dt, Math.sin(a) * e.speed * dt, false);
        if (e.aiTimer <= 0) {
          e.aiTimer = 2.3;
          this.zones.push({ id: this.nextId++, kind: 'pyro_telegraph', x: tx, y: ty, r: 30, life: 0.95, maxLife: 0.95, tickTimer: 0, damage: e.damage, fused: false });
        }
        break;
      }
      case 'frost': {
        const ms = d < 85 ? -0.5 : 0.7;
        this.moveCircle(e, Math.cos(a) * e.speed * ms * dt, Math.sin(a) * e.speed * ms * dt, false);
        if (e.aiTimer <= 0) {
          e.aiTimer = 2.2;
          for (const spread of [-0.26, 0, 0.26]) {
            this.fireEnemyBullet(e.x, e.y, a + spread, 128, e.damage, '#7dd3fc', 'cryo');
          }
        }
        break;
      }
      case 'bomber': {
        this.moveCircle(e, Math.cos(a) * e.speed * dt, Math.sin(a) * e.speed * dt, false);
        if (d < 30) {
          this.startTelegraph(e, 'circle', e.x, e.y, 44, 0.45);
        }
        break;
      }
      case 'sentinel': {
        e.aimAngle += dt * 1.1;
        if (e.aiTimer <= 0) {
          e.aiTimer = 1.4;
          for (let k = 0; k < 4; k++) {
            this.fireEnemyBullet(e.x, e.y, e.aimAngle + (k * Math.PI) / 2, 120, e.damage, '#f5b942', 'chrono');
          }
        }
        break;
      }
    }
  }

  private updateBossAi(e: Enemy, dt: number, tx: number, ty: number, d: number, a: number): void {
    e.phase = e.hp < e.maxHp * 0.5 ? 2 : 1;
    e.aiTimer -= dt * (e.phase === 2 ? 1.32 : 1.0);
    if (e.telegraphTimer > 0) {
      e.telegraphTimer -= dt;
      if (e.telegraphTimer <= 0) {
        this.executeBossTelegraph(e, tx, ty, a);
      }
      return;
    }

    // Smooth stalking stride
    const stride = d > 65 ? 1.0 : 0.35;
    this.moveCircle(e, Math.cos(a) * e.speed * stride * dt, Math.sin(a) * e.speed * stride * dt, false);

    if (e.aiTimer <= 0) {
      const roll = Math.floor(Math.random() * 3);
      if (e.kind === 'boss_verdant') {
        if (roll === 0) {
          this.startTelegraph(e, 'circle', e.x, e.y, 76, 0.65);
          e.aiTimer = 1.9;
        } else if (roll === 1) {
          const count = e.phase === 2 ? 12 : 8;
          for (let k = 0; k < count; k++) this.fireEnemyBullet(e.x, e.y, a + (k / count) * Math.PI * 2, 132, e.damage * 0.85, '#2dd4bf', 'void');
          e.aiTimer = 1.65;
        } else {
          for (let k = 0; k < (e.phase === 2 ? 4 : 2); k++) {
            const rx = clamp(tx + (Math.random() - 0.5) * 90, 44, WORLD_W - 44);
            const ry = clamp(ty + (Math.random() - 0.5) * 90, 56, WORLD_H - 44);
            this.zones.push({ id: this.nextId++, kind: 'pyro_telegraph', x: rx, y: ry, r: 34, life: 0.9, maxLife: 0.9, tickTimer: 0, damage: e.damage, fused: false });
          }
          e.aiTimer = 2.0;
        }
      } else if (e.kind === 'boss_pyroclast') {
        if (roll === 0) {
          this.startTelegraph(e, 'circle', tx, ty, 64, 0.58);
          e.aiTimer = 1.7;
        } else if (roll === 1) {
          const count = e.phase === 2 ? 14 : 10;
          for (let k = 0; k < count; k++) this.fireEnemyBullet(e.x, e.y, this.time + (k / count) * Math.PI * 2, 148, e.damage * 0.85, '#fb923c', 'solar');
          e.aiTimer = 1.5;
        } else {
          // Cross lava fissures
          for (let s = -2; s <= 2; s++) {
            this.zones.push({ id: this.nextId++, kind: 'pyro_telegraph', x: clamp(e.x + s * 42, 40, WORLD_W - 40), y: e.y, r: 26, life: 0.85, maxLife: 0.85, tickTimer: 0, damage: e.damage, fused: false });
            if (s !== 0) this.zones.push({ id: this.nextId++, kind: 'pyro_telegraph', x: e.x, y: clamp(e.y + s * 42, 54, WORLD_H - 40), r: 26, life: 0.85, maxLife: 0.85, tickTimer: 0, damage: e.damage, fused: false });
          }
          e.aiTimer = 2.1;
        }
      } else {
        // Boss 3: AETERNUS, ARCHON OF FRACTURED TIME!
        if (roll === 0) {
          // Time-blink dash strike!
          const nx = clamp(tx + Math.cos(a + Math.PI * 0.5) * 34, 44, WORLD_W - 44);
          const ny = clamp(ty + Math.sin(a + Math.PI * 0.5) * 34, 58, WORLD_H - 44);
          this.bolts.push({ points: this.jaggedPath(e.x, e.y, nx, ny, 7), color: '#f5b942', life: 0.35, maxLife: 0.35, width: 3 });
          e.x = nx;
          e.y = ny;
          this.startTelegraph(e, 'circle', e.x, e.y, 72, 0.54);
          e.aiTimer = 1.65;
        } else if (roll === 1) {
          // 12-hand Astral Clock spiral volley!
          const arms = e.phase === 2 ? 16 : 12;
          for (let k = 0; k < arms; k++) {
            const ang = (k / arms) * Math.PI * 2 + this.time * 0.7;
            this.fireEnemyBullet(e.x, e.y, ang, 146, e.damage * 0.82, k % 2 === 0 ? '#f5b942' : '#38e8ff', 'chrono');
          }
          e.aiTimer = 1.45;
        } else {
          // Void Meteor constellation around hero
          for (let k = 0; k < (e.phase === 2 ? 5 : 3); k++) {
            const ang = (k / 5) * Math.PI * 2 + this.time;
            this.zones.push({ id: this.nextId++, kind: 'pyro_telegraph', x: clamp(tx + Math.cos(ang) * 44, 40, WORLD_W - 40), y: clamp(ty + Math.sin(ang) * 44, 56, WORLD_H - 40), r: 30, life: 0.85, maxLife: 0.85, tickTimer: 0, damage: e.damage, fused: false });
          }
          e.aiTimer = 1.85;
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
      this.burstParticles(e.x, e.y, 20, '#f97316', 140);
      this.shake(0.16, 4);
      // Bomber explosion can also hurt nearby enemies!
      for (const other of [...this.enemies]) {
        if (other.id !== e.id && dist(e.x, e.y, other.x, other.y) <= e.telegraphRadius + other.r) {
          this.damageEnemy(other, e.damage * 1.4, false, 'solar', 0, 0);
        }
      }
      this.killEnemy(e, false);
    }
  }

  private executeBossTelegraph(e: Enemy, _tx: number, _ty: number, _a: number): void {
    const col = e.kind === 'boss_pyroclast' ? '#fb923c' : e.kind === 'boss_aeternus' ? '#f5b942' : '#2dd4bf';
    this.spawnRing(e.telegraphX, e.telegraphY, e.telegraphRadius, col, 0.34, 3.5);
    this.burstParticles(e.telegraphX, e.telegraphY, 24, col, 150);
    this.shake(0.22, 5.5);
    if (dist(this.player.x, this.player.y, e.telegraphX, e.telegraphY) <= e.telegraphRadius + this.player.r - 4) {
      this.damagePlayer(e.damage, e.x, e.y, e);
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
      life: 3.2,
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
      const scale = inChrono ? 0.16 : 1.0;
      const pdt = dt * scale;
      pr.life -= pdt;
      if (pr.life <= 0) {
        this.projectiles.splice(i, 1);
        continue;
      }

      if (pr.homing && pr.fromPlayer) {
        const target = this.nearestEnemy(pr.x, pr.y, 240);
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
            this.damageEnemy(e, pr.damage, !!pr.reflected, pr.element, pr.vx * 0.15, pr.vy * 0.15);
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
        // Enemy projectile vs player (or active Parry!)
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

  // ===================== DAMAGE, LOOT & PROGRESSION =====================
  public damageEnemy(e: Enemy, rawDmg: number, isCrit: boolean, element: ElementType, kbX: number, kbY: number): number {
    if (e.hp <= 0) return 0;
    let dmg = rawDmg;
    if (e.status.freeze > 0) dmg *= 1.6;
    if (e.status.voidMark > 0) dmg *= 1.25;
    if (this.hasRelic('berserker_seal') && (e.hp < e.maxHp * 0.45 || e.isBoss)) dmg *= 1.3;
    if (isCrit) dmg *= 1.75;
    dmg = Math.max(1, Math.round(dmg));

    e.hp -= dmg;
    e.hurtFlash = 1.0;
    const kbResist = e.isBoss ? 0.12 : e.kind === 'juggernaut' ? 0.35 : 1.0;
    e.vx += kbX * kbResist;
    e.vy += kbY * kbResist;

    // Shock status arcs 35% bonus damage to nearest nearby enemy!
    if (e.status.shock > 0 && element !== 'lightning') {
      const other = this.nearestEnemy(e.x, e.y, 90, e.id);
      if (other) {
        this.bolts.push({ points: this.jaggedPath(e.x, e.y, other.x, other.y, 4), color: '#60f3ff', life: 0.16, maxLife: 0.16, width: 1.5 });
        other.hp -= Math.round(dmg * 0.35);
        other.hurtFlash = 0.8;
        if (other.hp <= 0) this.killEnemy(other);
      }
    }

    if (isCrit && this.hasRelic('vampiric_fang')) {
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + 2);
    }

    const col = isCrit ? '#fde047' : element === 'solar' ? '#fb923c' : element === 'cryo' ? '#7dd3fc' : element === 'lightning' ? '#60f3ff' : element === 'void' ? '#34d399' : '#f8fafc';
    this.addFloatingText(e.x + (Math.random() - 0.5) * 10, e.y - e.r - 4, isCrit ? `${dmg}!` : `${dmg}`, col, isCrit ? 1.2 : 0.95);
    this.burstParticles(e.x, e.y, isCrit ? 9 : 5, col, isCrit ? 110 : 75);
    this.addCombo(1);

    if (isCrit) {
      this.hitStop = Math.max(this.hitStop, 0.03);
      this.shake(0.09, 2.6);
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

    this.burstParticles(e.x, e.y, e.isBoss ? 48 : 16, e.isBoss ? '#f5b942' : '#5eead4', e.isBoss ? 210 : 120);
    this.spawnRing(e.x, e.y, e.isBoss ? 96 : 28, e.isBoss ? '#fde047' : '#38e8ff', 0.3, e.isBoss ? 4 : 2);

    // Frozen enemies shatter into piercing ice splinters!
    if (e.status.freeze > 0) {
      const cnt = this.hasEvo('cryo_brittle') ? 6 : 3;
      this.spawnIceSplinters(e.x, e.y, cnt, 28 * this.getSkillPower());
      this.addFloatingText(e.x, e.y - 12, 'SHATTER!', '#7dd3fc', 1.1);
      sound.play('cryo');
    }

    // Splitter elite spawns 2 mini-wisps on death
    if (e.isElite && e.affix === 'splitter') {
      this.spawnEnemy('wisp', e.x - 14, e.y, false);
      this.spawnEnemy('wisp', e.x + 14, e.y, false);
    }

    if (!grantRewards) return;
    this.kills += 1;
    this.score += (e.isBoss ? 1500 : e.isElite ? 220 : 65) * (1 + Math.floor(this.comboCount / 10) * 0.25);

    if (this.hasRelic('vampiric_fang')) {
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + 5);
    }

    this.gainXp(e.xpValue);
    this.pickups.push({ id: this.nextId++, kind: 'gold', x: e.x, y: e.y, vx: (Math.random() - 0.5) * 45, vy: (Math.random() - 0.5) * 45, value: e.goldValue, bob: Math.random() * 6 });

    if (e.isBoss) {
      const shards = 24 + this.floor * 12;
      this.shardsEarnedThisRun += shards;
      this.meta.shards += shards;
      this.meta.bossesSlain += 1;
      saveMeta(this.meta);
      this.player.skillPoints += 2;
      this.pickups.push({ id: this.nextId++, kind: 'chest', x: e.x, y: e.y + 8, vx: 0, vy: 0, value: 1, bob: 0 });
      this.addFloatingText(e.x, e.y - 24, `+${shards} ASTRAL SHARDS!`, '#fde047', 1.35);
      this.hitStop = 0.14;
      this.shake(0.4, 8);
      sound.setBossMode(false);
      sound.play('fusion');
    } else if (Math.random() < 0.26) {
      this.pickups.push({ id: this.nextId++, kind: Math.random() < 0.55 ? 'hp' : 'mana', x: e.x + 4, y: e.y, vx: (Math.random() - 0.5) * 40, vy: -25, value: 18, bob: 0 });
    }
    this.emitUi();
  }

  public damagePlayer(rawDmg: number, srcX: number, srcY: number, attacker?: Enemy): void {
    const p = this.player;
    if (p.invulnTimer > 0) return;

    // Perfect Melee Parry!
    if (p.parryTimer > 0) {
      if (attacker) {
        attacker.status.stun = Math.max(attacker.status.stun, 2.0);
        this.damageEnemy(attacker, this.getSwordDamage() * 1.4, true, 'chrono', (attacker.x - p.x) * 4, (attacker.y - p.y) * 4);
      }
      this.onParrySuccess(p.x, p.y);
      p.parryTimer = 0;
      return;
    }

    let dmg = Math.max(1, Math.round(rawDmg));
    if (p.shield > 0) {
      const absorb = Math.min(p.shield, dmg);
      p.shield -= absorb;
      dmg -= absorb;
    }
    p.hp -= dmg;
    p.invulnTimer = 0.72;
    p.hurtFlash = 1.0;
    this.comboCount = Math.max(0, Math.floor(this.comboCount * 0.5));
    const a = Math.atan2(p.y - srcY, p.x - srcX);
    p.vx += Math.cos(a) * 140;
    p.vy += Math.sin(a) * 140;
    this.shake(0.2, 5.5);
    this.flash('#ef4444', 0.25);
    this.addFloatingText(p.x, p.y - 16, `-${rawDmg}`, '#f87171', 1.15);
    sound.play('hurt');

    if (p.hp <= 0) {
      // Phoenix Ember relic second chance!
      if (this.hasRelic('phoenix_ash') && !p.phoenixUsed) {
        p.phoenixUsed = true;
        p.hp = Math.round(p.maxHp * 0.55);
        p.invulnTimer = 2.0;
        this.spawnRing(p.x, p.y, 120, '#fb923c', 0.45, 4);
        this.burstParticles(p.x, p.y, 38, '#fde047', 190);
        this.addFloatingText(p.x, p.y - 24, 'PHOENIX REBIRTH!', '#fb923c', 1.35);
        for (const e of [...this.enemies]) {
          if (dist(p.x, p.y, e.x, e.y) <= 130) this.damageEnemy(e, 75 * this.getSkillPower(), true, 'solar', 0, 0);
        }
        sound.play('fusion');
        this.emitUi();
        return;
      }

      // Game Over — award meta Astral Shards for progress!
      p.hp = 0;
      const bonusShards = Math.max(8, Math.floor(this.score / 220) + this.floor * 8);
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
      this.spawnRing(prop.x, prop.y, 68, '#fb923c', 0.3, 3);
      this.shake(0.18, 5);
      for (const e of [...this.enemies]) {
        if (dist(prop.x, prop.y, e.x, e.y) <= 72 + e.r) {
          this.damageEnemy(e, 55 * this.getSkillPower(), true, 'solar', 0, 0);
        }
      }
    } else if (prop.kind === 'urn') {
      this.pickups.push({ id: this.nextId++, kind: 'mana', x: prop.x, y: prop.y, vx: 0, vy: -18, value: 28, bob: 0 });
    } else if (Math.random() < 0.7) {
      this.pickups.push({ id: this.nextId++, kind: Math.random() < 0.45 ? 'hp' : 'gold', x: prop.x, y: prop.y, vx: 0, vy: -18, value: 18, bob: 0 });
    }
  }

  private gainXp(amount: number): void {
    const p = this.player;
    p.xp += amount;
    while (p.xp >= p.xpNext) {
      p.xp -= p.xpNext;
      p.level += 1;
      p.xpNext = Math.round(p.xpNext * 1.32 + 25);
      p.skillPoints += 1;
      p.maxHp += 12;
      p.hp = Math.min(p.maxHp, p.hp + 28);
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
      p.shield = Math.min(p.maxHp * 0.65, p.shield + p.passives.vanguard * 12);
    }
    this.score += 180 * this.floor;
    const shardDrop = 4 + this.floor * 2;
    this.shardsEarnedThisRun += shardDrop;
    this.meta.shards += shardDrop;
    this.meta.bestFloor = Math.max(this.meta.bestFloor, this.floor);
    this.meta.bestScore = Math.max(this.meta.bestScore, Math.round(this.score));
    saveMeta(this.meta);

    if (this.roomKind === 'relic' || this.roomKind === 'elite') {
      this.pickups.push({ id: this.nextId++, kind: 'chest', x: WORLD_W * 0.5, y: WORLD_H * 0.45, vx: 0, vy: 0, value: 1, bob: 0 });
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
        sublabel: 'High Risk · Mythic Relic + Astral Shards',
        color: '#ef4444',
        nextFloor: false,
      });
      return;
    }

    const choices: { kind: RoomKind; label: string; sub: string; color: string }[] = [
      { kind: 'relic', label: 'RELIC VAULT', sub: 'Battle Guardians · Draft 1 of 3 Relics', color: '#38e8ff' },
      { kind: 'elite', label: 'ELITE RIFT', sub: 'Hard Foes · +2x XP, Gold & Relic Chest', color: '#f97316' },
      { kind: 'forge', label: 'ASTRAL FORGE', sub: 'Upgrade Weapon Tier & Skill Mastery', color: '#f5b942' },
      { kind: 'fountain', label: 'STARLIGHT FOUNTAIN', sub: 'Restore HP/Mana + Gain +1 Skill Point', color: '#34d399' },
    ];
    const seed = (this.floor * 7 + this.roomIndex * 3) % choices.length;
    const picks = [choices[seed], choices[(seed + 1) % choices.length], choices[(seed + 2) % choices.length]];
    const xs = [WORLD_W * 0.28, WORLD_W * 0.5, WORLD_W * 0.72];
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

  // ===================== INTERACTIVE DRAFT MODALS =====================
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
        subtitle: '+8 Base Sword DMG & +16% All Skill & Fusion Power',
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
        subtitle: '+35 Max HP, +40 Shield, and restore 50% HP',
        tag: 'VANGUARD',
        color: '#34d399',
        apply: () => {
          this.player.maxHp += 35;
          this.player.hp = Math.min(this.player.maxHp, this.player.hp + Math.round(this.player.maxHp * 0.5));
          this.player.shield += 40;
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
        subtitle: 'Restore 100% HP & Mana + Gain +1 Skill Point',
        tag: 'RESTORE',
        color: '#34d399',
        apply: () => {
          this.player.hp = this.player.maxHp;
          this.player.mana = this.player.maxMana;
          this.player.skillPoints += 1;
          sound.play('levelup');
          this.pendingModal = null;
          this.emitUi();
        },
      },
      {
        id: 'fountain_relic',
        title: 'Claim Sunken Relic',
        subtitle: 'Open a 3-choice Relic Draft (heals 35% HP)',
        tag: 'RELIC',
        color: '#38e8ff',
        apply: () => {
          this.player.hp = Math.min(this.player.maxHp, this.player.hp + Math.round(this.player.maxHp * 0.35));
          this.pendingModal = null;
          this.openRelicDraftModal();
        },
      },
    ];
    this.pendingModal = { title: 'CELESTIAL FOUNTAIN', subtitle: 'A tranquil pocket outside flowing time', options };
  }

  // ===================== COLLISION, VFX & SNAPSHOT =====================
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
    this.comboTimer = 4.2;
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
    this.texts.push({ x, y, vy: -26, text, color, scale, life: 0.9, maxLife: 0.9 });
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
    const bossEnt = this.enemies.find((e) => e.isBoss);
    return {
      mode: this.mode,
      paused: this.paused,
      floor: this.floor,
      roomIndex: this.roomIndex,
      roomsPerFloor: this.roomsPerFloor,
      roomKind: this.roomKind,
      roomCleared: this.roomCleared,
      biome: this.biome,
      score: Math.round(this.score),
      kills: this.kills,
      fusionsCount: this.fusionsCount,
      parriesCount: this.parriesCount,
      comboCount: this.comboCount,
      comboRank: comboRankFromCount(this.comboCount),
      comboTimer: this.comboTimer,
      elapsedSec: this.elapsedSec,
      boss: bossEnt ? { name: this.biome.bossName, title: this.biome.bossTitle, hp: Math.max(0, Math.round(bossEnt.hp)), maxHp: bossEnt.maxHp, phase: bossEnt.phase } : null,
      fusionBanner: this.fusionBanner ? { ...this.fusionBanner } : null,
      lastSkillCast: this.lastSkillCast ? { id: this.lastSkillCast.id, timer: this.lastSkillCast.timer } : null,
      nearPortal: this.getNearPortal(),
      pendingModal: this.pendingModal,
      shardsEarnedThisRun: this.shardsEarnedThisRun,
    };
  }
}
