import * as THREE from 'three';
import { WORLD_H, WORLD_W } from './catalogs';
import type { GameEngine } from './engine';
import { HeroRig3D, createEnemyMesh3D, type HeroVisualState } from './heroMesh3d';

export const RENDER_W = 1280;
export const RENDER_H = 720;

const W_SCALE = 0.145; // 608 -> ~88.2m wide, 384 -> ~55.7m deep

function toWorldX(x: number): number {
  return (x - WORLD_W * 0.5) * W_SCALE;
}
function toWorldZ(y: number): number {
  return (y - WORLD_H * 0.5) * W_SCALE;
}
function toWorldY(z: number): number {
  return z * 0.048;
}

/**
 * Generates painted cosmic nebula sky dome texture with constellations & stardust.
 */
function createSkyTexture(biomeId: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  const bg = ctx.createLinearGradient(0, 0, 0, 512);
  if (biomeId === 1) {
    // Obsidian Ember Forge sky: smoldering deep crimson-indigo dusk
    bg.addColorStop(0, '#090612');
    bg.addColorStop(0.45, '#1c1022');
    bg.addColorStop(0.75, '#3b1512');
    bg.addColorStop(1, '#120706');
  } else if (biomeId === 2) {
    // Astral Chrono-Citadel sky: royal deep cosmos + violet/teal nebula
    bg.addColorStop(0, '#040814');
    bg.addColorStop(0.4, '#0f1b38');
    bg.addColorStop(0.72, '#17254a');
    bg.addColorStop(1, '#060a14');
  } else {
    // Sunken Emerald Sanctum sky: stormy midnight indigo + glowing teal aurora
    bg.addColorStop(0, '#050a14');
    bg.addColorStop(0.42, '#0e1d2c');
    bg.addColorStop(0.75, '#132d35');
    bg.addColorStop(1, '#060d12');
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 512);

  // Painted cosmic nebula ribbons
  const blobs =
    biomeId === 1
      ? [
          { x: 260, y: 170, r: 220, c: 'rgba(249,115,22,0.18)' },
          { x: 740, y: 210, r: 250, c: 'rgba(220,38,38,0.16)' },
          { x: 512, y: 140, r: 190, c: 'rgba(250,204,21,0.12)' },
        ]
      : [
          { x: 240, y: 150, r: 240, c: 'rgba(56,232,255,0.16)' },
          { x: 540, y: 120, r: 260, c: 'rgba(45,212,191,0.14)' },
          { x: 820, y: 180, r: 230, c: 'rgba(99,102,241,0.16)' },
          { x: 512, y: 260, r: 190, c: 'rgba(245,185,66,0.11)' },
        ];
  for (const b of blobs) {
    const g = ctx.createRadialGradient(b.x, b.y, 10, b.x, b.y, b.r);
    g.addColorStop(0, b.c);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(b.x - b.r, b.y - b.r, b.r * 2, b.r * 2);
  }

  // Glittering stars & golden dust
  for (let i = 0; i < 420; i++) {
    const sx = (i * 197.3) % 1024;
    const sy = ((i * 89.7) % 360) + 12;
    const sr = i % 9 === 0 ? 1.8 : i % 3 === 0 ? 1.1 : 0.7;
    ctx.fillStyle = i % 11 === 0 ? '#fde68a' : i % 7 === 0 ? '#67e8f9' : '#f8fafc';
    ctx.globalAlpha = 0.45 + ((i * 37) % 55) / 100;
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }

  // Delicate constellation lines (matching reference sky-bridge art!)
  ctx.globalAlpha = 0.28;
  ctx.strokeStyle = '#67e8f9';
  ctx.lineWidth = 1;
  const consts = [
    [
      [140, 110],
      [185, 92],
      [228, 124],
      [270, 102],
    ],
    [
      [760, 118],
      [812, 88],
      [854, 115],
      [898, 94],
      [875, 148],
    ],
  ];
  for (const pts of consts) {
    ctx.beginPath();
    pts.forEach(([px, py], idx) => (idx === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates weathered painted stone viaduct flagstones with carved glowing runes & wet puddles!
 */
function createFloorTextures(biomeId: number): { map: THREE.CanvasTexture; emissiveMap: THREE.CanvasTexture } {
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
      ? { a: '#2b1e1c', b: '#362522', mortar: '#120a09', accent: '#6b2c19', rune: '#fb923c' }
      : biomeId === 2
        ? { a: '#1b2538', b: '#23314a', mortar: '#0a0f1a', accent: '#334a6b', rune: '#f5b942' }
        : { a: '#1f3033', b: '#273c3f', mortar: '#0c1517', accent: '#2e5245', rune: '#38e8ff' };

  ctx.fillStyle = pal.mortar;
  ctx.fillRect(0, 0, 512, 512);

  const step = 64;
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      const x = col * step + (row % 2 === 1 ? 16 : 0);
      const y = row * step;
      const drawSlab = (sx: number) => {
        const g = ctx.createLinearGradient(sx, y, sx + step, y + step);
        g.addColorStop(0, (row + col) % 2 === 0 ? pal.a : pal.b);
        g.addColorStop(1, (row + col) % 2 === 0 ? pal.b : pal.a);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.roundRect(sx + 2, y + 2, step - 4, step - 4, 4);
        ctx.fill();

        // Top stone highlight bevel
        ctx.strokeStyle = 'rgba(255,255,255,0.08)';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(sx + 3.5, y + 3.5, step - 7, step - 7);

        // Moss / crack / wet puddle variation
        const seed = (row * 17 + col * 31 + biomeId * 13) % 19;
        if (seed < 4) {
          ctx.fillStyle = pal.accent;
          ctx.globalAlpha = 0.55;
          ctx.beginPath();
          ctx.ellipse(sx + 18 + seed * 5, y + 44, 14, 7, 0.3, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 1;
        } else if (seed === 7 || seed === 13) {
          // Carved glowing ancient rune glyph (straight out of Screenshot 1!)
          ectx.strokeStyle = pal.rune;
          ectx.lineWidth = 2.6;
          ectx.beginPath();
          ectx.moveTo(sx + 20, y + 18);
          ectx.lineTo(sx + 42, y + 18);
          ectx.lineTo(sx + 31, y + 46);
          ectx.moveTo(sx + 24, y + 31);
          ectx.lineTo(sx + 40, y + 31);
          ectx.stroke();
        }
      };
      drawSlab(x);
      if (x + step > 512) drawSlab(x - 512);
    }
  }

  const map = new THREE.CanvasTexture(c);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(6, 4);
  map.colorSpace = THREE.SRGBColorSpace;

  const emissiveMap = new THREE.CanvasTexture(em);
  emissiveMap.wrapS = emissiveMap.wrapT = THREE.RepeatWrapping;
  emissiveMap.repeat.set(6, 4);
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

  // Swirling luminous cosmic arms
  for (let arm = 0; arm < 5; arm++) {
    ctx.strokeStyle = arm % 2 === 0 ? 'rgba(56,232,255,0.58)' : 'rgba(245,185,66,0.45)';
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

  // Roman numerals around rim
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
 * Full Real-Time 3D Third-Person Genshin Impact × Zelda Breath of the Wild Renderer!
 */
export class Renderer3D {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera: THREE.PerspectiveCamera;
  private heroRig = new HeroRig3D(false);

  // Dynamic environment groups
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
  private weatherPoints: THREE.Points | null = null;
  private ambientLight!: THREE.HemisphereLight;
  private sunLight!: THREE.DirectionalLight;
  private heroPointLight!: THREE.PointLight;

  // Entity mesh caches
  private enemyMeshes = new Map<number, THREE.Group>();
  private cloneRigs = new Map<number, HeroRig3D>();
  private propMeshes = new Map<number, THREE.Group>();
  private shrineMeshes = new Map<string, THREE.Group>();
  private portalExitMeshes = new Map<string, THREE.Group>();

  private builtEnvSig = '';
  private smoothCamPos = new THREE.Vector3(0, 8, 28);
  private smoothCamLook = new THREE.Vector3(0, 2, 0);
  public camPitch = 0.24;

  // Shared geometries & materials for blazingly fast FX rendering
  private projGeo = new THREE.SphereGeometry(0.42, 8, 6);
  private particleGeo = new THREE.OctahedronGeometry(0.16);
  private tempVec = new THREE.Vector3();

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(RENDER_W, RENDER_H, false);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.18;

    this.camera = new THREE.PerspectiveCamera(54, RENDER_W / RENDER_H, 0.2, 420);
    this.scene.fog = new THREE.FogExp2(0x091322, 0.0068);

    // Three-point dramatic dark-fantasy illumination
    this.ambientLight = new THREE.HemisphereLight(0x7dd3fc, 0x1e293b, 0.95);
    this.scene.add(this.ambientLight);

    this.sunLight = new THREE.DirectionalLight(0xfef08a, 1.45);
    this.sunLight.position.set(22, 42, -32);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 4;
    this.sunLight.shadow.camera.far = 135;
    const sc = 48;
    this.sunLight.shadow.camera.left = -sc;
    this.sunLight.shadow.camera.right = sc;
    this.sunLight.shadow.camera.top = sc;
    this.sunLight.shadow.camera.bottom = -sc;
    this.scene.add(this.sunLight);

    // Subtle cool cyan back-rim light for anime/Genshin silhouette pop
    const rim = new THREE.DirectionalLight(0x38e8ff, 0.95);
    rim.position.set(-24, 18, -36);
    this.scene.add(rim);

    // Camera-side front fill light so bosses facing South (+Z) show sculpted stone, armor & rune details!
    const frontFill = new THREE.DirectionalLight(0xbae6fd, 1.05);
    frontFill.position.set(10, 22, 34);
    this.scene.add(frontFill);

    // Hero local warm/cyan aura light
    this.heroPointLight = new THREE.PointLight(0x38e8ff, 2.2, 16);
    this.scene.add(this.heroPointLight);

    this.scene.add(this.envGroup);
    this.scene.add(this.portalGroup);
    this.scene.add(this.dynamicFxGroup);
    this.scene.add(this.heroRig.root);

    this.buildColossalClockworkPortal();
  }

  private buildColossalClockworkPortal(): void {
    // Directly inspired by the user's attached Sky-Bridge Golden Astral Clockwork Portal!
    this.portalGroup.position.set(0, 14.5, -WORLD_H * 0.5 * W_SCALE - 19);

    const goldMat = new THREE.MeshStandardMaterial({
      color: '#f5b942',
      emissive: '#92400e',
      emissiveIntensity: 0.75,
      metalness: 0.9,
      roughness: 0.22,
    });
    const cyanMat = new THREE.MeshStandardMaterial({
      color: '#38e8ff',
      emissive: '#38e8ff',
      emissiveIntensity: 2.2,
    });

    // Outer & inner ornate golden rings
    this.portalGroup.add(new THREE.Mesh(new THREE.TorusGeometry(13.8, 0.72, 12, 64), goldMat));
    this.portalGroup.add(new THREE.Mesh(new THREE.TorusGeometry(10.8, 0.42, 10, 56), goldMat));
    this.portalGroup.add(new THREE.Mesh(new THREE.TorusGeometry(14.5, 0.16, 8, 64), cyanMat));

    // 4 Cardinal glowing diamond spires (North/South/East/West)
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const spire = new THREE.Mesh(new THREE.ConeGeometry(1.15, 3.8, 4), goldMat);
      spire.position.set(Math.cos(a) * 15.2, Math.sin(a) * 15.2, 0);
      spire.rotation.z = a - Math.PI / 2;
      this.portalGroup.add(spire);
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.72), cyanMat);
      gem.position.set(Math.cos(a) * 14.2, Math.sin(a) * 14.2, 0.55);
      this.portalGroup.add(gem);
    }

    // Swirling Cosmic Vortex Disc with Roman Numerals I–XII!
    const vortexMat = new THREE.MeshBasicMaterial({
      map: createPortalVortexTexture(),
      transparent: true,
      opacity: 0.96,
      side: THREE.DoubleSide,
    });
    this.portalVortexMesh = new THREE.Mesh(new THREE.CircleGeometry(13.5, 48), vortexMat);
    this.portalVortexMesh.position.z = -0.35;
    this.portalGroup.add(this.portalVortexMesh);

    // Interlocking brass gears inside the portal face
    this.portalGearA = new THREE.Mesh(new THREE.TorusGeometry(3.4, 0.35, 6, 12), goldMat);
    this.portalGearA.position.set(-3.2, 2.2, 0.25);
    this.portalGroup.add(this.portalGearA);

    this.portalGearB = new THREE.Mesh(new THREE.TorusGeometry(4.2, 0.35, 6, 14), goldMat);
    this.portalGearB.position.set(3.4, -2.8, 0.25);
    this.portalGroup.add(this.portalGearB);

    // Sweeping luminous Clock Hands
    this.portalHandBig = new THREE.Mesh(new THREE.BoxGeometry(0.45, 9.6, 0.2), cyanMat);
    this.portalHandBig.geometry.translate(0, 4.4, 0);
    this.portalHandBig.position.z = 0.55;
    this.portalGroup.add(this.portalHandBig);

    this.portalHandSmall = new THREE.Mesh(new THREE.BoxGeometry(0.55, 6.2, 0.22), goldMat);
    this.portalHandSmall.geometry.translate(0, 2.8, 0);
    this.portalHandSmall.position.z = 0.65;
    this.portalGroup.add(this.portalHandSmall);

    // Floating shattered rocks hovering around the Clockwork Portal
    const rockMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.9 });
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const distR = 16.5 + (i % 3) * 3.5;
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.9 + (i % 4) * 0.45, 0), rockMat);
      rock.position.set(Math.cos(a) * distR, Math.sin(a) * distR * 0.82, (i % 2 === 0 ? 1 : -1) * 3.5);
      this.floatingRocks.push(rock);
      this.portalGroup.add(rock);
    }

    // Golden portal backlight illuminating the sky-bridge!
    const pLight = new THREE.PointLight(0xf5b942, 4.2, 75);
    pLight.position.set(0, 0, 8);
    this.portalGroup.add(pLight);
  }

  private rebuildEnvironment(engine: GameEngine): void {
    const sig = `${engine.biome.id}|${engine.floor}|${engine.roomIndex}|${engine.walls.length}`;
    if (sig === this.builtEnvSig) return;
    this.builtEnvSig = sig;

    // Clear old room architecture
    while (this.envGroup.children.length > 0) {
      this.envGroup.remove(this.envGroup.children.pop()!);
    }

    const b = engine.biome;

    // Update sky dome & atmospheric fog per biome!
    if (this.skyMesh) {
      this.scene.remove(this.skyMesh);
    }
    const skyTex = createSkyTexture(b.id);
    this.skyMesh = new THREE.Mesh(
      new THREE.SphereGeometry(220, 28, 18),
      new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false })
    );
    this.scene.add(this.skyMesh);

    this.scene.fog = new THREE.FogExp2(b.id === 1 ? 0x1b0b09 : b.id === 2 ? 0x091124 : 0x08161b, 0.0058);
    this.ambientLight.color.set(b.id === 1 ? 0xfdba74 : b.id === 2 ? 0xfde68a : 0x7dd3fc);
    this.sunLight.color.set(b.id === 1 ? 0xff9233 : b.id === 2 ? 0xfef08a : 0xcffafe);

    // 1. Main Shattered Stone Sky-Bridge Viaduct Deck (with glowing carved floor runes!)
    const { map: floorMap, emissiveMap: runeMap } = createFloorTextures(b.id);
    const deckW = WORLD_W * W_SCALE;
    const deckD = WORLD_H * W_SCALE;
    const deckMat = new THREE.MeshStandardMaterial({
      map: floorMap,
      emissive: b.id === 1 ? '#fb923c' : b.id === 2 ? '#f5b942' : '#38e8ff',
      emissiveMap: runeMap,
      emissiveIntensity: 0.95,
      roughness: b.weather === 'rain' ? 0.34 : 0.62,
      metalness: 0.16,
    });
    const deck = new THREE.Mesh(new THREE.BoxGeometry(deckW, 3.2, deckD), deckMat);
    deck.position.set(0, -1.6, 0);
    deck.receiveShadow = true;
    this.envGroup.add(deck);

    // Underneath viaduct arched stone ribs descending into the cosmic chasm
    const stoneMat = new THREE.MeshStandardMaterial({ color: b.wallTop, roughness: 0.84, metalness: 0.12 });
    const trimMat = new THREE.MeshStandardMaterial({
      color: b.wallTrim,
      emissive: b.wallTrim,
      emissiveIntensity: 0.35,
      metalness: 0.72,
      roughness: 0.3,
    });

    // Ornate Romanesque side balustrades & broken columns along the sky-bridge edges!
    const colGeo = new THREE.CylinderGeometry(0.55, 0.68, 5.2, 10);
    for (let i = -3; i <= 3; i++) {
      const zPos = i * 7.8;
      for (const side of [-1, 1]) {
        const xPos = side * (deckW * 0.5 - 0.8);
        const col = new THREE.Mesh(colGeo, stoneMat);
        const hScale = i % 2 === 0 ? 1.15 : 0.72;
        col.scale.y = hScale;
        col.position.set(xPos, 2.6 * hScale, zPos);
        col.castShadow = true;
        this.envGroup.add(col);
        const cap = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.4, 1.5), trimMat);
        cap.position.set(xPos, 5.2 * hScale, zPos);
        this.envGroup.add(cap);
      }
    }

    // Floating Ruined Stone Arches suspended mid-air flanking the arena (directly from Screenshot 1!)
    const archPositions = [
      { x: -deckW * 0.5 - 11, y: 8, z: -12, ry: 0.35 },
      { x: deckW * 0.5 + 11, y: 9.5, z: -14, ry: -0.35 },
      { x: -deckW * 0.5 - 14, y: 4.5, z: 10, ry: 0.2 },
      { x: deckW * 0.5 + 14, y: 5.5, z: 12, ry: -0.2 },
      { x: -16, y: 12, z: -deckD * 0.5 - 8, ry: 0.15 },
      { x: 16, y: 12, z: -deckD * 0.5 - 8, ry: -0.15 },
    ];
    for (const ap of archPositions) {
      const arch = new THREE.Group();
      arch.position.set(ap.x, ap.y, ap.z);
      arch.rotation.y = ap.ry;
      const pL = new THREE.Mesh(new THREE.BoxGeometry(1.4, 6.5, 1.4), stoneMat);
      pL.position.x = -2.4;
      const pR = new THREE.Mesh(new THREE.BoxGeometry(1.4, 5.4, 1.4), stoneMat);
      pR.position.set(2.4, -0.5, 0);
      const top = new THREE.Mesh(new THREE.TorusGeometry(2.4, 0.65, 8, 18, Math.PI), stoneMat);
      top.position.y = 2.8;
      arch.add(pL, pR, top);
      this.envGroup.add(arch);
    }

    // Jagged Volcanic / Celestial Mountain Spires rising from the cosmic abyss below (matching Screenshot 2!)
    const peakMat = new THREE.MeshStandardMaterial({
      color: b.id === 1 ? '#29120e' : '#111a2c',
      emissive: b.id === 1 ? '#ea580c' : b.id === 2 ? '#1e3a8a' : '#0f3d3e',
      emissiveIntensity: b.id === 1 ? 0.5 : 0.25,
      roughness: 0.9,
    });
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      const r = 68 + (i % 3) * 18;
      const h = 24 + (i % 5) * 9;
      const peak = new THREE.Mesh(new THREE.ConeGeometry(7 + (i % 4) * 2.5, h, 5), peakMat);
      peak.position.set(Math.cos(a) * r, -16 + h * 0.35, Math.sin(a) * r - 12);
      this.envGroup.add(peak);
    }

    // Central Inlaid Golden Clockwork Medallion on arena floor
    const floorRing = new THREE.Mesh(
      new THREE.RingGeometry(8.6, 9.2, 48),
      new THREE.MeshBasicMaterial({ color: b.wallTrim, transparent: true, opacity: 0.42, side: THREE.DoubleSide })
    );
    floorRing.rotation.x = -Math.PI / 2;
    floorRing.position.y = 0.04;
    this.envGroup.add(floorRing);

    // 2. Arena Pillars, Boundary Walls & Elemental Chasm Hazards
    const hazMat = new THREE.MeshStandardMaterial({
      color: b.hazardColor,
      emissive: b.hazardGlow,
      emissiveIntensity: 1.5,
      roughness: 0.2,
    });
    for (const w of engine.walls) {
      const ww = w.w * W_SCALE;
      const wd = w.h * W_SCALE;
      const wx = toWorldX(w.x + w.w * 0.5);
      const wz = toWorldZ(w.y + w.h * 0.5);
      if (w.kind === 'hazard') {
        const pool = new THREE.Mesh(new THREE.BoxGeometry(ww, 0.22, wd), hazMat);
        pool.position.set(wx, 0.05, wz);
        this.envGroup.add(pool);
      } else if (w.kind === 'pillar') {
        const pil = new THREE.Mesh(new THREE.BoxGeometry(ww, 4.4, wd), stoneMat);
        pil.position.set(wx, 2.2, wz);
        pil.castShadow = true;
        pil.receiveShadow = true;
        this.envGroup.add(pil);
        const top = new THREE.Mesh(new THREE.BoxGeometry(ww + 0.3, 0.35, wd + 0.3), trimMat);
        top.position.set(wx, 4.45, wz);
        this.envGroup.add(top);
      } else {
        // Low sculpted viaduct parapet wall so the 3D horizon & Clockwork Portal stay completely open!
        const wall = new THREE.Mesh(new THREE.BoxGeometry(ww, 1.35, wd), stoneMat);
        wall.position.set(wx, 0.68, wz);
        wall.receiveShadow = true;
        this.envGroup.add(wall);
      }
    }

    // 3. Glowing Wall Braziers
    const flameMat = new THREE.MeshBasicMaterial({ color: b.torchColor });
    for (const t of engine.torches) {
      const tx = toWorldX(t.x);
      const tz = toWorldZ(t.y);
      const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.52, 1.6, 8), stoneMat);
      stand.position.set(tx, 0.8, tz);
      this.envGroup.add(stand);
      const flame = new THREE.Mesh(new THREE.OctahedronGeometry(0.45), flameMat);
      flame.position.set(tx, 1.95, tz);
      this.envGroup.add(flame);
    }

    // 4. 3D Biome Weather Particle Cloud (Rain / Rising Embers / Drifting Starlight)
    if (this.weatherPoints) this.scene.remove(this.weatherPoints);
    const count = 240;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 95;
      positions[i * 3 + 1] = Math.random() * 34;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 75;
    }
    const wGeo = new THREE.BufferGeometry();
    wGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const wMat = new THREE.PointsMaterial({
      color: b.weather === 'embers' ? '#fb923c' : b.weather === 'starlight' ? '#fde68a' : '#7dd3fc',
      size: b.weather === 'rain' ? 0.24 : 0.34,
      transparent: true,
      opacity: 0.72,
    });
    this.weatherPoints = new THREE.Points(wGeo, wMat);
    this.scene.add(this.weatherPoints);
  }

  public render(engine: GameEngine, overlayCtx: CanvasRenderingContext2D): void {
    this.rebuildEnvironment(engine);
    const p = engine.player;
    const t = engine.time;

    // 1. Animate Colossal Golden Astral Clockwork Portal on the horizon!
    if (this.portalVortexMesh) this.portalVortexMesh.rotation.z = t * 0.14;
    if (this.portalGearA) this.portalGearA.rotation.z = -t * 0.45;
    if (this.portalGearB) this.portalGearB.rotation.z = t * 0.35;
    if (this.portalHandBig) this.portalHandBig.rotation.z = -t * 0.22;
    if (this.portalHandSmall) this.portalHandSmall.rotation.z = -t * 0.05;
    for (let i = 0; i < this.floatingRocks.length; i++) {
      this.floatingRocks[i].position.y += Math.sin(t * 1.4 + i) * 0.008;
      this.floatingRocks[i].rotation.y += 0.006;
    }

    // 2. Animate Biome Weather Particles
    if (this.weatherPoints) {
      const attr = this.weatherPoints.geometry.attributes.position as THREE.BufferAttribute;
      const arr = attr.array as Float32Array;
      const wType = engine.biome.weather;
      for (let i = 0; i < arr.length; i += 3) {
        if (wType === 'rain') {
          arr[i + 1] -= 0.48;
          arr[i] -= 0.06;
          if (arr[i + 1] < 0) arr[i + 1] = 32;
        } else if (wType === 'embers') {
          arr[i + 1] += 0.1;
          arr[i] += Math.sin(t * 2 + i) * 0.025;
          if (arr[i + 1] > 32) arr[i + 1] = 0.5;
        } else {
          arr[i + 1] += Math.sin(t + i) * 0.015;
          arr[i] += 0.03;
          if (arr[i] > 48) arr[i] = -48;
        }
      }
      attr.needsUpdate = true;
    }

    // 3. Sync 3D Articulated Kaelen Hero Rig (with live Cosmetic Override + Hide Slots + Glider + Scarves!)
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
    const hx = toWorldX(p.x);
    const hy = toWorldY(p.z);
    const hz = toWorldZ(p.y);
    this.heroRig.root.position.set(hx, hy, hz);
    // In Three.js: aimAngle = -PI/2 (North / -Z) -> rotation.y = 0 (mesh faces -Z)
    this.heroRig.root.rotation.y = -p.aimAngle - Math.PI * 0.5;
    this.heroRig.updatePose({
      time: t,
      moving: Math.hypot(p.vx, p.vy) > 12,
      sprinting: p.sprinting,
      walkCycle: p.walkCycle,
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

    // 4. Sync Shadow Clones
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
      rig.root.position.set(toWorldX(cl.x), 0, toWorldZ(cl.y));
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

    // 5. Sync 3D Enemies & Colossal Bosses (with custom 3D Boss Ability & Ultimate Animations!)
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
          : 0;
      mesh.position.set(toWorldX(e.x), bob, toWorldZ(e.y));
      mesh.rotation.y = -e.aimAngle - Math.PI * 0.5;
      if (e.staggerTimer > 0) {
        mesh.rotation.z = Math.sin(t * 24) * 0.14;
      } else {
        mesh.rotation.z = 0;
      }

      // Spin & flare boss rune rings / astrolabe (3x faster + expanded during Barrage / Ultimate!)
      const spin = mesh.getObjectByName('spinRings');
      if (spin) {
        const speedMult = isCasting && (castKind === 'barrage' || castKind === 'ultimate') ? 3.4 : e.phase >= 2 ? 1.65 : 1.0;
        spin.rotation.y = t * 1.15 * speedMult;
        spin.rotation.z = t * 0.58 * speedMult;
        const rScale = isCasting && castKind === 'ultimate' ? 1.32 : isCasting && castKind === 'barrage' ? 1.18 : 1.0;
        spin.scale.setScalar(rScale);
      }

      // Verdant Colossus custom 3D shoulder-slam & waterfall animations!
      const leftArm = mesh.getObjectByName('leftArmPivot');
      const rightArm = mesh.getObjectByName('rightArmPivot');
      if (leftArm && rightArm) {
        if (isCasting && castKind === 'slam') {
          const raise = e.telegraphTimer > 0 ? -2.25 : 0.65;
          leftArm.rotation.x = raise;
          rightArm.rotation.x = raise;
        } else if (isCasting && (castKind === 'barrage' || castKind === 'ultimate')) {
          leftArm.rotation.x = -0.95;
          rightArm.rotation.x = -0.95;
          leftArm.rotation.z = -0.68;
          rightArm.rotation.z = 0.68;
        } else if (isCasting && castKind === 'geysers') {
          leftArm.rotation.x = -1.6 + Math.sin(t * 16) * 0.2;
          rightArm.rotation.x = -1.6 - Math.sin(t * 16) * 0.2;
        } else {
          leftArm.rotation.x = Math.sin(t * 2.4) * 0.18;
          rightArm.rotation.x = -Math.sin(t * 2.4) * 0.18;
          leftArm.rotation.z = 0;
          rightArm.rotation.z = 0;
        }
      }
      const waterfalls = mesh.getObjectByName('waterfalls');
      if (waterfalls) {
        waterfalls.scale.y = 0.92 + Math.sin(t * 11) * 0.12;
      }

      // Pyroclast custom 3D Greatsword & Molten Core animations!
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

      // Aeternus custom 3D Twin Celestial Blade sweep & World Stop animations!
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

    // 6. Sync Destructible Props (3D Crates, Urns, Powder Kegs)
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
        const col = pr.kind === 'urn' ? '#0ea5e9' : pr.kind === 'barrel' ? '#b91c1c' : '#78350f';
        const geo = pr.kind === 'crate' ? new THREE.BoxGeometry(1.4, 1.4, 1.4) : new THREE.CylinderGeometry(0.62, 0.68, 1.5, 10);
        const body = new THREE.Mesh(
          geo,
          new THREE.MeshStandardMaterial({
            color: col,
            emissive: pr.kind === 'urn' ? '#0284c7' : pr.kind === 'barrel' ? '#7f1d1d' : '#000000',
            emissiveIntensity: pr.kind === 'crate' ? 0 : 0.6,
            roughness: 0.65,
          })
        );
        body.position.y = 0.75;
        body.castShadow = true;
        m.add(body);
        this.propMeshes.set(pr.id, m);
        this.scene.add(m);
      }
      m.position.set(toWorldX(pr.x), 0, toWorldZ(pr.y));
    }

    // 7. Sync 3D Shrines (Grimoire Pedestal, Blood Altar, Lore Monolith, Merchant Stall)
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
        const base = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.45, 0.7, 8), new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.7 }));
        base.position.y = 0.35;
        m.add(base);
        const crystal = new THREE.Mesh(
          sh.kind === 'lore' ? new THREE.BoxGeometry(1.1, 3.2, 0.5) : new THREE.OctahedronGeometry(0.75),
          new THREE.MeshStandardMaterial({ color: sh.color, emissive: sh.color, emissiveIntensity: 1.6 })
        );
        crystal.name = 'beacon';
        crystal.position.y = sh.kind === 'lore' ? 1.9 : 2.1;
        m.add(crystal);
        if (sh.kind === 'grimoire' || sh.kind === 'merchant_stall') {
          const beam = new THREE.Mesh(
            new THREE.CylinderGeometry(0.55, 0.9, 14, 12, 1, true),
            new THREE.MeshBasicMaterial({ color: sh.color, transparent: true, opacity: 0.16, side: THREE.DoubleSide })
          );
          beam.position.y = 7;
          m.add(beam);
        }
        this.shrineMeshes.set(sh.id, m);
        this.scene.add(m);
      }
      m.position.set(toWorldX(sh.x), 0, toWorldZ(sh.y));
      const beacon = m.getObjectByName('beacon');
      if (beacon && sh.kind !== 'lore') {
        beacon.rotation.y = t * 1.8;
        beacon.position.y = 2.0 + Math.sin(t * 3.2) * 0.25;
      }
      m.visible = !sh.used || sh.kind === 'merchant_stall' || sh.kind === 'lore';
    }

    // 8. Sync Branching 3D Exit Portals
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
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(2.1, 0.22, 8, 28),
          new THREE.MeshStandardMaterial({ color: pt.color, emissive: pt.color, emissiveIntensity: 2.0 })
        );
        ring.position.y = 2.4;
        m.add(ring);
        const disc = new THREE.Mesh(
          new THREE.CircleGeometry(1.9, 24),
          new THREE.MeshBasicMaterial({ color: pt.color, transparent: true, opacity: 0.36, side: THREE.DoubleSide })
        );
        disc.position.y = 2.4;
        m.add(disc);
        this.portalExitMeshes.set(pt.id, m);
        this.scene.add(m);
      }
      m.position.set(toWorldX(pt.x), 0, toWorldZ(pt.y));
      m.rotation.y = Math.sin(t * 1.2) * 0.15;
    }

    // 9. Rebuild Per-Frame Ephemeral 3D VFX (Spell Zones, Slashes, Bolts, Projectiles, Pickups, Telegraphs!)
    this.renderDynamicVfx3D(engine, t);

    // 10. Smooth Third-Person Genshin × Zelda Orbit Camera!
    const camYaw = engine.input.camYaw;
    const camDist = engine.enemies.some((e) => e.isBoss) ? 16.5 : 13.5;
    const camHeight = 6.2 + this.camPitch * 8.5 + (p.gliding ? 2.0 : 0);
    const shakeMag = engine.shakeTime > 0 ? engine.shakeIntensity * 0.09 * Math.min(1, engine.shakeTime * 6) : 0;

    // Cam behind Kaelen (+Z when camYaw = 0, looking North -Z straight toward the Colossal Astral Clockwork Portal!)
    const desiredCamPos = new THREE.Vector3(
      hx - Math.sin(camYaw) * camDist + (Math.random() - 0.5) * shakeMag,
      hy + camHeight + (Math.random() - 0.5) * shakeMag,
      hz + Math.cos(camYaw) * camDist
    );
    const desiredLook = new THREE.Vector3(
      hx + Math.sin(camYaw) * 9.5,
      hy + 2.6,
      hz - Math.cos(camYaw) * 9.5
    );

    // If locked onto a target (Z-Targeting!), frame both Kaelen and the target cinematically!
    if (p.lockTargetId !== null) {
      const target = engine.enemies.find((e) => e.id === p.lockTargetId);
      if (target) {
        desiredLook.set(
          (hx + toWorldX(target.x)) * 0.5,
          hy + (target.isBoss ? 3.5 : 1.8),
          (hz + toWorldZ(target.y)) * 0.5
        );
      }
    }

    this.smoothCamPos.lerp(desiredCamPos, 0.16);
    this.smoothCamLook.lerp(desiredLook, 0.18);
    this.camera.position.copy(this.smoothCamPos);
    this.camera.lookAt(this.smoothCamLook);

    // Render WebGL 3D World!
    this.renderer.render(this.scene, this.camera);

    // 11. Render Crisp 2D Screen-Space Projection Layer (Damage Numbers, Z-Lock Reticle, Stamina Wheel, Compass Minimap)
    this.renderOverlay2D(overlayCtx, engine);
  }

  private renderDynamicVfx3D(engine: GameEngine, t: number): void {
    while (this.dynamicFxGroup.children.length > 0) {
      const ch = this.dynamicFxGroup.children.pop()!;
      this.dynamicFxGroup.remove(ch);
    }

    // Ground Spell Zones (3D Chrono Dome, Singularity Vortex, Orbital Solar Pillar, Cryo Spires)
    for (const z of engine.zones) {
      const zx = toWorldX(z.x);
      const zz = toWorldZ(z.y);
      const zr = z.r * W_SCALE;
      if (z.kind === 'chrono') {
        const dome = new THREE.Mesh(
          new THREE.SphereGeometry(zr, 22, 12, 0, Math.PI * 2, 0, Math.PI * 0.5),
          new THREE.MeshBasicMaterial({ color: '#38e8ff', transparent: true, opacity: 0.16, wireframe: false, side: THREE.DoubleSide })
        );
        dome.position.set(zx, 0.05, zz);
        this.dynamicFxGroup.add(dome);
        const rim = new THREE.Mesh(
          new THREE.RingGeometry(zr - 0.35, zr, 36),
          new THREE.MeshBasicMaterial({ color: '#f5b942', transparent: true, opacity: 0.85, side: THREE.DoubleSide })
        );
        rim.rotation.x = -Math.PI / 2;
        rim.position.set(zx, 0.1, zz);
        this.dynamicFxGroup.add(rim);
      } else if (z.kind === 'vortex' || z.kind === 'quasar') {
        const col = z.kind === 'quasar' ? '#fb923c' : '#34d399';
        const disc = new THREE.Mesh(
          new THREE.RingGeometry(0.8, zr, 28),
          new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.38, side: THREE.DoubleSide })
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
          new THREE.MeshBasicMaterial({ color: '#fb923c', transparent: true, opacity: 0.32, side: THREE.DoubleSide })
        );
        beam.position.set(zx, 13, zz);
        this.dynamicFxGroup.add(beam);
        const pad = new THREE.Mesh(
          new THREE.CircleGeometry(zr, 24),
          new THREE.MeshBasicMaterial({ color: '#f97316', transparent: true, opacity: 0.35, side: THREE.DoubleSide })
        );
        pad.rotation.x = -Math.PI / 2;
        pad.position.set(zx, 0.1, zz);
        this.dynamicFxGroup.add(pad);
      } else if (z.kind === 'glacial_spire') {
        const spire = new THREE.Mesh(
          new THREE.ConeGeometry(1.1, 4.4, 5),
          new THREE.MeshStandardMaterial({ color: '#bae6fd', emissive: '#38bdf8', emissiveIntensity: 1.2 })
        );
        spire.position.set(zx, 2.2, zz);
        this.dynamicFxGroup.add(spire);
      }
    }

    // Orbiting 3D Solar Blades around Kaelen
    const p = engine.player;
    if (p.solarBladesTimer > 0) {
      const bMat = new THREE.MeshBasicMaterial({ color: '#fde047' });
      for (let i = 0; i < p.solarBladeCount; i++) {
        const a = p.solarBladesAngle + (i / p.solarBladeCount) * Math.PI * 2;
        const bx = toWorldX(p.x + Math.cos(a) * 30);
        const bz = toWorldZ(p.y + Math.sin(a) * 30);
        const b = new THREE.Mesh(new THREE.OctahedronGeometry(0.55), bMat);
        b.scale.set(0.5, 0.25, 2.2);
        b.position.set(bx, toWorldY(p.z) + 1.35, bz);
        b.rotation.y = -a;
        this.dynamicFxGroup.add(b);
      }
    }

    // Incoming Wave Spawn Runes & Enemy Telegraphs on floor
    for (const sp of engine.pendingSpawns) {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(1.4, 2.2, 20),
        new THREE.MeshBasicMaterial({ color: sp.isElite ? '#f59e0b' : '#38e8ff', transparent: true, opacity: 0.78, side: THREE.DoubleSide })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(toWorldX(sp.x), 0.12, toWorldZ(sp.y));
      this.dynamicFxGroup.add(ring);
    }
    for (const e of engine.enemies) {
      if (e.telegraphTimer > 0) {
        const r = Math.max(1.2, e.telegraphRadius * W_SCALE);
        const tele = new THREE.Mesh(
          new THREE.CircleGeometry(r, 24),
          new THREE.MeshBasicMaterial({ color: '#f43f5e', transparent: true, opacity: 0.34, side: THREE.DoubleSide })
        );
        tele.rotation.x = -Math.PI / 2;
        tele.position.set(toWorldX(e.telegraphX), 0.14, toWorldZ(e.telegraphY));
        this.dynamicFxGroup.add(tele);
      }
      // Hex Weaver healing tether & Laser Obelisk 3D Plasma Beam!
      if (e.kind === 'hex_weaver' && e.healTargetId) {
        const ally = engine.enemies.find((a) => a.id === e.healTargetId);
        if (ally) {
          const pts = [new THREE.Vector3(toWorldX(e.x), 1.8, toWorldZ(e.y)), new THREE.Vector3(toWorldX(ally.x), 1.5, toWorldZ(ally.y))];
          const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: '#34d399' }));
          this.dynamicFxGroup.add(line);
        }
      }
      if (e.kind === 'laser_obelisk' && ((e.laserCharge ?? 0) > 0 || (e.laserFire ?? 0) > 0) && e.laserAngle !== undefined) {
        const firing = (e.laserFire ?? 0) > 0;
        const len = 36;
        const ex = toWorldX(e.x);
        const ez = toWorldZ(e.y);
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

    // 3D Sword Slash Crescent Ribbons!
    for (const sl of engine.slashes) {
      const frac = Math.max(0, sl.life / sl.maxLife);
      const r = sl.radius * W_SCALE;
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(r * 0.62, r, 18, 1, -sl.span * 0.5, sl.span),
        new THREE.MeshBasicMaterial({ color: sl.color, transparent: true, opacity: frac * 0.88, side: THREE.DoubleSide })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.rotation.z = -sl.angle;
      ring.position.set(toWorldX(sl.x), toWorldY(p.z) + 1.35, toWorldZ(sl.y));
      this.dynamicFxGroup.add(ring);
    }

    // 3D Expanding Shockwave Rings
    for (const rg of engine.rings) {
      const frac = Math.max(0, rg.life / rg.maxLife);
      const rad = Math.max(0.4, rg.r * W_SCALE);
      const mesh = new THREE.Mesh(
        new THREE.RingGeometry(Math.max(0.1, rad - 0.35), rad, 24),
        new THREE.MeshBasicMaterial({ color: rg.color, transparent: true, opacity: frac * 0.82, side: THREE.DoubleSide })
      );
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set(toWorldX(rg.x), 0.18, toWorldZ(rg.y));
      this.dynamicFxGroup.add(mesh);
    }

    // 3D Lightning Bolts
    for (const b of engine.bolts) {
      const pts = b.points.map((pt) => new THREE.Vector3(toWorldX(pt.x), 1.6 + Math.random() * 0.4, toWorldZ(pt.y)));
      const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: b.color }));
      this.dynamicFxGroup.add(line);
    }

    // 3D Glowing Projectiles
    for (const pr of engine.projectiles) {
      const m = new THREE.Mesh(this.projGeo, new THREE.MeshBasicMaterial({ color: pr.color }));
      m.position.set(toWorldX(pr.x), 1.35, toWorldZ(pr.y));
      m.scale.setScalar(Math.max(0.65, pr.r * 0.22));
      this.dynamicFxGroup.add(m);
    }

    // 3D Pickups (Gold, Mana, HP, Shards, Flasks, Chests)
    for (const pk of engine.pickups) {
      const col = pk.kind === 'gold' ? '#facc15' : pk.kind === 'hp' ? '#4ade80' : pk.kind === 'flask' ? '#f43f5e' : pk.kind === 'chest' ? '#f5b942' : '#38e8ff';
      const m = new THREE.Mesh(
        pk.kind === 'chest' ? new THREE.BoxGeometry(1.3, 0.9, 0.95) : new THREE.OctahedronGeometry(0.46),
        new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 1.4 })
      );
      m.position.set(toWorldX(pk.x), 0.7 + Math.sin(t * 4 + pk.id) * 0.2, toWorldZ(pk.y));
      m.rotation.y = t * 2.5;
      this.dynamicFxGroup.add(m);
    }

    // 3D Sparks & Particles (capped for smooth 60fps)
    const maxPts = Math.min(engine.particles.length, 65);
    for (let i = 0; i < maxPts; i++) {
      const pt = engine.particles[i];
      const m = new THREE.Mesh(
        this.particleGeo,
        new THREE.MeshBasicMaterial({ color: pt.color, transparent: true, opacity: Math.max(0, pt.life / pt.maxLife) })
      );
      m.position.set(toWorldX(pt.x), 1.2 + (1 - pt.life / pt.maxLife) * 1.4, toWorldZ(pt.y));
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

    // 1. Flurry Rush / Low-HP / Hurt Edge Pulse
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

    // 2. Enemy Overhead Health / Poise Bars & Zelda Z-Target Lock-On Diamond!
    for (const e of engine.enemies) {
      const topH = e.isBoss ? 6.6 : e.isElite ? 3.2 : 2.6;
      const scr = this.projectToScreen(toWorldX(e.x), topH, toWorldZ(e.y));
      if (!scr.visible) continue;

      // Zelda Z-Target Diamond Reticle
      if (p.lockTargetId === e.id) {
        const mid = this.projectToScreen(toWorldX(e.x), e.isBoss ? 3.5 : 1.5, toWorldZ(e.y));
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

    // 3. Shrine & Portal World-Projected Plaques (clamped safely inside viewport!)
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
      if (sh.used && sh.kind !== 'merchant_stall') continue;
      const hi = nearSh?.id === sh.id;
      drawPlaque(toWorldX(sh.x), 3.6, toWorldZ(sh.y), hi ? `[E] ${sh.label}` : sh.label, sh.color, hi);
    }
    const nearPt = engine.getNearPortal();
    for (const pt of engine.portals) {
      const hi = nearPt?.id === pt.id;
      drawPlaque(toWorldX(pt.x), 5.0, toWorldZ(pt.y), hi ? `[E] ${pt.label}` : pt.label, pt.color, hi);
    }

    // 4. Zelda Breath of the Wild Circular Stamina Wheel beside Kaelen when sprinting, gliding, or recovering!
    if (p.stamina < p.maxStamina - 1 || p.gliding || p.sprinting) {
      const hScr = this.projectToScreen(toWorldX(p.x), toWorldY(p.z) + 1.8, toWorldZ(p.y));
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

    // 5. Floating 3D-Projected Combat Numbers & Mastery/Resonance Callouts
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const ft of engine.texts) {
      const scr = this.projectToScreen(toWorldX(ft.x), 2.8 + (1 - ft.life / ft.maxLife) * 2.2, toWorldZ(ft.y));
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

    // 6. Genshin Impact-Style Circular Compass Minimap (Top-Left!)
    this.drawGenshinMinimap(ctx, engine);
  }

  private drawGenshinMinimap(ctx: CanvasRenderingContext2D, engine: GameEngine): void {
    const cx = 66;
    const cy = 66;
    const r = 50;
    const p = engine.player;

    ctx.save();
    // Circular obsidian glass compass backing
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(7, 13, 24, 0.86)';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(245, 185, 66, 0.72)';
    ctx.stroke();

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r - 3, 0, Math.PI * 2);
    ctx.clip();

    // Arena footprint
    const mapScale = 0.145;
    const toMx = (wx: number) => cx + (wx - p.x) * mapScale;
    const toMy = (wy: number) => cy + (wy - p.y) * mapScale;
    ctx.fillStyle = 'rgba(30, 52, 66, 0.65)';
    ctx.strokeStyle = 'rgba(56, 232, 255, 0.35)';
    ctx.lineWidth = 1;
    ctx.fillRect(toMx(0), toMy(0), WORLD_W * mapScale, WORLD_H * mapScale);
    ctx.strokeRect(toMx(0), toMy(0), WORLD_W * mapScale, WORLD_H * mapScale);

    // Camera view cone
    ctx.fillStyle = 'rgba(56, 232, 255, 0.18)';
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    const lookAngle = -Math.PI / 2 + engine.input.camYaw;
    ctx.arc(cx, cy, 28, lookAngle - 0.45, lookAngle + 0.45);
    ctx.closePath();
    ctx.fill();

    // Shrines & Portals
    for (const sh of engine.shrines) {
      if (sh.used && sh.kind !== 'merchant_stall') continue;
      ctx.fillStyle = sh.color;
      ctx.beginPath();
      ctx.arc(toMx(sh.x), toMy(sh.y), 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const pt of engine.portals) {
      ctx.fillStyle = '#fde047';
      ctx.fillRect(toMx(pt.x) - 3.5, toMy(pt.y) - 3.5, 7, 7);
    }
    // Enemies & Boss
    for (const e of engine.enemies) {
      ctx.fillStyle = e.isBoss ? '#f59e0b' : e.isElite ? '#fb7185' : '#ef4444';
      ctx.beginPath();
      ctx.arc(toMx(e.x), toMy(e.y), e.isBoss ? 5.2 : 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
    // Kaelen chevron at center
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(cx, cy, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Compass 'N' North Clockwork Marker
    ctx.fillStyle = '#f5b942';
    ctx.font = '800 9px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('N', cx, cy - r + 11);
    ctx.restore();
  }
}

/**
 * Dedicated 360° Interactive 3D Character Pedestal Viewer mounted inside the Custom Armoury Modal!
 * Supports drag-to-spin 360°, click-to-swing weapon test, live Cosmetic Overrides, Hide-Armor toggles & Dyes!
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
    this.scene.add(new THREE.HemisphereLight(0x93c5fd, 0x1e293b, 1.15));
    const key = new THREE.DirectionalLight(0xfef08a, 1.65);
    key.position.set(3, 5, 4);
    this.scene.add(key);
    const rim = new THREE.DirectionalLight(0x38e8ff, 1.35);
    rim.position.set(-4, 3, -3);
    this.scene.add(rim);
    const front = new THREE.DirectionalLight(0xe0f2fe, 1.1);
    front.position.set(-2, 2.6, 5);
    this.scene.add(front);

    // Ornate golden astrolabe pedestal dais
    const dais = new THREE.Mesh(
      new THREE.CylinderGeometry(1.35, 1.55, 0.24, 24),
      new THREE.MeshStandardMaterial({ color: '#172338', metalness: 0.55, roughness: 0.35 })
    );
    dais.position.y = -0.12;
    this.scene.add(dais);

    this.astrolabeRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.55, 0.04, 8, 42),
      new THREE.MeshStandardMaterial({ color: '#f5b942', emissive: '#b45309', emissiveIntensity: 0.7, metalness: 0.9 })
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
      this.renderer.toneMappingExposure = 1.2;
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
