import * as THREE from 'three';
import { DYE_MAP, GEAR_MAP, type DyeId, type GearSlot } from './armory';
import type { Enemy } from './types';

function makeMat(color: string | number, opts?: { emissive?: string | number; emissiveIntensity?: number; metalness?: number; roughness?: number; transparent?: boolean; opacity?: number; side?: THREE.Side }): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    emissive: opts?.emissive ?? 0x000000,
    emissiveIntensity: opts?.emissiveIntensity ?? 0,
    metalness: opts?.metalness ?? 0.35,
    roughness: opts?.roughness ?? 0.45,
    transparent: opts?.transparent ?? false,
    opacity: opts?.opacity ?? 1,
    side: opts?.side ?? THREE.FrontSide,
  });
}

export interface HeroVisualState {
  equipped: Record<GearSlot, string>;
  hidden: Record<GearSlot, boolean>;
  dye: DyeId;
  weaponTier: number;
  hasResonance: boolean;
  hasMasterwork: boolean;
}

/**
 * Full 3D Articulated Kaelen Rig (Genshin Impact × Zelda dark-fantasy aesthetic).
 * Supports real-time Cosmetic Overrides, Hide-Slot Visibility (unhooded hair, sleek tunic, hidden cloak,
 * phantom sheathed blade), Twin Luminous Flowing 3D Stardust Scarves, Astral Paraglider Wings,
 * and live sword combo / parry / glide animations.
 * Reused BOTH in the live 3D battlefield AND on the 360° interactive Custom Armoury 3D pedestal!
 */
export class HeroRig3D {
  public readonly root = new THREE.Group();
  private bodyPivot = new THREE.Group();
  private legL = new THREE.Group();
  private legR = new THREE.Group();
  private armL = new THREE.Group();
  private armR = new THREE.Group();
  private headGroup = new THREE.Group();
  private armorGroup = new THREE.Group();
  private cloakGroup = new THREE.Group();
  private weaponGroup = new THREE.Group();
  private gliderGroup = new THREE.Group();
  private auraRing: THREE.Mesh;
  private parryShield: THREE.Mesh;
  private haloGroup: THREE.Group | null = null;
  private scarfSegsA: THREE.Mesh[] = [];
  private scarfSegsB: THREE.Mesh[] = [];
  private weaponBladeMat: THREE.MeshStandardMaterial | null = null;
  private weaponHidden = false;
  private lastVisualSig = '';

  constructor(private isClone = false) {
    this.root.add(this.bodyPivot);

    // Legs (boots + greaves)
    const bootMat = makeMat(isClone ? '#0e364f' : '#101829', { roughness: 0.6, metalness: 0.25 });
    const trimMat = makeMat(isClone ? '#38e8ff' : '#c9963b', { metalness: 0.7, roughness: 0.3 });
    const legGeo = new THREE.CylinderGeometry(0.16, 0.14, 0.92, 8);
    const cuffGeo = new THREE.CylinderGeometry(0.18, 0.17, 0.14, 8);

    for (const [grp, x] of [
      [this.legL, -0.22],
      [this.legR, 0.22],
    ] as [THREE.Group, number][]) {
      grp.position.set(x, 0.92, 0);
      const mesh = new THREE.Mesh(legGeo, bootMat);
      mesh.position.y = -0.45;
      mesh.castShadow = !isClone;
      grp.add(mesh);
      const cuff = new THREE.Mesh(cuffGeo, trimMat);
      cuff.position.y = -0.32;
      grp.add(cuff);
      this.bodyPivot.add(grp);
    }

    // Core sub-groups attached to torso
    this.armorGroup.position.set(0, 1.38, 0);
    this.bodyPivot.add(this.armorGroup);

    this.cloakGroup.position.set(0, 1.66, 0.18);
    this.bodyPivot.add(this.cloakGroup);

    this.headGroup.position.set(0, 1.98, 0);
    this.bodyPivot.add(this.headGroup);

    // Left arm
    this.armL.position.set(-0.46, 1.66, 0);
    const armGeo = new THREE.CylinderGeometry(0.11, 0.1, 0.78, 8);
    const sleeveMat = makeMat(isClone ? '#0f364d' : '#1b263b', { roughness: 0.65 });
    const lMesh = new THREE.Mesh(armGeo, sleeveMat);
    lMesh.position.y = -0.35;
    this.armL.add(lMesh);
    this.bodyPivot.add(this.armL);

    // Right sword arm + articulated weapon socket
    this.armR.position.set(0.46, 1.66, 0);
    const rMesh = new THREE.Mesh(armGeo, sleeveMat);
    rMesh.position.y = -0.35;
    this.armR.add(rMesh);
    this.weaponGroup.position.set(0.06, -0.68, -0.1);
    this.armR.add(this.weaponGroup);
    this.bodyPivot.add(this.armR);

    // Zelda × Genshin Luminous Astral Paraglider Wings (hidden unless gliding!)
    this.buildParaglider();
    this.gliderGroup.position.set(0, 2.55, 0.08);
    this.gliderGroup.visible = false;
    this.bodyPivot.add(this.gliderGroup);

    // Twin Flowing 3D Luminous Stardust Scarves (10 segments + 8 segments)
    const segGeo = new THREE.BoxGeometry(0.18, 0.04, 0.34);
    for (let i = 0; i < 9; i++) {
      const s = 1 - i * 0.08;
      const m = new THREE.Mesh(
        segGeo,
        makeMat('#38e8ff', {
          emissive: '#38e8ff',
          emissiveIntensity: 1.5 - i * 0.1,
          transparent: true,
          opacity: 0.92 - i * 0.08,
        })
      );
      m.scale.set(s, 1, 1.05);
      this.scarfSegsA.push(m);
      this.bodyPivot.add(m);
    }
    for (let i = 0; i < 7; i++) {
      const s = 0.88 - i * 0.09;
      const m = new THREE.Mesh(
        segGeo,
        makeMat('#f5b942', {
          emissive: '#f5b942',
          emissiveIntensity: 1.4 - i * 0.12,
          transparent: true,
          opacity: 0.85 - i * 0.09,
        })
      );
      m.scale.set(s, 1, 0.98);
      this.scarfSegsB.push(m);
      this.bodyPivot.add(m);
    }

    // Resonance / Masterwork Ground Rune Halo
    const haloGeo = new THREE.RingGeometry(0.82, 0.96, 32);
    this.auraRing = new THREE.Mesh(
      haloGeo,
      new THREE.MeshBasicMaterial({ color: '#fde047', transparent: true, opacity: 0.55, side: THREE.DoubleSide })
    );
    this.auraRing.rotation.x = -Math.PI / 2;
    this.auraRing.position.y = 0.05;
    this.auraRing.visible = false;
    this.root.add(this.auraRing);

    // Hexagonal Golden Parry Ward Shield
    const shieldGeo = new THREE.CylinderGeometry(1.15, 1.15, 0.08, 6);
    this.parryShield = new THREE.Mesh(
      shieldGeo,
      new THREE.MeshBasicMaterial({ color: '#fde047', transparent: true, opacity: 0.45, wireframe: false, side: THREE.DoubleSide })
    );
    this.parryShield.rotation.x = Math.PI / 2;
    this.parryShield.position.set(0, 1.4, -0.88);
    this.parryShield.visible = false;
    this.bodyPivot.add(this.parryShield);
  }

