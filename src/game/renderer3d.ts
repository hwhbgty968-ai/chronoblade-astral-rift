import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { WORLD_H, WORLD_W } from './catalogs';
import type { GameEngine } from './engine';
import { HeroRig3D, createEnemyMesh3D, type HeroVisualState } from './heroMesh3d';
import { OPEN_WORLD_REGIONS } from './openWorld';
import { addInkOutline, createWeatheredStoneTexture, makeToonMat } from './toonStyle';

export const RENDER_W = 1280;
export const RENDER_H = 720;

const W_SCALE = 0.145; // 608 -> 88m arena; 2400 -> 348m seamless open world!

function toWorldX(x: number, worldW = WORLD_W): number {
  return (x - worldW * 0.5) * W_SCALE;
}
function toWorldZ(y: number, worldH = WORLD_H): number {
  return (y - worldH * 0.5) * W_SCALE;
}
function toWorldY(z: number): number {
  return z * 0.048;
}

/**
 * Generates painted stormy starry night-nebula sky dome texture (matching the attached Sunken Sanctum & Sky-Bridge artworks!).
 */
function createSkyTexture(biomeId: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  const bg = ctx.createLinearGradient(0, 0, 0, 512);
  if (biomeId === 1) {
    bg.addColorStop(0, '#0a0712');
    bg.addColorStop(0.45, '#1e1124');
    bg.addColorStop(0.75, '#431814');
    bg.addColorStop(1, '#140807');
  } else if (biomeId === 2) {
    bg.addColorStop(0, '#050916');
    bg.addColorStop(0.4, '#112042');
    bg.addColorStop(0.72, '#1b2d56');
    bg.addColorStop(1, '#070b17');
  } else {
    // Sunken Emerald Sanctum stormy moonlit starry teal-slate sky from your photo!
    bg.addColorStop(0, '#08111b');
    bg.addColorStop(0.38, '#132635');
    bg.addColorStop(0.72, '#1a3841');
    bg.addColorStop(1, '#09141a');
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 512);

  // Stormy moonlit clouds + cosmic Milky Way nebula streak!
  const blobs =
    biomeId === 1
      ? [
          { x: 260, y: 170, r: 230, c: 'rgba(249,115,22,0.2)' },
          { x: 740, y: 210, r: 260, c: 'rgba(220,38,38,0.17)' },
          { x: 512, y: 140, r: 200, c: 'rgba(250,204,21,0.13)' },
        ]
      : [
          { x: 240, y: 165, r: 260, c: 'rgba(56,232,255,0.17)' },
          { x: 520, y: 118, r: 280, c: 'rgba(125,211,252,0.19)' },
          { x: 820, y: 185, r: 240, c: 'rgba(99,102,241,0.16)' },
          { x: 512, y: 260, r: 210, c: 'rgba(45,212,191,0.14)' },
        ];
  for (const b of blobs) {
    const g = ctx.createRadialGradient(b.x, b.y, 12, b.x, b.y, b.r);
    g.addColorStop(0, b.c);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(b.x - b.r, b.y - b.r, b.r * 2, b.r * 2);
  }

  // Painted stormy cloud ridges near horizon
  ctx.fillStyle = 'rgba(18, 34, 44, 0.55)';
  for (let i = 0; i < 16; i++) {
    ctx.beginPath();
    ctx.ellipse(i * 72, 245 + (i % 3) * 16, 86, 26, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Glittering stars & constellations
  for (let i = 0; i < 480; i++) {
    const sx = (i * 197.3) % 1024;
    const sy = ((i * 89.7) % 340) + 10;
    const sr = i % 11 === 0 ? 1.9 : i % 3 === 0 ? 1.15 : 0.7;
    ctx.fillStyle = i % 13 === 0 ? '#fde68a' : i % 6 === 0 ? '#a5f3fc' : '#f8fafc';
    ctx.globalAlpha = 0.48 + ((i * 37) % 52) / 100;
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates a rich 1024x1024 hand-painted weathered wet mossy stone flagstone texture
 * with 12 VARIED carved glowing ancient rune glyphs, dark inked grout, wet puddles & emerald moss
 * (directly modeled after the wet rune floor in your attached Sunken Sanctum photo!).
 */
function createFloorTextures(biomeId: number, repeatX: number, repeatY: number): { map: THREE.CanvasTexture; emissiveMap: THREE.CanvasTexture } {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  const em = document.createElement('canvas');
  em.width = 512;
  em.height = 512;
  const ectx = em.getContext('2d')!;
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, 512, 512);

  const pal =
    biomeId === 1
      ? { a: '#2b1b19', b: '#382420', c: '#1f1311', mortar: '#0b0504', moss: '#8c3114', puddle: '#180c0b', rune: '#fb923c' }
      : biomeId === 2
        ? { a: '#1d2940', b: '#273754', c: '#151e30', mortar: '#060a14', moss: '#34526b', puddle: '#0e1729', rune: '#f5b942' }
        : { a: '#233332', b: '#2e413f', c: '#192626', mortar: '#070f10', moss: '#366939', puddle: '#0e222b', rune: '#38f6ff' };

  ctx.fillStyle = pal.mortar;
  ctx.fillRect(0, 0, 512, 512);

  const drawAncientGlyph = (gctx: CanvasRenderingContext2D, cx: number, cy: number, kind: number) => {
    gctx.beginPath();
    switch (kind % 12) {
      case 0: // Diamond Rune
        gctx.moveTo(cx, cy - 14);
        gctx.lineTo(cx + 11, cy);
        gctx.lineTo(cx, cy + 14);
        gctx.lineTo(cx - 11, cy);
        gctx.closePath();
        gctx.moveTo(cx, cy - 6);
        gctx.lineTo(cx, cy + 6);
        break;
      case 1: // Hourglass Chrono Sigil
        gctx.moveTo(cx - 10, cy - 13);
        gctx.lineTo(cx + 10, cy - 13);
        gctx.lineTo(cx - 10, cy + 13);
        gctx.lineTo(cx + 10, cy + 13);
        gctx.closePath();
        break;
      case 2: // Trident Sanctum Glyph
        gctx.moveTo(cx, cy - 14);
        gctx.lineTo(cx, cy + 14);
        gctx.moveTo(cx - 10, cy - 10);
        gctx.lineTo(cx - 10, cy + 1);
        gctx.lineTo(cx + 10, cy + 1);
        gctx.lineTo(cx + 10, cy - 10);
        break;
      case 3: // Crescent Moon & Staff
        gctx.arc(cx, cy - 3, 9, Math.PI * 0.15, Math.PI * 1.45);
        gctx.moveTo(cx, cy - 13);
        gctx.lineTo(cx, cy + 14);
        break;
      case 4: // Spire Triangle
        gctx.moveTo(cx, cy - 14);
        gctx.lineTo(cx + 12, cy + 12);
        gctx.lineTo(cx - 12, cy + 12);
        gctx.closePath();
        gctx.moveTo(cx - 6, cy + 4);
        gctx.lineTo(cx + 6, cy + 4);
        break;
      case 5: // Twin Parallel Runes
        gctx.moveTo(cx - 7, cy - 13);
        gctx.lineTo(cx - 7, cy + 13);
        gctx.moveTo(cx + 7, cy - 13);
        gctx.lineTo(cx + 7, cy + 13);
        gctx.moveTo(cx - 7, cy - 4);
        gctx.lineTo(cx + 7, cy + 5);
        break;
      case 6: // Starburst Cross
        gctx.moveTo(cx - 11, cy);
        gctx.lineTo(cx + 11, cy);
        gctx.moveTo(cx, cy - 13);
        gctx.lineTo(cx, cy + 13);
        gctx.moveTo(cx - 7, cy - 7);
        gctx.lineTo(cx + 7, cy + 7);
        break;
      case 7: // Eldritch Fork
        gctx.moveTo(cx, cy + 14);
        gctx.lineTo(cx, cy - 2);
        gctx.lineTo(cx - 10, cy - 13);
        gctx.moveTo(cx, cy - 2);
        gctx.lineTo(cx + 10, cy - 13);
        gctx.moveTo(cx - 7, cy + 6);
        gctx.lineTo(cx + 7, cy + 6);
        break;
      case 8: // Nested Arch
        gctx.arc(cx, cy + 6, 10, Math.PI, 0);
        gctx.moveTo(cx - 10, cy + 6);
        gctx.lineTo(cx - 10, cy + 13);
        gctx.moveTo(cx + 10, cy + 6);
        gctx.lineTo(cx + 10, cy + 13);
        gctx.moveTo(cx, cy - 12);
        gctx.lineTo(cx, cy + 10);
        break;
      case 9: // Zigzag Bolt Rune
        gctx.moveTo(cx - 7, cy - 13);
        gctx.lineTo(cx + 8, cy - 3);
        gctx.lineTo(cx - 8, cy + 4);
        gctx.lineTo(cx + 7, cy + 13);
        break;
      case 10: // Circle & Pillars
        gctx.arc(cx, cy, 8, 0, Math.PI * 2);
        gctx.moveTo(cx - 12, cy - 12);
        gctx.lineTo(cx + 12, cy - 12);
        gctx.moveTo(cx - 12, cy + 12);
        gctx.lineTo(cx + 12, cy + 12);
        break;
      default: // Crown Sigil
        gctx.moveTo(cx - 11, cy + 10);
        gctx.lineTo(cx - 11, cy - 8);
        gctx.lineTo(cx, cy + 2);
        gctx.lineTo(cx + 11, cy - 8);
        gctx.lineTo(cx + 11, cy + 10);
        gctx.closePath();
        break;
    }
    gctx.stroke();
  };

  const step = 64;
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      const x = col * step + (row % 2 === 1 ? 20 : 0);
      const y = row * step;
      const drawSlab = (sx: number) => {
        const seed = (row * 19 + col * 37 + biomeId * 13) % 23;
        const g = ctx.createLinearGradient(sx, y, sx + step, y + step);
        g.addColorStop(0, seed % 3 === 0 ? pal.a : seed % 3 === 1 ? pal.b : pal.c);
        g.addColorStop(1, (row + col) % 2 === 0 ? pal.b : pal.a);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.roundRect(sx + 2.5, y + 2.5, step - 5, step - 5, 5);
        ctx.fill();

        // Dark inked stone outline + chipped bevel highlight
        ctx.strokeStyle = pal.mortar;
        ctx.lineWidth = 2.2;
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,0.12)';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(sx + 4.5, y + 4.5, step - 9, step - 9);

        // Chiseled fracture cracks
        if (seed % 4 === 0) {
          ctx.strokeStyle = 'rgba(10, 18, 18, 0.55)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(sx + 10, y + 14);
          ctx.lineTo(sx + 28, y + 26);
          ctx.lineTo(sx + 46, y + 19);
          ctx.stroke();
        }

        // Lush emerald moss tufts nestled in mortar corners (straight out of the photo!)
        if (seed < 7) {
          ctx.fillStyle = pal.moss;
          ctx.globalAlpha = 0.72;
          ctx.beginPath();
          ctx.ellipse(sx + 14 + (seed % 4) * 10, y + 54, 15, 7, 0.25, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 1;
        } else if (seed >= 7 && seed <= 10) {
          // Dark rain-soaked mirror puddle reflecting faint cyan light!
          ctx.fillStyle = pal.puddle;
          ctx.globalAlpha = 0.7;
          ctx.beginPath();
          ctx.ellipse(sx + 32, y + 34, 20, 13, -0.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = 'rgba(125, 211, 252, 0.28)';
          ctx.lineWidth = 1.4;
          ctx.stroke();
          ctx.globalAlpha = 1;
        }

        // 12 VARIED Carved Glowing Ancient Runes across the slabs!
        if (seed === 5 || seed === 11 || seed === 17 || seed === 21) {
          ectx.strokeStyle = pal.rune;
          ectx.lineWidth = 3.2;
          ectx.lineCap = 'round';
          ectx.lineJoin = 'round';
          ectx.shadowColor = pal.rune;
          ectx.shadowBlur = 8;
          drawAncientGlyph(ectx, sx + 32, y + 32, row * 5 + col * 3 + seed);

          // Also etch subtle pale carving directly on diffuse stone so it reads clearly in daylight!
          ctx.strokeStyle = 'rgba(165, 243, 252, 0.45)';
          ctx.lineWidth = 2;
          drawAncientGlyph(ctx, sx + 32, y + 32, row * 5 + col * 3 + seed);
        }
      };
      drawSlab(x);
      if (x + step > 512) drawSlab(x - 512);
    }
  }

  const map = new THREE.CanvasTexture(c);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(repeatX, repeatY);
  map.colorSpace = THREE.SRGBColorSpace;

  const emissiveMap = new THREE.CanvasTexture(em);
  emissiveMap.wrapS = emissiveMap.wrapT = THREE.RepeatWrapping;
  emissiveMap.repeat.set(repeatX, repeatY);
  emissiveMap.colorSpace = THREE.SRGBColorSpace;

  return { map, emissiveMap };
}

/**
 * Generates the glowing spiral galaxy vortex core texture for the Colossal Astral Clockwork Portal.
 */
function createPortalVortexTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  const cx = 256;
  const cy = 256;

  const bg = ctx.createRadialGradient(cx, cy, 8, cx, cy, 250);
  bg.addColorStop(0, '#fffbeb');
  bg.addColorStop(0.16, '#38e8ff');
  bg.addColorStop(0.42, '#1e3a8a');
  bg.addColorStop(0.75, '#0f172a');
  bg.addColorStop(1, 'rgba(5,8,16,0)');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 512);

  for (let arm = 0; arm < 5; arm++) {
    ctx.strokeStyle = arm % 2 === 0 ? 'rgba(56,232,255,0.62)' : 'rgba(245,185,66,0.48)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    for (let s = 0; s <= 40; s++) {
      const f = s / 40;
      const a = (arm / 5) * Math.PI * 2 + f * 4.5;
      const r = 12 + f * 215;
      const px = cx + Math.cos(a) * r;
      const py = cy + Math.sin(a) * r;
      if (s === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }

  const romans = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
  ctx.font = 'bold 26px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fef08a';
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
    ctx.save();
    ctx.translate(cx + Math.cos(a) * 218, cy + Math.sin(a) * 218);
    ctx.rotate(a + Math.PI / 2);
    ctx.fillText(romans[i], 0, 0);
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates a soft glowing circular sprite for turquoise floating spirit motes!
 */
function createGlowSpriteTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.32, 'rgba(125,249,255,0.85)');
  g.addColorStop(0.7, 'rgba(56,232,255,0.25)');
  g.addColorStop(1, 'rgba(56,232,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Full Real-Time 3D Zelda Breath of the Wild × Genshin Impact Painterly Cel-Shaded Renderer!
 * Supports both the seamless 2400x2400 4-Region Open World AND Arena Chambers,
 * with UnrealBloomPass, Double-Tier Romanesque Colonnades, Floating Gold-Filigree Stone Arches,
 * Slanted Diagonal Rain Streaks, Glowing Spirit Motes, and Full 2-Bone Hero/Boss Animations!
 */
export class Renderer3D {
  private renderer: THREE.WebGLRenderer;
  private composer: EffectComposer;
  private bloomPass: UnrealBloomPass;
  private scene = new THREE.Scene();
  private camera: THREE.PerspectiveCamera;
  private heroRig = new HeroRig3D(false);

  private envGroup = new THREE.Group();
  private dynamicFxGroup = new THREE.Group();
  private skyMesh: THREE.Mesh | null = null;
  private portalGroup = new THREE.Group();
  private portalVortexMesh: THREE.Mesh | null = null;
  private portalGearA: THREE.Mesh | null = null;
  private portalGearB: THREE.Mesh | null = null;
  private portalHandBig: THREE.Mesh | null = null;
  private portalHandSmall: THREE.Mesh | null = null;
  private floatingRocks: THREE.Mesh[] = [];
  private floatingArches: { grp: THREE.Group; baseY: number; phase: number }[] = [];
  private rainLines: THREE.LineSegments | null = null;
  private spiritMotes: THREE.Points | null = null;
  private ambientLight!: THREE.HemisphereLight;
  private sunLight!: THREE.DirectionalLight;
  private frontFill!: THREE.DirectionalLight;
  private heroPointLight!: THREE.PointLight;

  private enemyMeshes = new Map<number, THREE.Group>();
  private cloneRigs = new Map<number, HeroRig3D>();
  private propMeshes = new Map<number, THREE.Group>();
  private shrineMeshes = new Map<string, THREE.Group>();
  private portalExitMeshes = new Map<string, THREE.Group>();

  private builtEnvSig = '';
  private lastSkyBiomeId = -1;
  private smoothCamPos = new THREE.Vector3(0, 8, 56);
  private smoothCamLook = new THREE.Vector3(0, 3, 28);
  public camPitch = 0.22;

  private projGeo = new THREE.SphereGeometry(0.42, 8, 6);
  private particleGeo = new THREE.OctahedronGeometry(0.18);
  private tempVec = new THREE.Vector3();

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    this.renderer.setSize(RENDER_W, RENDER_H, false);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.BasicShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.02;

    this.camera = new THREE.PerspectiveCamera(52, RENDER_W / RENDER_H, 0.25, 580);
    this.scene.fog = new THREE.FogExp2(0x07131a, 0.0044);

    // Cinematic Post-Processing Pipeline: RenderPass -> Half-Res UnrealBloomPass -> OutputPass!
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(RENDER_W * 0.5, RENDER_H * 0.5), 0.36, 0.36, 0.88);
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());

    // Painterly Three-Point Cel-Shading Illumination (moody stormy moonlit contrast matching target painting!)
    this.ambientLight = new THREE.HemisphereLight(0x7dd3fc, 0x0f1f24, 0.78);
    this.scene.add(this.ambientLight);

    this.sunLight = new THREE.DirectionalLight(0xe0f2fe, 1.08);
    this.sunLight.position.set(28, 56, -34);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(512, 512);
    this.sunLight.shadow.camera.near = 4;
    this.sunLight.shadow.camera.far = 200;
    const sc = 78;
    this.sunLight.shadow.camera.left = -sc;
    this.sunLight.shadow.camera.right = sc;
    this.sunLight.shadow.camera.top = sc;
    this.sunLight.shadow.camera.bottom = -sc;
    this.scene.add(this.sunLight);

    // Cool turquoise back-rim light separating stone silhouettes from the stormy sky
    const rim = new THREE.DirectionalLight(0x38e8ff, 0.68);
    rim.position.set(-28, 22, -40);
    this.scene.add(rim);

    // Soft camera-side front fill light so sculpted stone titans & Kaelen read crisply without washing out ground!
    this.frontFill = new THREE.DirectionalLight(0xa5f3fc, 0.62);
    this.frontFill.position.set(12, 26, 44);
    this.scene.add(this.frontFill);

    this.heroPointLight = new THREE.PointLight(0x38e8ff, 1.35, 14);
    this.scene.add(this.heroPointLight);

    this.scene.add(this.envGroup);
    this.scene.add(this.portalGroup);
    this.scene.add(this.dynamicFxGroup);
    this.scene.add(this.heroRig.root);

    this.buildColossalClockworkPortal();
    this.buildAtmosphericWeather();
  }

  private buildColossalClockworkPortal(): void {
    const goldMat = makeToonMat('#f5b942', { emissive: '#92400e', emissiveIntensity: 0.72 });
    const cyanMat = new THREE.MeshBasicMaterial({ color: '#7dd3fc' });

    this.portalGroup.add(addInkOutline(new THREE.Mesh(new THREE.TorusGeometry(15.2, 0.78, 12, 64), goldMat), 1.03));
    this.portalGroup.add(new THREE.Mesh(new THREE.TorusGeometry(11.8, 0.45, 10, 56), goldMat));
    this.portalGroup.add(new THREE.Mesh(new THREE.TorusGeometry(16.1, 0.18, 8, 64), cyanMat));

    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const spire = addInkOutline(new THREE.Mesh(new THREE.ConeGeometry(1.25, 4.2, 4), goldMat), 1.04);
      spire.position.set(Math.cos(a) * 16.8, Math.sin(a) * 16.8, 0);
      spire.rotation.z = a - Math.PI / 2;
      this.portalGroup.add(spire);
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.82), cyanMat);
      gem.position.set(Math.cos(a) * 15.6, Math.sin(a) * 15.6, 0.6);
      this.portalGroup.add(gem);
    }

    const vortexMat = new THREE.MeshBasicMaterial({
      map: createPortalVortexTexture(),
      transparent: true,
      opacity: 0.96,
      side: THREE.DoubleSide,
    });
    this.portalVortexMesh = new THREE.Mesh(new THREE.CircleGeometry(14.8, 48), vortexMat);
    this.portalVortexMesh.position.z = -0.35;
    this.portalGroup.add(this.portalVortexMesh);

    this.portalGearA = new THREE.Mesh(new THREE.TorusGeometry(3.8, 0.38, 6, 12), goldMat);
    this.portalGearA.position.set(-3.5, 2.4, 0.25);
    this.portalGroup.add(this.portalGearA);

    this.portalGearB = new THREE.Mesh(new THREE.TorusGeometry(4.6, 0.38, 6, 14), goldMat);
    this.portalGearB.position.set(3.7, -3.1, 0.25);
    this.portalGroup.add(this.portalGearB);

    this.portalHandBig = new THREE.Mesh(new THREE.BoxGeometry(0.5, 10.6, 0.22), cyanMat);
    this.portalHandBig.geometry.translate(0, 4.8, 0);
    this.portalHandBig.position.z = 0.55;
    this.portalGroup.add(this.portalHandBig);

    this.portalHandSmall = new THREE.Mesh(new THREE.BoxGeometry(0.6, 6.8, 0.24), goldMat);
    this.portalHandSmall.geometry.translate(0, 3.1, 0);
    this.portalHandSmall.position.z = 0.65;
    this.portalGroup.add(this.portalHandSmall);

    const rockMat = makeToonMat('#46585c', { map: createWeatheredStoneTexture('sanctum_stone') });
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const distR = 18.2 + (i % 3) * 3.8;
      const rock = addInkOutline(new THREE.Mesh(new THREE.DodecahedronGeometry(1.0 + (i % 4) * 0.45, 0), rockMat), 1.05);
      rock.position.set(Math.cos(a) * distR, Math.sin(a) * distR * 0.82, (i % 2 === 0 ? 1 : -1) * 3.8);
      this.floatingRocks.push(rock);
      this.portalGroup.add(rock);
    }

    const pLight = new THREE.PointLight(0xf5b942, 4.4, 95);
    pLight.position.set(0, 0, 10);
    this.portalGroup.add(pLight);
  }

  /**
   * Builds slanted diagonal silver rain streaks (LineSegments!) + drifting glowing turquoise spirit motes
   * centered dynamically around Kaelen so the entire 348m Open World is lushly atmospheric!
   */
  private buildAtmosphericWeather(): void {
    // 1. Slanted Diagonal Rain Streaks (exact rainy mood of your attached photo!)
    const streakCount = 340;
    const rainPos = new Float32Array(streakCount * 6);
    for (let i = 0; i < streakCount; i++) {
      const rx = (Math.random() - 0.5) * 90;
      const ry = Math.random() * 38;
      const rz = (Math.random() - 0.5) * 90;
      rainPos[i * 6 + 0] = rx;
      rainPos[i * 6 + 1] = ry;
      rainPos[i * 6 + 2] = rz;
      // Diagonal silver streak vector!
      rainPos[i * 6 + 3] = rx - 0.42;
      rainPos[i * 6 + 4] = ry - 2.35;
      rainPos[i * 6 + 5] = rz + 0.12;
    }
    const rGeo = new THREE.BufferGeometry();
    rGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
    this.rainLines = new THREE.LineSegments(
      rGeo,
      new THREE.LineBasicMaterial({ color: '#bae6fd', transparent: true, opacity: 0.32 })
    );
    this.scene.add(this.rainLines);

    // 2. Glowing Floating Turquoise Spirit Motes (matching the glowing floating particles in your photo!)
    const moteCount = 180;
    const motePos = new Float32Array(moteCount * 3);
    for (let i = 0; i < moteCount; i++) {
      motePos[i * 3 + 0] = (Math.random() - 0.5) * 86;
      motePos[i * 3 + 1] = 0.6 + Math.random() * 14;
      motePos[i * 3 + 2] = (Math.random() - 0.5) * 86;
    }
    const mGeo = new THREE.BufferGeometry();
    mGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
    this.spiritMotes = new THREE.Points(
      mGeo,
      new THREE.PointsMaterial({
        map: createGlowSpriteTexture(),
        color: '#67e8f9',
        size: 0.72,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    this.scene.add(this.spiritMotes);
  }

  /**
   * Builds a sculpted TWO-STORY ROMANESQUE COLONNADED RUIN GALLERY (directly matching the
   * double-tier arched temples draped with moss & gold frieze in your attached Sunken Sanctum photo!).
   */
  private buildRomanesqueColonnade(
    bays: number,
    stoneMat: THREE.Material,
    filigreeMat: THREE.Material,
    mossMat: THREE.Material
  ): THREE.Group {
    const grp = new THREE.Group();
    const baySpan = 5.4;
    const totalLen = bays * baySpan;

    // Stepped stone foundation plinth
    const plinth = addInkOutline(new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.1, totalLen + 2.4), stoneMat), 1.02);
    plinth.position.y = 0.55;
    plinth.receiveShadow = true;
    grp.add(plinth);

    // Gold-Filigree Mid-Tier Architrave Cornice Beam!
    const beam = addInkOutline(new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.15, totalLen + 2.6), filigreeMat), 1.02);
    beam.position.y = 7.4;
    beam.castShadow = true;
    grp.add(beam);

    // Lower Fluted Columns + Upper Arched Gallery Openings!
    const colGeo = new THREE.CylinderGeometry(0.54, 0.66, 6.0, 10);
    const upperPierGeo = new THREE.BoxGeometry(1.1, 4.4, 1.1);
    const archGeo = new THREE.TorusGeometry(baySpan * 0.42, 0.52, 7, 16, Math.PI);

    for (let i = 0; i <= bays; i++) {
      const z = -totalLen * 0.5 + i * baySpan;

      // Lower fluted stone column + Doric base & capital
      const col = addInkOutline(new THREE.Mesh(colGeo, stoneMat), 1.045);
      col.position.set(0, 4.0, z);
      col.castShadow = true;
      grp.add(col);
      const base = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.45, 1.65), stoneMat);
      base.position.set(0, 1.25, z);
      grp.add(base);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.4, 1.65), filigreeMat);
      cap.position.set(0, 6.85, z);
      grp.add(cap);

      // Upper gallery pier (partially broken near ends for ruined silhouette!)
      const pierH = i === 0 || i === bays ? 0.68 : 1.0;
      const pier = new THREE.Mesh(upperPierGeo, stoneMat);
      pier.scale.y = pierH;
      pier.position.set(0, 8.0 + 2.2 * pierH, z);
      grp.add(pier);

      // Upper semicircular Romanesque arches connecting bays
      if (i < bays) {
        const midZ = z + baySpan * 0.5;
        const arch = new THREE.Mesh(archGeo, stoneMat);
        arch.rotation.y = Math.PI / 2;
        arch.position.set(0, 11.4, midZ);
        grp.add(arch);

        // Broken cornice cap & draped lush moss tuft above each bay!
        if (i % 2 === 0 || i < bays - 1) {
          const topCap = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.9, baySpan + 0.3), stoneMat);
          topCap.position.set(0, 13.75, midZ);
          grp.add(topCap);
          const moss = new THREE.Mesh(new THREE.DodecahedronGeometry(1.25, 0), mossMat);
          moss.position.set(0.3, 14.3, midZ);
          moss.scale.set(1.1, 0.5, 1.75);
          grp.add(moss);
        }
      }
    }

    return grp;
  }

  /**
   * Builds a FLOATING BROKEN MOSSY STONE ARCH with gold-filigree carved faces & orbiting stone chunks
   * suspended mid-air (exact signature floating arches flanking the Verdant Colossus in your photo!).
   */
  private buildFloatingFiligreeArch(
    stoneMat: THREE.Material,
    filigreeMat: THREE.Material,
    mossMat: THREE.Material
  ): THREE.Group {
    const grp = new THREE.Group();
    const pL = addInkOutline(new THREE.Mesh(new THREE.BoxGeometry(2.1, 7.2, 2.0), stoneMat), 1.04);
    pL.position.set(-3.4, 0, 0);
    const pR = addInkOutline(new THREE.Mesh(new THREE.BoxGeometry(2.1, 5.4, 2.0), stoneMat), 1.04);
    pR.position.set(3.4, -0.8, 0);

    // Ornate Gold-Filigree Spandrel Header Block!
    const spandrelL = addInkOutline(new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.6, 2.15), filigreeMat), 1.04);
    spandrelL.position.set(-2.9, 3.9, 0);
    const spandrelR = addInkOutline(new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.2, 2.15), filigreeMat), 1.04);
    spandrelR.position.set(2.9, 3.6, 0);

    const arch = addInkOutline(new THREE.Mesh(new THREE.TorusGeometry(3.35, 0.95, 8, 22, Math.PI), stoneMat), 1.04);
    arch.position.set(0, 2.35, 0);

    const moss = addInkOutline(new THREE.Mesh(new THREE.DodecahedronGeometry(1.1, 0), mossMat), 1.05);
    moss.position.set(-2.6, 5.3, 0.2);
    moss.scale.set(1.6, 0.55, 1.1);

    // Orbiting shattered stone chunks floating underneath the broken piers!
    for (const [cx, cy, cz, cr] of [
      [-3.8, -5.2, 0.6, 0.85],
      [3.9, -4.8, -0.5, 0.72],
      [-1.5, -4.1, 1.1, 0.52],
    ]) {
      const chunk = addInkOutline(new THREE.Mesh(new THREE.DodecahedronGeometry(cr, 0), stoneMat), 1.06);
      chunk.position.set(cx, cy, cz);
      grp.add(chunk);
    }

    grp.add(pL, pR, spandrelL, spandrelR, arch, moss);
    return grp;
  }

  private updateSkyAndAtmosphere(biomeId: number): void {
    if (biomeId === this.lastSkyBiomeId) return;
    this.lastSkyBiomeId = biomeId;

    if (this.skyMesh) this.scene.remove(this.skyMesh);
    const skyTex = createSkyTexture(biomeId);
    this.skyMesh = new THREE.Mesh(
      new THREE.SphereGeometry(320, 28, 18),
      new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false })
    );
    this.scene.add(this.skyMesh);

    this.scene.fog = new THREE.FogExp2(biomeId === 1 ? 0x1d0d0a : biomeId === 2 ? 0x0a1328 : 0x0c1d24, 0.0044);
    this.ambientLight.color.set(biomeId === 1 ? 0xfdba74 : biomeId === 2 ? 0xfde68a : 0x9ee7f5);
    this.sunLight.color.set(biomeId === 1 ? 0xff9d42 : biomeId === 2 ? 0xfef3c7 : 0xdff7ff);

    if (this.rainLines) {
      this.rainLines.visible = biomeId === 0;
    }
    if (this.spiritMotes) {
      const mMat = this.spiritMotes.material as THREE.PointsMaterial;
      mMat.color.set(biomeId === 1 ? '#fb923c' : biomeId === 2 ? '#fde047' : '#67e8f9');
    }
  }

  private rebuildEnvironment(engine: GameEngine): void {
    this.updateSkyAndAtmosphere(engine.biome.id);

    const sig = engine.openWorld
      ? `OPEN_WORLD|${engine.worldW}|${engine.worldH}`
      : `ROOM|${engine.biome.id}|${engine.floor}|${engine.roomIndex}|${engine.walls.length}`;
    if (sig === this.builtEnvSig) return;
    this.builtEnvSig = sig;

    while (this.envGroup.children.length > 0) {
      this.envGroup.remove(this.envGroup.children.pop()!);
    }
    this.floatingArches = [];

    const b = engine.biome;
    const wW = engine.worldW;
    const wH = engine.worldH;
    const deckW = wW * W_SCALE;
    const deckD = wH * W_SCALE;

    // Position Colossal Golden Astral Clockwork Portal crowning the distant Northern Astral Chrono-Citadel
    // (so Sunken Sanctum frames the Verdant Colossus cleanly against the stormy starlit sky & floating arches!)
    this.portalGroup.position.set(0, engine.openWorld ? 18 : 16.5, engine.openWorld ? toWorldZ(190, wH) : -deckD * 0.5 - 20);
    this.portalGroup.scale.setScalar(engine.openWorld ? 1.05 : 1.0);

    const sanctumStoneMat = makeToonMat('#697c74', { map: createWeatheredStoneTexture('sanctum_stone') });
    const filigreeMat = makeToonMat('#9e9776', { map: createWeatheredStoneTexture('gold_filigree') });
    const mossMat = makeToonMat('#46783d', { emissive: '#102e19', emissiveIntensity: 0.14 });
    const emberStoneMat = makeToonMat('#52322d', { map: createWeatheredStoneTexture('ember_basalt') });
    const astralMarbleMat = makeToonMat('#4c648f', { map: createWeatheredStoneTexture('astral_marble') });

    // 1. Hand-Painted Wet Mossy Flagstone Deck with 12 Varied Glowing Ancient Runes (zero specular glare blowout!)
    const repX = engine.openWorld ? 24 : 6;
    const repY = engine.openWorld ? 24 : 4;
    const { map: floorMap, emissiveMap: runeMap } = createFloorTextures(engine.openWorld ? 0 : b.id, repX, repY);
    const deckMat = new THREE.MeshStandardMaterial({
      map: floorMap,
      emissive: engine.openWorld ? '#38e8ff' : b.id === 1 ? '#fb923c' : b.id === 2 ? '#f5b942' : '#38e8ff',
      emissiveMap: runeMap,
      emissiveIntensity: 1.08,
      roughness: 0.82,
      metalness: 0.05,
    });
    const deck = new THREE.Mesh(new THREE.BoxGeometry(deckW, 3.6, deckD), deckMat);
    deck.position.set(0, -1.8, 0);
    deck.receiveShadow = true;
    this.envGroup.add(deck);

    if (engine.openWorld) {
      // ======== SEAMLESS 4-REGION ZELDA OPEN WORLD ARCHITECTURE ========
      // A. SUNKEN EMERALD SANCTUM (Central Courtyard — matching your attached photo!)
      // Double-Tier Fluted Romanesque Colonnades flanking East & West of the central courtyard!
      const westCol = this.buildRomanesqueColonnade(10, sanctumStoneMat, filigreeMat, mossMat);
      westCol.position.set(toWorldX(915, wW), 0, toWorldZ(1210, wH));
      this.envGroup.add(westCol);

      const eastCol = this.buildRomanesqueColonnade(10, sanctumStoneMat, filigreeMat, mossMat);
      eastCol.position.set(toWorldX(1485, wW), 0, toWorldZ(1210, wH));
      this.envGroup.add(eastCol);

      // Luminous Sunken Turquoise Pool & Concentric Ancient Rune Sanctuary Ring around Verdant Colossus!
      const poolMesh = new THREE.Mesh(
        new THREE.CircleGeometry(21, 42),
        new THREE.MeshBasicMaterial({ color: '#0c3e47', transparent: true, opacity: 0.62 })
      );
      poolMesh.rotation.x = -Math.PI / 2;
      poolMesh.position.set(toWorldX(1200, wW), 0.04, toWorldZ(1020, wH));
      this.envGroup.add(poolMesh);

      const sanctumRing = new THREE.Mesh(
        new THREE.RingGeometry(19.8, 21.0, 48),
        new THREE.MeshBasicMaterial({ color: '#22d3ee', transparent: true, opacity: 0.56, side: THREE.DoubleSide })
      );
      sanctumRing.rotation.x = -Math.PI / 2;
      sanctumRing.position.set(toWorldX(1200, wW), 0.07, toWorldZ(1020, wH));
      this.envGroup.add(sanctumRing);

      // Floating Broken Mossy Gold-Filigree Stone Arches soaring on both sides of the Verdant Colossus!
      const archCoords = [
        { x: 1020, y: 12.2, z: 1085, ry: 0.36 },
        { x: 1380, y: 12.8, z: 1085, ry: -0.36 },
        { x: 965, y: 15.5, z: 935, ry: 0.24 },
        { x: 1435, y: 16.0, z: 935, ry: -0.24 },
        { x: 1045, y: 10.5, z: 1320, ry: 0.42 },
        { x: 1355, y: 10.8, z: 1320, ry: -0.42 },
      ];
      archCoords.forEach((ac, idx) => {
        const arch = this.buildFloatingFiligreeArch(sanctumStoneMat, filigreeMat, mossMat);
        arch.position.set(toWorldX(ac.x, wW), ac.y, toWorldZ(ac.z, wH));
        arch.rotation.y = ac.ry;
        this.envGroup.add(arch);
        this.floatingArches.push({ grp: arch, baseY: ac.y, phase: idx * 1.1 });
      });

      // Scattered mossy cracked boulders & carved gold-filigree fallen slabs framing the foreground promenade!
      const rubbleCoords: [number, number, number, number][] = [
        [1065, 1465, 1.4, 0.3],
        [1335, 1460, 1.5, -0.4],
        [1095, 1340, 1.15, 0.8],
        [1305, 1335, 1.25, -0.6],
        [1110, 1145, 1.1, 0.2],
        [1290, 1145, 1.2, -0.5],
      ];
      for (const [rx, ry, sc, rot] of rubbleCoords) {
        const rock = addInkOutline(new THREE.Mesh(new THREE.DodecahedronGeometry(sc, 0), sanctumStoneMat), 1.05);
        rock.scale.set(1.25, 0.62, 1.0);
        rock.position.set(toWorldX(rx, wW), sc * 0.32, toWorldZ(ry, wH));
        rock.rotation.y = rot;
        rock.castShadow = true;
        this.envGroup.add(rock);
        const tuft = addInkOutline(new THREE.Mesh(new THREE.DodecahedronGeometry(sc * 0.55, 0), mossMat), 1.06);
        tuft.scale.set(1.3, 0.42, 1.1);
        tuft.position.set(toWorldX(rx, wW) + 0.3, sc * 0.56, toWorldZ(ry, wH));
        this.envGroup.add(tuft);
      }

      // B. WESTERN SANCTUARY GROVE (Emerald Healing Pool + Safe Haven Pavilion Colonnade)
      const grovePool = new THREE.Mesh(
        new THREE.CircleGeometry(24, 36),
        new THREE.MeshBasicMaterial({ color: '#0f3d33', transparent: true, opacity: 0.55 })
      );
      grovePool.rotation.x = -Math.PI / 2;
      grovePool.position.set(toWorldX(540, wW), 0.04, toWorldZ(1240, wH));
      this.envGroup.add(grovePool);

      const groveCol = this.buildRomanesqueColonnade(5, sanctumStoneMat, filigreeMat, mossMat);
      groveCol.position.set(toWorldX(340, wW), 0, toWorldZ(1240, wH));
      this.envGroup.add(groveCol);

      // C. EASTERN OBSIDIAN EMBER FORGE (Volcanic Basalt Disc + Glowing Lava Crater + Charred Arches!)
      const forgeFloor = new THREE.Mesh(
        new THREE.CircleGeometry(46, 42),
        makeToonMat('#3b1a16', { map: createWeatheredStoneTexture('ember_basalt'), emissive: '#7c2d12', emissiveIntensity: 0.25 })
      );
      forgeFloor.rotation.x = -Math.PI / 2;
      forgeFloor.position.set(toWorldX(1920, wW), 0.05, toWorldZ(1190, wH));
      this.envGroup.add(forgeFloor);

      const forgeRing = new THREE.Mesh(
        new THREE.RingGeometry(24, 25.5, 42),
        new THREE.MeshBasicMaterial({ color: '#fb923c', transparent: true, opacity: 0.78, side: THREE.DoubleSide })
      );
      forgeRing.rotation.x = -Math.PI / 2;
      forgeRing.position.set(toWorldX(1960, wW), 0.09, toWorldZ(1160, wH));
      this.envGroup.add(forgeRing);

      const forgeCol = this.buildRomanesqueColonnade(6, emberStoneMat, filigreeMat, emberStoneMat);
      forgeCol.position.set(toWorldX(2180, wW), 0, toWorldZ(1180, wH));
      this.envGroup.add(forgeCol);

      // D. NORTHERN ASTRAL CHRONO-CITADEL (Royal Starlit Courtyard leading to the Colossal Clockwork Portal!)
      const citFloor = new THREE.Mesh(
        new THREE.CircleGeometry(48, 48),
        makeToonMat('#26385e', { map: createWeatheredStoneTexture('astral_marble'), emissive: '#1e3a8a', emissiveIntensity: 0.25 })
      );
      citFloor.rotation.x = -Math.PI / 2;
      citFloor.position.set(toWorldX(1200, wW), 0.05, toWorldZ(440, wH));
      this.envGroup.add(citFloor);

      const citRing = new THREE.Mesh(
        new THREE.RingGeometry(21, 22.4, 48),
        new THREE.MeshBasicMaterial({ color: '#f5b942', transparent: true, opacity: 0.8, side: THREE.DoubleSide })
      );
      citRing.rotation.x = -Math.PI / 2;
      citRing.position.set(toWorldX(1200, wW), 0.09, toWorldZ(420, wH));
      this.envGroup.add(citRing);

      const citColL = this.buildRomanesqueColonnade(6, astralMarbleMat, filigreeMat, astralMarbleMat);
      citColL.position.set(toWorldX(960, wW), 0, toWorldZ(460, wH));
      this.envGroup.add(citColL);
      const citColR = this.buildRomanesqueColonnade(6, astralMarbleMat, filigreeMat, astralMarbleMat);
      citColR.position.set(toWorldX(1440, wW), 0, toWorldZ(460, wH));
      this.envGroup.add(citColR);
    } else {
      // ======== ARENA / BOSS DUEL CHAMBER (NOW ALSO WITH FULL DOUBLE-TIER ROMANESQUE COLONNADES!) ========
      const roomStone = b.id === 1 ? emberStoneMat : b.id === 2 ? astralMarbleMat : sanctumStoneMat;
      const roomMoss = b.id === 1 ? emberStoneMat : mossMat;

      const leftCol = this.buildRomanesqueColonnade(7, roomStone, filigreeMat, roomMoss);
      leftCol.position.set(-deckW * 0.5 - 2.6, 0, 0);
      this.envGroup.add(leftCol);

      const rightCol = this.buildRomanesqueColonnade(7, roomStone, filigreeMat, roomMoss);
      rightCol.position.set(deckW * 0.5 + 2.6, 0, 0);
      this.envGroup.add(rightCol);

      const archPositions = [
        { x: -deckW * 0.5 - 10, y: 11, z: -13, ry: 0.35 },
        { x: deckW * 0.5 + 10, y: 12, z: -14, ry: -0.35 },
        { x: -16, y: 14.5, z: -deckD * 0.5 - 7, ry: 0.18 },
        { x: 16, y: 14.5, z: -deckD * 0.5 - 7, ry: -0.18 },
      ];
      archPositions.forEach((ap, idx) => {
        const arch = this.buildFloatingFiligreeArch(roomStone, filigreeMat, roomMoss);
        arch.position.set(ap.x, ap.y, ap.z);
        arch.rotation.y = ap.ry;
        this.envGroup.add(arch);
        this.floatingArches.push({ grp: arch, baseY: ap.y, phase: idx * 1.4 });
      });

      const floorRing = new THREE.Mesh(
        new THREE.RingGeometry(9.6, 10.4, 48),
        new THREE.MeshBasicMaterial({ color: b.id === 0 ? '#38e8ff' : b.wallTrim, transparent: true, opacity: 0.55, side: THREE.DoubleSide })
      );
      floorRing.rotation.x = -Math.PI / 2;
      floorRing.position.y = 0.06;
      this.envGroup.add(floorRing);
    }

    // Distant Misty Mountain / Ruin Canyon Cliffs ringing the Horizon (matches the rocky misty background of your photo!)
    const peakMat = makeToonMat(b.id === 1 ? '#331713' : '#1b2c34');
    const ringR = engine.openWorld ? 215 : 86;
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      const r = ringR + (i % 3) * 26;
      const h = (engine.openWorld ? 56 : 28) + (i % 5) * 12;
      const peak = addInkOutline(new THREE.Mesh(new THREE.ConeGeometry(12 + (i % 4) * 4, h, 5), peakMat), 1.03);
      peak.position.set(Math.cos(a) * r, -16 + h * 0.35, Math.sin(a) * r - 12);
      this.envGroup.add(peak);
    }

    // 2. Sculpted Gold-Filigree Broken Corner Monoliths (Pillars), Perimeter Parapets & Elemental Hazards!
    const hazMat = new THREE.MeshBasicMaterial({ color: b.hazardGlow });
    for (const w of engine.walls) {
      const ww = w.w * W_SCALE;
      const wd = w.h * W_SCALE;
      const wx = toWorldX(w.x + w.w * 0.5, wW);
      const wz = toWorldZ(w.y + w.h * 0.5, wH);
      if (w.kind === 'hazard') {
        const pool = new THREE.Mesh(new THREE.BoxGeometry(ww, 0.24, wd), hazMat);
        pool.position.set(wx, 0.06, wz);
        this.envGroup.add(pool);
      } else if (w.kind === 'pillar') {
        // Broken Carved Gold-Filigree Monolith Pillar (straight from foreground left/right of your photo!)
        const plinth = addInkOutline(new THREE.Mesh(new THREE.CylinderGeometry(ww * 0.62, ww * 0.72, 0.9, 10), sanctumStoneMat), 1.04);
        plinth.position.set(wx, 0.45, wz);
        this.envGroup.add(plinth);

        const monolith = addInkOutline(new THREE.Mesh(new THREE.BoxGeometry(ww * 0.72, 4.6, wd * 0.72), filigreeMat), 1.045);
        monolith.position.set(wx, 3.1, wz);
        monolith.castShadow = true;
        monolith.receiveShadow = true;
        this.envGroup.add(monolith);

        // Chiseled angled broken top cap + moss tuft!
        const brokenCap = addInkOutline(new THREE.Mesh(new THREE.ConeGeometry(ww * 0.45, 1.35, 4), sanctumStoneMat), 1.05);
        brokenCap.position.set(wx, 5.9, wz);
        brokenCap.rotation.y = Math.PI * 0.25;
        this.envGroup.add(brokenCap);
      } else {
        const wall = addInkOutline(new THREE.Mesh(new THREE.BoxGeometry(ww, 1.5, wd), sanctumStoneMat), 1.015);
        wall.position.set(wx, 0.75, wz);
        wall.receiveShadow = true;
        this.envGroup.add(wall);
      }
    }

    // 3. Glowing Ancient Brazier Beacons
    const flameMat = new THREE.MeshBasicMaterial({ color: b.id === 1 ? '#fb923c' : '#67e8f9' });
    for (const tc of engine.torches) {
      const tx = toWorldX(tc.x, wW);
      const tz = toWorldZ(tc.y, wH);
      const stand = addInkOutline(new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.56, 1.65, 8), sanctumStoneMat), 1.06);
      stand.position.set(tx, 0.82, tz);
      this.envGroup.add(stand);
      const flame = new THREE.Mesh(new THREE.OctahedronGeometry(0.48), flameMat);
      flame.position.set(tx, 2.05, tz);
      this.envGroup.add(flame);
    }
  }

  public render(engine: GameEngine, overlayCtx: CanvasRenderingContext2D): void {
    this.rebuildEnvironment(engine);
    const p = engine.player;
    const t = engine.time;
    const wW = engine.worldW;
    const wH = engine.worldH;

    // 1. Animate Colossal Golden Astral Clockwork Portal & Floating Ruined Arches!
    if (this.portalVortexMesh) this.portalVortexMesh.rotation.z = t * 0.14;
    if (this.portalGearA) this.portalGearA.rotation.z = -t * 0.45;
    if (this.portalGearB) this.portalGearB.rotation.z = t * 0.35;
    if (this.portalHandBig) this.portalHandBig.rotation.z = -t * 0.22;
    if (this.portalHandSmall) this.portalHandSmall.rotation.z = -t * 0.05;
    for (let i = 0; i < this.floatingRocks.length; i++) {
      this.floatingRocks[i].position.y += Math.sin(t * 1.4 + i) * 0.008;
      this.floatingRocks[i].rotation.y += 0.006;
    }
    for (const fa of this.floatingArches) {
      fa.grp.position.y = fa.baseY + Math.sin(t * 0.9 + fa.phase) * 0.65;
    }

    // 2. Sync Kaelen 3D Articulated Rig (with Proper Two-Bone Running / Sprinting / Jump / Land / Combo Animation!)
    const vis = engine.getVisualLoadout();
    const hasMasterwork = Object.values(p.equipped).some((id) => engine.hasMastery(id, 5));
    const heroState: HeroVisualState = {
      equipped: vis.equipped,
      hidden: vis.hidden,
      dye: p.dye,
      weaponTier: p.weaponTier,
      hasResonance: engine.getActiveResonances().length > 0,
      hasMasterwork,
    };
    this.heroRig.syncEquipment(heroState);
    const hx = toWorldX(p.x, wW);
    const hy = toWorldY(p.z);
    const hz = toWorldZ(p.y, wH);
    this.heroRig.root.position.set(hx, hy, hz);
    this.heroRig.root.rotation.y = -p.aimAngle - Math.PI * 0.5;
    this.heroRig.updatePose({
      time: t,
      moving: Math.hypot(p.vx, p.vy) > 10,
      sprinting: p.sprinting,
      walkCycle: p.walkCycle,
      runBlend: p.runBlend,
      landSquash: p.landSquash,
      turnBank: p.turnBank,
      z: p.z,
      gliding: p.gliding,
      attackSwingTimer: p.attackSwingTimer,
      attackSwingDir: p.attackSwingDir,
      comboStep: p.comboStep,
      gearArtAnim: p.gearArtAnim,
      flurryTimer: p.flurryTimer,
      parryTimer: p.parryTimer,
      parryRiposteTimer: p.parryRiposteTimer,
      hurtFlash: p.hurtFlash,
    });
    this.heroPointLight.position.set(hx, hy + 2.8, hz);
    this.heroPointLight.color.set(p.flurryTimer > 0 ? '#fde047' : engine.getActiveDye().scarfA);

    // Keep sky dome, rain streaks & floating spirit motes centered smoothly on Kaelen across the entire Open World!
    if (this.skyMesh) this.skyMesh.position.set(hx, 0, hz);
    if (this.rainLines) {
      this.rainLines.position.set(hx, 0, hz);
      const attr = this.rainLines.geometry.attributes.position as THREE.BufferAttribute;
      const arr = attr.array as Float32Array;
      for (let i = 0; i < arr.length; i += 6) {
        arr[i + 1] -= 0.72;
        arr[i + 4] -= 0.72;
        arr[i] -= 0.13;
        arr[i + 3] -= 0.13;
        if (arr[i + 1] < 0) {
          const nx = (Math.random() - 0.5) * 90;
          const ny = 36 + Math.random() * 6;
          const nz = (Math.random() - 0.5) * 90;
          arr[i] = nx;
          arr[i + 1] = ny;
          arr[i + 2] = nz;
          arr[i + 3] = nx - 0.42;
          arr[i + 4] = ny - 2.35;
          arr[i + 5] = nz + 0.12;
        }
      }
      attr.needsUpdate = true;
    }
    if (this.spiritMotes) {
      this.spiritMotes.position.set(hx, 0, hz);
      const attr = this.spiritMotes.geometry.attributes.position as THREE.BufferAttribute;
      const arr = attr.array as Float32Array;
      for (let i = 0; i < arr.length; i += 3) {
        arr[i + 1] += 0.032;
        arr[i] += Math.sin(t * 1.6 + i) * 0.022;
        if (arr[i + 1] > 16) arr[i + 1] = 0.5;
      }
      attr.needsUpdate = true;
    }

    // 3. Sync Shadow Clones
    const liveCloneIds = new Set(engine.clones.map((c) => c.id));
    for (const [id, rig] of this.cloneRigs) {
      if (!liveCloneIds.has(id)) {
        this.scene.remove(rig.root);
        this.cloneRigs.delete(id);
      }
    }
    for (const cl of engine.clones) {
      let rig = this.cloneRigs.get(cl.id);
      if (!rig) {
        rig = new HeroRig3D(true);
        this.cloneRigs.set(cl.id, rig);
        this.scene.add(rig.root);
      }
      rig.syncEquipment(heroState);
      rig.root.position.set(toWorldX(cl.x, wW), 0, toWorldZ(cl.y, wH));
      rig.root.rotation.y = -p.aimAngle - Math.PI * 0.5;
      rig.updatePose({
        time: t,
        moving: Math.hypot(cl.vx, cl.vy) > 10,
        sprinting: false,
        walkCycle: cl.walkCycle,
        z: 0,
        gliding: false,
        attackSwingTimer: 0,
        attackSwingDir: 1,
        parryTimer: 0,
        parryRiposteTimer: 0,
        hurtFlash: 0,
      });
    }

    // 4. Sync Sculpted 3D Enemies & Colossal Bosses (with Two-Bone Boss Arm Slam, Waterfall & Inscribed Rune Ring Animations!)
    const liveEnemyIds = new Set(engine.enemies.map((e) => e.id));
    for (const [id, mesh] of this.enemyMeshes) {
      if (!liveEnemyIds.has(id)) {
        this.scene.remove(mesh);
        this.enemyMeshes.delete(id);
      }
    }
    for (const e of engine.enemies) {
      let mesh = this.enemyMeshes.get(e.id);
      if (!mesh) {
        mesh = createEnemyMesh3D(e);
        this.enemyMeshes.set(e.id, mesh);
        this.scene.add(mesh);
      }
      const isCasting = (e.castAnimTimer ?? 0) > 0;
      const castKind = e.castAnimKind;
      const bob =
        e.kind === 'wisp' || e.kind === 'boss_aeternus'
          ? Math.sin(t * 3.5 + e.id) * 0.45 + (isCasting && castKind === 'ultimate' ? 1.25 : 0)
          : e.kind === 'boss_verdant'
            ? Math.sin(t * 1.9) * 0.14
            : 0;
      mesh.position.set(toWorldX(e.x, wW), bob, toWorldZ(e.y, wH));
      mesh.rotation.y = -e.aimAngle - Math.PI * 0.5;
      mesh.rotation.z = e.staggerTimer > 0 ? Math.sin(t * 24) * 0.14 : 0;

      // Spin & flare the 6 inscribed glowing cyan rune rings / Astrolabe!
      const spin = mesh.getObjectByName('spinRings');
      if (spin) {
        const speedMult = isCasting && (castKind === 'barrage' || castKind === 'ultimate') ? 3.2 : e.phase >= 2 ? 1.6 : 1.0;
        spin.rotation.y = t * 0.85 * speedMult;
        for (let ci = 0; ci < spin.children.length; ci++) {
          spin.children[ci].rotation.y = t * (ci % 2 === 0 ? 1.4 : -1.2) * speedMult;
        }
        const rScale = isCasting && castKind === 'ultimate' ? 1.28 : isCasting && castKind === 'barrage' ? 1.16 : 1.0;
        spin.scale.setScalar(rScale);
      }

      const mist = mesh.getObjectByName('mistBase');
      if (mist) {
        mist.rotation.y = -t * 0.7;
      }

      // Verdant Colossus sculpted two-bone shoulder + elbow + 5-fingered hand animations!
      const leftArm = mesh.getObjectByName('leftArmPivot');
      const rightArm = mesh.getObjectByName('rightArmPivot');
      const leftElbow = mesh.getObjectByName('leftElbow');
      const rightElbow = mesh.getObjectByName('rightElbow');
      if (leftArm && rightArm) {
        if (isCasting && castKind === 'slam') {
          const raise = e.telegraphTimer > 0 ? -2.15 : 0.65;
          leftArm.rotation.x = raise;
          rightArm.rotation.x = raise;
          if (leftElbow && rightElbow) {
            leftElbow.rotation.x = e.telegraphTimer > 0 ? -0.45 : 0.2;
            rightElbow.rotation.x = e.telegraphTimer > 0 ? -0.45 : 0.2;
          }
        } else if (isCasting && (castKind === 'barrage' || castKind === 'ultimate')) {
          leftArm.rotation.x = -0.85;
          rightArm.rotation.x = -0.85;
          leftArm.rotation.z = -0.68;
          rightArm.rotation.z = 0.68;
        } else if (isCasting && castKind === 'geysers') {
          leftArm.rotation.x = -1.45 + Math.sin(t * 14) * 0.22;
          rightArm.rotation.x = -1.45 - Math.sin(t * 14) * 0.22;
        } else {
          // Iconic leaning-forward stone titan idle poise from your reference photo!
          leftArm.rotation.x = -0.25 + Math.sin(t * 1.8) * 0.14;
          rightArm.rotation.x = -0.35 - Math.sin(t * 1.8) * 0.14;
          leftArm.rotation.z = 0.08;
          rightArm.rotation.z = -0.08;
          if (leftElbow && rightElbow) {
            leftElbow.rotation.x = -0.22;
            rightElbow.rotation.x = -0.18;
          }
        }
      }
      const waterfalls = mesh.getObjectByName('waterfalls');
      if (waterfalls) {
        waterfalls.scale.y = 0.94 + Math.sin(t * 12) * 0.1;
      }

      // Pyroclast custom 3D Greatsword & Molten Core animations
      const weaponPivot = mesh.getObjectByName('weaponPivot');
      const bossCore = mesh.getObjectByName('bossCore');
      if (weaponPivot) {
        if (isCasting && (castKind === 'slam' || castKind === 'geysers')) {
          weaponPivot.rotation.x = e.telegraphTimer > 0 ? -1.9 : 0.85;
        } else if (isCasting && castKind === 'ultimate') {
          weaponPivot.rotation.z = Math.sin(t * 14) * 0.85;
          weaponPivot.rotation.x = -0.7;
        } else {
          weaponPivot.rotation.x = Math.sin(t * 2.2) * 0.14;
          weaponPivot.rotation.z = 0;
        }
      }
      if (bossCore) {
        const cPulse = isCasting ? 1.42 + Math.sin(t * 18) * 0.18 : 1 + Math.sin(t * 5) * 0.08;
        bossCore.scale.setScalar(cPulse);
        bossCore.rotation.y = t * 2.4;
      }

      // Aeternus custom 3D Twin Celestial Blade sweep & World Stop animations
      const leftBlade = mesh.getObjectByName('leftBlade');
      const rightBlade = mesh.getObjectByName('rightBlade');
      if (leftBlade && rightBlade) {
        if (isCasting && castKind === 'blink') {
          leftBlade.rotation.x = -1.45;
          rightBlade.rotation.x = -1.45;
          leftBlade.rotation.z = -0.85;
          rightBlade.rotation.z = 0.85;
        } else if (isCasting && castKind === 'ultimate') {
          leftBlade.rotation.z = t * 5.2;
          rightBlade.rotation.z = -t * 5.2;
        } else {
          leftBlade.rotation.x = Math.sin(t * 3.1) * 0.25;
          rightBlade.rotation.x = -Math.sin(t * 3.1) * 0.25;
          leftBlade.rotation.z = 0;
          rightBlade.rotation.z = 0;
        }
      }

      const aegis = mesh.getObjectByName('aegisShield');
      if (aegis) {
        aegis.visible = e.status.freeze <= 0 && e.status.stun <= 0 && e.staggerTimer <= 0;
      }
    }

    // 5. Sync Destructible Props (Crates, Urns, Barrels)
    const livePropIds = new Set(engine.props.map((pr) => pr.id));
    for (const [id, m] of this.propMeshes) {
      if (!livePropIds.has(id)) {
        this.scene.remove(m);
        this.propMeshes.delete(id);
      }
    }
    for (const pr of engine.props) {
      let m = this.propMeshes.get(pr.id);
      if (!m) {
        m = new THREE.Group();
        if (pr.kind === 'urn') {
          // Sculpted Mossy Stone Rune-Amphora Urn
          const potMat = makeToonMat('#2d4a53', { map: createWeatheredStoneTexture('sanctum_stone') });
          const belly = addInkOutline(new THREE.Mesh(new THREE.SphereGeometry(0.68, 10, 8), potMat), 1.07);
          belly.scale.set(1, 1.18, 1);
          belly.position.y = 0.72;
          belly.castShadow = true;
          const neck = addInkOutline(new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.44, 0.42, 8), potMat), 1.08);
          neck.position.y = 1.48;
          const rim = addInkOutline(new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.08, 6, 12), makeToonMat('#b89b5e')), 1.08);
          rim.rotation.x = Math.PI / 2;
          rim.position.y = 1.66;
          const band = new THREE.Mesh(
            new THREE.TorusGeometry(0.68, 0.055, 6, 16),
            new THREE.MeshBasicMaterial({ color: '#38e8ff' })
          );
          band.rotation.x = Math.PI / 2;
          band.position.y = 0.8;
          m.add(belly, neck, rim, band);
        } else if (pr.kind === 'barrel') {
          // Iron-Hooped Alchemical Ember Barrel
          const woodMat = makeToonMat('#5c2e22');
          const ironMat = makeToonMat('#29323d');
          const cask = addInkOutline(new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.54, 1.45, 10), woodMat), 1.06);
          cask.position.y = 0.74;
          cask.castShadow = true;
          m.add(cask);
          for (const hy of [0.34, 1.14]) {
            const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.055, 6, 14), ironMat);
            hoop.rotation.x = Math.PI / 2;
            hoop.position.y = hy;
            m.add(hoop);
          }
          const seal = new THREE.Mesh(new THREE.OctahedronGeometry(0.18), new THREE.MeshBasicMaterial({ color: '#fb923c' }));
          seal.position.set(0, 0.76, 0.56);
          m.add(seal);
        } else {
          // Weathered Timber Crate with Iron Corner Straps
          const woodMat = makeToonMat('#6b4423');
          const strapMat = makeToonMat('#334155');
          const box = addInkOutline(new THREE.Mesh(new THREE.BoxGeometry(1.32, 1.32, 1.32), woodMat), 1.06);
          box.position.y = 0.68;
          box.castShadow = true;
          const strapA = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.16, 1.38), strapMat);
          strapA.position.y = 0.25;
          const strapB = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.16, 1.38), strapMat);
          strapB.position.y = 1.12;
          m.add(box, strapA, strapB);
        }
        this.propMeshes.set(pr.id, m);
        this.scene.add(m);
      }
      m.position.set(toWorldX(pr.x, wW), 0, toWorldZ(pr.y, wH));
    }

    // 6. Sync 3D Shrines (Sculpted Gold-Filigree Stone Monoliths, Basin Fountains, Runic Pedestals!)
    const liveShrineIds = new Set(engine.shrines.map((s) => s.id));
    for (const [id, m] of this.shrineMeshes) {
      if (!liveShrineIds.has(id)) {
        this.scene.remove(m);
        this.shrineMeshes.delete(id);
      }
    }
    for (const sh of engine.shrines) {
      let m = this.shrineMeshes.get(sh.id);
      if (!m) {
        m = new THREE.Group();
        const stoneBaseMat = makeToonMat('#4c605a', { map: createWeatheredStoneTexture('sanctum_stone') });
        const goldFilMat = makeToonMat('#9e9572', { map: createWeatheredStoneTexture('gold_filigree') });
        const base = addInkOutline(new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.75, 0.72, 8), stoneBaseMat), 1.05);
        base.position.y = 0.36;
        base.receiveShadow = true;
        m.add(base);
        const plinth = addInkOutline(new THREE.Mesh(new THREE.BoxGeometry(1.35, 1.25, 1.35), goldFilMat), 1.05);
        plinth.position.y = 1.12;
        plinth.castShadow = true;
        m.add(plinth);

        const beacon = new THREE.Group();
        beacon.name = 'beacon';
        if (sh.kind === 'lore') {
          // Carved Broken Gold-Filigree Stele with Glowing Rune Core
          const stele = addInkOutline(new THREE.Mesh(new THREE.BoxGeometry(1.05, 2.4, 0.52), goldFilMat), 1.05);
          stele.position.y = 2.65;
          const runeStrip = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.8, 0.58), new THREE.MeshBasicMaterial({ color: sh.color }));
          runeStrip.position.y = 2.65;
          beacon.add(stele, runeStrip);
        } else {
          const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.68), new THREE.MeshBasicMaterial({ color: sh.color }));
          gem.position.y = 2.55;
          const halo = new THREE.Mesh(new THREE.TorusGeometry(1.12, 0.065, 6, 24), new THREE.MeshBasicMaterial({ color: sh.color }));
          halo.position.y = 2.55;
          halo.rotation.x = Math.PI * 0.35;
          beacon.add(gem, halo);
        }
        m.add(beacon);
        this.shrineMeshes.set(sh.id, m);
        this.scene.add(m);
      }
      m.position.set(toWorldX(sh.x, wW), 0, toWorldZ(sh.y, wH));
      const beacon = m.getObjectByName('beacon');
      if (beacon) {
        beacon.visible = !sh.used || sh.kind === 'merchant_stall' || sh.kind === 'fountain';
        if (sh.kind !== 'lore') {
          beacon.rotation.y = t * 1.65;
          beacon.position.y = Math.sin(t * 3.0) * 0.24;
        }
      }
    }

    // 7. Sync Chamber Exit Portals (Arena mode)
    const livePortalIds = new Set(engine.portals.map((pt) => pt.id));
    for (const [id, m] of this.portalExitMeshes) {
      if (!livePortalIds.has(id)) {
        this.scene.remove(m);
        this.portalExitMeshes.delete(id);
      }
    }
    for (const pt of engine.portals) {
      let m = this.portalExitMeshes.get(pt.id);
      if (!m) {
        m = new THREE.Group();
        const ring = new THREE.Mesh(new THREE.TorusGeometry(2.1, 0.16, 8, 28), new THREE.MeshBasicMaterial({ color: pt.color }));
        ring.position.y = 2.4;
        m.add(ring);
        const disc = new THREE.Mesh(
          new THREE.CircleGeometry(1.9, 24),
          new THREE.MeshBasicMaterial({ color: pt.color, transparent: true, opacity: 0.34, side: THREE.DoubleSide })
        );
        disc.position.y = 2.4;
        m.add(disc);
        this.portalExitMeshes.set(pt.id, m);
        this.scene.add(m);
      }
      m.position.set(toWorldX(pt.x, wW), 0, toWorldZ(pt.y, wH));
      m.rotation.y = Math.sin(t * 1.2) * 0.15;
    }

    // 8. Rebuild Ephemeral 3D Combat VFX
    this.renderDynamicVfx3D(engine, t);

    // 9. Smooth Third-Person Genshin × Zelda Orbit Camera!
    const camYaw = engine.input.camYaw;
    const nearbyBoss = engine.enemies.find((e) => e.isBoss && Math.hypot(e.x - p.x, e.y - p.y) < 340);
    const camDist = nearbyBoss ? 15.8 : 13.0;
    const camHeight = 5.4 + this.camPitch * 8.2 + (p.gliding ? 2.1 : 0);
    const shakeMag = engine.shakeTime > 0 ? engine.shakeIntensity * 0.09 * Math.min(1, engine.shakeTime * 6) : 0;

    const desiredCamPos = new THREE.Vector3(
      hx - Math.sin(camYaw) * camDist + (Math.random() - 0.5) * shakeMag,
      hy + camHeight + (Math.random() - 0.5) * shakeMag,
      hz + Math.cos(camYaw) * camDist
    );
    const desiredLook = new THREE.Vector3(
      hx + Math.sin(camYaw) * 10.5,
      hy + 2.8,
      hz - Math.cos(camYaw) * 10.5
    );

    if (p.lockTargetId !== null) {
      const target = engine.enemies.find((e) => e.id === p.lockTargetId);
      if (target) {
        desiredLook.set(
          (hx + toWorldX(target.x, wW)) * 0.5,
          hy + (target.isBoss ? 3.8 : 1.9),
          (hz + toWorldZ(target.y, wH)) * 0.5
        );
      }
    }

    // Snap camera immediately on huge fast-travel jumps (>35m) so there is no dizzying zip across the world!
    if (this.smoothCamPos.distanceTo(desiredCamPos) > 35) {
      this.smoothCamPos.copy(desiredCamPos);
      this.smoothCamLook.copy(desiredLook);
    } else {
      this.smoothCamPos.lerp(desiredCamPos, 0.16);
      this.smoothCamLook.lerp(desiredLook, 0.18);
    }
    this.camera.position.copy(this.smoothCamPos);
    this.camera.lookAt(this.smoothCamLook);

    // Keep shadow frustum following Kaelen across the seamless Open World!
    this.sunLight.position.set(hx + 28, 56, hz - 34);
    this.sunLight.target.position.set(hx, 0, hz);
    this.sunLight.target.updateMatrixWorld();

    // Render with UnrealBloom Post-Processing Composer!
    this.composer.render();

    // 10. Crisp 2D Screen-Space Projection Layer (Damage Numbers, Z-Lock Diamond, Stamina Wheel, Minimap)
    this.renderOverlay2D(overlayCtx, engine);
  }

  private renderDynamicVfx3D(engine: GameEngine, t: number): void {
    while (this.dynamicFxGroup.children.length > 0) {
      this.dynamicFxGroup.remove(this.dynamicFxGroup.children.pop()!);
    }
    const wW = engine.worldW;
    const wH = engine.worldH;

    for (const z of engine.zones) {
      const zx = toWorldX(z.x, wW);
      const zz = toWorldZ(z.y, wH);
      const zr = z.r * W_SCALE;
      if (z.kind === 'chrono') {
        const dome = new THREE.Mesh(
          new THREE.SphereGeometry(zr, 22, 12, 0, Math.PI * 2, 0, Math.PI * 0.5),
          new THREE.MeshBasicMaterial({ color: '#38e8ff', transparent: true, opacity: 0.18, side: THREE.DoubleSide })
        );
        dome.position.set(zx, 0.05, zz);
        this.dynamicFxGroup.add(dome);
        const rim = new THREE.Mesh(
          new THREE.RingGeometry(zr - 0.35, zr, 36),
          new THREE.MeshBasicMaterial({ color: '#f5b942', transparent: true, opacity: 0.88, side: THREE.DoubleSide })
        );
        rim.rotation.x = -Math.PI / 2;
        rim.position.set(zx, 0.1, zz);
        this.dynamicFxGroup.add(rim);
      } else if (z.kind === 'vortex' || z.kind === 'quasar') {
        const col = z.kind === 'quasar' ? '#fb923c' : '#34d399';
        const disc = new THREE.Mesh(
          new THREE.RingGeometry(0.8, zr, 28),
          new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.42, side: THREE.DoubleSide })
        );
        disc.rotation.x = -Math.PI / 2;
        disc.rotation.z = t * 4;
        disc.position.set(zx, 0.14, zz);
        this.dynamicFxGroup.add(disc);
        const core = new THREE.Mesh(new THREE.SphereGeometry(1.2, 10, 8), new THREE.MeshBasicMaterial({ color: '#050810' }));
        core.position.set(zx, 1.2, zz);
        this.dynamicFxGroup.add(core);
      } else if (z.kind === 'solar') {
        const beam = new THREE.Mesh(
          new THREE.CylinderGeometry(zr * 0.45, zr * 0.72, 26, 16, 1, true),
          new THREE.MeshBasicMaterial({ color: '#fb923c', transparent: true, opacity: 0.35, side: THREE.DoubleSide })
        );
        beam.position.set(zx, 13, zz);
        this.dynamicFxGroup.add(beam);
        const pad = new THREE.Mesh(
          new THREE.CircleGeometry(zr, 24),
          new THREE.MeshBasicMaterial({ color: '#f97316', transparent: true, opacity: 0.38, side: THREE.DoubleSide })
        );
        pad.rotation.x = -Math.PI / 2;
        pad.position.set(zx, 0.1, zz);
        this.dynamicFxGroup.add(pad);
      } else if (z.kind === 'glacial_spire') {
        const spire = new THREE.Mesh(
          new THREE.ConeGeometry(1.1, 4.4, 5),
          new THREE.MeshBasicMaterial({ color: '#7dd3fc' })
        );
        spire.position.set(zx, 2.2, zz);
        this.dynamicFxGroup.add(spire);
      } else if (z.kind === 'pyro_telegraph') {
        const col = engine.biome.id === 0 ? '#38e8ff' : engine.biome.id === 2 ? '#fde047' : '#fb923c';
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(Math.max(0.2, zr * 0.72), zr, 24),
          new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.65, side: THREE.DoubleSide })
        );
        ring.rotation.x = -Math.PI / 2;
        ring.position.set(zx, 0.14, zz);
        this.dynamicFxGroup.add(ring);
      }
    }

    const p = engine.player;
    if (p.solarBladesTimer > 0) {
      const bMat = new THREE.MeshBasicMaterial({ color: '#fde047' });
      for (let i = 0; i < p.solarBladeCount; i++) {
        const a = p.solarBladesAngle + (i / p.solarBladeCount) * Math.PI * 2;
        const bx = toWorldX(p.x + Math.cos(a) * 30, wW);
        const bz = toWorldZ(p.y + Math.sin(a) * 30, wH);
        const b = new THREE.Mesh(new THREE.OctahedronGeometry(0.55), bMat);
        b.scale.set(0.5, 0.25, 2.2);
        b.position.set(bx, toWorldY(p.z) + 1.35, bz);
        b.rotation.y = -a;
        this.dynamicFxGroup.add(b);
      }
    }

    for (const sp of engine.pendingSpawns) {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(1.4, 2.2, 20),
        new THREE.MeshBasicMaterial({ color: sp.isElite ? '#f59e0b' : '#38e8ff', transparent: true, opacity: 0.78, side: THREE.DoubleSide })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(toWorldX(sp.x, wW), 0.12, toWorldZ(sp.y, wH));
      this.dynamicFxGroup.add(ring);
    }

    for (const e of engine.enemies) {
      if (e.telegraphTimer > 0) {
        const r = Math.max(1.2, e.telegraphRadius * W_SCALE);
        const tele = new THREE.Mesh(
          new THREE.CircleGeometry(r, 28),
          new THREE.MeshBasicMaterial({ color: '#f43f5e', transparent: true, opacity: 0.34, side: THREE.DoubleSide })
        );
        tele.rotation.x = -Math.PI / 2;
        tele.position.set(toWorldX(e.telegraphX, wW), 0.14, toWorldZ(e.telegraphY, wH));
        this.dynamicFxGroup.add(tele);
      }
      if (e.kind === 'hex_weaver' && e.healTargetId) {
        const ally = engine.enemies.find((a) => a.id === e.healTargetId);
        if (ally) {
          const pts = [new THREE.Vector3(toWorldX(e.x, wW), 1.8, toWorldZ(e.y, wH)), new THREE.Vector3(toWorldX(ally.x, wW), 1.5, toWorldZ(ally.y, wH))];
          this.dynamicFxGroup.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: '#34d399' })));
        }
      }
      if (e.kind === 'laser_obelisk' && ((e.laserCharge ?? 0) > 0 || (e.laserFire ?? 0) > 0) && e.laserAngle !== undefined) {
        const firing = (e.laserFire ?? 0) > 0;
        const len = 36;
        const ex = toWorldX(e.x, wW);
        const ez = toWorldZ(e.y, wH);
        const beam = new THREE.Mesh(
          new THREE.CylinderGeometry(firing ? 0.36 : 0.09, firing ? 0.36 : 0.09, len, 8),
          new THREE.MeshBasicMaterial({ color: firing ? '#f43f5e' : '#fda4af', transparent: true, opacity: firing ? 0.92 : 0.5 })
        );
        beam.rotation.z = Math.PI / 2;
        beam.rotation.y = -e.laserAngle;
        beam.position.set(ex + Math.cos(e.laserAngle) * len * 0.5, 1.5, ez + Math.sin(e.laserAngle) * len * 0.5);
        this.dynamicFxGroup.add(beam);
      }
    }

    for (const sl of engine.slashes) {
      const frac = Math.max(0, sl.life / sl.maxLife);
      const r = sl.radius * W_SCALE;
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(r * 0.62, r, 18, 1, -sl.span * 0.5, sl.span),
        new THREE.MeshBasicMaterial({ color: sl.color, transparent: true, opacity: frac * 0.9, side: THREE.DoubleSide })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.rotation.z = -sl.angle;
      ring.position.set(toWorldX(sl.x, wW), toWorldY(p.z) + 1.35, toWorldZ(sl.y, wH));
      this.dynamicFxGroup.add(ring);
    }

    for (const rg of engine.rings) {
      const frac = Math.max(0, rg.life / rg.maxLife);
      const rad = Math.max(0.4, rg.r * W_SCALE);
      const mesh = new THREE.Mesh(
        new THREE.RingGeometry(Math.max(0.1, rad - 0.38), rad, 28),
        new THREE.MeshBasicMaterial({ color: rg.color, transparent: true, opacity: frac * 0.85, side: THREE.DoubleSide })
      );
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set(toWorldX(rg.x, wW), 0.18, toWorldZ(rg.y, wH));
      this.dynamicFxGroup.add(mesh);
    }

    for (const b of engine.bolts) {
      const pts = b.points.map((pt) => new THREE.Vector3(toWorldX(pt.x, wW), 1.6 + Math.random() * 0.4, toWorldZ(pt.y, wH)));
      this.dynamicFxGroup.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: b.color })));
    }

    for (const pr of engine.projectiles) {
      const m = new THREE.Mesh(this.projGeo, new THREE.MeshBasicMaterial({ color: pr.color }));
      m.position.set(toWorldX(pr.x, wW), 1.35, toWorldZ(pr.y, wH));
      m.scale.setScalar(Math.max(0.65, pr.r * 0.22));
      this.dynamicFxGroup.add(m);
    }

    for (const pk of engine.pickups) {
      const col = pk.kind === 'gold' ? '#facc15' : pk.kind === 'hp' ? '#4ade80' : pk.kind === 'flask' ? '#f43f5e' : pk.kind === 'chest' ? '#f5b942' : '#38e8ff';
      const m = new THREE.Mesh(
        pk.kind === 'chest' ? new THREE.BoxGeometry(1.3, 0.9, 0.95) : new THREE.OctahedronGeometry(0.46),
        new THREE.MeshBasicMaterial({ color: col })
      );
      m.position.set(toWorldX(pk.x, wW), 0.7 + Math.sin(t * 4 + pk.id) * 0.2, toWorldZ(pk.y, wH));
      m.rotation.y = t * 2.5;
      this.dynamicFxGroup.add(m);
    }

    const maxPts = Math.min(engine.particles.length, 70);
    for (let i = 0; i < maxPts; i++) {
      const pt = engine.particles[i];
      const m = new THREE.Mesh(
        this.particleGeo,
        new THREE.MeshBasicMaterial({ color: pt.color, transparent: true, opacity: Math.max(0, pt.life / pt.maxLife) })
      );
      m.position.set(toWorldX(pt.x, wW), 0.45 + (1 - pt.life / pt.maxLife) * 1.4, toWorldZ(pt.y, wH));
      this.dynamicFxGroup.add(m);
    }
  }

  private projectToScreen(wx: number, wy: number, wz: number): { x: number; y: number; visible: boolean } {
    this.tempVec.set(wx, wy, wz).project(this.camera);
    const visible = this.tempVec.z >= -1 && this.tempVec.z <= 1;
    return {
      x: (this.tempVec.x * 0.5 + 0.5) * RENDER_W,
      y: (-this.tempVec.y * 0.5 + 0.5) * RENDER_H,
      visible,
    };
  }

  private renderOverlay2D(ctx: CanvasRenderingContext2D, engine: GameEngine): void {
    ctx.clearRect(0, 0, RENDER_W, RENDER_H);
    if (engine.mode !== 'playing' || engine.activeCutscene) return;

    const p = engine.player;
    const wW = engine.worldW;
    const wH = engine.worldH;

    // 1. Flurry Rush / Hurt Edge Pulse
    if (p.flurryTimer > 0) {
      const g = ctx.createRadialGradient(RENDER_W / 2, RENDER_H / 2, RENDER_H * 0.34, RENDER_W / 2, RENDER_H / 2, RENDER_W * 0.6);
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(1, 'rgba(56, 232, 255, 0.28)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, RENDER_W, RENDER_H);
    } else if (engine.screenFlash > 0.01) {
      const g = ctx.createRadialGradient(RENDER_W / 2, RENDER_H / 2, RENDER_H * 0.3, RENDER_W / 2, RENDER_H / 2, RENDER_W * 0.62);
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(1, engine.screenFlashColor);
      ctx.save();
      ctx.globalAlpha = Math.min(0.4, engine.screenFlash);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, RENDER_W, RENDER_H);
      ctx.restore();
    }

    // 2. Enemy Overhead Health / Poise Bars & Zelda Z-Target Lock-On Diamond
    for (const e of engine.enemies) {
      if (engine.openWorld && Math.hypot(e.x - p.x, e.y - p.y) > 460) continue;
      const topH = e.isBoss ? 7.6 : e.isElite ? 3.2 : 2.6;
      const scr = this.projectToScreen(toWorldX(e.x, wW), topH, toWorldZ(e.y, wH));
      if (!scr.visible) continue;

      if (p.lockTargetId === e.id) {
        const mid = this.projectToScreen(toWorldX(e.x, wW), e.isBoss ? 3.8 : 1.5, toWorldZ(e.y, wH));
        ctx.save();
        ctx.translate(mid.x, mid.y);
        ctx.rotate(engine.time * 2.2);
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 2.6;
        ctx.strokeRect(-14, -14, 28, 28);
        ctx.restore();
      }

      if (!e.isBoss && (e.hp < e.maxHp || e.isElite || e.maxPoise > 0)) {
        const bw = e.isElite ? 66 : 48;
        const bx = scr.x - bw / 2;
        const by = scr.y - 12;
        ctx.fillStyle = 'rgba(7, 11, 20, 0.85)';
        ctx.fillRect(bx - 2, by - 2, bw + 4, e.maxPoise > 0 ? 14 : 9);
        ctx.fillStyle = e.isElite ? '#f59e0b' : '#ef4444';
        ctx.fillRect(bx, by, Math.max(2, bw * (e.hp / e.maxHp)), 5);
        if (e.maxPoise > 0) {
          ctx.fillStyle = e.staggerTimer > 0 ? '#fde047' : '#38bdf8';
          ctx.fillRect(bx, by + 7, Math.max(0, bw * (e.poise / e.maxPoise)), 3.5);
        }
      }
    }

    // 3. Shrine & Portal World-Projected Plaques (shown cleanly when within 280 units!)
    const drawPlaque = (wx: number, wy: number, wz: number, text: string, color: string, hi: boolean) => {
      const scr = this.projectToScreen(wx, wy, wz);
      if (!scr.visible) return;
      ctx.save();
      ctx.font = '800 12px system-ui, sans-serif';
      const tw = ctx.measureText(text).width + 20;
      const lx = Math.max(tw / 2 + 16, Math.min(RENDER_W - tw / 2 - 16, scr.x));
      const ly = Math.max(92, Math.min(RENDER_H - 120, scr.y));
      ctx.fillStyle = 'rgba(7, 11, 20, 0.88)';
      ctx.beginPath();
      ctx.roundRect(lx - tw / 2, ly - 13, tw, 24, 5);
      ctx.fill();
      ctx.strokeStyle = hi ? '#fde047' : color;
      ctx.lineWidth = hi ? 2 : 1.3;
      ctx.stroke();
      ctx.fillStyle = hi ? '#fde047' : '#eef4ff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, lx, ly - 1);
      ctx.restore();
    };

    const nearSh = engine.getNearShrine();
    for (const sh of engine.shrines) {
      if (sh.used && sh.kind !== 'merchant_stall' && sh.kind !== 'fountain') continue;
      if (engine.openWorld && Math.hypot(sh.x - p.x, sh.y - p.y) > 260) continue;
      const hi = nearSh?.id === sh.id;
      drawPlaque(toWorldX(sh.x, wW), 3.6, toWorldZ(sh.y, wH), hi ? `[E] ${sh.label}` : sh.label, sh.color, hi);
    }
    const nearPt = engine.getNearPortal();
    for (const pt of engine.portals) {
      const hi = nearPt?.id === pt.id;
      drawPlaque(toWorldX(pt.x, wW), 5.0, toWorldZ(pt.y, wH), hi ? `[E] ${pt.label}` : pt.label, pt.color, hi);
    }

    // 4. Zelda Breath of the Wild Circular Stamina Wheel beside Kaelen!
    if (p.stamina < p.maxStamina - 1 || p.gliding || p.sprinting) {
      const hScr = this.projectToScreen(toWorldX(p.x, wW), toWorldY(p.z) + 1.8, toWorldZ(p.y, wH));
      if (hScr.visible) {
        const sx = hScr.x + 48;
        const sy = hScr.y - 12;
        const frac = Math.max(0, Math.min(1, p.stamina / p.maxStamina));
        ctx.save();
        ctx.beginPath();
        ctx.arc(sx, sy, 17, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(6, 11, 20, 0.72)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
        ctx.lineWidth = 4.5;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(sx, sy, 17, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac);
        ctx.strokeStyle = frac < 0.25 ? '#ef4444' : p.gliding ? '#38e8ff' : '#4ade80';
        ctx.lineWidth = 4.5;
        ctx.lineCap = 'round';
        ctx.stroke();
        ctx.restore();
      }
    }

    // 5. Floating 3D-Projected Combat Numbers & Ability Callouts
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const ft of engine.texts) {
      const scr = this.projectToScreen(toWorldX(ft.x, wW), 2.8 + (1 - ft.life / ft.maxLife) * 2.2, toWorldZ(ft.y, wH));
      if (!scr.visible) continue;
      const alpha = Math.min(1, (ft.life / ft.maxLife) * 1.8);
      ctx.globalAlpha = alpha;
      ctx.font = `800 ${Math.round(14 * ft.scale)}px Georgia, serif`;
      ctx.lineWidth = 3.2;
      ctx.strokeStyle = 'rgba(5, 8, 16, 0.94)';
      ctx.strokeText(ft.text, scr.x, scr.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, scr.x, scr.y);
    }
    ctx.restore();

    // 6. Genshin × Zelda Circular Compass Minimap (Top-Left!)
    this.drawGenshinMinimap(ctx, engine);
  }

  private drawGenshinMinimap(ctx: CanvasRenderingContext2D, engine: GameEngine): void {
    const cx = 66;
    const cy = 66;
    const r = 50;
    const p = engine.player;

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(7, 13, 24, 0.88)';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(245, 185, 66, 0.78)';
    ctx.stroke();

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r - 3, 0, Math.PI * 2);
    ctx.clip();

    const mapScale = engine.openWorld ? 0.056 : 0.145;
    const toMx = (wx: number) => cx + (wx - p.x) * mapScale;
    const toMy = (wy: number) => cy + (wy - p.y) * mapScale;

    if (engine.openWorld) {
      // Draw the 4 Open-World Region territory circles!
      for (const reg of OPEN_WORLD_REGIONS) {
        ctx.beginPath();
        ctx.arc(toMx(reg.cx), toMy(reg.cy), reg.radius * mapScale, 0, Math.PI * 2);
        ctx.fillStyle = reg.id === 'forge' ? 'rgba(251,146,60,0.18)' : reg.id === 'citadel' ? 'rgba(245,185,66,0.18)' : reg.id === 'grove' ? 'rgba(52,211,153,0.18)' : 'rgba(56,232,255,0.18)';
        ctx.fill();
        ctx.strokeStyle = reg.color;
        ctx.globalAlpha = 0.45;
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
    } else {
      ctx.fillStyle = 'rgba(30, 52, 66, 0.65)';
      ctx.strokeStyle = 'rgba(56, 232, 255, 0.35)';
      ctx.lineWidth = 1;
      ctx.fillRect(toMx(0), toMy(0), engine.worldW * mapScale, engine.worldH * mapScale);
      ctx.strokeRect(toMx(0), toMy(0), engine.worldW * mapScale, engine.worldH * mapScale);
    }

    // Camera view cone
    ctx.fillStyle = 'rgba(56, 232, 255, 0.2)';
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    const lookAngle = -Math.PI / 2 + engine.input.camYaw;
    ctx.arc(cx, cy, 30, lookAngle - 0.45, lookAngle + 0.45);
    ctx.closePath();
    ctx.fill();

    // Shrines & Portals
    for (const sh of engine.shrines) {
      if (sh.used && sh.kind !== 'merchant_stall' && sh.kind !== 'fountain') continue;
      ctx.fillStyle = sh.color;
      ctx.beginPath();
      ctx.arc(toMx(sh.x), toMy(sh.y), 3.1, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const pt of engine.portals) {
      ctx.fillStyle = '#fde047';
      ctx.fillRect(toMx(pt.x) - 3.5, toMy(pt.y) - 3.5, 7, 7);
    }

    // Enemies & Colossal Bosses
    for (const e of engine.enemies) {
      ctx.fillStyle = e.isBoss ? '#f59e0b' : e.isElite ? '#fb7185' : '#ef4444';
      ctx.beginPath();
      ctx.arc(toMx(e.x), toMy(e.y), e.isBoss ? 5.2 : e.isElite ? 3.4 : 2.3, 0, Math.PI * 2);
      ctx.fill();
      if (e.isBoss) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }
    }

    // Kaelen center player arrow
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(cx, cy, 3.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = '#fde68a';
    ctx.font = '800 9px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('N', cx, cy - r + 10);
    ctx.restore();
  }
}

