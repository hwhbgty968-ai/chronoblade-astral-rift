import { CANVAS_H, CANVAS_W, TILE, WORLD_H, WORLD_W } from './catalogs';
import { drawEnemyIllustrated, drawHeroIllustrated } from './characterArt';
import type { GameEngine } from './engine';
import type { DestructibleProp, Enemy, FloorDecal, PendingSpawn, ShadowClone, ShrineProp, SkillZone } from './types';

export const RENDER_W = 1280;
export const RENDER_H = 720;
const SCALE_X = RENDER_W / CANVAS_W; // 2.6667
const SCALE_Y = RENDER_H / CANVAS_H; // 2.6667

function hash2d(x: number, y: number): number {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  n = (n ^ (n >> 13)) * 1274126177;
  return ((n ^ (n >> 16)) >>> 0) / 4294967295;
}

/**
 * Full-HD (1280x720) Painted Dark-Fantasy Illustrated Arena Renderer.
 * Zero pixelation — smooth anti-aliased brushwork, cosmic nebula backdrop with giant
 * rotating Golden Astral Clockwork Portal, layered stone masonry, reflective puddles,
 * articulated custom armor, volumetric lighting, and atmospheric biome weather.
 */
export class IllustratedRenderer {
  private lightCanvas: HTMLCanvasElement;
  private lightCtx: CanvasRenderingContext2D;
  private floorCache: HTMLCanvasElement | null = null;
  private floorBiomeId = -1;

  constructor() {
    this.lightCanvas = document.createElement('canvas');
    this.lightCanvas.width = 480;
    this.lightCanvas.height = 270;
    this.lightCtx = this.lightCanvas.getContext('2d')!;
  }

  private ensureFloorCache(engine: GameEngine): HTMLCanvasElement {
    const b = engine.biome;
    if (this.floorCache && this.floorBiomeId === b.id) return this.floorCache;

    // 2x Hi-Res painted stone viaduct floor cache!
    const s = 2;
    const c = document.createElement('canvas');
    c.width = WORLD_W * s;
    c.height = WORLD_H * s;
    const ctx = c.getContext('2d')!;
    ctx.scale(s, s);

    // Base deep stone tone
    ctx.fillStyle = b.floorA;
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);

    const cols = Math.ceil(WORLD_W / TILE);
    const rows = Math.ceil(WORLD_H / TILE);

