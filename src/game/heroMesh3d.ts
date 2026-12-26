import * as THREE from 'three';
import { DYE_MAP, GEAR_MAP, type DyeId, type GearSlot } from './armory';
import {
  addInkOutline,
  createRuneScriptRingTexture,
  createWeatheredStoneTexture,
  makeToonMat,
} from './toonStyle';
import type { Enemy } from './types';

function makeMat(
  color: string | number,
  opts?: {
    emissive?: string | number;
    emissiveIntensity?: number;
    metalness?: number;
    roughness?: number;
    transparent?: boolean;
    opacity?: number;
    side?: THREE.Side;
    map?: THREE.Texture;
  }
): THREE.Material {
  // Cel-shaded painterly toon material for every character, weapon, and sculpted stone titan!
  return makeToonMat(color, {
    emissive: opts?.emissive,
    emissiveIntensity: opts?.emissiveIntensity,
    transparent: opts?.transparent,
    opacity: opts?.opacity,
    side: opts?.side,
    map: opts?.map,
  });
}

function inked(mesh: THREE.Mesh, thickness = 1.06, outlineColor = '#070e13'): THREE.Mesh {
  return addInkOutline(mesh, thickness, outlineColor);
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
 * High-Craft Sculpted Cel-Shaded 3D Articulated Kaelen Rig (Zelda BotW × Genshin Impact style).
 * Features full two-bone limbs (thigh -> knee -> shin -> boot, upperArm -> elbow -> forearm -> hand),
 * anatomical torso + hips + turn-banking + proper athletic running/sprinting/jump/landing kinematics,
 * live Cosmetic Overrides & Hide-Slot Visibility, multi-panel billowing cloak tails,
 * Twin Flowing 3D Luminous Stardust Scarves, and 3D Astral Paraglider Wings!
 */
export class HeroRig3D {
  public readonly root = new THREE.Group();
  private hipsPivot = new THREE.Group();
  private torsoPivot = new THREE.Group();

  // Articulated Two-Bone Legs (Thigh -> Knee -> Shin + Boot)
  private thighL = new THREE.Group();
  private kneeL = new THREE.Group();
  private footL = new THREE.Group();
  private thighR = new THREE.Group();
  private kneeR = new THREE.Group();
  private footR = new THREE.Group();

  // Articulated Two-Bone Arms (UpperArm -> Elbow -> Forearm + Hand)
  private armL = new THREE.Group();
  private elbowL = new THREE.Group();
  private armR = new THREE.Group();
  private elbowR = new THREE.Group();

  private headGroup = new THREE.Group();
  private armorGroup = new THREE.Group();
  private cloakGroup = new THREE.Group();
  private cloakTailSegs: THREE.Group[] = [];
  private weaponGroup = new THREE.Group();
  private gliderGroup = new THREE.Group();
  private auraRing: THREE.Mesh;
  private parryShield: THREE.Mesh;
  private haloGroup: THREE.Group | null = null;
  private scarfSegsA: THREE.Mesh[] = [];
  private scarfSegsB: THREE.Mesh[] = [];
  private weaponBladeMat: THREE.MeshToonMaterial | null = null;
  private weaponHidden = false;
  private lastVisualSig = '';

  constructor(private isClone = false) {
    this.hipsPivot.position.y = 0.98;
    this.root.add(this.hipsPivot);

    // Pelvis / Belt Hip Block
    const pantMat = makeMat(isClone ? '#0e364f' : '#182234');
    const bootMat = makeMat(isClone ? '#0b2538' : '#121826');
    const trimMat = makeMat(isClone ? '#38e8ff' : '#d8a642', { emissive: '#6e4e12', emissiveIntensity: 0.25 });
    const leatherMat = makeMat(isClone ? '#134e4a' : '#3b2820');

    const pelvis = inked(new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.24, 0.24, 8), pantMat), 1.07);
    this.hipsPivot.add(pelvis);

    const belt = inked(new THREE.Mesh(new THREE.CylinderGeometry(0.295, 0.285, 0.11, 10), leatherMat), 1.05);
    belt.position.y = 0.08;
    this.hipsPivot.add(belt);
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.11, 0.08), trimMat);
    buckle.position.set(0, 0.08, -0.28);
    this.hipsPivot.add(buckle);

    // Build Left & Right Two-Bone Articulated Legs (Thigh -> Knee Guard -> Greave Shin -> Angled Boot)
    const thighGeo = new THREE.CylinderGeometry(0.135, 0.105, 0.48, 8);
    const kneeGeo = new THREE.OctahedronGeometry(0.115, 0);
    const shinGeo = new THREE.CylinderGeometry(0.105, 0.088, 0.46, 8);
    const bootGeo = new THREE.BoxGeometry(0.18, 0.14, 0.34);

    for (const [thigh, knee, foot, x] of [
      [this.thighL, this.kneeL, this.footL, -0.175],
      [this.thighR, this.kneeR, this.footR, 0.175],
    ] as [THREE.Group, THREE.Group, THREE.Group, number][]) {
      thigh.position.set(x, -0.05, 0);
      const tMesh = inked(new THREE.Mesh(thighGeo, pantMat), 1.08);
      tMesh.position.y = -0.23;
      tMesh.castShadow = !isClone;
      thigh.add(tMesh);

      knee.position.set(0, -0.47, 0);
      const kCap = inked(new THREE.Mesh(kneeGeo, trimMat), 1.08);
      kCap.position.set(0, 0.01, -0.07);
      knee.add(kCap);

      const sMesh = inked(new THREE.Mesh(shinGeo, bootMat), 1.08);
      sMesh.position.y = -0.22;
      sMesh.castShadow = !isClone;
      knee.add(sMesh);

      const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.118, 0.112, 0.08, 8), trimMat);
      cuff.position.y = -0.08;
      knee.add(cuff);

      foot.position.set(0, -0.45, 0);
      const bMesh = inked(new THREE.Mesh(bootGeo, bootMat), 1.07);
      bMesh.position.set(0, -0.03, -0.06);
      foot.add(bMesh);
      knee.add(foot);

      thigh.add(knee);
      this.hipsPivot.add(thigh);
    }

    // Upper Torso Pivot (sits atop pelvis for realistic running forward-lean & counter-twist!)
    this.torsoPivot.position.set(0, 0.1, 0);
    this.hipsPivot.add(this.torsoPivot);

    this.armorGroup.position.set(0, 0.44, 0);
    this.torsoPivot.add(this.armorGroup);

    this.cloakGroup.position.set(0, 0.72, 0.16);
    this.torsoPivot.add(this.cloakGroup);

    this.headGroup.position.set(0, 1.04, 0);
    this.torsoPivot.add(this.headGroup);

    // Two-Bone Articulated Left & Right Arms (Upper Arm -> Elbow -> Bracer Forearm -> Hand)
    const upperArmGeo = new THREE.CylinderGeometry(0.095, 0.082, 0.4, 8);
    const forearmGeo = new THREE.CylinderGeometry(0.082, 0.072, 0.38, 8);
    const handGeo = new THREE.BoxGeometry(0.11, 0.12, 0.12);
    const sleeveMat = makeMat(isClone ? '#0f364d' : '#1e2c42');
    const bracerMat = makeMat(isClone ? '#164e63' : '#2a3a54');

    for (const [arm, elbow, side] of [
      [this.armL, this.elbowL, -1],
      [this.armR, this.elbowR, 1],
    ] as [THREE.Group, THREE.Group, number][]) {
      arm.position.set(side * 0.42, 0.72, 0);
      const uMesh = inked(new THREE.Mesh(upperArmGeo, sleeveMat), 1.09);
      uMesh.position.y = -0.18;
      arm.add(uMesh);

      elbow.position.set(0, -0.38, 0);
      const fMesh = inked(new THREE.Mesh(forearmGeo, bracerMat), 1.09);
      fMesh.position.y = -0.17;
      elbow.add(fMesh);
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.086, 0.07, 8), trimMat);
      band.position.y = -0.25;
      elbow.add(band);
      const hand = inked(new THREE.Mesh(handGeo, leatherMat), 1.08);
      hand.position.y = -0.37;
      elbow.add(hand);

      arm.add(elbow);
      this.torsoPivot.add(arm);
    }

    // Attach weapon cleanly inside Right Hand!
    this.weaponGroup.position.set(0.03, -0.37, -0.06);
    this.elbowR.add(this.weaponGroup);

    // Zelda × Genshin Luminous Astral Paraglider Wings (hidden unless gliding!)
    this.buildParaglider();
    this.gliderGroup.position.set(0, 1.62, 0.05);
    this.gliderGroup.visible = false;
    this.torsoPivot.add(this.gliderGroup);

    // Twin Flowing 3D Luminous Stardust Scarves (10 segments + 8 segments)
    const segGeo = new THREE.BoxGeometry(0.19, 0.038, 0.35);
    for (let i = 0; i < 9; i++) {
      const s = 1 - i * 0.075;
      const m = new THREE.Mesh(
        segGeo,
        makeMat('#38e8ff', {
          emissive: '#38e8ff',
          emissiveIntensity: 1.65 - i * 0.1,
          transparent: true,
          opacity: 0.92 - i * 0.08,
        })
      );
      m.scale.set(s, 1, 1.05);
      this.scarfSegsA.push(m);
      this.torsoPivot.add(m);
    }
    for (let i = 0; i < 7; i++) {
      const s = 0.88 - i * 0.085;
      const m = new THREE.Mesh(
        segGeo,
        makeMat('#f5b942', {
          emissive: '#f5b942',
          emissiveIntensity: 1.5 - i * 0.12,
          transparent: true,
          opacity: 0.86 - i * 0.09,
        })
      );
      m.scale.set(s, 1, 0.98);
      this.scarfSegsB.push(m);
      this.torsoPivot.add(m);
    }

    // Resonance / Masterwork Ground Rune Halo
    const haloGeo = new THREE.RingGeometry(0.84, 0.98, 32);
    this.auraRing = new THREE.Mesh(
      haloGeo,
      new THREE.MeshBasicMaterial({ color: '#fde047', transparent: true, opacity: 0.58, side: THREE.DoubleSide })
    );
    this.auraRing.rotation.x = -Math.PI / 2;
    this.auraRing.position.y = 0.06;
    this.auraRing.visible = false;
    this.root.add(this.auraRing);

    // Hexagonal Golden Parry Ward Shield
    const shieldGeo = new THREE.CylinderGeometry(1.18, 1.18, 0.08, 6);
    this.parryShield = new THREE.Mesh(
      shieldGeo,
      new THREE.MeshBasicMaterial({ color: '#fde047', transparent: true, opacity: 0.48, side: THREE.DoubleSide })
    );
    this.parryShield.rotation.x = Math.PI / 2;
    this.parryShield.position.set(0, 0.5, -0.95);
    this.parryShield.visible = false;
    this.torsoPivot.add(this.parryShield);
  }

  private buildParaglider(): void {
    const barMat = makeMat('#f5b942', { emissive: '#a16207', emissiveIntensity: 0.55 });
    const bar = inked(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 3.0, 8), barMat), 1.08);
    bar.rotation.z = Math.PI / 2;
    this.gliderGroup.add(bar);

    const wingShape = new THREE.Shape();
    wingShape.moveTo(0, 0);
    wingShape.quadraticCurveTo(0.95, 0.42, 1.85, -0.12);
    wingShape.quadraticCurveTo(1.25, -0.64, 0.62, -0.48);
    wingShape.lineTo(0, -0.85);
    wingShape.closePath();

    const wingGeo = new THREE.ShapeGeometry(wingShape);
    const wingMat = makeMat('#38e8ff', {
      emissive: '#38e8ff',
      emissiveIntensity: 1.45,
      transparent: true,
      opacity: 0.78,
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
      g.remove(g.children.pop()!);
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
      const mat = m.material as THREE.MeshToonMaterial;
      mat.color.set(this.isClone ? '#fde047' : i < 4 ? dye.scarfA : dye.scarfB);
      mat.emissive.set(this.isClone ? '#fde047' : i < 4 ? dye.scarfA : dye.scarfB);
    });
    this.scarfSegsB.forEach((m, i) => {
      const mat = m.material as THREE.MeshToonMaterial;
      mat.color.set(this.isClone ? '#38e8ff' : i < 3 ? dye.scarfB : dye.scarfA);
      mat.emissive.set(this.isClone ? '#38e8ff' : i < 3 ? dye.scarfB : dye.scarfA);
    });

    this.auraRing.visible = !this.isClone && (v.hasResonance || v.hasMasterwork);
    (this.auraRing.material as THREE.MeshBasicMaterial).color.set(v.hasResonance ? dye.scarfA : '#fde047');

    // ---- 1. SCULPTED ANATOMICAL ARMOR CUIRASS (OR SLEEK HIDDEN UNDER-TUNIC) ----
    this.clearGroup(this.armorGroup);
    if (v.hidden.armor) {
      const tunic = inked(
        new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.24, 0.78, 10), makeMat(this.isClone ? '#0f364d' : '#1b263b')),
        1.07
      );
      tunic.castShadow = !this.isClone;
      this.armorGroup.add(tunic);
      const sash = new THREE.Mesh(
        new THREE.CylinderGeometry(0.28, 0.27, 0.14, 10),
        makeMat(dye.scarfA, { emissive: dye.scarfA, emissiveIntensity: 0.45 })
      );
      sash.position.y = -0.24;
      this.armorGroup.add(sash);
    } else {
      const aStyle = arm?.style ?? 'brigandine';
      const primary = this.isClone ? '#0e3a54' : (arm?.primaryColor ?? '#243248');
      const trim = this.isClone ? '#38e8ff' : (arm?.trimColor ?? '#d4a348');
      const plateMat = makeMat(primary);
      const trimMat = makeMat(trim, { emissive: trim, emissiveIntensity: aStyle === 'sovereign_plate' ? 0.55 : 0.28 });

      // Tapered athletic chest cuirass
      const chest = inked(new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.26, 0.8, 8), plateMat), 1.07);
      chest.scale.set(1.12, 1, 0.84);
      chest.castShadow = !this.isClone;
      this.armorGroup.add(chest);

      // Sculpted Pectoral Breastplate Facets
      for (const side of [-1, 1]) {
        const pec = inked(new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.28, 0.14), plateMat), 1.06);
        pec.position.set(side * 0.14, 0.16, -0.24);
        pec.rotation.y = side * -0.22;
        this.armorGroup.add(pec);
      }

      // Luminous Chest Rune Core Gem
      const core = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.115),
        makeMat(dye.scarfA, { emissive: dye.scarfA, emissiveIntensity: 2.2 })
      );
      core.position.set(0, 0.14, -0.32);
      this.armorGroup.add(core);

      // Layered Sculpted Shoulder Pauldrons
      const pRadius = aStyle === 'sovereign_plate' || aStyle === 'heavy_plate' || aStyle === 'drake_mail' ? 0.25 : 0.2;
      for (const side of [-1, 1]) {
        const pauldron = inked(new THREE.Mesh(new THREE.SphereGeometry(pRadius, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.62), plateMat), 1.07);
        pauldron.position.set(side * 0.45, 0.3, 0);
        pauldron.rotation.z = side * -0.4;
        this.armorGroup.add(pauldron);

        const pRim = new THREE.Mesh(new THREE.TorusGeometry(pRadius * 0.9, 0.028, 6, 16), trimMat);
        pRim.position.set(side * 0.45, 0.25, 0);
        pRim.rotation.x = Math.PI / 2;
        pRim.rotation.y = side * 0.35;
        this.armorGroup.add(pRim);
      }

      // Armored Side Hip Tassets (Zelda / Genshin knight skirt plates)
      for (const side of [-1, 1]) {
        const tasset = inked(new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.32, 0.24), plateMat), 1.07);
        tasset.position.set(side * 0.28, -0.44, 0.02);
        tasset.rotation.z = side * 0.22;
        this.armorGroup.add(tasset);
      }

      // Draped High Scarf Collar
      const collar = inked(new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.085, 8, 18), makeMat(dye.scarfA, { emissive: dye.scarfA, emissiveIntensity: 0.45 })), 1.06);
      collar.rotation.x = Math.PI / 2;
      collar.position.y = 0.42;
      this.armorGroup.add(collar);
    }

    // ---- 2. SCULPTED HEAD + HELM (OR UNHOODED ANIME HAIR WHEN HIDDEN!) ----
    this.clearGroup(this.headGroup);
    this.haloGroup = null;
    const skinMat = makeMat(this.isClone ? '#164e63' : '#f1c7a5');
    const face = inked(new THREE.Mesh(new THREE.SphereGeometry(0.25, 12, 10), skinMat), 1.06);
    face.scale.set(0.95, 1.05, 0.96);
    this.headGroup.add(face);

    // Expressive Glowing Astral Eyes
    const eyeMat = makeMat(this.isClone ? '#fde047' : dye.scarfA, { emissive: this.isClone ? '#fde047' : dye.scarfA, emissiveIntensity: 2.3 });
    for (const ex of [-0.082, 0.082]) {
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.036, 0.04), eyeMat);
      eye.position.set(ex, 0.015, -0.235);
      this.headGroup.add(eye);
    }

    if (v.hidden.helm) {
      // Sculpted Layered Windswept Anime Hair (Link / Genshin Traveler silhouette!)
      const hairMat = makeMat(this.isClone ? '#38e8ff' : '#1b263b');
      const crown = inked(new THREE.Mesh(new THREE.SphereGeometry(0.275, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.65), hairMat), 1.06);
      crown.position.set(0, 0.05, 0.02);
      this.headGroup.add(crown);
      // Sweeping front bangs & flowing back hair spikes
      for (const [hx, hy, hz, rx, rz, scale] of [
        [-0.12, 0.08, -0.22, 0.45, 0.3, 0.72],
        [0.02, 0.1, -0.24, 0.55, -0.1, 0.75],
        [0.14, 0.07, -0.21, 0.42, -0.35, 0.7],
        [-0.14, 0.02, 0.24, -0.5, 0.22, 1.0],
        [0, 0.06, 0.27, -0.62, 0, 1.15],
        [0.14, 0.02, 0.24, -0.5, -0.22, 1.0],
      ]) {
        const lock = inked(new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.32, 5), hairMat), 1.07);
        lock.position.set(hx, hy, hz);
        lock.rotation.set(rx, 0, rz);
        lock.scale.setScalar(scale);
        this.headGroup.add(lock);
      }
    } else {
      const hStyle = hlm?.style ?? 'hood';
      const darkFace = new THREE.Mesh(new THREE.SphereGeometry(0.242, 10, 8), makeMat('#0a101d'));
      darkFace.position.z = -0.01;
      this.headGroup.add(darkFace);

      if (hStyle === 'hood') {
        // Dramatic Sculpted Ranger/Chronoblade Hood (cleanly encloses head from behind with draped pointed tail!)
        const hoodMat = makeMat(this.isClone ? '#0e364f' : (hlm?.primaryColor ?? '#1f2b3f'));
        const cowlDom = inked(new THREE.Mesh(new THREE.SphereGeometry(0.31, 12, 10), hoodMat), 1.06);
        cowlDom.position.set(0, 0.04, 0.04);
        cowlDom.scale.set(1.04, 1.06, 1.12);
        this.headGroup.add(cowlDom);
        const hoodTail = inked(new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.56, 8), hoodMat), 1.06);
        hoodTail.position.set(0, 0.08, 0.28);
        hoodTail.rotation.x = 1.05;
        this.headGroup.add(hoodTail);
        const rim = new THREE.Mesh(
          new THREE.TorusGeometry(0.275, 0.032, 6, 16),
          makeMat(hlm?.trimColor ?? '#d8a642', { emissive: '#92400e', emissiveIntensity: 0.35 })
        );
        rim.position.set(0, 0.02, -0.15);
        this.headGroup.add(rim);
      } else if (hStyle === 'visor') {
        const helm = inked(new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), makeMat(hlm?.primaryColor ?? '#1d3557')), 1.06);
        this.headGroup.add(helm);
        const visor = new THREE.Mesh(
          new THREE.BoxGeometry(0.4, 0.1, 0.18),
          makeMat(hlm?.energyColor ?? '#38e8ff', { emissive: hlm?.energyColor ?? '#38e8ff', emissiveIntensity: 2.3 })
        );
        visor.position.set(0, 0.02, -0.22);
        this.headGroup.add(visor);
      } else if (hStyle === 'horned_crown') {
        const crownMat = makeMat(hlm?.trimColor ?? '#f97316', { emissive: hlm?.energyColor ?? '#ea580c', emissiveIntensity: 1.5 });
        const helm = inked(new THREE.Mesh(new THREE.SphereGeometry(0.27, 10, 8), makeMat(hlm?.primaryColor ?? '#2b1514')), 1.06);
        this.headGroup.add(helm);
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * Math.PI * 2;
          const sp = inked(new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.3, 4), crownMat), 1.08);
          sp.position.set(Math.cos(a) * 0.22, 0.28, Math.sin(a) * 0.22);
          this.headGroup.add(sp);
        }
      } else {
        // Archon's Astrolabe Halo ('halo_crown')
        const goldMat = makeMat(hlm?.trimColor ?? '#f5b942', { emissive: '#f5b942', emissiveIntensity: 1.4 });
        const helm = inked(new THREE.Mesh(new THREE.SphereGeometry(0.275, 12, 10), makeMat(hlm?.primaryColor ?? '#1b2e4d')), 1.06);
        this.headGroup.add(helm);
        this.haloGroup = new THREE.Group();
        this.haloGroup.position.set(0, 0.22, 0.28);
        this.haloGroup.add(new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.036, 8, 28), goldMat));
        this.haloGroup.add(new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.024, 6, 24), makeMat(hlm?.energyColor ?? '#38e8ff', { emissive: hlm?.energyColor ?? '#38e8ff', emissiveIntensity: 2.0 })));
        this.headGroup.add(this.haloGroup);
      }
    }

    // ---- 3. ARTICULATED MULTI-SEGMENT FLOWING CLOAK / SERAPH WINGS ----
    this.clearGroup(this.cloakGroup);
    this.cloakTailSegs = [];
    if (!v.hidden.cloak) {
      const cStyle = clk?.style ?? 'tattered';
      const cCol = this.isClone ? '#0f364d' : (clk?.primaryColor ?? '#263448');
      const cloakMat = makeMat(cCol, { side: THREE.DoubleSide });

      // 3-segment articulated billowing cloak/coat tail that flows behind Kaelen while running!
      let parent: THREE.Object3D = this.cloakGroup;
      for (let i = 0; i < 3; i++) {
        const seg = new THREE.Group();
        seg.position.set(0, i === 0 ? 0 : -0.34, i === 0 ? 0.04 : 0.05);
        const w = (cStyle === 'royal_cape' ? 0.72 : 0.64) + i * 0.14;
        const panel = inked(new THREE.Mesh(new THREE.BoxGeometry(w, 0.36, 0.05), cloakMat), 1.06);
        panel.position.y = -0.17;
        seg.add(panel);
        parent.add(seg);
        this.cloakTailSegs.push(seg);
        parent = seg;
      }

      if (cStyle === 'seraph_wings') {
        const wingMat = makeMat(clk?.energyColor ?? '#fde047', { emissive: clk?.trimColor ?? '#f5b942', emissiveIntensity: 1.65, transparent: true, opacity: 0.88, side: THREE.DoubleSide });
        for (const side of [-1, 1]) {
          for (let f = 0; f < 3; f++) {
            const feather = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.92 - f * 0.15, 0.04), wingMat);
            feather.position.set(side * (0.48 + f * 0.25), 0.16 - f * 0.12, 0.14 + f * 0.04);
            feather.rotation.z = side * (-0.52 - f * 0.24);
            this.cloakGroup.add(feather);
          }
        }
      }
    }

    // ---- 4. SCULPTED LIGHTNING-WREATHED CHRONOBLADE WEAPON ----
    this.clearGroup(this.weaponGroup);
    this.weaponHidden = v.hidden.weapon;
    const wStyle = wpn?.style ?? 'katana';
    const wEnergy = this.isClone ? '#fde047' : (wpn?.energyColor ?? dye.scarfA);
    const wMetal = wStyle === 'greatblade' ? '#92400e' : wStyle === 'odachi' ? '#e0f2fe' : '#e2e8f0';
    const len = wStyle === 'odachi' ? 2.18 : wStyle === 'greatblade' ? 1.98 : wStyle === 'astral_glaive' ? 2.15 : 1.72;
    const width = wStyle === 'greatblade' ? 0.21 : 0.095;

    const hilt = inked(new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.42, 6), makeMat('#241812')), 1.12);
    hilt.rotation.x = Math.PI / 2;
    hilt.position.z = 0.12;
    this.weaponGroup.add(hilt);

    const guard = inked(new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.075, 0.085), makeMat(wpn?.trimColor ?? '#f5b942', { emissive: '#92400e', emissiveIntensity: 0.45 })), 1.08);
    guard.position.z = -0.06;
    this.weaponGroup.add(guard);

    const blade = inked(new THREE.Mesh(new THREE.BoxGeometry(0.048, width, len), makeMat(wMetal)), 1.08);
    blade.position.z = -len * 0.5 - 0.08;
    this.weaponGroup.add(blade);

    const edgeMat = makeToonMat(wEnergy, {
      emissive: wEnergy,
      emissiveIntensity: v.hasMasterwork ? 2.7 : 2.0,
      transparent: true,
      opacity: 0.94,
    });
    this.weaponBladeMat = edgeMat;
    const edge = new THREE.Mesh(new THREE.BoxGeometry(0.075, width * 0.48, len * 1.02), edgeMat);
    edge.position.set(0, -width * 0.35, -len * 0.5 - 0.08);
    this.weaponGroup.add(edge);

    // Crackling 3D Cyan-Gold Lightning Arcs dancing along Kaelen's Chronoblade!
    const sparkGroup = new THREE.Group();
    sparkGroup.name = 'bladeLightning';
    const sparkMat = makeMat('#7dd3fc', { emissive: '#38e8ff', emissiveIntensity: 3.0, transparent: true, opacity: 0.88 });
    for (let s = 0; s < 3; s++) {
      const seg = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.032, len * 0.36), sparkMat);
      seg.position.set((s - 1) * 0.07, s % 2 === 0 ? 0.06 : -0.06, -0.35 - s * (len * 0.28));
      seg.rotation.z = (s - 1) * 0.5;
      seg.rotation.y = s % 2 === 0 ? 0.22 : -0.22;
      sparkGroup.add(seg);
    }
    this.weaponGroup.add(sparkGroup);

    if (wStyle === 'astral_glaive') {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.24, 0.032, 6, 18),
        makeMat('#fde047', { emissive: '#fde047', emissiveIntensity: 1.7 })
      );
      ring.position.set(0, 0, -0.52);
      this.weaponGroup.add(ring);
    }
  }

  /**
   * PROPER TWO-BONE ATHLETIC RUNNING / SPRINTING / JUMP / GLIDE / LAND / COMBO ANIMATION!
   */
  public updatePose(params: {
    time: number;
    moving: boolean;
    sprinting: boolean;
    walkCycle: number;
    runBlend?: number;
    landSquash?: number;
    turnBank?: number;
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
    const blend = params.runBlend ?? (params.moving ? 1 : 0);
    const sprintBoost = params.sprinting ? 1.24 : 1.0;
    const gearArt = params.gearArtAnim ?? 0;
    const comboStep = params.comboStep ?? 0;
    const inFlurry = (params.flurryTimer ?? 0) > 0;
    const landSq = params.landSquash ?? 0;
    const phase = params.walkCycle;

    // ---- 1. TWO-BONE ATHLETIC LEGS (Right-Hand Three.js: +X swings -Y thigh FORWARD/-Z, -X bends knee BACKWARD/+Z!) ----
    if (params.z > 1 || gearArt > 0.12) {
      if (params.gliding) {
        // Zelda Paraglider airborne trail pose (legs trailing cleanly backward/+Z!)
        this.thighL.rotation.x = -0.28 + Math.sin(t * 3.5) * 0.08;
        this.kneeL.rotation.x = -0.58;
        this.footL.rotation.x = -0.25;
        this.thighR.rotation.x = -0.46 - Math.sin(t * 3.5) * 0.08;
        this.kneeR.rotation.x = -0.74;
        this.footR.rotation.x = -0.3;
      } else {
        // Athletic jump pose (lead knee driven up/forward, rear leg tucked cleanly backward!)
        this.thighL.rotation.x = 0.72;
        this.kneeL.rotation.x = -1.18;
        this.footL.rotation.x = -0.22;
        this.thighR.rotation.x = -0.36;
        this.kneeR.rotation.x = -0.78;
        this.footR.rotation.x = -0.2;
      }
    } else if (blend > 0.02) {
      // AUTHENTIC HUMAN RUNNING GAIT CYCLE (forward thigh drive + sharp backward heel kick!)
      const amp = (params.sprinting ? 0.96 : 0.74) * blend;
      const sL = Math.sin(phase);
      const sR = Math.sin(phase + Math.PI);

      // Left Leg: +X swings thigh FORWARD (-Z); -X bends shin BACKWARD (+Z) like a real knee!
      this.thighL.rotation.x = sL * amp + landSq * 0.35;
      const kickL = Math.max(0, -Math.sin(phase - 0.65)) * (params.sprinting ? 1.45 : 1.08) * blend;
      const stanceBendL = Math.max(0, sL) * 0.24 * blend;
      this.kneeL.rotation.x = -(kickL + stanceBendL + landSq * 0.55);
      this.footL.rotation.x = -Math.max(0, -sL) * 0.38 * blend;

      // Right Leg (exact 180° opposite phase!)
      this.thighR.rotation.x = sR * amp + landSq * 0.35;
      const kickR = Math.max(0, -Math.sin(phase + Math.PI - 0.65)) * (params.sprinting ? 1.45 : 1.08) * blend;
      const stanceBendR = Math.max(0, sR) * 0.24 * blend;
      this.kneeR.rotation.x = -(kickR + stanceBendR + landSq * 0.55);
      this.footR.rotation.x = -Math.max(0, -sR) * 0.38 * blend;
    } else {
      // Heroic Combat-Ready Breathing Idle Stance (slight athletic knee flex, staggered feet!)
      this.thighL.rotation.x = 0.1 + landSq * 0.42;
      this.kneeL.rotation.x = -(0.16 + landSq * 0.72);
      this.footL.rotation.x = 0.06;
      this.thighR.rotation.x = -0.12 + landSq * 0.42;
      this.kneeR.rotation.x = -(0.14 + landSq * 0.72);
      this.footR.rotation.x = 0.06;
    }

    // ---- 2. HIPS VERTICAL BOUNCE, FORWARD RUN LEAN (-X = lean into -Z!), COUNTER-TWIST & TURN BANKING ----
    const strideBounce = params.z > 1 ? 0 : Math.abs(Math.sin(phase)) * (params.sprinting ? 0.16 : 0.1) * blend;
    const idleBreath = Math.sin(t * 2.7) * 0.032 * (1 - blend);
    const artHop = gearArt > 0 ? Math.sin((gearArt / 0.52) * Math.PI) * 0.8 : 0;
    this.hipsPivot.position.y = 0.98 + strideBounce + idleBreath + artHop - landSq * 0.18;
    this.hipsPivot.rotation.z = -(params.turnBank ?? 0) * 0.75 * blend;
    this.hipsPivot.rotation.y = Math.sin(phase) * 0.16 * blend;

    // Negative X tilts +Y torso heroically FORWARD (-Z) when sprinting!
    this.torsoPivot.rotation.x = params.gliding
      ? -0.22
      : gearArt > 0
        ? -0.26
        : -(params.sprinting ? 0.32 : 0.17) * blend - landSq * 0.22;

    if (gearArt > 0) {
      const pArt = 1 - gearArt / 0.52;
      this.torsoPivot.rotation.y = pArt * Math.PI * 2;
    } else if (params.attackSwingTimer > 0 && comboStep === 2) {
      const prog = 1 - params.attackSwingTimer / 0.22;
      this.torsoPivot.rotation.y = prog * Math.PI * 2 * params.attackSwingDir;
    } else if (params.attackSwingTimer > 0) {
      const prog = 1 - params.attackSwingTimer / 0.22;
      this.torsoPivot.rotation.y = params.attackSwingDir * (-0.42 + prog * 0.92);
    } else {
      // Natural athletic torso counter-twist opposing leg stride!
      this.torsoPivot.rotation.y = -Math.sin(phase) * 0.22 * blend;
    }

    // Keep head level looking straight down the path despite forward torso lean!
    this.headGroup.rotation.x = -this.torsoPivot.rotation.x * 0.76;
    this.headGroup.rotation.y = -this.torsoPivot.rotation.y * 0.45;

    // ---- 3. TWO-BONE ARMS + PARAGLIDER + COMBO / GEAR ART ANIMATION ----
    this.gliderGroup.visible = params.gliding;
    if (params.gliding) {
      this.gliderGroup.rotation.z = Math.sin(t * 4.5) * 0.06;
      this.armL.rotation.set(2.65, 0, 0.35);
      this.elbowL.rotation.set(0.25, 0, 0);
      this.armR.rotation.set(2.65, 0, -0.35);
      this.elbowR.rotation.set(0.25, 0, 0);
      this.weaponGroup.visible = false;
    } else {
      const activeCombat = params.attackSwingTimer > 0 || params.parryTimer > 0 || gearArt > 0;
      this.weaponGroup.visible = !this.weaponHidden || activeCombat;

      // Left arm pumps in counter-phase to Left Leg (+X swings forward/-Z, +X bends elbow forward!)
      const armPump = -Math.sin(phase) * (params.sprinting ? 0.92 : 0.68) * blend;
      this.armL.rotation.set(armPump + 0.12 * (1 - blend), 0, 0.14 + 0.08 * blend);
      this.elbowL.rotation.set(0.38 + (params.sprinting ? 1.1 : 0.82) * blend + Math.max(0, armPump) * 0.35, 0, 0);

      if (gearArt > 0) {
        const pArt = 1 - gearArt / 0.52;
        this.armR.rotation.set(2.35 - pArt * 2.85, -0.65 + pArt * 1.85, -0.18);
        this.elbowR.rotation.set(0.35, 0, 0);
        this.armL.rotation.x = 1.15;
      } else if (params.attackSwingTimer > 0) {
        const prog = 1 - params.attackSwingTimer / 0.22;
        if (comboStep === 1) {
          this.armR.rotation.set(0.45 + prog * 1.48, params.attackSwingDir * (1.3 - prog * 2.75), -0.2);
          this.elbowR.rotation.set(0.4, 0, 0);
        } else {
          this.armR.rotation.set(1.28 - prog * 0.65, params.attackSwingDir * (-1.5 + prog * 3.1), -0.15);
          this.elbowR.rotation.set(0.3, 0, 0);
        }
      } else if (params.parryTimer > 0) {
        this.armR.rotation.set(1.35, -0.88, -0.18);
        this.elbowR.rotation.set(0.75, 0, 0);
        this.armL.rotation.x = 1.1;
      } else if (params.sprinting && blend > 0.45) {
        // Iconic Genshin / Zelda sword-sprint trailing pose (sword arm sweeps cleanly BACKWARD/+Z!)
        this.armR.rotation.set(-0.68 - Math.sin(phase) * 0.2, 0.24, -0.24);
        this.elbowR.rotation.set(0.42, 0, 0);
      } else {
        // Natural athletic jog or relaxed idle guard with Chronoblade gleaming at Kaelen's side!
        this.armR.rotation.set(-armPump * 0.72 + 0.22 * (1 - blend) + Math.sin(t * 2.6) * 0.04, 0.18, -0.16);
        this.elbowR.rotation.set(0.45 + 0.55 * blend, 0, 0);
      }
    }

    // ---- 4. FLOWING ARTICULATED CLOAK TAILS (-X billows -Y cloak panels BACKWARD/+Z!) & TWIN SCARVES ----
    const windPower = 0.24 + blend * (params.sprinting ? 0.88 : 0.54) + (params.gliding ? 0.65 : 0);
    for (let i = 0; i < this.cloakTailSegs.length; i++) {
      const seg = this.cloakTailSegs[i];
      seg.rotation.x = -(0.18 + windPower * 0.4) + Math.sin(t * 6.4 * sprintBoost - i * 0.9) * (0.08 + windPower * 0.14);
      seg.rotation.z = Math.cos(t * 4.8 - i * 0.7) * 0.07;
    }

    for (let i = 0; i < this.scarfSegsA.length; i++) {
      const m = this.scarfSegsA[i];
      const frac = i / this.scarfSegsA.length;
      m.position.set(
        -0.16 - frac * 0.62 + Math.sin(t * 5.6 * sprintBoost - i * 0.6) * (0.13 + frac * 0.34),
        0.84 - frac * 0.18 + Math.cos(t * 4.5 - i * 0.5) * (0.07 + frac * 0.18),
        0.24 + i * (0.24 + windPower * 0.18)
      );
      m.rotation.y = Math.sin(t * 5.6 * sprintBoost - i * 0.6) * 0.35;
      m.rotation.x = 0.12 + Math.cos(t * 4.5 - i * 0.5) * 0.16;
    }
    for (let i = 0; i < this.scarfSegsB.length; i++) {
      const m = this.scarfSegsB[i];
      const frac = i / this.scarfSegsB.length;
      m.position.set(
        0.14 + frac * 0.54 + Math.cos(t * 5.0 * sprintBoost - i * 0.65) * (0.12 + frac * 0.3),
        0.78 - frac * 0.24 + Math.sin(t * 4.2 - i * 0.55) * (0.08 + frac * 0.16),
        0.22 + i * (0.22 + windPower * 0.17)
      );
      m.rotation.y = Math.cos(t * 5.0 * sprintBoost - i * 0.65) * 0.32;
      m.rotation.x = 0.15;
    }

    // ---- 5. LIGHTNING BLADE, PARRY SHIELD & RESONANCE HALO ----
    const spark = this.weaponGroup.getObjectByName('bladeLightning');
    if (spark) {
      spark.visible = this.weaponGroup.visible;
      spark.rotation.z = Math.sin(t * 36) * 0.55;
      const sPulse = inFlurry || gearArt > 0 || params.parryRiposteTimer > 0 ? 1.6 : 0.88 + Math.sin(t * 24) * 0.25;
      spark.scale.set(sPulse, sPulse, 1);
    }

    this.parryShield.visible = params.parryTimer > 0;
    if (this.weaponBladeMat) {
      this.weaponBladeMat.emissiveIntensity =
        params.parryRiposteTimer > 0 || inFlurry || gearArt > 0 ? 3.5 : 2.0 + Math.sin(t * 14) * 0.35;
    }

    if (this.haloGroup) {
      this.haloGroup.rotation.z = t * (inFlurry ? 2.8 : 1.1);
    }
    if (this.auraRing.visible) {
      this.auraRing.rotation.z = -t * (inFlurry || gearArt > 0 ? 2.6 : 0.85);
      this.auraRing.scale.setScalar(gearArt > 0 ? 1.45 : inFlurry ? 1.25 : 1.0);
    }
  }
}