  private buildParaglider(): void {
    const barMat = makeMat('#f5b942', { emissive: '#a16207', emissiveIntensity: 0.45, metalness: 0.8 });
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.8, 8), barMat);
    bar.rotation.z = Math.PI / 2;
    this.gliderGroup.add(bar);

    const wingShape = new THREE.Shape();
    wingShape.moveTo(0, 0);
    wingShape.quadraticCurveTo(0.85, 0.38, 1.65, -0.1);
    wingShape.quadraticCurveTo(1.15, -0.58, 0.55, -0.45);
    wingShape.lineTo(0, -0.78);
    wingShape.closePath();

    const wingGeo = new THREE.ShapeGeometry(wingShape);
    const wingMat = new THREE.MeshStandardMaterial({
      color: '#38e8ff',
      emissive: '#2dd4bf',
      emissiveIntensity: 1.1,
      transparent: true,
      opacity: 0.74,
      side: THREE.DoubleSide,
    });

    const wR = new THREE.Mesh(wingGeo, wingMat);
    wR.rotation.x = -Math.PI / 2 + 0.18;
    wR.position.set(0.05, 0.04, 0.15);
    this.gliderGroup.add(wR);

    const wL = new THREE.Mesh(wingGeo, wingMat);
    wL.scale.x = -1;
    wL.rotation.x = -Math.PI / 2 + 0.18;
    wL.position.set(-0.05, 0.04, 0.15);
    this.gliderGroup.add(wL);
  }

  private clearGroup(g: THREE.Group): void {
    while (g.children.length > 0) {
      const ch = g.children.pop()!;
      g.remove(ch);
    }
  }

  public syncEquipment(v: HeroVisualState): void {
    const sig = `${v.equipped.weapon}|${v.equipped.helm}|${v.equipped.armor}|${v.equipped.cloak}|${v.hidden.weapon ? 1 : 0}${v.hidden.helm ? 1 : 0}${v.hidden.armor ? 1 : 0}${v.hidden.cloak ? 1 : 0}|${v.dye}|${v.weaponTier}|${v.hasResonance ? 1 : 0}|${v.hasMasterwork ? 1 : 0}`;
    if (sig === this.lastVisualSig) return;
    this.lastVisualSig = sig;

    const dye = DYE_MAP[v.dye] ?? DYE_MAP.astral_cyan;
    const wpn = GEAR_MAP[v.equipped.weapon];
    const hlm = GEAR_MAP[v.equipped.helm];
    const arm = GEAR_MAP[v.equipped.armor];
    const clk = GEAR_MAP[v.equipped.cloak];

    // Update scarf dye colors live!
    this.scarfSegsA.forEach((m, i) => {
      const mat = m.material as THREE.MeshStandardMaterial;
      mat.color.set(this.isClone ? '#fde047' : i < 4 ? dye.scarfA : dye.scarfB);
      mat.emissive.set(this.isClone ? '#fde047' : i < 4 ? dye.scarfA : dye.scarfB);
    });
    this.scarfSegsB.forEach((m, i) => {
      const mat = m.material as THREE.MeshStandardMaterial;
      mat.color.set(this.isClone ? '#38e8ff' : i < 3 ? dye.scarfB : dye.scarfA);
      mat.emissive.set(this.isClone ? '#38e8ff' : i < 3 ? dye.scarfB : dye.scarfA);
    });

    // Aura ring visibility for Resonances or Rank 5 Masterwork!
    this.auraRing.visible = !this.isClone && (v.hasResonance || v.hasMasterwork);
    (this.auraRing.material as THREE.MeshBasicMaterial).color.set(v.hasResonance ? dye.scarfA : '#fde047');

    // ---- 1. ARMOR CUIRASS (OR SLEEK HIDDEN UNDER-TUNIC!) ----
    this.clearGroup(this.armorGroup);
    if (v.hidden.armor) {
      // Sleek minimalist Covenant dark under-tunic (armor hidden visually while retaining stats!)
      const tunic = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.27, 0.92, 10),
        makeMat(this.isClone ? '#0f364d' : '#141c2c', { roughness: 0.78 })
      );
      tunic.castShadow = !this.isClone;
      this.armorGroup.add(tunic);
      const sash = new THREE.Mesh(
        new THREE.CylinderGeometry(0.31, 0.31, 0.14, 10),
        makeMat(dye.scarfA, { emissive: dye.scarfA, emissiveIntensity: 0.35 })
      );
      sash.position.y = -0.32;
      this.armorGroup.add(sash);
    } else {
      const primary = this.isClone ? '#133b52' : arm?.primaryColor ?? '#232e42';
      const trim = this.isClone ? '#67e8f9' : arm?.trimColor ?? '#c9963b';
      const style = arm?.style ?? 'brigandine';

      const chest = new THREE.Mesh(
        new THREE.CylinderGeometry(style === 'heavy_plate' || style === 'sovereign_plate' ? 0.42 : 0.36, 0.3, 0.96, 10),
        makeMat(primary, { metalness: style === 'brigandine' ? 0.3 : 0.72, roughness: style === 'brigandine' ? 0.65 : 0.3 })
      );
      chest.castShadow = !this.isClone;
      this.armorGroup.add(chest);

      // Ornate gold/runic chestplate crest
      const crest = new THREE.Mesh(
        new THREE.BoxGeometry(0.46, 0.44, 0.46),
        makeMat(trim, { metalness: 0.8, roughness: 0.25, emissive: style === 'sovereign_plate' ? '#a16207' : '#000000', emissiveIntensity: 0.35 })
      );
      crest.position.set(0, 0.1, -0.14);
      crest.scale.set(style === 'brigandine' ? 0.45 : 0.9, style === 'brigandine' ? 0.95 : 0.85, 0.38);
      this.armorGroup.add(crest);

      // Glowing chest core gem
      const gem = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.11),
        makeMat(dye.trimGlow, { emissive: dye.trimGlow, emissiveIntensity: 1.6 })
      );
      gem.position.set(0, 0.15, -0.32);
      this.armorGroup.add(gem);

      // Sculpted shoulder pauldrons
      const pRadius = style === 'heavy_plate' || style === 'sovereign_plate' ? 0.28 : style === 'drake_mail' ? 0.25 : 0.2;
      const pMat = makeMat(primary, { metalness: 0.7, roughness: 0.32 });
      const pTrimMat = makeMat(trim, { metalness: 0.85, roughness: 0.25 });
      for (const sx of [-0.46, 0.46]) {
        const pauldron = new THREE.Mesh(new THREE.SphereGeometry(pRadius, 10, 8), pMat);
        pauldron.position.set(sx, 0.34, 0);
        pauldron.scale.set(1.15, 0.85, 1.05);
        this.armorGroup.add(pauldron);
        const rim = new THREE.Mesh(new THREE.TorusGeometry(pRadius * 0.9, 0.035, 6, 14), pTrimMat);
        rim.position.set(sx, 0.34, 0);
        rim.rotation.y = Math.PI / 2;
        this.armorGroup.add(rim);
      }

      // Belt & waist tassets
      const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.35, 0.14, 10), makeMat('#0b101d', { roughness: 0.7 }));
      belt.position.y = -0.38;
      this.armorGroup.add(belt);
      const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 0.14), pTrimMat);
      buckle.position.set(0, -0.38, -0.32);
      this.armorGroup.add(buckle);
    }

    // Neck scarf collar (always iconic!)
    const collar = new THREE.Mesh(
      new THREE.TorusGeometry(0.28, 0.09, 8, 16),
      makeMat(this.isClone ? '#fde047' : dye.scarfA, { emissive: dye.scarfA, emissiveIntensity: 0.55 })
    );
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 0.45;
    this.armorGroup.add(collar);

    // ---- 2. CLOAK / MANTLE (OR HIDDEN!) ----
    this.clearGroup(this.cloakGroup);
    if (!v.hidden.cloak) {
      const cPrimary = this.isClone ? '#0e2d40' : clk?.primaryColor ?? '#1b2434';
      const cTrim = this.isClone ? '#38e8ff' : clk?.trimColor ?? '#c9963b';
      const cStyle = clk?.style ?? 'tattered';

      const cloakMat = makeMat(cPrimary, { roughness: 0.75, side: THREE.DoubleSide });
      const cloakW = cStyle === 'royal_cape' ? 1.02 : cStyle === 'twin_tail' ? 0.72 : 0.88;
      const cloakGeo = new THREE.PlaneGeometry(cloakW, 1.48, 4, 6);
      const pos = cloakGeo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const py = pos.getY(i);
        const px = pos.getX(i);
        const drop = (0.74 - py) / 1.48;
        pos.setZ(i, drop * 0.42 + Math.sin(px * 4) * 0.06);
        pos.setX(i, px * (0.65 + drop * 0.55));
      }
      cloakGeo.computeVertexNormals();
      const cloakMesh = new THREE.Mesh(cloakGeo, cloakMat);
      cloakMesh.position.set(0, -0.68, 0.16);
      cloakMesh.castShadow = !this.isClone;
      this.cloakGroup.add(cloakMesh);

      const hem = new THREE.Mesh(
        new THREE.BoxGeometry(cloakW * 1.12, 0.07, 0.05),
        makeMat(cTrim, { emissive: cTrim, emissiveIntensity: 0.4, metalness: 0.7 })
      );
      hem.position.set(0, -1.36, 0.54);
      this.cloakGroup.add(hem);

      if (cStyle === 'seraph_wings') {
        // Mythic luminous translucent starlight energy wings!
        for (const side of [-1, 1]) {
          const wMesh = new THREE.Mesh(
            new THREE.ConeGeometry(0.42, 1.55, 4),
            makeMat(dye.scarfA, {
              emissive: dye.scarfA,
              emissiveIntensity: 1.5,
              transparent: true,
              opacity: 0.52,
            })
          );
          wMesh.position.set(side * 0.68, -0.05, 0.34);
          wMesh.rotation.z = side * -0.95;
          wMesh.rotation.x = 0.25;
          wMesh.scale.set(0.35, 1, 1.15);
          this.cloakGroup.add(wMesh);
        }
      }
    }

    // ---- 3. HELM / HEADGEAR (OR UNHOODED KAELEN WITH WINDSWEPT HAIR WHEN HIDDEN!) ----
    this.clearGroup(this.headGroup);
    this.haloGroup = null;
    if (v.hidden.helm) {
      // Unhooded Kaelen: sculpted head, pale skin, windswept midnight-silver hair & twin luminous astral eyes!
      const face = new THREE.Mesh(new THREE.SphereGeometry(0.29, 12, 10), makeMat('#d6c6b8', { roughness: 0.65 }));
      this.headGroup.add(face);
      const hairMat = makeMat('#1f293d', { roughness: 0.55, metalness: 0.2 });
      const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), hairMat);
      hairCap.position.set(0, 0.06, 0.05);
      this.headGroup.add(hairCap);
      // Swept anime-style hair spikes
      for (let i = 0; i < 6; i++) {
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.34, 5), hairMat);
        const a = (i - 2.5) * 0.34;
        spike.position.set(Math.sin(a) * 0.24, 0.16 - Math.abs(i - 2.5) * 0.04, 0.22);
        spike.rotation.x = 1.15;
        spike.rotation.z = -a * 0.5;
        this.headGroup.add(spike);
      }
      // Twin glowing astral eyes
      const eyeMat = makeMat(dye.trimGlow, { emissive: dye.trimGlow, emissiveIntensity: 2.2 });
      for (const ex of [-0.09, 0.09]) {
        const eye = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.035, 0.04), eyeMat);
        eye.position.set(ex, 0.02, -0.27);
        this.headGroup.add(eye);
      }
    } else {
      const hPrimary = this.isClone ? '#163d54' : hlm?.primaryColor ?? '#1e293b';
      const hTrim = this.isClone ? '#fde047' : hlm?.trimColor ?? '#c9963b';
      const hStyle = hlm?.style ?? 'hood';

      const baseMat = makeMat(hPrimary, { metalness: hStyle === 'hood' ? 0.15 : 0.72, roughness: hStyle === 'hood' ? 0.8 : 0.28 });
      const headCore = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), baseMat);
      headCore.castShadow = !this.isClone;
      this.headGroup.add(headCore);

      if (hStyle === 'hood') {
        // Iconic pointed dark-fantasy cowl hood from reference art!
        const cowl = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.62, 10), baseMat);
        cowl.position.set(0, 0.18, 0.12);
        cowl.rotation.x = -0.38;
        this.headGroup.add(cowl);
        const shadowFace = new THREE.Mesh(new THREE.SphereGeometry(0.25, 10, 8), makeMat('#050810', { roughness: 0.95 }));
        shadowFace.position.set(0, -0.02, -0.1);
        this.headGroup.add(shadowFace);
        const eyeMat = makeMat(dye.trimGlow, { emissive: dye.trimGlow, emissiveIntensity: 2.4 });
        for (const ex of [-0.085, 0.085]) {
          const eye = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.035, 0.04), eyeMat);
          eye.position.set(ex, 0.01, -0.32);
          this.headGroup.add(eye);
        }
      } else if (hStyle === 'visor') {
        // Tempest Knight Winged Visor
        const visor = new THREE.Mesh(
          new THREE.BoxGeometry(0.44, 0.11, 0.24),
          makeMat('#60f3ff', { emissive: '#60f3ff', emissiveIntensity: 2.0 })
        );
        visor.position.set(0, 0.03, -0.22);
        this.headGroup.add(visor);
        const wingMat = makeMat(hTrim, { metalness: 0.85, roughness: 0.2, emissive: '#0284c7', emissiveIntensity: 0.45 });
        for (const side of [-1, 1]) {
          const wing = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.56, 4), wingMat);
          wing.position.set(side * 0.34, 0.18, 0.08);
          wing.rotation.z = side * -0.82;
          wing.rotation.x = -0.35;
          this.headGroup.add(wing);
        }
      } else if (hStyle === 'horned_crown') {
        // Emberlord Horned Crown
        const visor = new THREE.Mesh(
          new THREE.BoxGeometry(0.42, 0.09, 0.22),
          makeMat('#fde047', { emissive: '#fb923c', emissiveIntensity: 2.2 })
        );
        visor.position.set(0, 0.02, -0.23);
        this.headGroup.add(visor);
        const hornMat = makeMat(hTrim, { emissive: '#ea580c', emissiveIntensity: 0.85, metalness: 0.7 });
        for (const side of [-1, 1]) {
          const horn = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.65, 6), hornMat);
          horn.position.set(side * 0.28, 0.34, 0.02);
          horn.rotation.z = side * -0.58;
          this.headGroup.add(horn);
        }
      } else {
        // Archon's Celestial Diadem + spinning 3D golden astrolabe halo!
        const crown = new THREE.Mesh(
          new THREE.TorusGeometry(0.32, 0.045, 8, 18),
          makeMat(hTrim, { emissive: '#d97706', emissiveIntensity: 0.7, metalness: 0.9 })
        );
        crown.rotation.x = Math.PI / 2;
        crown.position.y = 0.2;
        this.headGroup.add(crown);
        const visor = new THREE.Mesh(
          new THREE.BoxGeometry(0.38, 0.09, 0.22),
          makeMat('#38e8ff', { emissive: '#38e8ff', emissiveIntensity: 2.2 })
        );
        visor.position.set(0, 0.02, -0.24);
        this.headGroup.add(visor);

        const hg = new THREE.Group();
        hg.position.set(0, 0.24, 0.32);
        const outer = new THREE.Mesh(
          new THREE.TorusGeometry(0.56, 0.035, 8, 28),
          makeMat('#f5b942', { emissive: '#f5b942', emissiveIntensity: 1.2, metalness: 0.9 })
        );
        hg.add(outer);
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2;
          const gem = new THREE.Mesh(
            new THREE.OctahedronGeometry(0.065),
            makeMat('#38e8ff', { emissive: '#38e8ff', emissiveIntensity: 2.0 })
          );
          gem.position.set(Math.cos(a) * 0.56, Math.sin(a) * 0.56, 0);
          hg.add(gem);
        }
        this.headGroup.add(hg);
        this.haloGroup = hg;
      }
    }

    // ---- 4. CUSTOM 3D WEAPON (OR PHANTOM CONCEALED BLADE WHEN HIDDEN!) ----
    this.clearGroup(this.weaponGroup);
    this.weaponHidden = v.hidden.weapon;
    const wStyle = wpn?.style ?? 'katana';
    const wEnergy = wpn?.energyColor ?? dye.bladeGlow;
    const wMetal = wpn?.primaryColor ?? '#cbd5e1';
    const wTrim = wpn?.trimColor ?? '#f5b942';
    const len = wStyle === 'odachi' ? 2.55 : wStyle === 'astral_glaive' ? 2.65 : wStyle === 'greatblade' ? 2.25 : 2.05;
    const width = wStyle === 'greatblade' ? 0.26 : wStyle === 'astral_glaive' ? 0.16 : 0.11;

    // Hilt + Ornate Tsuba Guard
    const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.45, 8), makeMat('#0f172a', { roughness: 0.8 }));
    hilt.rotation.x = Math.PI / 2;
    hilt.position.z = 0.15;
    this.weaponGroup.add(hilt);

    const guard = new THREE.Mesh(
      new THREE.CylinderGeometry(wStyle === 'greatblade' ? 0.22 : 0.14, wStyle === 'greatblade' ? 0.22 : 0.14, 0.06, 8),
      makeMat(wTrim, { metalness: 0.85, roughness: 0.2, emissive: wTrim, emissiveIntensity: 0.35 })
    );
    guard.rotation.x = Math.PI / 2;
    guard.position.z = -0.06;
    this.weaponGroup.add(guard);

    // Steel blade spine + luminous crackling rune edge!
    const blade = new THREE.Mesh(
      new THREE.BoxGeometry(0.055, width, len),
      makeMat(wMetal, { metalness: 0.88, roughness: 0.18 })
    );
    blade.position.z = -len * 0.5 - 0.08;
    this.weaponGroup.add(blade);

    const edgeMat = makeMat(wEnergy, {
      emissive: wEnergy,
      emissiveIntensity: v.hasMasterwork ? 2.6 : 1.85,
      transparent: true,
      opacity: 0.92,
    });
    this.weaponBladeMat = edgeMat;
    const edge = new THREE.Mesh(new THREE.BoxGeometry(0.078, width * 0.45, len * 1.02), edgeMat);
    edge.position.set(0, -width * 0.35, -len * 0.5 - 0.08);
    this.weaponGroup.add(edge);

    // Crackling 3D Cyan-Gold Lightning Arcs dancing along Kaelen's Chronoblade (matching Reference Photo 2!)
    const sparkGroup = new THREE.Group();
    sparkGroup.name = 'bladeLightning';
    const sparkMat = makeMat('#7dd3fc', { emissive: '#38e8ff', emissiveIntensity: 2.9, transparent: true, opacity: 0.85 });
    for (let s = 0; s < 3; s++) {
      const seg = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.032, len * 0.36), sparkMat);
      seg.position.set((s - 1) * 0.07, (s % 2 === 0 ? 0.06 : -0.06), -0.35 - s * (len * 0.28));
      seg.rotation.z = (s - 1) * 0.5;
      seg.rotation.y = (s % 2 === 0 ? 0.22 : -0.22);
      sparkGroup.add(seg);
    }
    this.weaponGroup.add(sparkGroup);

    if (wStyle === 'astral_glaive') {
      // Hourglass Sovereign Blade glowing golden clockwork ring near hilt!
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.24, 0.03, 6, 18),
        makeMat('#fde047', { emissive: '#fde047', emissiveIntensity: 1.5 })
      );
      ring.position.set(0, 0, -0.52);
      this.weaponGroup.add(ring);
    }
  }

  public updatePose(params: {
    time: number;
    moving: boolean;
    sprinting: boolean;
    walkCycle: number;
    z: number;
    gliding: boolean;
    attackSwingTimer: number;
    attackSwingDir: number;
    comboStep?: number;
    gearArtAnim?: number;
    flurryTimer?: number;
    parryTimer: number;
    parryRiposteTimer: number;
    hurtFlash: number;
  }): void {
    const t = params.time;
    const stride = params.moving && params.z <= 0.5 ? Math.sin(params.walkCycle) * (params.sprinting ? 0.72 : 0.52) : 0;
    const gearArt = params.gearArtAnim ?? 0;
    const comboStep = params.comboStep ?? 0;
    const inFlurry = (params.flurryTimer ?? 0) > 0;

    // Legs stride or airborne tuck
    if (params.z > 1 || gearArt > 0.12) {
      this.legL.rotation.x = params.gliding ? 0.32 : -0.38;
      this.legR.rotation.x = params.gliding ? 0.45 : 0.28;
    } else {
      this.legL.rotation.x = stride;
      this.legR.rotation.x = -stride;
    }

    // Body breathing / sprint lean / glide hover / 360° Finisher spin / Gear Art leap!
    const artHop = gearArt > 0 ? Math.sin((gearArt / 0.52) * Math.PI) * 0.78 : 0;
    this.bodyPivot.position.y =
      artHop + (params.z > 1 ? 0 : params.moving ? Math.abs(Math.sin(params.walkCycle)) * 0.1 : Math.sin(t * 2.8) * 0.04);
    this.bodyPivot.rotation.x = params.gliding ? 0.16 : gearArt > 0 ? 0.28 : params.sprinting && params.moving ? 0.18 : 0;

    // Dramatic 360° spinning Chrono Finisher on 3rd combo hit or Active [G] Gear Art!
    if (gearArt > 0) {
      const pArt = 1 - gearArt / 0.52;
      this.bodyPivot.rotation.y = pArt * Math.PI * 2;
    } else if (params.attackSwingTimer > 0 && comboStep === 2) {
      const prog = 1 - params.attackSwingTimer / 0.22;
      this.bodyPivot.rotation.y = prog * Math.PI * 2 * params.attackSwingDir;
    } else if (params.attackSwingTimer > 0) {
      const prog = 1 - params.attackSwingTimer / 0.22;
      this.bodyPivot.rotation.y = params.attackSwingDir * (-0.38 + prog * 0.82);
    } else {
      this.bodyPivot.rotation.y = 0;
    }

    // Astral Paraglider wings + raised arms when gliding!
    this.gliderGroup.visible = params.gliding;
    if (params.gliding) {
      this.gliderGroup.rotation.z = Math.sin(t * 4.5) * 0.06;
      this.armL.rotation.x = -2.6;
      this.armL.rotation.z = 0.42;
      this.armR.rotation.x = -2.6;
      this.armR.rotation.z = -0.42;
      this.weaponGroup.visible = false;
    } else {
      this.armL.rotation.z = 0.12;
      this.armL.rotation.x = -stride * 0.65;
      this.armR.rotation.z = -0.14;

      // Weapon visibility: concealed when hidden.weapon unless actively swinging, parrying, or casting Gear Art!
      const activeCombat = params.attackSwingTimer > 0 || params.parryTimer > 0 || gearArt > 0;
      this.weaponGroup.visible = !this.weaponHidden || activeCombat;

      if (gearArt > 0) {
        // Dramatic overhead Astral Gear Art Iaido Cleave!
        const pArt = 1 - gearArt / 0.52;
        this.armR.rotation.x = -2.45 + pArt * 2.95;
        this.armR.rotation.y = -0.7 + pArt * 1.9;
        this.armL.rotation.x = -1.1;
      } else if (params.attackSwingTimer > 0) {
        const prog = 1 - params.attackSwingTimer / 0.22;
        if (comboStep === 1) {
          // Combo 2: Reverse diagonal uppercut
          this.armR.rotation.x = -0.5 - prog * 1.45;
          this.armR.rotation.y = params.attackSwingDir * (1.35 - prog * 2.8);
        } else {
          // Combo 1 & 3: Wide sweeping cleave / spinning slash
          this.armR.rotation.x = -1.25 + prog * 0.6;
          this.armR.rotation.y = params.attackSwingDir * (-1.55 + prog * 3.2);
        }
      } else if (params.parryTimer > 0) {
        this.armR.rotation.x = -1.35;
        this.armR.rotation.y = -0.9;
        this.armL.rotation.x = -1.1;
      } else {
        this.armR.rotation.x = -0.38 + stride * 0.45 + Math.sin(t * 2.6) * 0.05;
        this.armR.rotation.y = 0.18;
      }
    }

    // Crackling lightning jitter along the chronoblade!
    const spark = this.weaponGroup.getObjectByName('bladeLightning');
    if (spark) {
      spark.visible = this.weaponGroup.visible;
      spark.rotation.z = Math.sin(t * 36) * 0.55;
      const sPulse = inFlurry || gearArt > 0 || params.parryRiposteTimer > 0 ? 1.55 : 0.85 + Math.sin(t * 24) * 0.25;
      spark.scale.set(sPulse, sPulse, 1);
    }

    // Parry shield & riposte / Flurry Rush blade flare
    this.parryShield.visible = params.parryTimer > 0;
    if (this.weaponBladeMat) {
      this.weaponBladeMat.emissiveIntensity =
        params.parryRiposteTimer > 0 || inFlurry || gearArt > 0 ? 3.5 : 1.95 + Math.sin(t * 14) * 0.35;
    }

    // Spinning Archon Halo + Resonance Ground Ring (expands during Flurry Rush & Gear Art!)
    if (this.haloGroup) {
      this.haloGroup.rotation.z = t * (inFlurry ? 2.8 : 1.1);
    }
    if (this.auraRing.visible) {
      this.auraRing.rotation.z = -t * (inFlurry || gearArt > 0 ? 2.6 : 0.85);
      const aScale = gearArt > 0 ? 1.45 : inFlurry ? 1.25 : 1.0;
      this.auraRing.scale.setScalar(aScale);
    }

    // Animate Twin Flowing 3D Luminous Stardust Scarves streaming backward in cosmic breeze!
    const speedWind = params.moving ? 0.32 : params.gliding ? 0.44 : gearArt > 0 ? 0.48 : 0.18;
    for (let i = 0; i < this.scarfSegsA.length; i++) {
      const m = this.scarfSegsA[i];
      const frac = i / this.scarfSegsA.length;
      m.position.set(
        -0.16 - frac * 0.6 + Math.sin(t * 5.2 - i * 0.6) * (0.14 + frac * 0.35),
        1.78 - frac * 0.25 + Math.cos(t * 4.2 - i * 0.5) * (0.07 + frac * 0.18),
        0.26 + i * (0.24 + speedWind * 0.22)
      );
      m.rotation.y = Math.sin(t * 5.2 - i * 0.6) * 0.35;
      m.rotation.x = 0.12 + Math.cos(t * 4.2 - i * 0.5) * 0.16;
    }
    for (let i = 0; i < this.scarfSegsB.length; i++) {
      const m = this.scarfSegsB[i];
      const frac = i / this.scarfSegsB.length;
      m.position.set(
        0.14 + frac * 0.52 + Math.cos(t * 4.6 - i * 0.65) * (0.12 + frac * 0.3),
        1.72 - frac * 0.32 + Math.sin(t * 3.9 - i * 0.55) * (0.08 + frac * 0.16),
        0.24 + i * (0.22 + speedWind * 0.2)
      );
      m.rotation.y = Math.cos(t * 4.6 - i * 0.65) * 0.32;
      m.rotation.x = 0.15;
    }
  }
}

