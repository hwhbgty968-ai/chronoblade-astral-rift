import { CANVAS_H, CANVAS_W, TILE, WORLD_H, WORLD_W } from './catalogs';
import type { GameEngine } from './engine';
import { getSpriteAtlas } from './sprites';
import type { Enemy, Player, ScarfNode, ShadowClone, SkillZone } from './types';

function hash2d(x: number, y: number): number {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  n = (n ^ (n >> 13)) * 1274126177;
  return ((n ^ (n >> 16)) >>> 0) / 4294967295;
}

export class PixelRenderer {
  private lightCanvas: HTMLCanvasElement;
  private lightCtx: CanvasRenderingContext2D;
  private floorCache: HTMLCanvasElement | null = null;
  private floorBiomeId = -1;
  private tintCanvas: HTMLCanvasElement;
  private tintCtx: CanvasRenderingContext2D;

  constructor() {
    this.lightCanvas = document.createElement('canvas');
    this.lightCanvas.width = CANVAS_W / 2;
    this.lightCanvas.height = CANVAS_H / 2;
    this.lightCtx = this.lightCanvas.getContext('2d')!;

    this.tintCanvas = document.createElement('canvas');
    this.tintCanvas.width = 48;
    this.tintCanvas.height = 48;
    this.tintCtx = this.tintCanvas.getContext('2d')!;
  }

