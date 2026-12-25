import { describe, expect, it } from 'vitest';
import { GameEngine } from '../src/game/engine';
import { FUSIONS, SKILLS, getFusionPartner } from '../src/game/catalogs';

describe('CHRONOBLADE: ASTRAL RIFT — Core Engine & Ultra Skills', () => {
  it('initializes run cleanly and supports 3-hit blade combo with crescent wave on hit 3', () => {
    const eng = new GameEngine();
    eng.startNewRun();
    expect(eng.mode).toBe('playing');
    expect(eng.enemies.length).toBeGreaterThan(0);

    // Place a target right in front of the hero
    eng.enemies = [];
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

  it('executes Perfect Parry: reflects enemy bullets at 2.6x homing damage and stuns melee attackers', () => {
    const eng = new GameEngine();
    eng.startNewRun();
    eng.player.mana = 20;

    // Spawn enemy bullet right next to hero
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
    expect(eng.projectiles[0].damage).toBeGreaterThanOrEqual(52);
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

  it('casts all 6 ultra-advanced skills and supports Phantom Mirage SWAP detonation', () => {
    const eng = new GameEngine();
    eng.startNewRun();
    eng.enemies = [
      eng.spawnEnemy('wisp', eng.player.x + 40, eng.player.y),
      eng.spawnEnemy('stalker', eng.player.x + 70, eng.player.y - 10),
    ];

    // 1. Chrono Rift
    eng.player.mana = 100;
    expect(eng.castSkill('chrono')).toBe(true);
    expect(eng.zones.some((z) => z.kind === 'chrono')).toBe(true);

    // 2. Astral Blink Strike
    eng.player.mana = 100;
    expect(eng.castSkill('blink')).toBe(true);
    expect(eng.bolts.length).toBeGreaterThan(0);

    // 3. Singularity Vortex
    eng.player.mana = 100;
    expect(eng.castSkill('vortex')).toBe(true);
    expect(eng.zones.some((z) => z.kind === 'vortex')).toBe(true);

    // 4. Solar Cataclysm + orbiting solar blades
    eng.player.mana = 100;
    expect(eng.castSkill('solar')).toBe(true);
    expect(eng.player.solarBladesTimer).toBeGreaterThan(0);
    expect(eng.player.solarBladeCount).toBe(3);

    // 5. Cryo Shatter Nova
    eng.player.mana = 100;
    expect(eng.castSkill('cryo')).toBe(true);

    // 6. Phantom Mirage summon + SWAP recast!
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
    eng.startNewRun();
    eng.player.skillPoints = 10;

    // Test Twin Timelines, Fivefold Corona, Binary Singularity, Glacial Spires, Bullet Reversal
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

    // Test Chrono Bullet Reversal when dome expires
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

    const pairs: [Parameters<GameEngine['castSkill']>[0], Parameters<GameEngine['castSkill']>[0], string][] = [
      ['vortex', 'solar', 'SUPERNOVA QUASAR'],
      ['cryo', 'blink', 'SUPERCONDUCT SHATTER'],
      ['chrono', 'blink', 'JUDGMENT CUT END'],
      ['solar', 'cryo', 'THERMAL MELTDOWN'],
      ['vortex', 'chrono', 'EVENT HORIZON'],
      ['clone', 'cryo', 'DUAL RESONANCE'],
    ];

    for (const [first, second, expectedName] of pairs) {
      const eng = new GameEngine();
      eng.startNewRun();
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

  it('clears chamber, spawns branching portals, fights multi-phase boss, and saves meta blessings', () => {
    const eng = new GameEngine();
    eng.startNewRun();
    eng.enemies = [eng.spawnEnemy('wisp', eng.player.x + 20, eng.player.y)];
    eng.damageEnemy(eng.enemies[0], 9999, true, 'physical', 0, 0);
    // Advance past crit hit-stop frame
    eng.update(0.05);
    eng.update(0.05);

    expect(eng.roomCleared).toBe(true);
    expect(eng.portals.length).toBe(3);

    // Move hero onto first portal and enter
    const firstPortal = eng.portals[0];
    eng.player.x = firstPortal.x;
    eng.player.y = firstPortal.y;
    expect(eng.interactPortal()).toBe(true);
    expect(eng.roomIndex).toBe(2);

    // Boss room & Phase 2 transition
    eng.pendingModal = null;
    eng.buildRoom('boss', true);
    const boss = eng.enemies.find((e) => e.isBoss)!;
    expect(boss).toBeDefined();
    expect(boss.phase).toBe(1);
    boss.hp = Math.floor(boss.maxHp * 0.4);
    eng.update(0.02);
    expect(boss.phase).toBe(2);

    // Phoenix Ember lethal survival check
    eng.grantRelic('phoenix_ash');
    eng.player.invulnTimer = 0;
    eng.player.shield = 0;
    eng.player.hp = 5;
    eng.damagePlayer(999, boss.x, boss.y);
    expect(eng.mode).toBe('playing');
    expect(eng.player.phoenixUsed).toBe(true);
    expect(eng.player.hp).toBeGreaterThan(50);

    // Meta blessing upgrade check
    eng.meta.shards = 200;
    const beforeRank = eng.meta.blessings.edge;
    expect(eng.buyMetaBlessing('edge')).toBe(true);
    expect(eng.meta.blessings.edge).toBe(beforeRank + 1);
  });
});
