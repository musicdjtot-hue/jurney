import * as THREE from 'three';
import type { RpgEquipMap } from '../types/simulation';

const FACE_PHOTO_URL =
  (typeof window !== 'undefined' &&
    (window as unknown as { __COMPANION_FACE_DATA_URI__?: string }).__COMPANION_FACE_DATA_URI__) ||
  '/assets/aistudio/IMG_20251108_1404042_3246a7c8.jpg';

function paintFallbackFace(ctx: CanvasRenderingContext2D): void {
  const skinGrad = ctx.createRadialGradient(256, 250, 50, 256, 256, 280);
  skinGrad.addColorStop(0, '#e6b797');
  skinGrad.addColorStop(0.65, '#d59d79');
  skinGrad.addColorStop(1, '#bd825f');
  ctx.fillStyle = skinGrad;
  ctx.fillRect(0, 0, 512, 512);

  ctx.strokeStyle = '#6b4f3a';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(156, 178);
  ctx.quadraticCurveTo(192, 162, 226, 176);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(356, 178);
  ctx.quadraticCurveTo(320, 162, 286, 176);
  ctx.stroke();

  for (const ex of [192, 320]) {
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.ellipse(ex, 214, 22, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#6f9b93';
    ctx.beginPath();
    ctx.arc(ex, 214, 10.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(ex, 214, 5.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ex - 3.2, 209.5, 2.8, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = '#c8737f';
  ctx.beginPath();
  ctx.ellipse(256, 365, 40, 16, 0, 0, Math.PI * 2);
  ctx.fill();
}

let sharedFaceTex: THREE.CanvasTexture | null = null;
let sharedFaceRefCount = 0;

function acquireSharedFaceTexture(maxAnisotropy: number): {
  texture: THREE.CanvasTexture;
  release: () => void;
} {
  if (!sharedFaceTex) {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d')!;

    paintFallbackFace(ctx);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAnisotropy;
    sharedFaceTex = tex;

    const img = new Image();
    if (!FACE_PHOTO_URL.startsWith('data:')) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => {
      if (!sharedFaceTex) return;
      const w = img.naturalWidth || img.width;
      const h = img.naturalHeight || img.height;
      if (!w || !h) return;

      const off = document.createElement('canvas');
      off.width = 512;
      off.height = 512;
      const octx = off.getContext('2d')!;

      // Crop strictly the full human face (hairline to chin, cheek to cheek) from the portrait photo
      const sx = w * 0.06;
      const sy = h * 0.13;
      const sw = w * 0.88;
      const sh = h * 0.815;
      octx.drawImage(img, sx, sy, sw, sh, 0, 0, 512, 512);

      let skinCenter = 'rgb(218,166,130)';
      let skinMid = 'rgb(208,152,116)';
      let skinEdge = 'rgb(194,136,102)';
      try {
        const leftSample = octx.getImageData(124, 272, 24, 24).data;
        const rightSample = octx.getImageData(364, 272, 24, 24).data;
        let rSum = 0;
        let gSum = 0;
        let bSum = 0;
        const pxCount = (leftSample.length + rightSample.length) / 4;
        for (let i = 0; i < leftSample.length; i += 4) {
          rSum += leftSample[i] + rightSample[i];
          gSum += leftSample[i + 1] + rightSample[i + 1];
          bSum += leftSample[i + 2] + rightSample[i + 2];
        }
        const r = Math.round((rSum / pxCount) * 0.72 + 213 * 0.28);
        const g = Math.round((gSum / pxCount) * 0.72 + 150 * 0.28);
        const b = Math.round((bSum / pxCount) * 0.72 + 112 * 0.28);
        skinCenter = `rgb(${Math.min(255, r + 6)},${Math.min(255, g + 5)},${Math.min(255, b + 4)})`;
        skinMid = `rgb(${r},${g},${b})`;
        skinEdge = `rgb(${Math.max(0, r - 14)},${Math.max(0, g - 14)},${Math.max(0, b - 14)})`;
      } catch {
        // Fallback warm golden-tan skin palette
      }

      const baseGrad = ctx.createRadialGradient(256, 256, 60, 256, 256, 320);
      baseGrad.addColorStop(0, skinCenter);
      baseGrad.addColorStop(0.6, skinMid);
      baseGrad.addColorStop(1, skinEdge);
      ctx.fillStyle = baseGrad;
      ctx.fillRect(0, 0, 512, 512);

      // Keep forehead, eyes, nose, cheeks, lips, and chin crisp while feathering outer hair/background corners
      octx.save();
      octx.globalCompositeOperation = 'destination-in';
      octx.translate(256, 260);
      octx.scale(0.92, 1.06);
      const maskGrad = octx.createRadialGradient(0, 0, 170, 0, 0, 246);
      maskGrad.addColorStop(0, 'rgba(0,0,0,1)');
      maskGrad.addColorStop(0.76, 'rgba(0,0,0,0.97)');
      maskGrad.addColorStop(0.9, 'rgba(0,0,0,0.58)');
      maskGrad.addColorStop(1, 'rgba(0,0,0,0)');
      octx.fillStyle = maskGrad;
      octx.fillRect(-320, -320, 640, 640);
      octx.restore();

      // Draw full portrait face at exact 0.667 crop aspect inside front-face UV box (92..420 x 10..502)
      ctx.drawImage(off, 92, 10, 328, 492);
      tex.needsUpdate = true;
    };
    img.src = FACE_PHOTO_URL;
  }

  sharedFaceRefCount++;
  const texRef = sharedFaceTex;
  let released = false;
  return {
    texture: texRef,
    release: () => {
      if (released) return;
      released = true;
      sharedFaceRefCount = Math.max(0, sharedFaceRefCount - 1);
      if (sharedFaceRefCount === 0 && sharedFaceTex === texRef) {
        texRef.dispose();
        sharedFaceTex = null;
      }
    },
  };
}

interface CompanionPalette {
  skinMat: THREE.MeshStandardMaterial;
  skinShadowMat: THREE.MeshStandardMaterial;
  headFaceMat: THREE.MeshStandardMaterial;
  hairMat: THREE.MeshStandardMaterial;
  hairHighlightMat: THREE.MeshStandardMaterial;
  hairDeepMat: THREE.MeshStandardMaterial;
  bikiniMat: THREE.MeshStandardMaterial;
  bikiniMetalMat: THREE.MeshStandardMaterial;
  jacketMat: THREE.MeshStandardMaterial;
  jacketTrimMat: THREE.MeshStandardMaterial;
  topMat: THREE.MeshStandardMaterial;
  skirtMat: THREE.MeshStandardMaterial;
  legsTrimMat: THREE.MeshStandardMaterial;
  bootMat: THREE.MeshStandardMaterial;
  jewelryMat: THREE.MeshStandardMaterial;
  disposables: { dispose: () => void }[];
}

function createCompanionPalette(maxAnisotropy: number): CompanionPalette {
  const faceHandle = acquireSharedFaceTexture(maxAnisotropy);
  // Warm sun-kissed golden tan matching beach photo
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xd59670,
    roughness: 0.5,
    metalness: 0.02,
  });
  const skinShadowMat = new THREE.MeshStandardMaterial({
    color: 0xb97955,
    roughness: 0.56,
    metalness: 0.02,
  });
  const headFaceMat = new THREE.MeshStandardMaterial({
    map: faceHandle.texture,
    emissiveMap: faceHandle.texture,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0.14,
    roughness: 0.56,
    metalness: 0.0,
  });
  // Long sleek chestnut-brown hair matching the portrait photo
  const hairMat = new THREE.MeshStandardMaterial({
    color: 0x6f533c,
    roughness: 0.5,
    metalness: 0.06,
  });
  const hairHighlightMat = new THREE.MeshStandardMaterial({
    color: 0x937254,
    roughness: 0.46,
    metalness: 0.06,
  });
  const hairDeepMat = new THREE.MeshStandardMaterial({
    color: 0x4f3827,
    roughness: 0.54,
    metalness: 0.05,
  });
  // Black triangle string bikini base
  const bikiniMat = new THREE.MeshStandardMaterial({
    color: 0x111318,
    roughness: 0.62,
    metalness: 0.05,
    side: THREE.DoubleSide,
  });
  const bikiniMetalMat = new THREE.MeshStandardMaterial({
    color: 0xdbeafe,
    roughness: 0.2,
    metalness: 0.88,
  });
  // Equipped clothing materials
  const jacketMat = new THREE.MeshStandardMaterial({
    color: 0xddd4c3,
    roughness: 0.68,
    metalness: 0.04,
    side: THREE.DoubleSide,
  });
  const jacketTrimMat = new THREE.MeshStandardMaterial({
    color: 0xc9beac,
    roughness: 0.58,
    metalness: 0.08,
  });
  const topMat = new THREE.MeshStandardMaterial({
    color: 0x13161f,
    roughness: 0.74,
    metalness: 0.04,
  });
  const skirtMat = new THREE.MeshStandardMaterial({
    color: 0x161926,
    roughness: 0.62,
    metalness: 0.08,
    side: THREE.DoubleSide,
  });
  const legsTrimMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    roughness: 0.35,
    metalness: 0.45,
  });
  const bootMat = new THREE.MeshStandardMaterial({
    color: 0x10131d,
    roughness: 0.3,
    metalness: 0.25,
  });
  const jewelryMat = new THREE.MeshStandardMaterial({
    color: 0xeab308,
    roughness: 0.28,
    metalness: 0.78,
  });

  return {
    skinMat,
    skinShadowMat,
    headFaceMat,
    hairMat,
    hairHighlightMat,
    hairDeepMat,
    bikiniMat,
    bikiniMetalMat,
    jacketMat,
    jacketTrimMat,
    topMat,
    skirtMat,
    legsTrimMat,
    bootMat,
    jewelryMat,
    disposables: [
      { dispose: faceHandle.release },
      skinMat,
      skinShadowMat,
      headFaceMat,
      hairMat,
      hairHighlightMat,
      hairDeepMat,
      bikiniMat,
      bikiniMetalMat,
      jacketMat,
      jacketTrimMat,
      topMat,
      skirtMat,
      legsTrimMat,
      bootMat,
      jewelryMat,
    ],
  };
}

function buildHeadAndHair(p: CompanionPalette): THREE.Group {
  const headPivot = new THREE.Group();

  // High-resolution sculpted human head (-Z front) matched anatomically to photo facial landmarks
  const headGeo = new THREE.SphereGeometry(0.098, 60, 48);
  headGeo.scale(0.74, 1.16, 0.95);
  const headPos = headGeo.getAttribute('position');
  const headUv = headGeo.getAttribute('uv');
  const maxHeadX = 0.098 * 0.74;
  const maxHeadY = 0.098 * 1.16;
  const gauss2 = (dx: number, rx: number, dy: number, ry: number): number =>
    Math.exp(-((dx * dx) / (rx * rx) + (dy * dy) / (ry * ry)));

  for (let i = 0; i < headPos.count; i++) {
    let vx = headPos.getX(i);
    let vy = headPos.getY(i);
    let vz = headPos.getZ(i);
    if (vy < 0) {
      const t = THREE.MathUtils.clamp(-vy / maxHeadY, 0, 1);
      const jawTaper = 1 - 0.21 * Math.pow(t, 1.62);
      vx *= jawTaper;
      if (vz < 0) {
        vz *= 1 - 0.1 * Math.pow(t, 1.85);
      }
    }

    const nx = vx / maxHeadX;
    const ny = vy / maxHeadY;
    const rawVz = vz;

    // Anatomical front-hemisphere facial sculpting (negative Z = forward toward viewer)
    if (rawVz < 0) {
      const frontMask = THREE.MathUtils.clamp(-rawVz / 0.032, 0, 1);
      const absNx = Math.abs(nx);
      const noseCenterX = nx - 0.015;

      // Forehead gentle convexity & brow ridge
      const foreheadDome = gauss2(nx, 0.64, ny - 0.5, 0.34) * 0.0024;
      const browRidge =
        gauss2(absNx - 0.34, 0.24, ny - 0.18, 0.085) * 0.0038 +
        gauss2(noseCenterX, 0.14, ny - 0.15, 0.08) * 0.0022;

      // Eye socket indentations around both eyes (orbital hollows)
      const eyeSocketL = gauss2(nx - 0.37, 0.175, ny - 0.015, 0.125);
      const eyeSocketR = gauss2(nx + 0.35, 0.175, ny - 0.03, 0.125);
      const eyeHollow = (eyeSocketL + eyeSocketR) * -0.0056;

      // Prominent nose bridge, rounded tip, and subtle nostril wings projecting forward (-Z)
      const bridgeProfile =
        ny > -0.35 && ny < 0.12
          ? THREE.MathUtils.smoothstep(ny, 0.12, -0.04) *
            THREE.MathUtils.smoothstep(ny, -0.38, -0.22)
          : 0;
      const noseBridge =
        Math.exp(-(noseCenterX * noseCenterX) / (0.11 * 0.11)) * bridgeProfile * 0.0105;
      const noseTip = gauss2(noseCenterX, 0.125, ny + 0.31, 0.115) * 0.015;
      const nostrils =
        (gauss2(nx - 0.135, 0.085, ny + 0.33, 0.075) +
          gauss2(nx + 0.11, 0.085, ny + 0.33, 0.075)) *
        0.0046;

      // Cheekbones & soft cheek fullness
      const cheeks = gauss2(absNx - 0.48, 0.24, ny + 0.17, 0.18) * 0.004;

      // Mouth mound, upper/lower lip fullness, and mentolabial crease
      const mouthMound = gauss2(noseCenterX, 0.29, ny + 0.54, 0.15) * 0.0034;
      const upperLip = gauss2(noseCenterX, 0.21, ny + 0.49, 0.055) * 0.0035;
      const lipPartCrease = gauss2(noseCenterX, 0.19, ny + 0.535, 0.03) * -0.0014;
      const lowerLip = gauss2(noseCenterX, 0.19, ny + 0.575, 0.055) * 0.0032;
      const chinCrease = gauss2(noseCenterX, 0.22, ny + 0.69, 0.065) * -0.0026;

      // Forward sculpted chin prominence & subtle vertical chin drop
      const chinForward = gauss2(noseCenterX, 0.24, ny + 0.84, 0.125) * 0.0068;
      vy -= gauss2(noseCenterX, 0.22, ny + 0.88, 0.11) * 0.0018 * frontMask;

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
        lipPartCrease +
        lowerLip +
        chinCrease +
        chinForward;

      vz -= deltaZ * frontMask;
    }

    headPos.setXYZ(i, vx, vy, vz);

    // Undistorted orthographic front projection computed from base head coordinates so sculpted relief never warps the photo
    const backPush = rawVz > 0 ? THREE.MathUtils.clamp(rawVz / 0.04, 0, 1) : 0;
    const uEdge = vx >= 0 ? 0.02 : 0.98;
    const uFront = THREE.MathUtils.clamp(0.5 - nx * 0.32, 0.02, 0.98);
    const u = THREE.MathUtils.lerp(uFront, uEdge, backPush);
    const v = THREE.MathUtils.clamp(0.02 + ((ny + 0.96) / 1.84) * 0.96, 0.02, 0.98);
    headUv.setXY(i, u, v);
  }
  headPos.needsUpdate = true;
  headUv.needsUpdate = true;
  headGeo.computeVertexNormals();
  const head = new THREE.Mesh(headGeo, p.headFaceMat);
  headPivot.add(head);

  // Sleek crown hair cap sitting cleanly above the forehead hairline
  const crownGeo = new THREE.SphereGeometry(0.101, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.52);
  crownGeo.scale(0.78, 1.12, 1.0);
  const crown = new THREE.Mesh(crownGeo, p.hairMat);
  crown.position.set(0, 0.026, 0.022);
  crown.rotation.x = 0.48;
  headPivot.add(crown);

  const napeFillGeo = new THREE.SphereGeometry(0.092, 16, 12);
  napeFillGeo.scale(0.78, 1.08, 0.92);
  const napeFill = new THREE.Mesh(napeFillGeo, p.hairDeepMat);
  napeFill.position.set(0, -0.018, 0.028);
  headPivot.add(napeFill);

  // Lush wavy waterfall flowing behind shoulders
  const backHairGeo = new THREE.CylinderGeometry(
    0.084,
    0.128,
    0.42,
    20,
    1,
    true,
    -Math.PI * 0.56,
    Math.PI * 1.12,
  );
  const backHair = new THREE.Mesh(backHairGeo, p.hairMat);
  backHair.position.set(0, -0.145, 0.044);
  backHair.rotation.x = 0.1;
  headPivot.add(backHair);

  p.disposables.push(headGeo, crownGeo, napeFillGeo, backHairGeo);

  // Smooth center-parted hairline strands framing temples & cheeks flush with the head
  for (const side of [-1, 1]) {
    const frontCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.012, 0.114, -0.036),
      new THREE.Vector3(side * 0.068, 0.078, -0.038),
      new THREE.Vector3(side * 0.079, 0.012, -0.014),
      new THREE.Vector3(side * 0.09, -0.11, 0.014),
      new THREE.Vector3(side * 0.086, -0.23, -0.012),
    ]);
    const frontLockGeo = new THREE.TubeGeometry(frontCurve, 18, 0.013, 8, false);
    const frontLock = new THREE.Mesh(frontLockGeo, p.hairHighlightMat);
    headPivot.add(frontLock);

    const sideCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.068, 0.068, 0.004),
      new THREE.Vector3(side * 0.088, -0.012, 0.028),
      new THREE.Vector3(side * 0.102, -0.115, 0.046),
      new THREE.Vector3(side * 0.114, -0.225, 0.054),
      new THREE.Vector3(side * 0.104, -0.325, 0.04),
    ]);
    const sideLockGeo = new THREE.TubeGeometry(sideCurve, 16, 0.019, 8, false);
    const sideLock = new THREE.Mesh(sideLockGeo, p.hairMat);
    headPivot.add(sideLock);

    const deepCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.06, 0.04, 0.04),
      new THREE.Vector3(side * 0.084, -0.06, 0.066),
      new THREE.Vector3(side * 0.102, -0.18, 0.08),
      new THREE.Vector3(side * 0.11, -0.3, 0.072),
    ]);
    const deepLockGeo = new THREE.TubeGeometry(deepCurve, 14, 0.018, 8, false);
    const deepLock = new THREE.Mesh(deepLockGeo, p.hairDeepMat);
    headPivot.add(deepLock);

    p.disposables.push(frontLockGeo, sideLockGeo, deepLockGeo);
  }

  return headPivot;
}

