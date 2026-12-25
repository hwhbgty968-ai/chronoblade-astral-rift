import { TITLE_ART_DATA_URI } from '../assets/titleArt';
import { sound } from '../game/audio';
import { FUSIONS, META_BLESSINGS, PASSIVES, RELICS, SKILLS, getFusionPartner } from '../game/catalogs';
import type { GameEngine } from '../game/engine';
import { getSpriteAtlas } from '../game/sprites';
import type { GameSnapshot, SkillId } from '../game/types';

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]!));
}

export class HudController {
  private stage: HTMLElement;
  private hudLayer: HTMLElement;
  private overlayLayer: HTMLElement;
  private touchLayer: HTMLElement;
  private engine: GameEngine;

  public skillTreeOpen = false;
  public titleBlessingsOpen = false;
  public skillTreeTab: 'evolutions' | 'passives' | 'codex' = 'evolutions';
  public crtEnabled = false;
  public touchForced = false;

  // Cached DOM references for 60fps zero-layout-thrash HUD sync
  private elLvl!: HTMLElement;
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
  private elBossWrap!: HTMLElement;
  private elBossName!: HTMLElement;
  private elBossPhase!: HTMLElement;
  private elBossFill!: HTMLElement;
  private elBossHpText!: HTMLElement;
  private elFusionBanner!: HTMLElement;
  private elFusionTitle!: HTMLElement;
  private elFusionDesc!: HTMLElement;
  private elRoomBanner!: HTMLElement;
  private elRoomBannerTitle!: HTMLElement;
  private elRoomBannerSub!: HTMLElement;
  private elGold!: HTMLElement;
  private elShards!: HTMLElement;
  private elScore!: HTMLElement;
  private elSkillsBtn!: HTMLButtonElement;
  private elCrtBtn!: HTMLButtonElement;
  private elSfxBtn!: HTMLButtonElement;
  private elBgmBtn!: HTMLButtonElement;
  private elTouchBtn!: HTMLButtonElement;
  private elComboBox!: HTMLElement;
  private elComboRank!: HTMLElement;
  private elComboHits!: HTMLElement;
  private elComboFill!: HTMLElement;
  private elPortalBtn!: HTMLButtonElement;

  private skillSlots: Record<
    SkillId,
    {
      btn: HTMLButtonElement;
      cdOverlay: HTMLElement;
      badge: HTMLElement;
      ttMeta: HTMLElement;
    }
  > = {} as never;

  private lastOverlaySignature = '';
  private lastRelicSig = '';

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
    const atlas = getSpriteAtlas();
    this.hudLayer.innerHTML = `
      <div class="hud-box hud-top-left">
        <div class="hero-header">
          <span class="lvl-badge" id="hud-lvl">LV 1</span>
          <span class="tier-badge" id="hud-tier">CHRONOBLADE T1</span>
        </div>
        <div class="stat-bar">
          <div class="stat-fill hp" id="hud-hp-fill" style="width:100%"></div>
          <div class="stat-fill shield" id="hud-shield-fill" style="width:0%"></div>
          <div class="stat-label"><span>HP</span><span id="hud-hp-text">135/135</span></div>
        </div>
        <div class="stat-bar">
          <div class="stat-fill mana" id="hud-mana-fill" style="width:100%"></div>
          <div class="stat-label"><span>MANA</span><span id="hud-mana-text">100/100</span></div>
        </div>
        <div class="xp-track"><div class="xp-fill" id="hud-xp-fill" style="width:0%"></div></div>
        <div class="relic-strip" id="hud-relics"></div>
      </div>

      <div class="hud-top-center">
        <div class="hud-box chamber-pill">
          <div class="chamber-main" id="hud-chamber-main">FLOOR 1 · CHAMBER 1/4</div>
          <div class="chamber-sub" id="hud-chamber-sub">SUNKEN EMERALD SANCTUM</div>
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
        </div>
        <div class="fusion-banner" id="hud-fusion-banner" style="display:none">
          <div class="fusion-title" id="hud-fusion-title"></div>
          <div class="fusion-desc" id="hud-fusion-desc"></div>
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
          <button class="hud-btn" id="btn-skills" title="Skill Evolutions & Masteries [T]">SKILLS [T]</button>
          <button class="hud-btn" id="btn-crt" title="Toggle Retro Scanlines">CRT</button>
          <button class="hud-btn active" id="btn-sfx" title="Toggle Sound">SFX</button>
          <button class="hud-btn active" id="btn-bgm" title="Toggle Music">BGM</button>
          <button class="hud-btn" id="btn-touch" title="Toggle On-Screen Touch Pad">PAD</button>
          <button class="hud-btn" id="btn-pause" title="Pause [P / Esc]">II</button>
        </div>
        <div class="hud-box combo-box" id="hud-combo-box" style="display:none">
          <div class="combo-rank" id="hud-combo-rank">D</div>
          <div class="combo-hits" id="hud-combo-hits">0 HITS</div>
          <div class="combo-timer-bar"><div class="combo-timer-fill" id="hud-combo-fill" style="width:100%"></div></div>
        </div>
      </div>

      <div class="hud-bottom">
        <button class="portal-cta" id="btn-portal" style="display:none">[E] ENTER PORTAL</button>
        <div class="hud-box skill-bar" id="hud-skill-bar"></div>
        <div class="controls-micro">WASD Move · LMB/J Slash Combo · RMB/K Perfect Parry · SPACE Dash · 1-6 / QERFCV Skills · T Mastery</div>
      </div>
    `;

