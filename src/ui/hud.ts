import { ACT1_ART, ACT2_ART, ACT3_ART, PROLOGUE_ART } from '../assets/storyArt';
import {
  ARMOR_DYES,
  GEAR_CATALOG,
  GEAR_MAP,
  GEAR_RESONANCES,
  MASTERY_XP_THRESHOLDS,
  MAX_MASTERY_RANK,
  ORIGINS,
  RARITY_COLOR,
  getHoneGoldCost,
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
import { getFlaskIconUri, getSkillIconUri } from '../game/characterArt';
import type { GameEngine } from '../game/engine';
import { ArmoryViewer3D } from '../game/renderer3d';
import { OPEN_WORLD_H, OPEN_WORLD_REGIONS, OPEN_WORLD_W, type OpenRegionId } from '../game/openWorld';
import { BOSS_POWER_CATALOG, CHRONICLE_CHAPTERS, type BossKindKey, type CutsceneScript } from '../game/story';
import type { DifficultyId, EnemyKind, GameSnapshot, MetaBlessingDef, PassiveId, SkillId } from '../game/types';

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]!));
}

const GEAR_ART_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><defs><linearGradient id="ga" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#fffbeb"/><stop offset="50%" stop-color="#f5b942"/><stop offset="100%" stop-color="#38e8ff"/></linearGradient></defs><circle cx="24" cy="24" r="21" fill="#131624" stroke="#f5b942" stroke-width="2"/><path d="M36 9L17 28l-5-2-3 3 5 5-4 4 2 2 4-4 5 5 3-3-2-5 19-19V9h-5z" fill="url(#ga)" stroke="#fffbeb" stroke-width="1.1"/><path d="M12 16c6-6 18-6 24 0" fill="none" stroke="#38e8ff" stroke-width="2.2" stroke-linecap="round"/></svg>`;
const GEAR_ART_URI = `data:image/svg+xml,${encodeURIComponent(GEAR_ART_SVG)}`;

const BOSS_PORTRAIT_MAP: Partial<Record<EnemyKind, string>> = {
  boss_verdant: ACT1_ART,
  boss_pyroclast: ACT2_ART,
  boss_aeternus: ACT3_ART,
};

const SLOT_LABELS: Record<GearSlot, string> = {
  weapon: 'WEAPONS',
  helm: 'HELMS',
  armor: 'ARMOR',
  cloak: 'CLOAKS',
};