/**
 * Curved triangle bikini cup matching natural sculpted bust contours.
 */
function buildBikiniCupGeometry(side: -1 | 1): THREE.BufferGeometry {
  const segU = 10;
  const segV = 10;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const rx = 0.0605 * 0.96;
  const ry = 0.0605 * 1.03;
  const rz = 0.0605 * 0.93;

  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV;
    const theta = THREE.MathUtils.lerp(-0.92, 0.92, v);
    const halfPhi = THREE.MathUtils.lerp(0.96, 0.07, Math.pow(v, 0.94));
    const phiOffset = side * THREE.MathUtils.lerp(0.05, -0.05, v);
    for (let iu = 0; iu <= segU; iu++) {
      const u = iu / segU;
      const phi = phiOffset + THREE.MathUtils.lerp(-halfPhi, halfPhi, u);
      const x = rx * Math.cos(theta) * Math.sin(phi);
      const y = ry * Math.sin(theta);
      const z = -rz * Math.cos(theta) * Math.cos(phi);
      positions.push(x, y, z);
      uvs.push(u, v);
    }
  }

  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * (segU + 1) + iu;
      const b = a + 1;
      const c = a + (segU + 1);
      const d = c + 1;
      indices.push(a, b, d, a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Curved bikini bottom panels (front V-cut + rear brief) conforming tightly over sculpted pelvis/hips.
 */
function buildBikiniBottomPanelGeometry(isFront: boolean): THREE.BufferGeometry {
  const segU = 14;
  const segV = 10;
  const positions: number[] = [];
  const indices: number[] = [];

  const rx = 0.138 * 1.12;
  const ry = 0.138 * 0.72;
  const rz = 0.138 * 0.85;

  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV; // 0 = crotch bottom, 1 = top waistband
    const theta = isFront
      ? THREE.MathUtils.lerp(-1.38, 0.28, v)
      : THREE.MathUtils.lerp(-1.38, 0.3, v);
    const maxPhi = isFront
      ? THREE.MathUtils.lerp(0.24, 1.46, Math.pow(v, 0.78))
      : THREE.MathUtils.lerp(0.32, 1.48, Math.pow(v, 0.65));

    for (let iu = 0; iu <= segU; iu++) {
      const u = (iu / segU) * 2 - 1; // -1..1
      const phi = u * maxPhi;
      // V-cut front dip in middle, high-cut hip rise on outer sides!
      const hipLift = Math.pow(Math.abs(u), 1.45) * v * (isFront ? 0.036 : 0.028);
      const centerDip = isFront ? (1 - Math.abs(u)) * v * -0.016 : (1 - Math.abs(u)) * v * -0.008;
      const x = rx * Math.cos(theta) * Math.sin(phi);
      const y = ry * Math.sin(theta) + hipLift + centerDip;
      const zSign = isFront ? -1 : 1;
      const z = zSign * rz * Math.cos(theta) * Math.cos(phi);
      positions.push(x, y, z);
    }
  }

  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * (segU + 1) + iu;
      const b = a + 1;
      const c = a + (segU + 1);
      const d = c + 1;
      if (isFront) {
        indices.push(a, b, d, a, d, c);
      } else {
        indices.push(a, d, b, a, c, d);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildSculptedThighGeometry(length = 0.36): THREE.LatheGeometry {
  const pts = [
    new THREE.Vector2(0.063, length * 0.5),
    new THREE.Vector2(0.061, length * 0.28),
    new THREE.Vector2(0.056, length * 0.05),
    new THREE.Vector2(0.049, -length * 0.22),
    new THREE.Vector2(0.043, -length * 0.46),
    new THREE.Vector2(0.041, -length * 0.5),
  ];
  const geo = new THREE.LatheGeometry(pts, 16);
  geo.scale(0.98, 1.0, 1.04);
  return geo;
}

function buildSculptedCalfGeometry(length = 0.37): THREE.LatheGeometry {
  const pts = [
    new THREE.Vector2(0.042, length * 0.5),
    new THREE.Vector2(0.045, length * 0.26),
    new THREE.Vector2(0.044, length * 0.08),
    new THREE.Vector2(0.036, -length * 0.18),
    new THREE.Vector2(0.029, -length * 0.44),
    new THREE.Vector2(0.028, -length * 0.5),
  ];
  const geo = new THREE.LatheGeometry(pts, 14);
  geo.scale(0.95, 1.0, 1.04);
  return geo;
}

interface TorsoVisualRefs {
  bareBustGroup: THREE.Group;
  bikiniTopGroup: THREE.Group;
  torsoWearGroup: THREE.Group;
  dressHemMesh: THREE.Mesh;
  capeMesh: THREE.Mesh;
  capeMat: THREE.MeshStandardMaterial;
  amuletGroup: THREE.Group;
  amuletGemMat: THREE.MeshBasicMaterial;
  shouldersGroup: THREE.Group;
  pauldronMat: THREE.MeshStandardMaterial;
  pauldronTrimMat: THREE.MeshBasicMaterial;
  beltGroup: THREE.Group;
  beltMat: THREE.MeshStandardMaterial;
  beltBuckleMat: THREE.MeshStandardMaterial;
}

function buildSculptedTorsoAndTopLayers(
  p: CompanionPalette,
  target: THREE.Group,
  disposables: { dispose: () => void }[],
): TorsoVisualRefs {
  // 1. Sculpted anatomical female hourglass torso underneath
  const torsoPts = [
    new THREE.Vector2(0.114, 0.0),
    new THREE.Vector2(0.109, 0.035),
    new THREE.Vector2(0.094, 0.075),
    new THREE.Vector2(0.081, 0.125), // slender toned waist
    new THREE.Vector2(0.086, 0.17),
    new THREE.Vector2(0.104, 0.225), // ribcage
    new THREE.Vector2(0.108, 0.275), // upper chest
    new THREE.Vector2(0.094, 0.322), // shoulder slope
    new THREE.Vector2(0.056, 0.356), // neck base
  ];
  const bareTorsoGeo = new THREE.LatheGeometry(torsoPts, 24);
  bareTorsoGeo.scale(1.17, 1.0, 0.72);
  // Subtle natural lumbar S-curve offset
  const posAttr = bareTorsoGeo.getAttribute('position');
  for (let i = 0; i < posAttr.count; i++) {
    const vy = posAttr.getY(i);
    const vz = posAttr.getZ(i);
    const lumbarCurve = Math.sin(THREE.MathUtils.clamp(vy / 0.35, 0, 1) * Math.PI) * -0.008;
    posAttr.setZ(i, vz + lumbarCurve);
  }
  bareTorsoGeo.computeVertexNormals();
  const bareTorso = new THREE.Mesh(bareTorsoGeo, p.skinMat);
  target.add(bareTorso);

  // Subtle sculpted navel dimple on toned midriff
  const navelGeo = new THREE.SphereGeometry(0.0065, 8, 8);
  navelGeo.scale(0.8, 1.3, 0.4);
  const navel = new THREE.Mesh(navelGeo, p.skinShadowMat);
  navel.position.set(0, 0.082, -0.072);
  target.add(navel);

  // Collarbone contours
  const clavGeo = new THREE.CylinderGeometry(0.006, 0.0045, 0.095, 8);
  for (const side of [-1, 1]) {
    const clav = new THREE.Mesh(clavGeo, p.skinMat);
    clav.position.set(side * 0.052, 0.335, -0.036);
    clav.rotation.z = side * (Math.PI / 2 - 0.18);
    clav.rotation.y = side * -0.22;
    target.add(clav);
  }

  // Natural contoured bare breasts (hidden whenever a torso garment is equipped so skin never clips through clothes!)
  const bareBustGroup = new THREE.Group();
  const breastGeo = new THREE.SphereGeometry(0.057, 18, 14);
  breastGeo.scale(0.96, 1.03, 0.92);
  for (const side of [-1, 1]) {
    const breast = new THREE.Mesh(breastGeo, p.skinMat);
    breast.position.set(side * 0.056, 0.254, -0.062);
    breast.rotation.y = side * -0.16;
    breast.rotation.x = 0.14;
    bareBustGroup.add(breast);
  }
  target.add(bareBustGroup);

  // Smooth tanned neck (always visible)
  const neckGeo = new THREE.CylinderGeometry(0.039, 0.046, 0.115, 16);
  const neck = new THREE.Mesh(neckGeo, p.skinMat);
  neck.position.set(0, 0.398, 0.004);
  target.add(neck);

  // 2. Black Triangle String Bikini Top (visible when no torso outfit is equipped)
  const bikiniTopGroup = new THREE.Group();
  const leftCupGeo = buildBikiniCupGeometry(-1);
  const rightCupGeo = buildBikiniCupGeometry(1);
  const cupGeos = [leftCupGeo, rightCupGeo];
  for (let i = 0; i < 2; i++) {
    const side = i === 0 ? -1 : 1;
    const cup = new THREE.Mesh(cupGeos[i], p.bikiniMat);
    cup.position.set(side * 0.056, 0.254, -0.062);
    cup.rotation.y = side * -0.16;
    cup.rotation.x = 0.14;
    bikiniTopGroup.add(cup);

    // Halter neck string curving from cup apex over shoulder around nape of neck
    const strapCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.053, 0.298, -0.088),
      new THREE.Vector3(side * 0.048, 0.348, -0.042),
      new THREE.Vector3(side * 0.041, 0.376, 0.004),
      new THREE.Vector3(side * 0.022, 0.368, 0.046),
      new THREE.Vector3(0, 0.364, 0.051),
    ]);
    const strapGeo = new THREE.TubeGeometry(strapCurve, 16, 0.0034, 6, false);
    const strap = new THREE.Mesh(strapGeo, p.bikiniMat);
    bikiniTopGroup.add(strap);
    disposables.push(strapGeo);
  }

  // Thin under-bust back band wrapping around ribcage
  const underBandCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.088, 0.208, -0.064),
    new THREE.Vector3(-0.126, 0.208, -0.01),
    new THREE.Vector3(-0.105, 0.21, 0.058),
    new THREE.Vector3(0, 0.212, 0.075),
    new THREE.Vector3(0.105, 0.21, 0.058),
    new THREE.Vector3(0.126, 0.208, -0.01),
    new THREE.Vector3(0.088, 0.208, -0.064),
  ]);
  const underBandGeo = new THREE.TubeGeometry(underBandCurve, 22, 0.0032, 6, false);
  const underBand = new THREE.Mesh(underBandGeo, p.bikiniMat);
  bikiniTopGroup.add(underBand);

  // Center bridge string & metallic silver bikini clasp matching photo
  const centerBridgeGeo = new THREE.CylinderGeometry(0.0026, 0.0026, 0.046, 6);
  centerBridgeGeo.rotateZ(Math.PI / 2);
  const centerBridge = new THREE.Mesh(centerBridgeGeo, p.bikiniMat);
  centerBridge.position.set(0, 0.212, -0.102);
  const centerClaspGeo = new THREE.BoxGeometry(0.016, 0.006, 0.006);
  const centerClasp = new THREE.Mesh(centerClaspGeo, p.bikiniMetalMat);
  centerClasp.position.set(0, 0.212, -0.104);
  bikiniTopGroup.add(centerBridge, centerClasp);
  target.add(bikiniTopGroup);

  // 3. Equipped Torso Clothing: sculpted form-fitting bodice + bust contour + tailored curved open jacket
  const torsoWearGroup = new THREE.Group();

  // Fitted inner top extending down to y=-0.055 so waist tucks cleanly into skirt/pants with zero skin gap
  const bodicePts = [
    new THREE.Vector2(0.126, -0.055),
    new THREE.Vector2(0.123, 0.0),
    new THREE.Vector2(0.118, 0.035),
    new THREE.Vector2(0.103, 0.075),
    new THREE.Vector2(0.091, 0.125),
    new THREE.Vector2(0.096, 0.17),
    new THREE.Vector2(0.114, 0.225),
    new THREE.Vector2(0.117, 0.275),
    new THREE.Vector2(0.103, 0.322),
    new THREE.Vector2(0.058, 0.352),
  ];
  const bodiceGeo = new THREE.LatheGeometry(bodicePts, 24);
  bodiceGeo.scale(1.17, 1.0, 0.74);
  const bodicePos = bodiceGeo.getAttribute('position');
  for (let i = 0; i < bodicePos.count; i++) {
    const vy = bodicePos.getY(i);
    const vz = bodicePos.getZ(i);
    const lumbarCurve = Math.sin(THREE.MathUtils.clamp(vy / 0.35, 0, 1) * Math.PI) * -0.008;
    bodicePos.setZ(i, vz + lumbarCurve);
  }
  bodiceGeo.computeVertexNormals();
  const bodiceMesh = new THREE.Mesh(bodiceGeo, p.topMat);
  torsoWearGroup.add(bodiceMesh);

  // Contoured clothed bust sculpted into the inner top (zero clipping!)
  const clothedBustGeo = new THREE.SphereGeometry(0.06, 18, 14);
  clothedBustGeo.scale(1.01, 1.05, 0.94);
  for (const side of [-1, 1]) {
    const cBust = new THREE.Mesh(clothedBustGeo, p.topMat);
    cBust.position.set(side * 0.056, 0.254, -0.064);
    cBust.rotation.y = side * -0.16;
    cBust.rotation.x = 0.14;
    torsoWearGroup.add(cBust);
  }

  // Tailored curved open jacket wrapping back, shoulders, and outer torso sides cleanly around bust
  const jacketBodyGeo = new THREE.CylinderGeometry(
    0.128,
    0.115,
    0.335,
    24,
    1,
    true,
    -Math.PI * 0.78,
    Math.PI * 1.56,
  );
  const jacketBody = new THREE.Mesh(jacketBodyGeo, p.jacketMat);
  jacketBody.scale.set(1.2, 1.0, 0.86);
  jacketBody.position.set(0, 0.168, 0.006);
  torsoWearGroup.add(jacketBody);

  // Snug collar wrapping cleanly around the back & sides of the neck base
  const collarGeo = new THREE.TorusGeometry(0.052, 0.011, 8, 18, Math.PI * 1.15);
  const collar = new THREE.Mesh(collarGeo, p.jacketTrimMat);
  collar.position.set(0, 0.354, 0.006);
  collar.rotation.x = Math.PI / 2 - 0.12;
  collar.rotation.z = -Math.PI * 0.075;
  torsoWearGroup.add(collar);

  // Curved contoured lapel trims framing the open chest outside the bust contour (no flat boxes!)
  for (const side of [-1, 1]) {
    const lapelCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.048, 0.348, -0.02),
      new THREE.Vector3(side * 0.082, 0.312, -0.06),
      new THREE.Vector3(side * 0.105, 0.246, -0.082),
      new THREE.Vector3(side * 0.094, 0.155, -0.078),
      new THREE.Vector3(side * 0.074, 0.015, -0.088),
    ]);
    const lapelTubeGeo = new THREE.TubeGeometry(lapelCurve, 18, 0.011, 8, false);
    const lapelTube = new THREE.Mesh(lapelTubeGeo, p.jacketTrimMat);
    torsoWearGroup.add(lapelTube);

    const zipCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.072, 0.305, -0.068),
      new THREE.Vector3(side * 0.096, 0.245, -0.089),
      new THREE.Vector3(side * 0.086, 0.155, -0.085),
      new THREE.Vector3(side * 0.068, 0.022, -0.094),
    ]);
    const zipTubeGeo = new THREE.TubeGeometry(zipCurve, 14, 0.0034, 6, false);
    const zipTube = new THREE.Mesh(zipTubeGeo, p.jewelryMat);
    torsoWearGroup.add(zipTube);

    disposables.push(lapelTubeGeo, zipTubeGeo);
  }

  // Dress / coat skirt flare (shown on dresses, suits, and epic/legendary/mythic coats)
  const dressHemGeo = new THREE.CylinderGeometry(0.118, 0.182, 0.24, 20, 1, true);
  dressHemGeo.scale(1.14, 1, 0.86);
  const dressHemMesh = new THREE.Mesh(dressHemGeo, p.jacketMat);
  dressHemMesh.position.set(0, -0.08, 0.004);
  dressHemMesh.visible = false;
  torsoWearGroup.add(dressHemMesh);

  // Flowing cape on coats/armor/dresses
  const capeMat = new THREE.MeshStandardMaterial({
    color: 0x7e22ce,
    roughness: 0.42,
    metalness: 0.2,
    side: THREE.DoubleSide,
  });
  const capeGeo = new THREE.CylinderGeometry(0.14, 0.25, 0.68, 14, 1, true, -Math.PI * 0.38, Math.PI * 0.76);
  const capeMesh = new THREE.Mesh(capeGeo, capeMat);
  capeMesh.position.set(0, -0.02, 0.135);
  capeMesh.rotation.x = 0.14;
  capeMesh.visible = false;
  torsoWearGroup.add(capeMesh);

  torsoWearGroup.visible = false;
  target.add(torsoWearGroup);

  // 4. Amulet / Necklace (ONLY visible when equip.amulet is equipped)
  const amuletGroup = new THREE.Group();
  const amuletGemMat = new THREE.MeshBasicMaterial({ color: 0xfde047, toneMapped: false });
  const chainGeo = new THREE.TorusGeometry(0.051, 0.0032, 6, 18);
  const chain = new THREE.Mesh(chainGeo, p.jewelryMat);
  chain.position.set(0, 0.354, -0.008);
  chain.rotation.x = Math.PI / 2 + 0.24;
  const pendantGeo = new THREE.OctahedronGeometry(0.011, 0);
  pendantGeo.scale(0.9, 1.25, 0.55);
  const pendant = new THREE.Mesh(pendantGeo, amuletGemMat);
  pendant.position.set(0, 0.33, -0.059);
  amuletGroup.add(chain, pendant);
  amuletGroup.visible = false;
  target.add(amuletGroup);

  // 5. Shoulder Pauldrons (ONLY visible when equip.shoulders is equipped)
  const shouldersGroup = new THREE.Group();
  const pauldronMat = new THREE.MeshStandardMaterial({
    color: 0x78350f,
    roughness: 0.38,
    metalness: 0.35,
  });
  const pauldronTrimMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24, toneMapped: false });
  const pauldronGeo = new THREE.SphereGeometry(0.068, 12, 10);
  pauldronGeo.scale(1.16, 0.65, 1.06);
  const pauldronTrimGeo = new THREE.TorusGeometry(0.056, 0.0075, 6, 14);
  for (const side of [-1, 1]) {
    const pauldron = new THREE.Mesh(pauldronGeo, pauldronMat);
    pauldron.position.set(side * 0.172, 0.336, 0);
    pauldron.rotation.z = side * -0.26;
    const pTrim = new THREE.Mesh(pauldronTrimGeo, pauldronTrimMat);
    pTrim.position.set(side * 0.176, 0.326, 0);
    pTrim.rotation.x = Math.PI / 2;
    pTrim.rotation.y = side * -0.18;
    shouldersGroup.add(pauldron, pTrim);
  }
  shouldersGroup.visible = false;
  target.add(shouldersGroup);

  // 6. Waist Belt (ONLY visible when equip.belt is equipped)
  const beltGroup = new THREE.Group();
  const beltMat = new THREE.MeshStandardMaterial({
    color: 0x713f12,
    roughness: 0.42,
    metalness: 0.22,
  });
  const beltBuckleMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    roughness: 0.24,
    metalness: 0.8,
  });
  const beltStrapGeo = new THREE.CylinderGeometry(0.097, 0.1, 0.036, 22);
  beltStrapGeo.scale(1.18, 1.0, 0.78);
  const beltStrap = new THREE.Mesh(beltStrapGeo, beltMat);
  beltStrap.position.set(0, 0.118, -0.004);
  const buckleGeo = new THREE.BoxGeometry(0.036, 0.038, 0.016);
  const buckle = new THREE.Mesh(buckleGeo, beltBuckleMat);
  buckle.position.set(0, 0.118, -0.08);
  const pouchGeo = new THREE.BoxGeometry(0.024, 0.042, 0.032);
  for (const side of [-1, 1]) {
    const pouch = new THREE.Mesh(pouchGeo, beltMat);
    pouch.position.set(side * 0.116, 0.112, -0.012);
    pouch.rotation.z = side * -0.14;
    beltGroup.add(pouch);
  }
  beltGroup.add(beltStrap, buckle);
  beltGroup.visible = false;
  target.add(beltGroup);

  disposables.push(
    bareTorsoGeo,
    navelGeo,
    clavGeo,
    breastGeo,
    neckGeo,
    leftCupGeo,
    rightCupGeo,
    underBandGeo,
    centerBridgeGeo,
    centerClaspGeo,
    bodiceGeo,
    clothedBustGeo,
    jacketBodyGeo,
    collarGeo,
    dressHemGeo,
    capeMat,
    capeGeo,
    amuletGemMat,
    chainGeo,
    pendantGeo,
    pauldronMat,
    pauldronTrimMat,
    pauldronGeo,
    pauldronTrimGeo,
    beltMat,
    beltBuckleMat,
    beltStrapGeo,
    buckleGeo,
    pouchGeo,
  );

  return {
    bareBustGroup,
    bikiniTopGroup,
    torsoWearGroup,
    dressHemMesh,
    capeMesh,
    capeMat,
    amuletGroup,
    amuletGemMat,
    shouldersGroup,
    pauldronMat,
    pauldronTrimMat,
    beltGroup,
    beltMat,
    beltBuckleMat,
  };
}