/**
 * Helper: Builds a glowing inscribed cyan rune-script floating hoop (like the 6 luminous script rings
 * orbiting the Verdant Colossus in the user's reference photo!).
 */
function makeInscribedRuneHoop(radius: number, height: number, hexColor = '#38e8ff'): THREE.Group {
  const wrap = new THREE.Group();
  const bandTex = createRuneScriptRingTexture(hexColor);
  const bandMat = new THREE.MeshBasicMaterial({
    map: bandTex,
    color: '#ffffff',
    transparent: true,
    opacity: 0.95,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const band = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, height, 32, 1, true), bandMat);
  wrap.add(band);

  // Subtle bright inner luminous edge rails for crisp Bloom glow
  const edgeMat = new THREE.MeshBasicMaterial({
    color: hexColor,
    transparent: true,
    opacity: 0.88,
    blending: THREE.AdditiveBlending,
  });
  for (const ey of [-height * 0.42, height * 0.42]) {
    const rail = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.045, 6, 36), edgeMat);
    rail.rotation.x = Math.PI / 2;
    rail.position.y = ey;
    wrap.add(rail);
  }
  return wrap;
}

/**
 * High-Craft Sculpted Cel-Shaded 3D Boss & Enemy Mesh Builder!
 * Directly sculpts the Verdant Colossus from the user's attached Sunken Sanctum artwork:
 * layered anatomical stone chest & abs, beveled head with glowing cyan eyes, overhanging moss pauldrons,
 * cascading shoulder waterfalls, articulated 2-joint arms with 5-fingered stone hands,
 * swirling water-mist base, and 6 floating inscribed luminous cyan rune-script rings!
 */
