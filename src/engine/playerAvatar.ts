import * as THREE from 'three';
import type { RpgEquipMap, RpgWeaponKind } from '../types/simulation';
import type { CompanionPose } from './companion';

function createMaleFaceTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const skinGrad = ctx.createRadialGradient(256, 245, 48, 256, 256, 290);
  skinGrad.addColorStop(0, '#e2b290');
  skinGrad.addColorStop(0.58, '#cd9673');
  skinGrad.addColorStop(1, '#b17856');
  ctx.fillStyle = skinGrad;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle cheekbone & jawline masculine contouring
  ctx.fillStyle = 'rgba(130, 74, 48, 0.16)';
  ctx.beginPath();
  ctx.ellipse(158, 305, 42, 68, 0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(354, 305, 42, 68, -0.25, 0, Math.PI * 2);
  ctx.fill();

  // Light stubble shadow across lower jaw & chin
  const beardGrad = ctx.createRadialGradient(256, 390, 28, 256, 385, 132);
  beardGrad.addColorStop(0, 'rgba(54, 38, 30, 0.18)');
  beardGrad.addColorStop(0.65, 'rgba(54, 38, 30, 0.1)');
  beardGrad.addColorStop(1, 'rgba(54, 38, 30, 0)');
  ctx.fillStyle = beardGrad;
  ctx.fillRect(110, 280, 292, 210);

  // Defined dark-chestnut eyebrows
  ctx.strokeStyle = '#3b2618';
  ctx.lineWidth = 8.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(148, 182);
  ctx.quadraticCurveTo(188, 166, 226, 178);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(364, 182);
  ctx.quadraticCurveTo(324, 166, 286, 178);
  ctx.stroke();

  // Expressive eyes
  for (const ex of [189, 323]) {
    // Upper lid shadow
    ctx.fillStyle = 'rgba(72, 42, 28, 0.35)';
    ctx.beginPath();
    ctx.ellipse(ex, 212, 25, 15, 0, 0, Math.PI * 2);
    ctx.fill();

    // Sclera
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.ellipse(ex, 216, 21, 11.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Iris (warm steel-blue/hazel)
    ctx.fillStyle = '#477688';
    ctx.beginPath();
    ctx.arc(ex, 216, 9.6, 0, Math.PI * 2);
    ctx.fill();

    // Pupil
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(ex, 216, 4.8, 0, Math.PI * 2);
    ctx.fill();

    // Catchlight
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ex - 2.8, 212.5, 2.5, 0, Math.PI * 2);
    ctx.fill();

    // Upper lash line
    ctx.strokeStyle = '#291a12';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(ex, 215, 21, 11, 0, Math.PI * 1.05, Math.PI * 1.95);
    ctx.stroke();
  }

  // Nose bridge highlight & subtle nostril shading
  ctx.fillStyle = 'rgba(255, 228, 206, 0.22)';
  ctx.beginPath();
  ctx.ellipse(256, 260, 10, 48, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(110, 62, 42, 0.26)';
  ctx.beginPath();
  ctx.ellipse(240, 306, 8, 5, 0.2, 0, Math.PI * 2);
  ctx.ellipse(272, 306, 8, 5, -0.2, 0, Math.PI * 2);
  ctx.fill();

  // Natural lips
  ctx.fillStyle = '#b46f64';
  ctx.beginPath();
  ctx.ellipse(256, 362, 35, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(88, 42, 36, 0.65)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(222, 362);
  ctx.quadraticCurveTo(256, 366, 290, 362);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function buildSculptedMaleHeadAndHair(
  headFaceMat: THREE.MeshStandardMaterial,
  hairMat: THREE.MeshStandardMaterial,
  hairDeepMat: THREE.MeshStandardMaterial,
  disposables: { dispose: () => void }[],
): THREE.Group {
  const headPivot = new THREE.Group();

  // High-res anatomical male head (-Z front) with sculpted brow, orbital hollows, nose & strong jaw
  const headGeo = new THREE.SphereGeometry(0.103, 56, 44);
  headGeo.scale(0.8, 1.15, 0.96);
  const headPos = headGeo.getAttribute('position');
  const headUv = headGeo.getAttribute('uv');
  const maxHeadX = 0.103 * 0.8;
  const maxHeadY = 0.103 * 1.15;
  const gauss2 = (dx: number, rx: number, dy: number, ry: number): number =>
    Math.exp(-((dx * dx) / (rx * rx) + (dy * dy) / (ry * ry)));

  for (let i = 0; i < headPos.count; i++) {
    let vx = headPos.getX(i);
    let vy = headPos.getY(i);
    let vz = headPos.getZ(i);

    // Stronger square-tapered jaw compared to female model
    if (vy < 0) {
      const t = THREE.MathUtils.clamp(-vy / maxHeadY, 0, 1);
      const jawTaper = 1 - 0.14 * Math.pow(t, 1.75);
      vx *= jawTaper;
      if (vz < 0) {
        vz *= 1 - 0.08 * Math.pow(t, 1.85);
      }
    }

    const nx = vx / maxHeadX;
    const ny = vy / maxHeadY;
    const rawVz = vz;

    if (rawVz < 0) {
      const frontMask = THREE.MathUtils.clamp(-rawVz / 0.032, 0, 1);
      const absNx = Math.abs(nx);

      const foreheadDome = gauss2(nx, 0.66, ny - 0.5, 0.34) * 0.0028;
      const browRidge =
        gauss2(absNx - 0.34, 0.25, ny - 0.18, 0.09) * 0.0052 +
        gauss2(nx, 0.15, ny - 0.15, 0.08) * 0.003;

      const eyeSocketL = gauss2(nx - 0.36, 0.175, ny - 0.02, 0.12);
      const eyeSocketR = gauss2(nx + 0.36, 0.175, ny - 0.02, 0.12);
      const eyeHollow = (eyeSocketL + eyeSocketR) * -0.0062;

      const bridgeProfile =
        ny > -0.35 && ny < 0.12
          ? THREE.MathUtils.smoothstep(ny, 0.12, -0.04) *
            THREE.MathUtils.smoothstep(ny, -0.38, -0.22)
          : 0;
      const noseBridge = Math.exp(-(nx * nx) / (0.115 * 0.115)) * bridgeProfile * 0.012;
      const noseTip = gauss2(nx, 0.13, ny + 0.31, 0.115) * 0.0165;
      const nostrils =
        (gauss2(nx - 0.14, 0.085, ny + 0.33, 0.075) +
          gauss2(nx + 0.14, 0.085, ny + 0.33, 0.075)) *
        0.005;

      const cheeks = gauss2(absNx - 0.5, 0.24, ny + 0.16, 0.17) * 0.0042;
      const mouthMound = gauss2(nx, 0.3, ny + 0.54, 0.14) * 0.0032;
      const upperLip = gauss2(nx, 0.2, ny + 0.49, 0.05) * 0.003;
      const lipCrease = gauss2(nx, 0.19, ny + 0.535, 0.03) * -0.0014;
      const lowerLip = gauss2(nx, 0.18, ny + 0.575, 0.052) * 0.0028;
      const chinCrease = gauss2(nx, 0.24, ny + 0.69, 0.065) * -0.003;
      const chinForward = gauss2(nx, 0.28, ny + 0.84, 0.13) * 0.0082;
      vy -= gauss2(nx, 0.24, ny + 0.88, 0.11) * 0.002 * frontMask;

      const deltaZ =
        foreheadDome +
        browRidge +
        eyeHollow +
        noseBridge +
        noseTip +
        nostrils +
        cheeks +
        mouthMound +
        upperLip +
        lipCrease +
        lowerLip +
        chinCrease +
        chinForward;

      vz -= deltaZ * frontMask;
    }

    headPos.setXYZ(i, vx, vy, vz);

    const backPush = rawVz > 0 ? THREE.MathUtils.clamp(rawVz / 0.04, 0, 1) : 0;
    const uEdge = vx >= 0 ? 0.02 : 0.98;
    const uFront = THREE.MathUtils.clamp(0.5 - nx * 0.33, 0.02, 0.98);
    const u = THREE.MathUtils.lerp(uFront, uEdge, backPush);
    const v = THREE.MathUtils.clamp(0.02 + ((ny + 0.96) / 1.84) * 0.96, 0.02, 0.98);
    headUv.setXY(i, u, v);
  }
  headPos.needsUpdate = true;
  headUv.needsUpdate = true;
  headGeo.computeVertexNormals();
  const head = new THREE.Mesh(headGeo, headFaceMat);
  headPivot.add(head);

  // Styled short-medium textured male hair cap + volume sweep + sideburns
  const crownGeo = new THREE.SphereGeometry(0.107, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.56);
  crownGeo.scale(0.84, 1.14, 1.02);
  const crown = new THREE.Mesh(crownGeo, hairMat);
  crown.position.set(0, 0.028, 0.016);
  crown.rotation.x = 0.38;
  headPivot.add(crown);

  const topSweepGeo = new THREE.CapsuleGeometry(0.046, 0.088, 8, 12);
  topSweepGeo.rotateX(Math.PI * 0.44);
  topSweepGeo.scale(1.18, 0.72, 1.04);
  const topSweep = new THREE.Mesh(topSweepGeo, hairMat);
  topSweep.position.set(0.008, 0.104, -0.016);
  topSweep.rotation.z = -0.14;
  headPivot.add(topSweep);

  const backHairGeo = new THREE.SphereGeometry(0.096, 16, 12);
  backHairGeo.scale(0.84, 1.02, 0.88);
  const backHair = new THREE.Mesh(backHairGeo, hairDeepMat);
  backHair.position.set(0, -0.012, 0.026);
  headPivot.add(backHair);

  const sideburnGeo = new THREE.BoxGeometry(0.014, 0.068, 0.032);
  for (const side of [-1, 1]) {
    const sb = new THREE.Mesh(sideburnGeo, hairDeepMat);
    sb.position.set(side * 0.079, 0.008, 0.008);
    sb.rotation.z = side * 0.08;
    headPivot.add(sb);
  }

  disposables.push(headGeo, crownGeo, topSweepGeo, backHairGeo, sideburnGeo);
  return headPivot;
}

function buildMaleThighGeo(length = 0.39): THREE.LatheGeometry {
  const pts = [
    new THREE.Vector2(0.069, length * 0.5),
    new THREE.Vector2(0.066, length * 0.26),
    new THREE.Vector2(0.06, length * 0.04),
    new THREE.Vector2(0.052, -length * 0.25),
    new THREE.Vector2(0.047, -length * 0.5),
  ];
  const geo = new THREE.LatheGeometry(pts, 14);
  geo.scale(0.98, 1.0, 1.04);
  return geo;
}

function buildMaleCalfGeo(length = 0.39): THREE.LatheGeometry {
  const pts = [
    new THREE.Vector2(0.046, length * 0.5),
    new THREE.Vector2(0.049, length * 0.24),
    new THREE.Vector2(0.047, length * 0.06),
    new THREE.Vector2(0.038, -length * 0.22),
    new THREE.Vector2(0.032, -length * 0.5),
  ];
  const geo = new THREE.LatheGeometry(pts, 14);
  geo.scale(0.96, 1.0, 1.04);
  return geo;
}

function isTorsoCoat(templateId: string, name: string, rarity: string): boolean {
  const id = templateId.toLowerCase();
  const n = name.toLowerCase();
  return (
    rarity !== 'common' ||
    id.includes('coat') ||
    id.includes('armor') ||
    id.includes('suit') ||
    n.includes('плащ') ||
    n.includes('брон') ||
    n.includes('костюм')
  );
}

export class PlayerWalkerRig {
  public readonly group = new THREE.Group();
  private bodyGroup = new THREE.Group();
  private leftLegPivot = new THREE.Group();
  private rightLegPivot = new THREE.Group();
  private leftKneePivot = new THREE.Group();
  private rightKneePivot = new THREE.Group();
  private leftArmPivot = new THREE.Group();
  private rightArmPivot = new THREE.Group();
  private torsoPivot = new THREE.Group();
  private headPivot: THREE.Group;

  // Held 3D Weapons in Right Hand (for 3rd-person view)
  private heldBlasterGroup = new THREE.Group();
  private blasterTipMesh!: THREE.Mesh;
  private blasterTipMat: THREE.MeshBasicMaterial;
  private heldSaberGroup = new THREE.Group();
  private saberBladeMat: THREE.MeshBasicMaterial;
  private saberGlowMat: THREE.MeshBasicMaterial;
  private hipWeaponGroup = new THREE.Group();
  private hipWeaponMat: THREE.MeshBasicMaterial;

  // Dynamic materials & outfit toggles
  private jacketMat: THREE.MeshStandardMaterial;
  private jacketTrimMat: THREE.MeshStandardMaterial;
  private shirtMat: THREE.MeshStandardMaterial;
  private pantsMat: THREE.MeshStandardMaterial;
  private legsTrimMat: THREE.MeshStandardMaterial;
  private bootMat: THREE.MeshStandardMaterial;
  private bootTrimMat: THREE.MeshBasicMaterial;
  private capeMat: THREE.MeshStandardMaterial;
  private pauldronMat: THREE.MeshStandardMaterial;
  private pauldronTrimMat: THREE.MeshBasicMaterial;
  private beltMat: THREE.MeshStandardMaterial;
  private beltBuckleMat: THREE.MeshStandardMaterial;
  private bracerMat: THREE.MeshStandardMaterial;
  private bracerTrimMat: THREE.MeshBasicMaterial;
  private gloveMat: THREE.MeshStandardMaterial;
  private gloveTrimMat: THREE.MeshBasicMaterial;
  private jewelryMat: THREE.MeshStandardMaterial;
  private amuletGemMat: THREE.MeshBasicMaterial;
  private headGearMat: THREE.MeshStandardMaterial;
  private headGemMat: THREE.MeshBasicMaterial;
  private gadgetBandMat: THREE.MeshBasicMaterial;
  private gadgetHaloMat: THREE.MeshBasicMaterial;
  private mythicRingMat: THREE.MeshBasicMaterial;
  private mythicOrbMat: THREE.MeshBasicMaterial;

  private torsoWearGroup = new THREE.Group();
  private capeMesh!: THREE.Mesh;
  private swimTrunksGroup = new THREE.Group();
  private legsPelvisWear!: THREE.Mesh;
  private sleeveGroups: THREE.Group[] = [];
  private pantThighMeshes: THREE.Mesh[] = [];
  private pantShinMeshes: THREE.Mesh[] = [];
  private pantTrimMeshes: THREE.Mesh[] = [];
  private bootMeshes: THREE.Mesh[] = [];
  private bootTrimMeshes: THREE.Mesh[] = [];
  private bracerMeshes: THREE.Mesh[] = [];
  private bracerTrimMeshes: THREE.Mesh[] = [];
  private gloveMeshes: THREE.Mesh[] = [];
  private gloveTrimMeshes: THREE.Mesh[] = [];
  private shouldersGroup = new THREE.Group();
  private beltGroup = new THREE.Group();
  private amuletGroup = new THREE.Group();
  private headGearGroup = new THREE.Group();
  private gadgetBandGroup = new THREE.Group();
  private gadgetHaloGroup = new THREE.Group();
  private mythicFloorRing!: THREE.Mesh;
  private mythicOrbsGroup = new THREE.Group();

  private hasEquippedWeapon = true;
  private hasMythicEffect = false;
  private walkCycle = 0;
  private disposables: { dispose: () => void }[] = [];

  constructor(maxAnisotropy: number) {
    const faceTex = createMaleFaceTexture(maxAnisotropy);
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xd49b76, roughness: 0.56, metalness: 0.02 });
    const headFaceMat = new THREE.MeshStandardMaterial({
      map: faceTex,
      emissiveMap: faceTex,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 0.12,
      roughness: 0.58,
      metalness: 0.0,
    });
    const hairMat = new THREE.MeshStandardMaterial({ color: 0x3b271a, roughness: 0.58, metalness: 0.05 });
    const hairDeepMat = new THREE.MeshStandardMaterial({ color: 0x261810, roughness: 0.62, metalness: 0.04 });
    const trunksMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.65, metalness: 0.06 });

    this.jacketMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.62,
      metalness: 0.1,
      side: THREE.DoubleSide,
    });
    this.jacketTrimMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.42, metalness: 0.25 });
    this.shirtMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.78, metalness: 0.04 });
    this.pantsMat = new THREE.MeshStandardMaterial({ color: 0x172030, roughness: 0.66, metalness: 0.08 });
    this.legsTrimMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.36, metalness: 0.48 });
    this.bootMat = new THREE.MeshStandardMaterial({ color: 0x0b0f17, roughness: 0.34, metalness: 0.28 });
    this.bootTrimMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, toneMapped: false });
    this.capeMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.48,
      metalness: 0.18,
      side: THREE.DoubleSide,
    });
    this.pauldronMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.38, metalness: 0.4 });
    this.pauldronTrimMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, toneMapped: false });
    this.beltMat = new THREE.MeshStandardMaterial({ color: 0x3f2e21, roughness: 0.45, metalness: 0.2 });
    this.beltBuckleMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.26, metalness: 0.8 });
    this.bracerMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.36, metalness: 0.52 });
    this.bracerTrimMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, toneMapped: false });
    this.gloveMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.44, metalness: 0.28 });
    this.gloveTrimMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b, toneMapped: false });
    this.jewelryMat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.28, metalness: 0.8 });
    this.amuletGemMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, toneMapped: false });
    this.headGearMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.36, metalness: 0.62 });
    this.headGemMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, toneMapped: false });
    this.gadgetBandMat = new THREE.MeshBasicMaterial({ color: 0x10b981, toneMapped: false });
    this.gadgetHaloMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.82,
      toneMapped: false,
    });
    this.mythicRingMat = new THREE.MeshBasicMaterial({
      color: 0xf97316,
      transparent: true,
      opacity: 0.82,
      toneMapped: false,
    });
    this.mythicOrbMat = new THREE.MeshBasicMaterial({ color: 0xfdba74, toneMapped: false });
    this.blasterTipMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, toneMapped: false });
    this.saberBladeMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, toneMapped: false });
    this.saberGlowMat = new THREE.MeshBasicMaterial({
      color: 0x7dd3fc,
      transparent: true,
      opacity: 0.36,
      toneMapped: false,
    });
    this.hipWeaponMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, toneMapped: false });

    this.disposables.push(
      faceTex,
      skinMat,
      headFaceMat,
      hairMat,
      hairDeepMat,
      trunksMat,
      this.jacketMat,
      this.jacketTrimMat,
      this.shirtMat,
      this.pantsMat,
      this.legsTrimMat,
      this.bootMat,
      this.bootTrimMat,
      this.capeMat,
      this.pauldronMat,
      this.pauldronTrimMat,
      this.beltMat,
      this.beltBuckleMat,
      this.bracerMat,
      this.bracerTrimMat,
      this.gloveMat,
      this.gloveTrimMat,
      this.jewelryMat,
      this.amuletGemMat,
      this.headGearMat,
      this.headGemMat,
      this.gadgetBandMat,
      this.gadgetHaloMat,
      this.mythicRingMat,
      this.mythicOrbMat,
      this.blasterTipMat,
      this.saberBladeMat,
      this.saberGlowMat,
      this.hipWeaponMat,
    );

    this.group.add(this.bodyGroup);

    // 1. Athletic Pelvis + Swim Trunks (shown when no legs equipped) + Pants Pelvis Cover
    const pelvisGeo = new THREE.SphereGeometry(0.132, 18, 14);
    pelvisGeo.scale(1.12, 0.72, 0.84);
    const pelvisMesh = new THREE.Mesh(pelvisGeo, skinMat);
    pelvisMesh.position.set(0, 0.94, 0);
    this.bodyGroup.add(pelvisMesh);

    const trunksGeo = new THREE.CylinderGeometry(0.14, 0.136, 0.14, 18);
    trunksGeo.scale(1.13, 1.0, 0.88);
    const trunks = new THREE.Mesh(trunksGeo, trunksMat);
    trunks.position.set(0, 0.92, 0);
    const trunksLegGeo = new THREE.CylinderGeometry(0.072, 0.068, 0.11, 14);
    for (const side of [-1, 1]) {
      const tLeg = new THREE.Mesh(trunksLegGeo, trunksMat);
      tLeg.position.set(side * 0.088, 0.86, 0);
      this.swimTrunksGroup.add(tLeg);
    }
    this.swimTrunksGroup.add(trunks);
    this.bodyGroup.add(this.swimTrunksGroup);

    const legsPelvisGeo = new THREE.SphereGeometry(0.142, 16, 12);
    legsPelvisGeo.scale(1.15, 0.76, 0.89);
    this.legsPelvisWear = new THREE.Mesh(legsPelvisGeo, this.pantsMat);
    this.legsPelvisWear.position.set(0, 0.94, 0);
    this.bodyGroup.add(this.legsPelvisWear);

    // 2. Articulated Legs (Thighs + Knees + Calves + Feet / Boots)
    const thighGeo = buildMaleThighGeo(0.39);
    const kneeGeo = new THREE.SphereGeometry(0.048, 12, 10);
    const shinGeo = buildMaleCalfGeo(0.39);
    const bareFootGeo = new THREE.CapsuleGeometry(0.032, 0.098, 8, 10);
    bareFootGeo.rotateX(Math.PI / 2);
    bareFootGeo.scale(0.95, 0.65, 1.1);

    const pantThighGeo = new THREE.CylinderGeometry(0.074, 0.056, 0.37, 14);
    const pantShinGeo = new THREE.CylinderGeometry(0.055, 0.044, 0.36, 14);
    const pantTrimGeo = new THREE.TorusGeometry(0.056, 0.006, 6, 14);
    pantTrimGeo.rotateX(Math.PI / 2);

    const bootCuffGeo = new THREE.CylinderGeometry(0.054, 0.046, 0.19, 14);
    const bootFootGeo = new THREE.CapsuleGeometry(0.041, 0.105, 8, 10);
    bootFootGeo.rotateX(Math.PI / 2);
    bootFootGeo.scale(0.96, 0.74, 1.12);
    const bootTrimGeo = new THREE.TorusGeometry(0.056, 0.007, 6, 14);
    bootTrimGeo.rotateX(Math.PI / 2);

    const legPivots = [this.leftLegPivot, this.rightLegPivot];
    const kneePivots = [this.leftKneePivot, this.rightKneePivot];
    for (let i = 0; i < 2; i++) {
      const side = i === 0 ? -1 : 1;
      const lp = legPivots[i];
      const kp = kneePivots[i];
      lp.position.set(side * 0.09, 0.91, 0);

      const thigh = new THREE.Mesh(thighGeo, skinMat);
      thigh.position.set(0, -0.195, 0);
      lp.add(thigh);

      const pantThigh = new THREE.Mesh(pantThighGeo, this.pantsMat);
      pantThigh.position.set(0, -0.185, 0);
      lp.add(pantThigh);
      this.pantThighMeshes.push(pantThigh);

      const pantTrim = new THREE.Mesh(pantTrimGeo, this.legsTrimMat);
      pantTrim.position.set(0, -0.34, 0);
      lp.add(pantTrim);
      this.pantTrimMeshes.push(pantTrim);

      kp.position.set(0, -0.4, 0);
      const knee = new THREE.Mesh(kneeGeo, skinMat);
      knee.position.set(0, 0.01, -0.006);
      kp.add(knee);

      const shin = new THREE.Mesh(shinGeo, skinMat);
      shin.position.set(0, -0.19, 0);
      kp.add(shin);

      const pantShin = new THREE.Mesh(pantShinGeo, this.pantsMat);
      pantShin.position.set(0, -0.18, 0);
      kp.add(pantShin);
      this.pantShinMeshes.push(pantShin);

      const bareFoot = new THREE.Mesh(bareFootGeo, skinMat);
      bareFoot.position.set(0, -0.482, -0.04);
      kp.add(bareFoot);

      const bootCuff = new THREE.Mesh(bootCuffGeo, this.bootMat);
      bootCuff.position.set(0, -0.325, 0);
      kp.add(bootCuff);
      this.bootMeshes.push(bootCuff);

      const bootFoot = new THREE.Mesh(bootFootGeo, this.bootMat);
      bootFoot.position.set(0, -0.475, -0.042);
      kp.add(bootFoot);
      this.bootMeshes.push(bootFoot);

      const bootTrim = new THREE.Mesh(bootTrimGeo, this.bootTrimMat);
      bootTrim.position.set(0, -0.24, 0);
      kp.add(bootTrim);
      this.bootTrimMeshes.push(bootTrim);

      lp.add(kp);
      this.bodyGroup.add(lp);
    }

    // 3. Athletic Male Torso Pivot (Broad Shoulders -> Toned Waist)
    this.torsoPivot.position.set(0, 0.99, 0);
    this.bodyGroup.add(this.torsoPivot);

    const torsoPts = [
      new THREE.Vector2(0.118, 0.0),
      new THREE.Vector2(0.114, 0.06),
      new THREE.Vector2(0.116, 0.13),
      new THREE.Vector2(0.128, 0.21),
      new THREE.Vector2(0.14, 0.3), // athletic chest & lats
      new THREE.Vector2(0.122, 0.355),
      new THREE.Vector2(0.062, 0.39), // neck base
    ];
    const bareTorsoGeo = new THREE.LatheGeometry(torsoPts, 22);
    bareTorsoGeo.scale(1.22, 1.0, 0.78);
    const bareTorso = new THREE.Mesh(bareTorsoGeo, skinMat);
    this.torsoPivot.add(bareTorso);

    const neckGeo = new THREE.CylinderGeometry(0.046, 0.052, 0.115, 16);
    const neck = new THREE.Mesh(neckGeo, skinMat);
    neck.position.set(0, 0.43, 0.004);
    this.torsoPivot.add(neck);

    // Equipped Torso Wear (Tactical Tee / Bodice + Open Pilot Jacket + Stand Collar)
    const shirtGeo = new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.128, -0.05),
        new THREE.Vector2(0.123, 0.06),
        new THREE.Vector2(0.134, 0.21),
        new THREE.Vector2(0.146, 0.3),
        new THREE.Vector2(0.128, 0.355),
        new THREE.Vector2(0.066, 0.386),
      ],
      22,
    );
    shirtGeo.scale(1.22, 1.0, 0.8);
    const shirtMesh = new THREE.Mesh(shirtGeo, this.shirtMat);
    this.torsoWearGroup.add(shirtMesh);

    const jacketBodyGeo = new THREE.CylinderGeometry(
      0.145,
      0.128,
      0.365,
      24,
      1,
      true,
      -Math.PI * 0.8,
      Math.PI * 1.6,
    );
    const jacketBody = new THREE.Mesh(jacketBodyGeo, this.jacketMat);
    jacketBody.scale.set(1.24, 1.0, 0.86);
    jacketBody.position.set(0, 0.185, 0.008);
    this.torsoWearGroup.add(jacketBody);

    const collarGeo = new THREE.TorusGeometry(0.058, 0.013, 8, 18, Math.PI * 1.2);
    const collar = new THREE.Mesh(collarGeo, this.jacketTrimMat);
    collar.position.set(0, 0.388, 0.008);
    collar.rotation.x = Math.PI / 2 - 0.14;
    collar.rotation.z = -Math.PI * 0.1;
    this.torsoWearGroup.add(collar);

    for (const side of [-1, 1]) {
      const lapelCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.055, 0.38, -0.022),
        new THREE.Vector3(side * 0.09, 0.31, -0.088),
        new THREE.Vector3(side * 0.082, 0.18, -0.096),
        new THREE.Vector3(side * 0.07, 0.01, -0.098),
      ]);
      const lapelGeo = new THREE.TubeGeometry(lapelCurve, 16, 0.012, 8, false);
      const lapel = new THREE.Mesh(lapelGeo, this.jacketTrimMat);
      this.torsoWearGroup.add(lapel);
      this.disposables.push(lapelGeo);
    }

    const capeGeo = new THREE.CylinderGeometry(0.16, 0.27, 0.72, 14, 1, true, -Math.PI * 0.38, Math.PI * 0.76);
    this.capeMesh = new THREE.Mesh(capeGeo, this.capeMat);
    this.capeMesh.position.set(0, -0.02, 0.155);
    this.capeMesh.rotation.x = 0.14;
    this.capeMesh.visible = false;
    this.torsoWearGroup.add(this.capeMesh);

    this.torsoPivot.add(this.torsoWearGroup);

    // Amulet
    const chainGeo = new THREE.TorusGeometry(0.058, 0.0036, 6, 18);
    const chain = new THREE.Mesh(chainGeo, this.jewelryMat);
    chain.position.set(0, 0.385, -0.01);
    chain.rotation.x = Math.PI / 2 + 0.22;
    const pendantGeo = new THREE.OctahedronGeometry(0.013, 0);
    const pendant = new THREE.Mesh(pendantGeo, this.amuletGemMat);
    pendant.position.set(0, 0.358, -0.068);
    this.amuletGroup.add(chain, pendant);
    this.amuletGroup.visible = false;
    this.torsoPivot.add(this.amuletGroup);

    // Shoulder Pauldrons
    const pauldronGeo = new THREE.SphereGeometry(0.076, 12, 10);
    pauldronGeo.scale(1.18, 0.68, 1.08);
    const pauldronTrimGeo = new THREE.TorusGeometry(0.062, 0.008, 6, 14);
    for (const side of [-1, 1]) {
      const pauldron = new THREE.Mesh(pauldronGeo, this.pauldronMat);
      pauldron.position.set(side * 0.205, 0.358, 0);
      pauldron.rotation.z = side * -0.26;
      const pTrim = new THREE.Mesh(pauldronTrimGeo, this.pauldronTrimMat);
      pTrim.position.set(side * 0.21, 0.346, 0);
      pTrim.rotation.x = Math.PI / 2;
      pTrim.rotation.y = side * -0.18;
      this.shouldersGroup.add(pauldron, pTrim);
    }
    this.shouldersGroup.visible = false;
    this.torsoPivot.add(this.shouldersGroup);

    // Waist Belt
    const beltStrapGeo = new THREE.CylinderGeometry(0.125, 0.128, 0.042, 22);
    beltStrapGeo.scale(1.22, 1.0, 0.84);
    const beltStrap = new THREE.Mesh(beltStrapGeo, this.beltMat);
    beltStrap.position.set(0, 0.02, -0.002);
    const buckleGeo = new THREE.BoxGeometry(0.044, 0.044, 0.018);
    const buckle = new THREE.Mesh(buckleGeo, this.beltBuckleMat);
    buckle.position.set(0, 0.02, -0.106);
    const pouchGeo = new THREE.BoxGeometry(0.028, 0.046, 0.038);
    for (const side of [-1, 1]) {
      const pouch = new THREE.Mesh(pouchGeo, this.beltMat);
      pouch.position.set(side * 0.15, 0.014, -0.01);
      this.beltGroup.add(pouch);
    }
    this.beltGroup.add(beltStrap, buckle);
    this.beltGroup.visible = false;
    this.torsoPivot.add(this.beltGroup);

    // 4. Articulated Arms + Sleeves + Bracers + Gloves + Blaster & Lightsaber
    const shoulderGeo = new THREE.SphereGeometry(0.052, 12, 10);
    const upperArmGeo = new THREE.CylinderGeometry(0.043, 0.036, 0.24, 12);
    const forearmGeo = new THREE.CylinderGeometry(0.036, 0.027, 0.23, 12);
    const handGeo = new THREE.SphereGeometry(0.032, 10, 8);
    handGeo.scale(0.84, 1.14, 0.78);

    const sleeveCapGeo = new THREE.SphereGeometry(0.059, 12, 10);
    const sleeveArmGeo = new THREE.CylinderGeometry(0.05, 0.043, 0.23, 12);
    const cuffGeo = new THREE.CylinderGeometry(0.045, 0.043, 0.04, 12);

    const bracerGeo = new THREE.CylinderGeometry(0.039, 0.032, 0.145, 12);
    const bracerTrimGeo = new THREE.TorusGeometry(0.039, 0.0055, 6, 14);
    bracerTrimGeo.rotateX(Math.PI / 2);

    const gloveGeo = new THREE.SphereGeometry(0.036, 10, 8);
    gloveGeo.scale(0.88, 1.18, 0.82);
    const gloveTrimGeo = new THREE.BoxGeometry(0.038, 0.014, 0.016);

    const gadgetBandGeo = new THREE.TorusGeometry(0.034, 0.006, 6, 14);
    gadgetBandGeo.rotateX(Math.PI / 2);

    const armPivots = [this.leftArmPivot, this.rightArmPivot];
    for (let i = 0; i < 2; i++) {
      const side = i === 0 ? -1 : 1;
      const ap = armPivots[i];
      ap.position.set(side * 0.195, 0.34, 0);

      const shoulder = new THREE.Mesh(shoulderGeo, skinMat);
      ap.add(shoulder);

      const upperArm = new THREE.Mesh(upperArmGeo, skinMat);
      upperArm.position.set(side * 0.012, -0.125, 0);
      upperArm.rotation.z = side * 0.08;
      ap.add(upperArm);

      const forearm = new THREE.Mesh(forearmGeo, skinMat);
      forearm.position.set(side * 0.025, -0.355, -0.022);
      forearm.rotation.x = -0.12;
      ap.add(forearm);

      const hand = new THREE.Mesh(handGeo, skinMat);
      hand.position.set(side * 0.028, -0.485, -0.038);
      ap.add(hand);

      const sleeveGrp = new THREE.Group();
      const sCap = new THREE.Mesh(sleeveCapGeo, this.jacketMat);
      const sArm = new THREE.Mesh(sleeveArmGeo, this.jacketMat);
      sArm.position.set(side * 0.012, -0.125, 0);
      sArm.rotation.z = side * 0.08;
      const sCuff = new THREE.Mesh(cuffGeo, this.jacketTrimMat);
      sCuff.position.set(side * 0.02, -0.235, -0.006);
      sleeveGrp.add(sCap, sArm, sCuff);
      ap.add(sleeveGrp);
      this.sleeveGroups.push(sleeveGrp);

      const bracer = new THREE.Mesh(bracerGeo, this.bracerMat);
      bracer.position.set(side * 0.025, -0.355, -0.022);
      bracer.rotation.x = -0.12;
      bracer.visible = false;
      const bracerTrim = new THREE.Mesh(bracerTrimGeo, this.bracerTrimMat);
      bracerTrim.position.set(side * 0.027, -0.405, -0.028);
      bracerTrim.rotation.x = Math.PI / 2 - 0.12;
      bracerTrim.visible = false;
      ap.add(bracer, bracerTrim);
      this.bracerMeshes.push(bracer);
      this.bracerTrimMeshes.push(bracerTrim);

      const glove = new THREE.Mesh(gloveGeo, this.gloveMat);
      glove.position.set(side * 0.028, -0.485, -0.038);
      glove.visible = false;
      const gTrim = new THREE.Mesh(gloveTrimGeo, this.gloveTrimMat);
      gTrim.position.set(side * 0.034, -0.48, -0.06);
      gTrim.visible = false;
      ap.add(glove, gTrim);
      this.gloveMeshes.push(glove);
      this.gloveTrimMeshes.push(gTrim);

      if (i === 0) {
        const gBand = new THREE.Mesh(gadgetBandGeo, this.gadgetBandMat);
        gBand.position.set(side * 0.026, -0.43, -0.03);
        gBand.rotation.x = -0.12;
        this.gadgetBandGroup.add(gBand);
        this.gadgetBandGroup.visible = false;
        ap.add(this.gadgetBandGroup);
      }

      this.torsoPivot.add(ap);
    }

    // 5. Sculpted Head, Hair & Tactical Visor / Helmet
    this.headPivot = buildSculptedMaleHeadAndHair(headFaceMat, hairMat, hairDeepMat, this.disposables);
    this.headPivot.position.set(0, 0.515, -0.004);

    const visorLensGeo = new THREE.CylinderGeometry(0.112, 0.112, 0.04, 18, 1, true, Math.PI * 0.72, Math.PI * 0.56);
    visorLensGeo.scale(0.86, 1.0, 0.98);
    const visorLens = new THREE.Mesh(visorLensGeo, this.headGemMat);
    visorLens.position.set(0, 0.018, -0.006);
    const helmBandGeo = new THREE.TorusGeometry(0.112, 0.014, 8, 24);
    helmBandGeo.scale(0.86, 1.0, 0.98);
    const helmBand = new THREE.Mesh(helmBandGeo, this.headGearMat);
    helmBand.position.set(0, 0.044, 0.002);
    helmBand.rotation.x = Math.PI / 2 - 0.12;
    this.headGearGroup.add(visorLens, helmBand);
    this.headGearGroup.visible = false;
    this.headPivot.add(this.headGearGroup);
    this.torsoPivot.add(this.headPivot);

    // 6. Right-Hand 3D Blaster & Lightsaber (for 3rd-person combat & walking)
    const gunMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.42, metalness: 0.58 });
    const gripGeo = new THREE.BoxGeometry(0.032, 0.088, 0.044);
    const barrelGeo = new THREE.BoxGeometry(0.04, 0.044, 0.22);
    const muzzleGeo = new THREE.CylinderGeometry(0.013, 0.013, 0.042, 8);
    muzzleGeo.rotateX(Math.PI / 2);

    const grip = new THREE.Mesh(gripGeo, gunMat);
    grip.position.set(0, -0.035, 0.022);
    const barrel = new THREE.Mesh(barrelGeo, gunMat);
    barrel.position.set(0, 0.016, -0.068);
    this.blasterTipMesh = new THREE.Mesh(muzzleGeo, this.blasterTipMat);
    this.blasterTipMesh.position.set(0, 0.016, -0.195);
    this.heldBlasterGroup.add(grip, barrel, this.blasterTipMesh);
    this.heldBlasterGroup.position.set(0.028, -0.49, -0.055);
    this.heldBlasterGroup.rotation.set(Math.PI * 0.46, 0, 0);
    this.heldBlasterGroup.visible = false;
    this.rightArmPivot.add(this.heldBlasterGroup);

    const hiltGeo = new THREE.CylinderGeometry(0.019, 0.021, 0.19, 8);
    const bladeGeo = new THREE.CylinderGeometry(0.012, 0.013, 0.78, 8);
    const glowGeo = new THREE.CylinderGeometry(0.026, 0.028, 0.8, 8);
    const hiltMesh = new THREE.Mesh(hiltGeo, this.bootMat);
    const bladeMesh = new THREE.Mesh(bladeGeo, this.saberBladeMat);
    bladeMesh.position.set(0, 0.46, 0);
    const glowMesh = new THREE.Mesh(glowGeo, this.saberGlowMat);
    glowMesh.position.set(0, 0.46, 0);
    this.heldSaberGroup.add(hiltMesh, bladeMesh, glowMesh);
    this.heldSaberGroup.position.set(0.028, -0.48, -0.052);
    this.heldSaberGroup.rotation.set(-Math.PI * 0.44, 0, -0.12);
    this.heldSaberGroup.visible = false;
    this.rightArmPivot.add(this.heldSaberGroup);

    // Holstered hip weapon indicator
    const holsterGeo = new THREE.BoxGeometry(0.044, 0.14, 0.068);
    const holsterGlowGeo = new THREE.BoxGeometry(0.016, 0.06, 0.024);
    const holsterMesh = new THREE.Mesh(holsterGeo, gunMat);
    const holsterGlow = new THREE.Mesh(holsterGlowGeo, this.hipWeaponMat);
    holsterGlow.position.set(0.022, 0.03, -0.022);
    this.hipWeaponGroup.add(holsterMesh, holsterGlow);
    this.hipWeaponGroup.position.set(0.165, 0.0, 0.01);
    this.hipWeaponGroup.rotation.set(0.24, 0, -0.1);
    this.hipWeaponGroup.visible = false;
    this.torsoPivot.add(this.hipWeaponGroup);

    // 7. Gadget Halo/Wings + Mythic Aura
    const haloGeo = new THREE.TorusGeometry(0.2, 0.014, 8, 22);
    const halo = new THREE.Mesh(haloGeo, this.gadgetHaloMat);
    halo.position.set(0, 0.34, 0.17);
    const wingBladeGeo = new THREE.BoxGeometry(0.28, 0.028, 0.018);
    for (const side of [-1, 1]) {
      const wTop = new THREE.Mesh(wingBladeGeo, this.gadgetHaloMat);
      wTop.position.set(side * 0.24, 0.4, 0.16);
      wTop.rotation.z = side * 0.4;
      this.gadgetHaloGroup.add(wTop);
    }
    this.gadgetHaloGroup.add(halo);
    this.gadgetHaloGroup.visible = false;
    this.torsoPivot.add(this.gadgetHaloGroup);

    const mythicRingGeo = new THREE.TorusGeometry(0.48, 0.028, 8, 28);
    mythicRingGeo.rotateX(Math.PI / 2);
    this.mythicFloorRing = new THREE.Mesh(mythicRingGeo, this.mythicRingMat);
    this.mythicFloorRing.position.set(0, 0.05, 0);
    this.mythicFloorRing.visible = false;
    this.bodyGroup.add(this.mythicFloorRing);

    const mythicOrbGeo = new THREE.SphereGeometry(0.026, 8, 8);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const orb = new THREE.Mesh(mythicOrbGeo, this.mythicOrbMat);
      orb.position.set(Math.cos(a) * 0.32, 0.22 + (i % 2) * 0.16, Math.sin(a) * 0.25);
      this.mythicOrbsGroup.add(orb);
    }
    this.mythicOrbsGroup.visible = false;
    this.torsoPivot.add(this.mythicOrbsGroup);

    this.disposables.push(
      pelvisGeo,
      trunksGeo,
      trunksLegGeo,
      legsPelvisGeo,
      thighGeo,
      kneeGeo,
      shinGeo,
      bareFootGeo,
      pantThighGeo,
      pantShinGeo,
      pantTrimGeo,
      bootCuffGeo,
      bootFootGeo,
      bootTrimGeo,
      bareTorsoGeo,
      neckGeo,
      shirtGeo,
      jacketBodyGeo,
      collarGeo,
      capeGeo,
      chainGeo,
      pendantGeo,
      pauldronGeo,
      pauldronTrimGeo,
      beltStrapGeo,
      buckleGeo,
      pouchGeo,
      shoulderGeo,
      upperArmGeo,
      forearmGeo,
      handGeo,
      sleeveCapGeo,
      sleeveArmGeo,
      cuffGeo,
      bracerGeo,
      bracerTrimGeo,
      gloveGeo,
      gloveTrimGeo,
      gadgetBandGeo,
      visorLensGeo,
      helmBandGeo,
      gunMat,
      gripGeo,
      barrelGeo,
      muzzleGeo,
      hiltGeo,
      bladeGeo,
      glowGeo,
      holsterGeo,
      holsterGlowGeo,
      haloGeo,
      wingBladeGeo,
      mythicRingGeo,
      mythicOrbGeo,
    );
  }

  public getBlasterMuzzleWorldPos(out: THREE.Vector3): boolean {
    if (!this.group.visible || !this.heldBlasterGroup.visible) return false;
    this.group.updateMatrixWorld(true);
    this.blasterTipMesh.getWorldPosition(out);
    return true;
  }

  public applyRpgOutfit(equip?: RpgEquipMap): void {
    const hasTorso = equip ? Boolean(equip.torso) : true;
    const hasLegs = equip ? Boolean(equip.legs) : true;
    const hasBoots = equip ? Boolean(equip.boots) : true;

    this.torsoWearGroup.visible = hasTorso;
    for (const s of this.sleeveGroups) s.visible = hasTorso;
    if (equip?.torso) {
      this.jacketMat.color.set(equip.torso.colorHex);
      this.jacketTrimMat.color.set(equip.torso.accentHex);
      const showCape = isTorsoCoat(equip.torso.templateId, equip.torso.name, equip.torso.rarity);
      this.capeMesh.visible = showCape;
      this.capeMat.color.set(equip.torso.colorHex);
    } else {
      this.jacketMat.color.set('#1e293b');
      this.jacketTrimMat.color.set('#38bdf8');
      this.capeMesh.visible = false;
    }

    this.swimTrunksGroup.visible = !hasLegs;
    this.legsPelvisWear.visible = hasLegs;
    for (const m of this.pantThighMeshes) m.visible = hasLegs;
    for (const m of this.pantShinMeshes) m.visible = hasLegs;
    for (const m of this.pantTrimMeshes) m.visible = hasLegs && Boolean(equip?.legs && equip.legs.rarity !== 'common');
    if (equip?.legs) {
      this.pantsMat.color.set(equip.legs.colorHex);
      this.legsTrimMat.color.set(equip.legs.accentHex);
    } else {
      this.pantsMat.color.set('#172030');
    }

    for (const bm of this.bootMeshes) bm.visible = hasBoots;
    if (equip?.boots) {
      this.bootMat.color.set(equip.boots.colorHex);
      const showTrim = equip.boots.rarity !== 'common';
      for (const tm of this.bootTrimMeshes) tm.visible = showTrim;
      if (showTrim) this.bootTrimMat.color.set(equip.boots.accentHex);
    } else {
      for (const tm of this.bootTrimMeshes) tm.visible = false;
    }

    if (equip?.head) {
      this.headGearGroup.visible = true;
      this.headGearMat.color.set(equip.head.colorHex);
      this.headGemMat.color.set(equip.head.accentHex);
    } else {
      this.headGearGroup.visible = false;
    }

    if (equip?.amulet) {
      this.amuletGroup.visible = true;
      this.jewelryMat.color.set(equip.amulet.colorHex);
      this.amuletGemMat.color.set(equip.amulet.accentHex);
    } else {
      this.amuletGroup.visible = false;
    }

    if (equip?.shoulders) {
      this.shouldersGroup.visible = true;
      this.pauldronMat.color.set(equip.shoulders.colorHex);
      this.pauldronTrimMat.color.set(equip.shoulders.accentHex);
    } else {
      this.shouldersGroup.visible = false;
    }

    if (equip?.belt) {
      this.beltGroup.visible = true;
      this.beltMat.color.set(equip.belt.colorHex);
      this.beltBuckleMat.color.set(equip.belt.accentHex);
    } else {
      this.beltGroup.visible = false;
    }

    const hasBracers = Boolean(equip?.bracers);
    for (const m of this.bracerMeshes) m.visible = hasBracers;
    for (const m of this.bracerTrimMeshes) m.visible = hasBracers;
    if (equip?.bracers) {
      this.bracerMat.color.set(equip.bracers.colorHex);
      this.bracerTrimMat.color.set(equip.bracers.accentHex);
    }

    const hasGloves = Boolean(equip?.gloves);
    for (const m of this.gloveMeshes) m.visible = hasGloves;
    for (const m of this.gloveTrimMeshes) m.visible = hasGloves;
    if (equip?.gloves) {
      this.gloveMat.color.set(equip.gloves.colorHex);
      this.gloveTrimMat.color.set(equip.gloves.accentHex);
    }

    this.hasEquippedWeapon = Boolean(equip?.weapon);
    if (equip?.weapon) {
      this.blasterTipMat.color.set(equip.weapon.colorHex);
      this.saberBladeMat.color.set(equip.weapon.colorHex);
      this.saberGlowMat.color.set(equip.weapon.accentHex || equip.weapon.colorHex);
      this.hipWeaponMat.color.set(equip.weapon.colorHex);
    }

    if (equip?.gadget) {
      this.gadgetBandGroup.visible = true;
      this.gadgetBandMat.color.set(equip.gadget.accentHex || equip.gadget.colorHex);
      const showHalo = equip.gadget.rarity !== 'common';
      this.gadgetHaloGroup.visible = showHalo;
      if (showHalo) this.gadgetHaloMat.color.set(equip.gadget.accentHex);
    } else {
      this.gadgetBandGroup.visible = false;
      this.gadgetHaloGroup.visible = false;
    }

    const mythicItem = equip ? Object.values(equip).find((it) => it?.rarity === 'mythic') ?? null : null;
    this.hasMythicEffect = Boolean(mythicItem);
    if (mythicItem) {
      this.mythicRingMat.color.set(mythicItem.colorHex || '#f97316');
      this.mythicOrbMat.color.set(mythicItem.accentHex || '#fdba74');
    }
  }

  public update(
    elapsed: number,
    delta: number,
    moveSpeed: number,
    visible: boolean,
    pose: CompanionPose = 'walk',
    isUnderwater = false,
    attackSwingFrac = 0,
    weaponKind: RpgWeaponKind = 'blaster',
    holstered = false,
    lookPitch = 0,
  ): void {
    this.group.visible = visible;
    if (!visible) return;

    const showBlaster = !holstered && weaponKind === 'blaster' && pose === 'walk';
    const showSaber = !holstered && this.hasEquippedWeapon && weaponKind === 'lightsaber' && pose === 'walk';
    this.heldBlasterGroup.visible = showBlaster;
    this.heldSaberGroup.visible = showSaber;
    this.hipWeaponGroup.visible = this.hasEquippedWeapon && (holstered || pose !== 'walk');

    this.mythicFloorRing.visible = this.hasMythicEffect && pose === 'walk';
    this.mythicOrbsGroup.visible = this.hasMythicEffect;
    if (this.gadgetHaloGroup.visible) {
      this.gadgetHaloGroup.rotation.z = Math.sin(elapsed * 2.1) * 0.07;
    }
    if (this.hasMythicEffect) {
      this.mythicFloorRing.rotation.z = elapsed * 2.3;
      this.mythicFloorRing.scale.setScalar(1 + Math.sin(elapsed * 5.0) * 0.08);
      this.mythicOrbsGroup.rotation.y = elapsed * 2.5;
    }

    if (pose === 'swim') {
      const swimming = moveSpeed > 0.25 || isUnderwater;
      const stroke = elapsed * (swimming ? 4.4 : 2.1);
      const bodyTilt = isUnderwater ? -1.42 : swimming ? -1.16 : -0.35;
      this.bodyGroup.rotation.x = THREE.MathUtils.damp(this.bodyGroup.rotation.x, bodyTilt, 8, delta);
      this.bodyGroup.position.y = THREE.MathUtils.damp(
        this.bodyGroup.position.y,
        (isUnderwater ? 0.56 : swimming ? 0.76 : 0.04) + Math.sin(elapsed * 2.3) * 0.045,
        8,
        delta,
      );
      this.bodyGroup.position.z = THREE.MathUtils.damp(
        this.bodyGroup.position.z,
        isUnderwater ? 0.28 : swimming ? 0.18 : 0,
        8,
        delta,
      );
      this.torsoPivot.rotation.z = THREE.MathUtils.damp(this.torsoPivot.rotation.z, Math.sin(stroke) * 0.08, 8, delta);
      this.torsoPivot.rotation.x = THREE.MathUtils.damp(this.torsoPivot.rotation.x, swimming ? -0.12 : 0.02, 8, delta);

      const kick = Math.sin(stroke * 1.6) * (swimming ? 0.42 : 0.22);
      this.leftLegPivot.rotation.x = THREE.MathUtils.damp(this.leftLegPivot.rotation.x, kick, 10, delta);
      this.rightLegPivot.rotation.x = THREE.MathUtils.damp(this.rightLegPivot.rotation.x, -kick, 10, delta);
      this.leftKneePivot.rotation.x = THREE.MathUtils.damp(this.leftKneePivot.rotation.x, -0.24 + kick * 0.25, 10, delta);
      this.rightKneePivot.rotation.x = THREE.MathUtils.damp(this.rightKneePivot.rotation.x, -0.24 - kick * 0.25, 10, delta);

      if (swimming) {
        this.leftArmPivot.rotation.x = THREE.MathUtils.damp(this.leftArmPivot.rotation.x, Math.sin(stroke) * 1.15 + 0.55, 10, delta);
        this.rightArmPivot.rotation.x = THREE.MathUtils.damp(this.rightArmPivot.rotation.x, -Math.sin(stroke) * 1.15 + 0.55, 10, delta);
        this.leftArmPivot.rotation.z = THREE.MathUtils.damp(this.leftArmPivot.rotation.z, 0.34 + Math.cos(stroke) * 0.18, 10, delta);
        this.rightArmPivot.rotation.z = THREE.MathUtils.damp(this.rightArmPivot.rotation.z, -0.34 + Math.cos(stroke) * 0.18, 10, delta);
      } else {
        const tread = Math.sin(stroke) * 0.38;
        this.leftArmPivot.rotation.x = THREE.MathUtils.damp(this.leftArmPivot.rotation.x, 0.35 + tread, 8, delta);
        this.rightArmPivot.rotation.x = THREE.MathUtils.damp(this.rightArmPivot.rotation.x, 0.35 - tread, 8, delta);
        this.leftArmPivot.rotation.z = THREE.MathUtils.damp(this.leftArmPivot.rotation.z, 0.52 + Math.cos(stroke) * 0.16, 8, delta);
        this.rightArmPivot.rotation.z = THREE.MathUtils.damp(this.rightArmPivot.rotation.z, -0.52 - Math.cos(stroke) * 0.16, 8, delta);
      }

      this.headPivot.rotation.x = THREE.MathUtils.damp(
        this.headPivot.rotation.x,
        isUnderwater ? 0.58 : swimming ? 0.92 : 0.2,
        8,
        delta,
      );
      this.headPivot.rotation.y = THREE.MathUtils.damp(this.headPivot.rotation.y, 0, 6, delta);
      this.headPivot.rotation.z = THREE.MathUtils.damp(this.headPivot.rotation.z, 0, 6, delta);
      return;
    }

    // Default 'walk' pose
    this.bodyGroup.rotation.x = THREE.MathUtils.damp(this.bodyGroup.rotation.x, 0, 12, delta);
    this.bodyGroup.position.z = THREE.MathUtils.damp(this.bodyGroup.position.z, 0, 12, delta);
    this.leftArmPivot.rotation.z = THREE.MathUtils.damp(this.leftArmPivot.rotation.z, 0.05, 10, delta);
    this.rightArmPivot.rotation.z = THREE.MathUtils.damp(this.rightArmPivot.rotation.z, -0.05, 10, delta);
    this.headPivot.rotation.z = THREE.MathUtils.damp(this.headPivot.rotation.z, 0, 8, delta);
    this.headPivot.rotation.y = THREE.MathUtils.damp(this.headPivot.rotation.y, 0, 8, delta);
    this.headPivot.rotation.x = THREE.MathUtils.damp(
      this.headPivot.rotation.x,
      THREE.MathUtils.clamp(lookPitch * 0.45, -0.38, 0.38),
      10,
      delta,
    );

    const isMoving = moveSpeed > 0.25;
    if (isMoving) {
      this.walkCycle += delta * (4.6 + moveSpeed * 0.8);
      const swing = Math.sin(this.walkCycle) * 0.42;
      this.leftLegPivot.rotation.x = THREE.MathUtils.damp(this.leftLegPivot.rotation.x, swing, 12, delta);
      this.rightLegPivot.rotation.x = THREE.MathUtils.damp(this.rightLegPivot.rotation.x, -swing, 12, delta);
      this.leftKneePivot.rotation.x = THREE.MathUtils.damp(
        this.leftKneePivot.rotation.x,
        Math.min(0, -swing * 0.45),
        12,
        delta,
      );
      this.rightKneePivot.rotation.x = THREE.MathUtils.damp(
        this.rightKneePivot.rotation.x,
        Math.min(0, swing * 0.45),
        12,
        delta,
      );
      this.leftArmPivot.rotation.x = THREE.MathUtils.damp(this.leftArmPivot.rotation.x, -swing * 0.65, 12, delta);
      const targetRightArmX = showBlaster
        ? 1.32 + lookPitch * 0.65 + attackSwingFrac * 0.28
        : attackSwingFrac > 0.01
          ? 1.45 - (1 - attackSwingFrac) * 1.1
          : showSaber
            ? 0.42 + swing * 0.25
            : swing * 0.65;
      this.rightArmPivot.rotation.x = THREE.MathUtils.damp(this.rightArmPivot.rotation.x, targetRightArmX, 16, delta);
      this.bodyGroup.position.y = Math.abs(Math.sin(this.walkCycle)) * 0.028;
      this.torsoPivot.rotation.x = THREE.MathUtils.damp(this.torsoPivot.rotation.x, 0.04, 8, delta);
      this.torsoPivot.rotation.z = THREE.MathUtils.damp(
        this.torsoPivot.rotation.z,
        Math.cos(this.walkCycle) * 0.024,
        10,
        delta,
      );
    } else {
      this.leftLegPivot.rotation.x = THREE.MathUtils.damp(this.leftLegPivot.rotation.x, 0, 10, delta);
      this.rightLegPivot.rotation.x = THREE.MathUtils.damp(this.rightLegPivot.rotation.x, 0, 10, delta);
      this.leftKneePivot.rotation.x = THREE.MathUtils.damp(this.leftKneePivot.rotation.x, 0, 10, delta);
      this.rightKneePivot.rotation.x = THREE.MathUtils.damp(this.rightKneePivot.rotation.x, 0, 10, delta);
      this.leftArmPivot.rotation.x = THREE.MathUtils.damp(this.leftArmPivot.rotation.x, 0, 10, delta);
      const targetRightArmX = showBlaster
        ? 1.38 + lookPitch * 0.7 + attackSwingFrac * 0.3
        : attackSwingFrac > 0.01
          ? 1.5 - (1 - attackSwingFrac) * 1.15
          : showSaber
            ? 0.34
            : 0;
      this.rightArmPivot.rotation.x = THREE.MathUtils.damp(this.rightArmPivot.rotation.x, targetRightArmX, 16, delta);
      this.bodyGroup.position.y = THREE.MathUtils.damp(this.bodyGroup.position.y, 0, 10, delta);
      this.torsoPivot.rotation.x = THREE.MathUtils.damp(
        this.torsoPivot.rotation.x,
        Math.sin(elapsed * 1.7) * 0.012,
        6,
        delta,
      );
      this.torsoPivot.rotation.z = THREE.MathUtils.damp(this.torsoPivot.rotation.z, 0, 8, delta);
    }
  }

  public dispose(): void {
    for (const d of this.disposables) {
      d.dispose();
    }
  }
}