function buildPelvisWithBikiniBottom(
  p: CompanionPalette,
  target: THREE.Group,
  posY: number,
  posZ: number,
  disposables: { dispose: () => void }[],
): THREE.Group {
  // Bare curvy sculpted pelvis & feminine glutes
  const pelvisGeo = new THREE.SphereGeometry(0.136, 20, 16);
  pelvisGeo.scale(1.12, 0.72, 0.85);
  const pelvis = new THREE.Mesh(pelvisGeo, p.skinMat);
  pelvis.position.set(0, posY, posZ);
  target.add(pelvis);

  const gluteGeo = new THREE.SphereGeometry(0.078, 14, 12);
  gluteGeo.scale(0.95, 0.98, 0.92);
  for (const side of [-1, 1]) {
    const glute = new THREE.Mesh(gluteGeo, p.skinMat);
    glute.position.set(side * 0.056, posY - 0.014, posZ + 0.038);
    target.add(glute);
  }

  // Black Tie-Side V-cut Bikini Bottoms matching beach photo
  const bikiniBottomGroup = new THREE.Group();
  bikiniBottomGroup.position.set(0, posY, posZ);

  const frontPanelGeo = buildBikiniBottomPanelGeometry(true);
  const backPanelGeo = buildBikiniBottomPanelGeometry(false);
  const frontPanel = new THREE.Mesh(frontPanelGeo, p.bikiniMat);
  const backPanel = new THREE.Mesh(backPanelGeo, p.bikiniMat);
  bikiniBottomGroup.add(frontPanel, backPanel);

  // Side hip tie strings, knots, bow loops, and hanging cords
  const knotGeo = new THREE.SphereGeometry(0.0085, 8, 8);
  const bowLoopGeo = new THREE.TorusGeometry(0.013, 0.0028, 6, 12);
  bowLoopGeo.scale(1.25, 0.75, 1.0);
  const stringBeadGeo = new THREE.CylinderGeometry(0.0042, 0.0042, 0.008, 8);
  const cordGeo = new THREE.CylinderGeometry(0.0026, 0.0018, 0.068, 6);

  for (const side of [-1, 1]) {
    // Hip side string connecting front V-corner to rear corner over hip bone
    const hipCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.095, 0.012, -0.088),
      new THREE.Vector3(side * 0.148, 0.026, -0.028),
      new THREE.Vector3(side * 0.151, 0.028, 0.0),
      new THREE.Vector3(side * 0.142, 0.024, 0.042),
      new THREE.Vector3(side * 0.096, 0.016, 0.088),
    ]);
    const hipStrGeo = new THREE.TubeGeometry(hipCurve, 14, 0.0034, 6, false);
    const hipStr = new THREE.Mesh(hipStrGeo, p.bikiniMat);
    bikiniBottomGroup.add(hipStr);
    disposables.push(hipStrGeo);

    // Silver bead accent on front hip string junction
    const bead = new THREE.Mesh(stringBeadGeo, p.bikiniMetalMat);
    bead.position.set(side * 0.095, 0.013, -0.087);
    bead.rotation.z = side * 0.45;
    bikiniBottomGroup.add(bead);

    // Side-tie knot & bow loops at outer hip
    const knot = new THREE.Mesh(knotGeo, p.bikiniMat);
    knot.position.set(side * 0.153, 0.027, -0.004);
    bikiniBottomGroup.add(knot);

    for (const bowSide of [-1, 1]) {
      const loop = new THREE.Mesh(bowLoopGeo, p.bikiniMat);
      loop.position.set(side * 0.158, 0.029, -0.004 + bowSide * 0.014);
      loop.rotation.y = Math.PI / 2;
      loop.rotation.x = bowSide * 0.35;
      bikiniBottomGroup.add(loop);

      const cord = new THREE.Mesh(cordGeo, p.bikiniMat);
      cord.position.set(side * 0.159, -0.004, -0.004 + bowSide * 0.009);
      cord.rotation.z = side * 0.08;
      cord.rotation.x = bowSide * 0.14;
      bikiniBottomGroup.add(cord);
    }
  }

  target.add(bikiniBottomGroup);
  disposables.push(
    pelvisGeo,
    gluteGeo,
    frontPanelGeo,
    backPanelGeo,
    knotGeo,
    bowLoopGeo,
    stringBeadGeo,
    cordGeo,
  );
  return bikiniBottomGroup;
}