    this.elLvl = this.hudLayer.querySelector('#hud-lvl')!;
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
    this.elBossWrap = this.hudLayer.querySelector('#hud-boss-wrap')!;
    this.elBossName = this.hudLayer.querySelector('#hud-boss-name')!;
    this.elBossPhase = this.hudLayer.querySelector('#hud-boss-phase')!;
    this.elBossFill = this.hudLayer.querySelector('#hud-boss-fill')!;
    this.elBossHpText = this.hudLayer.querySelector('#hud-boss-hp')!;
    this.elFusionBanner = this.hudLayer.querySelector('#hud-fusion-banner')!;
    this.elFusionTitle = this.hudLayer.querySelector('#hud-fusion-title')!;
    this.elFusionDesc = this.hudLayer.querySelector('#hud-fusion-desc')!;
    this.elRoomBanner = this.hudLayer.querySelector('#hud-room-banner')!;
    this.elRoomBannerTitle = this.hudLayer.querySelector('#hud-room-banner-title')!;
    this.elRoomBannerSub = this.hudLayer.querySelector('#hud-room-banner-sub')!;
    this.elGold = this.hudLayer.querySelector('#hud-gold')!;
    this.elShards = this.hudLayer.querySelector('#hud-shards')!;
    this.elScore = this.hudLayer.querySelector('#hud-score')!;
    this.elSkillsBtn = this.hudLayer.querySelector('#btn-skills')!;
    this.elCrtBtn = this.hudLayer.querySelector('#btn-crt')!;
    this.elSfxBtn = this.hudLayer.querySelector('#btn-sfx')!;
    this.elBgmBtn = this.hudLayer.querySelector('#btn-bgm')!;
    this.elTouchBtn = this.hudLayer.querySelector('#btn-touch')!;
    this.elComboBox = this.hudLayer.querySelector('#hud-combo-box')!;
    this.elComboRank = this.hudLayer.querySelector('#hud-combo-rank')!;
    this.elComboHits = this.hudLayer.querySelector('#hud-combo-hits')!;
    this.elComboFill = this.hudLayer.querySelector('#hud-combo-fill')!;
    this.elPortalBtn = this.hudLayer.querySelector('#btn-portal')!;

    // Wire utility buttons
    this.elSkillsBtn.addEventListener('click', () => this.toggleSkillTree());
    this.elCrtBtn.addEventListener('click', () => {
      this.crtEnabled = !this.crtEnabled;
      this.stage.classList.toggle('crt-on', this.crtEnabled);
      this.elCrtBtn.classList.toggle('active', this.crtEnabled);
      sound.play('click');
    });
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
    this.elPortalBtn.addEventListener('click', () => {
      sound.unlock();
      this.engine.interactPortal();
      this.renderOverlay();
    });