  private ensureFloorCache(engine: GameEngine): HTMLCanvasElement {
    const b = engine.biome;
    if (this.floorCache && this.floorBiomeId === b.id) return this.floorCache;

    const c = document.createElement('canvas');
    c.width = WORLD_W;
    c.height = WORLD_H;
    const ctx = c.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;

    const cols = Math.ceil(WORLD_W / TILE);
    const rows = Math.ceil(WORLD_H / TILE);

    for (let r = 0; r < rows; r++) {
      for (let col = 0; col < cols; col++) {
        const x = col * TILE;
        const y = r * TILE;
        const h = hash2d(col + b.id * 97, r + b.id * 53);
        const checker = (col + r) % 2 === 0;
        ctx.fillStyle = checker ? b.floorA : b.floorB;
        ctx.fillRect(x, y, TILE, TILE);

        // Subtle stone bevel top-left highlight & bottom-right mortar line
        ctx.fillStyle = 'rgba(255,255,255,0.035)';
        ctx.fillRect(x + 1, y + 1, TILE - 2, 1);
        ctx.fillStyle = 'rgba(0,0,0,0.22)';
        ctx.fillRect(x, y + TILE - 1, TILE, 1);
        ctx.fillRect(x + TILE - 1, y, 1, TILE);

        // Weathered flagstones, micro-cracks & moss/ember/starlight accents
        if (h > 0.84) {
          ctx.fillStyle = b.floorAccent;
          ctx.fillRect(x + 2, y + 3, 5, 2);
          ctx.fillRect(x + 5, y + 5, 3, 1);
        } else if (h < 0.08) {
          ctx.fillStyle = 'rgba(0,0,0,0.22)';
          ctx.fillRect(x + 3, y + 5, 4, 1);
          ctx.fillRect(x + 6, y + 6, 3, 1);
        } else if (h >= 0.08 && h < 0.14) {
          ctx.fillStyle = 'rgba(0,0,0,0.2)';
          ctx.fillRect(x + 10, y + 3, 1, 4);
          ctx.fillRect(x + 9, y + 7, 2, 1);
        } else if (h > 0.44 && h < 0.50) {
          ctx.fillStyle = 'rgba(255,255,255,0.045)';
          ctx.fillRect(x + 3, y + 3, 4, 3);
        } else if (h > 0.62 && h < 0.66) {
          ctx.fillStyle = b.wallTrim;
          ctx.globalAlpha = 0.18;
          ctx.fillRect(x + 7, y + 7, 2, 2);
          ctx.globalAlpha = 1;
        }
      }
    }

    // Grand inlaid Sanctuary Medallion in center of chamber
    const cx = WORLD_W * 0.5;
    const cy = WORLD_H * 0.52;
    ctx.save();
    ctx.strokeStyle = b.wallTrim;
    ctx.globalAlpha = 0.2;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, 62, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, 46, 0, Math.PI * 2);
    ctx.stroke();
    // 8-point astral compass spokes
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 18, cy + Math.sin(a) * 18);
      ctx.lineTo(cx + Math.cos(a) * 60, cy + Math.sin(a) * 60);
      ctx.stroke();
    }
    ctx.restore();

    this.floorCache = c;
    this.floorBiomeId = b.id;
    return c;
  }

  public render(ctx: CanvasRenderingContext2D, engine: GameEngine): void {
    const atlas = getSpriteAtlas();
    const b = engine.biome;
    ctx.imageSmoothingEnabled = false;

    // Camera + directional micro screen-shake
    let sx = 0;
    let sy = 0;
    if (engine.shakeTime > 0) {
      const mag = engine.shakeIntensity * Math.min(1, engine.shakeTime * 7);
      sx = Math.round((Math.random() - 0.5) * 2 * mag);
      sy = Math.round((Math.random() - 0.5) * 2 * mag);
    }
    const camX = Math.round(engine.camX) + sx;
    const camY = Math.round(engine.camY) + sy;

    ctx.fillStyle = '#070b12';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    ctx.save();
    ctx.translate(-camX, -camY);

    // 1. Pre-baked stone floor
    const floor = this.ensureFloorCache(engine);
    ctx.drawImage(floor, 0, 0);

    // Subtle pulsing central sigil glow
    const cx = WORLD_W * 0.5;
    const cy = WORLD_H * 0.52;
    const sigilPulse = 0.08 + Math.sin(engine.time * 2.4) * 0.04 + (engine.roomCleared ? 0.12 : 0);
    ctx.save();
    ctx.strokeStyle = b.wallTrim;
    ctx.globalAlpha = sigilPulse;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy, 46, engine.time * 0.25, engine.time * 0.25 + Math.PI * 1.4);
    ctx.stroke();
    ctx.restore();

    // 2. Hazards (recessed water / lava / astral rift pits)
    for (const w of engine.walls) {
      if (w.kind !== 'hazard') continue;
      ctx.fillStyle = '#070b10';
      ctx.fillRect(w.x - 1, w.y - 1, w.w + 2, w.h + 2);
      ctx.fillStyle = b.hazardColor;
      ctx.fillRect(w.x, w.y, w.w, w.h);
      // Inner ledge shadow
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.fillRect(w.x, w.y, w.w, 4);
      // Animated surface wave pixels
      ctx.fillStyle = b.hazardGlow;
      ctx.globalAlpha = 0.55;
      for (let wy = w.y + 7; wy < w.y + w.h - 4; wy += 9) {
        const shift = Math.round(Math.sin(engine.time * 3 + wy * 0.3) * 5);
        for (let wx = w.x + 6; wx < w.x + w.w - 10; wx += 18) {
          ctx.fillRect(wx + shift, wy, 7, 1.5);
        }
      }
      ctx.globalAlpha = 1;
    }

    // 3. Ground Spell Zones & Enemy Telegraphs
    for (const z of engine.zones) {
      this.drawZoneGround(ctx, z, engine.time);
    }
    for (const e of engine.enemies) {
      if (e.telegraphTimer > 0) {
        this.drawEnemyTelegraph(ctx, e);
      }
    }

    // 4. Walls & Pillars with 3D-beveled faces + shadows
    for (const w of engine.walls) {
      if (w.kind === 'hazard') continue;
      // Floor shadow beneath walls/pillars
      ctx.fillStyle = 'rgba(0,0,0,0.34)';
      ctx.fillRect(w.x + 2, w.y + w.h, w.w, 6);

      // Wall top cap
      const faceH = Math.min(10, Math.floor(w.h * 0.38));
      ctx.fillStyle = b.wallTop;
      ctx.fillRect(w.x, w.y, w.w, w.h - faceH);

      // Front vertical stone face
      ctx.fillStyle = b.wallFace;
      ctx.fillRect(w.x, w.y + w.h - faceH, w.w, faceH);

      // Brick texture marks on pillars/walls
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      for (let bx = w.x + 8; bx < w.x + w.w - 4; bx += 16) {
        ctx.fillRect(bx, w.y + w.h - faceH, 1, faceH);
      }

      // Luminous trim strip along top lip
      ctx.fillStyle = b.wallTrim;
      ctx.globalAlpha = w.kind === 'pillar' ? 0.65 : 0.42;
      ctx.fillRect(w.x + 1, w.y + w.h - faceH - 1, w.w - 2, 1.5);
      ctx.globalAlpha = 1;

      if (w.kind === 'pillar') {
        // Carved rune emblem on pillar cap
        ctx.fillStyle = b.wallTrim;
        ctx.globalAlpha = 0.35 + Math.sin(engine.time * 3 + w.x) * 0.12;
        ctx.fillRect(w.x + w.w / 2 - 3, w.y + 5, 6, 6);
        ctx.globalAlpha = 1;
      }
    }

    // 5. Wall Braziers / Torches
    for (const t of engine.torches) {
      const flick = Math.sin(engine.time * 14 + t.phase) * 1.3;
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(t.x - 3, t.y - 2, 6, 4);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(t.x - 4, t.y - 4, 8, 2);
      // Flame core + pixel sparks
      ctx.fillStyle = b.torchColor;
      ctx.fillRect(t.x - 2, t.y - 8 - Math.round(flick * 0.5), 4, 5);
      ctx.fillStyle = '#fffbeb';
      ctx.fillRect(t.x - 1, t.y - 6, 2, 3);
    }

    // 6. Rift Portals
    const nearPortal = engine.getNearPortal();
    for (const pt of engine.portals) {
      this.drawPortal(ctx, pt.x, pt.y, pt.r, pt.color, pt.label, nearPortal?.id === pt.id, engine.time);
    }

    // 7. Destructible Props (crates, urns, barrels)
    for (const pr of engine.props) {
      ctx.fillStyle = 'rgba(0,0,0,0.34)';
      ctx.beginPath();
      ctx.ellipse(pr.x, pr.y + 6, 7, 3, 0, 0, Math.PI * 2);
      ctx.fill();
      const spr = atlas.props[pr.kind];
      if (spr) {
        this.drawSpriteMaybeFlash(ctx, spr, Math.round(pr.x - spr.width / 2), Math.round(pr.y - spr.height / 2), false, pr.hurtFlash > 0);
      }
    }

    // 8. Pickups & Relic Chests
    for (const pk of engine.pickups) {
      const bobY = Math.sin(pk.bob) * 2;
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.beginPath();
      ctx.ellipse(pk.x, pk.y + 5, pk.kind === 'chest' ? 9 : 4, 2, 0, 0, Math.PI * 2);
      ctx.fill();

      if (pk.kind === 'chest') {
        // Golden light pillar rising from Relic Chest
        const grad = ctx.createLinearGradient(pk.x, pk.y - 54, pk.x, pk.y + 4);
        grad.addColorStop(0, 'rgba(250,204,21,0)');
        grad.addColorStop(1, 'rgba(250,204,21,0.35)');
        ctx.fillStyle = grad;
        ctx.fillRect(pk.x - 8, pk.y - 54, 16, 58);

        ctx.fillStyle = '#0c1220';
        ctx.fillRect(pk.x - 8, pk.y - 6 + bobY * 0.4, 16, 12);
        ctx.fillStyle = '#92400e';
        ctx.fillRect(pk.x - 7, pk.y - 5 + bobY * 0.4, 14, 10);
        ctx.fillStyle = '#f5b942';
        ctx.fillRect(pk.x - 7, pk.y - 1 + bobY * 0.4, 14, 2);
        ctx.fillStyle = '#38e8ff';
        ctx.fillRect(pk.x - 2, pk.y - 2 + bobY * 0.4, 4, 4);
      } else if (pk.kind === 'hp') {
        ctx.fillStyle = '#14532d';
        ctx.fillRect(pk.x - 3, pk.y - 3 + bobY, 6, 6);
        ctx.fillStyle = '#4ade80';
        ctx.fillRect(pk.x - 2, pk.y - 2 + bobY, 4, 4);
        ctx.fillStyle = '#dcfce7';
        ctx.fillRect(pk.x - 1, pk.y - 2 + bobY, 2, 1);
      } else if (pk.kind === 'mana') {
        ctx.fillStyle = '#0c4a6e';
        ctx.fillRect(pk.x - 3, pk.y - 3 + bobY, 6, 6);
        ctx.fillStyle = '#38e8ff';
        ctx.fillRect(pk.x - 2, pk.y - 2 + bobY, 4, 4);
        ctx.fillStyle = '#e0f2fe';
        ctx.fillRect(pk.x - 1, pk.y - 2 + bobY, 1, 2);
      } else {
        ctx.fillStyle = '#78350f';
        ctx.fillRect(pk.x - 2.5, pk.y - 2.5 + bobY, 5, 5);
        ctx.fillStyle = '#facc15';
        ctx.fillRect(pk.x - 1.5, pk.y - 1.5 + bobY, 3, 3);
      }
    }

    // 9. Dash/Blink Afterimages
    for (const af of engine.afterimages) {
      const spr = atlas.heroIdle;
      if (!spr) continue;
      ctx.save();
      ctx.globalAlpha = (af.life / af.maxLife) * 0.55;
      this.drawTintedSprite(ctx, spr, Math.round(af.x - 8), Math.round(af.y - 10), af.facingLeft, af.color);
      ctx.restore();
    }

    // 10. Y-Sorted Characters: Hero, Clones, Enemies, Bosses, Glacial Spires
    type RenderItem = { y: number; draw: () => void };
    const drawList: RenderItem[] = [];

    for (const z of engine.zones) {
      if (z.kind === 'glacial_spire') {
        drawList.push({
          y: z.y,
          draw: () => this.drawGlacialSpire(ctx, z, engine.time),
        });
      }
    }

    for (const cl of engine.clones) {
      drawList.push({
        y: cl.y,
        draw: () => this.drawClone(ctx, cl, atlas.cloneIdle),
      });
    }

    for (const e of engine.enemies) {
      drawList.push({
        y: e.y,
        draw: () => this.drawEnemy(ctx, e, atlas.enemies[e.kind], engine.time),
      });
    }

    drawList.push({
      y: engine.player.y,
      draw: () => this.drawPlayer(ctx, engine.player, engine, atlas.heroIdle, atlas.heroRun),
    });

    drawList.sort((a, bItem) => a.y - bItem.y);
    for (const item of drawList) item.draw();

    // 11. Orbital Solar Beam Pillar (upper aerial layer for dramatic impact)
    for (const z of engine.zones) {
      if (z.kind === 'solar') {
        const age = z.maxLife - z.life;
        if (age < 0.55) {
          const t = 1 - age / 0.55;
          const beamW = Math.max(4, z.r * 0.8 * t);
          ctx.save();
          ctx.fillStyle = '#fb923c';
          ctx.globalAlpha = 0.45 * t;
          ctx.fillRect(z.x - beamW, z.y - 240, beamW * 2, 244);
          ctx.fillStyle = '#fffbeb';
          ctx.globalAlpha = 0.85 * t;
          ctx.fillRect(z.x - beamW * 0.42, z.y - 240, beamW * 0.84, 242);
          ctx.restore();
        }
      }
    }

    // 12. Slash Arcs
    for (const sl of engine.slashes) {
      const alpha = sl.life / sl.maxLife;
      ctx.save();
      ctx.translate(sl.x, sl.y);
      ctx.rotate(sl.angle);
      ctx.strokeStyle = sl.color;
      ctx.globalAlpha = alpha * 0.9;
      ctx.lineWidth = sl.thickness * alpha + 1.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, sl.radius * (0.86 + (1 - alpha) * 0.16), -sl.span * 0.5, sl.span * 0.5);
      ctx.stroke();

      ctx.strokeStyle = '#ffffff';
      ctx.globalAlpha = alpha;
      ctx.lineWidth = Math.max(1.2, sl.thickness * 0.4 * alpha);
      ctx.beginPath();
      ctx.arc(0, 0, sl.radius * (0.9 + (1 - alpha) * 0.14), -sl.span * 0.42, sl.span * 0.42);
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
      ctx.globalAlpha = alpha * 0.85;
      ctx.lineWidth = bt.width + 2;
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

    // 15. Projectiles
    for (const pr of engine.projectiles) {
      ctx.save();
      // Motion streak tail
      const spd = Math.hypot(pr.vx, pr.vy) || 1;
      const tx = pr.x - (pr.vx / spd) * 8;
      const ty = pr.y - (pr.vy / spd) * 8;
      ctx.strokeStyle = pr.color;
      ctx.globalAlpha = 0.55;
      ctx.lineWidth = pr.r * 1.1;
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(pr.x, pr.y);
      ctx.stroke();

      // Core orb
      ctx.globalAlpha = 1;
      ctx.fillStyle = pr.color;
      ctx.beginPath();
      ctx.arc(pr.x, pr.y, pr.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = pr.coreColor;
      ctx.beginPath();
      ctx.arc(pr.x, pr.y, Math.max(1.5, pr.r * 0.5), 0, Math.PI * 2);
      ctx.fill();

      // Cyan chrono stasis ring if slowed in Chrono Rift
      if (pr.frozenInChrono) {
        ctx.strokeStyle = '#38e8ff';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(pr.x, pr.y, pr.r + 2.5, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 16. Particles
    for (const pt of engine.particles) {
      const alpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.globalAlpha = alpha;
      const s = Math.max(1, Math.round(pt.size));
      ctx.fillRect(Math.round(pt.x - s * 0.5), Math.round(pt.y - s * 0.5), s, s);
    }
    ctx.globalAlpha = 1;

    ctx.restore(); // End world-space transform

    // 17. Dynamic HD-2D Lighting & Additive Bloom Pass
    this.renderLightingPass(ctx, engine, camX, camY);

    // 18. Floating Combat Numbers (drawn crisp over lighting)
    ctx.save();
    ctx.translate(-camX, -camY);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const ft of engine.texts) {
      const alpha = Math.min(1, (ft.life / ft.maxLife) * 1.6);
      const pxSize = Math.max(7, Math.round(8 * ft.scale));
      ctx.font = `700 ${pxSize}px ui-monospace, "Cascadia Mono", "SFMono-Regular", monospace`;
      ctx.globalAlpha = alpha;
      ctx.fillStyle = '#050810';
      ctx.fillText(ft.text, Math.round(ft.x) + 1, Math.round(ft.y) + 1);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, Math.round(ft.x), Math.round(ft.y));
    }
    ctx.restore();
    ctx.globalAlpha = 1;

    // 19. Screen Flash & Crisp Aim Reticle
    if (engine.screenFlash > 0.01) {
      ctx.save();
      ctx.fillStyle = engine.screenFlashColor;
      ctx.globalAlpha = Math.min(0.45, engine.screenFlash);
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
      ctx.restore();
    }

    // Off-screen North Rift Portal compass indicator
    if (engine.mode === 'playing' && engine.roomCleared && engine.portals.length > 0 && engine.portals[0].y < camY + 12) {
      const pulse = 0.65 + Math.sin(engine.time * 6) * 0.35;
      const bob = Math.sin(engine.time * 6) * 1.5;
      ctx.save();
      ctx.globalAlpha = pulse;
      ctx.font = '700 7px ui-monospace, "SFMono-Regular", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const label = '▲ RIFT PORTALS NORTH ▲';
      ctx.fillStyle = 'rgba(7, 11, 20, 0.82)';
      ctx.fillRect(CANVAS_W / 2 - 58, 28 + bob, 116, 11);
      ctx.strokeStyle = '#f5b942';
      ctx.lineWidth = 1;
      ctx.strokeRect(CANVAS_W / 2 - 57.5, 28.5 + bob, 115, 10);
      ctx.fillStyle = '#fde047';
      ctx.fillText(label, CANVAS_W / 2, 33.5 + bob);
      ctx.restore();
    }

    if (engine.mode === 'playing' && !engine.paused && !engine.pendingModal) {
      this.drawReticle(ctx, engine.input.mouseX, engine.input.mouseY, engine.player.parryRiposteTimer > 0);
    }
  }

  private drawScarf(ctx: CanvasRenderingContext2D, nodes: ScarfNode[], colA: string, colB: string, alpha = 1): void {
    if (nodes.length < 2) return;
    ctx.save();
    ctx.globalAlpha = alpha;
    for (let i = nodes.length - 1; i >= 1; i--) {
      const n0 = nodes[i - 1];
      const n1 = nodes[i];
      const w = Math.max(1.5, 4 - i * 0.35);
      ctx.strokeStyle = '#070b14';
      ctx.lineWidth = w + 1.4;
      ctx.beginPath();
      ctx.moveTo(n0.x, n0.y);
      ctx.lineTo(n1.x, n1.y);
      ctx.stroke();

      ctx.strokeStyle = i < 4 ? colA : colB;
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.moveTo(n0.x, n0.y);
      ctx.lineTo(n1.x, n1.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawPlayer(
    ctx: CanvasRenderingContext2D,
    p: Player,
    engine: GameEngine,
    idle: HTMLCanvasElement | null,
    run: (HTMLCanvasElement | null)[]
  ): void {
    const moving = Math.hypot(p.vx, p.vy) > 12;
    const bob = moving ? Math.abs(Math.sin(p.walkCycle)) * 1.6 : Math.sin(engine.time * 3.5) * 0.6;
    const facingLeft = Math.cos(p.aimAngle) < 0;

    // Ground shadow
    ctx.fillStyle = 'rgba(0,0,0,0.42)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 7, 7, 3, 0, 0, Math.PI * 2);
    ctx.fill();

    // Flowing astral scarf
    this.drawScarf(ctx, p.scarf, '#38e8ff', '#f5b942', 0.95);

    // Parry Riposte golden halo
    if (p.parryRiposteTimer > 0) {
      ctx.save();
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 1.5;
      ctx.globalAlpha = 0.65 + Math.sin(engine.time * 18) * 0.3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 12, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Active Parry Shield Ring
    if (p.parryTimer > 0) {
      ctx.save();
      ctx.strokeStyle = '#fde047';
      ctx.fillStyle = 'rgba(253, 224, 71, 0.18)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Hero pixel sprite
    const spr = moving ? run[Math.floor(p.walkCycle) % 2] ?? idle : idle;
    const blinkSkip = p.invulnTimer > 0 && Math.floor(engine.time * 24) % 2 === 0 && p.dashTimer <= 0;
    if (spr && !blinkSkip) {
      this.drawSpriteMaybeFlash(ctx, spr, Math.round(p.x - 8), Math.round(p.y - 10 - bob), facingLeft, p.hurtFlash > 0.25);
    }

    // Drawn Chronoblade aligned to aim angle
    ctx.save();
    ctx.translate(p.x, p.y - 1 - bob * 0.5);
    ctx.rotate(p.aimAngle);
    const bladeLen = 13 + Math.min(5, (p.weaponTier - 1) * 1.5);
    const bladeCol = p.parryRiposteTimer > 0 ? '#fde047' : p.weaponTier >= 3 ? '#f5b942' : '#38e8ff';
    ctx.fillStyle = '#090d16';
    ctx.fillRect(5, -2.5, bladeLen + 2, 5);
    ctx.fillStyle = '#f5b942'; // hilt guard
    ctx.fillRect(5, -3.5, 2.5, 7);
    ctx.fillStyle = bladeCol;
    ctx.fillRect(7.5, -1.5, bladeLen - 1, 3);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(8, -0.5, bladeLen - 3, 1);
    ctx.restore();

    // Orbiting Solar Blades (Skill 4)
    if (p.solarBladesTimer > 0) {
      const bladeR = 30;
      for (let i = 0; i < p.solarBladeCount; i++) {
        const a = p.solarBladesAngle + (i / p.solarBladeCount) * Math.PI * 2;
        const bx = p.x + Math.cos(a) * bladeR;
        const by = p.y + Math.sin(a) * bladeR;
        ctx.save();
        ctx.translate(bx, by);
        ctx.rotate(a + Math.PI * 0.5);
        ctx.fillStyle = '#f97316';
        ctx.fillRect(-5, -2, 10, 4);
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(-3, -1, 7, 2);
        ctx.restore();
      }
    }
  }

  private drawClone(ctx: CanvasRenderingContext2D, cl: ShadowClone, spr: HTMLCanvasElement | null): void {
    ctx.fillStyle = 'rgba(56, 232, 255, 0.24)';
    ctx.beginPath();
    ctx.ellipse(cl.x, cl.y + 7, 7, 3, 0, 0, Math.PI * 2);
    ctx.fill();

    this.drawScarf(ctx, cl.scarf, '#fde047', '#38e8ff', 0.65);

    if (spr) {
      ctx.save();
      ctx.globalAlpha = 0.78;
      this.drawSpriteMaybeFlash(ctx, spr, Math.round(cl.x - 8), Math.round(cl.y - 10), cl.facingLeft, false);
      ctx.restore();
    }

    // Clone remaining duration mini-bar
    const pct = Math.max(0, cl.life / cl.maxLife);
    ctx.fillStyle = 'rgba(7,11,20,0.8)';
    ctx.fillRect(cl.x - 7, cl.y - 14, 14, 2);
    ctx.fillStyle = '#fde047';
    ctx.fillRect(cl.x - 7, cl.y - 14, Math.round(14 * pct), 2);
  }

  private drawEnemy(ctx: CanvasRenderingContext2D, e: Enemy, spr: HTMLCanvasElement | null, time: number): void {
    const scale = e.isBoss ? 1.7 : e.isElite ? 1.25 : 1.0;
    const bob = Math.sin(e.animTimer) * (e.isBoss ? 1.5 : 1.2);

    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.beginPath();
    ctx.ellipse(e.x, e.y + e.r * 0.65, e.r * 0.9, e.r * 0.38, 0, 0, Math.PI * 2);
    ctx.fill();

    // Boss Arcane Halo Ring
    if (e.isBoss) {
      const col = e.kind === 'boss_pyroclast' ? '#fb923c' : e.kind === 'boss_aeternus' ? '#f5b942' : '#2dd4bf';
      ctx.save();
      ctx.strokeStyle = e.phase === 2 ? '#f43f5e' : col;
      ctx.lineWidth = e.phase === 2 ? 2 : 1.5;
      ctx.globalAlpha = 0.55;
      ctx.beginPath();
      ctx.arc(e.x, e.y + 4, e.r + 7, time * 1.4, time * 1.4 + Math.PI * 1.5);
      ctx.stroke();
      ctx.restore();
    } else if (e.isElite) {
      ctx.save();
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 1.2;
      ctx.globalAlpha = 0.7;
      ctx.beginPath();
      ctx.arc(e.x, e.y + 3, e.r + 3, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Sprite
    if (spr) {
      const dw = Math.round(spr.width * scale);
      const dh = Math.round(spr.height * scale);
      const dx = Math.round(e.x - dw / 2);
      const dy = Math.round(e.y - dh * 0.56 - bob);
      this.drawSpriteScaled(ctx, spr, dx, dy, dw, dh, e.facingLeft, e.hurtFlash > 0.25);
    }

    // Frozen crystal prism overlay
    if (e.status.freeze > 0) {
      ctx.save();
      ctx.fillStyle = 'rgba(125, 211, 252, 0.42)';
      ctx.strokeStyle = '#e0f2fe';
      ctx.lineWidth = 1;
      ctx.fillRect(e.x - e.r, e.y - e.r - 2, e.r * 2, e.r * 2 + 2);
      ctx.strokeRect(e.x - e.r, e.y - e.r - 2, e.r * 2, e.r * 2 + 2);
      ctx.restore();
    }

    // Delayed Samurai Judgment Slash reticle!
    if (e.judgmentTimer > 0) {
      ctx.save();
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 1.4;
      const s = 9 + e.judgmentTimer * 14;
      ctx.beginPath();
      ctx.moveTo(e.x - s, e.y - s);
      ctx.lineTo(e.x + s, e.y + s);
      ctx.moveTo(e.x + s, e.y - s);
      ctx.lineTo(e.x - s, e.y + s);
      ctx.stroke();
      ctx.restore();
    }

    // Stunned indicator
    if (e.status.stun > 0) {
      ctx.fillStyle = '#fde047';
      for (let k = 0; k < 3; k++) {
        const a = time * 8 + (k * Math.PI * 2) / 3;
        ctx.fillRect(Math.round(e.x + Math.cos(a) * 8), Math.round(e.y - e.r - 6 + Math.sin(a) * 2), 2, 2);
      }
    }

    // Non-boss HP bar (and Elite gold pip)
    if (!e.isBoss && (e.hp < e.maxHp || e.isElite)) {
      const bw = e.isElite ? 22 : 16;
      const bx = Math.round(e.x - bw / 2);
      const by = Math.round(e.y - e.r - 8);
      ctx.fillStyle = '#070b14';
      ctx.fillRect(bx - 1, by - 1, bw + 2, 4);
      ctx.fillStyle = e.isElite ? '#f59e0b' : '#ef4444';
      ctx.fillRect(bx, by, Math.max(1, Math.round(bw * (e.hp / e.maxHp))), 2);
    }
  }

  private drawZoneGround(ctx: CanvasRenderingContext2D, z: SkillZone, time: number): void {
    const fade = Math.min(1, z.life * 2.5);
    ctx.save();
    if (z.kind === 'chrono') {
      // Iconic Chrono Rift Clock-Face Time-Dilation Dome!
      const grad = ctx.createRadialGradient(z.x, z.y, 4, z.x, z.y, z.r);
      grad.addColorStop(0, 'rgba(56, 232, 255, 0.06)');
      grad.addColorStop(0.78, 'rgba(56, 232, 255, 0.16)');
      grad.addColorStop(1, 'rgba(245, 185, 66, 0.34)');
      ctx.fillStyle = grad;
      ctx.globalAlpha = fade;
      ctx.beginPath();
      ctx.arc(z.x, z.y, z.r, 0, Math.PI * 2);
      ctx.fill();

      // Outer rune ring + 12 clock ticks
      ctx.strokeStyle = '#38e8ff';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(z.x, z.y, z.r, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = '#f5b942';
      ctx.lineWidth = 1;
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2 + time * 0.12;
        const len = i % 3 === 0 ? 9 : 5;
        ctx.beginPath();
        ctx.moveTo(z.x + Math.cos(a) * (z.r - len), z.y + Math.sin(a) * (z.r - len));
        ctx.lineTo(z.x + Math.cos(a) * z.r, z.y + Math.sin(a) * z.r);
        ctx.stroke();
      }
      // Clock hands spinning gracefully
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.65)';
      ctx.lineWidth = 1.4;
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

      // Rotating accretion spirals
      ctx.strokeStyle = primary;
      ctx.lineWidth = 1.5;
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
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(z.x, z.y, 8 + Math.sin(time * 10) * 1.5, 0, Math.PI * 2);
      ctx.stroke();
    } else if (z.kind === 'solar') {
      ctx.globalAlpha = fade * 0.85;
      const grad = ctx.createRadialGradient(z.x, z.y, 4, z.x, z.y, z.r);
      grad.addColorStop(0, 'rgba(254, 240, 138, 0.48)');
      grad.addColorStop(0.6, 'rgba(249, 115, 22, 0.34)');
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
      ctx.fillStyle = 'rgba(249, 115, 22, 0.32)';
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
    ctx.fillStyle = '#0369a1';
    ctx.beginPath();
    ctx.moveTo(z.x, z.y - 20 + pulse);
    ctx.lineTo(z.x + 8, z.y + 4);
    ctx.lineTo(z.x - 8, z.y + 4);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#7dd3fc';
    ctx.beginPath();
    ctx.moveTo(z.x, z.y - 19 + pulse);
    ctx.lineTo(z.x + 4, z.y + 3);
    ctx.lineTo(z.x - 5, z.y + 3);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#f0f9ff';
    ctx.fillRect(z.x - 1, z.y - 14 + pulse, 2, 10);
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
    const grad = ctx.createRadialGradient(x, y, 2, x, y, r + 10);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.35, color);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.globalAlpha = highlighted ? 0.92 : 0.72;
    ctx.beginPath();
    ctx.ellipse(x, y, r + 6, r * 0.78 + 4, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.globalAlpha = 1;
    ctx.strokeStyle = color;
    ctx.lineWidth = highlighted ? 2.2 : 1.5;
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * 0.72, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Swirling rune dots
    for (let i = 0; i < 6; i++) {
      const a = time * 2.8 + (i / 6) * Math.PI * 2;
      ctx.fillStyle = i % 2 === 0 ? '#ffffff' : color;
      ctx.fillRect(Math.round(x + Math.cos(a) * (r - 2)), Math.round(y + Math.sin(a) * (r * 0.65)), 2, 2);
    }

    // Crisp label pill above portal
    ctx.font = '700 7px ui-monospace, "SFMono-Regular", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const text = highlighted ? `[E] ${label}` : label;
    const tw = Math.min(130, text.length * 4.7 + 10);
    ctx.fillStyle = 'rgba(7, 11, 20, 0.85)';
    ctx.fillRect(Math.round(x - tw / 2), Math.round(y - r - 15), Math.round(tw), 11);
    ctx.strokeStyle = highlighted ? '#fde047' : color;
    ctx.lineWidth = 1;
    ctx.strokeRect(Math.round(x - tw / 2) + 0.5, Math.round(y - r - 15) + 0.5, Math.round(tw) - 1, 10);
    ctx.fillStyle = highlighted ? '#fde047' : '#f8fafc';
    ctx.fillText(text, Math.round(x), Math.round(y - r - 9.5));
    ctx.restore();
  }

  private renderLightingPass(ctx: CanvasRenderingContext2D, engine: GameEngine, camX: number, camY: number): void {
    const lw = this.lightCanvas.width;
    const lh = this.lightCanvas.height;
    const lctx = this.lightCtx;
    const sx = 0.5;
    const sy = 0.5;
    const b = engine.biome;

    // Step 1: Atmospheric twilight ambient overlay with soft punched-out light pools
    lctx.globalCompositeOperation = 'source-over';
    lctx.clearRect(0, 0, lw, lh);
    lctx.fillStyle = b.ambientLight;
    lctx.fillRect(0, 0, lw, lh);

    lctx.globalCompositeOperation = 'destination-out';
    const punch = (wx: number, wy: number, radius: number, strength = 1) => {
      const lx = (wx - camX) * sx;
      const ly = (wy - camY) * sy;
      const lr = radius * sx;
      if (lx + lr < 0 || lx - lr > lw || ly + lr < 0 || ly - lr > lh) return;
      const g = lctx.createRadialGradient(lx, ly, lr * 0.1, lx, ly, lr);
      g.addColorStop(0, `rgba(0,0,0,${strength})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      lctx.fillStyle = g;
      lctx.beginPath();
      lctx.arc(lx, ly, lr, 0, Math.PI * 2);
      lctx.fill();
    };

    punch(engine.player.x, engine.player.y, 115, 0.95);
    for (const t of engine.torches) {
      const flick = Math.sin(engine.time * 10 + t.phase) * 6;
      punch(t.x, t.y - 4, 68 + flick, 0.82);
    }
    for (const pt of engine.portals) punch(pt.x, pt.y, 75, 0.9);
    for (const z of engine.zones) punch(z.x, z.y, z.r + 36, 0.95);
    for (const cl of engine.clones) punch(cl.x, cl.y, 58, 0.75);
    for (const e of engine.enemies) {
      if (e.isBoss || e.isElite) punch(e.x, e.y, e.isBoss ? 105 : 52, 0.75);
    }

    ctx.save();
    ctx.drawImage(this.lightCanvas, 0, 0, CANVAS_W, CANVAS_H);

    // Step 2: Additive colored bloom lights (HD-2D glow!)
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
      const tint = b.id === 1 ? 'rgba(255,146,51,0.2)' : b.id === 2 ? 'rgba(251,191,36,0.2)' : 'rgba(56,232,255,0.18)';
      addGlow(t.x, t.y - 5, 36 + flick, tint);
    }
    addGlow(engine.player.x, engine.player.y, 38, 'rgba(56, 232, 255, 0.14)');
    for (const z of engine.zones) {
      if (z.kind === 'solar' || z.kind === 'quasar') addGlow(z.x, z.y, z.r + 20, 'rgba(251, 146, 60, 0.25)');
      else if (z.kind === 'chrono') addGlow(z.x, z.y, z.r + 14, 'rgba(56, 232, 255, 0.18)');
      else if (z.kind === 'vortex') addGlow(z.x, z.y, z.r + 12, 'rgba(52, 211, 153, 0.22)');
    }
    for (const pt of engine.portals) {
      addGlow(pt.x, pt.y, 44, 'rgba(245, 185, 66, 0.22)');
    }
    ctx.restore();

    // Subtle cinematic edge vignette
    const vig = ctx.createRadialGradient(CANVAS_W / 2, CANVAS_H / 2, CANVAS_H * 0.42, CANVAS_W / 2, CANVAS_H / 2, CANVAS_W * 0.65);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(4, 7, 14, 0.42)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  }

  private drawReticle(ctx: CanvasRenderingContext2D, mx: number, my: number, gold: boolean): void {
    const x = Math.round(mx);
    const y = Math.round(my);
    ctx.save();
    ctx.strokeStyle = gold ? '#fde047' : '#38e8ff';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(x, y, 5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x - 1, y - 1, 2, 2);
    ctx.restore();
  }

  private drawSpriteMaybeFlash(
    ctx: CanvasRenderingContext2D,
    spr: HTMLCanvasElement,
    x: number,
    y: number,
    flipX: boolean,
    flashWhite: boolean
  ): void {
    this.drawSpriteScaled(ctx, spr, x, y, spr.width, spr.height, flipX, flashWhite);
  }

  private drawSpriteScaled(
    ctx: CanvasRenderingContext2D,
    spr: HTMLCanvasElement,
    x: number,
    y: number,
    w: number,
    h: number,
    flipX: boolean,
    flashWhite: boolean
  ): void {
    let src: HTMLCanvasElement = spr;
    if (flashWhite) {
      this.tintCanvas.width = spr.width;
      this.tintCanvas.height = spr.height;
      this.tintCtx.clearRect(0, 0, spr.width, spr.height);
      this.tintCtx.globalCompositeOperation = 'source-over';
      this.tintCtx.drawImage(spr, 0, 0);
      this.tintCtx.globalCompositeOperation = 'source-atop';
      this.tintCtx.fillStyle = 'rgba(255,255,255,0.88)';
      this.tintCtx.fillRect(0, 0, spr.width, spr.height);
      src = this.tintCanvas;
    }

    ctx.save();
    if (flipX) {
      ctx.translate(x + w, y);
      ctx.scale(-1, 1);
      ctx.drawImage(src, 0, 0, w, h);
    } else {
      ctx.drawImage(src, x, y, w, h);
    }
    ctx.restore();
  }

  private drawTintedSprite(
    ctx: CanvasRenderingContext2D,
    spr: HTMLCanvasElement,
    x: number,
    y: number,
    flipX: boolean,
    color: string
  ): void {
    this.tintCanvas.width = spr.width;
    this.tintCanvas.height = spr.height;
    this.tintCtx.clearRect(0, 0, spr.width, spr.height);
    this.tintCtx.globalCompositeOperation = 'source-over';
    this.tintCtx.drawImage(spr, 0, 0);
    this.tintCtx.globalCompositeOperation = 'source-atop';
    this.tintCtx.fillStyle = color;
    this.tintCtx.fillRect(0, 0, spr.width, spr.height);
    this.drawSpriteScaled(ctx, this.tintCanvas, x, y, spr.width, spr.height, flipX, false);
  }
}