function buildDanglingEarrings(disposables: { dispose: () => void }[]): {
  group: THREE.Group;
  ringMat: THREE.MeshStandardMaterial;
  gemMat: THREE.MeshBasicMaterial;
} {
  const group = new THREE.Group();
  const ringMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.22, metalness: 0.85 });
  const gemMat = new THREE.MeshBasicMaterial({ color: 0xfde047, toneMapped: false });
  const hoopGeo = new THREE.TorusGeometry(0.012, 0.0026, 6, 14);
  const dropGeo = new THREE.OctahedronGeometry(0.011, 0);
  dropGeo.scale(0.78, 1.35, 0.78);

  for (const side of [-1, 1]) {
    const hoop = new THREE.Mesh(hoopGeo, ringMat);
    hoop.position.set(side * 0.082, -0.024, 0.003);
    hoop.rotation.y = Math.PI / 2;
    const drop = new THREE.Mesh(dropGeo, gemMat);
    drop.position.set(side * 0.084, -0.042, 0.003);
    group.add(hoop, drop);
  }
  group.visible = false;
  disposables.push(ringMat, gemMat, hoopGeo, dropGeo);
  return { group, ringMat, gemMat };
}

interface HeadGearRefs {
  group: THREE.Group;
  tiaraSub: THREE.Group;
  visorSub: THREE.Group;
  gearMat: THREE.MeshStandardMaterial;
  gemMat: THREE.MeshBasicMaterial;
}

function buildHeadGearVisuals(disposables: { dispose: () => void }[]): HeadGearRefs {
  const group = new THREE.Group();
  const tiaraSub = new THREE.Group();
  const visorSub = new THREE.Group();

  const gearMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.36, metalness: 0.62 });
  const gemMat = new THREE.MeshBasicMaterial({ color: 0xeab308, toneMapped: false });

  const tiaraGeo = new THREE.TorusGeometry(0.098, 0.011, 8, 22, Math.PI * 1.15);
  tiaraGeo.scale(0.84, 1.0, 0.98);
  const gemGeo = new THREE.OctahedronGeometry(0.02, 0);
  const tiara = new THREE.Mesh(tiaraGeo, gearMat);
  tiara.position.set(0, 0.092, -0.016);
  tiara.rotation.x = Math.PI * 0.42;
  tiara.rotation.z = -Math.PI * 0.075;
  const gem = new THREE.Mesh(gemGeo, gemMat);
  gem.position.set(0, 0.118, -0.088);
  tiaraSub.add(tiara, gem);

  // Tactical visor / cyber-helmet band
  const visorLensGeo = new THREE.CylinderGeometry(0.105, 0.105, 0.038, 18, 1, true, Math.PI * 0.72, Math.PI * 0.56);
  visorLensGeo.scale(0.84, 1.0, 0.98);
  const visorLens = new THREE.Mesh(visorLensGeo, gemMat);
  visorLens.position.set(0, 0.018, -0.004);
  const helmBandGeo = new THREE.TorusGeometry(0.105, 0.013, 8, 24);
  helmBandGeo.scale(0.84, 1.0, 0.98);
  const helmBand = new THREE.Mesh(helmBandGeo, gearMat);
  helmBand.position.set(0, 0.042, 0.002);
  helmBand.rotation.x = Math.PI / 2 - 0.12;
  const earPodGeo = new THREE.CylinderGeometry(0.022, 0.022, 0.018, 12);
  earPodGeo.rotateZ(Math.PI / 2);
  for (const side of [-1, 1]) {
    const pod = new THREE.Mesh(earPodGeo, gearMat);
    pod.position.set(side * 0.084, 0.015, 0.002);
    visorSub.add(pod);
  }
  visorSub.add(visorLens, helmBand);
  visorSub.visible = false;

  group.add(tiaraSub, visorSub);
  group.visible = false;
  disposables.push(gearMat, gemMat, tiaraGeo, gemGeo, visorLensGeo, helmBandGeo, earPodGeo);
  return { group, tiaraSub, visorSub, gearMat, gemMat };
}

function buildHipSaberGroup(disposables: { dispose: () => void }[]): {
  group: THREE.Group;
  emitterMat: THREE.MeshBasicMaterial;
} {
  const group = new THREE.Group();
  const hiltMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.28, metalness: 0.82 });
  const emitterMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, toneMapped: false });
  const hiltGeo = new THREE.CylinderGeometry(0.013, 0.015, 0.16, 10);
  const ringGeo = new THREE.TorusGeometry(0.015, 0.003, 6, 12);
  ringGeo.rotateX(Math.PI / 2);
  const hilt = new THREE.Mesh(hiltGeo, hiltMat);
  const emitter = new THREE.Mesh(ringGeo, emitterMat);
  emitter.position.set(0, 0.072, 0);
  group.add(hilt, emitter);
  group.visible = false;
  disposables.push(hiltMat, emitterMat, hiltGeo, ringGeo);
  return { group, emitterMat };
}

function isHeadVisorOrHelmet(templateId: string, name: string): boolean {
  const id = templateId.toLowerCase();
  const n = name.toLowerCase();
  return (
    id.includes('helm') ||
    id.includes('visor') ||
    id.includes('cap') ||
    n.includes('шлем') ||
    n.includes('визор') ||
    n.includes('кепк')
  );
}

function isTorsoDressOrCoat(templateId: string, name: string, rarity: string): boolean {
  const id = templateId.toLowerCase();
  const n = name.toLowerCase();
  return (
    rarity !== 'common' ||
    id.includes('dress') ||
    id.includes('suit') ||
    id.includes('coat') ||
    id.includes('armor') ||
    n.includes('плать') ||
    n.includes('плащ') ||
    n.includes('костюм')
  );
}

function isLegsSkirt(templateId: string, name: string): boolean {
  const id = templateId.toLowerCase();
  const n = name.toLowerCase();
  return id.includes('skirt') || n.includes('юбк');
}

export class BlondePassengerRig {
  public readonly group = new THREE.Group();
  private torsoPivot = new THREE.Group();
  private headPivot: THREE.Group;

  private torsoRefs: TorsoVisualRefs;
  private bikiniBottomGroup: THREE.Group;
  private sleeveGroups: THREE.Group[] = [];
  private bracerMeshes: THREE.Mesh[] = [];
  private bracerTrimMeshes: THREE.Mesh[] = [];
  private bracerMat!: THREE.MeshStandardMaterial;
  private bracerTrimMat!: THREE.MeshBasicMaterial;
  private gloveMeshes: THREE.Mesh[] = [];
  private gloveTrimMeshes: THREE.Mesh[] = [];
  private gloveMat!: THREE.MeshStandardMaterial;
  private gloveTrimMat!: THREE.MeshBasicMaterial;
  private ring1Group = new THREE.Group();
  private ring1Mat!: THREE.MeshStandardMaterial;
  private ring1GemMat!: THREE.MeshBasicMaterial;
  private ring2Group = new THREE.Group();
  private ring2Mat!: THREE.MeshStandardMaterial;
  private ring2GemMat!: THREE.MeshBasicMaterial;

  private legsWearGroup = new THREE.Group();
  private skirtSubGroup = new THREE.Group();
  private pantsSubGroup = new THREE.Group();
  private bootMeshes: THREE.Mesh[] = [];
  private bootTrimMeshes: THREE.Mesh[] = [];
  private bootTrimMat!: THREE.MeshBasicMaterial;

  private headRefs: HeadGearRefs;
  private earringsGroup!: THREE.Group;
  private earringRingMat!: THREE.MeshStandardMaterial;
  private earringGemMat!: THREE.MeshBasicMaterial;
  private gadgetBandGroup = new THREE.Group();
  private gadgetBandMat!: THREE.MeshBasicMaterial;
  private gadgetHaloGroup = new THREE.Group();
  private gadgetHaloMat!: THREE.MeshBasicMaterial;
  private hipSaberGroup!: THREE.Group;
  private hipSaberEmitterMat!: THREE.MeshBasicMaterial;
  private mythicOrbsGroup = new THREE.Group();
  private mythicOrbMat!: THREE.MeshBasicMaterial;
  private hasMythicEffect = false;
  private palette: CompanionPalette;
  private disposables: { dispose: () => void }[] = [];

  private nextGlanceTime = 3.2;
  private glanceDuration = 0;
  private glanceTarget = 0;

