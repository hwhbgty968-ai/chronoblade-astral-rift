import * as THREE from 'three';

let cachedToonRamp: THREE.DataTexture | null = null;
const cachedInkMats = new Map<string, THREE.MeshBasicMaterial>();
const cachedStoneTextures = new Map<string, THREE.CanvasTexture>();
const cachedRuneBandTextures = new Map<string, THREE.CanvasTexture>();

/**
 * 4-step hand-tuned painterly cel-shading gradient ramp (Zelda BotW × Graphic-Novel Dark Fantasy).
 * Gives crisp shadow breaks and warm/cool illustrated planes instead of flat plastic shading!
 */
export function getToonGradientMap(): THREE.DataTexture {
  if (cachedToonRamp) return cachedToonRamp;
  const data = new Uint8Array([
    58, 72, 82, 255, // deep inked shadow
    112, 130, 138, 255, // cool mid-shadow
    194, 206, 208, 255, // crisp lit plane
    255, 255, 252, 255, // bright rim highlight
  ]);
  const tex = new THREE.DataTexture(data, 4, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  cachedToonRamp = tex;
  return tex;
}

export function makeToonMat(
  color: string | number,
  opts?: {
    emissive?: string | number;
    emissiveIntensity?: number;
    transparent?: boolean;
    opacity?: number;
    side?: THREE.Side;
    map?: THREE.Texture;
    emissiveMap?: THREE.Texture;
  }
): THREE.MeshToonMaterial {
  return new THREE.MeshToonMaterial({
    color,
    gradientMap: getToonGradientMap(),
    emissive: opts?.emissive ?? 0x000000,
    emissiveIntensity: opts?.emissiveIntensity ?? 0,
    transparent: opts?.transparent ?? false,
    opacity: opts?.opacity ?? 1,
    side: opts?.side ?? THREE.FrontSide,
    map: opts?.map ?? null,
    emissiveMap: opts?.emissiveMap ?? null,
  });
}

function getInkMaterial(color = '#070e13'): THREE.MeshBasicMaterial {
  let mat = cachedInkMats.get(color);
  if (!mat) {
    mat = new THREE.MeshBasicMaterial({
      color,
      side: THREE.BackSide,
    });
    cachedInkMats.set(color, mat);
  }
  return mat;
}

/**
 * Adds a crisp graphic-novel dark ink silhouette outline around a Three.js Mesh
 * using an inverted-hull BackSide shell (the classic Breath of the Wild / Genshin / Borderlands trick!).
 */
export function addInkOutline(mesh: THREE.Mesh, thickness = 1.055, color = '#070e13'): THREE.Mesh {
  const outline = new THREE.Mesh(mesh.geometry, getInkMaterial(color));
  outline.scale.setScalar(thickness);
  outline.castShadow = false;
  outline.receiveShadow = false;
  mesh.add(outline);
  return mesh;
}

/**
 * Generates a luminous inscribed ancient rune-script ribbon texture for the Verdant Colossus's
 * 6 floating cyan rune hoops (matching the glowing floating script rings in the user's reference photo!).
 */
export function createRuneScriptRingTexture(hexColor = '#38e8ff'): THREE.CanvasTexture {
  const key = hexColor;
  const cached = cachedRuneBandTextures.get(key);
  if (cached) return cached;

  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 512, 64);

  // Subtle translucent luminous band backing
  const bg = ctx.createLinearGradient(0, 0, 0, 64);
  bg.addColorStop(0, 'rgba(56,232,255,0)');
  bg.addColorStop(0.18, 'rgba(56,232,255,0.22)');
  bg.addColorStop(0.5, 'rgba(186,245,255,0.42)');
  bg.addColorStop(0.82, 'rgba(56,232,255,0.22)');
  bg.addColorStop(1, 'rgba(56,232,255,0)');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 64);

  // Top & bottom crisp glowing border lines
  ctx.strokeStyle = hexColor;
  ctx.lineWidth = 3;
  ctx.shadowColor = hexColor;
  ctx.shadowBlur = 10;
  ctx.beginPath();
  ctx.moveTo(0, 10);
  ctx.lineTo(512, 10);
  ctx.moveTo(0, 54);
  ctx.lineTo(512, 54);
  ctx.stroke();

  // 16 distinct carved arcane script glyphs wrapping seamlessly around the ring
  ctx.strokeStyle = '#ecfeff';
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let i = 0; i < 16; i++) {
    const gx = i * 32 + 16;
    const gy = 32;
    const gType = i % 8;
    ctx.beginPath();
    if (gType === 0) {
      ctx.moveTo(gx - 7, gy - 11);
      ctx.lineTo(gx + 7, gy - 11);
      ctx.lineTo(gx - 5, gy + 11);
      ctx.moveTo(gx - 6, gy);
      ctx.lineTo(gx + 6, gy);
    } else if (gType === 1) {
      ctx.moveTo(gx, gy - 12);
      ctx.lineTo(gx + 8, gy);
      ctx.lineTo(gx, gy + 12);
      ctx.lineTo(gx - 8, gy);
      ctx.closePath();
      ctx.moveTo(gx, gy - 5);
      ctx.lineTo(gx, gy + 5);
    } else if (gType === 2) {
      ctx.moveTo(gx - 7, gy + 11);
      ctx.lineTo(gx, gy - 12);
      ctx.lineTo(gx + 7, gy + 11);
      ctx.moveTo(gx - 5, gy + 2);
      ctx.lineTo(gx + 5, gy + 2);
    } else if (gType === 3) {
      ctx.moveTo(gx - 6, gy - 11);
      ctx.lineTo(gx - 6, gy + 11);
      ctx.moveTo(gx - 6, gy - 6);
      ctx.lineTo(gx + 7, gy - 2);
      ctx.lineTo(gx - 6, gy + 5);
    } else if (gType === 4) {
      ctx.arc(gx, gy - 3, 6, 0, Math.PI * 2);
      ctx.moveTo(gx, gy + 3);
      ctx.lineTo(gx, gy + 12);
      ctx.moveTo(gx - 6, gy + 8);
      ctx.lineTo(gx + 6, gy + 8);
    } else if (gType === 5) {
      ctx.moveTo(gx - 7, gy - 10);
      ctx.lineTo(gx + 7, gy + 10);
      ctx.moveTo(gx + 7, gy - 10);
      ctx.lineTo(gx - 7, gy + 10);
      ctx.moveTo(gx, gy - 12);
      ctx.lineTo(gx, gy + 12);
    } else if (gType === 6) {
      ctx.moveTo(gx - 7, gy - 10);
      ctx.lineTo(gx + 7, gy - 10);
      ctx.moveTo(gx, gy - 10);
      ctx.lineTo(gx, gy + 11);
      ctx.moveTo(gx - 6, gy + 11);
      ctx.lineTo(gx + 6, gy + 11);
    } else {
      ctx.moveTo(gx - 6, gy - 11);
      ctx.lineTo(gx + 6, gy - 3);
      ctx.lineTo(gx - 6, gy + 4);
      ctx.lineTo(gx + 6, gy + 11);
    }
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(2, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedRuneBandTextures.set(key, tex);
  return tex;
}

/**
 * Generates hand-painted weathered ancient mossy stone texture with dark inked cracks
 * and optional golden Romanesque scroll filigree (straight from the Sunken Sanctum reference photo!).
 */
export function createWeatheredStoneTexture(
  variant: 'sanctum_stone' | 'colossus_stone' | 'gold_filigree' | 'ember_basalt' | 'astral_marble'
): THREE.CanvasTexture {
  const cached = cachedStoneTextures.get(variant);
  if (cached) return cached;

  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  if (variant === 'gold_filigree') {
    // Weathered limestone inlaid with ornate ancient golden Romanesque scrollwork!
    ctx.fillStyle = '#6c7c73';
    ctx.fillRect(0, 0, 256, 256);

    // Subtle stone block grain & cracks
    ctx.strokeStyle = 'rgba(15, 24, 24, 0.45)';
    ctx.lineWidth = 2;
    ctx.strokeRect(4, 4, 248, 248);

    // Ornate carved golden filigree border & spiral scrolls
    ctx.strokeStyle = '#d4a64a';
    ctx.lineWidth = 4;
    ctx.strokeRect(14, 14, 228, 228);
    ctx.strokeStyle = '#8b6826';
    ctx.lineWidth = 2;
    ctx.strokeRect(22, 22, 212, 212);

    ctx.strokeStyle = '#e5be67';
    ctx.lineWidth = 3.2;
    for (let i = 0; i < 4; i++) {
      const cx = 48 + i * 54;
      ctx.beginPath();
      ctx.arc(cx, 128, 22, 0, Math.PI * 1.65);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, 66, 12, Math.PI * 0.2, Math.PI * 1.8);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, 190, 12, Math.PI * 0.2, Math.PI * 1.8);
      ctx.stroke();
    }
    // Moss creeps across top edge
    ctx.fillStyle = 'rgba(72, 118, 62, 0.72)';
    for (let i = 0; i < 9; i++) {
      ctx.beginPath();
      ctx.ellipse(18 + i * 28, 12 + (i % 3) * 8, 22, 11, 0.2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    const pal =
      variant === 'ember_basalt'
        ? { base: '#342222', hi: '#4c322f', crack: '#160b0a', moss: '#9a3412', glow: '#f97316' }
        : variant === 'astral_marble'
          ? { base: '#364663', hi: '#4e648a', crack: '#111829', moss: '#ca8a04', glow: '#38e8ff' }
          : variant === 'colossus_stone'
            ? { base: '#7c8e82', hi: '#9cb0a2', crack: '#182422', moss: '#4a7a42', glow: '#38e8ff' }
            : { base: '#6f8177', hi: '#8ca194', crack: '#1b2825', moss: '#4b7b44', glow: '#2dd4bf' };

    ctx.fillStyle = pal.base;
    ctx.fillRect(0, 0, 256, 256);

    // Chiseled painterly stone slabs
    for (let r = 0; r < 4; r++) {
      for (let col = 0; col < 4; col++) {
        const bx = col * 64 + (r % 2) * 18 - 10;
        const by = r * 64;
        ctx.fillStyle = (r + col) % 2 === 0 ? pal.base : pal.hi;
        ctx.fillRect(bx + 2, by + 2, 60, 60);
        ctx.strokeStyle = pal.crack;
        ctx.lineWidth = 2.4;
        ctx.strokeRect(bx + 2, by + 2, 60, 60);
      }
    }

    // Inked fracture lines across stone
    ctx.strokeStyle = pal.crack;
    ctx.lineWidth = 2.2;
    for (let k = 0; k < 10; k++) {
      const sx = (k * 67) % 240;
      const sy = (k * 93) % 240;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + 18, sy + 11);
      ctx.lineTo(sx + 32, sy + 6);
      ctx.lineTo(sx + 44, sy + 22);
      ctx.stroke();
    }

    // Organic emerald moss patches (or ember cracks for Forge!)
    ctx.fillStyle = pal.moss;
    ctx.globalAlpha = 0.65;
    for (let m = 0; m < 12; m++) {
      const mx = (m * 83 + 22) % 236;
      const my = (m * 59 + 14) % 236;
      ctx.beginPath();
      ctx.ellipse(mx, my, 16 + (m % 3) * 8, 8 + (m % 2) * 6, (m % 5) * 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedStoneTextures.set(variant, tex);
  return tex;
}
