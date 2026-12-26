import { describe, expect, it } from 'vitest';
import { ARMOR_DYES, GEAR_CATALOG } from '../src/game/armory';
import { DIFFICULTIES, FUSIONS, SKILLS, getFusionPartner } from '../src/game/catalogs';
import { GameEngine } from '../src/game/engine';
import { BOSS_POWER_CATALOG, CHRONICLE_CHAPTERS, CUTSCENES } from '../src/game/story';
import type { SkillId } from '../src/game/types';

function unlockAllSkills(eng: GameEngine): void {
  for (const sk of SKILLS) {
    eng.unlockSkill(sk.id);
  }
}

describe('CHRONOBLADE: ASTRAL RIFT — Dark-Fantasy RPG Engine, Armoury, Cutscenes & Hardcore Combat', () => {
  it('initializes run cleanly and supports 3-hit blade combo with crescent wave on hit 3', () => {
    const eng = new GameEngine();
    eng.startNewRun(true);
    expect(eng.mode).toBe('playing');
    expect(eng.enemies.length + eng.pendingSpawns.length).toBeGreaterThan(0);

    // Place a target right in front of Kaelen
    eng.enemies = [];
    eng.pendingSpawns = [];
    const target = eng.spawnEnemy('juggernaut', eng.player.x + 22, eng.player.y, false);
    const startHp = target.hp;
    eng.player.aimAngle = 0;

    expect(eng.triggerAttack()).toBe(true);
    expect(eng.player.comboStep).toBe(1);
    expect(target.hp).toBeLessThan(startHp);

    eng.player.attackCooldown = 0;
    expect(eng.triggerAttack()).toBe(true);
    expect(eng.player.comboStep).toBe(2);

    eng.player.attackCooldown = 0;
    const projBefore = eng.projectiles.length;
    expect(eng.triggerAttack()).toBe(true);
    expect(eng.player.comboStep).toBe(3);
    // 3rd hit launches an astral crescent wave projectile!
    expect(eng.projectiles.length).toBeGreaterThan(projBefore);
  });

  it('executes Perfect Parry: reflects enemy bullets at 2.4x homing damage and stuns melee attackers', () => {
    const eng = new GameEngine();
    eng.startNewRun(true);
    eng.player.mana = 20;

    // Spawn enemy bullet right next to Kaelen
    eng.projectiles.push({
      id: 999,
      fromPlayer: false,
      x: eng.player.x + 12,
      y: eng.player.y,
      vx: -140,
      vy: 0,
      r: 4,
      damage: 20,
      color: '#38bdf8',
      coreColor: '#fff',
      element: 'chrono',
      life: 2,
      pierce: 0,
      homing: false,
    });

    expect(eng.triggerParry()).toBe(true);
    expect(eng.projectiles[0].fromPlayer).toBe(true);
    expect(eng.projectiles[0].homing).toBe(true);
    expect(eng.projectiles[0].damage).toBeGreaterThanOrEqual(48);
    expect(eng.parriesCount).toBe(1);
    expect(eng.player.mana).toBeGreaterThan(20);
    expect(eng.player.parryRiposteTimer).toBeGreaterThan(0);

    // Melee parry stun test
    const attacker = eng.spawnEnemy('stalker', eng.player.x + 14, eng.player.y);
    eng.player.invulnTimer = 0;
    eng.player.parryTimer = 0.2;
    const hpBefore = eng.player.hp;
    eng.damagePlayer(18, attacker.x, attacker.y, attacker);
    expect(eng.player.hp).toBe(hpBefore);
    expect(attacker.status.stun).toBeGreaterThan(0);
    expect(eng.parriesCount).toBe(2);
  });

  it('enforces Progressive Skill Awakening and casts all 6 skills + Phantom Mirage SWAP detonation', () => {
    const eng = new GameEngine();
    eng.meta.blessings.grimoire = 0;
    eng.startNewRun(true);

    // Only Chrono Rift and Astral Blink start unlocked!
    expect(eng.isSkillUnlocked('chrono')).toBe(true);
    expect(eng.isSkillUnlocked('blink')).toBe(true);
    expect(eng.isSkillUnlocked('vortex')).toBe(false);
    expect(eng.isSkillUnlocked('solar')).toBe(false);
    expect(eng.isSkillUnlocked('cryo')).toBe(false);
    expect(eng.isSkillUnlocked('clone')).toBe(false);

    // Casting a locked skill is refused until awakened
    eng.player.mana = 100;
    expect(eng.castSkill('vortex')).toBe(false);

    // Awaken all 6 skills and verify each cast
    unlockAllSkills(eng);
    eng.enemies = [
      eng.spawnEnemy('wisp', eng.player.x + 40, eng.player.y),
      eng.spawnEnemy('stalker', eng.player.x + 70, eng.player.y - 10),
    ];

    eng.player.mana = 100;
    expect(eng.castSkill('chrono')).toBe(true);
    expect(eng.zones.some((z) => z.kind === 'chrono')).toBe(true);

    eng.player.mana = 100;
    expect(eng.castSkill('blink')).toBe(true);
    expect(eng.bolts.length).toBeGreaterThan(0);

    eng.player.mana = 100;
    expect(eng.castSkill('vortex')).toBe(true);
    expect(eng.zones.some((z) => z.kind === 'vortex')).toBe(true);

    eng.player.mana = 100;
    expect(eng.castSkill('solar')).toBe(true);
    expect(eng.player.solarBladesTimer).toBeGreaterThan(0);
    expect(eng.player.solarBladeCount).toBe(3);

    eng.player.mana = 100;
    expect(eng.castSkill('cryo')).toBe(true);

    eng.player.mana = 100;
    expect(eng.castSkill('clone')).toBe(true);
    expect(eng.clones.length).toBe(1);
    const clonePos = { x: eng.clones[0].x, y: eng.clones[0].y };
    expect(eng.castSkill('clone')).toBe(true);
    expect(eng.clones.length).toBe(0);
    expect(eng.player.x).toBeCloseTo(clonePos.x, 1);
    expect(eng.player.y).toBeCloseTo(clonePos.y, 1);
  });

  it('unlocks and applies branching Skill Evolutions (all 18 defined)', () => {
    expect(SKILLS.flatMap((s) => s.evolutions).length).toBe(18);
    const eng = new GameEngine();
    eng.startNewRun(true);
    eng.player.skillPoints = 10;

    // Cannot evolve a sealed skill until it is awakened
    expect(eng.unlockEvolution('clone_twin')).toBe(false);

    unlockAllSkills(eng);
    expect(eng.unlockEvolution('clone_twin')).toBe(true);
    expect(eng.unlockEvolution('solar_corona')).toBe(true);
    expect(eng.unlockEvolution('vortex_twin')).toBe(true);
    expect(eng.unlockEvolution('cryo_spires')).toBe(true);
    expect(eng.unlockEvolution('cryo_aegis')).toBe(true);
    expect(eng.unlockEvolution('chrono_reversal')).toBe(true);

    eng.player.mana = 100;
    eng.castSkill('clone');
    expect(eng.clones.length).toBe(2);

    eng.player.mana = 100;
    eng.castSkill('solar');
    expect(eng.player.solarBladeCount).toBe(5);

    eng.zones = [];
    eng.lastSkillCast = null;
    eng.player.mana = 100;
    eng.castSkill('vortex');
    expect(eng.zones.filter((z) => z.kind === 'vortex').length).toBe(2);

    const shieldBefore = eng.player.shield;
    eng.lastSkillCast = null;
    eng.player.mana = 100;
    eng.castSkill('cryo');
    expect(eng.player.shield).toBeGreaterThan(shieldBefore);
    expect(eng.zones.filter((z) => z.kind === 'glacial_spire').length).toBe(4);

    // Chrono Bullet Reversal when dome expires
    eng.zones = [];
    eng.clones = [];
    eng.hitStop = 0;
    eng.lastSkillCast = null;
    eng.player.mana = 100;
    eng.castSkill('chrono');
    const dome = eng.zones.find((z) => z.kind === 'chrono')!;
    eng.projectiles.push({
      id: 777,
      fromPlayer: false,
      x: dome.x + 10,
      y: dome.y,
      vx: -60,
      vy: 0,
      r: 4,
      damage: 15,
      color: '#ef4444',
      coreColor: '#fff',
      element: 'solar',
      life: 3,
      pierce: 0,
      homing: false,
    });
    dome.life = 0.01;
    eng.update(0.05);
    expect(eng.projectiles.find((p) => p.id === 777)?.fromPlayer).toBe(true);
  });

  it('triggers all 6 Spellweaving Fusion Combos and Prism Resonator bonus', () => {
    expect(FUSIONS.length).toBe(6);
    expect(getFusionPartner('vortex', 'solar')?.id).toBe('supernova_quasar');
    expect(getFusionPartner('cryo', 'blink')?.id).toBe('superconduct_shatter');
    expect(getFusionPartner('chrono', 'blink')?.id).toBe('judgment_cut_end');
    expect(getFusionPartner('solar', 'cryo')?.id).toBe('thermal_meltdown');
    expect(getFusionPartner('vortex', 'chrono')?.id).toBe('event_horizon');
    expect(getFusionPartner('clone', 'solar')?.id).toBe('dual_resonance');

    const pairs: [SkillId, SkillId, string][] = [
      ['vortex', 'solar', 'SUPERNOVA QUASAR'],
      ['cryo', 'blink', 'SUPERCONDUCT SHATTER'],
      ['chrono', 'blink', 'JUDGMENT CUT END'],
      ['solar', 'cryo', 'THERMAL MELTDOWN'],
      ['vortex', 'chrono', 'EVENT HORIZON'],
      ['clone', 'cryo', 'DUAL RESONANCE'],
    ];

    for (const [first, second, expectedName] of pairs) {
      const eng = new GameEngine();
      eng.startNewRun(true);
      unlockAllSkills(eng);
      eng.grantRelic('prism_core');
      eng.enemies = [eng.spawnEnemy('boss_verdant', eng.player.x + 28, eng.player.y)];
      eng.player.mana = 100;
      expect(eng.castSkill(first)).toBe(true);
      eng.player.mana = 100;
      expect(eng.castSkill(second)).toBe(true);
      expect(eng.fusionsCount).toBeGreaterThanOrEqual(1);
      expect(eng.fusionBanner?.name).toBe(expectedName);
    }
  });

  it('runs Prologue Story Cutscene, applies RPG Origin Oaths, and exposes 4 Lore Chronicles', () => {
    expect(CHRONICLE_CHAPTERS.length).toBe(4);
    expect(Object.keys(CUTSCENES).length).toBe(5);

    const eng = new GameEngine();
    eng.startNewRun(false);
    expect(eng.activeCutscene?.id).toBe('prologue');

    const baseHp = eng.player.maxHp;
    const baseFlasks = eng.player.maxFlasks;
    const wardChoice = eng.activeCutscene!.choices!.find((c) => c.originId === 'oath_ward')!;
    eng.resolveCutsceneChoice(wardChoice);

    expect(eng.activeCutscene).toBeNull();
    expect(eng.player.origin).toBe('oath_ward');
    expect(eng.player.maxHp).toBe(baseHp + 25);
    expect(eng.player.maxFlasks).toBe(baseFlasks + 1);
    expect(eng.player.dye).toBe('emerald_rift');
  });

  it('supports Custom Armoury forging, equipping, live scarf dyes, and Armor Damage Reduction', () => {
    expect(GEAR_CATALOG.length).toBe(16);
    expect(ARMOR_DYES.length).toBe(5);

    const eng = new GameEngine();
    eng.startNewRun(true);
    eng.player.gold = 500;
    const hpBefore = eng.player.maxHp;
    const dmgBefore = eng.getSwordDamage();

    // Forge & equip Mythic Armor + Mythic Weapon + Solar Dye
    expect(eng.buyGear('arm_sovereign_aegis')).toBe(true);
    expect(eng.buyGear('wpn_aeternus_edge')).toBe(true);
    eng.setDye('solar_gold');

    expect(eng.player.equipped.armor).toBe('arm_sovereign_aegis');
    expect(eng.player.equipped.weapon).toBe('wpn_aeternus_edge');
    expect(eng.player.dye).toBe('solar_gold');
    expect(eng.player.maxHp).toBe(hpBefore + 55);
    expect(eng.getSwordDamage()).toBeGreaterThan(dmgBefore);
    expect(eng.hasResonance('chrono_archon_regalia')).toBe(true);
    expect(eng.getGearStats().damageReduce).toBeCloseTo(0.22, 2);

    // Verify Armor Damage Reduction reduces incoming hit compared to unarmored baseline
    eng.player.shield = 0;
    eng.player.invulnTimer = 0;
    const curHp = eng.player.hp;
    eng.damagePlayer(50, eng.player.x + 20, eng.player.y);
    const takenArmored = curHp - eng.player.hp;
    expect(takenArmored).toBeLessThan(45);
  });

  it('implements Hardcore Mechanics: Difficulty Tiers, Crimson Flask, Directional Shield Block, Boss Poise Break & Merchant Bazaar', () => {
    expect(DIFFICULTIES.length).toBe(3);

    // Difficulty HP scaling check
    const engInit = new GameEngine();
    engInit.setDifficulty('initiate');
    engInit.startNewRun(true);
    const initMob = engInit.spawnEnemy('juggernaut', 200, 200);

    const engAbyss = new GameEngine();
    engAbyss.setDifficulty('abyssal');
    engAbyss.startNewRun(true);
    const abyssMob = engAbyss.spawnEnemy('juggernaut', 200, 200);
    expect(abyssMob.maxHp).toBeGreaterThan(initMob.maxHp * 1.5);

    // Crimson Astral Flask heal & cooldown check
    engInit.player.hp = 40;
    const flasksBefore = engInit.player.flasks;
    expect(engInit.useFlask()).toBe(true);
    expect(engInit.player.flasks).toBe(flasksBefore - 1);
    expect(engInit.player.hp).toBeGreaterThan(70);
    expect(engInit.player.invulnTimer).toBeGreaterThan(0);

    // Aegis Templar directional frontal shield (blocks 80%) vs backstab flank (100%+)
    const templar = engInit.spawnEnemy('aegis_knight', 300, 200);
    templar.shieldAngle = 0; // facing right (+x)
    const frontalDmg = engInit.damageEnemy(templar, 50, false, 'physical', 0, 0, {
      srcX: templar.x + 30,
      srcY: templar.y,
    });
    const flankDmg = engInit.damageEnemy(templar, 50, false, 'physical', 0, 0, {
      srcX: templar.x - 30,
      srcY: templar.y,
    });
    expect(frontalDmg).toBeLessThanOrEqual(12);
    expect(flankDmg).toBeGreaterThanOrEqual(45);

    // Boss Poise / Stagger Break grants +50% damage
    const boss = engInit.spawnEnemy('boss_verdant', 350, 200);
    expect(boss.maxPoise).toBeGreaterThan(0);
    engInit.damageEnemy(boss, 10, false, 'physical', 0, 0, { poiseDmg: boss.maxPoise + 10 });
    expect(boss.staggerTimer).toBeGreaterThan(2);
    const staggeredDmg = engInit.damageEnemy(boss, 40, false, 'physical', 0, 0);
    expect(staggeredDmg).toBe(60); // 40 * 1.5 stagger bonus!

    // Wandering Rift Merchant Bazaar auto-opens on room entry, can be closed, and re-opened via stall
    engInit.buildRoom('merchant', true);
    expect(engInit.pendingModal?.isMerchant).toBe(true);
    expect(engInit.pendingModal?.canClose).toBe(true);
    engInit.closePendingModal();
    expect(engInit.pendingModal).toBeNull();

    const stall = engInit.shrines.find((s) => s.kind === 'merchant_stall')!;
    expect(stall).toBeDefined();
    engInit.player.x = stall.x;
    engInit.player.y = stall.y;
    expect(engInit.interactNearby()).toBe(true);
    expect(engInit.pendingModal?.isMerchant).toBe(true);
    engInit.closePendingModal();
    expect(engInit.pendingModal).toBeNull();
  });

  it('handles multi-wave chambers, portals, 3-phase boss with cutscene, Phoenix Ember & Meta Blessings', () => {
    const eng = new GameEngine();
    eng.setDifficulty('nightmare');
    eng.startNewRun(true);

    // Nightmare chamber 1 has 2 waves; clearing wave 1 schedules wave 2 via pendingSpawns
    expect(eng.totalWaves).toBeGreaterThanOrEqual(2);
    eng.pendingSpawns = [];
    eng.enemies = [eng.spawnEnemy('wisp', eng.player.x + 20, eng.player.y)];
    eng.damageEnemy(eng.enemies[0], 9999, false, 'physical', 0, 0);
    eng.hitStop = 0;
    eng.update(0.05);
    expect(eng.wave).toBe(2);
    expect(eng.pendingSpawns.length).toBeGreaterThan(0);
    expect(eng.roomCleared).toBe(false);

    // Finish final wave -> chamber clears and spawns branching portals
    eng.pendingSpawns = [];
    eng.enemies = [eng.spawnEnemy('wisp', eng.player.x + 20, eng.player.y)];
    eng.damageEnemy(eng.enemies[0], 9999, false, 'physical', 0, 0);
    eng.hitStop = 0;
    eng.update(0.05);
    expect(eng.roomCleared).toBe(true);
    expect(eng.portals.length).toBe(3);

    // Enter portal to Chamber 2
    const firstPortal = eng.portals[0];
    eng.player.x = firstPortal.x;
    eng.player.y = firstPortal.y;
    expect(eng.interactPortal()).toBe(true);
    expect(eng.roomIndex).toBe(2);

    // Boss room triggers Act I boss cutscene + 3-Phase transition
    eng.pendingModal = null;
    eng.buildRoom('boss', true);
    expect(eng.activeCutscene?.id).toBe('act1_boss');
    eng.resolveCutsceneChoice(eng.activeCutscene!.choices![0]);
    expect(eng.activeCutscene).toBeNull();

    const boss = eng.enemies.find((e) => e.isBoss)!;
    expect(boss).toBeDefined();
    expect(boss.phase).toBe(1);
    boss.hp = Math.floor(boss.maxHp * 0.55);
    eng.update(0.02);
    expect(boss.phase).toBe(2);
    boss.hp = Math.floor(boss.maxHp * 0.25);
    eng.update(0.02);
    expect(boss.phase).toBe(3);

    // Phoenix Ember lethal survival check (45% of maxHp)
    eng.grantRelic('phoenix_ash');
    eng.player.invulnTimer = 0;
    eng.player.shield = 0;
    eng.player.hp = 5;
    eng.damagePlayer(999, boss.x, boss.y);
    expect(eng.mode).toBe('playing');
    expect(eng.player.phoenixUsed).toBe(true);
    expect(eng.player.hp).toBeGreaterThanOrEqual(Math.round(eng.player.maxHp * 0.4));

    // Meta blessing upgrades (including new flask & grimoire blessings)
    eng.meta.shards = 400;
    const beforeEdge = eng.meta.blessings.edge;
    const beforeFlask = eng.meta.blessings.flask;
    const beforeGrimoire = eng.meta.blessings.grimoire;
    expect(eng.buyMetaBlessing('edge')).toBe(true);
    expect(eng.buyMetaBlessing('flask')).toBe(true);
    expect(eng.buyMetaBlessing('grimoire')).toBe(true);
    expect(eng.meta.blessings.edge).toBe(beforeEdge + 1);
    expect(eng.meta.blessings.flask).toBe(beforeFlask + 1);
    expect(eng.meta.blessings.grimoire).toBe(beforeGrimoire + 1);
  });

  it('supports Cosmetic-Only Transmog and Hide-Slot Visibility without altering equipped stats or Resonances', () => {
    const eng = new GameEngine();
    eng.startNewRun(true);
    eng.player.gold = 600;

    // Starter set activates Covenant Vanguard resonance automatically
    expect(eng.hasResonance('covenant_vanguard')).toBe(true);

    // Forge & equip Sovereign Astral Aegis + Hourglass Sovereign Blade (activates Chrono Archon Regalia)
    expect(eng.buyGear('arm_sovereign_aegis')).toBe(true);
    expect(eng.buyGear('wpn_aeternus_edge')).toBe(true);
    const statsBefore = eng.getGearStats();
    expect(eng.hasResonance('chrono_archon_regalia')).toBe(true);

    // Apply Wanderer's starter Brigandine as COSMETIC ONLY + hide Helm & Cloak visually
    expect(eng.setCosmeticGear('armor', 'arm_ashen_brigandine')).toBe(true);
    expect(eng.toggleHideSlot('helm')).toBe(true);
    expect(eng.toggleHideSlot('cloak')).toBe(true);

    const vis = eng.getVisualLoadout();
    expect(vis.equipped.armor).toBe('arm_ashen_brigandine');
    expect(vis.hidden.helm).toBe(true);
    expect(vis.hidden.cloak).toBe(true);

    // Real equipped gear, 22 stats, and Cross-Gear Resonances stay 100% untouched!
    expect(eng.player.equipped.armor).toBe('arm_sovereign_aegis');
    expect(eng.getGearStats().damageReduce).toBeCloseTo(statsBefore.damageReduce, 4);
    expect(eng.getGearStats().maxHp).toBe(statsBefore.maxHp);
    expect(eng.hasResonance('chrono_archon_regalia')).toBe(true);
  });

  it('supports Active [G] Gear Arts, Gear Mastery Honing Techniques (Ranks 1/3/5), and Cross-Gear Resonances', () => {
    const eng = new GameEngine();
    eng.startNewRun(true);
    eng.player.gold = 900;
    eng.enemies = [eng.spawnEnemy('juggernaut', eng.player.x + 28, eng.player.y)];
    eng.player.aimAngle = 0;

    // Cast starter Katana Active [G] Art: Iaijutsu Gale Cut (fires 2 arcs at R0)
    eng.projectiles = [];
    expect(eng.castGearArt()).toBe(true);
    expect(eng.projectiles.length).toBe(2);
    expect(eng.player.gearArtCooldown).toBeGreaterThan(0);

    // Hone Rift-Touched Katana to Rank 3 -> unlocks Razor Quench (R1) + Gale Double-Draw (R3: fires 4 arcs + i-frames!)
    const atkSpdBefore = eng.getAttackSpeedScale();
    expect(eng.honeGear('wpn_rift_katana')).toBe(true); // R1
    expect(eng.honeGear('wpn_rift_katana')).toBe(true); // R2
    expect(eng.honeGear('wpn_rift_katana')).toBe(true); // R3
    expect(eng.getGearMasteryRank('wpn_rift_katana')).toBe(3);
    expect(eng.getAttackSpeedScale()).toBeGreaterThan(atkSpdBefore);

    // Cast honed R3 Gale Double-Draw -> now fires 4 piercing wind arcs & grants invuln!
    eng.player.gearArtCooldown = 0;
    eng.player.mana = eng.player.maxMana;
    eng.projectiles = [];
    expect(eng.castGearArt()).toBe(true);
    expect(eng.projectiles.length).toBe(4);
    expect(eng.player.invulnTimer).toBeGreaterThan(0.2);

    // Equip Tempest Visor -> activates TEMPEST RONIN resonance alongside Rift Katana
    expect(eng.buyGear('hlm_tempest_visor')).toBe(true);
    expect(eng.hasResonance('tempest_ronin')).toBe(true);
  });

  it('supports 3D Zelda/Genshin Jump, Mid-Air Astral Paraglider, Stamina Wheel, Flurry Rush & Z-Target Lock-On', () => {
    const eng = new GameEngine();
    eng.startNewRun(true);

    // Jump from ground -> airborne -> press Space again to deploy Astral Paraglider!
    expect(eng.player.z).toBe(0);
    expect(eng.triggerJumpOrGlide()).toBe(true);
    expect(eng.player.vz).toBeGreaterThan(100);
    eng.update(0.05);
    expect(eng.player.z).toBeGreaterThan(2);
    expect(eng.triggerJumpOrGlide()).toBe(true);
    expect(eng.player.gliding).toBe(true);

    // Gliding drains stamina smoothly and slows descent
    const stamBefore = eng.player.stamina;
    eng.update(0.05);
    expect(eng.player.stamina).toBeLessThan(stamBefore);

    // Zelda Z-Target Lock-On targets nearest enemy/boss
    eng.enemies = [eng.spawnEnemy('aegis_knight', eng.player.x + 60, eng.player.y - 30)];
    expect(eng.toggleLockOn()).toBe(true);
    expect(eng.player.lockTargetId).toBe(eng.enemies[0].id);

    // Zelda Flurry Rush triggers on close-call dodge beside an incoming projectile!
    eng.projectiles.push({
      id: 555,
      fromPlayer: false,
      x: eng.player.x + 18,
      y: eng.player.y,
      vx: -120,
      vy: 0,
      r: 4,
      damage: 18,
      color: '#38bdf8',
      coreColor: '#fff',
      element: 'chrono',
      life: 2,
      pierce: 0,
      homing: false,
    });
    eng.player.dashCooldown = 0;
    expect(eng.triggerDash()).toBe(true);
    expect(eng.player.flurryTimer).toBeGreaterThan(2.0);
    expect(eng.getCritChance()).toBe(1);
  });

  it('implements 12 Custom Boss Abilities, Phase II+ Ultimate Powers, 3D Cast Animations & Direct Boss Challenges', () => {
    expect(BOSS_POWER_CATALOG.boss_verdant.length).toBe(4);
    expect(BOSS_POWER_CATALOG.boss_pyroclast.length).toBe(4);
    expect(BOSS_POWER_CATALOG.boss_aeternus.length).toBe(4);

    const eng = new GameEngine();
    eng.enterBossChallenge(0);
    expect(eng.mode).toBe('playing');
    expect(eng.activeCutscene?.id).toBe('act1_boss');
    expect(eng.activeCutscene?.bossKind).toBe('boss_verdant');

    // Resolve Act I Boss Cutscene choice -> starts live Verdant Colossus duel!
    eng.resolveCutsceneChoice(eng.activeCutscene!.choices![0]);
    expect(eng.activeCutscene).toBeNull();
    const boss = eng.enemies.find((e) => e.kind === 'boss_verdant')!;
    expect(boss).toBeDefined();

    // First custom ability: SANCTUM TIDAL SLAM
    boss.aiTimer = 0.01;
    eng.update(0.05);
    expect(boss.activeAbilityName).toBe('SANCTUM TIDAL SLAM');
    expect(boss.castAnimKind).toBe('slam');
    expect(eng.getSnapshot().boss?.abilityName).toBe('SANCTUM TIDAL SLAM');
    expect(eng.getSnapshot().boss?.kind).toBe('boss_verdant');

    // Second custom ability: RUNIC RING BARRAGE
    boss.telegraphTimer = 0;
    boss.aiTimer = 0.01;
    eng.projectiles = [];
    eng.update(0.05);
    expect(boss.activeAbilityName).toBe('RUNIC RING BARRAGE');
    expect(boss.castAnimKind).toBe('barrage');
    expect(eng.projectiles.length).toBeGreaterThanOrEqual(10);

    // Trigger Phase II (<67% HP) -> queues & unleashes Ultimate Power SIX-RING SEAL PRISON!
    boss.hp = Math.floor(boss.maxHp * 0.55);
    eng.update(0.05);
    expect(boss.phase).toBe(2);
    boss.aiTimer = 0.01;
    eng.update(0.05);
    expect(boss.activeAbilityName).toBe('SIX-RING SEAL PRISON');
    expect(boss.activeAbilityIsUltimate).toBe(true);
    expect(eng.getSnapshot().boss?.abilityIsUltimate).toBe(true);
  });

  it('supports Free-Roam Zelda Open World (2400x2400), 4 Regions, Fast Travel, Proximity World Boss Awakening & Running Physics', () => {
    const eng = new GameEngine();
    eng.startOpenWorld(true);
    expect(eng.openWorld).toBe(true);
    expect(eng.worldW).toBe(2400);
    expect(eng.worldH).toBe(2400);
    expect(eng.currentRegionId).toBe('sanctum');

    // All 3 colossal World Bosses exist simultaneously across their sanctuaries
    expect(eng.enemies.some((e) => e.kind === 'boss_verdant')).toBe(true);
    expect(eng.enemies.some((e) => e.kind === 'boss_pyroclast')).toBe(true);
    expect(eng.enemies.some((e) => e.kind === 'boss_aeternus')).toBe(true);

    // Proper Running Kinematics: holding W + Shift builds runBlend & advances walkCycle & moves freely North!
    const startY = eng.player.y;
    eng.input.up = true;
    eng.input.sprint = true;
    for (let i = 0; i < 20; i++) eng.update(0.05);
    expect(eng.player.y).toBeLessThan(startY - 60);
    expect(eng.player.runBlend).toBeGreaterThan(0.75);
    expect(eng.player.walkCycle).toBeGreaterThan(5);
    eng.input.up = false;
    eng.input.sprint = false;

    // Fast Travel to Obsidian Ember Forge -> region & biome shift dynamically!
    expect(eng.fastTravel('forge')).toBe(true);
    expect(eng.currentRegionId).toBe('forge');
    expect(eng.biome.id).toBe(1);
    expect(eng.getSnapshot().regionName).toBe('OBSIDIAN EMBER FORGE');

    // Fast Travel to Sanctuary Grove safe haven & verify Merchant + Healing Fountain + Grimoire exist nearby
    expect(eng.fastTravel('grove')).toBe(true);
    expect(eng.currentRegionId).toBe('grove');
    expect(eng.shrines.some((s) => s.kind === 'merchant_stall')).toBe(true);
    expect(eng.shrines.some((s) => s.kind === 'fountain')).toBe(true);

    // Approaching Verdant Colossus in Open World awakens its Cutscene & engages the boss!
    expect(eng.fastTravel('sanctum')).toBe(true);
    const verdant = eng.enemies.find((e) => e.kind === 'boss_verdant')!;
    eng.player.x = verdant.x;
    eng.player.y = verdant.y + 180;
    eng.update(0.05);
    expect(verdant.engaged).toBe(true);
    expect(eng.activeCutscene?.id).toBe('act1_boss');
  });
});