  constructor(maxAnisotropy: number) {
    const p = createCompanionPalette(maxAnisotropy);
    this.palette = p;
    this.disposables.push(...p.disposables);

    // 1. Bare sculpted hourglass pelvis & black tie-side bikini bottoms
    this.bikiniBottomGroup = buildPelvisWithBikiniBottom(p, this.group, 0.46, 0.02, this.disposables);

    // 2. Sculpted seated thighs, calves, bare feet + toggleable boots & pants/skirt
    const thighGeo = buildSculptedThighGeometry(0.32);
    thighGeo.rotateX(Math.PI / 2);
    const kneeGeo = new THREE.SphereGeometry(0.046, 12, 10);
    const calfGeo = buildSculptedCalfGeometry(0.33);
    const bareFootGeo = new THREE.CapsuleGeometry(0.03, 0.088, 8, 10);
    bareFootGeo.rotateX(Math.PI / 2);
    bareFootGeo.scale(0.92, 0.62, 1.06);

    const pantThighGeo = new THREE.CylinderGeometry(0.066, 0.052, 0.31, 14);
    pantThighGeo.rotateX(Math.PI / 2);
    const pantTrimGeo = new THREE.TorusGeometry(0.052, 0.006, 6, 14);
    const bootCuffGeo = new THREE.CylinderGeometry(0.051, 0.044, 0.16, 14);
    const bootFootGeo = new THREE.CapsuleGeometry(0.038, 0.095, 8, 10);
    bootFootGeo.rotateX(Math.PI / 2);
    bootFootGeo.scale(0.95, 0.74, 1.08);
    this.bootTrimMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, toneMapped: false });
    const bootTrimGeo = new THREE.TorusGeometry(0.053, 0.007, 6, 14);
    bootTrimGeo.rotateX(Math.PI / 2);

    // Skirt & Pants pelvis wrappers
    const legsPelvisGeo = new THREE.SphereGeometry(0.144, 16, 12);
    legsPelvisGeo.scale(1.13, 0.74, 0.89);
    const legsPelvis = new THREE.Mesh(legsPelvisGeo, p.skirtMat);
    legsPelvis.position.set(0, 0.46, 0.02);
    this.legsWearGroup.add(legsPelvis);

    const skirtGeo = new THREE.CylinderGeometry(0.136, 0.172, 0.22, 18);
    skirtGeo.rotateX(Math.PI / 2 - 0.18);
    const skirt = new THREE.Mesh(skirtGeo, p.skirtMat);
    skirt.position.set(0, 0.45, -0.09);
    this.skirtSubGroup.add(skirt);

    for (const side of [-1, 1]) {
      // Bare sculpted leg
      const thigh = new THREE.Mesh(thighGeo, p.skinMat);
      thigh.position.set(side * 0.08, 0.455, -0.17);
      thigh.rotation.x = 0.08;
      thigh.rotation.y = side * -0.04;
      this.group.add(thigh);

      const knee = new THREE.Mesh(kneeGeo, p.skinMat);
      knee.position.set(side * 0.086, 0.44, -0.33);
      this.group.add(knee);

      const calf = new THREE.Mesh(calfGeo, p.skinMat);
      calf.position.set(side * 0.086, 0.3, -0.37);
      calf.rotation.x = -0.22;
      this.group.add(calf);

      const bareFoot = new THREE.Mesh(bareFootGeo, p.skinMat);
      bareFoot.position.set(side * 0.086, 0.188, -0.442);
      this.group.add(bareFoot);

      // Equipped pants / greaves over thighs
      const pantThigh = new THREE.Mesh(pantThighGeo, p.skirtMat);
      pantThigh.position.set(side * 0.08, 0.455, -0.17);
      pantThigh.rotation.x = 0.08;
      pantThigh.rotation.y = side * -0.04;
      const pantTrim = new THREE.Mesh(pantTrimGeo, p.legsTrimMat);
      pantTrim.position.set(side * 0.085, 0.442, -0.305);
      this.pantsSubGroup.add(pantThigh, pantTrim);

      // Equipped boots
      const bootCuff = new THREE.Mesh(bootCuffGeo, p.bootMat);
      bootCuff.position.set(side * 0.086, 0.245, -0.39);
      bootCuff.rotation.x = -0.22;
      bootCuff.visible = false;
      this.group.add(bootCuff);
      this.bootMeshes.push(bootCuff);

      const bootFoot = new THREE.Mesh(bootFootGeo, p.bootMat);
      bootFoot.position.set(side * 0.086, 0.195, -0.445);
      bootFoot.visible = false;
      this.group.add(bootFoot);
      this.bootMeshes.push(bootFoot);

      const bootTrim = new THREE.Mesh(bootTrimGeo, this.bootTrimMat);
      bootTrim.position.set(side * 0.086, 0.305, -0.375);
      bootTrim.rotation.x = -0.22;
      bootTrim.visible = false;
      this.group.add(bootTrim);
      this.bootTrimMeshes.push(bootTrim);
    }

    this.legsWearGroup.add(this.skirtSubGroup, this.pantsSubGroup);
    this.legsWearGroup.visible = false;
    this.group.add(this.legsWearGroup);

    // 3. Torso pivot + sculpted body + bikini top + toggleable outfit layers
    this.torsoPivot.position.set(0, 0.5, 0.04);
    this.torsoPivot.rotation.x = 0.16;
    this.group.add(this.torsoPivot);

    this.torsoRefs = buildSculptedTorsoAndTopLayers(p, this.torsoPivot, this.disposables);

    // 4. Bare sculpted arms + toggleable sleeves, bracers, gloves, rings, gadget wrist-band
    const shoulderGeo = new THREE.SphereGeometry(0.044, 12, 10);
    const upperArmGeo = new THREE.CylinderGeometry(0.036, 0.03, 0.22, 12);
    const forearmGeo = new THREE.CylinderGeometry(0.03, 0.023, 0.21, 12);
    const handGeo = new THREE.SphereGeometry(0.029, 10, 8);
    handGeo.scale(0.84, 0.62, 1.24);

    const sleeveCapGeo = new THREE.SphereGeometry(0.051, 12, 10);
    const sleeveArmGeo = new THREE.CylinderGeometry(0.043, 0.038, 0.21, 12);
    const cuffGeo = new THREE.CylinderGeometry(0.041, 0.039, 0.038, 12);

    this.bracerMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.36, metalness: 0.52 });
    this.bracerTrimMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, toneMapped: false });
    const bracerGeo = new THREE.CylinderGeometry(0.033, 0.028, 0.125, 12);
    const bracerTrimGeo = new THREE.TorusGeometry(0.033, 0.005, 6, 14);
    bracerTrimGeo.rotateX(Math.PI / 2);

    this.gloveMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.42, metalness: 0.3 });
    this.gloveTrimMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b, toneMapped: false });
    const gloveGeo = new THREE.SphereGeometry(0.033, 10, 8);
    gloveGeo.scale(0.88, 0.68, 1.28);
    const gloveTrimGeo = new THREE.BoxGeometry(0.042, 0.01, 0.014);

    this.ring1Mat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.2, metalness: 0.85 });
    this.ring1GemMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, toneMapped: false });
    this.ring2Mat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.2, metalness: 0.85 });
    this.ring2GemMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24, toneMapped: false });
    const ringBandGeo = new THREE.TorusGeometry(0.012, 0.0032, 6, 12);
    const ringGemGeo = new THREE.OctahedronGeometry(0.007, 0);

    this.gadgetBandMat = new THREE.MeshBasicMaterial({ color: 0x10b981, toneMapped: false });
    const gadgetBandGeo = new THREE.TorusGeometry(0.03, 0.0055, 6, 14);
    gadgetBandGeo.rotateX(Math.PI / 2);

    for (let i = 0; i < 2; i++) {
      const side = i === 0 ? -1 : 1;
      const shoulder = new THREE.Mesh(shoulderGeo, p.skinMat);
      shoulder.position.set(side * 0.156, 0.318, 0.008);
      this.torsoPivot.add(shoulder);

      const upperArm = new THREE.Mesh(upperArmGeo, p.skinMat);
      upperArm.position.set(side * 0.172, 0.2, -0.02);
      upperArm.rotation.x = -0.35;
      upperArm.rotation.z = side * -0.12;
      this.torsoPivot.add(upperArm);

      const forearm = new THREE.Mesh(forearmGeo, p.skinMat);
      forearm.position.set(side * 0.142, 0.072, -0.12);
      forearm.rotation.x = -1.18;
      forearm.rotation.z = side * 0.32;
      this.torsoPivot.add(forearm);

      const hand = new THREE.Mesh(handGeo, p.skinMat);
      hand.position.set(side * 0.076, 0.012, -0.21);
      this.torsoPivot.add(hand);

      // Sleeve overlay (shown when equip.torso is equipped)
      const sleeveGrp = new THREE.Group();
      const sCap = new THREE.Mesh(sleeveCapGeo, p.jacketMat);
      sCap.position.set(side * 0.158, 0.318, 0.008);
      const sArm = new THREE.Mesh(sleeveArmGeo, p.jacketMat);
      sArm.position.set(side * 0.174, 0.2, -0.02);
      sArm.rotation.x = -0.35;
      sArm.rotation.z = side * -0.12;
      const sCuff = new THREE.Mesh(cuffGeo, p.jacketTrimMat);
      sCuff.position.set(side * 0.181, 0.11, -0.068);
      sCuff.rotation.x = -0.35;
      sleeveGrp.add(sCap, sArm, sCuff);
      sleeveGrp.visible = false;
      this.torsoPivot.add(sleeveGrp);
      this.sleeveGroups.push(sleeveGrp);

      // Bracer overlay (shown when equip.bracers is equipped)
      const bracer = new THREE.Mesh(bracerGeo, this.bracerMat);
      bracer.position.set(side * 0.135, 0.068, -0.132);
      bracer.rotation.x = -1.18;
      bracer.rotation.z = side * 0.32;
      bracer.visible = false;
      const bracerTrim = new THREE.Mesh(bracerTrimGeo, this.bracerTrimMat);
      bracerTrim.position.set(side * 0.12, 0.056, -0.158);
      bracerTrim.rotation.x = -1.18 + Math.PI / 2;
      bracerTrim.visible = false;
      this.torsoPivot.add(bracer, bracerTrim);
      this.bracerMeshes.push(bracer);
      this.bracerTrimMeshes.push(bracerTrim);

      // Glove overlay (shown when equip.gloves is equipped)
      const glove = new THREE.Mesh(gloveGeo, this.gloveMat);
      glove.position.set(side * 0.076, 0.012, -0.21);
      glove.visible = false;
      const gTrim = new THREE.Mesh(gloveTrimGeo, this.gloveTrimMat);
      gTrim.position.set(side * 0.076, 0.024, -0.222);
      gTrim.visible = false;
      this.torsoPivot.add(glove, gTrim);
      this.gloveMeshes.push(glove);
      this.gloveTrimMeshes.push(gTrim);

      // Rings on left (ring1) and right (ring2) hands
      if (i === 0) {
        const band = new THREE.Mesh(ringBandGeo, this.ring1Mat);
        band.rotation.x = Math.PI / 2;
        const gem = new THREE.Mesh(ringGemGeo, this.ring1GemMat);
        gem.position.set(0, 0.012, -0.004);
        this.ring1Group.add(band, gem);
        this.ring1Group.position.set(side * 0.074, 0.022, -0.232);
        this.ring1Group.visible = false;
        this.torsoPivot.add(this.ring1Group);

        // Gadget wrist-band on left wrist
        const gBand = new THREE.Mesh(gadgetBandGeo, this.gadgetBandMat);
        gBand.position.set(side * 0.105, 0.04, -0.175);
        gBand.rotation.x = -1.18;
        this.gadgetBandGroup.add(gBand);
        this.gadgetBandGroup.visible = false;
        this.torsoPivot.add(this.gadgetBandGroup);
      } else {
        const band = new THREE.Mesh(ringBandGeo, this.ring2Mat);
        band.rotation.x = Math.PI / 2;
        const gem = new THREE.Mesh(ringGemGeo, this.ring2GemMat);
        gem.position.set(0, 0.012, -0.004);
        this.ring2Group.add(band, gem);
        this.ring2Group.position.set(side * 0.074, 0.022, -0.232);
        this.ring2Group.visible = false;
        this.torsoPivot.add(this.ring2Group);
      }
    }

    // 5. Head, hair, headgear & dangling earrings
    this.headPivot = buildHeadAndHair(p);
    this.headPivot.position.set(0, 0.482, -0.005);
    this.headPivot.rotation.x = -0.14;

    this.headRefs = buildHeadGearVisuals(this.disposables);
    this.headPivot.add(this.headRefs.group);
    const pEarrings = buildDanglingEarrings(this.disposables);
    this.earringsGroup = pEarrings.group;
    this.earringRingMat = pEarrings.ringMat;
    this.earringGemMat = pEarrings.gemMat;
    this.headPivot.add(this.earringsGroup);
    this.torsoPivot.add(this.headPivot);

    // 6. Compact angelic gadget halo & wings for cab seat (epic+ gadgets)
    this.gadgetHaloMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.78,
      toneMapped: false,
    });
    const haloGeo = new THREE.TorusGeometry(0.14, 0.01, 8, 22);
    const halo = new THREE.Mesh(haloGeo, this.gadgetHaloMat);
    halo.position.set(0, 0.46, 0.12);
    const wingGeo = new THREE.BoxGeometry(0.18, 0.02, 0.014);
    for (const side of [-1, 1]) {
      const w = new THREE.Mesh(wingGeo, this.gadgetHaloMat);
      w.position.set(side * 0.14, 0.34, 0.12);
      w.rotation.z = side * 0.35;
      this.gadgetHaloGroup.add(w);
    }
    this.gadgetHaloGroup.add(halo);
    this.gadgetHaloGroup.visible = false;
    this.torsoPivot.add(this.gadgetHaloGroup);

    // 7. Weapon hip hilt (visible beside right thigh when equip.weapon is equipped)
    const hipSaber = buildHipSaberGroup(this.disposables);
    this.hipSaberGroup = hipSaber.group;
    this.hipSaberEmitterMat = hipSaber.emitterMat;
    this.hipSaberGroup.position.set(0.142, 0.51, -0.07);
    this.hipSaberGroup.rotation.set(Math.PI * 0.46, 0, -0.18);
    this.group.add(this.hipSaberGroup);

    // 8. Mythic floating orbs
    this.mythicOrbMat = new THREE.MeshBasicMaterial({ color: 0xf97316, toneMapped: false });
    const pOrbGeo = new THREE.SphereGeometry(0.018, 8, 8);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const orb = new THREE.Mesh(pOrbGeo, this.mythicOrbMat);
      orb.position.set(Math.cos(a) * 0.22, 0.24 + (i % 2) * 0.1, Math.sin(a) * 0.16);
      this.mythicOrbsGroup.add(orb);
    }
    this.mythicOrbsGroup.visible = false;
    this.torsoPivot.add(this.mythicOrbsGroup);

    this.disposables.push(
      thighGeo,
      kneeGeo,
      calfGeo,
      bareFootGeo,
      pantThighGeo,
      pantTrimGeo,
      bootCuffGeo,
      bootFootGeo,
      this.bootTrimMat,
      bootTrimGeo,
      legsPelvisGeo,
      skirtGeo,
      shoulderGeo,
      upperArmGeo,
      forearmGeo,
      handGeo,
      sleeveCapGeo,
      sleeveArmGeo,
      cuffGeo,
      this.bracerMat,
      this.bracerTrimMat,
      bracerGeo,
      bracerTrimGeo,
      this.gloveMat,
      this.gloveTrimMat,
      gloveGeo,
      gloveTrimGeo,
      this.ring1Mat,
      this.ring1GemMat,
      this.ring2Mat,
      this.ring2GemMat,
      ringBandGeo,
      ringGemGeo,
      this.gadgetBandMat,
      gadgetBandGeo,
      this.gadgetHaloMat,
      haloGeo,
      wingGeo,
      this.mythicOrbMat,
      pOrbGeo,
    );
  }

  public update(
    elapsed: number,
    delta: number,
    steerAngle: number,
    speedKmh: number,
    visible: boolean,
    driverLookingAtMe: boolean,
    seatsReclined = false,
    monitorOpen = false,
  ): void {
    this.group.visible = visible;
    if (!visible) return;

    const breath = Math.sin(elapsed * 1.85);
    const targetTorsoY = (seatsReclined ? 0.48 : 0.5) + breath * 0.0035;
    const targetTorsoRotX = (seatsReclined ? 0.72 : 0.16) - breath * 0.008;
    this.torsoPivot.position.y = THREE.MathUtils.damp(this.torsoPivot.position.y, targetTorsoY, 5.5, delta);
    this.torsoPivot.rotation.x = THREE.MathUtils.damp(this.torsoPivot.rotation.x, targetTorsoRotX, 5.5, delta);

    const leanZ = seatsReclined
      ? 0.02
      : THREE.MathUtils.clamp(steerAngle * 0.065 * Math.min(1, speedKmh / 45), -0.07, 0.07);
    this.torsoPivot.rotation.z = THREE.MathUtils.damp(this.torsoPivot.rotation.z, leanZ, 6, delta);

    let targetHeadYaw = Math.sin(elapsed * 0.42) * 0.07;
    let targetHeadPitch = (seatsReclined ? (monitorOpen ? -0.32 : -0.24) : -0.14) + Math.sin(elapsed * 0.55) * 0.025;
    let targetHeadRoll = Math.sin(elapsed * 0.35) * 0.03;

    if (seatsReclined && monitorOpen && !driverLookingAtMe) {
      targetHeadYaw = 0.24 + Math.sin(elapsed * 0.55) * 0.04;
      targetHeadPitch = -0.3 + Math.sin(elapsed * 0.9) * 0.02;
    }

    if (driverLookingAtMe) {
      targetHeadYaw = seatsReclined ? 1.24 : 1.42;
      targetHeadPitch = seatsReclined ? -0.12 : -0.04;
      targetHeadRoll = 0.05;
    } else {
      if (elapsed >= this.nextGlanceTime) {
        if (this.glanceDuration <= 0) {
          this.glanceDuration = 2.4 + Math.sin(elapsed * 1.3) * 0.5;
          this.glanceTarget = seatsReclined ? 1.16 : 0.48;
        }
        this.glanceDuration -= delta;
        if (this.glanceDuration <= 0) {
          this.glanceTarget = 0;
          this.nextGlanceTime = elapsed + (seatsReclined ? 5.2 : 7) + (Math.sin(elapsed * 2.7) + 1) * 3.0;
        }
      }
      if (this.glanceTarget > 0) {
        targetHeadYaw = this.glanceTarget;
        targetHeadRoll = 0.06;
        if (seatsReclined) {
          targetHeadPitch = -0.14;
        }
      }
    }

    const headSpeed = driverLookingAtMe ? 5.2 : 2.5;
    this.headPivot.rotation.y = THREE.MathUtils.damp(this.headPivot.rotation.y, targetHeadYaw, headSpeed, delta);
    this.headPivot.rotation.x = THREE.MathUtils.damp(this.headPivot.rotation.x, targetHeadPitch, headSpeed, delta);
    this.headPivot.rotation.z = THREE.MathUtils.damp(this.headPivot.rotation.z, targetHeadRoll, headSpeed, delta);

    if (this.gadgetHaloGroup.visible) {
      this.gadgetHaloGroup.rotation.z = Math.sin(elapsed * 2.1) * 0.06;
    }
    if (this.hasMythicEffect) {
      this.mythicOrbsGroup.visible = true;
      this.mythicOrbsGroup.rotation.y = elapsed * 2.1;
    } else {
      this.mythicOrbsGroup.visible = false;
    }
  }

  public applyRpgOutfit(
    torsoHex = '#ebe4d7',
    trimHex = '#d7cebe',
    legsHex = '#161926',
    accentHex = '#fde68a',
    equip?: RpgEquipMap,
  ): void {
    const hasTorso = equip ? Boolean(equip.torso) : true;
    const hasLegs = equip ? Boolean(equip.legs) : true;
    const hasBoots = equip ? Boolean(equip.boots) : true;

    // Torso: toggle between tailored clothing + sleeves vs black triangle bikini top & bare bust/arms
    this.torsoRefs.bareBustGroup.visible = !hasTorso;
    this.torsoRefs.bikiniTopGroup.visible = !hasTorso;
    this.torsoRefs.torsoWearGroup.visible = hasTorso;
    for (const s of this.sleeveGroups) {
      s.visible = hasTorso;
    }
    if (equip?.torso) {
      this.palette.jacketMat.color.set(equip.torso.colorHex);
      this.palette.jacketTrimMat.color.set(equip.torso.accentHex);
      const isDressOrCoat = isTorsoDressOrCoat(
        equip.torso.templateId,
        equip.torso.name,
        equip.torso.rarity,
      );
      this.torsoRefs.dressHemMesh.visible =
        equip.torso.templateId.includes('dress') ||
        equip.torso.templateId.includes('suit') ||
        equip.torso.name.toLowerCase().includes('плать');
      this.torsoRefs.capeMesh.visible = isDressOrCoat;
      this.torsoRefs.capeMat.color.set(equip.torso.colorHex);
    } else {
      this.palette.jacketMat.color.set(torsoHex);
      this.palette.jacketTrimMat.color.set(trimHex);
      this.torsoRefs.dressHemMesh.visible = false;
      this.torsoRefs.capeMesh.visible = false;
    }

    // Legs: toggle between skirt/pants vs black tie-side bikini bottoms & bare thighs
    this.bikiniBottomGroup.visible = !hasLegs;
    this.legsWearGroup.visible = hasLegs;
    if (equip?.legs) {
      this.palette.skirtMat.color.set(equip.legs.colorHex);
      this.palette.legsTrimMat.color.set(equip.legs.accentHex);
      const skirtStyle = isLegsSkirt(equip.legs.templateId, equip.legs.name);
      this.skirtSubGroup.visible = skirtStyle;
      this.pantsSubGroup.visible = !skirtStyle;
    } else {
      this.palette.skirtMat.color.set(legsHex);
      this.skirtSubGroup.visible = true;
      this.pantsSubGroup.visible = false;
    }

    // Boots: toggle between boots vs bare calves & feet
    for (const bm of this.bootMeshes) {
      bm.visible = hasBoots;
    }
    if (equip?.boots) {
      this.palette.bootMat.color.set(equip.boots.colorHex);
      const showTrim = equip.boots.rarity !== 'common';
      for (const tm of this.bootTrimMeshes) {
        tm.visible = showTrim;
      }
      if (showTrim) {
        this.bootTrimMat.color.set(equip.boots.accentHex);
      }
    } else {
      for (const tm of this.bootTrimMeshes) {
        tm.visible = false;
      }
    }

    // Headgear
    if (equip?.head) {
      this.headRefs.group.visible = true;
      this.headRefs.gearMat.color.set(equip.head.colorHex);
      this.headRefs.gemMat.color.set(equip.head.accentHex);
      const useVisor = isHeadVisorOrHelmet(equip.head.templateId, equip.head.name);
      this.headRefs.visorSub.visible = useVisor;
      this.headRefs.tiaraSub.visible = !useVisor;
    } else {
      this.headRefs.group.visible = false;
    }

    // Earrings
    if (equip?.earrings) {
      this.earringsGroup.visible = true;
      this.earringRingMat.color.set(equip.earrings.colorHex);
      this.earringGemMat.color.set(equip.earrings.accentHex);
    } else {
      this.earringsGroup.visible = false;
    }

    // Amulet
    if (equip?.amulet) {
      this.torsoRefs.amuletGroup.visible = true;
      this.palette.jewelryMat.color.set(equip.amulet.colorHex);
      this.torsoRefs.amuletGemMat.color.set(equip.amulet.accentHex);
    } else {
      this.torsoRefs.amuletGroup.visible = false;
      this.palette.jewelryMat.color.set(accentHex);
    }

    // Shoulders
    if (equip?.shoulders) {
      this.torsoRefs.shouldersGroup.visible = true;
      this.torsoRefs.pauldronMat.color.set(equip.shoulders.colorHex);
      this.torsoRefs.pauldronTrimMat.color.set(equip.shoulders.accentHex);
    } else {
      this.torsoRefs.shouldersGroup.visible = false;
    }

    // Belt
    if (equip?.belt) {
      this.torsoRefs.beltGroup.visible = true;
      this.torsoRefs.beltMat.color.set(equip.belt.colorHex);
      this.torsoRefs.beltBuckleMat.color.set(equip.belt.accentHex);
    } else {
      this.torsoRefs.beltGroup.visible = false;
    }

    // Bracers
    const hasBracers = Boolean(equip?.bracers);
    for (const m of this.bracerMeshes) m.visible = hasBracers;
    for (const m of this.bracerTrimMeshes) m.visible = hasBracers;
    if (equip?.bracers) {
      this.bracerMat.color.set(equip.bracers.colorHex);
      this.bracerTrimMat.color.set(equip.bracers.accentHex);
    }

    // Gloves
    const hasGloves = Boolean(equip?.gloves);
    for (const m of this.gloveMeshes) m.visible = hasGloves;
    for (const m of this.gloveTrimMeshes) m.visible = hasGloves;
    if (equip?.gloves) {
      this.gloveMat.color.set(equip.gloves.colorHex);
      this.gloveTrimMat.color.set(equip.gloves.accentHex);
    }

    // Rings
    if (equip?.ring1) {
      this.ring1Group.visible = true;
      this.ring1Mat.color.set(equip.ring1.colorHex);
      this.ring1GemMat.color.set(equip.ring1.accentHex);
    } else {
      this.ring1Group.visible = false;
    }
    if (equip?.ring2) {
      this.ring2Group.visible = true;
      this.ring2Mat.color.set(equip.ring2.colorHex);
      this.ring2GemMat.color.set(equip.ring2.accentHex);
    } else {
      this.ring2Group.visible = false;
    }

    // Weapon (hip hilt when equipped)
    if (equip?.weapon) {
      this.hipSaberGroup.visible = true;
      this.hipSaberEmitterMat.color.set(equip.weapon.colorHex);
    } else {
      this.hipSaberGroup.visible = false;
    }

    // Gadget (wrist band on all gadgets + halo/wings on epic/legendary/mythic)
    if (equip?.gadget) {
      this.gadgetBandGroup.visible = true;
      this.gadgetBandMat.color.set(equip.gadget.accentHex || equip.gadget.colorHex);
      const showHalo = equip.gadget.rarity !== 'common';
      this.gadgetHaloGroup.visible = showHalo;
      if (showHalo) {
        this.gadgetHaloMat.color.set(equip.gadget.accentHex);
      }
    } else {
      this.gadgetBandGroup.visible = false;
      this.gadgetHaloGroup.visible = false;
    }

    // Mythic Aura
    const mythicItem = equip ? Object.values(equip).find((it) => it?.rarity === 'mythic') ?? null : null;
    this.hasMythicEffect = Boolean(mythicItem);
    if (mythicItem) {
      this.mythicOrbMat.color.set(mythicItem.accentHex || '#f97316');
    }
  }

  public dispose(): void {
    for (const d of this.disposables) {
      d.dispose();
    }
  }
}

