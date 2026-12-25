import { DYE_MAP, GEAR_MAP, type DyeId, type GearSlot } from './armory';
import type { Enemy, ScarfNode, SkillId } from './types';

export interface HeroRenderParams {
  x: number;
  y: number;
  aimAngle: number;
  walkCycle: number;
  moving: boolean;
  time: number;
  equipped: Record<GearSlot, string>;
  dye: DyeId;
  weaponTier: number;
  attackSwingTimer: number;
  attackSwingDir: number;
  parryTimer: number;
  parryRiposteTimer: number;
  hurtFlash: number;
  invulnTimer: number;
  dashTimer: number;
  solarBladesTimer: number;
  solarBladesAngle: number;
  solarBladeCount: number;
  scarf?: ScarfNode[];
  scarfB?: ScarfNode[];
  scale?: number;
  isClone?: boolean;
  alpha?: number;
}

/**
 * Draws the luminous dual Verlet astral scarf ribbons dissolving into glowing stardust motes
 * (directly inspired by the dark-fantasy reference artwork).
 */
export function drawLuminousScarf(
  ctx: CanvasRenderingContext2D,
  nodes: ScarfNode[],
  colStart: string,
  colEnd: string,
  time: number,
  alpha = 1
): void {
  if (!nodes || nodes.length < 2) return;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let i = nodes.length - 1; i >= 1; i--) {
    const n0 = nodes[i - 1];
    const n1 = nodes[i];
    const frac = i / (nodes.length - 1);
    const width = Math.max(0.8, 3.8 * (1 - frac * 0.72));
    // Soft outer astral glow
    ctx.strokeStyle = frac < 0.5 ? colStart : colEnd;
    ctx.globalAlpha = alpha * (1 - frac * 0.65) * 0.38;
    ctx.lineWidth = width + 3.2;
    ctx.beginPath();
    ctx.moveTo(n0.x, n0.y);
    ctx.lineTo(n1.x, n1.y);
    ctx.stroke();

    // Inner bright silk ribbon
    ctx.globalAlpha = alpha * (1 - frac * 0.55);
    ctx.strokeStyle = frac < 0.45 ? '#e0faff' : frac < 0.75 ? colStart : colEnd;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(n0.x, n0.y);
    ctx.lineTo(n1.x, n1.y);
    ctx.stroke();

    // Dissolving stardust sparks near tail end
    if (i >= nodes.length - 4) {
      const sparkX = n1.x + Math.sin(time * 7 + i * 2.1) * 3;
      const sparkY = n1.y + Math.cos(time * 6 + i * 1.7) * 2.5;
      ctx.fillStyle = i % 2 === 0 ? colEnd : '#ffffff';
      ctx.globalAlpha = alpha * (1 - frac * 0.5);
      ctx.beginPath();
      ctx.arc(sparkX, sparkY, 0.9, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

/**
 * Full-HD Illustrated Dark-Fantasy Hero Renderer.
 * Used BOTH live on the 1280x720 battlefield AND at heroic close-up scale inside the Custom Armoury UI!
 */
export function drawHeroIllustrated(ctx: CanvasRenderingContext2D, h: HeroRenderParams): void {
  const sc = h.scale ?? 1;
  const dye = DYE_MAP[h.dye] ?? DYE_MAP.astral_cyan;
  const wpn = GEAR_MAP[h.equipped.weapon];
  const hlm = GEAR_MAP[h.equipped.helm];
  const arm = GEAR_MAP[h.equipped.armor];
  const clk = GEAR_MAP[h.equipped.cloak];

  const bob = h.moving ? Math.abs(Math.sin(h.walkCycle)) * 1.8 : Math.sin(h.time * 3.0) * 0.55;
  const stride = h.moving ? Math.sin(h.walkCycle) * 3.2 : 0;
  const facingLeft = Math.cos(h.aimAngle) < 0;
  const flip = facingLeft ? -1 : 1;

  const blinkSkip = !h.isClone && h.invulnTimer > 0 && Math.floor(h.time * 24) % 2 === 0 && h.dashTimer <= 0;

  ctx.save();
  ctx.globalAlpha = h.alpha ?? (h.isClone ? 0.78 : 1);

  // Soft painterly ground contact shadow
  ctx.fillStyle = h.isClone ? 'rgba(56, 232, 255, 0.28)' : 'rgba(4, 7, 14, 0.52)';
  ctx.beginPath();
  ctx.ellipse(h.x, h.y + 8.5 * sc, 9.5 * sc, 3.8 * sc, 0, 0, Math.PI * 2);
  ctx.fill();

  // Flowing Twin Astral Scarves (world-space trails when provided)
  if (h.scarf && h.scarf.length > 1) {
    drawLuminousScarf(ctx, h.scarf, h.isClone ? '#fde047' : dye.scarfA, h.isClone ? '#38e8ff' : dye.scarfB, h.time, (h.alpha ?? 1) * 0.95);
  }
  if (h.scarfB && h.scarfB.length > 1) {
    drawLuminousScarf(ctx, h.scarfB, h.isClone ? '#67e8f9' : dye.scarfB, dye.scarfA, h.time + 1.4, (h.alpha ?? 1) * 0.75);
  }

  if (!blinkSkip) {
    ctx.save();
    ctx.translate(h.x, h.y - bob * sc);
    ctx.scale(sc, sc);

    // Parry Riposte glowing golden aura
    if (h.parryRiposteTimer > 0 && !h.isClone) {
      ctx.save();
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 1.4;
      ctx.globalAlpha = 0.65 + Math.sin(h.time * 16) * 0.25;
      ctx.beginPath();
      ctx.arc(0, 0, 14, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // ---- 1. CUSTOM CLOAK / MANTLE ----
    ctx.save();
    ctx.scale(flip, 1);
    const cloakPrimary = h.isClone ? '#0e2d40' : clk?.primaryColor ?? '#1b2434';
    const cloakTrim = h.isClone ? '#38e8ff' : clk?.trimColor ?? '#c9963b';
    const cloakStyle = clk?.style ?? 'tattered';
    const sway = Math.sin(h.time * 5.2 + (h.moving ? 2 : 0)) * 2.2;

    if (cloakStyle === 'seraph_wings') {
      // Mythic luminous starlight wing-ribbons behind shoulders!
      for (const side of [-1, 1]) {
        const g = ctx.createLinearGradient(0, -6, side * 15, 7);
        g.addColorStop(0, dye.scarfA);
        g.addColorStop(1, 'rgba(56,232,255,0)');
        ctx.fillStyle = g;
        ctx.globalAlpha = 0.65;
        ctx.beginPath();
        ctx.moveTo(0, -5);
        ctx.quadraticCurveTo(side * 12, -10 + sway * 0.5, side * 16, 2 + sway);
        ctx.quadraticCurveTo(side * 8, 5, 0, 3);
        ctx.closePath();
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    ctx.fillStyle = cloakPrimary;
    ctx.strokeStyle = '#070b12';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(-4, -5);
    ctx.lineTo(4, -5);
    if (cloakStyle === 'twin_tail') {
      ctx.lineTo(6, 7 + sway * 0.4);
      ctx.lineTo(2, 4);
      ctx.lineTo(-1, 9 + sway * 0.6);
      ctx.lineTo(-6, 5);
      ctx.lineTo(-9, 8 + sway * 0.5);
    } else if (cloakStyle === 'royal_cape') {
      ctx.quadraticCurveTo(8, 2, 7.5, 9 + sway * 0.3);
      ctx.lineTo(-8.5, 9 + sway * 0.4);
      ctx.quadraticCurveTo(-9, 1, -4, -5);
    } else {
      // Classic tattered wind-whipped horizon mantle
      ctx.lineTo(6, 5 + sway * 0.3);
      ctx.lineTo(3, 8 + sway * 0.4);
      ctx.lineTo(-1, 6);
      ctx.lineTo(-5, 9 + sway * 0.5);
      ctx.lineTo(-9, 5 + sway * 0.4);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Cloak trim filigree
    ctx.strokeStyle = cloakTrim;
    ctx.lineWidth = 0.9;
    ctx.globalAlpha = 0.7;
    ctx.beginPath();
    ctx.moveTo(-5.5, 6 + sway * 0.35);
    ctx.lineTo(4.5, 6 + sway * 0.3);
    ctx.stroke();
    ctx.globalAlpha = 1;

    // ---- 2. BOOTS & LEGS ----
    ctx.fillStyle = '#0f1726';
    ctx.strokeStyle = '#05080f';
    ctx.lineWidth = 0.9;
    // Back leg
    ctx.beginPath();
    ctx.roundRect(-3.8 - stride * 0.6, 3.2, 3.2, 5.8, 1);
    ctx.fill();
    ctx.stroke();
    // Front leg
    ctx.beginPath();
    ctx.roundRect(0.6 + stride * 0.6, 3.2, 3.2, 5.8, 1);
    ctx.fill();
    ctx.stroke();
    // Boot metallic knee-cuff
    ctx.fillStyle = arm?.trimColor ?? '#c9963b';
    ctx.fillRect(-3.5 - stride * 0.6, 5.2, 2.6, 1.1);
    ctx.fillRect(0.9 + stride * 0.6, 5.2, 2.6, 1.1);

    // ---- 3. CUSTOM ARMOR CUIRASS & PAULDRONS ----
    const armorCol = h.isClone ? '#133b52' : arm?.primaryColor ?? '#232e42';
    const armorTrim = h.isClone ? '#67e8f9' : arm?.trimColor ?? '#b48234';
    const armorStyle = arm?.style ?? 'brigandine';

    // Torso silhouette
    ctx.fillStyle = armorCol;
    ctx.strokeStyle = '#070b12';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(-5.2, -5.2);
    ctx.lineTo(5.2, -5.2);
    ctx.lineTo(4.2, 4.2);
    ctx.lineTo(-4.2, 4.2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Engraved chest plates & belt sash
    if (armorStyle === 'heavy_plate' || armorStyle === 'sovereign_plate') {
      ctx.fillStyle = armorTrim;
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.moveTo(-3.4, -4.4);
      ctx.lineTo(3.4, -4.4);
      ctx.lineTo(0, 1.8);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 1;
      // Glowing chest core rune
      ctx.fillStyle = dye.trimGlow;
      ctx.beginPath();
      ctx.arc(0, -1.8, 1.3, 0, Math.PI * 2);
      ctx.fill();
    } else if (armorStyle === 'drake_mail') {
      ctx.strokeStyle = armorTrim;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(-3.6, -3);
      ctx.lineTo(0, -1);
      ctx.lineTo(3.6, -3);
      ctx.moveTo(-3.2, 0.2);
      ctx.lineTo(0, 2);
      ctx.lineTo(3.2, 0.2);
      ctx.stroke();
    } else {
      // Crossed leather bandolier + antique gold buckle
      ctx.strokeStyle = armorTrim;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-4, -4.5);
      ctx.lineTo(3.6, 2.8);
      ctx.stroke();
    }
    // Waist belt
    ctx.fillStyle = '#0c121e';
    ctx.fillRect(-4.4, 2.2, 8.8, 2);
    ctx.fillStyle = armorTrim;
    ctx.fillRect(-1.4, 2.2, 2.8, 2);

    // Layered shoulder pauldrons
    const pauldronR = armorStyle === 'heavy_plate' || armorStyle === 'sovereign_plate' ? 3.5 : 2.7;
    for (const sx of [-5.2, 5.2]) {
      ctx.fillStyle = armorCol;
      ctx.strokeStyle = '#070b12';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(sx, -4.2, pauldronR, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = armorTrim;
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.arc(sx, -4.2, pauldronR - 0.8, -Math.PI * 0.8, 0.2);
      ctx.stroke();
    }

    // Neck scarf wrap glowing softly
    ctx.fillStyle = h.isClone ? '#fde047' : dye.scarfA;
    ctx.strokeStyle = '#070b12';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.roundRect(-4.5, -6.5, 9, 2.6, 1.3);
    ctx.fill();
    ctx.stroke();

    // ---- 4. CUSTOM HELM / HEADGEAR ----
    const helmCol = h.isClone ? '#163d54' : hlm?.primaryColor ?? '#1e293b';
    const helmTrim = h.isClone ? '#fde047' : hlm?.trimColor ?? '#c9963b';
    const helmStyle = hlm?.style ?? 'hood';

    if (helmStyle === 'halo_crown') {
      // Mythic Archon rotating astrolabe clockwork halo behind head!
      ctx.save();
      ctx.translate(0, -10.5);
      ctx.strokeStyle = '#f5b942';
      ctx.lineWidth = 1;
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.arc(0, 0, 7.6, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = 0; i < 8; i++) {
        const a = h.time * 1.1 + (i / 8) * Math.PI * 2;
        ctx.fillStyle = i % 2 === 0 ? '#fde047' : '#38e8ff';
        ctx.fillRect(Math.cos(a) * 7.6 - 0.6, Math.sin(a) * 7.6 - 0.6, 1.2, 1.2);
      }
      ctx.restore();
    }

    // Head base
    ctx.fillStyle = helmCol;
    ctx.strokeStyle = '#070b12';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(0, -9.8, 4.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    if (helmStyle === 'hood') {
      // Pointed assassin/warden cowl overhanging face shadow
      ctx.fillStyle = helmCol;
      ctx.beginPath();
      ctx.moveTo(-5.2, -7.2);
      ctx.quadraticCurveTo(-5.5, -14.8, 0.5, -15.6);
      ctx.quadraticCurveTo(5.6, -14.2, 5.2, -7.2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Deep shadow under hood
      ctx.fillStyle = '#050810';
      ctx.beginPath();
      ctx.ellipse(0.8, -9.6, 3.1, 2.7, 0, 0, Math.PI * 2);
      ctx.fill();
      // Glowing astral eyes
      ctx.fillStyle = dye.trimGlow;
      ctx.fillRect(0.2, -10.3, 1.5, 1.1);
      ctx.fillRect(2.3, -10.3, 1.3, 1.1);
    } else if (helmStyle === 'visor') {
      // Sleek knight winged visor
      ctx.fillStyle = '#0a0f18';
      ctx.fillRect(-1.2, -10.7, 5.2, 1.9);
      ctx.fillStyle = '#60f3ff';
      ctx.fillRect(-0.5, -10.3, 4.1, 1.1);
      // Winged crest
      ctx.strokeStyle = helmTrim;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-3.5, -11.5);
      ctx.lineTo(-7.5, -14.5);
      ctx.moveTo(0, -14.5);
      ctx.lineTo(-2.5, -17.2);
      ctx.stroke();
    } else if (helmStyle === 'horned_crown') {
      // Emberlord curved iron horns + glowing visor
      ctx.fillStyle = '#0a0707';
      ctx.fillRect(-1, -10.6, 5, 1.8);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(0, -10.3, 3.6, 1.1);
      ctx.strokeStyle = helmTrim;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-3.5, -12.2);
      ctx.quadraticCurveTo(-7.2, -15.5, -4.5, -18.5);
      ctx.moveTo(2.5, -12.5);
      ctx.quadraticCurveTo(6.2, -15.5, 4.2, -18.2);
      ctx.stroke();
    } else {
      // Halo crown gilded diadem + glowing eyes
      ctx.strokeStyle = helmTrim;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(-4.4, -11.8);
      ctx.lineTo(0, -15.2);
      ctx.lineTo(4.4, -11.8);
      ctx.stroke();
      ctx.fillStyle = '#060a14';
      ctx.fillRect(-0.8, -10.5, 4.8, 1.7);
      ctx.fillStyle = '#38e8ff';
      ctx.fillRect(0.2, -10.2, 3.4, 1.1);
    }

    // Hurt flash white highlight overlay
    if (h.hurtFlash > 0.25) {
      ctx.fillStyle = 'rgba(255,255,255,0.6)';
      ctx.beginPath();
      ctx.arc(0, -4, 9, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore(); // End flip

    // ---- 5. ARTICULATED CUSTOM WEAPON WITH LIVE ENERGY LIGHTNING! ----
    ctx.save();
    const swingProgress = h.attackSwingTimer > 0 ? 1 - h.attackSwingTimer / 0.22 : 0;
    const swingOffset =
      h.attackSwingTimer > 0 ? h.attackSwingDir * (-1.35 + swingProgress * 2.75) : Math.sin(h.time * 2.8) * 0.05;
    const parryOffset = h.parryTimer > 0 ? -Math.PI * 0.35 * flip : 0;
    ctx.translate(0, -1.5);
    ctx.rotate(h.aimAngle + swingOffset + parryOffset);

    const wStyle = wpn?.style ?? 'katana';
    const baseLen = wStyle === 'odachi' ? 22 : wStyle === 'greatblade' ? 19 : wStyle === 'astral_glaive' ? 23 : 17.5;
    const bladeLen = baseLen + Math.min(4, (h.weaponTier - 1) * 1.1);
    const bladeCol = h.parryRiposteTimer > 0 ? '#fde047' : wpn?.energyColor ?? dye.bladeGlow;
    const bladeMetal = wpn?.primaryColor ?? '#cbd5e1';
    const guardCol = wpn?.trimColor ?? '#f5b942';

    // Outer radiant sword aura
    ctx.strokeStyle = bladeCol;
    ctx.globalAlpha = 0.45;
    ctx.lineWidth = wStyle === 'greatblade' ? 6.5 : 4.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(7, 0);
    ctx.lineTo(7 + bladeLen, wStyle === 'katana' || wStyle === 'odachi' ? -1.4 : 0);
    ctx.stroke();
    ctx.globalAlpha = 1;

    // Pommel & grip
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(1, -1.2, 5.5, 2.4);
    // Guard (Tsuba / Crossguard)
    ctx.fillStyle = guardCol;
    ctx.strokeStyle = '#070b12';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.roundRect(5.8, -4.2, 2.2, 8.4, 0.8);
    ctx.fill();
    ctx.stroke();

    // Blade steel body
    ctx.fillStyle = bladeMetal;
    ctx.strokeStyle = '#070b12';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    if (wStyle === 'greatblade') {
      ctx.moveTo(8, -2.8);
      ctx.lineTo(8 + bladeLen - 3, -3.2);
      ctx.lineTo(8 + bladeLen + 1.5, 0);
      ctx.lineTo(8 + bladeLen - 3, 3.2);
      ctx.lineTo(8, 2.8);
    } else if (wStyle === 'astral_glaive') {
      ctx.moveTo(8, -1.6);
      ctx.lineTo(8 + bladeLen * 0.65, -2.5);
      ctx.lineTo(8 + bladeLen + 2, -0.8);
      ctx.lineTo(8 + bladeLen * 0.72, 2.2);
      ctx.lineTo(8, 1.5);
    } else {
      // Sleek curved katana / odachi profile matching reference image!
      ctx.moveTo(8, -1.6);
      ctx.quadraticCurveTo(8 + bladeLen * 0.55, -2.2, 8 + bladeLen + 1, -1.5);
      ctx.quadraticCurveTo(8 + bladeLen * 0.65, 1.4, 8, 1.4);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Glowing rune edge & crackling lightning arcs along blade!
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(8.5, -0.3);
    ctx.lineTo(8 + bladeLen - 1, -0.9);
    ctx.stroke();

    ctx.strokeStyle = bladeCol;
    ctx.lineWidth = 0.95;
    ctx.beginPath();
    ctx.moveTo(9, 0);
    for (let s = 1; s <= 4; s++) {
      const bx = 9 + (s / 4) * (bladeLen - 2);
      const by = Math.sin(h.time * 32 + s * 2.7) * 2.4;
      ctx.lineTo(bx, by);
    }
    ctx.stroke();
    ctx.restore(); // End weapon

    // ---- 6. PARRY RUNECIRCLE BARRIER ----
    if (h.parryTimer > 0) {
      ctx.save();
      ctx.strokeStyle = '#fde047';
      ctx.fillStyle = 'rgba(253, 224, 71, 0.14)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = h.time * 5 + (i / 6) * Math.PI * 2;
        const px = Math.cos(a) * 17;
        const py = Math.sin(a) * 17;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // ---- 7. ORBITING SOLAR BLADES ----
    if (h.solarBladesTimer > 0) {
      const bladeR = 30;
      for (let i = 0; i < h.solarBladeCount; i++) {
        const a = h.solarBladesAngle + (i / h.solarBladeCount) * Math.PI * 2;
        const bx = Math.cos(a) * bladeR;
        const by = Math.sin(a) * bladeR;
        ctx.save();
        ctx.translate(bx, by);
        ctx.rotate(a + Math.PI * 0.5);
        ctx.fillStyle = '#f97316';
        ctx.beginPath();
        ctx.moveTo(-6, 0);
        ctx.lineTo(0, -2.6);
        ctx.lineTo(7, 0);
        ctx.lineTo(0, 2.6);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#fffbeb';
        ctx.fillRect(-3, -0.7, 7, 1.4);
        ctx.restore();
      }
    }

    ctx.restore(); // End character transform
  }
  ctx.restore();
}

/**
 * Full-HD Illustrated Dark-Fantasy Enemy & Boss Artist (NO pixel sprites!).
 */
export function drawEnemyIllustrated(ctx: CanvasRenderingContext2D, e: Enemy, time: number): void {
  const bob = Math.sin(e.animTimer) * (e.isBoss ? 1.8 : 1.3);
  const flip = e.facingLeft ? -1 : 1;

  // Painterly shadow
  ctx.fillStyle = 'rgba(4, 7, 14, 0.48)';
  ctx.beginPath();
  ctx.ellipse(e.x, e.y + e.r * 0.72, e.r * 1.05, e.r * 0.42, 0, 0, Math.PI * 2);
  ctx.fill();

  // Boss / Elite Ground Halo Rings
  if (e.isBoss) {
    const col = e.kind === 'boss_pyroclast' ? '#fb923c' : e.kind === 'boss_aeternus' ? '#f5b942' : '#2dd4bf';
    ctx.save();
    ctx.strokeStyle = e.phase === 3 ? '#f43f5e' : e.phase === 2 ? '#fde047' : col;
    ctx.lineWidth = e.phase === 3 ? 2.4 : 1.7;
    ctx.globalAlpha = 0.65;
    ctx.beginPath();
    ctx.arc(e.x, e.y + 4, e.r + 9, time * 1.2, time * 1.2 + Math.PI * 1.55);
    ctx.stroke();
    if (e.phase >= 2) {
      ctx.strokeStyle = '#f5b942';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.arc(e.x, e.y + 4, e.r + 14, -time * 1.8, -time * 1.8 + Math.PI * 1.3);
      ctx.stroke();
    }
    ctx.restore();
  } else if (e.isElite) {
    ctx.save();
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 1.4;
    ctx.globalAlpha = 0.75;
    ctx.beginPath();
    ctx.arc(e.x, e.y + 3, e.r + 3.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  ctx.save();
  ctx.translate(e.x, e.y - bob);
  if (e.isElite && !e.isBoss) ctx.scale(1.2, 1.2);

  if (e.isBoss) {
    drawBossFigure(ctx, e, time, flip);
  } else {
    drawMobFigure(ctx, e, time, flip);
  }

  // Hit flash
  if (e.hurtFlash > 0.25) {
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.beginPath();
    ctx.arc(0, -2, e.r * 0.95, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Aegis Templar directional Energy Shield Barrier!
  if (e.kind === 'aegis_knight' && e.shieldAngle !== undefined && e.status.freeze <= 0 && e.status.stun <= 0 && e.staggerTimer <= 0) {
    ctx.save();
    ctx.strokeStyle = '#38e8ff';
    ctx.lineWidth = 3.2;
    ctx.globalAlpha = 0.88;
    ctx.beginPath();
    ctx.arc(e.x, e.y, e.r + 5, e.shieldAngle - 0.98, e.shieldAngle + 0.98);
    ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(e.x, e.y, e.r + 5.5, e.shieldAngle - 0.78, e.shieldAngle + 0.78);
    ctx.stroke();
    ctx.restore();
  }

  // Frozen crystal prism overlay
  if (e.status.freeze > 0) {
    ctx.save();
    ctx.fillStyle = 'rgba(125, 211, 252, 0.36)';
    ctx.strokeStyle = '#e0f2fe';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(e.x, e.y - e.r - 5);
    ctx.lineTo(e.x + e.r + 2, e.y - 2);
    ctx.lineTo(e.x + e.r * 0.7, e.y + e.r + 2);
    ctx.lineTo(e.x - e.r * 0.7, e.y + e.r + 2);
    ctx.lineTo(e.x - e.r - 2, e.y - 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Delayed Samurai Judgment Slash reticle!
  if (e.judgmentTimer > 0) {
    ctx.save();
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 1.5;
    const s = 9 + e.judgmentTimer * 14;
    ctx.beginPath();
    ctx.moveTo(e.x - s, e.y - s);
    ctx.lineTo(e.x + s, e.y + s);
    ctx.moveTo(e.x + s, e.y - s);
    ctx.lineTo(e.x - s, e.y + s);
    ctx.stroke();
    ctx.restore();
  }

  // Stunned / Poise Break orbiting stars
  if (e.status.stun > 0 || e.staggerTimer > 0) {
    ctx.fillStyle = e.staggerTimer > 0 ? '#fde047' : '#f8fafc';
    const cnt = e.staggerTimer > 0 ? 4 : 3;
    for (let k = 0; k < cnt; k++) {
      const a = time * 9 + (k * Math.PI * 2) / cnt;
      ctx.beginPath();
      ctx.arc(e.x + Math.cos(a) * (e.r * 0.7 + 4), e.y - e.r - 7 + Math.sin(a) * 2.5, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Non-boss HP bar + Poise bar
  if (!e.isBoss && (e.hp < e.maxHp || e.isElite || e.maxPoise > 0)) {
    const bw = e.isElite ? 24 : 18;
    const bx = e.x - bw / 2;
    const by = e.y - e.r - 11;
    ctx.fillStyle = 'rgba(7, 11, 20, 0.88)';
    ctx.beginPath();
    ctx.roundRect(bx - 1, by - 1, bw + 2, e.maxPoise > 0 ? 6.5 : 4.2, 1.5);
    ctx.fill();
    ctx.fillStyle = e.isElite ? '#f59e0b' : '#ef4444';
    ctx.fillRect(bx, by, Math.max(1, bw * (e.hp / e.maxHp)), 2.2);
    if (e.maxPoise > 0) {
      ctx.fillStyle = e.staggerTimer > 0 ? '#fde047' : '#38bdf8';
      ctx.fillRect(bx, by + 3.1, Math.max(0, bw * (e.poise / e.maxPoise)), 1.6);
    }
  }
}

function drawMobFigure(ctx: CanvasRenderingContext2D, e: Enemy, time: number, flip: number): void {
  ctx.save();
  ctx.scale(flip, 1);
  ctx.strokeStyle = '#070b12';
  ctx.lineWidth = 1.1;

  switch (e.kind) {
    case 'wisp': {
      // Luminous Astral Lantern Spirit with orbiting brass halo
      ctx.save();
      ctx.strokeStyle = 'rgba(245, 185, 66, 0.72)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(0, -3, 9.5, 4.2, Math.sin(time * 3) * 0.25, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      const g = ctx.createRadialGradient(-1, -5, 1, 0, -2, 10.5);
      g.addColorStop(0, '#f0f9ff');
      g.addColorStop(0.45, '#38e8ff');
      g.addColorStop(0.85, '#0e7490');
      g.addColorStop(1, '#082f49');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(0, -12.5);
      ctx.bezierCurveTo(9, -7, 8, 2, 5.5, 6.5);
      ctx.lineTo(2, 4.5);
      ctx.lineTo(0, 8.5);
      ctx.lineTo(-2, 4.5);
      ctx.lineTo(-5.5, 6.5);
      ctx.bezierCurveTo(-8, 2, -9, -7, 0, -12.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Ornate gold lantern cap + glowing eye slit
      ctx.fillStyle = '#f5b942';
      ctx.beginPath();
      ctx.arc(0, -11, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#060a14';
      ctx.beginPath();
      ctx.ellipse(1.4, -3.5, 2.8, 2.1, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(1.8, -3.5, 1.25, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'stalker': {
      // Lean Hooded Rift Assassin with crimson shoulder mantle & twin glowing blades
      const robe = ctx.createLinearGradient(0, -12, 0, 8);
      robe.addColorStop(0, '#273549');
      robe.addColorStop(1, '#0f172a');
      ctx.fillStyle = robe;
      ctx.beginPath();
      ctx.moveTo(-7, 8);
      ctx.lineTo(-5.5, -5);
      ctx.lineTo(-4, -10.5);
      ctx.lineTo(1, -13);
      ctx.lineTo(6, -9);
      ctx.lineTo(6.5, 8);
      ctx.lineTo(1, 5.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Crimson cowl sash & glowing assassin visor
      ctx.fillStyle = '#9f1239';
      ctx.beginPath();
      ctx.roundRect(-5.5, -5.5, 11, 3, 1);
      ctx.fill();
      ctx.fillStyle = '#070b14';
      ctx.beginPath();
      ctx.ellipse(1.5, -8, 3.2, 2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fb7185';
      ctx.fillRect(0.4, -8.5, 3.6, 1.3);

      // Twin curved cyan rift daggers with edge glint
      ctx.strokeStyle = '#38e8ff';
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.moveTo(4.5, -1);
      ctx.quadraticCurveTo(9, -3, 12.5, -5.5);
      ctx.moveTo(-4.5, 0);
      ctx.quadraticCurveTo(-8.5, 2, -11, 4.5);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 0.7;
      ctx.stroke();
      break;
    }
    case 'juggernaut': {
      // Heavy Engraved Iron Golem Knight with furnace core
      const steel = ctx.createLinearGradient(-10, -11, 10, 9);
      steel.addColorStop(0, '#64748b');
      steel.addColorStop(0.5, '#334155');
      steel.addColorStop(1, '#1e293b');
      ctx.fillStyle = steel;
      ctx.beginPath();
      ctx.roundRect(-10, -10.5, 20, 18.5, 4);
      ctx.fill();
      ctx.stroke();

      // Fluted pauldrons + gold trim
      ctx.fillStyle = '#475569';
      ctx.beginPath();
      ctx.arc(-9.5, -5.5, 4.8, 0, Math.PI * 2);
      ctx.arc(9.5, -5.5, 4.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#f5b942';
      ctx.lineWidth = 1;
      ctx.strokeRect(-7, -8.5, 14, 13);

      // Molten furnace eye & chest grate
      ctx.fillStyle = '#fb923c';
      ctx.fillRect(-4.5, -7, 9, 2.2);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(-3.5, -1.5, 7, 3.2);
      break;
    }
    case 'aegis_knight': {
      // Ornate Gold-Steel Templar with Plumed Crest & Runic Cuirass
      const plate = ctx.createLinearGradient(-8, -10, 8, 8);
      plate.addColorStop(0, '#475569');
      plate.addColorStop(0.55, '#1e293b');
      plate.addColorStop(1, '#0f172a');
      ctx.fillStyle = plate;
      ctx.beginPath();
      ctx.roundRect(-7.5, -9, 15, 16.5, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#f5b942';
      ctx.fillRect(-6, -8, 12, 2.5);
      ctx.fillRect(-1.5, -8, 3, 13);

      // Plumed knight helm
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.moveTo(-2, -15);
      ctx.quadraticCurveTo(-8, -16, -9, -11);
      ctx.lineTo(-2, -11);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#64748b';
      ctx.beginPath();
      ctx.arc(0, -10.8, 4.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#38e8ff';
      ctx.fillRect(-1.2, -11.4, 5, 1.6);
      break;
    }
    case 'hex_weaver': {
      // Ornate Hooded Rift Cantor with gold-trimmed mantle, arcane shoulder cowl & glowing emerald scepter
      const cloak = ctx.createLinearGradient(0, -14, 0, 9);
      cloak.addColorStop(0, '#134e4a');
      cloak.addColorStop(0.55, '#0f3133');
      cloak.addColorStop(1, '#06181c');
      ctx.fillStyle = cloak;
      ctx.beginPath();
      ctx.moveTo(0, -14);
      ctx.bezierCurveTo(6.5, -10, 8.5, 0, 8, 8.5);
      ctx.lineTo(3, 6.5);
      ctx.lineTo(0, 9);
      ctx.lineTo(-3, 6.5);
      ctx.lineTo(-8, 8.5);
      ctx.bezierCurveTo(-8.5, 0, -6.5, -10, 0, -14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Gold embroidered mantle trim & glowing emerald sigil on chest
      ctx.strokeStyle = '#f5b942';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(-5.5, -3);
      ctx.quadraticCurveTo(0, 1, 5.5, -3);
      ctx.stroke();
      ctx.fillStyle = '#34d399';
      ctx.beginPath();
      ctx.arc(0, 1.5, 1.8, 0, Math.PI * 2);
      ctx.fill();

      // Deep cowl shadow & crimson eyes
      ctx.fillStyle = '#050911';
      ctx.beginPath();
      ctx.ellipse(0.6, -8.5, 3.2, 2.4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fb7185';
      ctx.fillRect(-1.2, -9, 1.5, 1.3);
      ctx.fillRect(1.3, -9, 1.5, 1.3);

      // Ornate gold-wood healing staff with orbiting emerald orb
      ctx.strokeStyle = '#f5b942';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(7.5, 7.5);
      ctx.lineTo(8.5, -10);
      ctx.stroke();
      const orbY = -12 + Math.sin(time * 6) * 1.3;
      const orbG = ctx.createRadialGradient(8.5, orbY, 0.5, 8.5, orbY, 4.4);
      orbG.addColorStop(0, '#ecfdf5');
      orbG.addColorStop(0.5, '#34d399');
      orbG.addColorStop(1, 'rgba(52, 211, 153, 0)');
      ctx.fillStyle = orbG;
      ctx.beginPath();
      ctx.arc(8.5, orbY, 4.4, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'laser_obelisk': {
      // Floating Golden-Obsidian Astral Prism Monolith with orbiting rune shards
      const ob = ctx.createLinearGradient(-7, -15, 7, 11);
      ob.addColorStop(0, '#334155');
      ob.addColorStop(0.5, '#1e293b');
      ob.addColorStop(1, '#090f1c');
      ctx.fillStyle = ob;
      ctx.beginPath();
      ctx.moveTo(0, -16);
      ctx.lineTo(7.5, -2);
      ctx.lineTo(0, 11.5);
      ctx.lineTo(-7.5, -2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#f5b942';
      ctx.lineWidth = 1.3;
      ctx.stroke();

      // Glowing crimson targeting eye
      const eyeG = ctx.createRadialGradient(0, -2, 0.6, 0, -2, 4.5);
      eyeG.addColorStop(0, '#ffffff');
      eyeG.addColorStop(0.45, (e.laserFire ?? 0) > 0 ? '#fde047' : '#f43f5e');
      eyeG.addColorStop(1, 'rgba(244, 63, 94, 0)');
      ctx.fillStyle = eyeG;
      ctx.beginPath();
      ctx.arc(0, -2, 4.5, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'pyro': {
      ctx.fillStyle = '#7c2d12';
      ctx.beginPath();
      ctx.moveTo(0, -12);
      ctx.lineTo(7, 7);
      ctx.lineTo(-7, 7);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fb923c';
      ctx.beginPath();
      ctx.arc(0, -9, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(-1.5, -9.5, 3, 1.5);
      break;
    }
    case 'frost': {
      ctx.fillStyle = '#0369a1';
      ctx.beginPath();
      ctx.moveTo(0, -13);
      ctx.lineTo(7.5, -2);
      ctx.lineTo(4, 8);
      ctx.lineTo(-4, 8);
      ctx.lineTo(-7.5, -2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#e0f2fe';
      ctx.beginPath();
      ctx.arc(0, -4, 3, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'bomber': {
      const pulse = 1 + Math.sin(time * 14) * 0.08;
      ctx.scale(pulse, pulse);
      ctx.fillStyle = '#7f1d1d';
      ctx.beginPath();
      ctx.arc(0, -1, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.arc(0, -1, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(0, -10, 2, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    default: {
      // Chrono Sentinel — spinning golden brass clockwork turret
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.arc(0, -2, 8.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#f5b942';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, -2, 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#38e8ff';
      ctx.beginPath();
      ctx.arc(0, -2, 3, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
  }
  ctx.restore();
}

function drawBossFigure(ctx: CanvasRenderingContext2D, e: Enemy, time: number, flip: number): void {
  ctx.save();
  ctx.scale(flip, 1);
  ctx.strokeStyle = '#060a12';
  ctx.lineWidth = 1.4;

  if (e.kind === 'boss_verdant') {
    // VERDANT COLOSSUS (matches Act I artwork: mossy stone giant + orbiting cyan rune rings!)
    ctx.fillStyle = '#264540';
    ctx.beginPath();
    ctx.roundRect(-16, -18, 32, 30, 7);
    ctx.fill();
    ctx.stroke();
    // Mossy shoulders
    ctx.fillStyle = '#366357';
    ctx.beginPath();
    ctx.arc(-16, -12, 8.5, 0, Math.PI * 2);
    ctx.arc(16, -12, 8.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Stone head + glowing cyan eyes
    ctx.fillStyle = '#2d4f49';
    ctx.beginPath();
    ctx.roundRect(-8, -26, 16, 12, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#5eead4';
    ctx.fillRect(-4.5, -21, 3.2, 2.2);
    ctx.fillRect(1.5, -21, 3.2, 2.2);
    // Orbiting cyan rune rings around arms
    ctx.strokeStyle = '#38e8ff';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(-16, -8, 10, 4, time * 1.4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(16, -8, 10, 4, -time * 1.4, 0, Math.PI * 2);
    ctx.stroke();
  } else if (e.kind === 'boss_pyroclast') {
    // PYROCLAST (matches Act II artwork: blazing flame-crowned obsidian sovereign + lava greatsword!)
    // Flame cape
    const fg = ctx.createRadialGradient(0, -10, 4, 0, -10, 25);
    fg.addColorStop(0, 'rgba(253, 224, 71, 0.75)');
    fg.addColorStop(0.55, 'rgba(249, 115, 22, 0.5)');
    fg.addColorStop(1, 'rgba(249, 115, 22, 0)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.arc(0, -10, 25, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#261412';
    ctx.beginPath();
    ctx.roundRect(-14, -17, 28, 28, 5);
    ctx.fill();
    ctx.stroke();
    // Molten chest cracks
    ctx.strokeStyle = '#fb923c';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-7, -12);
    ctx.lineTo(0, -5);
    ctx.lineTo(7, -12);
    ctx.moveTo(0, -5);
    ctx.lineTo(0, 6);
    ctx.stroke();
    // Iron spiked crown
    ctx.fillStyle = '#1c0f0e';
    ctx.beginPath();
    ctx.moveTo(-8, -17);
    ctx.lineTo(-9, -27);
    ctx.lineTo(-3, -22);
    ctx.lineTo(0, -29);
    ctx.lineTo(3, -22);
    ctx.lineTo(9, -27);
    ctx.lineTo(8, -17);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fde047';
    ctx.fillRect(-4, -20.5, 8, 2);
    // Molten Greatsword
    ctx.fillStyle = '#f97316';
    ctx.fillRect(14, -24, 4.5, 32);
    ctx.fillStyle = '#fffbeb';
    ctx.fillRect(15.5, -22, 1.5, 28);
  } else {
    // AETERNUS, ARCHON OF FRACTURED TIME (matches Act III artwork: spinning golden astrolabe + twin cyan blades!)
    ctx.save();
    ctx.translate(0, -12);
    ctx.strokeStyle = '#f5b942';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, 0, 22, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(0, 0, 17, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 12; i++) {
      const a = time * 0.6 + (i / 12) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 17, Math.sin(a) * 17);
      ctx.lineTo(Math.cos(a) * 22, Math.sin(a) * 22);
      ctx.stroke();
    }
    ctx.restore();

    // Midnight-blue & gold sovereign robes
    ctx.fillStyle = '#15223b';
    ctx.beginPath();
    ctx.moveTo(0, -24);
    ctx.lineTo(13, -10);
    ctx.lineTo(10, 14);
    ctx.lineTo(0, 8);
    ctx.lineTo(-10, 14);
    ctx.lineTo(-13, -10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#f5b942';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Glowing cyan core & Archon helm
    ctx.fillStyle = '#38e8ff';
    ctx.beginPath();
    ctx.arc(0, -10, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fde047';
    ctx.fillRect(-2.5, -20.5, 5, 2);

    // Twin Celestial Blades
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(side * 15, -4);
      ctx.rotate(side * (0.35 + Math.sin(time * 4) * 0.1));
      ctx.fillStyle = '#38e8ff';
      ctx.beginPath();
      ctx.moveTo(0, -2);
      ctx.lineTo(side * 16, 12);
      ctx.lineTo(side * 2, 4);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 0.9;
      ctx.stroke();
      ctx.restore();
    }
  }
  ctx.restore();
}

/**
 * Crisp Full-HD Vector Illustrated Arcane Medallion Skill Icons (NO pixel icons!).
 */
const SKILL_SVGS: Record<SkillId, string> = {
  chrono: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><defs><radialGradient id="g" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#38e8ff" stop-opacity=".45"/><stop offset="100%" stop-color="#0b1322"/></radialGradient></defs><circle cx="24" cy="24" r="21" fill="url(#g)" stroke="#f5b942" stroke-width="2.2"/><circle cx="24" cy="24" r="15" fill="none" stroke="#38e8ff" stroke-width="1.5" stroke-dasharray="3 3"/><path d="M24 11v13l9 5" fill="none" stroke="#fffbeb" stroke-width="2.8" stroke-linecap="round"/><circle cx="24" cy="24" r="2.6" fill="#fde047"/></svg>`,
  blink: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#60f3ff"/><stop offset="100%" stop-color="#f5b942"/></linearGradient></defs><circle cx="24" cy="24" r="21" fill="#0b1526" stroke="#38bdf8" stroke-width="2"/><path d="M28 6L11 26h11l-3 16 18-21H26l2-15z" fill="url(#g)" stroke="#ffffff" stroke-width="1.3" stroke-linejoin="round"/></svg>`,
  vortex: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><circle cx="24" cy="24" r="21" fill="#061614" stroke="#34d399" stroke-width="2"/><path d="M24 7a17 17 0 0 1 15 24M41 24a17 17 0 0 1-24 15M24 41A17 17 0 0 1 9 17M7 24A17 17 0 0 1 31 9" fill="none" stroke="#34d399" stroke-width="2.4" stroke-linecap="round"/><circle cx="24" cy="24" r="7" fill="#02080a" stroke="#a7f3d0" stroke-width="2"/></svg>`,
  solar: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><defs><radialGradient id="g" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#fffbeb"/><stop offset="50%" stop-color="#fb923c"/><stop offset="100%" stop-color="#431407"/></radialGradient></defs><circle cx="24" cy="24" r="21" fill="#1a0c08" stroke="#f97316" stroke-width="2"/><path d="M24 5l4 10 10-4-4 10 10 3-10 4 4 10-10-4-4 10-4-10-10 4 4-10-10-4 10-3-4-10 10 4z" fill="url(#g)"/></svg>`,
  cryo: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><circle cx="24" cy="24" r="21" fill="#091828" stroke="#7dd3fc" stroke-width="2"/><path d="M24 7v34M7 24h34M12 12l24 24M36 12L12 36" stroke="#bae6fd" stroke-width="2.4" stroke-linecap="round"/><polygon points="24,15 31,24 24,33 17,24" fill="#38bdf8" stroke="#ffffff" stroke-width="1.3"/></svg>`,
  clone: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><circle cx="24" cy="24" r="21" fill="#111626" stroke="#f59e0b" stroke-width="2"/><path d="M16 14a4.5 4.5 0 1 1 0 9 4.5 4.5 0 0 1 0-9zm-6 23c0-6 3-11 6-11s6 5 6 11z" fill="#f59e0b" opacity=".88"/><path d="M31 12a4.5 4.5 0 1 1 0 9 4.5 4.5 0 0 1 0-9zm-6 24c0-6 3-11 6-11s6 5 6 11z" fill="#38e8ff" stroke="#e0f2fe" stroke-width="1.2"/></svg>`,
};

export function getSkillIconUri(id: SkillId): string {
  return `data:image/svg+xml,${encodeURIComponent(SKILL_SVGS[id])}`;
}

const FLASK_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><defs><radialGradient id="fg" cx="50%" cy="62%" r="46%"><stop offset="0%" stop-color="#fda4af"/><stop offset="50%" stop-color="#e11d48"/><stop offset="100%" stop-color="#4c0519"/></radialGradient></defs><rect x="19" y="5" width="10" height="5" rx="2" fill="#f5b942" stroke="#fffbeb" stroke-width="1.2"/><path d="M20 10h8v6l10 13a10 10 0 0 1-8 16H18a10 10 0 0 1-8-16l10-13z" fill="url(#fg)" stroke="#fda4af" stroke-width="2"/><path d="M14 29c4-2 8 2 12 0s7-2 9 0c1 6-3 12-11 12s-12-6-10-12z" fill="#fb7185" opacity=".72"/><ellipse cx="19" cy="27" rx="2.5" ry="5" transform="rotate(-18 19 27)" fill="#ffffff" opacity=".45"/></svg>`;

export function getFlaskIconUri(): string {
  return `data:image/svg+xml,${encodeURIComponent(FLASK_SVG)}`;
}
