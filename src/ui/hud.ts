import { PROLOGUE_ART } from '../assets/storyArt';
import {
  ARMOR_DYES,
  GEAR_CATALOG,
  GEAR_MAP,
  ORIGINS,
  RARITY_COLOR,
  type DyeId,
  type GearSlot,
} from '../game/armory';
import { sound } from '../game/audio';
import {
  CURSED_PACTS,
  DIFFICULTIES,
  DIFFICULTY_MAP,
  FUSIONS,
  META_BLESSINGS,
  PASSIVES,
  RELICS,
  SKILLS,
  getFusionPartner,
} from '../game/catalogs';
import { drawHeroIllustrated, getFlaskIconUri, getSkillIconUri } from '../game/characterArt';
import type { GameEngine } from '../game/engine';
import { CHRONICLE_CHAPTERS, type CutsceneScript } from '../game/story';
import type {
  DifficultyId,
  GameSnapshot,
  MetaBlessingDef,
  PassiveId,
  ScarfNode,
  SkillId,
} from '../game/types';

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]!));
}

const SLOT_LABELS: Record<GearSlot, string> = {
  weapon: 'WEAPONS',
  helm: 'HELMS',
  armor: 'ARMOR',
  cloak: 'CLOAKS',
};

const CHAPTER_CUTSCENE_MAP: Record<string, CutsceneScript['id']> = {
  ch_prologue: 'prologue',
  ch_act1: 'act1_boss',
  ch_act2: 'act2_boss',
  ch_act3: 'act3_boss',
};

export class HudController {
  private stage: HTMLElement;
  private hudLayer: HTMLElement;
  private overlayLayer: HTMLElement;
  private touchLayer: HTMLElement;
  private engine: GameEngine;

  public skillTreeOpen = false;
  public armoryOpen = false;
  public chroniclesOpen = false;
  public titleBlessingsOpen = false;
  public skillTreeTab: 'evolutions' | 'passives' | 'codex' = 'evolutions';
  public armorySlotTab: GearSlot = 'weapon';
  public touchForced = false;

  private cutsceneSlideIdx = 0;
  private lastCutsceneId: string | null = null;
  private cutsceneReplayOnly = false;
  private previewTime = 0;
  private previewSwingTimer = 0;

  // Cached DOM references for 60fps zero-layout-thrash HUD sync
  private elLvl!: HTMLElement;
  private elOrigin!: HTMLElement;
  private elTier!: HTMLElement;
  private elHpFill!: HTMLElement;
  private elShieldFill!: HTMLElement;
  private elHpText!: HTMLElement;
  private elManaFill!: HTMLElement;
  private elManaText!: HTMLElement;
  private elXpFill!: HTMLElement;
  private elRelics!: HTMLElement;
  private elChamberMain!: HTMLElement;
  private elChamberSub!: HTMLElement;
  private elFloorDots!: HTMLElement;
  private elBossWrap!: HTMLElement;
  private elBossName!: HTMLElement;
  private elBossPhase!: HTMLElement;
  private elBossFill!: HTMLElement;
  private elBossHpText!: HTMLElement;
  private elBossPoiseRow!: HTMLElement;
  private elBossPoiseLbl!: HTMLElement;
  private elBossPoiseFill!: HTMLElement;
  private elFusionBanner!: HTMLElement;
  private elFusionTitle!: HTMLElement;
  private elFusionDesc!: HTMLElement;
  private elLoreToast!: HTMLElement;
  private elLoreTitle!: HTMLElement;
  private elLoreText!: HTMLElement;
  private elRoomBanner!: HTMLElement;
  private elRoomBannerTitle!: HTMLElement;
  private elRoomBannerSub!: HTMLElement;
  private elGold!: HTMLElement;
  private elShards!: HTMLElement;
  private elScore!: HTMLElement;
  private elArmoryBtn!: HTMLButtonElement;
  private elSkillsBtn!: HTMLButtonElement;
  private elLoreBtn!: HTMLButtonElement;
  private elSfxBtn!: HTMLButtonElement;
  private elBgmBtn!: HTMLButtonElement;
  private elTouchBtn!: HTMLButtonElement;
  private elComboBox!: HTMLElement;
  private elComboRank!: HTMLElement;
  private elComboHits!: HTMLElement;
  private elComboFill!: HTMLElement;
  private elInteractBtn!: HTMLButtonElement;
  private elFlaskBtn!: HTMLButtonElement;
  private elFlaskCount!: HTMLElement;

  private skillSlots: Record<
    SkillId,
    {
      btn: HTMLButtonElement;
      cdOverlay: HTMLElement;
      lockIcon: HTMLElement;
      badge: HTMLElement;
      ttMeta: HTMLElement;
    }
  > = {} as never;

  private lastOverlaySignature = '';
  private lastRelicSig = '';
  private lastFloorDotSig = '';

  constructor(stage: HTMLElement, engine: GameEngine) {
    this.stage = stage;
    this.engine = engine;

    this.hudLayer = document.createElement('div');
    this.hudLayer.id = 'hud-layer';
    this.stage.appendChild(this.hudLayer);

    this.touchLayer = document.createElement('div');
    this.touchLayer.id = 'touch-layer';
    this.stage.appendChild(this.touchLayer);

    this.overlayLayer = document.createElement('div');
    this.overlayLayer.id = 'overlay-layer';
    this.stage.appendChild(this.overlayLayer);

    this.buildStaticHud();
    this.buildTouchControls();
    this.syncTouchVisibility();
    this.renderOverlay(true);
  }

