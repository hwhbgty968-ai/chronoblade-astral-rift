import './style.css';
import { sound } from './game/audio';
import { CANVAS_H, CANVAS_W } from './game/catalogs';
import { GameEngine } from './game/engine';
import { RENDER_H, RENDER_W, Renderer3D } from './game/renderer3d';
import { HudController } from './ui/hud';

function boot(): void {
  const app = document.getElementById('app');
  if (!app) return;

  const stage = document.createElement('div');
  stage.id = 'stage';
  app.appendChild(stage);

  // Full-HD 1280x720 Real-Time 3D WebGL Canvas (Genshin Impact x Zelda Sky-Bridge Engine)
  const canvas = document.createElement('canvas');
  canvas.id = 'game-canvas';
  canvas.width = RENDER_W;
  canvas.height = RENDER_H;
  stage.appendChild(canvas);

  // Crisp 2D Screen-Space Projection Layer (Damage numbers, Z-Lock diamond, Stamina Wheel, Compass Minimap)
  const fxCanvas = document.createElement('canvas');
  fxCanvas.id = 'fx-overlay-canvas';
  fxCanvas.width = RENDER_W;
  fxCanvas.height = RENDER_H;
  stage.appendChild(fxCanvas);
  const fxCtx = fxCanvas.getContext('2d')!;

  const renderer = new Renderer3D(canvas);
  let hud!: HudController;
  const engine = new GameEngine(() => {
    hud?.renderOverlay(false);
  });
  hud = new HudController(stage, engine);

  // 3D Orbit Camera Drag + Quick-Click Attack/Parry Handling
  let draggingCam = false;
  let dragMoved = 0;
  let dragStartX = 0;
  let dragStartY = 0;
  let dragBtn = -1;
  let orbitLeftHeld = false;
  let orbitRightHeld = false;

  const mapMouse = (clientX: number, clientY: number) => {
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    engine.input.mouseX = ((clientX - rect.left) / rect.width) * CANVAS_W;
    engine.input.mouseY = ((clientY - rect.top) / rect.height) * CANVAS_H;
  };

  canvas.addEventListener('pointerdown', (e) => {
    sound.unlock();
    mapMouse(e.clientX, e.clientY);
    if (engine.mode !== 'playing' || engine.paused || engine.pendingModal || engine.activeCutscene) return;

    if (e.button === 1) {
      e.preventDefault();
      engine.toggleLockOn();
      return;
    }

    draggingCam = true;
    dragMoved = 0;
    dragStartX = e.clientX;
    dragStartY = e.clientY;
    dragBtn = e.button;

    if (e.button === 0) {
      engine.input.attack = true;
      engine.triggerAttack();
    }
  });

  window.addEventListener('pointermove', (e) => {
    mapMouse(e.clientX, e.clientY);
    if (!draggingCam) return;
    const dx = e.clientX - dragStartX;
    const dy = e.clientY - dragStartY;
    dragStartX = e.clientX;
    dragStartY = e.clientY;
    dragMoved += Math.hypot(dx, dy);

    // Dragging (especially RMB drag or deliberate LMB drag) smoothly orbits 3D camera 360°!
    if (dragBtn === 2 || dragMoved > 8) {
      engine.input.camYaw += dx * 0.0068;
      renderer.camPitch = Math.max(-0.08, Math.min(0.62, renderer.camPitch + dy * 0.0038));
    }
  });

  window.addEventListener('pointerup', (e) => {
    if (e.button === 0) engine.input.attack = false;
    if (draggingCam && dragBtn === 2 && dragMoved < 10) {
      // Quick Right-Click triggers Perfect Parry!
      engine.triggerParry();
    }
    draggingCam = false;
    dragBtn = -1;
  });

  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  window.addEventListener('keydown', (e) => {
    const key = e.key.toLowerCase();
    const code = e.code;

    if (code === 'Space' || code.startsWith('Arrow') || code === 'Tab') {
      e.preventDefault();
    }

    // Active Cutscene navigation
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
      engine.startOpenWorld(false);
      hud.renderOverlay(true);
      return;
    }

    // RPG Modals: I = 3D Custom Armoury, M = Open World Map, T/Tab = Skill Mastery, L = Chronicles, Esc/P = Pause
    if (key === 'i') {
      hud.toggleArmory();
      return;
    }
    if (key === 'm') {
      hud.toggleWorldMap();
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

    // Movement & 3D Camera Orbit Arrows
    if (key === 'w' || code === 'ArrowUp') engine.input.up = true;
    if (key === 's' || code === 'ArrowDown') engine.input.down = true;
    if (key === 'a') engine.input.left = true;
    if (key === 'd') engine.input.right = true;
    if (code === 'ArrowLeft') orbitLeftHeld = true;
    if (code === 'ArrowRight') orbitRightHeld = true;
    if (code === 'ShiftLeft' || code === 'ShiftRight') {
      engine.input.sprint = true;
    }

    if (engine.mode !== 'playing' || engine.paused) return;

    sound.unlock();

    if ((key === 'e' || key === 'enter') && (engine.getNearShrine() || engine.getNearPortal())) {
      engine.interactNearby();
      hud.renderOverlay(true);
      return;
    }

    if (code === 'Space') {
      // Zelda Jump -> Mid-Air Astral Paraglider!
      engine.triggerJumpOrGlide();
    } else if (code === 'ShiftLeft' || code === 'ShiftRight') {
      // Genshin/Zelda Dodge-Dash (triggers Flurry Rush on tight dodge!)
      engine.triggerDash();
    } else if (key === 'g') {
      // Active Equipped Weapon Gear Art!
      engine.castGearArt();
    } else if (key === 'x') {
      // Zelda Z-Target Lock-On!
      engine.toggleLockOn();
    } else if (key === 'h') {
      engine.useFlask();
    } else if (key === 'j') {
      engine.input.attack = true;
      engine.triggerAttack();
    } else if (key === 'k') {
      engine.triggerParry();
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
    if (key === 'a') engine.input.left = false;
    if (key === 'd') engine.input.right = false;
    if (code === 'ArrowLeft') orbitLeftHeld = false;
    if (code === 'ArrowRight') orbitRightHeld = false;
    if (code === 'ShiftLeft' || code === 'ShiftRight') engine.input.sprint = false;
    if (key === 'j') engine.input.attack = false;
  });

  window.addEventListener('blur', () => {
    engine.input.up = false;
    engine.input.down = false;
    engine.input.left = false;
    engine.input.right = false;
    engine.input.sprint = false;
    engine.input.attack = false;
    orbitLeftHeld = false;
    orbitRightHeld = false;
  });

  let lastTs = performance.now();
  const frame = (ts: number) => {
    const dt = Math.min(0.05, Math.max(0, (ts - lastTs) / 1000));
    lastTs = ts;

    if (orbitLeftHeld) engine.input.camYaw -= dt * 2.2;
    if (orbitRightHeld) engine.input.camYaw += dt * 2.2;

    engine.update(dt);
    renderer.render(engine, fxCtx);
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