    // Build 6 Skill Hotbar Slots
    const bar = this.hudLayer.querySelector('#hud-skill-bar')!;
    for (const sk of SKILLS) {
      const btn = document.createElement('button');
      btn.className = 'skill-slot';
      btn.dataset.skill = sk.id;
      btn.innerHTML = `
        <span class="skill-badge" style="display:none"></span>
        <span class="skill-key">${sk.hotkey}/${sk.altKey}</span>
        <img class="skill-icon" src="${atlas.skillIcons[sk.id]}" alt="${escapeHtml(sk.name)}" />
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
        badge: btn.querySelector('.skill-badge')!,
        ttMeta: btn.querySelector('.tt-meta')!,
      };
    }
  }

  private buildTouchControls(): void {
    this.touchLayer.innerHTML = `
      <div class="joy-base" id="touch-joy"><div class="joy-knob" id="touch-knob"></div></div>
      <div class="touch-action-pad">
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
    const show = this.engine.mode === 'playing' && !this.skillTreeOpen && !this.engine.paused && !this.engine.pendingModal && (coarse || this.touchForced);
    this.touchLayer.classList.toggle('visible', !!show);
  }

  public toggleSkillTree(): void {
    if (this.engine.mode !== 'playing' || this.engine.pendingModal) return;
    this.skillTreeOpen = !this.skillTreeOpen;
    this.engine.paused = this.skillTreeOpen;
    sound.play('click');
    this.syncTouchVisibility();
    this.renderOverlay(true);
  }

  public togglePause(): void {
    if (this.engine.mode !== 'playing' || this.engine.pendingModal) return;
    if (this.skillTreeOpen) {
      this.skillTreeOpen = false;
      this.engine.paused = false;
    } else {
      this.engine.paused = !this.engine.paused;
    }
    sound.play('click');
    this.syncTouchVisibility();
    this.renderOverlay(true);
  }