  private buildStaticHud(): void {
    this.hudLayer.innerHTML = `
      <div class="hud-box hud-top-left">
        <div class="hero-header">
          <div class="hero-identity">
            <span class="lvl-badge" id="hud-lvl">LV 1</span>
            <span class="hero-name-lbl">KAELEN</span>
          </div>
          <span class="tier-badge" id="hud-tier">BLADE T1</span>
        </div>
        <div style="font-family:var(--mono);font-size:9px;color:var(--text-dim);letter-spacing:0.06em" id="hud-origin">THE LAST CHRONOBLADE</div>
        <div class="stat-bar">
          <div class="stat-fill hp" id="hud-hp-fill" style="width:100%"></div>
          <div class="stat-fill shield" id="hud-shield-fill" style="width:0%"></div>
          <div class="stat-label"><span>HP</span><span id="hud-hp-text">100/100</span></div>
        </div>
        <div class="stat-bar">
          <div class="stat-fill mana" id="hud-mana-fill" style="width:100%"></div>
          <div class="stat-label"><span>MANA</span><span id="hud-mana-text">80/80</span></div>
        </div>
        <div class="xp-track"><div class="xp-fill" id="hud-xp-fill" style="width:0%"></div></div>
        <div class="relic-strip" id="hud-relics"></div>
      </div>

      <div class="hud-top-center">
        <div class="hud-box chamber-pill">
          <div class="chamber-main" id="hud-chamber-main">FLOOR 1 · CHAMBER 1/5 · NIGHTMARE</div>
          <div class="chamber-sub" id="hud-chamber-sub">SUNKEN EMERALD SANCTUM</div>
          <div class="floor-dots" id="hud-floor-dots"></div>
        </div>
        <div class="hud-box boss-bar-wrap" id="hud-boss-wrap" style="display:none">
          <div class="boss-header">
            <span class="boss-name" id="hud-boss-name">BOSS</span>
            <span class="boss-phase" id="hud-boss-phase">PHASE I</span>
          </div>
          <div class="boss-track">
            <div class="boss-fill" id="hud-boss-fill" style="width:100%"></div>
            <div class="stat-label"><span></span><span id="hud-boss-hp">0/0</span></div>
          </div>
          <div class="boss-poise-row" id="hud-boss-poise-row">
            <span class="boss-poise-lbl" id="hud-boss-poise-lbl">POISE</span>
            <div class="boss-poise-track"><div class="boss-poise-fill" id="hud-boss-poise-fill" style="width:100%"></div></div>
          </div>
        </div>
        <div class="fusion-banner" id="hud-fusion-banner" style="display:none">
          <div class="fusion-title" id="hud-fusion-title"></div>
          <div class="fusion-desc" id="hud-fusion-desc"></div>
        </div>
        <div class="lore-toast" id="hud-lore-toast" style="display:none">
          <div class="lore-title" id="hud-lore-title"></div>
          <div class="lore-text" id="hud-lore-text"></div>
        </div>
        <div class="room-banner" id="hud-room-banner" style="display:none">
          <div class="room-banner-title" id="hud-room-banner-title"></div>
          <div class="room-banner-sub" id="hud-room-banner-sub"></div>
        </div>
      </div>

      <div class="hud-top-right">
        <div class="hud-actions-row">
          <div class="hud-box resource-pill">
            <span class="res-gold" id="hud-gold">30g</span>
            <span class="res-shard" id="hud-shards">✦0</span>
            <span class="res-score" id="hud-score">0</span>
          </div>
          <button class="hud-btn active" id="btn-sfx" title="Toggle Sound">SFX</button>
          <button class="hud-btn active" id="btn-bgm" title="Toggle Music">BGM</button>
          <button class="hud-btn" id="btn-touch" title="Toggle On-Screen Touch Pad">PAD</button>
          <button class="hud-btn" id="btn-pause" title="Pause [P / Esc]">II</button>
        </div>
        <div class="hud-rpg-row">
          <button class="hud-btn armory-btn" id="btn-armory" title="Custom Armoury, Gear & Dyes [I]">ARMOURY [I]</button>
          <button class="hud-btn" id="btn-skills" title="Skill Evolutions & Masteries [T]">SKILLS [T]</button>
          <button class="hud-btn" id="btn-lore" title="Lore Chronicles & Cutscenes [L]">LORE [L]</button>
        </div>
        <div class="hud-box combo-box" id="hud-combo-box" style="display:none">
          <div class="combo-rank" id="hud-combo-rank">D</div>
          <div class="combo-hits" id="hud-combo-hits">0 HITS</div>
          <div class="combo-timer-bar"><div class="combo-timer-fill" id="hud-combo-fill" style="width:100%"></div></div>
        </div>
      </div>

      <div class="hud-bottom">
        <button class="portal-cta" id="btn-interact" style="display:none">[E] INTERACT</button>
        <div class="hud-box skill-bar" id="hud-skill-bar">
          <button class="flask-slot" id="btn-flask" title="Crimson Astral Flask [H] — Restore 38% Max HP + brief invulnerability">
            <span class="flask-key">H</span>
            <img class="flask-icon" src="${getFlaskIconUri()}" alt="Crimson Flask" />
            <span class="flask-count" id="hud-flask-count">2/2</span>
          </button>
        </div>
        <div class="controls-micro">WASD Move · LMB/J Slash · RMB/K Parry · SPACE Dash · H Flask · 1–6 Skills · [I] Armoury · [T] Skills · [L] Lore</div>
      </div>
    `;

    this.elLvl = this.hudLayer.querySelector('#hud-lvl')!;
    this.elOrigin = this.hudLayer.querySelector('#hud-origin')!;
    this.elTier = this.hudLayer.querySelector('#hud-tier')!;
    this.elHpFill = this.hudLayer.querySelector('#hud-hp-fill')!;
    this.elShieldFill = this.hudLayer.querySelector('#hud-shield-fill')!;
    this.elHpText = this.hudLayer.querySelector('#hud-hp-text')!;
    this.elManaFill = this.hudLayer.querySelector('#hud-mana-fill')!;
    this.elManaText = this.hudLayer.querySelector('#hud-mana-text')!;
    this.elXpFill = this.hudLayer.querySelector('#hud-xp-fill')!;
    this.elRelics = this.hudLayer.querySelector('#hud-relics')!;
    this.elChamberMain = this.hudLayer.querySelector('#hud-chamber-main')!;
    this.elChamberSub = this.hudLayer.querySelector('#hud-chamber-sub')!;
    this.elFloorDots = this.hudLayer.querySelector('#hud-floor-dots')!;
    this.elBossWrap = this.hudLayer.querySelector('#hud-boss-wrap')!;
    this.elBossName = this.hudLayer.querySelector('#hud-boss-name')!;
    this.elBossPhase = this.hudLayer.querySelector('#hud-boss-phase')!;
    this.elBossFill = this.hudLayer.querySelector('#hud-boss-fill')!;
    this.elBossHpText = this.hudLayer.querySelector('#hud-boss-hp')!;
    this.elBossPoiseRow = this.hudLayer.querySelector('#hud-boss-poise-row')!;
    this.elBossPoiseLbl = this.hudLayer.querySelector('#hud-boss-poise-lbl')!;
    this.elBossPoiseFill = this.hudLayer.querySelector('#hud-boss-poise-fill')!;
    this.elFusionBanner = this.hudLayer.querySelector('#hud-fusion-banner')!;
    this.elFusionTitle = this.hudLayer.querySelector('#hud-fusion-title')!;
    this.elFusionDesc = this.hudLayer.querySelector('#hud-fusion-desc')!;
    this.elLoreToast = this.hudLayer.querySelector('#hud-lore-toast')!;
    this.elLoreTitle = this.hudLayer.querySelector('#hud-lore-title')!;
    this.elLoreText = this.hudLayer.querySelector('#hud-lore-text')!;
    this.elRoomBanner = this.hudLayer.querySelector('#hud-room-banner')!;
    this.elRoomBannerTitle = this.hudLayer.querySelector('#hud-room-banner-title')!;
    this.elRoomBannerSub = this.hudLayer.querySelector('#hud-room-banner-sub')!;
    this.elGold = this.hudLayer.querySelector('#hud-gold')!;
    this.elShards = this.hudLayer.querySelector('#hud-shards')!;
    this.elScore = this.hudLayer.querySelector('#hud-score')!;
    this.elArmoryBtn = this.hudLayer.querySelector('#btn-armory')!;
    this.elSkillsBtn = this.hudLayer.querySelector('#btn-skills')!;
    this.elLoreBtn = this.hudLayer.querySelector('#btn-lore')!;
    this.elSfxBtn = this.hudLayer.querySelector('#btn-sfx')!;
    this.elBgmBtn = this.hudLayer.querySelector('#btn-bgm')!;
    this.elTouchBtn = this.hudLayer.querySelector('#btn-touch')!;
    this.elComboBox = this.hudLayer.querySelector('#hud-combo-box')!;
    this.elComboRank = this.hudLayer.querySelector('#hud-combo-rank')!;
    this.elComboHits = this.hudLayer.querySelector('#hud-combo-hits')!;
    this.elComboFill = this.hudLayer.querySelector('#hud-combo-fill')!;
    this.elInteractBtn = this.hudLayer.querySelector('#btn-interact')!;
    this.elFlaskBtn = this.hudLayer.querySelector('#btn-flask')!;
    this.elFlaskCount = this.hudLayer.querySelector('#hud-flask-count')!;

    // Wire utility buttons
    this.elArmoryBtn.addEventListener('click', () => this.toggleArmory());
    this.elSkillsBtn.addEventListener('click', () => this.toggleSkillTree());
    this.elLoreBtn.addEventListener('click', () => this.toggleChronicles());
    this.elSfxBtn.addEventListener('click', () => {
      sound.unlock();
      sound.setMuted(!sound.muted);
      this.elSfxBtn.classList.toggle('active', !sound.muted);
      this.elSfxBtn.textContent = sound.muted ? 'MUTE' : 'SFX';
    });
    this.elBgmBtn.addEventListener('click', () => {
      sound.unlock();
      sound.setMusicEnabled(!sound.musicEnabled);
      this.elBgmBtn.classList.toggle('active', sound.musicEnabled);
    });
    this.elTouchBtn.addEventListener('click', () => {
      this.touchForced = !this.touchForced;
      this.elTouchBtn.classList.toggle('active', this.touchForced);
      this.syncTouchVisibility();
    });
    this.hudLayer.querySelector('#btn-pause')!.addEventListener('click', () => this.togglePause());
    this.elInteractBtn.addEventListener('click', () => {
      sound.unlock();
      this.engine.interactNearby();
      this.renderOverlay(true);
    });
    this.elFlaskBtn.addEventListener('click', (ev) => {
      ev.stopPropagation();
      sound.unlock();
      this.engine.useFlask();
    });

    // Build 6 Full-HD Vector Medallion Skill Hotbar Slots
    const bar = this.hudLayer.querySelector('#hud-skill-bar')!;
    for (const sk of SKILLS) {
      const btn = document.createElement('button');
      btn.className = 'skill-slot';
      btn.dataset.skill = sk.id;
      btn.innerHTML = `
        <span class="skill-badge" style="display:none"></span>
        <span class="skill-key">${sk.hotkey}/${sk.altKey}</span>
        <img class="skill-icon" src="${getSkillIconUri(sk.id)}" alt="${escapeHtml(sk.name)}" />
        <span class="skill-lock-icon" style="display:none">🔒</span>
        <span class="skill-mana">${sk.manaCost}</span>
        <div class="skill-cd-overlay" style="display:none"></div>
        <div class="skill-tooltip">
          <div class="tt-title" style="color:${sk.color}">${escapeHtml(sk.name)} [${sk.hotkey} / ${sk.altKey}]</div>
          <div class="tt-desc">${escapeHtml(sk.shortDesc)}</div>
          <div class="tt-meta"></div>
        </div>
      `;
      btn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        sound.unlock();
        this.engine.castSkill(sk.id);
      });
      bar.appendChild(btn);
      this.skillSlots[sk.id] = {
        btn,
        cdOverlay: btn.querySelector('.skill-cd-overlay')!,
        lockIcon: btn.querySelector('.skill-lock-icon')!,
        badge: btn.querySelector('.skill-badge')!,
        ttMeta: btn.querySelector('.tt-meta')!,
      };
    }
  }

  private buildTouchControls(): void {
    this.touchLayer.innerHTML = `
      <div class="joy-base" id="touch-joy"><div class="joy-knob" id="touch-knob"></div></div>
      <div class="touch-action-pad">
        <button class="touch-btn" id="touch-flask" style="border-color:#fb7185;color:#fda4af">FLASK</button>
        <button class="touch-btn" id="touch-dash">DASH</button>
        <button class="touch-btn" id="touch-parry" style="border-color:#fde047;color:#fde047">PARRY</button>
        <button class="touch-btn atk" id="touch-atk">SLASH</button>
      </div>
    `;

    const joy = this.touchLayer.querySelector('#touch-joy') as HTMLElement;
    const knob = this.touchLayer.querySelector('#touch-knob') as HTMLElement;
    let joyPointer: number | null = null;

    const updateJoy = (clientX: number, clientY: number) => {
      const rect = joy.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const maxR = rect.width * 0.38;
      let dx = clientX - cx;
      let dy = clientY - cy;
      const d = Math.hypot(dx, dy);
      if (d > maxR) {
        dx = (dx / d) * maxR;
        dy = (dy / d) * maxR;
      }
      knob.style.transform = `translate(${dx}px, ${dy}px)`;
      this.engine.input.moveJoyX = dx / maxR;
      this.engine.input.moveJoyY = dy / maxR;
    };

    joy.addEventListener('pointerdown', (e) => {
      sound.unlock();
      joyPointer = e.pointerId;
      joy.setPointerCapture(e.pointerId);
      updateJoy(e.clientX, e.clientY);
    });
    joy.addEventListener('pointermove', (e) => {
      if (e.pointerId === joyPointer) updateJoy(e.clientX, e.clientY);
    });
    const resetJoy = (e: PointerEvent) => {
      if (e.pointerId !== joyPointer) return;
      joyPointer = null;
      knob.style.transform = 'translate(0px, 0px)';
      this.engine.input.moveJoyX = 0;
      this.engine.input.moveJoyY = 0;
    };
    joy.addEventListener('pointerup', resetJoy);
    joy.addEventListener('pointercancel', resetJoy);

    const atkBtn = this.touchLayer.querySelector('#touch-atk')!;
    atkBtn.addEventListener('pointerdown', () => {
      sound.unlock();
      this.engine.input.attack = true;
      this.engine.triggerAttack();
    });
    const endAtk = () => {
      this.engine.input.attack = false;
    };
    atkBtn.addEventListener('pointerup', endAtk);
    atkBtn.addEventListener('pointercancel', endAtk);

    this.touchLayer.querySelector('#touch-flask')!.addEventListener('pointerdown', () => {
      sound.unlock();
      this.engine.useFlask();
    });
    this.touchLayer.querySelector('#touch-parry')!.addEventListener('pointerdown', () => {
      sound.unlock();
      this.engine.triggerParry();
    });
    this.touchLayer.querySelector('#touch-dash')!.addEventListener('pointerdown', () => {
      sound.unlock();
      this.engine.triggerDash();
    });
  }

  private syncTouchVisibility(): void {
    const coarse = typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches;
    const show =
      this.engine.mode === 'playing' &&
      !this.skillTreeOpen &&
      !this.armoryOpen &&
      !this.chroniclesOpen &&
      !this.engine.paused &&
      !this.engine.pendingModal &&
      !this.engine.activeCutscene &&
      (coarse || this.touchForced);
    this.touchLayer.classList.toggle('visible', !!show);
  }

  public toggleArmory(): void {
    if (this.engine.mode !== 'playing' || this.engine.pendingModal || this.engine.activeCutscene) return;
    this.armoryOpen = !this.armoryOpen;
    if (this.armoryOpen) {
      this.skillTreeOpen = false;
      this.chroniclesOpen = false;
    }
    this.engine.paused = this.armoryOpen;
    sound.play('click');
    this.syncTouchVisibility();
    this.renderOverlay(true);
  }

  public toggleSkillTree(): void {
    if (this.engine.mode !== 'playing' || this.engine.pendingModal || this.engine.activeCutscene) return;
    this.skillTreeOpen = !this.skillTreeOpen;
    if (this.skillTreeOpen) {
      this.armoryOpen = false;
      this.chroniclesOpen = false;
    }
    this.engine.paused = this.skillTreeOpen;
    sound.play('click');
    this.syncTouchVisibility();
    this.renderOverlay(true);
  }

  public toggleChronicles(): void {
    if (this.engine.pendingModal || this.engine.activeCutscene) return;
    if (this.engine.mode === 'gameover') return;
    this.chroniclesOpen = !this.chroniclesOpen;
    if (this.chroniclesOpen) {
      this.armoryOpen = false;
      this.skillTreeOpen = false;
      this.titleBlessingsOpen = false;
    }
    if (this.engine.mode === 'playing') {
      this.engine.paused = this.chroniclesOpen;
    }
    sound.play('click');
    this.syncTouchVisibility();
    this.renderOverlay(true);
  }

  public togglePause(): void {
    if (this.engine.activeCutscene) {
      this.skipCutscene();
      return;
    }
    if (this.engine.mode === 'title') {
      if (this.titleBlessingsOpen || this.chroniclesOpen) {
        this.titleBlessingsOpen = false;
        this.chroniclesOpen = false;
        sound.play('click');
        this.renderOverlay(true);
      }
      return;
    }
    if (this.engine.mode !== 'playing' || this.engine.pendingModal) return;
    if (this.armoryOpen || this.skillTreeOpen || this.chroniclesOpen) {
      this.armoryOpen = false;
      this.skillTreeOpen = false;
      this.chroniclesOpen = false;
      this.engine.paused = false;
    } else {
      this.engine.paused = !this.engine.paused;
    }
    sound.play('click');
    this.syncTouchVisibility();
    this.renderOverlay(true);
  }

  public advanceCutscene(): void {
    const cs = this.engine.activeCutscene;
    if (!cs) return;
    sound.play('click');
    if (this.cutsceneSlideIdx < cs.slides.length - 1) {
      this.cutsceneSlideIdx += 1;
      this.renderOverlay(true);
      return;
    }
    if (this.cutsceneReplayOnly || !cs.choices || cs.choices.length === 0) {
      this.finishCutsceneReplay();
      return;
    }
    if (cs.choices.length === 1) {
      this.engine.resolveCutsceneChoice(cs.choices[0]);
      this.renderOverlay(true);
    }
  }

  public skipCutscene(): void {
    const cs = this.engine.activeCutscene;
    if (!cs) return;
    sound.play('click');
    if (this.cutsceneReplayOnly) {
      this.finishCutsceneReplay();
      return;
    }
    if (cs.choices && cs.choices.length > 0 && this.cutsceneSlideIdx < cs.slides.length - 1) {
      this.cutsceneSlideIdx = cs.slides.length - 1;
      this.renderOverlay(true);
      return;
    }
    if (cs.choices && cs.choices.length > 0) {
      this.engine.resolveCutsceneChoice(cs.choices[0]);
    } else {
      this.engine.activeCutscene = null;
    }
    this.renderOverlay(true);
  }

  private finishCutsceneReplay(): void {
    this.cutsceneReplayOnly = false;
    this.engine.activeCutscene = null;
    this.lastCutsceneId = null;
    this.cutsceneSlideIdx = 0;
    this.renderOverlay(true);
  }

  public syncHud(dt = 0.016): void {
    const eng = this.engine;
    const snap = eng.getSnapshot();
    const p = eng.player;

    this.previewTime += dt;
    if (this.previewSwingTimer > 0) {
      this.previewSwingTimer = Math.max(0, this.previewSwingTimer - dt);
    }

    // Track cutscene changes so slide index resets cleanly
    const activeCsId = snap.activeCutscene?.id ?? null;
    if (activeCsId !== this.lastCutsceneId) {
      this.lastCutsceneId = activeCsId;
      this.cutsceneSlideIdx = 0;
    }

    this.hudLayer.style.display = snap.mode === 'playing' && !snap.activeCutscene ? 'block' : 'none';
    this.syncTouchVisibility();

    if (snap.mode === 'playing') {
      this.elLvl.textContent = `LV ${p.level}`;
      const wpn = GEAR_MAP[p.equipped.weapon];
      this.elTier.textContent = wpn ? `${wpn.name.split(' ')[0].toUpperCase()} T${p.weaponTier}` : `BLADE T${p.weaponTier}`;
      const originDef = p.origin ? ORIGINS.find((o) => o.id === p.origin) : null;
      this.elOrigin.textContent = originDef ? `${originDef.title.toUpperCase()} · ${originDef.name.toUpperCase()}` : 'THE LAST CHRONOBLADE';
      this.elOrigin.style.color = originDef ? originDef.color : 'var(--text-dim)';

      const hpPct = Math.max(0, Math.min(100, (p.hp / p.maxHp) * 100));
      const shPct = Math.max(0, Math.min(100, (p.shield / p.maxHp) * 100));
      this.elHpFill.style.width = `${hpPct}%`;
      this.elShieldFill.style.width = `${shPct}%`;
      this.elHpText.textContent = p.shield > 0 ? `${Math.ceil(p.hp)}/${p.maxHp} (+${Math.ceil(p.shield)})` : `${Math.ceil(p.hp)}/${p.maxHp}`;

      const mpPct = Math.max(0, Math.min(100, (p.mana / p.maxMana) * 100));
      this.elManaFill.style.width = `${mpPct}%`;
      this.elManaText.textContent = `${Math.floor(p.mana)}/${p.maxMana}`;
      this.elXpFill.style.width = `${Math.min(100, (p.xp / p.xpNext) * 100)}%`;

      // Relics & Cursed Pacts strip
      const relicSig = `${p.relics.join(',')}|${p.pacts.join(',')}`;
      if (relicSig !== this.lastRelicSig) {
        this.lastRelicSig = relicSig;
        const relicHtml = p.relics
          .map((rid) => {
            const def = RELICS.find((r) => r.id === rid);
            if (!def) return '';
            return `<span class="relic-pip" style="color:${def.color}" title="${escapeHtml(def.name)}: ${escapeHtml(def.desc)}">${escapeHtml(def.name.split(' ')[0])}</span>`;
          })
          .join('');
        const pactHtml = p.pacts
          .map((pid) => {
            const def = CURSED_PACTS.find((c) => c.id === pid);
            if (!def) return '';
            return `<span class="relic-pip" style="color:${def.color}" title="CURSED PACT · ${escapeHtml(def.name)} — ${escapeHtml(def.boon)} / ${escapeHtml(def.curse)}">☠ ${escapeHtml(def.name.split(' ')[0])}</span>`;
          })
          .join('');
        this.elRelics.innerHTML = relicHtml + pactHtml;
      }

      // Chamber header + wave + difficulty + 5-dot progress tracker
      const diffDef = DIFFICULTY_MAP[snap.difficulty];
      const waveSuffix =
        !snap.roomCleared && snap.totalWaves > 1 ? ` · WAVE ${snap.wave}/${snap.totalWaves}` : snap.roomCleared ? ' · CLEAR' : '';
      this.elChamberMain.textContent = `FLOOR ${snap.floor} · CHAMBER ${snap.roomIndex}/${snap.roomsPerFloor}${waveSuffix} · ${diffDef.name}`;
      this.elChamberSub.textContent = snap.biome.name;

      const dotSig = `${snap.roomIndex}|${snap.roomsPerFloor}|${snap.roomCleared}`;
      if (dotSig !== this.lastFloorDotSig) {
        this.lastFloorDotSig = dotSig;
        let dots = '';
        for (let i = 1; i <= snap.roomsPerFloor; i++) {
          const isBoss = i === snap.roomsPerFloor;
          const cls =
            i < snap.roomIndex
              ? 'done'
              : i === snap.roomIndex
                ? snap.roomCleared
                  ? 'done'
                  : 'current'
                : '';
          dots += `<span class="floor-dot ${cls} ${isBoss ? 'boss' : ''}"></span>`;
        }
        this.elFloorDots.innerHTML = dots;
      }

      // Boss HP & Poise/Stagger Break bar
      if (snap.boss) {
        this.elBossWrap.style.display = 'block';
        this.elBossName.textContent = `${snap.boss.name} — ${snap.boss.title}`;
        const phaseLabel =
          snap.boss.staggerTimer > 0
            ? '⚡ STAGGERED!'
            : snap.boss.phase >= 3
              ? 'PHASE III · APEX'
              : snap.boss.phase === 2
                ? 'PHASE II · ENRAGED'
                : 'PHASE I';
        this.elBossPhase.textContent = phaseLabel;
        this.elBossPhase.classList.toggle('enraged', snap.boss.phase >= 2 && snap.boss.staggerTimer <= 0);
        this.elBossFill.style.width = `${Math.max(0, (snap.boss.hp / snap.boss.maxHp) * 100)}%`;
        this.elBossHpText.textContent = `${snap.boss.hp} / ${snap.boss.maxHp}`;

        if (snap.boss.maxPoise > 0) {
          this.elBossPoiseRow.style.display = 'flex';
          const staggered = snap.boss.staggerTimer > 0;
          this.elBossPoiseLbl.textContent = staggered ? `BREAK ${snap.boss.staggerTimer.toFixed(1)}s` : `POISE ${snap.boss.poise}`;
          this.elBossPoiseLbl.style.color = staggered ? '#fde047' : 'var(--cyan)';
          const poisePct = staggered
            ? Math.min(100, (snap.boss.staggerTimer / 3.4) * 100)
            : Math.max(0, (snap.boss.poise / snap.boss.maxPoise) * 100);
          this.elBossPoiseFill.style.width = `${poisePct}%`;
          this.elBossPoiseFill.classList.toggle('staggered', staggered);
        } else {
          this.elBossPoiseRow.style.display = 'none';
        }
      } else {
        this.elBossWrap.style.display = 'none';
      }

      // Fusion banner
      if (snap.fusionBanner) {
        this.elFusionBanner.style.display = 'block';
        this.elFusionBanner.style.borderColor = snap.fusionBanner.color;
        this.elFusionTitle.style.color = snap.fusionBanner.color;
        this.elFusionTitle.textContent = `⚡ FUSION: ${snap.fusionBanner.name}`;
        this.elFusionDesc.textContent = snap.fusionBanner.desc;
      } else {
        this.elFusionBanner.style.display = 'none';
      }

      // Lore Monolith Whisper Toast
      if (snap.loreToast && !snap.fusionBanner) {
        this.elLoreToast.style.display = 'block';
        this.elLoreTitle.textContent = snap.loreToast.title;
        this.elLoreText.textContent = snap.loreToast.text;
      } else {
        this.elLoreToast.style.display = 'none';
      }

      // Room banner
      if (eng.roomTitleBanner && !snap.fusionBanner && !snap.loreToast) {
        this.elRoomBanner.style.display = 'block';
        this.elRoomBannerTitle.textContent = eng.roomTitleBanner.title;
        this.elRoomBannerSub.textContent = eng.roomTitleBanner.subtitle;
      } else {
        this.elRoomBanner.style.display = 'none';
      }

      // Top-right resources & RPG buttons
      this.elGold.textContent = `${p.gold}g`;
      this.elShards.textContent = `✦${eng.meta.shards}`;
      this.elScore.textContent = `${snap.score}`;
      this.elSkillsBtn.textContent = p.skillPoints > 0 ? `SKILLS [T] (+${p.skillPoints})` : 'SKILLS [T]';
      this.elSkillsBtn.classList.toggle('sp-alert', p.skillPoints > 0);
      this.elArmoryBtn.classList.toggle('active', this.armoryOpen);
      this.elLoreBtn.classList.toggle('active', this.chroniclesOpen);

      // Combo style rank
      if (snap.comboCount >= 2) {
        this.elComboBox.style.display = 'block';
        this.elComboRank.textContent = snap.comboRank;
        this.elComboRank.classList.toggle('rank-s', snap.comboRank.startsWith('S'));
        this.elComboHits.textContent = `${snap.comboCount} HITS`;
        this.elComboFill.style.width = `${Math.min(100, (snap.comboTimer / 4.0) * 100)}%`;
      } else {
        this.elComboBox.style.display = 'none';
      }

      // Unified Shrine / Portal Interact CTA
      if (snap.nearShrine && !snap.pendingModal && !snap.activeCutscene) {
        this.elInteractBtn.style.display = 'block';
        this.elInteractBtn.textContent = `[E] ${snap.nearShrine.label}`;
      } else if (snap.nearPortal && !snap.pendingModal && !snap.activeCutscene) {
        this.elInteractBtn.style.display = 'block';
        this.elInteractBtn.textContent = `[E] ENTER ${snap.nearPortal.label} — ${snap.nearPortal.sublabel}`;
      } else {
        this.elInteractBtn.style.display = 'none';
      }

      // Crimson Astral Flask slot
      this.elFlaskCount.textContent = `${p.flasks}/${p.maxFlasks}`;
      this.elFlaskBtn.classList.toggle('empty', p.flasks <= 0);
      this.elFlaskBtn.classList.toggle('low-hp-pulse', p.flasks > 0 && p.hp / p.maxHp <= 0.45);

      // 6 Skill Slots + Locked Seal + Live Fusion Pulse
      for (const sk of SKILLS) {
        const slot = this.skillSlots[sk.id];
        const unlocked = !!p.unlockedSkills[sk.id];
        const cd = p.cooldowns[sk.id];
        const canSwap = unlocked && sk.id === 'clone' && eng.clones.length > 0;
        const lowMana = unlocked && !canSwap && p.mana < sk.manaCost;
        const fusion =
          unlocked && snap.lastSkillCast && snap.lastSkillCast.timer > 0 && cd <= 0 && !lowMana
            ? getFusionPartner(snap.lastSkillCast.id, sk.id)
            : null;
        const cloneFusion = unlocked && sk.id !== 'clone' && eng.clones.length > 0 && cd <= 0 && !lowMana;

        slot.btn.classList.toggle('locked', !unlocked);
        slot.btn.classList.toggle('on-cd', unlocked && cd > 0 && !canSwap);
        slot.btn.classList.toggle('no-mana', lowMana);
        slot.btn.classList.toggle('swap-ready', canSwap);
        slot.btn.classList.toggle('fusion-ready', !canSwap && (!!fusion || cloneFusion));
        slot.lockIcon.style.display = unlocked ? 'none' : 'flex';

        if (unlocked && cd > 0 && !canSwap) {
          slot.cdOverlay.style.display = 'flex';
          slot.cdOverlay.textContent = cd >= 1 ? `${cd.toFixed(1)}` : `.${Math.ceil(cd * 10)}`;
        } else {
          slot.cdOverlay.style.display = 'none';
        }

        if (!unlocked) {
          slot.badge.style.display = 'none';
        } else if (canSwap) {
          slot.badge.style.display = 'block';
          slot.badge.textContent = 'SWAP!';
        } else if (fusion) {
          slot.badge.style.display = 'block';
          slot.badge.textContent = 'FUSION!';
        } else if (cloneFusion) {
          slot.badge.style.display = 'block';
          slot.badge.textContent = 'ECHO!';
        } else {
          slot.badge.style.display = 'none';
        }

        if (!unlocked) {
          slot.ttMeta.textContent = 'SEALED — Awaken at an Astral Grimoire pedestal or Rift Bazaar.';
        } else {
          const ownedEvos = sk.evolutions.filter((ev) => p.evolutions[ev.id]).map((ev) => ev.name);
          slot.ttMeta.textContent =
            ownedEvos.length > 0 ? `Evolutions: ${ownedEvos.join(', ')}` : `CD ${sk.cooldown}s · Cost ${sk.manaCost} MP · Press [T] to evolve`;
        }
      }
    }

    this.renderOverlay(false, snap);

    if (this.armoryOpen) {
      this.renderArmoryPreview();
    }
  }

  private renderArmoryPreview(): void {
    const canvas = this.overlayLayer.querySelector('#armory-preview-canvas') as HTMLCanvasElement | null;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const p = this.engine.player;
    const dye = this.engine.getActiveDye();
    const t = this.previewTime;
    const w = canvas.width;
    const h = canvas.height;

    ctx.save();
    ctx.clearRect(0, 0, w, h);
    ctx.imageSmoothingEnabled = true;

    // Cosmic pedestal backdrop + rotating golden astrolabe behind Kaelen
    const bg = ctx.createRadialGradient(w * 0.5, h * 0.48, 12, w * 0.5, h * 0.5, w * 0.52);
    bg.addColorStop(0, 'rgba(56, 232, 255, 0.16)');
    bg.addColorStop(0.55, 'rgba(20, 32, 54, 0.65)');
    bg.addColorStop(1, 'rgba(6, 10, 18, 0.96)');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Subtle astrolabe halo ring
    ctx.save();
    ctx.translate(w * 0.5, h * 0.46);
    ctx.rotate(t * 0.28);
    ctx.strokeStyle = 'rgba(245, 185, 66, 0.28)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 146, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([8, 10]);
    ctx.strokeStyle = 'rgba(56, 232, 255, 0.3)';
    ctx.beginPath();
    ctx.arc(0, 0, 118, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 134, Math.sin(a) * 134);
      ctx.lineTo(Math.cos(a) * 146, Math.sin(a) * 146);
      ctx.strokeStyle = 'rgba(245, 185, 66, 0.45)';
      ctx.stroke();
    }
    ctx.restore();

    // Stone dais shadow
    ctx.fillStyle = 'rgba(245, 185, 66, 0.12)';
    ctx.beginPath();
    ctx.ellipse(w * 0.5, h * 0.77, 105, 22, 0, 0, Math.PI * 2);
    ctx.fill();

    // Scale canvas so both hero geometry and twin stardust scarves look Full-HD crisp
    const zoom = 2.6;
    ctx.scale(zoom, zoom);
    const lx = w / (2 * zoom) + 4;
    const ly = h / (2 * zoom) + 12;

    // Synthetic flowing astral scarves streaming in cosmic breeze
    const scarf: ScarfNode[] = Array.from({ length: 10 }, (_, i) => ({
      x: lx - 4 - i * 6.4,
      y: ly - 6 + Math.sin(t * 4.4 - i * 0.55) * (1.8 + i * 0.55) + i * 0.65,
    }));
    const scarfB: ScarfNode[] = Array.from({ length: 8 }, (_, i) => ({
      x: lx - 3 - i * 5.8,
      y: ly - 2 + Math.cos(t * 3.8 - i * 0.62) * (1.5 + i * 0.48) + i * 1.0,
    }));

    drawHeroIllustrated(ctx, {
      x: lx,
      y: ly,
      aimAngle: 0.14 + Math.sin(t * 1.4) * 0.12,
      walkCycle: t * 2.2,
      moving: false,
      time: t,
      equipped: p.equipped,
      dye: p.dye,
      weaponTier: p.weaponTier,
      attackSwingTimer: this.previewSwingTimer,
      attackSwingDir: 1,
      parryTimer: 0,
      parryRiposteTimer: 0,
      hurtFlash: 0,
      invulnTimer: 0,
      dashTimer: 0,
      solarBladesTimer: 0,
      solarBladesAngle: t * 3,
      solarBladeCount: 3,
      scarf,
      scarfB,
      scale: 2.35,
    });

    // Ambient floating stardust motes tinted with active armor dye
    for (let i = 0; i < 8; i++) {
      const mx = 22 + ((i * 37 + t * 18) % (w / zoom - 44));
      const my = 20 + ((i * 53 + Math.sin(t * 2 + i) * 14) % (h / zoom - 40));
      ctx.fillStyle = i % 2 === 0 ? dye.scarfA : dye.scarfB;
      ctx.globalAlpha = 0.4 + Math.sin(t * 4 + i) * 0.3;
      ctx.beginPath();
      ctx.arc(mx, my, 1.1, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  public renderOverlay(force = false, preSnap?: GameSnapshot): void {
    const snap = preSnap ?? this.engine.getSnapshot();
    const p = this.engine.player;
    const sig = [
      snap.mode,
      snap.paused,
      snap.difficulty,
      snap.activeCutscene?.id ?? '',
      this.cutsceneSlideIdx,
      this.armoryOpen,
      this.armorySlotTab,
      this.skillTreeOpen,
      this.skillTreeTab,
      this.chroniclesOpen,
      this.titleBlessingsOpen,
      snap.pendingModal?.title ?? '',
      snap.pendingModal?.options.map((o) => `${o.id}:${o.sold ? 1 : 0}`).join(',') ?? '',
      p.gold,
      p.dye,
      Object.values(p.equipped).join(','),
      p.ownedGear.length,
      p.skillPoints,
      Object.values(p.unlockedSkills).join(','),
      Object.keys(p.evolutions).length,
      Object.values(p.passives).join(','),
      this.engine.meta.shards,
      Object.values(this.engine.meta.blessings).join(','),
    ].join('|');

    if (!force && sig === this.lastOverlaySignature) return;
    this.lastOverlaySignature = sig;

    if (snap.activeCutscene) {
      this.renderCutscene(snap.activeCutscene);
      return;
    }

    if (this.chroniclesOpen) {
      this.renderChroniclesModal();
      return;
    }

    if (snap.mode === 'title') {
      this.renderTitleScreen();
      return;
    }

    if (snap.mode === 'gameover') {
      this.renderGameOver(snap);
      return;
    }

    if (snap.pendingModal) {
      this.renderChoiceModal(snap);
      return;
    }

    if (this.armoryOpen) {
      this.renderArmoryModal();
      return;
    }

    if (this.skillTreeOpen) {
      this.renderSkillTreeModal();
      return;
    }

    if (snap.paused) {
      this.renderPauseModal(snap);
      return;
    }

    this.overlayLayer.innerHTML = '';
  }

  private renderCutscene(cs: CutsceneScript): void {
    const idx = Math.max(0, Math.min(cs.slides.length - 1, this.cutsceneSlideIdx));
    const slide = cs.slides[idx];
    const isLast = idx >= cs.slides.length - 1;
    const showChoices = isLast && !this.cutsceneReplayOnly && !!cs.choices?.length;

    const choicesHtml = showChoices
      ? `<div class="cutscene-choices">${cs.choices!
          .map(
            (c, cIdx) => `
              <button class="cutscene-choice-btn" data-cs-choice="${cIdx}" style="border-left-color:${c.color}">
                <div class="cs-choice-lbl" style="color:${c.color}">${escapeHtml(c.label)}</div>
                <div class="cs-choice-sub">${escapeHtml(c.sublabel)}</div>
              </button>
            `
          )
          .join('')}</div>`
      : '';

    this.overlayLayer.innerHTML = `
      <div class="cutscene-screen">
        <div class="cutscene-bg-wrap">
          <img class="cutscene-art pan-${slide.panMode}" src="${slide.art}" alt="${escapeHtml(cs.title)}" />
          <div class="cutscene-vignette"></div>
        </div>
        <div class="cutscene-topbar">
          <div>
            <div class="cutscene-chapter">${escapeHtml(cs.chapterTag)}</div>
            <div class="cutscene-title">${escapeHtml(cs.title)}</div>
          </div>
          <button class="btn-secondary" id="btn-cs-skip">${this.cutsceneReplayOnly ? 'CLOSE [ESC]' : isLast ? 'SKIP [ESC]' : 'SKIP TO CHOICE [ESC]'}</button>
        </div>
        <div class="cutscene-dialogue-panel">
          <div class="cutscene-speaker-row">
            <span class="cutscene-speaker" style="color:${slide.speakerColor}">${escapeHtml(slide.speaker)}</span>
            <span class="cutscene-speaker-title">· ${escapeHtml(slide.speakerTitle)}</span>
          </div>
          <div class="cutscene-text">${escapeHtml(slide.text)}</div>
          ${choicesHtml}
          <div class="cutscene-footer">
            <span class="meta-pill" style="font-size:10px;color:var(--text-dim)">SCENE ${idx + 1} / ${cs.slides.length}</span>
            ${
              showChoices
                ? '<span style="font-family:var(--mono);font-size:10px;color:var(--gold)">CHOOSE YOUR PATH ABOVE TO BEGIN</span>'
                : `<button class="btn-primary" id="btn-cs-next">${isLast ? (this.cutsceneReplayOnly ? 'RETURN TO CHRONICLES' : 'CONTINUE [SPACE]') : 'CONTINUE [SPACE]'}</button>`
            }
          </div>
        </div>
      </div>
    `;

    this.overlayLayer.querySelector('#btn-cs-skip')!.addEventListener('click', () => this.skipCutscene());
    const nextBtn = this.overlayLayer.querySelector('#btn-cs-next');
    if (nextBtn) {
      nextBtn.addEventListener('click', () => this.advanceCutscene());
    }
    this.overlayLayer.querySelectorAll<HTMLElement>('[data-cs-choice]').forEach((el) => {
      el.addEventListener('click', () => {
        const c = cs.choices![Number(el.dataset.csChoice)];
        if (c) {
          this.engine.resolveCutsceneChoice(c);
          this.renderOverlay(true);
        }
      });
    });
  }

  private renderTitleScreen(): void {
    const meta = this.engine.meta;
    if (this.titleBlessingsOpen) {
      const cards = META_BLESSINGS.map((b) => {
        const rank = meta.blessings[b.id];
        const maxed = rank >= b.maxRank;
        const cost = b.baseCost * (rank + 1);
        const canBuy = !maxed && meta.shards >= cost;
        return `
          <div class="skill-tree-card">
            <div class="evo-name-row">
              <span style="color:var(--gold)">${escapeHtml(b.name)}</span>
              <span style="color:var(--cyan)">RANK ${rank}/${b.maxRank}</span>
            </div>
            <div class="evo-desc">${escapeHtml(b.desc)}</div>
            <button class="evo-btn ${maxed ? 'owned' : ''}" data-buy-blessing="${b.id}" ${canBuy ? '' : 'disabled'}>
              <div class="evo-name-row">
                <span>${maxed ? 'MAXED OUT' : 'UPGRADE BLESSING'}</span>
                <span style="color:${canBuy ? '#38e8ff' : '#94a3b8'}">${maxed ? '✓' : `✦ ${cost}`}</span>
              </div>
            </button>
          </div>
        `;
      }).join('');

      this.overlayLayer.innerHTML = `
        <div class="overlay-screen">
          <div class="modal-card">
            <div class="modal-header">
              <div>
                <h2 class="modal-title">ASTRAL SANCTUARY · PERMANENT BLESSINGS</h2>
                <div class="modal-sub">Spend Astral Shards earned from chambers, bosses & high torment runs to permanently empower Kaelen</div>
              </div>
              <div style="display:flex;align-items:center;gap:10px;">
                <span class="meta-pill" style="color:var(--cyan);font-weight:800">✦ ${meta.shards} SHARDS</span>
                <button class="btn-secondary" id="btn-close-blessings">BACK</button>
              </div>
            </div>
            <div class="modal-body">
              <div class="evo-grid">${cards}</div>
            </div>
          </div>
        </div>
      `;

      this.overlayLayer.querySelector('#btn-close-blessings')!.addEventListener('click', () => {
        this.titleBlessingsOpen = false;
        sound.play('click');
        this.renderOverlay(true);
      });
      this.overlayLayer.querySelectorAll<HTMLElement>('[data-buy-blessing]').forEach((el) => {
        el.addEventListener('click', () => {
          sound.unlock();
          this.engine.buyMetaBlessing(el.dataset.buyBlessing as MetaBlessingDef['id']);
          this.renderOverlay(true);
        });
      });
      return;
    }

    const activeDiff = DIFFICULTY_MAP[this.engine.difficulty];
    const diffPills = DIFFICULTIES.map(
      (d) => `
        <button class="diff-pill ${d.id === this.engine.difficulty ? 'active' : ''}" data-diff="${d.id}" style="border-color:${
          d.id === this.engine.difficulty ? d.color : '#2b4061'
        };color:${d.id === this.engine.difficulty ? d.color : 'var(--text-dim)'}">
          ${d.name}
        </button>
      `
    ).join('');

    this.overlayLayer.innerHTML = `
      <div class="overlay-screen title-screen" style="background-image:url('${PROLOGUE_ART}')">
        <div class="title-scrim"></div>
        <div class="title-content">
          <div class="title-top-meta">
            <div class="meta-pill">BEST FLOOR ${meta.bestFloor} · HIGH SCORE ${meta.bestScore}</div>
            <div class="meta-pill" style="color:var(--cyan)">✦ ${meta.shards} ASTRAL SHARDS · ${meta.bossesSlain} WARDENS SLAIN</div>
          </div>
          <div class="title-hero">
            <div class="title-kicker">DARK-FANTASY ACTION ROLEPLAYING CHRONICLE</div>
            <h1 class="title-logo">CHRONOBLADE: ASTRAL RIFT</h1>
            <div class="title-sub">Custom Armoury & Live Gear · Illustrated Lore Cutscenes · Awakened Arcane Arts · Boss Poise & Parries</div>
            <div class="diff-row">${diffPills}</div>
            <div class="diff-desc-line" style="color:${activeDiff.color}">${escapeHtml(activeDiff.desc)}</div>
            <div class="title-cta-row">
              <button class="btn-primary" id="btn-start-run">BEGIN CHRONICLE</button>
              <button class="btn-secondary" id="btn-open-blessings">ASTRAL SANCTUARY (✦${meta.shards})</button>
              <button class="btn-secondary" id="btn-open-lore">CHRONICLES (LORE)</button>
            </div>
          </div>
          <div class="title-controls">
            WASD Move · LMB/J Slash Combo · RMB/K Perfect Parry · SPACE Dash · H Crimson Flask · 1–6 Arcane Skills · I Custom Armoury · T Skill Tree · L Chronicles
          </div>
        </div>
      </div>
    `;

    this.overlayLayer.querySelector('#btn-start-run')!.addEventListener('click', () => {
      sound.unlock();
      this.engine.startNewRun(false);
      this.renderOverlay(true);
    });
    this.overlayLayer.querySelector('#btn-open-blessings')!.addEventListener('click', () => {
      sound.unlock();
      sound.play('click');
      this.titleBlessingsOpen = true;
      this.renderOverlay(true);
    });
    this.overlayLayer.querySelector('#btn-open-lore')!.addEventListener('click', () => {
      sound.unlock();
      this.toggleChronicles();
    });
    this.overlayLayer.querySelectorAll<HTMLElement>('[data-diff]').forEach((el) => {
      el.addEventListener('click', () => {
        sound.unlock();
        sound.play('click');
        this.engine.setDifficulty(el.dataset.diff as DifficultyId);
        this.renderOverlay(true);
      });
    });
  }

  private renderArmoryModal(): void {
    const p = this.engine.player;
    const gs = this.engine.getGearStats();
    const originDef = p.origin ? ORIGINS.find((o) => o.id === p.origin) : null;

    const slotTabs = (['weapon', 'helm', 'armor', 'cloak'] as GearSlot[])
      .map(
        (slot) => `
          <button class="tab-btn ${this.armorySlotTab === slot ? 'active' : ''}" data-armory-slot="${slot}">
            ${SLOT_LABELS[slot]}
          </button>
        `
      )
      .join('');

    const dyeSwatches = ARMOR_DYES.map(
      (d) => `
        <button
          class="dye-swatch ${p.dye === d.id ? 'active' : ''}"
          data-dye="${d.id}"
          title="${escapeHtml(d.name)} Scarf & Blade Trim"
          style="background:linear-gradient(135deg, ${d.scarfA} 0%, ${d.scarfB} 100%)"
        ></button>
      `
    ).join('');

    const items = GEAR_CATALOG.filter((item) => item.slot === this.armorySlotTab);
    const gearCards = items
      .map((item) => {
        const owned = p.ownedGear.includes(item.id);
        const equipped = p.equipped[item.slot] === item.id;
        const canBuy = !owned && p.gold >= item.costGold;
        const rarityCol = RARITY_COLOR[item.rarity];
        return `
          <div class="gear-card ${equipped ? 'equipped' : ''}">
            <div>
              <div class="evo-name-row">
                <span style="color:${rarityCol};font-size:12px">${escapeHtml(item.name)}</span>
                <span style="color:${rarityCol};font-size:9px;letter-spacing:0.08em">${item.rarity.toUpperCase()}</span>
              </div>
              <div class="evo-desc" style="margin-top:4px">${escapeHtml(item.desc)}</div>
              <div class="gear-lore" style="margin-top:5px">"${escapeHtml(item.lore)}"</div>
            </div>
            ${
              equipped
                ? `<button class="evo-btn owned" disabled><div class="evo-name-row"><span style="color:#4ade80">✓ EQUIPPED</span><span>ACTIVE</span></div></button>`
                : owned
                  ? `<button class="evo-btn" data-equip-gear="${item.id}"><div class="evo-name-row"><span style="color:var(--cyan)">EQUIP GEAR</span><span>OWNED</span></div></button>`
                  : `<button class="evo-btn" data-buy-gear="${item.id}" ${canBuy ? '' : 'disabled'}><div class="evo-name-row"><span style="color:${canBuy ? 'var(--gold)' : '#94a3b8'}">FORGE & EQUIP</span><span style="color:#facc15">${item.costGold}g</span></div></button>`
            }
          </div>
        `;
      })
      .join('');

    const totalBladeDmg = Math.round(this.engine.getSwordDamage());
    const skillPct = Math.round(this.engine.getSkillPower() * 100);
    const drPct = Math.round(Math.min(0.45, gs.damageReduce) * 100);
    const critPct = Math.round(this.engine.getCritChance() * 100);
    const cdrPct = Math.round((this.engine.getCooldownScale() - 1) * 100);
    const spdPct = Math.round(gs.moveSpeed * 100);

    this.overlayLayer.innerHTML = `
      <div class="overlay-screen">
        <div class="modal-card">
          <div class="modal-header">
            <div>
              <h2 class="modal-title">KAELEN’S CUSTOM ARMOURY & FORGE</h2>
              <div class="modal-sub">Every weapon, helm, cuirass, cloak & scarf dye visibly updates Kaelen live in-game${originDef ? ` · ${escapeHtml(originDef.name)}` : ''}</div>
            </div>
            <div style="display:flex;align-items:center;gap:10px">
              <span class="meta-pill" style="color:#facc15;font-weight:800">${p.gold} GOLD</span>
              <button class="btn-secondary" id="btn-close-armory">RESUME [I]</button>
            </div>
          </div>
          <div class="tab-row">${slotTabs}</div>
          <div class="modal-body">
            <div class="armory-layout">
              <div class="armory-preview-col">
                <canvas id="armory-preview-canvas" width="440" height="440" title="Click to preview weapon strike animation"></canvas>
                <div style="font-family:var(--mono);font-size:9px;color:var(--text-dim)">CLICK KAELEN TO TEST BLADE STRIKE</div>
                <div style="font-family:var(--mono);font-size:9px;color:var(--gold);letter-spacing:0.08em;margin-top:2px">ASTRAL SCARF & TRIM DYE</div>
                <div class="dye-row">${dyeSwatches}</div>
                <div class="armory-stats-grid">
                  <div class="armory-stat-pill"><span>BLADE DMG</span><span style="color:#fb923c">${totalBladeDmg}</span></div>
                  <div class="armory-stat-pill"><span>SKILL PWR</span><span style="color:#38e8ff">${skillPct}%</span></div>
                  <div class="armory-stat-pill"><span>MAX HP</span><span style="color:#4ade80">${p.maxHp}</span></div>
                  <div class="armory-stat-pill"><span>ARMOR DR</span><span style="color:#facc15">${drPct}%</span></div>
                  <div class="armory-stat-pill"><span>CRIT RATE</span><span style="color:#fb7185">${critPct}%</span></div>
                  <div class="armory-stat-pill"><span>HASTE/CDR</span><span style="color:#2dd4bf">+${cdrPct}%</span></div>
                  <div class="armory-stat-pill"><span>SWIFTNESS</span><span style="color:#a7f3d0">+${spdPct}%</span></div>
                  <div class="armory-stat-pill"><span>WARD SHLD</span><span style="color:#67e8f9">+${gs.roomShield}</span></div>
                </div>
              </div>
              <div class="gear-list">${gearCards}</div>
            </div>
          </div>
        </div>
      </div>
    `;

    this.overlayLayer.querySelector('#btn-close-armory')!.addEventListener('click', () => this.toggleArmory());
    const previewCanvas = this.overlayLayer.querySelector('#armory-preview-canvas');
    if (previewCanvas) {
      previewCanvas.addEventListener('click', () => {
        sound.unlock();
        sound.play('slash2');
        this.previewSwingTimer = 0.24;
      });
    }
    this.overlayLayer.querySelectorAll<HTMLElement>('[data-armory-slot]').forEach((el) => {
      el.addEventListener('click', () => {
        this.armorySlotTab = el.dataset.armorySlot as GearSlot;
        sound.play('click');
        this.renderOverlay(true);
      });
    });
    this.overlayLayer.querySelectorAll<HTMLElement>('[data-dye]').forEach((el) => {
      el.addEventListener('click', () => {
        this.engine.setDye(el.dataset.dye as DyeId);
        this.renderOverlay(true);
      });
    });
    this.overlayLayer.querySelectorAll<HTMLElement>('[data-equip-gear]').forEach((el) => {
      el.addEventListener('click', () => {
        this.engine.equipGear(el.dataset.equipGear!);
        this.previewSwingTimer = 0.2;
        this.renderOverlay(true);
      });
    });
    this.overlayLayer.querySelectorAll<HTMLElement>('[data-buy-gear]').forEach((el) => {
      el.addEventListener('click', () => {
        this.engine.buyGear(el.dataset.buyGear!);
        this.previewSwingTimer = 0.24;
        this.renderOverlay(true);
      });
    });

    this.renderArmoryPreview();
  }

  private renderChroniclesModal(): void {
    const chapters = CHRONICLE_CHAPTERS.map((ch) => {
      const csId = CHAPTER_CUTSCENE_MAP[ch.id];
      const seen = this.engine.meta.cutscenesSeen.includes(csId);
      return `
        <div class="chronicle-card">
          <img class="chronicle-img" src="${ch.art}" alt="${escapeHtml(ch.title)}" />
          <div class="chronicle-body">
            <div class="evo-name-row">
              <span style="color:var(--cyan)">${escapeHtml(ch.act)}</span>
              <span style="color:${seen ? '#4ade80' : 'var(--text-dim)'}">${seen ? 'WITNESSED' : 'ARCHIVE'}</span>
            </div>
            <div style="font-family:var(--display);font-size:15px;font-weight:700;color:var(--gold-light)">${escapeHtml(ch.title)}</div>
            <div class="evo-desc" style="line-height:1.45">${escapeHtml(ch.body)}</div>
            <div style="display:flex;justify-content:space-between;align-items:center;margin-top:4px">
              <span style="font-family:var(--mono);font-size:9px;color:var(--text-dim)">${escapeHtml(ch.unlockHint)}</span>
              <button class="hud-btn armory-btn" data-replay-cs="${csId}">REPLAY CUTSCENE</button>
            </div>
          </div>
        </div>
      `;
    }).join('');

    this.overlayLayer.innerHTML = `
      <div class="overlay-screen">
        <div class="modal-card">
          <div class="modal-header">
            <div>
              <h2 class="modal-title">CHRONICLES OF THE ASTRAL RIFT</h2>
              <div class="modal-sub">Backstory of Veyra, Kaelen’s Oath, the Three Great Wardens & Replayable Story Cutscenes</div>
            </div>
            <button class="btn-secondary" id="btn-close-lore">CLOSE [L]</button>
          </div>
          <div class="modal-body">
            <div class="chronicle-grid">${chapters}</div>
          </div>
        </div>
      </div>
    `;

    this.overlayLayer.querySelector('#btn-close-lore')!.addEventListener('click', () => this.toggleChronicles());
    this.overlayLayer.querySelectorAll<HTMLElement>('[data-replay-cs]').forEach((el) => {
      el.addEventListener('click', () => {
        sound.unlock();
        const csId = el.dataset.replayCs as CutsceneScript['id'];
        this.cutsceneReplayOnly = true;
        this.cutsceneSlideIdx = 0;
        this.engine.playCutscene(csId);
        this.renderOverlay(true);
      });
    });
  }

  private renderSkillTreeModal(): void {
    const p = this.engine.player;
    let bodyHtml = '';

    if (this.skillTreeTab === 'evolutions') {
      bodyHtml = `<div class="evo-grid">${SKILLS.map((sk) => {
        const awakened = !!p.unlockedSkills[sk.id];
        const evoBtns = sk.evolutions
          .map((ev) => {
            const owned = !!p.evolutions[ev.id];
            const canUnlock = awakened && !owned && p.skillPoints >= ev.cost;
            return `
              <button class="evo-btn ${owned ? 'owned' : ''}" data-unlock-evo="${ev.id}" ${canUnlock ? '' : 'disabled'}>
                <div class="evo-name-row">
                  <span style="color:${owned ? '#4ade80' : awakened ? sk.color : '#64748b'}">${escapeHtml(ev.name)}</span>
                  <span>${owned ? 'UNLOCKED' : awakened ? `${ev.cost} SP` : 'SEALED'}</span>
                </div>
                <div class="evo-desc">${escapeHtml(ev.desc)}</div>
              </button>
            `;
          })
          .join('');
        return `
          <div class="skill-tree-card" style="opacity:${awakened ? 1 : 0.65}">
            <div class="stc-head">
              <img class="stc-icon" src="${getSkillIconUri(sk.id)}" alt="${escapeHtml(sk.name)}" />
              <div>
                <div class="stc-name" style="color:${sk.color}">${escapeHtml(sk.name)} [${sk.hotkey}/${sk.altKey}]</div>
                <div class="stc-meta">${awakened ? `${sk.manaCost} MP · ${sk.cooldown}s CD` : '🔒 SEALED — Awaken at Grimoire or Bazaar'}</div>
              </div>
            </div>
            ${evoBtns}
          </div>
        `;
      }).join('')}</div>`;
    } else if (this.skillTreeTab === 'passives') {
      bodyHtml = `<div class="evo-grid">${PASSIVES.map((pv) => {
        const rank = p.passives[pv.id];
        const maxed = rank >= pv.maxRank;
        const canUp = !maxed && p.skillPoints >= 1;
        return `
          <div class="skill-tree-card">
            <div class="evo-name-row">
              <span style="color:${pv.color};font-size:13px">${escapeHtml(pv.name)}</span>
              <span style="color:var(--gold)">RANK ${rank}/${pv.maxRank}</span>
            </div>
            <div class="evo-desc">${escapeHtml(pv.desc)}</div>
            <button class="evo-btn ${maxed ? 'owned' : ''}" data-up-passive="${pv.id}" ${canUp ? '' : 'disabled'}>
              <div class="evo-name-row">
                <span>${maxed ? 'MASTERED' : 'UPGRADE PASSIVE'}</span>
                <span>${maxed ? '✓' : '1 SP'}</span>
              </div>
            </button>
          </div>
        `;
      }).join('')}</div>`;
    } else {
      const fusionCards = FUSIONS.map(
        (f) => `
          <div class="fusion-codex-card" style="border-left-color:${f.color}">
            <div class="evo-name-row">
              <span style="color:${f.color}">${escapeHtml(f.name)}</span>
              <span style="color:var(--text-dim)">${f.pair[0].toUpperCase()} + ${f.pair[1].toUpperCase()}</span>
            </div>
            <div class="evo-desc">${escapeHtml(f.desc)}</div>
          </div>
        `
      ).join('');
      const relicList =
        p.relics.length === 0
          ? '<div class="evo-desc">No Relics equipped yet. Clear Relic Vaults, Elite Rifts, or Bosses to draft Relics!</div>'
          : `<div class="evo-grid">${p.relics
              .map((rid) => {
                const r = RELICS.find((x) => x.id === rid);
                if (!r) return '';
                return `<div class="skill-tree-card"><div class="evo-name-row"><span style="color:${r.color}">${escapeHtml(r.name)}</span><span>${r.rarity.toUpperCase()}</span></div><div class="evo-desc">${escapeHtml(r.desc)}</div></div>`;
              })
              .join('')}</div>`;
      const pactList =
        p.pacts.length === 0
          ? ''
          : `
            <div style="font-family:var(--mono);font-size:11px;color:#fb7185;margin:14px 0 8px;font-weight:800">CURSED PACTS SEALED (${p.pacts.length})</div>
            <div class="evo-grid">${p.pacts
              .map((pid) => {
                const c = CURSED_PACTS.find((x) => x.id === pid);
                if (!c) return '';
                return `<div class="skill-tree-card" style="border-color:${c.color}"><div class="evo-name-row"><span style="color:${c.color}">☠ ${escapeHtml(c.name)}</span></div><div class="evo-desc" style="color:#4ade80">+ ${escapeHtml(c.boon)}</div><div class="evo-desc" style="color:#fb7185">- ${escapeHtml(c.curse)}</div></div>`;
              })
              .join('')}</div>
          `;
      bodyHtml = `
        <div style="font-family:var(--mono);font-size:11px;color:var(--gold);margin-bottom:8px;font-weight:800">SPELLWEAVING FUSION COMBOS (CHAIN OR OVERLAP SKILLS)</div>
        <div class="evo-grid" style="margin-bottom:14px">${fusionCards}</div>
        <div style="font-family:var(--mono);font-size:11px;color:var(--cyan);margin-bottom:8px;font-weight:800">EQUIPPED RELICS (${p.relics.length})</div>
        ${relicList}
        ${pactList}
      `;
    }

    this.overlayLayer.innerHTML = `
      <div class="overlay-screen">
        <div class="modal-card">
          <div class="modal-header">
            <div>
              <h2 class="modal-title">ASTRAL SKILL MASTERY & EVOLUTIONS</h2>
              <div class="modal-sub">Game paused · Evolve awakened arcane skills or master passive stances</div>
            </div>
            <div style="display:flex;align-items:center;gap:10px">
              <span class="meta-pill" style="color:var(--gold);font-weight:800">SKILL POINTS: ${p.skillPoints}</span>
              <button class="btn-secondary" id="btn-close-tree">RESUME [T]</button>
            </div>
          </div>
          <div class="tab-row">
            <button class="tab-btn ${this.skillTreeTab === 'evolutions' ? 'active' : ''}" data-tab="evolutions">SKILL EVOLUTIONS (18)</button>
            <button class="tab-btn ${this.skillTreeTab === 'passives' ? 'active' : ''}" data-tab="passives">PASSIVE MASTERIES (4)</button>
            <button class="tab-btn ${this.skillTreeTab === 'codex' ? 'active' : ''}" data-tab="codex">FUSIONS, RELICS & PACTS</button>
          </div>
          <div class="modal-body">${bodyHtml}</div>
        </div>
      </div>
    `;

    this.overlayLayer.querySelector('#btn-close-tree')!.addEventListener('click', () => this.toggleSkillTree());
    this.overlayLayer.querySelectorAll<HTMLElement>('[data-tab]').forEach((el) => {
      el.addEventListener('click', () => {
        this.skillTreeTab = el.dataset.tab as 'evolutions' | 'passives' | 'codex';
        sound.play('click');
        this.renderOverlay(true);
      });
    });
    this.overlayLayer.querySelectorAll<HTMLElement>('[data-unlock-evo]').forEach((el) => {
      el.addEventListener('click', () => {
        this.engine.unlockEvolution(el.dataset.unlockEvo!);
        this.renderOverlay(true);
      });
    });
    this.overlayLayer.querySelectorAll<HTMLElement>('[data-up-passive]').forEach((el) => {
      el.addEventListener('click', () => {
        this.engine.upgradePassive(el.dataset.upPassive as PassiveId);
        this.renderOverlay(true);
      });
    });
  }

  private renderChoiceModal(snap: GameSnapshot): void {
    const modal = snap.pendingModal!;
    const gold = this.engine.player.gold;
    const cards = modal.options
      .map((opt, idx) => {
        const unaffordable = typeof opt.costGold === 'number' && opt.costGold > gold;
        const disabled = !!opt.sold || unaffordable;
        const footer = opt.sold
          ? `<span style="color:#4ade80">✓ PURCHASED</span>`
          : typeof opt.costGold === 'number'
            ? `<span style="color:${unaffordable ? '#fb7185' : '#facc15'}">[${idx + 1}] ${unaffordable ? `NEED ${opt.costGold}g` : `BUY FOR ${opt.costGold}g`}</span>`
            : `<span style="color:var(--gold)">[${idx + 1}] SELECT</span>`;
        return `
          <button class="choice-card ${opt.sold ? 'sold' : ''}" data-choice-idx="${idx}" style="border-top:3px solid ${opt.color}" ${disabled ? 'disabled' : ''}>
            <div>
              <span class="choice-tag" style="color:${opt.color}">${escapeHtml(opt.tag)}</span>
              <div class="choice-title" style="color:${opt.color}">${escapeHtml(opt.title)}</div>
              <div class="choice-desc">${escapeHtml(opt.subtitle)}</div>
            </div>
            <div style="font-family:var(--mono);font-size:10px;font-weight:800">${footer}</div>
          </button>
        `;
      })
      .join('');

    this.overlayLayer.innerHTML = `
      <div class="overlay-screen">
        <div class="modal-card">
          <div class="modal-header">
            <div>
              <h2 class="modal-title">${escapeHtml(modal.title)}</h2>
              <div class="modal-sub">${escapeHtml(modal.subtitle)}</div>
            </div>
            <div style="display:flex;align-items:center;gap:10px">
              ${modal.isMerchant ? `<span class="meta-pill" style="color:#facc15;font-weight:800">${gold} GOLD</span>` : ''}
              ${modal.canClose ? `<button class="btn-secondary" id="btn-close-choice">${modal.isMerchant ? 'LEAVE BAZAAR [ESC]' : 'CLOSE [ESC]'}</button>` : ''}
            </div>
          </div>
          <div class="modal-body">
            <div class="choice-grid">${cards}</div>
          </div>
        </div>
      </div>
    `;

    const closeBtn = this.overlayLayer.querySelector('#btn-close-choice');
    if (closeBtn) {
      closeBtn.addEventListener('click', () => {
        sound.play('click');
        this.engine.closePendingModal();
        this.renderOverlay(true);
      });
    }

    this.overlayLayer.querySelectorAll<HTMLElement>('[data-choice-idx]').forEach((el) => {
      el.addEventListener('click', () => {
        const opt = modal.options[Number(el.dataset.choiceIdx)];
        if (opt && !opt.sold) {
          opt.apply();
          this.renderOverlay(true);
        }
      });
    });
  }

  private renderPauseModal(snap: GameSnapshot): void {
    const diffDef = DIFFICULTY_MAP[snap.difficulty];
    this.overlayLayer.innerHTML = `
      <div class="overlay-screen">
        <div class="modal-card" style="max-width:520px">
          <div class="modal-header">
            <div>
              <h2 class="modal-title">CHRONICLE PAUSED</h2>
              <div class="modal-sub">Floor ${snap.floor} · ${escapeHtml(snap.biome.name)} · ${diffDef.name}</div>
            </div>
          </div>
          <div class="modal-body" style="display:flex;flex-direction:column;gap:9px">
            <button class="btn-primary" id="btn-pause-resume">RESUME BATTLE [ESC]</button>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
              <button class="btn-secondary" id="btn-pause-armory">CUSTOM ARMOURY [I]</button>
              <button class="btn-secondary" id="btn-pause-skills">SKILL MASTERY [T]</button>
            </div>
            <button class="btn-secondary" id="btn-pause-lore">CHRONICLES & CUTSCENES [L]</button>
            <button class="btn-secondary" id="btn-pause-restart">RESTART CHRONICLE</button>
            <button class="btn-secondary" id="btn-pause-title" style="color:#cbd5e1;border-color:#475569">RETURN TO TITLE</button>
          </div>
        </div>
      </div>
    `;

    this.overlayLayer.querySelector('#btn-pause-resume')!.addEventListener('click', () => this.togglePause());
    this.overlayLayer.querySelector('#btn-pause-armory')!.addEventListener('click', () => {
      this.engine.paused = false;
      this.toggleArmory();
    });
    this.overlayLayer.querySelector('#btn-pause-skills')!.addEventListener('click', () => {
      this.engine.paused = false;
      this.toggleSkillTree();
    });
    this.overlayLayer.querySelector('#btn-pause-lore')!.addEventListener('click', () => {
      this.engine.paused = false;
      this.toggleChronicles();
    });
    this.overlayLayer.querySelector('#btn-pause-restart')!.addEventListener('click', () => {
      this.engine.startNewRun(false);
      this.renderOverlay(true);
    });
    this.overlayLayer.querySelector('#btn-pause-title')!.addEventListener('click', () => {
      this.engine.mode = 'title';
      this.engine.paused = false;
      sound.setBossMode(false);
      this.renderOverlay(true);
    });
  }

  private renderGameOver(snap: GameSnapshot): void {
    const mins = Math.floor(snap.elapsedSec / 60);
    const secs = Math.floor(snap.elapsedSec % 60);
    const diffDef = DIFFICULTY_MAP[snap.difficulty];
    this.overlayLayer.innerHTML = `
      <div class="overlay-screen">
        <div class="modal-card" style="max-width:600px">
          <div class="modal-header">
            <div>
              <h2 class="modal-title" style="color:#fb7185">TIMELINE SEVERED</h2>
              <div class="modal-sub">Fallen on Floor ${snap.floor} · ${escapeHtml(snap.biome.name)} · ${diffDef.name}</div>
            </div>
            <span class="meta-pill" style="color:var(--cyan);font-weight:800">+✦${snap.shardsEarnedThisRun} SHARDS</span>
          </div>
          <div class="modal-body">
            <div class="stats-summary-grid">
              <div class="stat-tile"><div class="stat-tile-val">${snap.score}</div><div class="stat-tile-lbl">FINAL SCORE</div></div>
              <div class="stat-tile"><div class="stat-tile-val">${snap.floor}-${snap.roomIndex}</div><div class="stat-tile-lbl">DEEPEST RIFT</div></div>
              <div class="stat-tile"><div class="stat-tile-val">${snap.kills}</div><div class="stat-tile-lbl">FOES SLAIN</div></div>
              <div class="stat-tile"><div class="stat-tile-val">${snap.fusionsCount}</div><div class="stat-tile-lbl">FUSIONS</div></div>
              <div class="stat-tile"><div class="stat-tile-val">${snap.parriesCount}</div><div class="stat-tile-lbl">PARRIES</div></div>
              <div class="stat-tile"><div class="stat-tile-val">${mins}:${secs.toString().padStart(2, '0')}</div><div class="stat-tile-lbl">SURVIVED</div></div>
            </div>
            <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap">
              <button class="btn-primary" id="btn-go-retry">REFORGE TIMELINE</button>
              <button class="btn-secondary" id="btn-go-blessings">ASTRAL SANCTUARY (✦${this.engine.meta.shards})</button>
              <button class="btn-secondary" id="btn-go-title">TITLE SCREEN</button>
            </div>
          </div>
        </div>
      </div>
    `;

    this.overlayLayer.querySelector('#btn-go-retry')!.addEventListener('click', () => {
      sound.unlock();
      this.engine.startNewRun(false);
      this.renderOverlay(true);
    });
    this.overlayLayer.querySelector('#btn-go-blessings')!.addEventListener('click', () => {
      this.engine.mode = 'title';
      this.titleBlessingsOpen = true;
      this.renderOverlay(true);
    });
    this.overlayLayer.querySelector('#btn-go-title')!.addEventListener('click', () => {
      this.engine.mode = 'title';
      this.titleBlessingsOpen = false;
      this.renderOverlay(true);
    });
  }
}