    for (let r = 0; r < rows; r++) {
      for (let col = 0; col < cols; col++) {
        const x = col * TILE;
        const y = r * TILE;
        const h = hash2d(col + b.id * 97, r + b.id * 53);
        const h2 = hash2d(col * 3 + 11, r * 5 + b.id * 19);

        // Varied cut-stone flagstone slab with subtle gradient
        const grad = ctx.createLinearGradient(x, y, x + TILE, y + TILE);
        const baseA = (col + r) % 2 === 0 ? b.floorA : b.floorB;
        grad.addColorStop(0, baseA);
        grad.addColorStop(1, h > 0.5 ? b.floorB : b.floorA);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.roundRect(x + 0.6, y + 0.6, TILE - 1.2, TILE - 1.2, 1.8);
        ctx.fill();

        // Top-left stone bevel highlight & recessed mortar seam
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.055)';
        ctx.lineWidth = 0.7;
        ctx.beginPath();
        ctx.moveTo(x + 1.5, y + TILE - 2);
        ctx.lineTo(x + 1.5, y + 1.5);
        ctx.lineTo(x + TILE - 2, y + 1.5);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(3, 6, 12, 0.42)';
        ctx.lineWidth = 0.8;
        ctx.strokeRect(x + 0.4, y + 0.4, TILE - 0.8, TILE - 0.8);

        // Painted moss / ash / gold-vein / reflective rain puddle accents!
        if (h > 0.86) {
          ctx.fillStyle = b.floorAccent;
          ctx.globalAlpha = 0.55;
          ctx.beginPath();
          ctx.ellipse(x + 6 + h2 * 4, y + 7 + h2 * 3, 4.5, 2.2, h2 * Math.PI, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 1;
        } else if (h < 0.09) {
          // Subtle diagonal stone fracture crack
          ctx.strokeStyle = 'rgba(4, 7, 13, 0.45)';
          ctx.lineWidth = 0.7;
          ctx.beginPath();
          ctx.moveTo(x + 3, y + 4);
          ctx.lineTo(x + 8, y + 9);
          ctx.lineTo(x + 12, y + 11);
          ctx.stroke();
        } else if (b.weather === 'rain' && h > 0.42 && h < 0.48) {
          // Reflective rain puddle catching cosmic sky-light (like reference bridge!)
          const pg = ctx.createRadialGradient(x + 8, y + 8, 1, x + 8, y + 8, 6.5);
          pg.addColorStop(0, 'rgba(94, 234, 212, 0.19)');
          pg.addColorStop(1, 'rgba(14, 116, 144, 0.03)');
          ctx.fillStyle = pg;
          ctx.beginPath();
          ctx.ellipse(x + 8, y + 8, 6, 4.2, h2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // Grand Inlaid Golden Astral Clockwork Compass Medallion at chamber center!
    const cx = WORLD_W * 0.5;
    const cy = WORLD_H * 0.52;
    ctx.save();
    ctx.strokeStyle = b.wallTrim;
    ctx.globalAlpha = 0.28;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(cx, cy, 68, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(cx, cy, 52, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, 24, 0, Math.PI * 2);
    ctx.stroke();

    // 12 Roman Clock radial divisions
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const r0 = i % 3 === 0 ? 24 : 52;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
      ctx.lineTo(cx + Math.cos(a) * 68, cy + Math.sin(a) * 68);
      ctx.stroke();
    }
    ctx.restore();

    this.floorCache = c;
    this.floorBiomeId = b.id;
    return c;
  }

  public render(ctx: CanvasRenderingContext2D, engine: GameEngine): void {
    const b = engine.biome;
    ctx.imageSmoothingEnabled = true;

    let sx = 0;
    let sy = 0;
    if (engine.shakeTime > 0) {
      const mag = engine.shakeIntensity * Math.min(1, engine.shakeTime * 7);
      sx = (Math.random() - 0.5) * 2 * mag;
      sy = (Math.random() - 0.5) * 2 * mag;
    }
    const camX = engine.camX + sx;
    const camY = engine.camY + sy;

    ctx.save();
    ctx.scale(SCALE_X, SCALE_Y);

    // 0. Deep Cosmic Abyss Backdrop (visible behind northern viaduct arch & hazards)
    const sky = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
    if (b.id === 1) {
      sky.addColorStop(0, '#12080a');
      sky.addColorStop(1, '#26100b');
    } else if (b.id === 2) {
      sky.addColorStop(0, '#070b1a');
      sky.addColorStop(1, '#121c36');
    } else {
      sky.addColorStop(0, '#060c16');
      sky.addColorStop(1, '#0e1f26');
    }
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    ctx.save();
    ctx.translate(-camX, -camY);

    // 1. Hi-Res Painted Stone Viaduct Floor
    const floor = this.ensureFloorCache(engine);
    ctx.drawImage(floor, 0, 0, WORLD_W, WORLD_H);

    // Subtle pulsing central clockwork sigil
    const cx = WORLD_W * 0.5;
    const cy = WORLD_H * 0.52;
    const sigilPulse = 0.14 + Math.sin(engine.time * 2.4) * 0.06 + (engine.roomCleared ? 0.18 : 0);
    ctx.save();
    ctx.strokeStyle = b.wallTrim;
    ctx.globalAlpha = sigilPulse;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(cx, cy, 52, engine.time * 0.22, engine.time * 0.22 + Math.PI * 1.4);
    ctx.stroke();
    ctx.restore();

    // 1.5 Persistent Battlefield Decals
    for (const dc of engine.decals) {
      this.drawDecal(ctx, dc);
    }

    // 2. Elemental Chasm Hazards (Molten Magma / Abyssal Tide / Void Rift)
    for (const w of engine.walls) {
      if (w.kind !== 'hazard') continue;
      ctx.save();
      ctx.fillStyle = '#05080f';
      ctx.beginPath();
      ctx.roundRect(w.x - 1.5, w.y - 1.5, w.w + 3, w.h + 3, 4);
      ctx.fill();

      const hg = ctx.createLinearGradient(w.x, w.y, w.x, w.y + w.h);
      hg.addColorStop(0, '#070d14');
      hg.addColorStop(0.28, b.hazardColor);
      hg.addColorStop(1, b.hazardGlow);
      ctx.fillStyle = hg;
      ctx.beginPath();
      ctx.roundRect(w.x, w.y, w.w, w.h, 3);
      ctx.fill();

      // Animated liquid shimmer waves
      ctx.strokeStyle = b.hazardGlow;
      ctx.globalAlpha = 0.55;
      ctx.lineWidth = 1.1;
      for (let wy = w.y + 7; wy < w.y + w.h - 4; wy += 8) {
        const shift = Math.sin(engine.time * 2.8 + wy * 0.35) * 6;
        ctx.beginPath();
        ctx.moveTo(w.x + 6 + shift, wy);
        ctx.quadraticCurveTo(w.x + w.w * 0.5 + shift, wy - 2, w.x + w.w - 6 + shift, wy);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 3. Ground Spell Zones, Incoming Wave Spawn Runes & Enemy Telegraphs
    for (const z of engine.zones) this.drawZoneGround(ctx, z, engine.time);
    for (const sp of engine.pendingSpawns) this.drawPendingSpawn(ctx, sp, engine.time);
    for (const e of engine.enemies) {
      if (e.telegraphTimer > 0) this.drawEnemyTelegraph(ctx, e);
    }

    // 4. Sculpted Stone Walls, Balustrades, Pillars & Colossal Northern Astral Clockwork Arch!
    this.drawArchitecture(ctx, engine);

    // 5. Ornate Iron Wall Braziers with volumetric warm/cyan flame
    for (const t of engine.torches) {
      const flick = Math.sin(engine.time * 13 + t.phase) * 1.4;
      ctx.fillStyle = '#0c1220';
      ctx.beginPath();
      ctx.roundRect(t.x - 4.5, t.y - 3.5, 9, 4.5, 1.5);
      ctx.fill();
      ctx.fillStyle = '#f5b942';
      ctx.fillRect(t.x - 3.5, t.y - 3, 7, 1);

      const fg = ctx.createRadialGradient(t.x, t.y - 6, 0.5, t.x, t.y - 6, 6.5);
      fg.addColorStop(0, '#fffbeb');
      fg.addColorStop(0.45, b.torchColor);
      fg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.arc(t.x, t.y - 6.5 - flick * 0.3, 6.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // 6. Swirling Rift Portals & Interactive World Shrines
    const nearPortal = engine.getNearPortal();
    for (const pt of engine.portals) {
      this.drawPortal(ctx, pt.x, pt.y, pt.r, pt.color, pt.label, nearPortal?.id === pt.id, engine.time);
    }
    const nearShrine = engine.getNearShrine();
    for (const sh of engine.shrines) {
      this.drawShrine(ctx, sh, nearShrine?.id === sh.id, engine.time, camX);
    }

    // 7. Illustrated Destructible Props (Crates, Arcane Urns, Powder Kegs)
    for (const pr of engine.props) {
      this.drawPropIllustrated(ctx, pr);
    }

    // 8. Illustrated Pickups & Gleaming Relic Chests
    this.drawPickups(ctx, engine);

    // 9. Dash / Blink Illustrated Silhouette Afterimages
    for (const af of engine.afterimages) {
      const alpha = (af.life / af.maxLife) * 0.4;
      drawHeroIllustrated(ctx, {
        x: af.x,
        y: af.y,
        aimAngle: af.facingLeft ? Math.PI : 0,
        walkCycle: 0,
        moving: false,
        time: engine.time,
        equipped: engine.player.equipped,
        dye: engine.player.dye,
        weaponTier: engine.player.weaponTier,
        attackSwingTimer: 0,
        attackSwingDir: 1,
        parryTimer: 0,
        parryRiposteTimer: 0,
        hurtFlash: 0,
        invulnTimer: 0,
        dashTimer: 0,
        solarBladesTimer: 0,
        solarBladesAngle: 0,
        solarBladeCount: 0,
        isClone: true,
        alpha,
      });
    }

    // 10. Y-Sorted Articulated Entities: Hero, Shadow Clones, Enemies, Bosses, Glacial Spires
    type RenderItem = { y: number; draw: () => void };
    const drawList: RenderItem[] = [];

    for (const z of engine.zones) {
      if (z.kind === 'glacial_spire') {
        drawList.push({ y: z.y, draw: () => this.drawGlacialSpire(ctx, z, engine.time) });
      }
    }
    for (const cl of engine.clones) {
      drawList.push({ y: cl.y, draw: () => this.drawClone(ctx, cl, engine) });
    }
    for (const e of engine.enemies) {
      drawList.push({ y: e.y, draw: () => drawEnemyIllustrated(ctx, e, engine.time) });
    }

    const p = engine.player;
    drawList.push({
      y: p.y,
      draw: () =>
        drawHeroIllustrated(ctx, {
          x: p.x,
          y: p.y,
          aimAngle: p.aimAngle,
          walkCycle: p.walkCycle,
          moving: Math.hypot(p.vx, p.vy) > 12,
          time: engine.time,
          equipped: p.equipped,
          dye: p.dye,
          weaponTier: p.weaponTier,
          attackSwingTimer: p.attackSwingTimer,
          attackSwingDir: p.attackSwingDir,
          parryTimer: p.parryTimer,
          parryRiposteTimer: p.parryRiposteTimer,
          hurtFlash: p.hurtFlash,
          invulnTimer: p.invulnTimer,
          dashTimer: p.dashTimer,
          solarBladesTimer: p.solarBladesTimer,
          solarBladesAngle: p.solarBladesAngle,
          solarBladeCount: p.solarBladeCount,
          scarf: p.scarf,
          scarfB: p.scarfB,
        }),
    });

    drawList.sort((a, bItem) => a.y - bItem.y);
    for (const item of drawList) item.draw();

    // 10.5 Tactical Enemy Beams (Rift Weaver Heal Tethers & Astral Obelisk Lasers)
    this.drawTacticalBeams(ctx, engine);

    // 11. Orbital Solar Beam Pillar
    for (const z of engine.zones) {
      if (z.kind === 'solar') {
        const age = z.maxLife - z.life;
        if (age < 0.55) {
          const t = 1 - age / 0.55;
          const beamW = Math.max(4, z.r * 0.85 * t);
          ctx.save();
          const bg = ctx.createLinearGradient(z.x - beamW, 0, z.x + beamW, 0);
          bg.addColorStop(0, 'rgba(251,146,60,0)');
          bg.addColorStop(0.5, `rgba(255,251,235,${0.92 * t})`);
          bg.addColorStop(1, 'rgba(251,146,60,0)');
          ctx.fillStyle = bg;
          ctx.fillRect(z.x - beamW, z.y - 250, beamW * 2, 255);
          ctx.restore();
        }
      }
    }

    // 12. Sweeping Multi-Layer Crescent Energy Slash Arcs
    for (const sl of engine.slashes) {
      const alpha = sl.life / sl.maxLife;
      ctx.save();
      ctx.translate(sl.x, sl.y);
      ctx.rotate(sl.angle);
      const rad = sl.radius * (0.86 + (1 - alpha) * 0.16);
      ctx.strokeStyle = sl.color;
      ctx.globalAlpha = alpha * 0.45;
      ctx.lineWidth = sl.thickness * 2.1 * alpha + 2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, rad, -sl.span * 0.52, sl.span * 0.52);
      ctx.stroke();

      ctx.strokeStyle = sl.color;
      ctx.globalAlpha = alpha * 0.92;
      ctx.lineWidth = sl.thickness * alpha + 1;
      ctx.beginPath();
      ctx.arc(0, 0, rad, -sl.span * 0.48, sl.span * 0.48);
      ctx.stroke();

      ctx.strokeStyle = '#ffffff';
      ctx.globalAlpha = alpha;
      ctx.lineWidth = Math.max(1.2, sl.thickness * 0.38 * alpha);
      ctx.beginPath();
      ctx.arc(0, 0, rad + 0.8, -sl.span * 0.4, sl.span * 0.4);
      ctx.stroke();
      ctx.restore();
    }

    // 13. Shockwave Rings
    for (const rg of engine.rings) {
      const alpha = Math.max(0, rg.life / rg.maxLife);
      ctx.save();
      ctx.strokeStyle = rg.color;
      ctx.globalAlpha = alpha * 0.9;
      ctx.lineWidth = Math.max(1, rg.lineWidth * alpha);
      ctx.beginPath();
      ctx.arc(rg.x, rg.y, rg.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 14. Jagged Lightning Bolts
    for (const bt of engine.bolts) {
      if (bt.points.length < 2) continue;
      const alpha = bt.life / bt.maxLife;
      ctx.save();
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.strokeStyle = bt.color;
      ctx.globalAlpha = alpha * 0.78;
      ctx.lineWidth = bt.width + 2.4;
      ctx.beginPath();
      ctx.moveTo(bt.points[0].x, bt.points[0].y);
      for (let i = 1; i < bt.points.length; i++) ctx.lineTo(bt.points[i].x, bt.points[i].y);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.globalAlpha = alpha;
      ctx.lineWidth = Math.max(1, bt.width * 0.55);
      ctx.stroke();
      ctx.restore();
    }

    // 15. Glowing Projectiles
    for (const pr of engine.projectiles) {
      ctx.save();
      const spd = Math.hypot(pr.vx, pr.vy) || 1;
      const tx = pr.x - (pr.vx / spd) * 10;
      const ty = pr.y - (pr.vy / spd) * 10;
      const tg = ctx.createLinearGradient(tx, ty, pr.x, pr.y);
      tg.addColorStop(0, 'rgba(0,0,0,0)');
      tg.addColorStop(1, pr.color);
      ctx.strokeStyle = tg;
      ctx.lineWidth = pr.r * 1.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(pr.x, pr.y);
      ctx.stroke();

      ctx.fillStyle = pr.color;
      ctx.beginPath();
      ctx.arc(pr.x, pr.y, pr.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = pr.coreColor;
      ctx.beginPath();
      ctx.arc(pr.x, pr.y, Math.max(1.5, pr.r * 0.52), 0, Math.PI * 2);
      ctx.fill();

      if (pr.frozenInChrono) {
        ctx.strokeStyle = '#38e8ff';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.arc(pr.x, pr.y, pr.r + 2.6, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 16. Soft Glowing Particles
    for (const pt of engine.particles) {
      const alpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, Math.max(0.8, pt.size * 0.65), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    ctx.restore(); // End world-space transform

    // 16.5 Dynamic Biome Weather
    this.drawWeather(ctx, engine);

    // 17. Dynamic HD Volumetric Lighting & Low-HP Heartbeat Pulse
    this.renderLightingPass(ctx, engine, camX, camY);

    // 18. Crisp High-HD Floating Combat Typography
    ctx.save();
    ctx.translate(-camX, -camY);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const ft of engine.texts) {
      const alpha = Math.min(1, (ft.life / ft.maxLife) * 1.6);
      const pxSize = Math.max(6.8, 7.6 * ft.scale);
      ctx.font = `800 ${pxSize}px system-ui, -apple-system, "Segoe UI", sans-serif`;
      ctx.globalAlpha = alpha;
      ctx.lineWidth = 2.4;
      ctx.strokeStyle = 'rgba(5, 8, 16, 0.92)';
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.restore();
    ctx.globalAlpha = 1;

    // 19. Screen Flash (edge-weighted so combat colors stay crisp!), North Portal Compass & Arcane Reticle
    if (engine.screenFlash > 0.01) {
      ctx.save();
      const fg = ctx.createRadialGradient(
        CANVAS_W * 0.5,
        CANVAS_H * 0.5,
        CANVAS_H * 0.24,
        CANVAS_W * 0.5,
        CANVAS_H * 0.5,
        CANVAS_W * 0.62
      );
      fg.addColorStop(0, 'rgba(0,0,0,0)');
      fg.addColorStop(1, engine.screenFlashColor);
      ctx.fillStyle = fg;
      ctx.globalAlpha = Math.min(0.44, engine.screenFlash * 1.15);
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
      ctx.restore();
    }

    if (engine.mode === 'playing' && engine.roomCleared && engine.portals.length > 0 && engine.portals[0].y < camY + 12) {
      const pulse = 0.68 + Math.sin(engine.time * 6) * 0.32;
      const bob = Math.sin(engine.time * 6) * 1.5;
      ctx.save();
      ctx.globalAlpha = pulse;
      ctx.font = '800 6.5px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = 'rgba(9, 14, 24, 0.88)';
      ctx.beginPath();
      ctx.roundRect(CANVAS_W / 2 - 58, 28 + bob, 116, 12, 3);
      ctx.fill();
      ctx.strokeStyle = '#f5b942';
      ctx.lineWidth = 0.9;
      ctx.stroke();
      ctx.fillStyle = '#fde047';
      ctx.fillText('▲ RIFT PORTALS NORTH ▲', CANVAS_W / 2, 34 + bob);
      ctx.restore();
    }

    if (engine.mode === 'playing' && !engine.paused && !engine.pendingModal && !engine.activeCutscene) {
      this.drawReticle(ctx, engine.input.mouseX, engine.input.mouseY, engine.player.parryRiposteTimer > 0, engine.getActiveDye().trimGlow);
    }

    ctx.restore(); // End HD scale transform
  }

  private drawArchitecture(ctx: CanvasRenderingContext2D, engine: GameEngine): void {
    const b = engine.biome;
    const t = engine.time;

    // Colossal Rotating Golden Astral Clockwork Portal looming behind North Wall (reference image tribute!)
    const clockX = WORLD_W * 0.5;
    const clockY = 20;
    ctx.save();
    ctx.globalAlpha = 0.38;
    const vg = ctx.createRadialGradient(clockX, clockY, 4, clockX, clockY, 64);
    vg.addColorStop(0, '#38e8ff');
    vg.addColorStop(0.55, '#1e3a5f');
    vg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = vg;
    ctx.beginPath();
    ctx.arc(clockX, clockY, 64, 0, Math.PI * 2);
    ctx.fill();

    ctx.globalAlpha = 0.65;
    ctx.strokeStyle = '#f5b942';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(clockX, clockY, 54, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(clockX, clockY, 43, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 12; i++) {
      const a = t * 0.14 + (i / 12) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(clockX + Math.cos(a) * 43, clockY + Math.sin(a) * 43);
      ctx.lineTo(clockX + Math.cos(a) * 54, clockY + Math.sin(a) * 54);
      ctx.stroke();
    }
    ctx.restore();

    // Sculpted 3D Walls & Ornate Fluted Pillars
    for (const w of engine.walls) {
      if (w.kind === 'hazard') continue;
      // Soft drop shadow
      ctx.fillStyle = 'rgba(3, 6, 12, 0.42)';
      ctx.fillRect(w.x + 2, w.y + w.h, w.w, 7);

      const faceH = Math.min(11, Math.floor(w.h * 0.4));
      const topG = ctx.createLinearGradient(w.x, w.y, w.x, w.y + w.h - faceH);
      topG.addColorStop(0, b.wallTop);
      topG.addColorStop(1, b.wallFace);
      ctx.fillStyle = topG;
      ctx.fillRect(w.x, w.y, w.w, w.h - faceH);

      ctx.fillStyle = b.wallFace;
      ctx.fillRect(w.x, w.y + w.h - faceH, w.w, faceH);

      // Cut stone arch/masonry grooves
      ctx.strokeStyle = 'rgba(0,0,0,0.34)';
      ctx.lineWidth = 0.8;
      for (let bx = w.x + 12; bx < w.x + w.w - 4; bx += 18) {
        ctx.beginPath();
        ctx.moveTo(bx, w.y + w.h - faceH);
        ctx.lineTo(bx, w.y + w.h);
        ctx.stroke();
      }

      // Glowing inlaid rune trim along wall cornice
      ctx.fillStyle = b.wallTrim;
      ctx.globalAlpha = w.kind === 'pillar' ? 0.72 : 0.45;
      ctx.fillRect(w.x + 1, w.y + w.h - faceH - 1, w.w - 2, 1.5);
      ctx.globalAlpha = 1;

      if (w.kind === 'pillar') {
        // Carved diamond rune medallion on pillar cap
        ctx.save();
        ctx.strokeStyle = b.wallTrim;
        ctx.globalAlpha = 0.45 + Math.sin(t * 2.8 + w.x) * 0.16;
        ctx.lineWidth = 1.1;
        const pcx = w.x + w.w * 0.5;
        const pcy = w.y + (w.h - faceH) * 0.5;
        ctx.beginPath();
        ctx.moveTo(pcx, pcy - 5);
        ctx.lineTo(pcx + 5, pcy);
        ctx.lineTo(pcx, pcy + 5);
        ctx.lineTo(pcx - 5, pcy);
        ctx.closePath();
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  private drawPropIllustrated(ctx: CanvasRenderingContext2D, pr: DestructibleProp): void {
    ctx.save();
    ctx.fillStyle = 'rgba(4,7,14,0.42)';
    ctx.beginPath();
    ctx.ellipse(pr.x, pr.y + 6.5, 8, 3.2, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#070b12';
    ctx.lineWidth = 1.1;
    if (pr.kind === 'crate') {
      ctx.fillStyle = pr.hurtFlash > 0 ? '#ffffff' : '#6e4724';
      ctx.beginPath();
      ctx.roundRect(pr.x - 7, pr.y - 7, 14, 14, 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#3b2410';
      ctx.beginPath();
      ctx.moveTo(pr.x - 6, pr.y - 6);
      ctx.lineTo(pr.x + 6, pr.y + 6);
      ctx.moveTo(pr.x + 6, pr.y - 6);
      ctx.lineTo(pr.x - 6, pr.y + 6);
      ctx.stroke();
    } else if (pr.kind === 'urn') {
      // Glowing Azure Arcane Amphora
      ctx.fillStyle = pr.hurtFlash > 0 ? '#ffffff' : '#0e5a74';
      ctx.beginPath();
      ctx.ellipse(pr.x, pr.y, 6, 7.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#38e8ff';
      ctx.beginPath();
      ctx.arc(pr.x, pr.y - 1, 2.4, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Volatile Crimson Ember Barrel
      ctx.fillStyle = pr.hurtFlash > 0 ? '#ffffff' : '#991b1b';
      ctx.beginPath();
      ctx.roundRect(pr.x - 6, pr.y - 7, 12, 14, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(pr.x - 6, pr.y - 3, 12, 2);
      ctx.fillRect(pr.x - 6, pr.y + 2, 12, 2);
    }
    ctx.restore();
  }

  private drawPickups(ctx: CanvasRenderingContext2D, engine: GameEngine): void {
    for (const pk of engine.pickups) {
      const bobY = Math.sin(pk.bob) * 2;
      ctx.fillStyle = 'rgba(4,7,14,0.38)';
      ctx.beginPath();
      ctx.ellipse(pk.x, pk.y + 5.5, pk.kind === 'chest' ? 10 : 4.2, 2.2, 0, 0, Math.PI * 2);
      ctx.fill();

      if (pk.kind === 'chest') {
        const grad = ctx.createLinearGradient(pk.x, pk.y - 58, pk.x, pk.y + 4);
        grad.addColorStop(0, 'rgba(250,204,21,0)');
        grad.addColorStop(1, 'rgba(250,204,21,0.36)');
        ctx.fillStyle = grad;
        ctx.fillRect(pk.x - 9, pk.y - 58, 18, 62);

        ctx.fillStyle = '#78350f';
        ctx.strokeStyle = '#070b12';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.roundRect(pk.x - 8.5, pk.y - 6 + bobY * 0.4, 17, 12, 2.5);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#f5b942';
        ctx.fillRect(pk.x - 8.5, pk.y - 1 + bobY * 0.4, 17, 2.2);
        ctx.fillStyle = '#38e8ff';
        ctx.beginPath();
        ctx.arc(pk.x, pk.y + bobY * 0.4, 2.3, 0, Math.PI * 2);
        ctx.fill();
      } else if (pk.kind === 'flask') {
        ctx.fillStyle = '#f43f5e';
        ctx.strokeStyle = '#090d16';
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.arc(pk.x, pk.y + bobY, 3.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#f5b942';
        ctx.fillRect(pk.x - 1.5, pk.y - 5.2 + bobY, 3, 2);
      } else if (pk.kind === 'hp') {
        ctx.fillStyle = '#4ade80';
        ctx.beginPath();
        ctx.arc(pk.x, pk.y + bobY, 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(pk.x - 0.8, pk.y - 0.8 + bobY, 1, 0, Math.PI * 2);
        ctx.fill();
      } else if (pk.kind === 'mana') {
        ctx.fillStyle = '#38e8ff';
        ctx.beginPath();
        ctx.moveTo(pk.x, pk.y - 4 + bobY);
        ctx.lineTo(pk.x + 3.2, pk.y + bobY);
        ctx.lineTo(pk.x, pk.y + 4 + bobY);
        ctx.lineTo(pk.x - 3.2, pk.y + bobY);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.fillStyle = '#facc15';
        ctx.strokeStyle = '#78350f';
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.arc(pk.x, pk.y + bobY, 2.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }
  }

  private drawClone(ctx: CanvasRenderingContext2D, cl: ShadowClone, engine: GameEngine): void {
    drawHeroIllustrated(ctx, {
      x: cl.x,
      y: cl.y,
      aimAngle: cl.facingLeft ? Math.PI : 0,
      walkCycle: cl.walkCycle,
      moving: true,
      time: engine.time,
      equipped: engine.player.equipped,
      dye: engine.player.dye,
      weaponTier: engine.player.weaponTier,
      attackSwingTimer: 0,
      attackSwingDir: 1,
      parryTimer: 0,
      parryRiposteTimer: 0,
      hurtFlash: 0,
      invulnTimer: 0,
      dashTimer: 0,
      solarBladesTimer: 0,
      solarBladesAngle: 0,
      solarBladeCount: 0,
      scarf: cl.scarf,
      isClone: true,
      alpha: 0.78,
    });
    const pct = Math.max(0, cl.life / cl.maxLife);
    ctx.fillStyle = 'rgba(7,11,20,0.85)';
    ctx.fillRect(cl.x - 8, cl.y - 17, 16, 2.4);
    ctx.fillStyle = '#fde047';
    ctx.fillRect(cl.x - 8, cl.y - 17, 16 * pct, 2.4);
  }

  private drawTacticalBeams(ctx: CanvasRenderingContext2D, engine: GameEngine): void {
    for (const e of engine.enemies) {
      if (e.healTargetId !== undefined) {
        const ally = engine.enemies.find((a) => a.id === e.healTargetId);
        if (ally) {
          ctx.save();
          ctx.strokeStyle = '#34d399';
          ctx.globalAlpha = 0.68;
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.moveTo(e.x, e.y - 3);
          ctx.lineTo(ally.x, ally.y - 3);
          ctx.stroke();
          ctx.strokeStyle = '#a7f3d0';
          ctx.lineWidth = 1;
          ctx.stroke();
          const t = (engine.time * 2.4 + e.id) % 1;
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(e.x + (ally.x - e.x) * t, e.y - 3 + (ally.y - e.y) * t, 2, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }
      if (e.kind === 'laser_obelisk' && e.laserAngle !== undefined) {
        const lx2 = e.x + Math.cos(e.laserAngle) * 240;
        const ly2 = e.y + Math.sin(e.laserAngle) * 240;
        if ((e.laserFire ?? 0) > 0) {
          ctx.save();
          ctx.strokeStyle = '#f43f5e';
          ctx.globalAlpha = 0.85;
          ctx.lineWidth = 7.5;
          ctx.beginPath();
          ctx.moveTo(e.x, e.y - 2);
          ctx.lineTo(lx2, ly2);
          ctx.stroke();
          ctx.strokeStyle = '#fffbeb';
          ctx.globalAlpha = 1;
          ctx.lineWidth = 2.6;
          ctx.stroke();
          ctx.restore();
        } else if ((e.laserCharge ?? 0) > 0) {
          ctx.save();
          ctx.strokeStyle = '#fda4af';
          ctx.globalAlpha = 0.48 + Math.sin(engine.time * 32) * 0.35;
          ctx.setLineDash([4, 4]);
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(e.x, e.y - 2);
          ctx.lineTo(lx2, ly2);
          ctx.stroke();
          ctx.restore();
        }
      }
    }
  }

  private drawZoneGround(ctx: CanvasRenderingContext2D, z: SkillZone, time: number): void {
    const fade = Math.min(1, z.life * 2.5);
    ctx.save();
    if (z.kind === 'chrono') {
      const grad = ctx.createRadialGradient(z.x, z.y, 4, z.x, z.y, z.r);
      grad.addColorStop(0, 'rgba(56, 232, 255, 0.05)');
      grad.addColorStop(0.78, 'rgba(56, 232, 255, 0.16)');
      grad.addColorStop(1, 'rgba(245, 185, 66, 0.34)');
      ctx.fillStyle = grad;
      ctx.globalAlpha = fade;
      ctx.beginPath();
      ctx.arc(z.x, z.y, z.r, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#38e8ff';
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.arc(z.x, z.y, z.r, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = '#f5b942';
      ctx.lineWidth = 1.1;
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2 + time * 0.12;
        const len = i % 3 === 0 ? 10 : 5;
        ctx.beginPath();
        ctx.moveTo(z.x + Math.cos(a) * (z.r - len), z.y + Math.sin(a) * (z.r - len));
        ctx.lineTo(z.x + Math.cos(a) * z.r, z.y + Math.sin(a) * z.r);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.72)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(z.x, z.y);
      ctx.lineTo(z.x + Math.cos(time * 0.9) * z.r * 0.62, z.y + Math.sin(time * 0.9) * z.r * 0.62);
      ctx.moveTo(z.x, z.y);
      ctx.lineTo(z.x + Math.cos(time * 3.2) * z.r * 0.38, z.y + Math.sin(time * 3.2) * z.r * 0.38);
      ctx.stroke();
    } else if (z.kind === 'vortex' || z.kind === 'quasar') {
      const isQ = z.kind === 'quasar';
      const primary = isQ ? '#fb923c' : '#34d399';
      const bright = isQ ? '#fde047' : '#a7f3d0';
      ctx.globalAlpha = fade;
      const grad = ctx.createRadialGradient(z.x, z.y, 4, z.x, z.y, z.r);
      grad.addColorStop(0, isQ ? 'rgba(255,245,200,0.95)' : 'rgba(4,12,14,0.96)');
      grad.addColorStop(0.28, isQ ? 'rgba(251,146,60,0.65)' : 'rgba(16,185,129,0.45)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(z.x, z.y, z.r, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = primary;
      ctx.lineWidth = 1.6;
      for (let arm = 0; arm < 4; arm++) {
        const baseA = time * (isQ ? 5.5 : 3.8) + (arm * Math.PI) / 2;
        ctx.beginPath();
        for (let s = 0; s <= 12; s++) {
          const frac = s / 12;
          const rad = 6 + frac * (z.r - 8);
          const ang = baseA + frac * 2.2;
          const px = z.x + Math.cos(ang) * rad;
          const py = z.y + Math.sin(ang) * rad;
          if (s === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
      }
      ctx.strokeStyle = bright;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.arc(z.x, z.y, 8 + Math.sin(time * 10) * 1.5, 0, Math.PI * 2);
      ctx.stroke();
    } else if (z.kind === 'solar') {
      ctx.globalAlpha = fade * 0.85;
      const grad = ctx.createRadialGradient(z.x, z.y, 4, z.x, z.y, z.r);
      grad.addColorStop(0, 'rgba(254, 240, 138, 0.5)');
      grad.addColorStop(0.6, 'rgba(249, 115, 22, 0.35)');
      grad.addColorStop(1, 'rgba(249, 115, 22, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(z.x, z.y, z.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fb923c';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(z.x, z.y, z.r * (0.85 + Math.sin(time * 8) * 0.05), 0, Math.PI * 2);
      ctx.stroke();
    } else if (z.kind === 'pyro_telegraph') {
      const progress = 1 - Math.max(0, z.life / z.maxLife);
      ctx.fillStyle = 'rgba(239, 68, 68, 0.16)';
      ctx.beginPath();
      ctx.arc(z.x, z.y, z.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(249, 115, 22, 0.34)';
      ctx.beginPath();
      ctx.arc(z.x, z.y, z.r * progress, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#f87171';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(z.x, z.y, z.r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawGlacialSpire(ctx: CanvasRenderingContext2D, z: SkillZone, time: number): void {
    ctx.save();
    ctx.fillStyle = 'rgba(56, 189, 248, 0.22)';
    ctx.beginPath();
    ctx.ellipse(z.x, z.y + 4, z.r, z.r * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();
    const pulse = Math.sin(time * 5 + z.id) * 1;
    const g = ctx.createLinearGradient(z.x - 8, z.y - 22, z.x + 8, z.y + 4);
    g.addColorStop(0, '#f0f9ff');
    g.addColorStop(0.5, '#7dd3fc');
    g.addColorStop(1, '#0369a1');
    ctx.fillStyle = g;
    ctx.strokeStyle = '#0c4a6e';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(z.x, z.y - 21 + pulse);
    ctx.lineTo(z.x + 8, z.y + 4);
    ctx.lineTo(z.x - 8, z.y + 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  private drawEnemyTelegraph(ctx: CanvasRenderingContext2D, e: Enemy): void {
    const progress = 1 - Math.max(0, e.telegraphTimer / Math.max(0.01, e.telegraphMax));
    ctx.save();
    ctx.fillStyle = 'rgba(244, 63, 94, 0.16)';
    ctx.beginPath();
    ctx.arc(e.telegraphX, e.telegraphY, e.telegraphRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(244, 63, 94, 0.34)';
    ctx.beginPath();
    ctx.arc(e.telegraphX, e.telegraphY, e.telegraphRadius * progress, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fda4af';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(e.telegraphX, e.telegraphY, e.telegraphRadius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  private drawPortal(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    r: number,
    color: string,
    label: string,
    highlighted: boolean,
    time: number
  ): void {
    ctx.save();
    const grad = ctx.createRadialGradient(x, y, 2, x, y, r + 12);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.35, color);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.globalAlpha = highlighted ? 0.94 : 0.74;
    ctx.beginPath();
    ctx.ellipse(x, y, r + 7, r * 0.78 + 5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.globalAlpha = 1;
    ctx.strokeStyle = highlighted ? '#fde047' : color;
    ctx.lineWidth = highlighted ? 2.2 : 1.5;
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * 0.72, 0, 0, Math.PI * 2);
    ctx.stroke();

    for (let i = 0; i < 8; i++) {
      const a = time * 2.4 + (i / 8) * Math.PI * 2;
      ctx.fillStyle = i % 2 === 0 ? '#ffffff' : color;
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * (r - 2), y + Math.sin(a) * (r * 0.65), 1.3, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.font = '800 6.2px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const text = highlighted ? `[E] ${label}` : label;
    const tw = Math.min(138, text.length * 4.4 + 12);
    ctx.fillStyle = 'rgba(7, 11, 20, 0.88)';
    ctx.beginPath();
    ctx.roundRect(x - tw / 2, y - r - 16, tw, 11.5, 3);
    ctx.fill();
    ctx.strokeStyle = highlighted ? '#fde047' : color;
    ctx.lineWidth = 0.9;
    ctx.stroke();
    ctx.fillStyle = highlighted ? '#fde047' : '#f8fafc';
    ctx.fillText(text, x, y - r - 10);
    ctx.restore();
  }

  private drawDecal(ctx: CanvasRenderingContext2D, dc: FloorDecal): void {
    ctx.save();
    ctx.globalAlpha = dc.alpha;
    if (dc.kind === 'scorch') {
      const g = ctx.createRadialGradient(dc.x, dc.y, 1, dc.x, dc.y, dc.r);
      g.addColorStop(0, 'rgba(10, 6, 4, 0.9)');
      g.addColorStop(0.65, 'rgba(120, 42, 16, 0.5)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(dc.x, dc.y, dc.r, 0, Math.PI * 2);
      ctx.fill();
    } else if (dc.kind === 'frost') {
      ctx.strokeStyle = '#7dd3fc';
      ctx.fillStyle = 'rgba(125, 211, 252, 0.24)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(dc.x, dc.y, dc.r * 0.7, 0, Math.PI * 2);
      ctx.fill();
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(dc.x, dc.y);
        ctx.lineTo(dc.x + Math.cos(a) * dc.r, dc.y + Math.sin(a) * dc.r);
        ctx.stroke();
      }
    } else if (dc.kind === 'void') {
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(dc.x, dc.y, dc.r * 0.6, 0, Math.PI * 2);
      ctx.stroke();
    } else if (dc.kind === 'crack') {
      ctx.strokeStyle = '#070b10';
      ctx.lineWidth = 1.4;
      for (let i = 0; i < 5; i++) {
        const a = i * 1.25 + dc.x * 0.1;
        ctx.beginPath();
        ctx.moveTo(dc.x, dc.y);
        ctx.lineTo(dc.x + Math.cos(a) * dc.r, dc.y + Math.sin(a) * dc.r);
        ctx.stroke();
      }
    } else {
      ctx.fillStyle = '#0b2228';
      ctx.beginPath();
      ctx.ellipse(dc.x, dc.y, dc.r, dc.r * 0.65, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawPendingSpawn(ctx: CanvasRenderingContext2D, sp: PendingSpawn, time: number): void {
    const frac = Math.max(0, sp.timer / sp.maxTimer);
    const col = sp.isElite ? '#f59e0b' : '#38e8ff';
    ctx.save();
    ctx.strokeStyle = col;
    ctx.globalAlpha = 0.85;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(sp.x, sp.y, 16, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = sp.isElite ? 'rgba(245, 158, 11, 0.24)' : 'rgba(56, 232, 255, 0.2)';
    ctx.beginPath();
    ctx.arc(sp.x, sp.y, 3 + 13 * frac, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 4; i++) {
      const a = time * 6 + (i * Math.PI) / 2;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(sp.x + Math.cos(a) * 14, sp.y + Math.sin(a) * 14, 1.3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawShrine(ctx: CanvasRenderingContext2D, sh: ShrineProp, highlighted: boolean, time: number, camX = 0): void {
    ctx.save();
    ctx.globalAlpha = sh.used && sh.kind !== 'merchant_stall' ? 0.42 : 1;
    ctx.fillStyle = 'rgba(4,7,14,0.44)';
    ctx.beginPath();
    ctx.ellipse(sh.x, sh.y + 8.5, 12.5, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();

    const bob = Math.sin(time * 3.5 + sh.x) * 1.8;
    ctx.strokeStyle = '#070b12';
    ctx.lineWidth = 1.1;

    if (sh.kind === 'grimoire') {
      if (!sh.used) {
        const g = ctx.createLinearGradient(sh.x, sh.y - 46, sh.x, sh.y + 6);
        g.addColorStop(0, 'rgba(56,232,255,0)');
        g.addColorStop(1, 'rgba(56,232,255,0.38)');
        ctx.fillStyle = g;
        ctx.fillRect(sh.x - 8, sh.y - 46, 16, 52);
      }
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.roundRect(sh.x - 8, sh.y + 1, 16, 7, 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#f5b942';
      ctx.fillRect(sh.x - 7, sh.y + 1, 14, 1.5);
      // Floating open Grimoire
      ctx.fillStyle = '#38e8ff';
      ctx.beginPath();
      ctx.roundRect(sh.x - 7, sh.y - 11 + bob, 14, 9, 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fde047';
      ctx.fillRect(sh.x - 1, sh.y - 10 + bob, 2, 7);
    } else if (sh.kind === 'blood_altar') {
      ctx.fillStyle = '#241016';
      ctx.beginPath();
      ctx.roundRect(sh.x - 8, sh.y - 4, 16, 12, 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(sh.x, sh.y - 8 + bob * 0.5, 4.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fecaca';
      ctx.beginPath();
      ctx.arc(sh.x, sh.y - 8.5 + bob * 0.5, 2, 0, Math.PI * 2);
      ctx.fill();
    } else if (sh.kind === 'merchant_stall') {
      ctx.fillStyle = '#332014';
      ctx.beginPath();
      ctx.roundRect(sh.x - 15, sh.y - 2, 30, 10, 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#d97706';
      ctx.fillRect(sh.x - 14, sh.y - 2, 28, 3);
      ctx.fillStyle = '#111a2c';
      ctx.beginPath();
      ctx.arc(sh.x, sh.y - 11, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(sh.x - 2, sh.y - 11, 1.2, 0, Math.PI * 2);
      ctx.arc(sh.x + 2, sh.y - 11, 1.2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = '#172236';
      ctx.beginPath();
      ctx.moveTo(sh.x, sh.y - 18);
      ctx.lineTo(sh.x + 6.5, sh.y - 11);
      ctx.lineTo(sh.x + 6.5, sh.y + 8);
      ctx.lineTo(sh.x - 6.5, sh.y + 8);
      ctx.lineTo(sh.x - 6.5, sh.y - 11);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = sh.used ? '#475569' : '#38e8ff';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(sh.x, sh.y - 11);
      ctx.lineTo(sh.x, sh.y + 2);
      ctx.moveTo(sh.x - 3, sh.y - 6);
      ctx.lineTo(sh.x + 3, sh.y - 6);
      ctx.stroke();
    }

    if (!sh.used || sh.kind === 'merchant_stall') {
      ctx.font = '800 6.2px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const txt = highlighted ? `[E] ${sh.label}` : sh.label;
      const tw = Math.min(122, txt.length * 4.4 + 12);
      const labelX = Math.max(camX + tw / 2 + 6, Math.min(camX + CANVAS_W - tw / 2 - 6, sh.x));
      ctx.fillStyle = 'rgba(7, 11, 20, 0.88)';
      ctx.beginPath();
      ctx.roundRect(labelX - tw / 2, sh.y - 28, tw, 11, 3);
      ctx.fill();
      ctx.strokeStyle = highlighted ? '#fde047' : sh.color;
      ctx.lineWidth = 0.9;
      ctx.stroke();
      ctx.fillStyle = highlighted ? '#fde047' : '#e2e8f0';
      ctx.fillText(txt, labelX, sh.y - 22.5);
    }
    ctx.restore();
  }

  private drawWeather(ctx: CanvasRenderingContext2D, engine: GameEngine): void {
    const w = engine.biome.weather;
    const t = engine.time;
    ctx.save();
    if (w === 'rain') {
      ctx.strokeStyle = 'rgba(148, 232, 250, 0.24)';
      ctx.lineWidth = 0.8;
      for (let i = 0; i < 42; i++) {
        const rx = ((i * 53 + t * 100) % (CANVAS_W + 40)) - 20;
        const ry = ((i * 37 + t * 255) % (CANVAS_H + 30)) - 15;
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - 4.5, ry + 13);
        ctx.stroke();
      }
    } else if (w === 'embers') {
      for (let i = 0; i < 32; i++) {
        const ex = (i * 61 + Math.sin(t * 1.4 + i) * 28 + CANVAS_W) % CANVAS_W;
        const ey = CANVAS_H - ((i * 29 + t * (28 + (i % 4) * 9)) % (CANVAS_H + 20));
        ctx.fillStyle = i % 3 === 0 ? '#fde047' : '#fb923c';
        ctx.globalAlpha = 0.45 + Math.sin(t * 6 + i) * 0.28;
        ctx.beginPath();
        ctx.arc(ex, ey, i % 4 === 0 ? 1.4 : 0.9, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      for (let i = 0; i < 30; i++) {
        const sx = (i * 71 + t * 10 + Math.cos(t + i) * 8) % CANVAS_W;
        const sy = (i * 43 + Math.sin(t * 0.8 + i) * 14 + CANVAS_H) % CANVAS_H;
        ctx.fillStyle = i % 2 === 0 ? '#fde68a' : '#38e8ff';
        ctx.globalAlpha = 0.34 + Math.sin(t * 4 + i * 1.7) * 0.25;
        ctx.beginPath();
        ctx.arc(sx, sy, 1.1, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  private renderLightingPass(ctx: CanvasRenderingContext2D, engine: GameEngine, camX: number, camY: number): void {
    const lw = this.lightCanvas.width;
    const lh = this.lightCanvas.height;
    const lctx = this.lightCtx;
    const b = engine.biome;

    lctx.globalCompositeOperation = 'source-over';
    lctx.clearRect(0, 0, lw, lh);
    lctx.fillStyle = b.ambientLight;
    lctx.fillRect(0, 0, lw, lh);

    lctx.globalCompositeOperation = 'destination-out';
    const punch = (wx: number, wy: number, radius: number, strength = 1) => {
      const lx = wx - camX;
      const ly = wy - camY;
      if (lx + radius < 0 || lx - radius > lw || ly + radius < 0 || ly - radius > lh) return;
      const g = lctx.createRadialGradient(lx, ly, radius * 0.1, lx, ly, radius);
      g.addColorStop(0, `rgba(0,0,0,${strength})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      lctx.fillStyle = g;
      lctx.beginPath();
      lctx.arc(lx, ly, radius, 0, Math.PI * 2);
      lctx.fill();
    };

    punch(engine.player.x, engine.player.y, 122, 0.95);
    for (const t of engine.torches) punch(t.x, t.y - 4, 72 + Math.sin(engine.time * 10 + t.phase) * 6, 0.84);
    for (const pt of engine.portals) punch(pt.x, pt.y, 82, 0.92);
    for (const sh of engine.shrines) {
      if (!sh.used || sh.kind === 'merchant_stall') punch(sh.x, sh.y, 68, 0.88);
    }
    for (const z of engine.zones) punch(z.x, z.y, z.r + 40, 0.95);
    for (const cl of engine.clones) punch(cl.x, cl.y, 62, 0.78);
    for (const e of engine.enemies) {
      if (e.isBoss || e.isElite) punch(e.x, e.y, e.isBoss ? 115 : 54, 0.78);
    }

    ctx.save();
    ctx.drawImage(this.lightCanvas, 0, 0, CANVAS_W, CANVAS_H);

    // Volumetric colored additive bloom lights
    ctx.globalCompositeOperation = 'lighter';
    const addGlow = (wx: number, wy: number, r: number, rgbaInner: string) => {
      const x = wx - camX;
      const y = wy - camY;
      if (x + r < 0 || x - r > CANVAS_W || y + r < 0 || y - r > CANVAS_H) return;
      const g = ctx.createRadialGradient(x, y, 1, x, y, r);
      g.addColorStop(0, rgbaInner);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    };

    for (const t of engine.torches) {
      const flick = Math.sin(engine.time * 12 + t.phase) * 3;
      const tint = b.id === 1 ? 'rgba(255,146,51,0.22)' : b.id === 2 ? 'rgba(251,191,36,0.22)' : 'rgba(56,232,255,0.2)';
      addGlow(t.x, t.y - 5, 40 + flick, tint);
    }
    addGlow(engine.player.x, engine.player.y, 44, 'rgba(56, 232, 255, 0.16)');
    for (const z of engine.zones) {
      if (z.kind === 'solar' || z.kind === 'quasar') addGlow(z.x, z.y, z.r + 22, 'rgba(251, 146, 60, 0.26)');
      else if (z.kind === 'chrono') addGlow(z.x, z.y, z.r + 16, 'rgba(56, 232, 255, 0.2)');
      else if (z.kind === 'vortex') addGlow(z.x, z.y, z.r + 14, 'rgba(52, 211, 153, 0.24)');
    }
    for (const pt of engine.portals) addGlow(pt.x, pt.y, 48, 'rgba(245, 185, 66, 0.24)');
    for (const sh of engine.shrines) {
      if (!sh.used || sh.kind === 'merchant_stall') {
        addGlow(sh.x, sh.y - 4, 42, sh.kind === 'blood_altar' ? 'rgba(239, 68, 68, 0.28)' : 'rgba(56, 232, 255, 0.24)');
      }
    }
    ctx.restore();

    // Cinematic vignette / Low-HP heartbeat pulse
    const hpRatio = engine.player.hp / Math.max(1, engine.player.maxHp);
    if (engine.mode === 'playing' && hpRatio < 0.34 && hpRatio > 0) {
      const pulse = 0.24 + Math.sin(engine.time * 7.5) * 0.12;
      const danger = ctx.createRadialGradient(CANVAS_W / 2, CANVAS_H / 2, CANVAS_H * 0.32, CANVAS_W / 2, CANVAS_H / 2, CANVAS_W * 0.62);
      danger.addColorStop(0, 'rgba(0,0,0,0)');
      danger.addColorStop(1, `rgba(220, 38, 38, ${pulse})`);
      ctx.fillStyle = danger;
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    } else {
      const vig = ctx.createRadialGradient(CANVAS_W / 2, CANVAS_H / 2, CANVAS_H * 0.42, CANVAS_W / 2, CANVAS_H / 2, CANVAS_W * 0.65);
      vig.addColorStop(0, 'rgba(0,0,0,0)');
      vig.addColorStop(1, 'rgba(4, 7, 14, 0.46)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    }
  }

  private drawReticle(ctx: CanvasRenderingContext2D, mx: number, my: number, gold: boolean, accent: string): void {
    ctx.save();
    ctx.strokeStyle = gold ? '#fde047' : accent;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(mx, my, 5.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(mx, my, 1.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

export { IllustratedRenderer as PixelRenderer };