export type CompanionPose = 'walk' | 'sit' | 'lie' | 'swim';

export class BlondeWalkerRig {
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

  private saberGroup = new THREE.Group();
  private saberBladeMat: THREE.MeshBasicMaterial;
  private saberGlowMat: THREE.MeshBasicMaterial;
  private hipSaberGroup!: THREE.Group;
  private hipSaberEmitterMat!: THREE.MeshBasicMaterial;
  private hasEquippedWeapon = false;

  // Dynamic equipped gear visuals (all 14 RPG slots)
  private torsoRefs: TorsoVisualRefs;
  private bikiniBottomGroup: THREE.Group;
  private sleeveGroups: THREE.Group[] = [];
  private bracerMeshes: THREE.Mesh[] = [];
  private bracerTrimMeshes: THREE.Mesh[] = [];
  private bracerMat!: THREE.MeshStandardMaterial;
  private bracerTrimMat!: THREE.MeshBasicMaterial;
  private gloveMeshes: THREE.Mesh[] = [];
  private gloveTrimMeshes: THREE.Mesh[] = [];
  private gloveMat!: THREE.MeshStandardMaterial;
  private gloveTrimMat!: THREE.MeshBasicMaterial;
  private ring1Group = new THREE.Group();
  private ring1Mat!: THREE.MeshStandardMaterial;
  private ring1GemMat!: THREE.MeshBasicMaterial;
  private ring2Group = new THREE.Group();
  private ring2Mat!: THREE.MeshStandardMaterial;
  private ring2GemMat!: THREE.MeshBasicMaterial;

  private legsPelvisWear!: THREE.Mesh;
  private skirtWearMesh!: THREE.Mesh;
  private pantThighMeshes: THREE.Mesh[] = [];
  private pantTrimMeshes: THREE.Mesh[] = [];
  private bootMeshes: THREE.Mesh[] = [];
  private bootTrimMeshes: THREE.Mesh[] = [];
  private bootTrimMat!: THREE.MeshBasicMaterial;

  private headRefs: HeadGearRefs;
  private earringsGroup!: THREE.Group;
  private earringRingMat!: THREE.MeshStandardMaterial;
  private earringGemMat!: THREE.MeshBasicMaterial;
  private gadgetBandGroup = new THREE.Group();
  private gadgetBandMat!: THREE.MeshBasicMaterial;
  private gadgetHaloGroup = new THREE.Group();
  private gadgetHaloMat!: THREE.MeshBasicMaterial;
  private mythicFloorRing!: THREE.Mesh;
  private mythicRingMat!: THREE.MeshBasicMaterial;
  private mythicOrbsGroup = new THREE.Group();
  private mythicOrbMat!: THREE.MeshBasicMaterial;
  private hasMythicEffect = false;

  private palette: CompanionPalette;
  private disposables: { dispose: () => void }[] = [];
  private walkCycle = 0;