  public syncHud(): void {
    const eng = this.engine;
    const snap = eng.getSnapshot();
    const p = eng.player;

    this.hudLayer.style.display = snap.mode === 'playing' ? 'block' : 'none';
    this.syncTouchVisibility();

    if (snap.mode === 'playing') {
      this.elLvl.textContent = `LV ${p.level}`;
      this.elTier.textContent = `CHRONOBLADE T${p.weaponTier}`;
      const hpPct = Math.max(0, Math.min(100, (p.hp / p.maxHp) * 100));
      const shPct = Math.max(0, Math.min(100, (p.shield / p.maxHp) * 100));
      this.elHpFill.style.width = `${hpPct}%`;
      this.elShieldFill.style.width = `${shPct}%`;
      this.elHpText.textContent = p.shield > 0 ? `${Math.ceil(p.hp)}/${p.maxHp} (+${Math.ceil(p.shield)})` : `${Math.ceil(p.hp)}/${p.maxHp}`;

      const mpPct = Math.max(0, Math.min(100, (p.mana / p.maxMana) * 100));
      this.elManaFill.style.width = `${mpPct}%`;
      this.elManaText.textContent = `${Math.floor(p.mana)}/${p.maxMana}`;
      this.elXpFill.style.width = `${Math.min(100, (p.xp / p.xpNext) * 100)}%`;

      // Relics strip (only rebuild when relic list changes)
      const relicSig = p.relics.join(',');
      if (relicSig !== this.lastRelicSig) {
        this.lastRelicSig = relicSig;
        this.elRelics.innerHTML = p.relics
          .map((rid) => {
            const def = RELICS.find((r) => r.id === rid);
            if (!def) return '';
            return `<span class="relic-pip" style="color:${def.color}" title="${escapeHtml(def.name)}: ${escapeHtml(def.desc)}">${escapeHtml(def.name.split(' ')[0])}</span>`;
          })
          .join('');
      }

      // Chamber header
      this.elChamberMain.textContent = `FLOOR ${snap.floor} · CHAMBER ${snap.roomIndex}/${snap.roomsPerFloor}${snap.roomCleared ? ' · CLEAR' : ''}`;
      this.elChamberSub.textContent = snap.biome.name;

      // Boss bar
      if (snap.boss) {
        this.elBossWrap.style.display = 'block';
        this.elBossName.textContent = `${snap.boss.name} — ${snap.boss.title}`;
        this.elBossPhase.textContent = snap.boss.phase === 2 ? 'PHASE II · ENRAGED' : 'PHASE I';
        this.elBossPhase.classList.toggle('enraged', snap.boss.phase === 2);
        this.elBossFill.style.width = `${Math.max(0, (snap.boss.hp / snap.boss.maxHp) * 100)}%`;
        this.elBossHpText.textContent = `${snap.boss.hp} / ${snap.boss.maxHp}`;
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

      // Room banner
      if (eng.roomTitleBanner && !snap.fusionBanner) {
        this.elRoomBanner.style.display = 'block';
        this.elRoomBannerTitle.textContent = eng.roomTitleBanner.title;
        this.elRoomBannerSub.textContent = eng.roomTitleBanner.subtitle;
      } else {
        this.elRoomBanner.style.display = 'none';
      }

      // Top-right resources & skill point pulse
      this.elGold.textContent = `${p.gold}g`;
      this.elShards.textContent = `✦${eng.meta.shards}`;
      this.elScore.textContent = `${snap.score}`;
      this.elSkillsBtn.textContent = p.skillPoints > 0 ? `SKILLS [T] (+${p.skillPoints})` : 'SKILLS [T]';
      this.elSkillsBtn.classList.toggle('sp-alert', p.skillPoints > 0);

      // Combo style rank
      if (snap.comboCount >= 2) {
        this.elComboBox.style.display = 'block';
        this.elComboRank.textContent = snap.comboRank;
        this.elComboRank.classList.toggle('rank-s', snap.comboRank.startsWith('S'));
        this.elComboHits.textContent = `${snap.comboCount} HITS`;
        this.elComboFill.style.width = `${Math.min(100, (snap.comboTimer / 4.2) * 100)}%`;
      } else {
        this.elComboBox.style.display = 'none';
      }

      // Portal CTA
      if (snap.nearPortal && !snap.pendingModal) {
        this.elPortalBtn.style.display = 'block';
        this.elPortalBtn.textContent = `[E] ENTER ${snap.nearPortal.label} — ${snap.nearPortal.sublabel}`;
      } else {
        this.elPortalBtn.style.display = 'none';
      }

      // 6 Skill Slots + LIVE FUSION PARTNER PULSE!
      for (const sk of SKILLS) {
        const slot = this.skillSlots[sk.id];
        const cd = p.cooldowns[sk.id];
        const canSwap = sk.id === 'clone' && eng.clones.length > 0;
        const lowMana = !canSwap && p.mana < sk.manaCost;
        const fusion =
          snap.lastSkillCast && snap.lastSkillCast.timer > 0 && cd <= 0 && !lowMana
            ? getFusionPartner(snap.lastSkillCast.id, sk.id)
            : null;
        const cloneFusion = sk.id !== 'clone' && eng.clones.length > 0 && cd <= 0 && !lowMana;

        slot.btn.classList.toggle('on-cd', cd > 0 && !canSwap);
        slot.btn.classList.toggle('no-mana', lowMana);
        slot.btn.classList.toggle('swap-ready', canSwap);
        slot.btn.classList.toggle('fusion-ready', !canSwap && (!!fusion || cloneFusion));

        if (cd > 0 && !canSwap) {
          slot.cdOverlay.style.display = 'flex';
          slot.cdOverlay.textContent = cd >= 1 ? `${cd.toFixed(1)}` : `.${Math.ceil(cd * 10)}`;
        } else {
          slot.cdOverlay.style.display = 'none';
        }

        if (canSwap) {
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

        const ownedEvos = sk.evolutions.filter((ev) => p.evolutions[ev.id]).map((ev) => ev.name);
        slot.ttMeta.textContent =
          ownedEvos.length > 0 ? `Evolutions: ${ownedEvos.join(', ')}` : `CD ${sk.cooldown}s · Cost ${sk.manaCost} MP · Press [T] to evolve`;
      }
    }

    // Check whether modal/screen overlays need to re-render
    this.renderOverlay(false, snap);
  }

  public renderOverlay(force = false, preSnap?: GameSnapshot): void {
    const snap = preSnap ?? this.engine.getSnapshot();
    const sig = [
      snap.mode,
      snap.paused,
      this.skillTreeOpen,
      this.skillTreeTab,
      this.titleBlessingsOpen,
      snap.pendingModal?.title ?? '',
      this.engine.player.skillPoints,
      Object.keys(this.engine.player.evolutions).length,
      Object.values(this.engine.player.passives).join(','),
      this.engine.meta.shards,
      Object.values(this.engine.meta.blessings).join(','),
    ].join('|');

    if (!force && sig === this.lastOverlaySignature) return;
    this.lastOverlaySignature = sig;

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
                <div class="modal-sub">Spend Astral Shards earned from chambers & bosses to permanently empower every run</div>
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
          this.engine.buyMetaBlessing(el.dataset.buyBlessing as 'vitality' | 'flow' | 'edge' | 'fortune');
          this.renderOverlay(true);
        });
      });
      return;
    }

    this.overlayLayer.innerHTML = `
      <div class="overlay-screen title-screen" style="background-image:url('${TITLE_ART_DATA_URI}')">
        <div class="title-scrim"></div>
        <div class="title-content">
          <div class="title-top-meta">
            <div class="meta-pill">BEST FLOOR ${meta.bestFloor} · HIGH SCORE ${meta.bestScore}</div>
            <div class="meta-pill" style="color:var(--cyan)">✦ ${meta.shards} ASTRAL SHARDS · ${meta.bossesSlain} BOSSES SLAIN</div>
          </div>
          <div class="title-hero">
            <div class="title-kicker">16-BIT HD-2D ACTION ROGUELITE RPG</div>
            <h1 class="title-logo">CHRONOBLADE: ASTRAL RIFT</h1>
            <div class="title-sub">6 Ultra-Advanced Skills · 18 Branching Evolutions · 6 Spellweaving Fusion Combos · Perfect Parry</div>
            <div class="title-cta-row">
              <button class="btn-primary" id="btn-start-run">ENTER ASTRAL RIFT</button>
              <button class="btn-secondary" id="btn-open-blessings">ASTRAL BLESSINGS (✦${meta.shards})</button>
            </div>
          </div>
          <div class="title-controls">
            WASD / Arrows: Move · LMB / J: 3-Hit Combo · RMB / K: Perfect Parry & Bullet Reflect · SPACE: Phantom Dash · 1–6 / QERFCV: Ultra Skills · T: Skill Evolutions
          </div>
        </div>
      </div>
    `;

    this.overlayLayer.querySelector('#btn-start-run')!.addEventListener('click', () => {
      sound.unlock();
      this.engine.startNewRun();
      this.renderOverlay(true);
    });
    this.overlayLayer.querySelector('#btn-open-blessings')!.addEventListener('click', () => {
      sound.unlock();
      sound.play('click');
      this.titleBlessingsOpen = true;
      this.renderOverlay(true);
    });
  }

  private renderSkillTreeModal(): void {
    const p = this.engine.player;
    const atlas = getSpriteAtlas();
    let bodyHtml = '';

    if (this.skillTreeTab === 'evolutions') {
      bodyHtml = `<div class="evo-grid">${SKILLS.map((sk) => {
        const evoBtns = sk.evolutions
          .map((ev) => {
            const owned = !!p.evolutions[ev.id];
            const canUnlock = !owned && p.skillPoints >= ev.cost;
            return `
              <button class="evo-btn ${owned ? 'owned' : ''}" data-unlock-evo="${ev.id}" ${canUnlock ? '' : 'disabled'}>
                <div class="evo-name-row">
                  <span style="color:${owned ? '#4ade80' : sk.color}">${escapeHtml(ev.name)}</span>
                  <span>${owned ? 'UNLOCKED' : `${ev.cost} SP`}</span>
                </div>
                <div class="evo-desc">${escapeHtml(ev.desc)}</div>
              </button>
            `;
          })
          .join('');
        return `
          <div class="skill-tree-card">
            <div class="stc-head">
              <img class="stc-icon" src="${atlas.skillIcons[sk.id]}" alt="${escapeHtml(sk.name)}" />
              <div>
                <div class="stc-name" style="color:${sk.color}">${escapeHtml(sk.name)} [${sk.hotkey}/${sk.altKey}]</div>
                <div class="stc-meta">${sk.manaCost} MP · ${sk.cooldown}s CD</div>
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
      bodyHtml = `
        <div style="font-family:var(--mono);font-size:11px;color:var(--gold);margin-bottom:8px;font-weight:800">SPELLWEAVING FUSION COMBOS (CHAIN OR OVERLAP SKILLS)</div>
        <div class="evo-grid" style="margin-bottom:14px">${fusionCards}</div>
        <div style="font-family:var(--mono);font-size:11px;color:var(--cyan);margin-bottom:8px;font-weight:800">EQUIPPED RELICS (${p.relics.length})</div>
        ${relicList}
      `;
    }

    this.overlayLayer.innerHTML = `
      <div class="overlay-screen">
        <div class="modal-card">
          <div class="modal-header">
            <div>
              <h2 class="modal-title">ASTRAL SKILL MASTERY & EVOLUTIONS</h2>
              <div class="modal-sub">Game paused · Evolve your 6 active skills or master passive stances</div>
            </div>
            <div style="display:flex;align-items:center;gap:10px">
              <span class="meta-pill" style="color:var(--gold);font-weight:800">SKILL POINTS: ${p.skillPoints}</span>
              <button class="btn-secondary" id="btn-close-tree">RESUME [T]</button>
            </div>
          </div>
          <div class="tab-row">
            <button class="tab-btn ${this.skillTreeTab === 'evolutions' ? 'active' : ''}" data-tab="evolutions">SKILL EVOLUTIONS (18)</button>
            <button class="tab-btn ${this.skillTreeTab === 'passives' ? 'active' : ''}" data-tab="passives">PASSIVE MASTERIES (4)</button>
            <button class="tab-btn ${this.skillTreeTab === 'codex' ? 'active' : ''}" data-tab="codex">FUSION CODEX & RELICS</button>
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
        this.engine.upgradePassive(el.dataset.upPassive as 'blademaster' | 'chronomancer' | 'elementalist' | 'vanguard');
        this.renderOverlay(true);
      });
    });
  }

  private renderChoiceModal(snap: GameSnapshot): void {
    const modal = snap.pendingModal!;
    const cards = modal.options
      .map(
        (opt, idx) => `
          <button class="choice-card" data-choice-idx="${idx}" style="border-top:3px solid ${opt.color}">
            <div>
              <span class="choice-tag" style="color:${opt.color}">${escapeHtml(opt.tag)}</span>
              <div class="choice-title" style="color:${opt.color}">${escapeHtml(opt.title)}</div>
              <div class="choice-desc">${escapeHtml(opt.subtitle)}</div>
            </div>
            <div style="font-family:var(--mono);font-size:10px;color:var(--gold);font-weight:700">CLICK OR PRESS [${idx + 1}] TO CLAIM</div>
          </button>
        `
      )
      .join('');

    this.overlayLayer.innerHTML = `
      <div class="overlay-screen">
        <div class="modal-card" style="max-width:760px">
          <div class="modal-header">
            <div>
              <h2 class="modal-title">${escapeHtml(modal.title)}</h2>
              <div class="modal-sub">${escapeHtml(modal.subtitle)}</div>
            </div>
          </div>
          <div class="modal-body">
            <div class="choice-grid">${cards}</div>
          </div>
        </div>
      </div>
    `;

    this.overlayLayer.querySelectorAll<HTMLElement>('[data-choice-idx]').forEach((el) => {
      el.addEventListener('click', () => {
        const idx = Number(el.dataset.choiceIdx);
        modal.options[idx]?.apply();
        this.renderOverlay(true);
      });
    });
  }

  private renderPauseModal(snap: GameSnapshot): void {
    this.overlayLayer.innerHTML = `
      <div class="overlay-screen">
        <div class="modal-card" style="max-width:440px">
          <div class="modal-header">
            <div>
              <h2 class="modal-title">TEMPORAL STASIS · PAUSED</h2>
              <div class="modal-sub">Floor ${snap.floor} · ${escapeHtml(snap.biome.name)}</div>
            </div>
          </div>
          <div class="modal-body" style="display:flex;flex-direction:column;gap:10px">
            <button class="btn-primary" id="btn-resume">RESUME COMBAT</button>
            <button class="btn-secondary" id="btn-pause-skills">OPEN SKILL EVOLUTIONS [T]</button>
            <button class="btn-secondary" id="btn-pause-restart" style="border-color:var(--gold);color:var(--gold)">RESTART RUN</button>
            <button class="btn-secondary" id="btn-pause-title" style="border-color:#64748b;color:#cbd5e1">RETURN TO TITLE</button>
          </div>
        </div>
      </div>
    `;

    this.overlayLayer.querySelector('#btn-resume')!.addEventListener('click', () => this.togglePause());
    this.overlayLayer.querySelector('#btn-pause-skills')!.addEventListener('click', () => {
      this.skillTreeOpen = true;
      this.renderOverlay(true);
    });
    this.overlayLayer.querySelector('#btn-pause-restart')!.addEventListener('click', () => {
      this.engine.startNewRun();
      this.renderOverlay(true);
    });
    this.overlayLayer.querySelector('#btn-pause-title')!.addEventListener('click', () => {
      this.engine.mode = 'title';
      this.engine.paused = false;
      this.skillTreeOpen = false;
      this.renderOverlay(true);
    });
  }

  private renderGameOver(snap: GameSnapshot): void {
    const meta = this.engine.meta;
    this.overlayLayer.innerHTML = `
      <div class="overlay-screen">
        <div class="modal-card" style="max-width:620px;border-color:#ef4444">
          <div class="modal-header">
            <div>
              <h2 class="modal-title" style="color:#f87171">TIMELINE SHATTERED</h2>
              <div class="modal-sub">Fell on Floor ${snap.floor} · ${escapeHtml(snap.biome.name)}</div>
            </div>
            <span class="meta-pill" style="color:var(--cyan);font-weight:800">+✦${snap.shardsEarnedThisRun} SHARDS EARNED</span>
          </div>
          <div class="modal-body">
            <div class="stats-summary-grid">
              <div class="stat-tile"><div class="stat-tile-val">${snap.score}</div><div class="stat-tile-lbl">FINAL SCORE</div></div>
              <div class="stat-tile"><div class="stat-tile-val">${snap.floor}-${snap.roomIndex}</div><div class="stat-tile-lbl">FLOOR REACHED</div></div>
              <div class="stat-tile"><div class="stat-tile-val">${snap.kills}</div><div class="stat-tile-lbl">FOES SLAIN</div></div>
              <div class="stat-tile"><div class="stat-tile-val">${snap.fusionsCount}</div><div class="stat-tile-lbl">FUSIONS</div></div>
              <div class="stat-tile"><div class="stat-tile-val">${snap.parriesCount}</div><div class="stat-tile-lbl">PERFECT PARRIES</div></div>
              <div class="stat-tile"><div class="stat-tile-val" style="color:var(--cyan)">✦${meta.shards}</div><div class="stat-tile-lbl">TOTAL SHARDS</div></div>
            </div>
            <div class="title-cta-row">
              <button class="btn-primary" id="btn-retry">ENTER RIFT AGAIN</button>
              <button class="btn-secondary" id="btn-go-blessings">SPEND SHARDS ON BLESSINGS</button>
            </div>
          </div>
        </div>
      </div>
    `;

    this.overlayLayer.querySelector('#btn-retry')!.addEventListener('click', () => {
      sound.unlock();
      this.engine.startNewRun();
      this.renderOverlay(true);
    });
    this.overlayLayer.querySelector('#btn-go-blessings')!.addEventListener('click', () => {
      this.engine.mode = 'title';
      this.titleBlessingsOpen = true;
      this.renderOverlay(true);
    });
  }
}
