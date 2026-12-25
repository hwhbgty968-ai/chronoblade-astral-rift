import './style.css';
import { sound } from './game/audio';
import { CANVAS_H, CANVAS_W } from './game/catalogs';
import { GameEngine } from './game/engine';
import { IllustratedRenderer, RENDER_H, RENDER_W } from './game/renderer';
import { HudController } from './ui/hud';

function boot(): void {
  const app = document.getElementById('app');
  if (!app) return;

  const stage = document.createElement('div');
  stage.id = 'stage';
  app.appendChild(stage);

  // Full-HD 1280x720 anti-aliased illustrated canvas (zero pixelation!)
  const canvas = document.createElement('canvas');
  canvas.id = 'game-canvas';
  canvas.width = RENDER_W;
  canvas.height = RENDER_H;
  stage.appendChild(canvas);

  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = true;

  const renderer = new IllustratedRenderer();
  let hud!: HudController;
  const engine = new GameEngine(() => {
    hud?.renderOverlay(false);
  });
  hud = new HudController(stage, engine);

  // Map pointer coordinates into logical world-camera space (480x270)
  const mapMouse = (clientX: number, clientY: number) => {
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    engine.input.mouseX = ((clientX - rect.left) / rect.width) * CANVAS_W;
    engine.input.mouseY = ((clientY - rect.top) / rect.height) * CANVAS_H;
  };

  canvas.addEventListener('pointermove', (e) => mapMouse(e.clientX, e.clientY));

  canvas.addEventListener('pointerdown', (e) => {
    sound.unlock();
    mapMouse(e.clientX, e.clientY);
    if (engine.mode !== 'playing' || engine.paused || engine.pendingModal || engine.activeCutscene) return;
    if (e.button === 0) {
      engine.input.attack = true;
      engine.triggerAttack();
    } else if (e.button === 2) {
      engine.triggerParry();
    }
  });

  window.addEventListener('pointerup', (e) => {
    if (e.button === 0) engine.input.attack = false;
  });

  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  window.addEventListener('keydown', (e) => {
    const key = e.key.toLowerCase();
    const code = e.code;

    if (code === 'Space' || code.startsWith('Arrow') || code === 'Tab') {
      e.preventDefault();
    }

    // Active Cutscene navigation (Space / Enter advances slide; Esc skips to choices/end)
    if (engine.activeCutscene) {
      if (code === 'Space' || key === 'enter') {
        hud.advanceCutscene();
      } else if (code === 'Escape') {
        hud.skipCutscene();
      }
      return;
    }

    // Choice / Merchant / Altar modal shortcuts
    if (engine.pendingModal) {
      if (code === 'Escape' && engine.pendingModal.canClose) {
        engine.closePendingModal();
        hud.renderOverlay(true);
        return;
      }
      if (key === '1' || key === '2' || key === '3' || key === '4') {
        const idx = Number(key) - 1;
        const opt = engine.pendingModal.options[idx];
        if (opt && !opt.sold) {
          opt.apply();
          hud.renderOverlay(true);
        }
      }
      return;
    }

    if (engine.mode === 'title' && !hud.titleBlessingsOpen && !hud.chroniclesOpen && key === 'enter') {
      sound.unlock();
      engine.startNewRun();
      hud.renderOverlay(true);
      return;
    }

    // RPG Modals: I = Custom Armoury, T/Tab = Skills & Evolutions, L = Lore Chronicles, Esc/P = Pause
    if (key === 'i') {
      hud.toggleArmory();
      return;
    }
    if (key === 't' || code === 'Tab') {
      hud.toggleSkillTree();
      return;
    }
    if (key === 'l') {
      hud.toggleChronicles();
      return;
    }
    if (code === 'Escape' || key === 'p') {
      hud.togglePause();
      return;
    }

    if (key === 'w' || code === 'ArrowUp') engine.input.up = true;
    if (key === 's' || code === 'ArrowDown') engine.input.down = true;
    if (key === 'a' || code === 'ArrowLeft') engine.input.left = true;
    if (key === 'd' || code === 'ArrowRight') engine.input.right = true;

    if (engine.mode !== 'playing' || engine.paused) return;

    sound.unlock();

    if ((key === 'e' || key === 'enter') && (engine.getNearShrine() || engine.getNearPortal())) {
      engine.interactNearby();
      hud.renderOverlay(true);
      return;
    }

    if (key === 'h') {
      engine.useFlask();
    } else if (key === 'j') {
      engine.input.attack = true;
      engine.triggerAttack();
    } else if (key === 'k') {
      engine.triggerParry();
    } else if (code === 'Space' || code === 'ShiftLeft' || code === 'ShiftRight') {
      engine.triggerDash();
    } else if (key === '1' || key === 'q') {
      engine.castSkill('chrono');
    } else if (key === '2' || key === 'e') {
      engine.castSkill('blink');
    } else if (key === '3' || key === 'r') {
      engine.castSkill('vortex');
    } else if (key === '4' || key === 'f') {
      engine.castSkill('solar');
    } else if (key === '5' || key === 'c') {
      engine.castSkill('cryo');
    } else if (key === '6' || key === 'v') {
      engine.castSkill('clone');
    }
  });

  window.addEventListener('keyup', (e) => {
    const key = e.key.toLowerCase();
    const code = e.code;
    if (key === 'w' || code === 'ArrowUp') engine.input.up = false;
    if (key === 's' || code === 'ArrowDown') engine.input.down = false;
    if (key === 'a' || code === 'ArrowLeft') engine.input.left = false;
    if (key === 'd' || code === 'ArrowRight') engine.input.right = false;
    if (key === 'j') engine.input.attack = false;
  });

  window.addEventListener('blur', () => {
    engine.input.up = false;
    engine.input.down = false;
    engine.input.left = false;
    engine.input.right = false;
    engine.input.attack = false;
  });

  let lastTs = performance.now();
  const frame = (ts: number) => {
    const dt = Math.min(0.05, Math.max(0, (ts - lastTs) / 1000));
    lastTs = ts;

    engine.update(dt);
    renderer.render(ctx, engine);
    hud.syncHud(dt);

    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}