export function createEnemyMesh3D(e: Enemy): THREE.Group {
  const g = new THREE.Group();

  if (e.kind === 'boss_verdant') {
    const stoneTex = createWeatheredStoneTexture('colossus_stone');
    const stoneMat = makeMat('#82998e', { map: stoneTex, emissive: '#0c2729', emissiveIntensity: 0.22 });
    const darkStoneMat = makeMat('#4c6059', { map: stoneTex });
    const mossMat = makeMat('#4b7f40', { emissive: '#14331d', emissiveIntensity: 0.15 });
    const eyeMat = new THREE.MeshBasicMaterial({ color: '#7df9ff' });
    const waterMat = new THREE.MeshBasicMaterial({
      color: '#7dd3fc',
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    // Dedicated Cyan Boss Aura Light illuminating its stone plates & wet flagstones cleanly without blowing out bloom!
    const bossLight = new THREE.PointLight(0x38e8ff, 2.0, 28);
    bossLight.position.set(0, 6.2, -4.5);
    g.add(bossLight);

    // Swirling Luminous Water-Mist Base (controlled turquoise mist so bloom never clips pure white!)
    const mistGroup = new THREE.Group();
    mistGroup.name = 'mistBase';
    for (let m = 0; m < 3; m++) {
      const mRing = new THREE.Mesh(
        new THREE.TorusGeometry(2.6 + m * 1.05, 0.32 - m * 0.05, 8, 32),
        new THREE.MeshBasicMaterial({
          color: m === 0 ? '#38e8ff' : '#0ea5e9',
          transparent: true,
          opacity: 0.22 - m * 0.05,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      mRing.rotation.x = Math.PI / 2;
      mRing.position.y = 0.22 + m * 0.12;
      mistGroup.add(mRing);
    }
    g.add(mistGroup);
    // Monumental Colossal Scale (towers ~14m high over the Sunken Sanctum courtyard just like the painting!)
    g.scale.setScalar(1.92);

    // Lower Half / Submerged Waist & Pelvis rising from the luminous water-mist
    const lowerWaist = inked(new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.85, 2.2, 8), darkStoneMat), 1.045);
    lowerWaist.position.y = 1.1;
    g.add(lowerWaist);

    // Layered Anatomical Carved Stone Torso (Upper Chest + Sculpted Pectoral Slabs + Segmented Stone Abs!)
    const coreChest = inked(new THREE.Mesh(new THREE.BoxGeometry(3.5, 2.55, 1.95), stoneMat), 1.04);
    coreChest.position.set(0, 3.85, 0.1);
    coreChest.castShadow = true;
    g.add(coreChest);

    // Left & Right Sculpted Angled Stone Pectoral Plates
    for (const side of [-1, 1]) {
      const pec = inked(new THREE.Mesh(new THREE.BoxGeometry(1.62, 1.35, 0.72), stoneMat), 1.045);
      pec.position.set(side * 0.92, 4.35, -0.92);
      pec.rotation.y = side * -0.18;
      pec.rotation.x = 0.08;
      g.add(pec);
    }
    // Glowing Cyan Rune Fissure down the sternum
    const chestCrack = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.45, 0.2), eyeMat);
    chestCrack.position.set(0, 4.15, -1.16);
    g.add(chestCrack);

    // Segmented Carved Stone Abdominal Blocks
    for (let row = 0; row < 2; row++) {
      for (const side of [-1, 1]) {
        const ab = inked(new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.62, 0.52), darkStoneMat), 1.05);
        ab.position.set(side * 0.56, 2.9 - row * 0.72, -0.82);
        g.add(ab);
      }
    }

    // Thick Sculpted Overhanging Moss Cushions across chest, collar & neck!
    for (const [mx, my, mz, sx, sy, sz] of [
      [-1.15, 5.15, -0.55, 1.25, 0.45, 0.95],
      [1.2, 5.05, -0.45, 1.15, 0.42, 0.9],
      [-0.35, 4.85, -0.95, 0.85, 0.36, 0.5],
      [0.45, 3.45, -0.95, 0.7, 0.3, 0.4],
    ]) {
      const moss = inked(new THREE.Mesh(new THREE.DodecahedronGeometry(0.7, 0), mossMat), 1.05);
      moss.position.set(mx, my, mz);
      moss.scale.set(sx, sy, sz);
      g.add(moss);
    }

    // Sculpted Angular Stone Golem Head (beveled cranium, recessed brow ridge, chin plate & twin fierce cyan eyes!)
    const headWrap = new THREE.Group();
    headWrap.name = 'bossHead';
    headWrap.position.set(0, 5.95, -0.35);
    const cranium = inked(new THREE.Mesh(new THREE.BoxGeometry(1.42, 1.68, 1.38), stoneMat), 1.05);
    headWrap.add(cranium);
    const crest = inked(new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.55, 1.46), darkStoneMat), 1.06);
    crest.position.set(0, 0.78, 0.05);
    headWrap.add(crest);
    const brow = inked(new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.34, 0.42), darkStoneMat), 1.05);
    brow.position.set(0, 0.28, -0.66);
    headWrap.add(brow);
    const chin = inked(new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.58, 0.45), stoneMat), 1.05);
    chin.position.set(0, -0.52, -0.62);
    headWrap.add(chin);
    // Ear-Disc Stone Hinges (just like the reference photo!)
    for (const side of [-1, 1]) {
      const ear = inked(new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.24, 10), darkStoneMat), 1.06);
      ear.rotation.z = Math.PI / 2;
      ear.position.set(side * 0.78, 0.1, 0);
      headWrap.add(ear);
    }
    // Fierce Slanted Glowing Cyan Eyes
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.16, 0.12), eyeMat);
      eye.position.set(side * 0.34, 0.04, -0.72);
      eye.rotation.z = side * 0.14;
      headWrap.add(eye);
    }
    g.add(headWrap);

    // Cascading Animated Waterfalls pouring out of the left shoulder crevice & chest (straight from your photo!)
    const waterfalls = new THREE.Group();
    waterfalls.name = 'waterfalls';
    const mainFall = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.48, 4.6, 8, 1, true), waterMat);
    mainFall.position.set(0.95, 2.75, -1.18);
    waterfalls.add(mainFall);
    const sideFall = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.32, 3.6, 8, 1, true), waterMat);
    sideFall.position.set(-1.35, 2.25, -1.05);
    waterfalls.add(sideFall);
    g.add(waterfalls);

    // Articulated TWO-BONE Colossal Stone Arms + 5-Fingered Articulated Stone Hands!
    for (const side of [-1, 1]) {
      const armPivot = new THREE.Group();
      armPivot.name = side < 0 ? 'leftArmPivot' : 'rightArmPivot';
      armPivot.position.set(side * 2.55, 5.05, -0.1);

      // Massive Multi-Slab Mossy Pauldron
      const pauldron = inked(new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.35, 1.95), stoneMat), 1.045);
      pauldron.rotation.z = side * -0.25;
      armPivot.add(pauldron);
      const pMoss = inked(new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.38, 1.8), mossMat), 1.05);
      pMoss.position.set(0, 0.68, 0);
      pMoss.rotation.z = side * -0.25;
      armPivot.add(pMoss);

      // Sculpted Upper Stone Arm (Bicep)
      const bicep = inked(new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.58, 2.25, 7), stoneMat), 1.05);
      bicep.position.set(side * 0.42, -1.42, -0.2);
      bicep.rotation.z = side * 0.22;
      bicep.castShadow = true;
      armPivot.add(bicep);

      // Elbow Joint -> Armored Stone Forearm -> 5-Fingered Splayed Stone Hand!
      const elbow = new THREE.Group();
      elbow.name = side < 0 ? 'leftElbow' : 'rightElbow';
      elbow.position.set(side * 0.72, -2.55, -0.35);

      const forearm = inked(new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.76, 2.25, 7), darkStoneMat), 1.05);
      forearm.position.set(side * 0.16, -1.08, -0.45);
      forearm.rotation.x = -0.35;
      forearm.castShadow = true;
      elbow.add(forearm);

      // Inscribed Cyan Rune Cuff orbiting the Forearm/Wrist!
      const cuffHoop = makeInscribedRuneHoop(1.18, 0.42, '#38e8ff');
      cuffHoop.position.set(side * 0.22, -1.55, -0.7);
      cuffHoop.rotation.x = -0.35;
      elbow.add(cuffHoop);

      // Broad Sculpted Stone Palm + 5 Articulated Stone Fingers & Thumb!
      const handGroup = new THREE.Group();
      handGroup.position.set(side * 0.24, -2.18, -0.95);
      const palm = inked(new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.58, 1.28), stoneMat), 1.05);
      handGroup.add(palm);

      for (let f = 0; f < 4; f++) {
        const fx = (f - 1.5) * 0.34;
        const finger = inked(new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.26, 0.85), stoneMat), 1.07);
        finger.position.set(fx, -0.12, -0.88);
        finger.rotation.x = 0.25;
        handGroup.add(finger);
      }
      const thumb = inked(new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, 0.72), stoneMat), 1.07);
      thumb.position.set(-side * 0.78, -0.14, -0.35);
      thumb.rotation.y = side * 0.55;
      handGroup.add(thumb);

      elbow.add(handGroup);
      armPivot.add(elbow);
      g.add(armPivot);
    }

    // 6 FLOATING INSCRIBED LUMINOUS CYAN RUNE-SCRIPT HOOPS (exact signature silhouette from your photo!)
    const hoopSpecs = [
      { pos: [0, 2.7, -0.1], r: 3.1, h: 0.48, rot: [0.18, 0, 0.12] },
      { pos: [-2.65, 4.95, 0.15], r: 1.75, h: 0.44, rot: [0.65, 0.35, 0.92] },
      { pos: [2.65, 5.1, 0.1], r: 1.85, h: 0.46, rot: [0.55, -0.4, -0.88] },
      { pos: [-3.25, 2.9, -0.45], r: 1.48, h: 0.42, rot: [0.22, 0.15, -0.25] },
      { pos: [3.25, 2.9, -0.45], r: 1.48, h: 0.42, rot: [0.22, -0.15, 0.25] },
      { pos: [1.55, 5.95, 0.35], r: 2.15, h: 0.44, rot: [0.85, 0.45, -0.72] },
    ];
    const ringsWrap = new THREE.Group();
    ringsWrap.name = 'spinRings';
    for (const hs of hoopSpecs) {
      const hoop = makeInscribedRuneHoop(hs.r, hs.h, '#38e8ff');
      hoop.position.set(hs.pos[0], hs.pos[1], hs.pos[2]);
      hoop.rotation.set(hs.rot[0], hs.rot[1], hs.rot[2]);
      ringsWrap.add(hoop);
    }
    g.add(ringsWrap);
    return g;
  }

  if (e.kind === 'boss_pyroclast') {
    // SCULPTED CEL-SHADED PYROCLAST, SOVEREIGN OF MOLTEN ASH
    const obsTex = createWeatheredStoneTexture('ember_basalt');
    const obsMat = makeMat('#422320', { map: obsTex, emissive: '#451208', emissiveIntensity: 0.35 });
    const lavaMat = new THREE.MeshBasicMaterial({ color: '#fb923c' });
    const bossLight = new THREE.PointLight(0xfb923c, 2.4, 28);
    bossLight.position.set(0, 4.2, -3.2);
    g.add(bossLight);
    g.scale.setScalar(1.62);

    const lower = inked(new THREE.Mesh(new THREE.CylinderGeometry(1.45, 2.05, 2.2, 8), obsMat), 1.05);
    lower.position.y = 1.1;
    g.add(lower);
    const chest = inked(new THREE.Mesh(new THREE.BoxGeometry(3.1, 2.5, 1.85), obsMat), 1.05);
    chest.position.y = 3.45;
    chest.castShadow = true;
    g.add(chest);
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(1.05), lavaMat);
    core.name = 'bossCore';
    core.position.set(0, 3.55, -1.05);
    g.add(core);

    // Sculpted Horned Obsidian Helm + 7-Spired Flaming Crown
    const head = inked(new THREE.Mesh(new THREE.BoxGeometry(1.25, 1.35, 1.25), obsMat), 1.05);
    head.position.set(0, 5.4, -0.1);
    g.add(head);
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const spike = inked(new THREE.Mesh(new THREE.ConeGeometry(0.28, 1.6, 5), lavaMat), 1.06);
      spike.position.set(Math.cos(a) * 0.92, 6.3, Math.sin(a) * 0.92);
      g.add(spike);
    }

    // Flaming Rune Hoop orbiting Pyroclast!
    const emberRings = new THREE.Group();
    emberRings.name = 'spinRings';
    const hoop = makeInscribedRuneHoop(3.2, 0.45, '#fb923c');
    hoop.position.y = 3.2;
    emberRings.add(hoop);
    g.add(emberRings);

    // Articulated Colossal Molten Greatsword Pivot
    const weaponPivot = new THREE.Group();
    weaponPivot.name = 'weaponPivot';
    weaponPivot.position.set(2.45, 3.8, -0.35);
    const sword = inked(new THREE.Mesh(new THREE.BoxGeometry(0.36, 5.8, 0.78), lavaMat), 1.05);
    sword.position.set(0, 0.65, -0.35);
    sword.rotation.z = -0.18;
    weaponPivot.add(sword);
    g.add(weaponPivot);
    return g;
  }

  if (e.kind === 'boss_aeternus') {
    // SCULPTED CEL-SHADED AETERNUS, ARCHON OF FRACTURED TIME
    const marbleTex = createWeatheredStoneTexture('astral_marble');
    const robeMat = makeMat('#243a66', { map: marbleTex, emissive: '#0e1d3b', emissiveIntensity: 0.35 });
    const goldMat = makeMat('#f5b942', { emissive: '#b45309', emissiveIntensity: 0.9 });
    const cyanMat = new THREE.MeshBasicMaterial({ color: '#7dd3fc' });
    const bossLight = new THREE.PointLight(0xf5b942, 2.4, 30);
    bossLight.position.set(0, 4.6, -3.2);
    g.add(bossLight);
    g.scale.setScalar(1.62);

    const robe = inked(new THREE.Mesh(new THREE.ConeGeometry(1.65, 4.6, 8), robeMat), 1.05);
    robe.position.y = 2.8;
    g.add(robe);
    const armor = inked(new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.8, 1.25), goldMat), 1.05);
    armor.position.y = 4.25;
    g.add(armor);
    const head = inked(new THREE.Mesh(new THREE.OctahedronGeometry(0.82), goldMat), 1.06);
    head.position.y = 5.65;
    g.add(head);

    // Giant Rotating Golden Astrolabe + Inscribed Chrono Ring behind Aeternus!
    const astro = new THREE.Group();
    astro.name = 'spinRings';
    astro.position.set(0, 4.2, 1.15);
    astro.add(inked(new THREE.Mesh(new THREE.TorusGeometry(3.65, 0.18, 8, 36), goldMat), 1.05));
    const chronoBand = makeInscribedRuneHoop(2.65, 0.45, '#fde047');
    chronoBand.rotation.x = Math.PI / 2;
    astro.add(chronoBand);
    g.add(astro);

    // Articulated Twin Celestial Blades
    for (const side of [-1, 1]) {
      const bladePivot = new THREE.Group();
      bladePivot.name = side < 0 ? 'leftBlade' : 'rightBlade';
      bladePivot.position.set(side * 2.25, 3.6, -0.45);
      const b = inked(new THREE.Mesh(new THREE.BoxGeometry(0.22, 4.0, 0.44), cyanMat), 1.06);
      b.rotation.z = side * 0.42;
      bladePivot.add(b);
      g.add(bladePivot);
    }
    return g;
  }

  // ---- SCULPTED CEL-SHADED REGULAR & ELITE 3D ENEMIES ----
  const scale = e.isElite ? 1.32 : 1.0;
  g.scale.setScalar(scale);

  if (e.kind === 'aegis_knight') {
    const steel = makeMat('#475569');
    const gold = makeMat('#f5b942', { emissive: '#92400e', emissiveIntensity: 0.3 });
    const torso = inked(new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.48, 1.65, 8), steel), 1.07);
    torso.position.y = 1.05;
    torso.castShadow = true;
    g.add(torso);
    const helm = inked(new THREE.Mesh(new THREE.SphereGeometry(0.38, 10, 8), steel), 1.07);
    helm.position.y = 2.05;
    g.add(helm);
    const crest = inked(new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.55, 4), gold), 1.08);
    crest.position.y = 2.52;
    g.add(crest);
    const shield = inked(new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.85, 0.16), gold), 1.05);
    shield.name = 'aegisShield';
    shield.position.set(0, 1.15, -0.92);
    g.add(shield);
  } else if (e.kind === 'juggernaut') {
    const stone = makeMat('#64748b', { map: createWeatheredStoneTexture('sanctum_stone') });
    const ember = new THREE.MeshBasicMaterial({ color: '#f97316' });
    const body = inked(new THREE.Mesh(new THREE.BoxGeometry(1.7, 2.2, 1.35), stone), 1.05);
    body.position.y = 1.45;
    body.castShadow = true;
    g.add(body);
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.22, 0.2), ember);
    eye.position.set(0, 2.15, -0.68);
    g.add(eye);
  } else if (e.kind === 'laser_obelisk') {
    const obs = makeMat('#1e293b');
    const beamGem = new THREE.MeshBasicMaterial({ color: '#f43f5e' });
    const spire = inked(new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.72, 3.8, 6), obs), 1.06);
    spire.position.y = 1.9;
    spire.castShadow = true;
    g.add(spire);
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.55), beamGem);
    gem.position.y = 4.25;
    g.add(gem);
  } else if (e.kind === 'hex_weaver') {
    const robe = makeMat('#14532d');
    const orb = new THREE.MeshBasicMaterial({ color: '#4ade80' });
    const body = inked(new THREE.Mesh(new THREE.ConeGeometry(0.68, 2.1, 8), robe), 1.07);
    body.position.y = 1.15;
    g.add(body);
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.08, 6, 20), orb);
    halo.position.y = 2.45;
    halo.name = 'spinRings';
    g.add(halo);
  } else if (e.kind === 'wisp') {
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.55), new THREE.MeshBasicMaterial({ color: '#7dd3fc' }));
    core.position.y = 1.5;
    g.add(core);
    const r = new THREE.Mesh(new THREE.TorusGeometry(0.82, 0.06, 6, 20), new THREE.MeshBasicMaterial({ color: '#38e8ff' }));
    r.position.y = 1.5;
    r.name = 'spinRings';
    g.add(r);
  } else {
    // Stalker / Pyro / Frost / Bomber / Sentinel sculpted cel-shaded raiders
    const col =
      e.kind === 'pyro'
        ? '#f97316'
        : e.kind === 'frost'
          ? '#38bdf8'
          : e.kind === 'bomber'
            ? '#ef4444'
            : e.kind === 'sentinel'
              ? '#eab308'
              : '#c084fc';
    const body = inked(new THREE.Mesh(new THREE.ConeGeometry(0.54, 1.75, 7), makeMat('#243046')), 1.07);
    body.position.y = 0.98;
    body.castShadow = true;
    g.add(body);
    const head = inked(new THREE.Mesh(new THREE.OctahedronGeometry(0.38), makeMat(col, { emissive: col, emissiveIntensity: 1.5 })), 1.08);
    head.position.y = 2.05;
    g.add(head);
  }

  if (e.isElite) {
    const crown = new THREE.Mesh(
      new THREE.TorusGeometry(0.92, 0.07, 6, 24),
      new THREE.MeshBasicMaterial({ color: '#f5b942' })
    );
    crown.rotation.x = Math.PI / 2;
    crown.position.y = 0.14;
    g.add(crown);
  }

  return g;
}