const HIDE_LABELS: Record<GearSlot, string> = {
  helm: 'HELM',
  armor: 'ARMOR',
  cloak: 'CLOAK',
  weapon: 'WPN',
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
  private armory3d = new ArmoryViewer3D();

  public skillTreeOpen = false;
  public armoryOpen = false;
  public chroniclesOpen = false;
  public mapOpen = false;
  public titleBlessingsOpen = false;
  public skillTreeTab: 'evolutions' | 'passives' | 'codex' = 'evolutions';
  public armoryMainTab: 'gear' | 'masteries' | 'resonances' = 'gear';
  public armorySlotTab: GearSlot = 'weapon';
  public touchForced = false;

  private cutsceneSlideIdx = 0;
  private lastCutsceneId: string | null = null;
  private cutsceneReplayOnly = false;
  private previewTime = 0;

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
  private elBossPortrait!: HTMLImageElement;
  private elBossName!: HTMLElement;
  private elBossPhase!: HTMLElement;
  private elBossFill!: HTMLElement;
  private elBossHpText!: HTMLElement;
  private elBossPoiseRow!: HTMLElement;
  private elBossPoiseLbl!: HTMLElement;
  private elBossPoiseFill!: HTMLElement;
  private elBossAbility!: HTMLElement;
  private lastBossPortraitKind = '';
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
  private elMapBtn!: HTMLButtonElement;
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
  private elGearArtBtn!: HTMLButtonElement;
  private elGearArtMana!: HTMLElement;
  private elGearArtCd!: HTMLElement;
  private elGearArtTitle!: HTMLElement;
  private elGearArtDesc!: HTMLElement;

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
        <div style="font-family:var(--mono);font-size:8.8px;color:var(--text-dim);letter-spacing:0.05em" id="hud-origin">THE LAST CHRONOBLADE</div>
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
          <div class="boss-bar-layout">
            <img class="boss-portrait-thumb" id="hud-boss-portrait" src="${ACT1_ART}" alt="Boss Portrait" />
            <div class="boss-bar-main">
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
          </div>
          <div class="boss-ability-callout" id="hud-boss-ability" style="display:none">⚡ SANCTUM TIDAL SLAM</div>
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
          <button class="hud-btn armory-btn" id="btn-armory" title="3D Custom Armoury, Transmog, Honing & Resonances [I]">ARMOURY [I]</button>
          <button class="hud-btn" id="btn-map" title="Open World Map & Fast Travel [M]">MAP [M]</button>
          <button class="hud-btn" id="btn-skills" title="Skill Evolutions & Masteries [T]">SKILLS [T]</button>
          <button class="hud-btn" id="btn-lore" title="Lore Chronicles, Cutscenes & Boss Trials [L]">LORE [L]</button>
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
          <button class="flask-slot" id="btn-flask" title="Crimson Astral Flask [H] — Restore HP + brief invulnerability">
            <span class="flask-key">H</span>
            <img class="flask-icon" src="${getFlaskIconUri()}" alt="Crimson Flask" />
            <span class="flask-count" id="hud-flask-count">2/2</span>
          </button>
          <button class="gear-art-slot" id="btn-gear-art" title="Active Weapon Gear Art [G]">
            <span class="skill-badge" style="background:var(--gold);color:#090e18">ART</span>
            <span class="skill-key">G</span>
            <img class="skill-icon" src="${GEAR_ART_URI}" alt="Gear Art" />
            <span class="skill-mana" id="hud-gear-art-mana">14</span>
            <div class="skill-cd-overlay" id="hud-gear-art-cd" style="display:none"></div>
            <div class="skill-tooltip">
              <div class="tt-title" id="hud-gear-art-title" style="color:var(--gold)">Iaijutsu Gale Cut [G]</div>
              <div class="tt-desc" id="hud-gear-art-desc">Equipped Weapon Signature Art</div>
              <div class="tt-meta">Hone Weapon Mastery in [I] Armoury to unlock Rank 3 & 5 upgrades!</div>
            </div>
          </button>
        </div>
        <div class="controls-micro">WASD Run · SPACE Jump/Glide · SHIFT Sprint/Flurry · Drag/Arrows 360° Cam · LMB Slash · RMB Parry · G Art · X Lock · [M] Map · [I] 3D Armoury</div>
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
    this.elBossPortrait = this.hudLayer.querySelector('#hud-boss-portrait')!;
    this.elBossName = this.hudLayer.querySelector('#hud-boss-name')!;
    this.elBossPhase = this.hudLayer.querySelector('#hud-boss-phase')!;
    this.elBossFill = this.hudLayer.querySelector('#hud-boss-fill')!;
    this.elBossHpText = this.hudLayer.querySelector('#hud-boss-hp')!;
    this.elBossPoiseRow = this.hudLayer.querySelector('#hud-boss-poise-row')!;
    this.elBossPoiseLbl = this.hudLayer.querySelector('#hud-boss-poise-lbl')!;
    this.elBossPoiseFill = this.hudLayer.querySelector('#hud-boss-poise-fill')!;
    this.elBossAbility = this.hudLayer.querySelector('#hud-boss-ability')!;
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
    this.elMapBtn = this.hudLayer.querySelector('#btn-map')!;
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
    this.elGearArtBtn = this.hudLayer.querySelector('#btn-gear-art')!;
    this.elGearArtMana = this.hudLayer.querySelector('#hud-gear-art-mana')!;
    this.elGearArtCd = this.hudLayer.querySelector('#hud-gear-art-cd')!;
    this.elGearArtTitle = this.hudLayer.querySelector('#hud-gear-art-title')!;
    this.elGearArtDesc = this.hudLayer.querySelector('#hud-gear-art-desc')!;

    this.elArmoryBtn.addEventListener('click', () => this.toggleArmory());
    this.elMapBtn.addEventListener('click', () => this.toggleWorldMap());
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
    this.elGearArtBtn.addEventListener('click', (ev) => {
      ev.stopPropagation();
      sound.unlock();
      this.engine.castGearArt();
    });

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
        <button class="touch-btn" id="touch-jump" style="border-color:#38e8ff;color:#67e8f9">GLIDE</button>
        <button class="touch-btn" id="touch-art" style="border-color:#f5b942;color:#fde047">ART</button>
        <button class="touch-btn" id="touch-dash">DODGE</button>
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

    this.touchLayer.querySelector('#touch-jump')!.addEventListener('pointerdown', () => {
      sound.unlock();
      this.engine.triggerJumpOrGlide();
    });
    this.touchLayer.querySelector('#touch-art')!.addEventListener('pointerdown', () => {
      sound.unlock();
      this.engine.castGearArt();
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
      !this.mapOpen &&
      !this.engine.paused &&
      !this.engine.pendingModal &&
      !this.engine.activeCutscene &&
      (coarse || this.touchForced);
    this.touchLayer.classList.toggle('visible', !!show);
  }

  public toggleWorldMap(): void {
    if (this.engine.mode !== 'playing' || this.engine.pendingModal || this.engine.activeCutscene) return;
    this.mapOpen = !this.mapOpen;
    if (this.mapOpen) {
      this.armoryOpen = false;
      this.skillTreeOpen = false;
      this.chroniclesOpen = false;
    }
    this.engine.paused = this.mapOpen;
    sound.play('click');
    this.syncTouchVisibility();
    this.renderOverlay(true);
  }

  public toggleArmory(): void {
    if (this.engine.mode !== 'playing' || this.engine.pendingModal || this.engine.activeCutscene) return;
    this.armoryOpen = !this.armoryOpen;
    if (this.armoryOpen) {
      this.skillTreeOpen = false;
      this.chroniclesOpen = false;
      this.mapOpen = false;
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
      this.mapOpen = false;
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
      this.mapOpen = false;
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
    if (this.armoryOpen || this.skillTreeOpen || this.chroniclesOpen || this.mapOpen) {
      this.armoryOpen = false;
      this.skillTreeOpen = false;
      this.chroniclesOpen = false;
      this.mapOpen = false;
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
      const wRank = eng.getGearMasteryRank(p.equipped.weapon);
      this.elTier.textContent = `${wpn ? wpn.name.split(' ')[0].toUpperCase() : 'BLADE'} R${wRank}`;
      const originDef = p.origin ? ORIGINS.find((o) => o.id === p.origin) : null;
      this.elOrigin.textContent =
        snap.flurryTimer > 0
          ? '⚡ FLURRY RUSH ACTIVE!'
          : originDef
            ? `${originDef.title.toUpperCase()} · ${originDef.name.toUpperCase()}`
            : 'THE LAST CHRONOBLADE';
      this.elOrigin.style.color = snap.flurryTimer > 0 ? '#fde047' : originDef ? originDef.color : 'var(--text-dim)';

      const hpPct = Math.max(0, Math.min(100, (p.hp / p.maxHp) * 100));
      const shPct = Math.max(0, Math.min(100, (p.shield / p.maxHp) * 100));
      this.elHpFill.style.width = `${hpPct}%`;
      this.elShieldFill.style.width = `${shPct}%`;
      this.elHpText.textContent = p.shield > 0 ? `${Math.ceil(p.hp)}/${p.maxHp} (+${Math.ceil(p.shield)})` : `${Math.ceil(p.hp)}/${p.maxHp}`;

      const mpPct = Math.max(0, Math.min(100, (p.mana / p.maxMana) * 100));
      this.elManaFill.style.width = `${mpPct}%`;
      this.elManaText.textContent = `${Math.floor(p.mana)}/${p.maxMana}`;
      this.elXpFill.style.width = `${Math.min(100, (p.xp / p.xpNext) * 100)}%`;

      // Relics, Active Gear Resonances & Cursed Pacts strip
      const activeRes = eng.getActiveResonances();
      const relicSig = `${p.relics.join(',')}|${p.pacts.join(',')}|${activeRes.map((r) => r.id).join(',')}`;
      if (relicSig !== this.lastRelicSig) {
        this.lastRelicSig = relicSig;
        const resHtml = activeRes
          .map(
            (r) =>
              `<span class="relic-pip" style="color:${r.color}" title="RESONANCE · ${escapeHtml(r.name)}: ${escapeHtml(r.desc)}">✦ ${escapeHtml(r.name.split(' ')[0])}</span>`
          )
          .join('');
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
            return `<span class="relic-pip" style="color:${def.color}" title="CURSED PACT · ${escapeHtml(def.name)}">☠ ${escapeHtml(def.name.split(' ')[0])}</span>`;
          })
          .join('');
        this.elRelics.innerHTML = resHtml + relicHtml + pactHtml;
      }

      const diffDef = DIFFICULTY_MAP[snap.difficulty];
      if (snap.openWorld) {
        this.elChamberMain.textContent = `OPEN WORLD · ${snap.wardensSlainWorld}/3 WARDENS SLAIN · ${diffDef.name}`;
        this.elChamberSub.textContent = snap.regionName;
        this.elMapBtn.style.display = 'inline-flex';
        const dotSig = `OW|${snap.regionName}|${snap.wardensSlainWorld}`;
        if (dotSig !== this.lastFloorDotSig) {
          this.lastFloorDotSig = dotSig;
          this.elFloorDots.innerHTML = OPEN_WORLD_REGIONS.map((r) => {
            const slain = r.bossKind ? Boolean(eng.bossesDefeatedInWorld[r.bossKind]) : false;
            const cur = r.id === eng.currentRegionId;
            return `<span class="floor-dot ${slain ? 'done' : cur ? 'current' : ''} ${r.bossKind ? 'boss' : ''}" title="${escapeHtml(r.name)}"></span>`;
          }).join('');
        }
      } else {
        this.elMapBtn.style.display = 'none';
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
            const cls = i < snap.roomIndex ? 'done' : i === snap.roomIndex ? (snap.roomCleared ? 'done' : 'current') : '';
            dots += `<span class="floor-dot ${cls} ${isBoss ? 'boss' : ''}"></span>`;
          }
          this.elFloorDots.innerHTML = dots;
        }
      }

      if (snap.boss) {
        this.elBossWrap.style.display = 'block';
        if (this.lastBossPortraitKind !== snap.boss.kind) {
          this.lastBossPortraitKind = snap.boss.kind;
          this.elBossPortrait.src = BOSS_PORTRAIT_MAP[snap.boss.kind] ?? ACT1_ART;
        }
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

        if (snap.boss.abilityName) {
          this.elBossAbility.style.display = 'flex';
          this.elBossAbility.style.borderColor = snap.boss.abilityColor;
          this.elBossAbility.style.color = snap.boss.abilityColor;
          this.elBossAbility.classList.toggle('ultimate', snap.boss.abilityIsUltimate);
          this.elBossAbility.textContent = snap.boss.abilityIsUltimate
            ? `✦ ULTIMATE POWER · ${snap.boss.abilityName}`
            : `⚡ BOSS SKILL · ${snap.boss.abilityName}`;
        } else {
          this.elBossAbility.style.display = 'none';
        }
      } else {
        this.elBossWrap.style.display = 'none';
      }

      if (snap.fusionBanner) {
        this.elFusionBanner.style.display = 'block';
        this.elFusionBanner.style.borderColor = snap.fusionBanner.color;
        this.elFusionTitle.style.color = snap.fusionBanner.color;
        this.elFusionTitle.textContent = `⚡ FUSION: ${snap.fusionBanner.name}`;
        this.elFusionDesc.textContent = snap.fusionBanner.desc;
      } else {
        this.elFusionBanner.style.display = 'none';
      }

      if (snap.loreToast && !snap.fusionBanner) {
        this.elLoreToast.style.display = 'block';
        this.elLoreTitle.textContent = snap.loreToast.title;
        this.elLoreText.textContent = snap.loreToast.text;
      } else {
        this.elLoreToast.style.display = 'none';
      }

      if (eng.roomTitleBanner && !snap.fusionBanner && !snap.loreToast) {
        this.elRoomBanner.style.display = 'block';
        this.elRoomBannerTitle.textContent = eng.roomTitleBanner.title;
        this.elRoomBannerSub.textContent = eng.roomTitleBanner.subtitle;
      } else {
        this.elRoomBanner.style.display = 'none';
      }

      this.elGold.textContent = `${p.gold}g`;
      this.elShards.textContent = `✦${eng.meta.shards}`;
      this.elScore.textContent = `${snap.score}`;
      this.elSkillsBtn.textContent = p.skillPoints > 0 ? `SKILLS [T] (+${p.skillPoints})` : 'SKILLS [T]';
      this.elSkillsBtn.classList.toggle('sp-alert', p.skillPoints > 0);
      this.elArmoryBtn.classList.toggle('active', this.armoryOpen);
      this.elLoreBtn.classList.toggle('active', this.chroniclesOpen);

      if (snap.comboCount >= 2) {
        this.elComboBox.style.display = 'block';
        this.elComboRank.textContent = snap.comboRank;
        this.elComboRank.classList.toggle('rank-s', snap.comboRank.startsWith('S'));
        this.elComboHits.textContent = `${snap.comboCount} HITS`;
        this.elComboFill.style.width = `${Math.min(100, (snap.comboTimer / 4.0) * 100)}%`;
      } else {
        this.elComboBox.style.display = 'none';
      }

      if (snap.nearShrine && !snap.pendingModal && !snap.activeCutscene) {
        this.elInteractBtn.style.display = 'block';
        this.elInteractBtn.textContent = `[E] ${snap.nearShrine.label}`;
      } else if (snap.nearPortal && !snap.pendingModal && !snap.activeCutscene) {
        this.elInteractBtn.style.display = 'block';
        this.elInteractBtn.textContent = `[E] ENTER ${snap.nearPortal.label} — ${snap.nearPortal.sublabel}`;
      } else {
        this.elInteractBtn.style.display = 'none';
      }

      this.elFlaskCount.textContent = `${p.flasks}/${p.maxFlasks}`;
      this.elFlaskBtn.classList.toggle('empty', p.flasks <= 0);
      this.elFlaskBtn.classList.toggle('low-hp-pulse', p.flasks > 0 && p.hp / p.maxHp <= 0.45);

      // Sync Active [G] Gear Art slot
      const ga = snap.gearArt;
      this.elGearArtMana.textContent = `${ga.manaCost}`;
      this.elGearArtTitle.textContent = `${ga.name} [G]`;
      this.elGearArtTitle.style.color = ga.color;
      this.elGearArtDesc.textContent = ga.desc;
      this.elGearArtBtn.classList.toggle('on-cd', ga.cooldown > 0);
      this.elGearArtBtn.classList.toggle('no-mana', p.mana < ga.manaCost);
      if (ga.cooldown > 0) {
        this.elGearArtCd.style.display = 'flex';
        this.elGearArtCd.textContent = ga.cooldown >= 1 ? `${ga.cooldown.toFixed(1)}` : `.${Math.ceil(ga.cooldown * 10)}`;
      } else {
        this.elGearArtCd.style.display = 'none';
      }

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
      this.renderArmory3D(dt);
    }
  }

  private renderArmory3D(dt: number): void {
    const canvas = this.overlayLayer.querySelector('#armory-3d-canvas') as HTMLCanvasElement | null;
    if (!canvas) return;
    const p = this.engine.player;
    const vis = this.engine.getVisualLoadout();
    const hasMasterwork = Object.values(p.equipped).some((id) => this.engine.hasMastery(id, 5));
    this.armory3d.mountAndRender(
      canvas,
      {
        equipped: vis.equipped,
        hidden: vis.hidden,
        dye: p.dye,
        weaponTier: p.weaponTier,
        hasResonance: this.engine.getActiveResonances().length > 0,
        hasMasterwork,
      },
      this.previewTime,
      dt
    );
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
      this.armoryMainTab,
      this.armorySlotTab,
      this.skillTreeOpen,
      this.skillTreeTab,
      this.chroniclesOpen,
      this.mapOpen,
      this.titleBlessingsOpen,
      snap.pendingModal?.title ?? '',
      snap.pendingModal?.options.map((o) => `${o.id}:${o.sold ? 1 : 0}`).join(',') ?? '',
      p.gold,
      p.dye,
      Object.values(p.equipped).join(','),
      Object.values(p.cosmeticEquipped).join(','),
      Object.values(p.hiddenSlots).join(','),
      Object.values(this.engine.meta.gearMastery).join(','),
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

    if (this.mapOpen) {
      this.renderWorldMapModal();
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

  private renderWorldMapModal(): void {
    const eng = this.engine;
    const p = eng.player;
    const pxPct = Math.max(4, Math.min(96, (p.x / OPEN_WORLD_W) * 100));
    const pyPct = Math.max(4, Math.min(96, (p.y / OPEN_WORLD_H) * 100));

    const mapNodesHtml = OPEN_WORLD_REGIONS.map((reg) => {
      const rx = (reg.cx / OPEN_WORLD_W) * 100;
      const ry = (reg.cy / OPEN_WORLD_H) * 100;
      const slain = reg.bossKind ? Boolean(eng.bossesDefeatedInWorld[reg.bossKind]) : false;
      const badge = reg.bossKind ? (slain ? '✓ SLAIN' : `⚔ ${reg.bossName}`) : '✦ SAFE HAVEN';
      return `
        <button class="map-node" data-fast-travel="${reg.id}" style="left:${rx}%;top:${ry}%;border-color:${reg.color}">
          <div style="color:${reg.color}">${escapeHtml(reg.name.split(' ')[0])} ${escapeHtml(reg.name.split(' ')[1] ?? '')}</div>
          <div style="font-size:8px;color:${slain ? '#4ade80' : '#fde047'}">${escapeHtml(badge)}</div>
        </button>
      `;
    }).join('');

    const cardsHtml = OPEN_WORLD_REGIONS.map((reg) => {
      const slain = reg.bossKind ? Boolean(eng.bossesDefeatedInWorld[reg.bossKind]) : false;
      const isHere = eng.currentRegionId === reg.id;
      const statusHtml = reg.bossKind
        ? `<span style="color:${slain ? '#4ade80' : '#fb7185'}">${slain ? '✓ WARDEN DEFEATED' : `⚔ BOSS: ${escapeHtml(reg.bossName ?? '')}`}</span>`
        : '<span style="color:#34d399">✦ BAZAAR · FOUNTAIN · GRIMOIRE</span>';
      return `
        <div class="map-region-card" style="border-left-color:${reg.color}">
          <div class="evo-name-row">
            <span style="color:${reg.color};font-family:var(--display);font-size:13px;font-weight:700">${escapeHtml(reg.name)}</span>
            ${isHere ? '<span style="color:var(--gold);font-size:10px">★ YOU ARE HERE</span>' : ''}
          </div>
          <div class="evo-desc">${escapeHtml(reg.subtitle)}</div>
          <div style="display:flex;justify-content:space-between;align-items:center;margin-top:4px;gap:8px">
            <span style="font-family:var(--mono);font-size:10px">${statusHtml}</span>
            <button class="hud-btn armory-btn" data-fast-travel="${reg.id}">✦ FAST TRAVEL</button>
          </div>
        </div>
      `;
    }).join('');

    this.overlayLayer.innerHTML = `
      <div class="overlay-screen">
        <div class="modal-card">
          <div class="modal-header">
            <div>
              <h2 class="modal-title">ATLAS OF VEYRA · OPEN WORLD MAP &amp; WAYSTONES</h2>
              <div class="modal-sub">Roam freely across all 4 seamless regions or click any Waystone for instant Fast Travel</div>
            </div>
            <button class="btn-secondary" id="btn-close-map">RESUME [M]</button>
          </div>
          <div class="modal-body">
            <div class="world-map-layout">
              <div class="world-map-board">
                <div class="map-road-h"></div>
                <div class="map-road-v"></div>
                ${mapNodesHtml}
                <div class="map-player-pin" style="left:${pxPct}%;top:${pyPct}%" title="Kaelen"></div>
              </div>
              <div class="map-region-list">${cardsHtml}</div>
            </div>
          </div>
        </div>
      </div>
    `;

    this.overlayLayer.querySelector('#btn-close-map')!.addEventListener('click', () => this.toggleWorldMap());
    this.overlayLayer.querySelectorAll<HTMLElement>('[data-fast-travel]').forEach((el) => {
      el.addEventListener('click', () => {
        const regId = el.dataset.fastTravel as OpenRegionId;
        this.mapOpen = false;
        this.engine.paused = false;
        this.engine.fastTravel(regId);
        this.syncTouchVisibility();
        this.renderOverlay(true);
      });
    });
  }

  private renderCutscene(cs: CutsceneScript): void {
    const idx = Math.max(0, Math.min(cs.slides.length - 1, this.cutsceneSlideIdx));
    const slide = cs.slides[idx];
    const isLast = idx >= cs.slides.length - 1;
    const showChoices = isLast && !this.cutsceneReplayOnly && !!cs.choices?.length;
    const ambientFx = slide.ambientFx ?? 'stardust';

    // Show the Boss's 4 Custom Signature Abilities, Skills & Powers right inside Boss Cutscenes!
    const bossPowers = cs.bossKind ? BOSS_POWER_CATALOG[cs.bossKind] : null;
    const powersHtml = bossPowers
      ? `<div class="cutscene-powers-strip">
          <div class="cs-powers-hdr">WARDEN CUSTOM ABILITIES, SKILLS &amp; ULTIMATE POWER</div>
          <div class="cs-powers-grid">
            ${bossPowers
              .map(
                (pw) => `
                  <div class="cs-power-chip ${pw.isUltimate ? 'is-ult' : ''}" style="border-color:${pw.color}">
                    <div class="cs-power-top">
                      <span class="cs-power-tag" style="background:${pw.color};color:#07101c">${pw.tag}</span>
                      <span class="cs-power-name" style="color:${pw.color}">${escapeHtml(pw.name)}</span>
                    </div>
                    <div class="cs-power-desc">${escapeHtml(pw.desc)}</div>
                  </div>
                `
              )
              .join('')}
          </div>
        </div>`
      : '';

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
          <div class="cutscene-fx-layer fx-${ambientFx}"></div>
          <div class="cutscene-vignette"></div>
          <div class="cutscene-letterbox top"></div>
          <div class="cutscene-letterbox bottom"></div>
        </div>
        <div class="cutscene-topbar">
          <div>
            <div class="cutscene-chapter">${escapeHtml(cs.chapterTag)}</div>
            <div class="cutscene-title">${escapeHtml(cs.title)}</div>
          </div>
          <button class="btn-secondary" id="btn-cs-skip">${this.cutsceneReplayOnly ? 'CLOSE [ESC]' : isLast ? 'SKIP [ESC]' : 'SKIP TO CHOICE [ESC]'}</button>
        </div>
        <div class="cutscene-bottom-stack">
          ${powersHtml}
          <div class="cutscene-dialogue-panel animate-slide-up">
            <div class="cutscene-speaker-row">
              <span class="cutscene-speaker-pip" style="background:${slide.speakerColor};box-shadow:0 0 10px ${slide.speakerColor}"></span>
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
        <div class="title-clockwork-halo"></div>
        <div class="cutscene-fx-layer fx-stardust"></div>
        <div class="title-scrim"></div>
        <div class="title-content">
          <div class="title-top-meta">
            <div class="meta-pill">BEST FLOOR ${meta.bestFloor} · HIGH SCORE ${meta.bestScore}</div>
            <div class="meta-pill" style="color:var(--cyan)">✦ ${meta.shards} ASTRAL SHARDS · ${meta.bossesSlain} WARDENS SLAIN</div>
          </div>
          <div class="title-hero">
            <div class="title-kicker">3D ZELDA-STYLE FREE-ROAM OPEN WORLD · CEL-SHADED RUINS &amp; COLOSSAL BOSSES</div>
            <h1 class="title-logo">CHRONOBLADE: ASTRAL RIFT</h1>
            <div class="title-sub">Roam 4 Seamless Regions · 3D Paragliding &amp; Proper Running Kinematics · 360° Custom Armoury · 12 Boss Powers · 48 Masteries</div>
            <div class="diff-row">${diffPills}</div>
            <div class="diff-desc-line" style="color:${activeDiff.color}">${escapeHtml(activeDiff.desc)}</div>
            <div class="title-cta-row">
              <button class="btn-primary" id="btn-start-run">EXPLORE OPEN WORLD</button>
              <button class="btn-secondary btn-boss-trial" id="btn-boss-trial" title="Jump straight into the Verdant Colossus Awakening Cutscene & 3D Boss Battle!">⚔ VERDANT COLOSSUS DUEL</button>
              <button class="btn-secondary" id="btn-open-blessings">SANCTUARY (✦${meta.shards})</button>
              <button class="btn-secondary" id="btn-open-lore">CHRONICLES &amp; BOSSES</button>
            </div>
          </div>
          <div class="title-controls">
            WASD Run · SPACE Jump/Astral Glider · SHIFT Sprint/Flurry · Drag/Arrows 360° Cam · LMB Slash · RMB Parry · G Art · X Lock · M World Map · I 3D Armoury
          </div>
        </div>
      </div>
    `;

    this.overlayLayer.querySelector('#btn-start-run')!.addEventListener('click', () => {
      sound.unlock();
      this.engine.startOpenWorld(false);
      this.renderOverlay(true);
    });
    this.overlayLayer.querySelector('#btn-boss-trial')!.addEventListener('click', () => {
      sound.unlock();
      this.cutsceneReplayOnly = false;
      this.cutsceneSlideIdx = 0;
      this.engine.enterBossChallenge(0);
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
    const eng = this.engine;
    const p = eng.player;
    const gs = eng.getGearStats();
    const activeRes = eng.getActiveResonances();
    const originDef = p.origin ? ORIGINS.find((o) => o.id === p.origin) : null;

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

    const hideBtns = (['helm', 'armor', 'cloak', 'weapon'] as GearSlot[])
      .map((slot) => {
        const isHid = p.hiddenSlots[slot];
        return `
          <button class="hide-toggle-btn ${isHid ? 'is-hidden' : ''}" data-hide-slot="${slot}" title="Hide ${HIDE_LABELS[slot]} visually while keeping 100% of stats & abilities">
            ${isHid ? `👁‍🗨 ${HIDE_LABELS[slot]} HIDDEN` : `👁 SHOW ${HIDE_LABELS[slot]}`}
          </button>
        `;
      })
      .join('');

    let rightBodyHtml = '';

    if (this.armoryMainTab === 'gear') {
      const slotPills = (['weapon', 'helm', 'armor', 'cloak'] as GearSlot[])
        .map(
          (slot) => `
            <button class="slot-pill-btn ${this.armorySlotTab === slot ? 'active' : ''}" data-armory-slot="${slot}">
              ${SLOT_LABELS[slot]}
            </button>
          `
        )
        .join('');

      const items = GEAR_CATALOG.filter((item) => item.slot === this.armorySlotTab);
      const gearCards = items
        .map((item) => {
          const owned = p.ownedGear.includes(item.id);
          const equipped = p.equipped[item.slot] === item.id;
          const isCosmetic = p.cosmeticEquipped[item.slot] === item.id;
          const canBuy = !owned && p.gold >= item.costGold;
          const rarityCol = RARITY_COLOR[item.rarity];
          const xp = eng.getGearMasteryXp(item.id);
          const rank = eng.getGearMasteryRank(item.id);
          const maxed = rank >= MAX_MASTERY_RANK;
          const nextThreshold = maxed ? MASTERY_XP_THRESHOLDS[MAX_MASTERY_RANK] : MASTERY_XP_THRESHOLDS[rank + 1];
          const prevThreshold = MASTERY_XP_THRESHOLDS[rank];
          const xpPct = maxed ? 100 : Math.min(100, Math.round(((xp - prevThreshold) / Math.max(1, nextThreshold - prevThreshold)) * 100));
          const honeCost = getHoneGoldCost(rank);
          const canHone = owned && !maxed && p.gold >= honeCost;

          return `
            <div class="gear-card ${equipped ? 'equipped' : ''} ${isCosmetic ? 'cosmetic-active' : ''}">
              <div>
                <div class="evo-name-row">
                  <span style="color:${rarityCol};font-size:12px">${escapeHtml(item.name)}</span>
                  <span style="color:${rarityCol};font-size:9px;letter-spacing:0.06em">${item.rarity.toUpperCase()} · R${rank}/${MAX_MASTERY_RANK}</span>
                </div>
                <div class="mastery-bar-track"><div class="mastery-bar-fill" style="width:${xpPct}%"></div></div>
                <div class="evo-desc" style="margin-top:5px">${escapeHtml(item.desc)}</div>
                <div class="gear-ability-box" style="margin-top:5px;border-color:${item.ability.color}44">
                  <span style="color:${item.ability.color};font-weight:800;font-family:var(--mono);font-size:9px">${
                    item.ability.kind === 'active' ? '⚔ ACTIVE [G] ' : '✦ PASSIVE '
                  }${escapeHtml(item.ability.name.toUpperCase())}:</span>
                  ${escapeHtml(item.ability.desc.replace(/^(Active \[G\]|Passive):\s*/i, ''))}
                </div>
                <div class="gear-lore" style="margin-top:4px">"${escapeHtml(item.lore)}"</div>
              </div>
              <div class="gear-btn-row">
                ${
                  equipped
                    ? `<button class="gear-mini-btn owned" disabled>✓ EQUIPPED</button>`
                    : owned
                      ? `<button class="gear-mini-btn" data-equip-gear="${item.id}" style="color:var(--gold)">EQUIP STATS</button>`
                      : `<button class="gear-mini-btn" data-buy-gear="${item.id}" ${canBuy ? '' : 'disabled'} style="color:${canBuy ? '#facc15' : '#94a3b8'}">FORGE (${item.costGold}g)</button>`
                }
                ${
                  owned
                    ? isCosmetic
                      ? `<button class="gear-mini-btn cosmetic-on" data-clear-cosmetic="${item.slot}">✓ COSMETIC (CLR)</button>`
                      : `<button class="gear-mini-btn" data-set-cosmetic="${item.id}" style="color:var(--cyan)">COSMETIC ONLY</button>`
                    : ''
                }
                ${
                  owned
                    ? `<button class="gear-mini-btn" data-hone-gear="${item.id}" ${canHone ? '' : 'disabled'} style="color:${maxed ? '#4ade80' : '#fde047'}">${
                        maxed ? '★ MASTERWORK' : `HONE R${rank + 1} (${honeCost}g)`
                      }</button>`
                    : ''
                }
              </div>
            </div>
          `;
        })
        .join('');

      rightBodyHtml = `
        <div class="slot-filter-row">${slotPills}</div>
        <div class="gear-list">${gearCards}</div>
      `;
    } else if (this.armoryMainTab === 'masteries') {
      const equippedList = (['weapon', 'helm', 'armor', 'cloak'] as GearSlot[]).map((slot) => {
        const item = GEAR_MAP[p.equipped[slot]];
        const xp = eng.getGearMasteryXp(item.id);
        const rank = eng.getGearMasteryRank(item.id);
        const maxed = rank >= MAX_MASTERY_RANK;
        const honeCost = getHoneGoldCost(rank);
        const canHone = !maxed && p.gold >= honeCost;
        const techRows = item.masteries
          .map((m) => {
            const unl = rank >= m.rank;
            return `
              <div class="tech-row ${unl ? 'unlocked' : ''}">
                <div class="evo-name-row">
                  <span style="color:${unl ? '#fde047' : '#94a3b8'}">RANK ${m.rank} · ${escapeHtml(m.name)}</span>
                  <span style="color:${unl ? '#4ade80' : '#64748b'}">${unl ? '✓ HONED' : 'LOCKED'}</span>
                </div>
                <div class="evo-desc">${escapeHtml(m.desc)}</div>
              </div>
            `;
          })
          .join('');
        return `
          <div class="gear-card equipped">
            <div class="evo-name-row">
              <span style="color:${RARITY_COLOR[item.rarity]};font-size:12px">${slot.toUpperCase()}: ${escapeHtml(item.name)}</span>
              <span style="color:var(--gold)">RANK ${rank}/${MAX_MASTERY_RANK} (${xp} XP)</span>
            </div>
            <div style="display:flex;flex-direction:column;gap:5px;margin-top:4px">${techRows}</div>
            <button class="gear-mini-btn" data-hone-gear="${item.id}" ${canHone ? '' : 'disabled'} style="margin-top:4px;color:${maxed ? '#4ade80' : '#fde047'}">
              ${maxed ? '★ GRANDMASTER HONED (MAX)' : `HONE TECHNIQUE → RANK ${rank + 1} (${honeCost}g)`}
            </button>
          </div>
        `;
      });
      rightBodyHtml = `<div class="gear-list">${equippedList.join('')}</div>`;
    } else {
      const activeIds = new Set(activeRes.map((r) => r.id));
      const sortedRes = [...GEAR_RESONANCES].sort((a, b) => Number(activeIds.has(b.id)) - Number(activeIds.has(a.id)));
      const resCards = sortedRes
        .map((res) => {
          const on = activeIds.has(res.id);
          return `
            <div class="resonance-card ${on ? 'active' : ''}" style="border-left-color:${res.color}">
              <div class="evo-name-row">
                <span style="color:${res.color}">${on ? '✦ ' : ''}${escapeHtml(res.name)}</span>
                <span style="color:${on ? '#4ade80' : '#64748b'}">${on ? 'ACTIVE RESONANCE' : 'INACTIVE'}</span>
              </div>
              <div style="font-family:var(--mono);font-size:9px;color:var(--text-dim);margin-bottom:3px">${escapeHtml(res.pairLabel)}</div>
              <div class="evo-desc">${escapeHtml(res.desc)}</div>
            </div>
          `;
        })
        .join('');

      rightBodyHtml = `
        <div style="font-family:var(--mono);font-size:10.5px;color:var(--gold);margin-bottom:7px;font-weight:800">CROSS-GEAR RESONANCES (${activeRes.length}/${GEAR_RESONANCES.length} ACTIVE — WORKS EVEN WITH COSMETIC OR HIDDEN ARMOR!)</div>
        <div class="gear-list" style="margin-bottom:14px">${resCards}</div>
        <div style="font-family:var(--mono);font-size:10.5px;color:var(--cyan);margin-bottom:7px;font-weight:800">COMPLETE COMBAT ATTRIBUTES (GEAR + HONING MASTERIES + RESONANCES)</div>
        <div class="armory-stats-grid">
          <div class="armory-stat-pill"><span>BLADE DMG</span><span style="color:#fb923c">${Math.round(eng.getSwordDamage())}</span></div>
          <div class="armory-stat-pill"><span>SKILL PWR</span><span style="color:#38e8ff">${Math.round(eng.getSkillPower() * 100)}%</span></div>
          <div class="armory-stat-pill"><span>ATK SPEED</span><span style="color:#fde047">${Math.round(eng.getAttackSpeedScale() * 100)}%</span></div>
          <div class="armory-stat-pill"><span>CRIT RATE</span><span style="color:#fb7185">${Math.round(eng.getCritChance() * 100)}%</span></div>
          <div class="armory-stat-pill"><span>CRIT DMG</span><span style="color:#f43f5e">${Math.round(eng.getCritDamageMult() * 100)}%</span></div>
          <div class="armory-stat-pill"><span>MAX HP</span><span style="color:#4ade80">${p.maxHp}</span></div>
          <div class="armory-stat-pill"><span>MAX MANA</span><span style="color:#38bdf8">${p.maxMana}</span></div>
          <div class="armory-stat-pill"><span>ARMOR DR</span><span style="color:#facc15">${Math.round(Math.min(eng.hasResonance('astral_citadel') ? 0.58 : 0.45, gs.damageReduce) * 100)}%</span></div>
          <div class="armory-stat-pill"><span>POISE BRK</span><span style="color:#fb923c">+${Math.round(gs.poiseMult * 100)}%</span></div>
          <div class="armory-stat-pill"><span>PARRY WIN</span><span style="color:#fde047">+${Math.round(gs.parryWindow * 100)}%</span></div>
          <div class="armory-stat-pill"><span>HASTE/CDR</span><span style="color:#2dd4bf">+${Math.round((eng.getCooldownScale() - 1) * 100)}%</span></div>
          <div class="armory-stat-pill"><span>MANA REGEN</span><span style="color:#60f3ff">+${Math.round(gs.manaRegen * 100)}%</span></div>
          <div class="armory-stat-pill"><span>MOVE SPD</span><span style="color:#a7f3d0">+${Math.round(gs.moveSpeed * 100)}%</span></div>
          <div class="armory-stat-pill"><span>DASH CDR</span><span style="color:#67e8f9">+${Math.round(gs.dashCdr * 100)}%</span></div>
          <div class="armory-stat-pill"><span>FLASK HEAL</span><span style="color:#fb7185">+${Math.round(gs.flaskPower * 100)}%</span></div>
          <div class="armory-stat-pill"><span>GOLD GAIN</span><span style="color:#facc15">+${Math.round(gs.goldGain * 100)}%</span></div>
          <div class="armory-stat-pill"><span>XP GAIN</span><span style="color:#38e8ff">+${Math.round(gs.xpGain * 100)}%</span></div>
          <div class="armory-stat-pill"><span>ROOM SHLD</span><span style="color:#67e8f9">+${gs.roomShield}</span></div>
          <div class="armory-stat-pill"><span>CRIT HEAL</span><span style="color:#4ade80">+${gs.lifestealOnCrit} HP</span></div>
          <div class="armory-stat-pill"><span>THORNS</span><span style="color:#2dd4bf">${gs.thornsDmg}</span></div>
          <div class="armory-stat-pill"><span>MANA/HIT</span><span style="color:#38bdf8">+${gs.manaOnHit}</span></div>
          <div class="armory-stat-pill"><span>BLADE REACH</span><span style="color:#fde047">+${Math.round(gs.reachMult * 100)}%</span></div>
        </div>
      `;
    }

    const activeResPills =
      activeRes.length > 0
        ? activeRes.map((r) => `<span class="relic-pip" style="color:${r.color}">✦ ${escapeHtml(r.name)}</span>`).join('')
        : '<span style="font-family:var(--mono);font-size:9px;color:var(--text-dim)">No Resonance active — see Resonances tab</span>';

    this.overlayLayer.innerHTML = `
      <div class="overlay-screen">
        <div class="modal-card" style="width:min(990px,96%)">
          <div class="modal-header">
            <div>
              <h2 class="modal-title">3D CUSTOM ARMOURY · TRANSMOG, HONING & RESONANCES</h2>
              <div class="modal-sub">Drag Kaelen 360° · Equip for stats, apply Cosmetic-Only looks, Hide any armor slot & Hone Masteries${originDef ? ` · ${escapeHtml(originDef.name)}` : ''}</div>
            </div>
            <div style="display:flex;align-items:center;gap:10px">
              <span class="meta-pill" style="color:#facc15;font-weight:800">${p.gold} GOLD</span>
              <button class="btn-secondary" id="btn-close-armory">RESUME [I]</button>
            </div>
          </div>
          <div class="tab-row">
            <button class="tab-btn ${this.armoryMainTab === 'gear' ? 'active' : ''}" data-armory-main="gear">EQUIPMENT & COSMETICS</button>
            <button class="tab-btn ${this.armoryMainTab === 'masteries' ? 'active' : ''}" data-armory-main="masteries">MASTERIES & HONING (48)</button>
            <button class="tab-btn ${this.armoryMainTab === 'resonances' ? 'active' : ''}" data-armory-main="resonances">RESONANCES (${activeRes.length}/8) & FULL STATS</button>
          </div>
          <div class="modal-body">
            <div class="armory-layout">
              <div class="armory-preview-col">
                <canvas id="armory-3d-canvas" width="496" height="496" title="Drag horizontally to spin 360°"></canvas>
                <div style="display:flex;gap:6px;width:100%">
                  <button class="gear-mini-btn" id="btn-armory-strike" style="color:var(--gold)">⚔ TEST STRIKE</button>
                  <button class="gear-mini-btn" id="btn-armory-spin" style="color:var(--cyan)">↻ TURN 90°</button>
                </div>
                <div style="font-family:var(--mono);font-size:8.5px;color:var(--gold);letter-spacing:0.08em">VISUAL VISIBILITY (STATS STAY 100%)</div>
                <div class="hide-slot-grid">${hideBtns}</div>
                <div style="font-family:var(--mono);font-size:8.5px;color:var(--gold);letter-spacing:0.08em;margin-top:2px">ASTRAL SCARF & ENERGY DYE</div>
                <div class="dye-row">${dyeSwatches}</div>
                <div style="display:flex;flex-wrap:wrap;gap:4px;justify-content:center;margin-top:2px">${activeResPills}</div>
              </div>
              <div>${rightBodyHtml}</div>
            </div>
          </div>
        </div>
      </div>
    `;

    this.overlayLayer.querySelector('#btn-close-armory')!.addEventListener('click', () => this.toggleArmory());

    // 360° Interactive Drag-to-Orbit on the 3D Pedestal Canvas
    const c3d = this.overlayLayer.querySelector('#armory-3d-canvas') as HTMLCanvasElement | null;
    if (c3d) {
      let dragging = false;
      let lastX = 0;
      c3d.addEventListener('pointerdown', (e) => {
        dragging = true;
        lastX = e.clientX;
        c3d.setPointerCapture(e.pointerId);
      });
      c3d.addEventListener('pointermove', (e) => {
        if (!dragging) return;
        this.armory3d.orbitYaw += (e.clientX - lastX) * 0.015;
        lastX = e.clientX;
      });
      const stopDrag = () => {
        dragging = false;
      };
      c3d.addEventListener('pointerup', stopDrag);
      c3d.addEventListener('pointercancel', stopDrag);
    }

    this.overlayLayer.querySelector('#btn-armory-strike')!.addEventListener('click', () => {
      sound.unlock();
      sound.play('slash2');
      this.armory3d.swingTimer = 0.24;
    });
    this.overlayLayer.querySelector('#btn-armory-spin')!.addEventListener('click', () => {
      sound.play('click');
      this.armory3d.orbitYaw += Math.PI * 0.5;
    });

    this.overlayLayer.querySelectorAll<HTMLElement>('[data-armory-main]').forEach((el) => {
      el.addEventListener('click', () => {
        this.armoryMainTab = el.dataset.armoryMain as 'gear' | 'masteries' | 'resonances';
        sound.play('click');
        this.renderOverlay(true);
      });
    });
    this.overlayLayer.querySelectorAll<HTMLElement>('[data-armory-slot]').forEach((el) => {
      el.addEventListener('click', () => {
        this.armorySlotTab = el.dataset.armorySlot as GearSlot;
        sound.play('click');
        this.renderOverlay(true);
      });
    });
    this.overlayLayer.querySelectorAll<HTMLElement>('[data-hide-slot]').forEach((el) => {
      el.addEventListener('click', () => {
        this.engine.toggleHideSlot(el.dataset.hideSlot as GearSlot);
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
        this.armory3d.swingTimer = 0.22;
        this.renderOverlay(true);
      });
    });
    this.overlayLayer.querySelectorAll<HTMLElement>('[data-buy-gear]').forEach((el) => {
      el.addEventListener('click', () => {
        this.engine.buyGear(el.dataset.buyGear!);
        this.armory3d.swingTimer = 0.24;
        this.renderOverlay(true);
      });
    });
    this.overlayLayer.querySelectorAll<HTMLElement>('[data-set-cosmetic]').forEach((el) => {
      el.addEventListener('click', () => {
        const item = GEAR_MAP[el.dataset.setCosmetic!];
        if (item) {
          this.engine.setCosmeticGear(item.slot, item.id);
          this.renderOverlay(true);
        }
      });
    });
    this.overlayLayer.querySelectorAll<HTMLElement>('[data-clear-cosmetic]').forEach((el) => {
      el.addEventListener('click', () => {
        this.engine.setCosmeticGear(el.dataset.clearCosmetic as GearSlot, null);
        this.renderOverlay(true);
      });
    });
    this.overlayLayer.querySelectorAll<HTMLElement>('[data-hone-gear]').forEach((el) => {
      el.addEventListener('click', () => {
        this.engine.honeGear(el.dataset.honeGear!);
        this.armory3d.swingTimer = 0.24;
        this.renderOverlay(true);
      });
    });

    this.renderArmory3D(0);
  }

  private renderChroniclesModal(): void {
    const chapters = CHRONICLE_CHAPTERS.map((ch) => {
      const csId = CHAPTER_CUTSCENE_MAP[ch.id];
      const seen = this.engine.meta.cutscenesSeen.includes(csId);
      const bossPowers = ch.bossKind ? BOSS_POWER_CATALOG[ch.bossKind as BossKindKey] : null;
      const powerPills = bossPowers
        ? `<div class="chronicle-power-row">${bossPowers
            .map(
              (pw) =>
                `<span class="chronicle-power-pill" style="border-color:${pw.color};color:${pw.color}" title="${escapeHtml(pw.desc)}">${pw.isUltimate ? '✦ ' : '⚡ '}${escapeHtml(pw.name)}</span>`
            )
            .join('')}</div>`
        : '';
      const challengeBtn =
        ch.actIndex !== undefined
          ? `<button class="hud-btn btn-boss-challenge" data-challenge-boss="${ch.actIndex}">⚔ FIGHT BOSS</button>`
          : '';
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
            ${powerPills}
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-top:4px;flex-wrap:wrap">
              <span style="font-family:var(--mono);font-size:9px;color:var(--text-dim)">${escapeHtml(ch.unlockHint)}</span>
              <div style="display:flex;gap:6px;align-items:center">
                ${challengeBtn}
                <button class="hud-btn armory-btn" data-replay-cs="${csId}">REPLAY CUTSCENE</button>
              </div>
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
              <h2 class="modal-title">CHRONICLES &amp; WARDEN BOSS ARCHIVE</h2>
              <div class="modal-sub">Veyra’s Backstory, Animated Cutscenes &amp; Instant 3D Boss Trials with Custom Powers</div>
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
    this.overlayLayer.querySelectorAll<HTMLElement>('[data-challenge-boss]').forEach((el) => {
      el.addEventListener('click', () => {
        sound.unlock();
        const actIdx = Number(el.dataset.challengeBoss) as 0 | 1 | 2;
        this.chroniclesOpen = false;
        this.cutsceneReplayOnly = false;
        this.cutsceneSlideIdx = 0;
        this.engine.enterBossChallenge(actIdx);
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
              <button class="btn-secondary" id="btn-pause-armory">3D ARMOURY & TRANSMOG [I]</button>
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