/**
 * High-Craft 3D Enemy & Colossal Boss Mesh Builder.
 * Directly brings the attached Verdant Colossus (6 orbiting glowing cyan rune rings + shoulder waterfalls!),
 * Pyroclast, Archon Aeternus, and all 10 enemy classes into real-time 3D with animatable ability limbs!
 */
export function createEnemyMesh3D(e: Enemy): THREE.Group {
  const g = new THREE.Group();

  if (e.kind === 'boss_verdant') {
    // COLOSSAL VERDANT COLOSSUS (directly faithful to user's attached Sunken Sanctum artwork!)
    const stoneMat = makeMat('#7d9286', { roughness: 0.72, metalness: 0.16, emissive: '#123838', emissiveIntensity: 0.32 });
    const mossMat = makeMat('#4c855c', { roughness: 0.82, emissive: '#134e3a', emissiveIntensity: 0.25 });
    const runeMat = makeMat('#7dd3fc', { emissive: '#38e8ff', emissiveIntensity: 3.1, transparent: true, opacity: 0.94 });
    const waterMat = makeMat('#bae6fd', { emissive: '#38e8ff', emissiveIntensity: 1.5, transparent: true, opacity: 0.65 });

    // Dedicated Cyan Boss Aura Light illuminating the Colossus's carved stone face & wet flagstones!
    const bossLight = new THREE.PointLight(0x38e8ff, 4.2, 26);
    bossLight.position.set(0, 4.4, -3.2);
    g.add(bossLight);

    // Massive carved stone torso & chest rising out of luminous sanctum mist
    const torso = new THREE.Mesh(new THREE.DodecahedronGeometry(2.35, 1), stoneMat);
    torso.position.y = 3.2;
    torso.scale.set(1.18, 1.25, 0.92);
    torso.castShadow = true;
    g.add(torso);

    // Luminous water-mist pool swirling around its waist/base (just like Reference Photo 1!)
    const mistRing = new THREE.Mesh(
      new THREE.TorusGeometry(2.6, 0.42, 8, 28),
      makeMat('#7dd3fc', { emissive: '#2dd4bf', emissiveIntensity: 1.25, transparent: true, opacity: 0.42 })
    );
    mistRing.rotation.x = Math.PI / 2;
    mistRing.position.y = 0.42;
    mistRing.name = 'mistBase';
    g.add(mistRing);

    // Moss shoulders & carved stone head with twin glowing cyan eyes
    const head = new THREE.Mesh(new THREE.BoxGeometry(1.45, 1.65, 1.35), stoneMat);
    head.position.set(0, 5.75, -0.1);
    head.castShadow = true;
    g.add(head);
    for (const ex of [-0.34, 0.34]) {
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.19, 0.16), runeMat);
      eye.position.set(ex, 5.85, -0.78);
      g.add(eye);
    }

    // Cascading cyan-white waterfall streams pouring off its mossy left & chest shoulders!
    const waterfalls = new THREE.Group();
    waterfalls.name = 'waterfalls';
    for (const wx of [-1.25, 1.15]) {
      const stream = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.36, 3.8, 7), waterMat);
      stream.position.set(wx, 2.75, -1.35);
      waterfalls.add(stream);
    }
    g.add(waterfalls);

    // Articulated shoulder-pivoted colossal arms & mossy fists for SANCTUM TIDAL SLAM animations!
    for (const side of [-1, 1]) {
      const armPivot = new THREE.Group();
      armPivot.name = side < 0 ? 'leftArmPivot' : 'rightArmPivot';
      armPivot.position.set(side * 2.55, 4.7, 0);

      const pauldron = new THREE.Mesh(new THREE.DodecahedronGeometry(1.28, 0), mossMat);
      armPivot.add(pauldron);
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.88, 3.6, 8), stoneMat);
      arm.position.set(side * 0.4, -2.15, -0.35);
      arm.rotation.z = side * 0.18;
      arm.castShadow = true;
      armPivot.add(arm);
      const fist = new THREE.Mesh(new THREE.DodecahedronGeometry(1.08, 0), stoneMat);
      fist.position.set(side * 0.75, -3.75, -0.65);
      armPivot.add(fist);
      // Glowing cyan rune cuff around each massive wrist!
      const wristRing = new THREE.Mesh(new THREE.TorusGeometry(1.22, 0.125, 8, 26), runeMat);
      wristRing.position.set(side * 0.65, -3.05, -0.52);
      wristRing.rotation.x = Math.PI / 2;
      armPivot.add(wristRing);

      g.add(armPivot);
    }

    // 6 Orbiting Glowing Cyan Rune Rings (signature visual from Reference Photo 1!)
    const ringConfigs = [
      { pos: [0, 3.3, 0], r: 3.35, rot: [Math.PI / 2, 0.15, 0] },
      { pos: [-2.85, 3.8, -0.2], r: 1.62, rot: [0.6, 0.8, 0.2] },
      { pos: [2.85, 3.8, -0.2], r: 1.62, rot: [-0.6, -0.8, 0.2] },
      { pos: [-3.25, 2.0, -0.5], r: 1.48, rot: [Math.PI / 2 + 0.2, 0.2, 0] },
      { pos: [3.25, 2.0, -0.5], r: 1.48, rot: [Math.PI / 2 - 0.2, -0.2, 0] },
      { pos: [0, 5.45, 0.3], r: 2.52, rot: [0.55, 0.3, 0.4] },
    ];
    const ringsWrap = new THREE.Group();
    ringsWrap.name = 'spinRings';
    for (const rc of ringConfigs) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(rc.r, 0.135, 8, 32), runeMat);
      ring.position.set(rc.pos[0], rc.pos[1], rc.pos[2]);
      ring.rotation.set(rc.rot[0], rc.rot[1], rc.rot[2]);
      ringsWrap.add(ring);
    }
    g.add(ringsWrap);
    return g;
  }

  if (e.kind === 'boss_pyroclast') {
    // PYROCLAST, SOVEREIGN OF MOLTEN ASH (with articulated greatsword & flaring volcanic core!)
    const obsMat = makeMat('#3b1f1f', { roughness: 0.45, metalness: 0.65, emissive: '#451208', emissiveIntensity: 0.35 });
    const lavaMat = makeMat('#fb923c', { emissive: '#f97316', emissiveIntensity: 2.6 });
    const bossLight = new THREE.PointLight(0xfb923c, 4.2, 26);
    bossLight.position.set(0, 4.0, -3.0);
    g.add(bossLight);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.9, 4.4, 8), obsMat);
    body.position.y = 2.4;
    body.castShadow = true;
    g.add(body);
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(1.08), lavaMat);
    core.name = 'bossCore';
    core.position.set(0, 3.0, -1.2);
    g.add(core);
    // 7-spired flaming crown
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.28, 1.55, 5), lavaMat);
      spike.position.set(Math.cos(a) * 0.95, 5.15, Math.sin(a) * 0.95);
      g.add(spike);
    }
    // Articulated Colossal Molten Greatsword Pivot
    const weaponPivot = new THREE.Group();
    weaponPivot.name = 'weaponPivot';
    weaponPivot.position.set(2.3, 3.4, -0.35);
    const sword = new THREE.Mesh(new THREE.BoxGeometry(0.34, 5.6, 0.72), lavaMat);
    sword.position.set(0, 0.6, -0.35);
    sword.rotation.z = -0.18;
    weaponPivot.add(sword);
    g.add(weaponPivot);
    return g;
  }

  if (e.kind === 'boss_aeternus') {
    // AETERNUS, ARCHON OF FRACTURED TIME (with spinning Astrolabe & articulated Twin Celestial Blades!)
    const robeMat = makeMat('#1e3156', { metalness: 0.48, roughness: 0.38, emissive: '#0e1d3b', emissiveIntensity: 0.35 });
    const goldMat = makeMat('#f5b942', { emissive: '#b45309', emissiveIntensity: 1.0, metalness: 0.9 });
    const cyanMat = makeMat('#38e8ff', { emissive: '#38e8ff', emissiveIntensity: 2.7 });
    const bossLight = new THREE.PointLight(0xf5b942, 4.2, 28);
    bossLight.position.set(0, 4.4, -3.0);
    g.add(bossLight);

    const robe = new THREE.Mesh(new THREE.ConeGeometry(1.5, 4.4, 8), robeMat);
    robe.position.y = 2.8;
    g.add(robe);
    const head = new THREE.Mesh(new THREE.OctahedronGeometry(0.75), goldMat);
    head.position.y = 5.2;
    g.add(head);

    // Giant rotating golden Astrolabe behind Aeternus!
    const astro = new THREE.Group();
    astro.name = 'spinRings';
    astro.position.set(0, 3.9, 1.1);
    astro.add(new THREE.Mesh(new THREE.TorusGeometry(3.35, 0.15, 8, 36), goldMat));
    astro.add(new THREE.Mesh(new THREE.TorusGeometry(2.35, 0.1, 8, 32), cyanMat));
    g.add(astro);

    // Articulated Twin Celestial Blades
    for (const side of [-1, 1]) {
      const bladePivot = new THREE.Group();
      bladePivot.name = side < 0 ? 'leftBlade' : 'rightBlade';
      bladePivot.position.set(side * 2.1, 3.4, -0.45);
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.2, 3.8, 0.4), cyanMat);
      b.rotation.z = side * 0.42;
      bladePivot.add(b);
      g.add(bladePivot);
    }
    return g;
  }

  // ---- REGULAR & ELITE 3D ENEMIES ----
  const scale = e.isElite ? 1.32 : 1.0;
  g.scale.setScalar(scale);

  if (e.kind === 'aegis_knight') {
    const steel = makeMat('#334155', { metalness: 0.72, roughness: 0.35 });
    const gold = makeMat('#f5b942', { metalness: 0.85, roughness: 0.25 });
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.48, 1.65, 8), steel);
    torso.position.y = 1.05;
    torso.castShadow = true;
    g.add(torso);
    const helm = new THREE.Mesh(new THREE.SphereGeometry(0.38, 10, 8), steel);
    helm.position.y = 2.05;
    g.add(helm);
    const crest = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.45, 0.55), gold);
    crest.position.y = 2.38;
    g.add(crest);
    // Directional glowing cyan 3D Tower Shield!
    const shield = new THREE.Mesh(
      new THREE.CylinderGeometry(1.05, 1.05, 1.75, 12, 1, true, -0.95, 1.9),
      makeMat('#38e8ff', { emissive: '#38e8ff', emissiveIntensity: 1.6, transparent: true, opacity: 0.55, side: THREE.DoubleSide })
    );
    shield.name = 'aegisShield';
    shield.position.y = 1.15;
    g.add(shield);
  } else if (e.kind === 'hex_weaver') {
    const cloak = new THREE.Mesh(new THREE.ConeGeometry(0.66, 2.05, 8), makeMat('#0f3d39', { roughness: 0.7 }));
    cloak.position.y = 1.05;
    cloak.castShadow = true;
    g.add(cloak);
    const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.1, 6), makeMat('#f5b942', { metalness: 0.8 }));
    staff.position.set(0.62, 1.15, -0.2);
    g.add(staff);
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), makeMat('#34d399', { emissive: '#34d399', emissiveIntensity: 2.2 }));
    orb.position.set(0.62, 2.3, -0.2);
    g.add(orb);
  } else if (e.kind === 'laser_obelisk') {
    const ob = new THREE.Mesh(new THREE.OctahedronGeometry(0.88), makeMat('#1e293b', { metalness: 0.7, roughness: 0.3 }));
    ob.scale.set(0.75, 1.85, 0.75);
    ob.position.y = 1.65;
    g.add(ob);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.06, 6, 18), makeMat('#f5b942', { emissive: '#f5b942', emissiveIntensity: 1.2 }));
    ring.name = 'spinRings';
    ring.position.y = 1.65;
    ring.rotation.x = Math.PI / 2;
    g.add(ring);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), makeMat('#f43f5e', { emissive: '#f43f5e', emissiveIntensity: 2.4 }));
    eye.position.set(0, 1.65, -0.62);
    g.add(eye);
  } else if (e.kind === 'wisp') {
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.55, 12, 10), makeMat('#38e8ff', { emissive: '#0ea5e9', emissiveIntensity: 1.6, transparent: true, opacity: 0.88 }));
    body.position.y = 1.35;
    g.add(body);
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.05, 6, 18), makeMat('#f5b942', { emissive: '#f5b942', emissiveIntensity: 1.1 }));
    halo.name = 'spinRings';
    halo.position.y = 1.35;
    halo.rotation.x = Math.PI / 2.4;
    g.add(halo);
  } else if (e.kind === 'juggernaut') {
    const iron = new THREE.Mesh(new THREE.BoxGeometry(1.45, 1.85, 1.15), makeMat('#475569', { metalness: 0.75, roughness: 0.35 }));
    iron.position.y = 1.1;
    iron.castShadow = true;
    g.add(iron);
    const core = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.45, 0.2), makeMat('#fb923c', { emissive: '#fb923c', emissiveIntensity: 2.2 }));
    core.position.set(0, 1.25, -0.55);
    g.add(core);
  } else if (e.kind === 'stalker') {
    const body = new THREE.Mesh(new THREE.ConeGeometry(0.54, 1.85, 7), makeMat('#1e293b', { roughness: 0.65 }));
    body.position.y = 0.98;
    body.castShadow = true;
    g.add(body);
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.08, 0.14), makeMat('#fb7185', { emissive: '#f43f5e', emissiveIntensity: 2.4 }));
    eye.position.set(0, 1.48, -0.24);
    g.add(eye);
    for (const side of [-1, 1]) {
      const dag = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 1.05), makeMat('#38e8ff', { emissive: '#38e8ff', emissiveIntensity: 1.8 }));
      dag.position.set(side * 0.56, 0.95, -0.45);
      g.add(dag);
    }
  } else {
    // pyro, frost, bomber, sentinel
    const col = e.kind === 'pyro' ? '#ea580c' : e.kind === 'frost' ? '#38bdf8' : e.kind === 'bomber' ? '#ef4444' : '#f5b942';
    const mesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.72), makeMat(col, { emissive: col, emissiveIntensity: 0.9, roughness: 0.35 }));
    mesh.position.y = 1.25;
    mesh.castShadow = true;
    g.add(mesh);
  }

  if (e.isElite) {
    const crown = new THREE.Mesh(
      new THREE.RingGeometry(0.95, 1.12, 24),
      new THREE.MeshBasicMaterial({ color: '#f5b942', side: THREE.DoubleSide, transparent: true, opacity: 0.72 })
    );
    crown.rotation.x = -Math.PI / 2;
    crown.position.y = 0.06;
    g.add(crown);
  }

  return g;
}
