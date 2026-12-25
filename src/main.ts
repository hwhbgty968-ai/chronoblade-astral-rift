import './style.css';
import { sound } from './game/audio';
import { CANVAS_H, CANVAS_W } from './game/catalogs';
import { GameEngine } from './game/engine';
import { PixelRenderer } from './game/renderer';
import { HudController } from './ui/hud';

function boot(): void {
  const app = document.getElementById('app');
  if (!app) return;

  const stage = document.createElement('div');
  stage.id = 'stage';
  app.appendChild(stage);

  const canvas = document.createElement('canvas');
  canvas.id = 'game-canvas';
  canvas.width = CANVAS_W;
  canvas.height = CANVAS_H;
  stage.appendChild(canvas);

  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;

  const renderer = new PixelRenderer();
  let hud!: HudController;
  const engine = new GameEngine(() => {
    hud?.renderOverlay(false);
  });
  hud = new HudController(stage, engine);

  // Map viewport client coords to crisp 480x270 canvas coords
  const mapMouse = (clientX: number, clientY: number) => {
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    engine.input.mouseX = ((clientX - rect.left) / rect.width) * CANVAS_W;
    engine.input.mouseY = ((clientY - rect.top) / rect.height) * CANVAS_H;
  };

  canvas.addEventListener('pointermove', (e) => {
    mapMouse(e.clientX, e.clientY);
  });

  canvas.addEventListener('pointerdown', (e) => {
    sound.unlock();
    mapMouse(e.clientX, e.clientY);
    if (engine.mode !== 'playing' || engine.paused || engine.pendingModal) return;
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

  // Keyboard bindings
  window.addEventListener('keydown', (e) => {
    const key = e.key.toLowerCase();
    const code = e.code;

    // Prevent scrolling on Space / Arrow keys / Tab
    if (code === 'Space' || code.startsWith('Arrow') || code === 'Tab') {
      e.preventDefault();
    }

    // Choice modal keyboard selection (1, 2, 3)
    if (engine.pendingModal) {
      if (key === '1' || key === '2' || key === '3') {
        const idx = Number(key) - 1;
        engine.pendingModal.options[idx]?.apply();
        hud.renderOverlay(true);
      }
      return;
    }

    // Start game on Enter from title screen
    if (engine.mode === 'title' && !hud.titleBlessingsOpen && key === 'enter') {
      sound.unlock();
      engine.startNewRun();
      hud.renderOverlay(true);
      return;
    }

    // Toggle Skill Mastery Tree (T or Tab)
    if (key === 't' || code === 'Tab') {
      hud.toggleSkillTree();
      return;
    }

    // Toggle Pause / Close Skill Tree (Esc or P)
    if (code === 'Escape' || key === 'p') {
      hud.togglePause();
      return;
    }

    // Movement state
    if (key === 'w' || code === 'ArrowUp') engine.input.up = true;
    if (key === 's' || code === 'ArrowDown') engine.input.down = true;
    if (key === 'a' || code === 'ArrowLeft') engine.input.left = true;
    if (key === 'd' || code === 'ArrowRight') engine.input.right = true;

    if (engine.mode !== 'playing' || engine.paused) return;

    sound.unlock();

    // Portal interaction (E when near portal, or Enter)
    if ((key === 'e' || key === 'enter') && engine.getNearPortal()) {
      engine.interactPortal();
      hud.renderOverlay(true);
      return;
    }

    // Combat actions
    if (key === 'j') {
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

  // Main 60fps simulation + pixel render loop
  let lastTs = performance.now();
  const frame = (ts: number) => {
    const dt = Math.min(0.05, Math.max(0, (ts - lastTs) / 1000));
    lastTs = ts;

    engine.update(dt);
    renderer.render(ctx, engine);
    hud.syncHud();

    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}