/**
 * Dedicated 360° Interactive 3D Character Pedestal Viewer mounted inside the Custom Armoury [I] Modal!
 */
export class ArmoryViewer3D {
  private renderer: THREE.WebGLRenderer | null = null;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(36, 1, 0.1, 40);
  private heroRig = new HeroRig3D(false);
  private astrolabeRing: THREE.Mesh;
  private mountedCanvas: HTMLCanvasElement | null = null;
  public orbitYaw = 0.42;
  public swingTimer = 0;

  constructor() {
    this.scene.add(new THREE.HemisphereLight(0xb8eef8, 0x1e2e36, 1.2));
    const key = new THREE.DirectionalLight(0xfef3c7, 1.5);
    key.position.set(3, 5, 4);
    this.scene.add(key);
    const rim = new THREE.DirectionalLight(0x38e8ff, 1.35);
    rim.position.set(-4, 3, -3);
    this.scene.add(rim);
    const front = new THREE.DirectionalLight(0xe0f2fe, 1.15);
    front.position.set(-2, 2.6, 5);
    this.scene.add(front);

    const dais = addInkOutline(
      new THREE.Mesh(
        new THREE.CylinderGeometry(1.38, 1.58, 0.24, 24),
        makeToonMat('#263a42', { map: createWeatheredStoneTexture('sanctum_stone') })
      ),
      1.03
    );
    dais.position.y = -0.12;
    this.scene.add(dais);

    this.astrolabeRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.58, 0.045, 8, 42),
      makeToonMat('#f5b942', { emissive: '#b45309', emissiveIntensity: 0.75 })
    );
    this.astrolabeRing.rotation.x = Math.PI / 2;
    this.astrolabeRing.position.y = 0.04;
    this.scene.add(this.astrolabeRing);

    this.scene.add(this.heroRig.root);
    this.camera.position.set(0, 1.65, 5.15);
    this.camera.lookAt(0, 1.15, 0);
  }

  public mountAndRender(canvas: HTMLCanvasElement, state: HeroVisualState, time: number, dt: number): void {
    if (this.mountedCanvas !== canvas) {
      this.renderer?.dispose();
      this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
      this.renderer.setSize(canvas.width, canvas.height, false);
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.15;
      this.mountedCanvas = canvas;
    }
    if (this.swingTimer > 0) this.swingTimer = Math.max(0, this.swingTimer - dt);

    this.heroRig.syncEquipment(state);
    this.heroRig.root.rotation.y = this.orbitYaw + Math.PI;
    this.heroRig.updatePose({
      time,
      moving: false,
      sprinting: false,
      walkCycle: 0,
      runBlend: 0,
      z: 0,
      gliding: false,
      attackSwingTimer: this.swingTimer,
      attackSwingDir: 1,
      parryTimer: 0,
      parryRiposteTimer: 0,
      hurtFlash: 0,
    });
    this.astrolabeRing.rotation.z = time * 0.45;
    this.renderer?.render(this.scene, this.camera);
  }
}