  constructor(maxAnisotropy: number) {
    const p = createCompanionPalette(maxAnisotropy);
    this.palette = p;
    this.disposables.push(...p.disposables);

    this.group.add(this.bodyGroup);

    // 1. Bare sculpted pelvis + curvy hips + black tie-side bikini bottoms
    this.bikiniBottomGroup = buildPelvisWithBikiniBottom(p, this.bodyGroup, 0.9, 0, this.disposables);

    // Equipped legs (pelvis cover + flared skirt OR fitted pants/greaves per leg)
    const legsPelvisGeo = new THREE.SphereGeometry(0.144, 16, 12);
    legsPelvisGeo.scale(1.14, 0.78, 0.91);
    this.legsPelvisWear = new THREE.Mesh(legsPelvisGeo, p.skirtMat);
    this.legsPelvisWear.position.set(0, 0.905, 0);
    this.legsPelvisWear.visible = false;
    this.bodyGroup.add(this.legsPelvisWear);

    const skirtGeo = new THREE.CylinderGeometry(0.128, 0.178, 0.3, 20);
    this.skirtWearMesh = new THREE.Mesh(skirtGeo, p.skirtMat);
    this.skirtWearMesh.position.set(0, 0.805, 0);
    this.skirtWearMesh.visible = false;
    this.bodyGroup.add(this.skirtWearMesh);

    // 2. Sculpted thighs, knees, calves, bare feet + toggleable pants & boots
    const thighGeo = buildSculptedThighGeometry(0.36);
    const kneeGeo = new THREE.SphereGeometry(0.043, 12, 10);
    const shinGeo = buildSculptedCalfGeometry(0.37);
    const bareFootGeo = new THREE.CapsuleGeometry(0.029, 0.088, 8, 10);
    bareFootGeo.rotateX(Math.PI / 2);
    bareFootGeo.scale(0.92, 0.62, 1.06);

    const pantThighGeo = new THREE.CylinderGeometry(0.064, 0.049, 0.34, 14);
    const pantTrimGeo = new THREE.TorusGeometry(0.05, 0.006, 6, 14);
    pantTrimGeo.rotateX(Math.PI / 2);
    const bootCuffGeo = new THREE.CylinderGeometry(0.049, 0.041, 0.175, 14);
    const bootFootGeo = new THREE.CapsuleGeometry(0.038, 0.095, 8, 10);
    bootFootGeo.rotateX(Math.PI / 2);
    bootFootGeo.scale(0.95, 0.72, 1.1);
    this.bootTrimMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, toneMapped: false });
    const bootTrimGeo = new THREE.TorusGeometry(0.051, 0.0075, 6, 14);
    bootTrimGeo.rotateX(Math.PI / 2);

    const legPivots = [this.leftLegPivot, this.rightLegPivot];
    const kneePivots = [this.leftKneePivot, this.rightKneePivot];
    for (let i = 0; i < 2; i++) {
      const side = i === 0 ? -1 : 1;
      const lp = legPivots[i];
      const kp = kneePivots[i];
      lp.position.set(side * 0.084, 0.86, 0);

      const thigh = new THREE.Mesh(thighGeo, p.skinMat);
      thigh.position.set(0, -0.18, 0);
      lp.add(thigh);

      const pantThigh = new THREE.Mesh(pantThighGeo, p.skirtMat);
      pantThigh.position.set(0, -0.17, 0);
      pantThigh.visible = false;
      lp.add(pantThigh);
      this.pantThighMeshes.push(pantThigh);

      const pantTrim = new THREE.Mesh(pantTrimGeo, p.legsTrimMat);
      pantTrim.position.set(0, -0.32, 0);
      pantTrim.visible = false;
      lp.add(pantTrim);
      this.pantTrimMeshes.push(pantTrim);

      kp.position.set(0, -0.37, 0);
      const knee = new THREE.Mesh(kneeGeo, p.skinMat);
      knee.position.set(0, 0.01, -0.005);
      kp.add(knee);

      const shin = new THREE.Mesh(shinGeo, p.skinMat);
      shin.position.set(0, -0.175, 0);
      kp.add(shin);

      const bareFoot = new THREE.Mesh(bareFootGeo, p.skinMat);
      bareFoot.position.set(0, -0.462, -0.038);
      kp.add(bareFoot);

      const bootCuff = new THREE.Mesh(bootCuffGeo, p.bootMat);
      bootCuff.position.set(0, -0.31, 0);
      bootCuff.visible = false;
      kp.add(bootCuff);
      this.bootMeshes.push(bootCuff);

      const bootFoot = new THREE.Mesh(bootFootGeo, p.bootMat);
      bootFoot.position.set(0, -0.455, -0.04);
      bootFoot.visible = false;
      kp.add(bootFoot);
      this.bootMeshes.push(bootFoot);

      const bootTrim = new THREE.Mesh(bootTrimGeo, this.bootTrimMat);
      bootTrim.position.set(0, -0.23, 0);
      bootTrim.visible = false;
      kp.add(bootTrim);
      this.bootTrimMeshes.push(bootTrim);

      lp.add(kp);
      this.bodyGroup.add(lp);
    }

    // 3. Torso pivot + sculpted body + bikini top + toggleable outfit layers
    this.torsoPivot.position.set(0, 0.94, 0);
    this.bodyGroup.add(this.torsoPivot);

    this.torsoRefs = buildSculptedTorsoAndTopLayers(p, this.torsoPivot, this.disposables);

    // 4. Weapon hip hilt (shown on right hip when weapon equipped & not swinging blade)
    const hipSaber = buildHipSaberGroup(this.disposables);
    this.hipSaberGroup = hipSaber.group;
    this.hipSaberEmitterMat = hipSaber.emitterMat;
    this.hipSaberGroup.position.set(0.132, 0.01, 0.01);
    this.hipSaberGroup.rotation.set(0.28, 0, -0.14);
    this.torsoPivot.add(this.hipSaberGroup);

    // 5. Gadget Angelic Halo / Energy Wings behind back (epic+ gadgets)
    this.gadgetHaloMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.85,
      toneMapped: false,
    });
    const haloRingGeo = new THREE.TorusGeometry(0.19, 0.014, 8, 24);
    const haloRing = new THREE.Mesh(haloRingGeo, this.gadgetHaloMat);
    haloRing.position.set(0, 0.32, 0.16);
    const wingBladeGeo = new THREE.BoxGeometry(0.28, 0.028, 0.018);
    for (const side of [-1, 1]) {
      const wTop = new THREE.Mesh(wingBladeGeo, this.gadgetHaloMat);
      wTop.position.set(side * 0.22, 0.38, 0.15);
      wTop.rotation.z = side * 0.42;
      const wLow = new THREE.Mesh(wingBladeGeo, this.gadgetHaloMat);
      wLow.position.set(side * 0.19, 0.25, 0.15);
      wLow.rotation.z = side * 0.18;
      this.gadgetHaloGroup.add(wTop, wLow);
    }
    this.gadgetHaloGroup.add(haloRing);
    this.gadgetHaloGroup.visible = false;
    this.torsoPivot.add(this.gadgetHaloGroup);

    // 6. Mythic Visual Effects (ground fiery aura ring + orbiting ember spheres)
    this.mythicRingMat = new THREE.MeshBasicMaterial({
      color: 0xf97316,
      transparent: true,
      opacity: 0.82,
      toneMapped: false,
    });
    const mythicRingGeo = new THREE.TorusGeometry(0.46, 0.028, 8, 28);
    mythicRingGeo.rotateX(Math.PI / 2);
    this.mythicFloorRing = new THREE.Mesh(mythicRingGeo, this.mythicRingMat);
    this.mythicFloorRing.position.set(0, 0.05, 0);
    this.mythicFloorRing.visible = false;
    this.bodyGroup.add(this.mythicFloorRing);

    this.mythicOrbMat = new THREE.MeshBasicMaterial({ color: 0xfdba74, toneMapped: false });
    const mythicOrbGeo = new THREE.SphereGeometry(0.026, 8, 8);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const orb = new THREE.Mesh(mythicOrbGeo, this.mythicOrbMat);
      orb.position.set(Math.cos(a) * 0.29, 0.2 + (i % 2) * 0.16, Math.sin(a) * 0.24);
      this.mythicOrbsGroup.add(orb);
    }
    this.mythicOrbsGroup.visible = false;
    this.torsoPivot.add(this.mythicOrbsGroup);

    // 7. Bare sculpted arms + toggleable sleeves, bracers, gloves, rings, gadget wrist-band
    const shoulderGeo = new THREE.SphereGeometry(0.043, 12, 10);
    const upperArmGeo = new THREE.CylinderGeometry(0.036, 0.03, 0.23, 12);
    const forearmGeo = new THREE.CylinderGeometry(0.03, 0.022, 0.22, 12);
    const handGeo = new THREE.SphereGeometry(0.028, 10, 8);
    handGeo.scale(0.8, 1.12, 0.72);

    const sleeveCapGeo = new THREE.SphereGeometry(0.049, 12, 10);
    const sleeveArmGeo = new THREE.CylinderGeometry(0.042, 0.037, 0.22, 12);
    const cuffGeo = new THREE.CylinderGeometry(0.039, 0.037, 0.038, 12);

    this.bracerMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.36, metalness: 0.52 });
    this.bracerTrimMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, toneMapped: false });
    const bracerGeo = new THREE.CylinderGeometry(0.032, 0.027, 0.135, 12);
    const bracerTrimGeo = new THREE.TorusGeometry(0.032, 0.005, 6, 14);
    bracerTrimGeo.rotateX(Math.PI / 2);

    this.gloveMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.42, metalness: 0.3 });
    this.gloveTrimMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b, toneMapped: false });
    const gloveGeo = new THREE.SphereGeometry(0.032, 10, 8);
    gloveGeo.scale(0.84, 1.16, 0.76);
    const gloveTrimGeo = new THREE.BoxGeometry(0.034, 0.012, 0.014);

    this.ring1Mat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.2, metalness: 0.85 });
    this.ring1GemMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, toneMapped: false });
    this.ring2Mat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.2, metalness: 0.85 });
    this.ring2GemMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24, toneMapped: false });
    const ringBandGeo = new THREE.TorusGeometry(0.012, 0.0032, 6, 12);
    const ringGemGeo = new THREE.OctahedronGeometry(0.007, 0);

    this.gadgetBandMat = new THREE.MeshBasicMaterial({ color: 0x10b981, toneMapped: false });
    const gadgetBandGeo = new THREE.TorusGeometry(0.028, 0.0055, 6, 14);
    gadgetBandGeo.rotateX(Math.PI / 2);

    const armPivots = [this.leftArmPivot, this.rightArmPivot];
    for (let i = 0; i < 2; i++) {
      const side = i === 0 ? -1 : 1;
      const ap = armPivots[i];
      ap.position.set(side * 0.156, 0.31, 0);

      const shoulder = new THREE.Mesh(shoulderGeo, p.skinMat);
      ap.add(shoulder);

      const upperArm = new THREE.Mesh(upperArmGeo, p.skinMat);
      upperArm.position.set(side * 0.01, -0.12, 0);
      upperArm.rotation.z = side * 0.08;
      ap.add(upperArm);

      const forearm = new THREE.Mesh(forearmGeo, p.skinMat);
      forearm.position.set(side * 0.022, -0.34, -0.02);
      forearm.rotation.x = -0.12;
      ap.add(forearm);

      const hand = new THREE.Mesh(handGeo, p.skinMat);
      hand.position.set(side * 0.026, -0.46, -0.035);
      ap.add(hand);

      // Sleeves (shown when equip.torso is equipped)
      const sleeveGrp = new THREE.Group();
      const sCap = new THREE.Mesh(sleeveCapGeo, p.jacketMat);
      const sArm = new THREE.Mesh(sleeveArmGeo, p.jacketMat);
      sArm.position.set(side * 0.01, -0.12, 0);
      sArm.rotation.z = side * 0.08;
      const sCuff = new THREE.Mesh(cuffGeo, p.jacketTrimMat);
      sCuff.position.set(side * 0.018, -0.225, -0.005);
      sleeveGrp.add(sCap, sArm, sCuff);
      sleeveGrp.visible = false;
      ap.add(sleeveGrp);
      this.sleeveGroups.push(sleeveGrp);

      // Bracers (shown when equip.bracers is equipped)
      const bracer = new THREE.Mesh(bracerGeo, this.bracerMat);
      bracer.position.set(side * 0.022, -0.34, -0.02);
      bracer.rotation.x = -0.12;
      bracer.visible = false;
      const bracerTrim = new THREE.Mesh(bracerTrimGeo, this.bracerTrimMat);
      bracerTrim.position.set(side * 0.024, -0.39, -0.026);
      bracerTrim.rotation.x = Math.PI / 2 - 0.12;
      bracerTrim.visible = false;
      ap.add(bracer, bracerTrim);
      this.bracerMeshes.push(bracer);
      this.bracerTrimMeshes.push(bracerTrim);

      // Gloves (shown when equip.gloves is equipped)
      const glove = new THREE.Mesh(gloveGeo, this.gloveMat);
      glove.position.set(side * 0.026, -0.46, -0.035);
      glove.visible = false;
      const gTrim = new THREE.Mesh(gloveTrimGeo, this.gloveTrimMat);
      gTrim.position.set(side * 0.032, -0.455, -0.056);
      gTrim.visible = false;
      ap.add(glove, gTrim);
      this.gloveMeshes.push(glove);
      this.gloveTrimMeshes.push(gTrim);

      // Rings & gadget wrist-band
      if (i === 0) {
        const band = new THREE.Mesh(ringBandGeo, this.ring1Mat);
        band.rotation.x = Math.PI / 2;
        const gem = new THREE.Mesh(ringGemGeo, this.ring1GemMat);
        gem.position.set(-0.011, 0, -0.008);
        this.ring1Group.add(band, gem);
        this.ring1Group.position.set(side * 0.028, -0.478, -0.042);
        this.ring1Group.visible = false;
        ap.add(this.ring1Group);

        const gBand = new THREE.Mesh(gadgetBandGeo, this.gadgetBandMat);
        gBand.position.set(side * 0.024, -0.41, -0.028);
        gBand.rotation.x = -0.12;
        this.gadgetBandGroup.add(gBand);
        this.gadgetBandGroup.visible = false;
        ap.add(this.gadgetBandGroup);
      } else {
        const band = new THREE.Mesh(ringBandGeo, this.ring2Mat);
        band.rotation.x = Math.PI / 2;
        const gem = new THREE.Mesh(ringGemGeo, this.ring2GemMat);
        gem.position.set(0.011, 0, -0.008);
        this.ring2Group.add(band, gem);
        this.ring2Group.position.set(side * 0.028, -0.478, -0.042);
        this.ring2Group.visible = false;
        ap.add(this.ring2Group);
      }

      this.torsoPivot.add(ap);
    }

    // 8. Head, hair, headgear & earrings
    this.headPivot = buildHeadAndHair(p);
    this.headPivot.position.set(0, 0.482, -0.005);

    this.headRefs = buildHeadGearVisuals(this.disposables);
    this.headPivot.add(this.headRefs.group);
    const wEarrings = buildDanglingEarrings(this.disposables);
    this.earringsGroup = wEarrings.group;
    this.earringRingMat = wEarrings.ringMat;
    this.earringGemMat = wEarrings.gemMat;
    this.headPivot.add(this.earringsGroup);
    this.torsoPivot.add(this.headPivot);

    // 9. Ignited Companion Lightsaber in right hand (visible during combat ONLY when weapon equipped)
    const hiltGeo = new THREE.CylinderGeometry(0.018, 0.02, 0.18, 8);
    const bladeGeo = new THREE.CylinderGeometry(0.011, 0.012, 0.72, 8);
    const glowGeo = new THREE.CylinderGeometry(0.024, 0.026, 0.74, 8);
    this.saberBladeMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, toneMapped: false });
    this.saberGlowMat = new THREE.MeshBasicMaterial({
      color: 0x7dd3fc,
      transparent: true,
      opacity: 0.38,
      toneMapped: false,
    });
    const hiltMesh = new THREE.Mesh(hiltGeo, p.bootMat);
    const bladeMesh = new THREE.Mesh(bladeGeo, this.saberBladeMat);
    bladeMesh.position.set(0, 0.44, 0);
    const glowMesh = new THREE.Mesh(glowGeo, this.saberGlowMat);
    glowMesh.position.set(0, 0.44, 0);
    this.saberGroup.add(hiltMesh, bladeMesh, glowMesh);
    this.saberGroup.position.set(0.026, -0.455, -0.05);
    this.saberGroup.rotation.set(-Math.PI * 0.44, 0, -0.14);
    this.saberGroup.visible = false;
    this.rightArmPivot.add(this.saberGroup);

    this.disposables.push(
      legsPelvisGeo,
      skirtGeo,
      thighGeo,
      kneeGeo,
      shinGeo,
      bareFootGeo,
      pantThighGeo,
      pantTrimGeo,
      bootCuffGeo,
      bootFootGeo,
      this.bootTrimMat,
      bootTrimGeo,
      shoulderGeo,
      upperArmGeo,
      forearmGeo,
      handGeo,
      sleeveCapGeo,
      sleeveArmGeo,
      cuffGeo,
      this.bracerMat,
      this.bracerTrimMat,
      bracerGeo,
      bracerTrimGeo,
      this.gloveMat,
      this.gloveTrimMat,
      gloveGeo,
      gloveTrimGeo,
      this.ring1Mat,
      this.ring1GemMat,
      this.ring2Mat,
      this.ring2GemMat,
      ringBandGeo,
      ringGemGeo,
      this.gadgetBandMat,
      gadgetBandGeo,
      hiltGeo,
      bladeGeo,
      glowGeo,
      this.saberBladeMat,
      this.saberGlowMat,
      this.gadgetHaloMat,
      haloRingGeo,
      wingBladeGeo,
      this.mythicRingMat,
      mythicRingGeo,
      this.mythicOrbMat,
      mythicOrbGeo,
    );
  }

  public setLightsaberColor(colorHex: string): void {
    this.saberBladeMat.color.set(colorHex);
    this.saberGlowMat.color.set(colorHex);
    this.hipSaberEmitterMat.color.set(colorHex);
  }

  public update(
    elapsed: number,
    delta: number,
    moveSpeed: number,
    visible: boolean,
    pose: CompanionPose = 'walk',
    defending = false,
    isUnderwater = false,
  ): void {
    this.group.visible = visible;
    const combatSaberActive = visible && this.hasEquippedWeapon && defending && pose === 'walk';
    this.saberGroup.visible = combatSaberActive;
    this.hipSaberGroup.visible = visible && this.hasEquippedWeapon && !combatSaberActive;
    this.mythicFloorRing.visible = visible && this.hasMythicEffect && pose === 'walk';
    this.mythicOrbsGroup.visible = visible && this.hasMythicEffect;
    if (!visible) return;

    if (this.gadgetHaloGroup.visible) {
      this.gadgetHaloGroup.rotation.z = Math.sin(elapsed * 2.2) * 0.08;
    }
    if (this.hasMythicEffect) {
      this.mythicFloorRing.rotation.z = elapsed * 2.4;
      this.mythicFloorRing.scale.setScalar(1 + Math.sin(elapsed * 5.0) * 0.08);
      this.mythicOrbsGroup.rotation.y = elapsed * 2.6;
    }

    if (pose === 'sit') {
      this.bodyGroup.rotation.x = THREE.MathUtils.damp(this.bodyGroup.rotation.x, 0, 10, delta);
      this.bodyGroup.position.y = THREE.MathUtils.damp(this.bodyGroup.position.y, -0.39, 10, delta);
      this.bodyGroup.position.z = THREE.MathUtils.damp(this.bodyGroup.position.z, 0, 10, delta);
      this.torsoPivot.rotation.z = THREE.MathUtils.damp(this.torsoPivot.rotation.z, 0, 8, delta);
      this.leftLegPivot.rotation.x = THREE.MathUtils.damp(this.leftLegPivot.rotation.x, 1.42, 10, delta);
      this.rightLegPivot.rotation.x = THREE.MathUtils.damp(this.rightLegPivot.rotation.x, 1.42, 10, delta);
      this.leftKneePivot.rotation.x = THREE.MathUtils.damp(this.leftKneePivot.rotation.x, -1.42, 10, delta);
      this.rightKneePivot.rotation.x = THREE.MathUtils.damp(this.rightKneePivot.rotation.x, -1.42, 10, delta);
      this.leftArmPivot.rotation.x = THREE.MathUtils.damp(this.leftArmPivot.rotation.x, 0.68, 10, delta);
      this.rightArmPivot.rotation.x = THREE.MathUtils.damp(this.rightArmPivot.rotation.x, 0.68, 10, delta);
      this.leftArmPivot.rotation.z = THREE.MathUtils.damp(this.leftArmPivot.rotation.z, 0.14, 10, delta);
      this.rightArmPivot.rotation.z = THREE.MathUtils.damp(this.rightArmPivot.rotation.z, -0.14, 10, delta);
      this.torsoPivot.rotation.x = THREE.MathUtils.damp(
        this.torsoPivot.rotation.x,
        0.06 + Math.sin(elapsed * 1.5) * 0.015,
        8,
        delta,
      );
      this.headPivot.rotation.y = THREE.MathUtils.damp(
        this.headPivot.rotation.y,
        Math.sin(elapsed * 0.45) * 0.12,
        6,
        delta,
      );
      this.headPivot.rotation.x = THREE.MathUtils.damp(
        this.headPivot.rotation.x,
        -0.05 + Math.sin(elapsed * 0.7) * 0.025,
        6,
        delta,
      );
      this.headPivot.rotation.z = THREE.MathUtils.damp(this.headPivot.rotation.z, 0.03, 6, delta);
      return;
    }

    if (pose === 'lie') {
      this.bodyGroup.rotation.x = THREE.MathUtils.damp(this.bodyGroup.rotation.x, -Math.PI * 0.48, 8, delta);
      this.bodyGroup.position.y = THREE.MathUtils.damp(this.bodyGroup.position.y, 0.69, 8, delta);
      this.bodyGroup.position.z = THREE.MathUtils.damp(this.bodyGroup.position.z, 0.34, 8, delta);
      this.torsoPivot.rotation.z = THREE.MathUtils.damp(this.torsoPivot.rotation.z, 0, 8, delta);
      this.leftLegPivot.rotation.x = THREE.MathUtils.damp(this.leftLegPivot.rotation.x, 0.08, 8, delta);
      this.rightLegPivot.rotation.x = THREE.MathUtils.damp(this.rightLegPivot.rotation.x, 0.12, 8, delta);
      this.leftKneePivot.rotation.x = THREE.MathUtils.damp(this.leftKneePivot.rotation.x, -0.14, 8, delta);
      this.rightKneePivot.rotation.x = THREE.MathUtils.damp(this.rightKneePivot.rotation.x, -0.18, 8, delta);
      this.leftArmPivot.rotation.x = THREE.MathUtils.damp(this.leftArmPivot.rotation.x, 0.12, 8, delta);
      this.rightArmPivot.rotation.x = THREE.MathUtils.damp(this.rightArmPivot.rotation.x, 0.08, 8, delta);
      this.leftArmPivot.rotation.z = THREE.MathUtils.damp(this.leftArmPivot.rotation.z, -0.14, 8, delta);
      this.rightArmPivot.rotation.z = THREE.MathUtils.damp(this.rightArmPivot.rotation.z, 0.14, 8, delta);
      this.torsoPivot.rotation.x = THREE.MathUtils.damp(
        this.torsoPivot.rotation.x,
        Math.sin(elapsed * 1.2) * 0.014,
        6,
        delta,
      );
      this.headPivot.rotation.y = THREE.MathUtils.damp(
        this.headPivot.rotation.y,
        -0.55 + Math.sin(elapsed * 0.4) * 0.06,
        5,
        delta,
      );
      this.headPivot.rotation.x = THREE.MathUtils.damp(this.headPivot.rotation.x, 0.08, 5, delta);
      this.headPivot.rotation.z = THREE.MathUtils.damp(this.headPivot.rotation.z, -0.1, 5, delta);
      return;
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

      // Keep chin comfortably up at surface, or look forward smoothly when submerged
      this.headPivot.rotation.x = THREE.MathUtils.damp(
        this.headPivot.rotation.x,
        isUnderwater ? 0.58 : swimming ? 0.92 : 0.22,
        8,
        delta,
      );
      this.headPivot.rotation.y = THREE.MathUtils.damp(this.headPivot.rotation.y, Math.sin(elapsed * 0.7) * 0.14, 6, delta);
      this.headPivot.rotation.z = THREE.MathUtils.damp(this.headPivot.rotation.z, 0, 6, delta);
      return;
    }

    // Default 'walk' pose
    this.bodyGroup.rotation.x = THREE.MathUtils.damp(this.bodyGroup.rotation.x, 0, 12, delta);
    this.bodyGroup.position.z = THREE.MathUtils.damp(this.bodyGroup.position.z, 0, 12, delta);
    this.leftArmPivot.rotation.z = THREE.MathUtils.damp(this.leftArmPivot.rotation.z, 0.04, 10, delta);
    this.rightArmPivot.rotation.z = THREE.MathUtils.damp(this.rightArmPivot.rotation.z, -0.04, 10, delta);
    this.headPivot.rotation.z = THREE.MathUtils.damp(this.headPivot.rotation.z, Math.sin(elapsed * 0.45) * 0.03, 8, delta);

    const isMoving = moveSpeed > 0.25;
    if (isMoving) {
      this.walkCycle += delta * (4.8 + moveSpeed * 0.85);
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
      this.leftArmPivot.rotation.x = THREE.MathUtils.damp(this.leftArmPivot.rotation.x, -swing * 0.68, 12, delta);
      this.rightArmPivot.rotation.x = THREE.MathUtils.damp(
        this.rightArmPivot.rotation.x,
        defending ? 1.26 + Math.sin(elapsed * 11.5) * 0.46 : swing * 0.68,
        14,
        delta,
      );
      this.bodyGroup.position.y = Math.abs(Math.sin(this.walkCycle)) * 0.032;
      this.torsoPivot.rotation.x = THREE.MathUtils.damp(this.torsoPivot.rotation.x, defending ? 0.1 : 0.04, 8, delta);
      this.torsoPivot.rotation.z = THREE.MathUtils.damp(
        this.torsoPivot.rotation.z,
        Math.cos(this.walkCycle) * 0.028,
        10,
        delta,
      );
    } else {
      this.leftLegPivot.rotation.x = THREE.MathUtils.damp(this.leftLegPivot.rotation.x, 0, 10, delta);
      this.rightLegPivot.rotation.x = THREE.MathUtils.damp(this.rightLegPivot.rotation.x, 0, 10, delta);
      this.leftKneePivot.rotation.x = THREE.MathUtils.damp(this.leftKneePivot.rotation.x, 0, 10, delta);
      this.rightKneePivot.rotation.x = THREE.MathUtils.damp(this.rightKneePivot.rotation.x, 0, 10, delta);
      this.leftArmPivot.rotation.x = THREE.MathUtils.damp(this.leftArmPivot.rotation.x, 0, 10, delta);
      this.rightArmPivot.rotation.x = THREE.MathUtils.damp(
        this.rightArmPivot.rotation.x,
        defending ? 1.24 + Math.sin(elapsed * 10.5) * 0.52 : 0,
        12,
        delta,
      );
      this.bodyGroup.position.y = THREE.MathUtils.damp(this.bodyGroup.position.y, 0, 10, delta);
      this.torsoPivot.rotation.x = THREE.MathUtils.damp(
        this.torsoPivot.rotation.x,
        Math.sin(elapsed * 1.8) * 0.012,
        6,
        delta,
      );
      this.torsoPivot.rotation.z = THREE.MathUtils.damp(this.torsoPivot.rotation.z, 0, 8, delta);
    }

    this.headPivot.rotation.y = THREE.MathUtils.damp(
      this.headPivot.rotation.y,
      Math.sin(elapsed * 0.65) * 0.1,
      8,
      delta,
    );
    this.headPivot.rotation.x = THREE.MathUtils.damp(
      this.headPivot.rotation.x,
      Math.sin(elapsed * 0.9) * 0.03,
      8,
      delta,
    );
  }

  public applyRpgOutfit(
    torsoHex = '#ebe4d7',
    trimHex = '#d7cebe',
    legsHex = '#161926',
    accentHex = '#fde68a',
    equip?: RpgEquipMap,
  ): void {
    const hasTorso = equip ? Boolean(equip.torso) : true;
    const hasLegs = equip ? Boolean(equip.legs) : true;
    const hasBoots = equip ? Boolean(equip.boots) : true;

    // Torso: toggle between clothing + sleeves vs black triangle bikini top & bare bust/arms
    this.torsoRefs.bareBustGroup.visible = !hasTorso;
    this.torsoRefs.bikiniTopGroup.visible = !hasTorso;
    this.torsoRefs.torsoWearGroup.visible = hasTorso;
    for (const s of this.sleeveGroups) {
      s.visible = hasTorso;
    }
    if (equip?.torso) {
      this.palette.jacketMat.color.set(equip.torso.colorHex);
      this.palette.jacketTrimMat.color.set(equip.torso.accentHex);
      const isDressOrCoat = isTorsoDressOrCoat(
        equip.torso.templateId,
        equip.torso.name,
        equip.torso.rarity,
      );
      this.torsoRefs.dressHemMesh.visible =
        equip.torso.templateId.includes('dress') ||
        equip.torso.templateId.includes('suit') ||
        equip.torso.name.toLowerCase().includes('плать');
      this.torsoRefs.capeMesh.visible = isDressOrCoat;
      this.torsoRefs.capeMat.color.set(equip.torso.colorHex);
    } else {
      this.palette.jacketMat.color.set(torsoHex);
      this.palette.jacketTrimMat.color.set(trimHex);
      this.torsoRefs.dressHemMesh.visible = false;
      this.torsoRefs.capeMesh.visible = false;
    }

    // Legs: toggle between skirt/pants vs black tie-side bikini bottoms & bare legs
    this.bikiniBottomGroup.visible = !hasLegs;
    this.legsPelvisWear.visible = hasLegs;
    if (equip?.legs) {
      this.palette.skirtMat.color.set(equip.legs.colorHex);
      this.palette.legsTrimMat.color.set(equip.legs.accentHex);
      const skirtStyle = isLegsSkirt(equip.legs.templateId, equip.legs.name);
      this.skirtWearMesh.visible = skirtStyle;
      for (const m of this.pantThighMeshes) m.visible = !skirtStyle;
      for (const m of this.pantTrimMeshes) m.visible = !skirtStyle;
    } else {
      this.palette.skirtMat.color.set(legsHex);
      this.skirtWearMesh.visible = hasLegs;
      for (const m of this.pantThighMeshes) m.visible = false;
      for (const m of this.pantTrimMeshes) m.visible = false;
    }

    // Boots: toggle between boots vs bare sculpted feet & ankles
    for (const bm of this.bootMeshes) {
      bm.visible = hasBoots;
    }
    if (equip?.boots) {
      this.palette.bootMat.color.set(equip.boots.colorHex);
      const showTrim = equip.boots.rarity !== 'common';
      for (const tm of this.bootTrimMeshes) {
        tm.visible = showTrim;
      }
      if (showTrim) {
        this.bootTrimMat.color.set(equip.boots.accentHex);
      }
    } else {
      for (const tm of this.bootTrimMeshes) {
        tm.visible = false;
      }
    }

    // Headgear
    if (equip?.head) {
      this.headRefs.group.visible = true;
      this.headRefs.gearMat.color.set(equip.head.colorHex);
      this.headRefs.gemMat.color.set(equip.head.accentHex);
      const useVisor = isHeadVisorOrHelmet(equip.head.templateId, equip.head.name);
      this.headRefs.visorSub.visible = useVisor;
      this.headRefs.tiaraSub.visible = !useVisor;
    } else {
      this.headRefs.group.visible = false;
    }

    // Earrings
    if (equip?.earrings) {
      this.earringsGroup.visible = true;
      this.earringRingMat.color.set(equip.earrings.colorHex);
      this.earringGemMat.color.set(equip.earrings.accentHex);
    } else {
      this.earringsGroup.visible = false;
    }

    // Amulet
    if (equip?.amulet) {
      this.torsoRefs.amuletGroup.visible = true;
      this.palette.jewelryMat.color.set(equip.amulet.colorHex);
      this.torsoRefs.amuletGemMat.color.set(equip.amulet.accentHex);
    } else {
      this.torsoRefs.amuletGroup.visible = false;
      this.palette.jewelryMat.color.set(accentHex);
    }

    // Shoulders
    if (equip?.shoulders) {
      this.torsoRefs.shouldersGroup.visible = true;
      this.torsoRefs.pauldronMat.color.set(equip.shoulders.colorHex);
      this.torsoRefs.pauldronTrimMat.color.set(equip.shoulders.accentHex);
    } else {
      this.torsoRefs.shouldersGroup.visible = false;
    }

    // Belt
    if (equip?.belt) {
      this.torsoRefs.beltGroup.visible = true;
      this.torsoRefs.beltMat.color.set(equip.belt.colorHex);
      this.torsoRefs.beltBuckleMat.color.set(equip.belt.accentHex);
    } else {
      this.torsoRefs.beltGroup.visible = false;
    }

    // Bracers
    const hasBracers = Boolean(equip?.bracers);
    for (const m of this.bracerMeshes) m.visible = hasBracers;
    for (const m of this.bracerTrimMeshes) m.visible = hasBracers;
    if (equip?.bracers) {
      this.bracerMat.color.set(equip.bracers.colorHex);
      this.bracerTrimMat.color.set(equip.bracers.accentHex);
    }

    // Gloves
    const hasGloves = Boolean(equip?.gloves);
    for (const m of this.gloveMeshes) m.visible = hasGloves;
    for (const m of this.gloveTrimMeshes) m.visible = hasGloves;
    if (equip?.gloves) {
      this.gloveMat.color.set(equip.gloves.colorHex);
      this.gloveTrimMat.color.set(equip.gloves.accentHex);
    }

    // Rings
    if (equip?.ring1) {
      this.ring1Group.visible = true;
      this.ring1Mat.color.set(equip.ring1.colorHex);
      this.ring1GemMat.color.set(equip.ring1.accentHex);
    } else {
      this.ring1Group.visible = false;
    }
    if (equip?.ring2) {
      this.ring2Group.visible = true;
      this.ring2Mat.color.set(equip.ring2.colorHex);
      this.ring2GemMat.color.set(equip.ring2.accentHex);
    } else {
      this.ring2Group.visible = false;
    }

    // Weapon
    this.hasEquippedWeapon = Boolean(equip?.weapon);
    if (equip?.weapon) {
      this.setLightsaberColor(equip.weapon.colorHex);
    }

    // Gadget (wrist band on all gadgets + angelic halo/wings on epic/legendary/mythic)
    if (equip?.gadget) {
      this.gadgetBandGroup.visible = true;
      this.gadgetBandMat.color.set(equip.gadget.accentHex || equip.gadget.colorHex);
      const showHalo = equip.gadget.rarity !== 'common';
      this.gadgetHaloGroup.visible = showHalo;
      if (showHalo) {
        this.gadgetHaloMat.color.set(equip.gadget.accentHex);
      }
    } else {
      this.gadgetBandGroup.visible = false;
      this.gadgetHaloGroup.visible = false;
    }

    // Mythic Aura
    const mythicItem = equip ? Object.values(equip).find((it) => it?.rarity === 'mythic') ?? null : null;
    this.hasMythicEffect = Boolean(mythicItem);
    if (mythicItem) {
      this.mythicRingMat.color.set(mythicItem.colorHex || '#f97316');
      this.mythicOrbMat.color.set(mythicItem.accentHex || '#fdba74');
    }
  }

  public dispose(): void {
    for (const d of this.disposables) {
      d.dispose();
    }
  }
}
