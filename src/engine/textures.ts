import * as THREE from 'three';
import type { VehicleFlightState, WeatherMode } from '../types/simulation';

export interface FacadeTextureSet {
  map: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
  normalMap: THREE.DataTexture;
}

function buildNormalTextureFromHeight(
  height: Float32Array,
  w: number,
  h: number,
  strength: number,
  maxAnisotropy: number,
): THREE.DataTexture {
  const data = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    const ym1 = (y - 1 + h) % h;
    const yp1 = (y + 1) % h;
    for (let x = 0; x < w; x++) {
      const xm1 = (x - 1 + w) % w;
      const xp1 = (x + 1) % w;
      const hL = height[y * w + xm1];
      const hR = height[y * w + xp1];
      const hD = height[ym1 * w + x];
      const hU = height[yp1 * w + x];
      const dx = (hL - hR) * strength;
      const dy = (hD - hU) * strength;
      const dz = 1.0;
      const invLen = 1.0 / Math.hypot(dx, dy, dz);
      const idx = (y * w + x) * 4;
      data[idx] = Math.round((dx * invLen * 0.5 + 0.5) * 255);
      data[idx + 1] = Math.round((dy * invLen * 0.5 + 0.5) * 255);
      data[idx + 2] = Math.round((dz * invLen * 0.5 + 0.5) * 255);
      data[idx + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export function createCoruscantFacadeTextures(maxAnisotropy: number): FacadeTextureSet[] {
  const styles = [
    {
      seed: 101,
      name: 'Modern Brick & Glass',
      brickColorA: '#7c3a2d',
      brickColorB: '#5c281e',
      mortarColor: '#2d2420',
      windowTrim: '#1e293b',
      windowGlass: ['#93c5fd', '#38bdf8', '#bae6fd', '#fef08a', '#e2e8f0'],
      ribStyle: 'brick' as const,
    },
    {
      seed: 202,
      name: 'Industrial Stone & Steel',
      brickColorA: '#3b4252',
      brickColorB: '#282d38',
      mortarColor: '#161922',
      windowTrim: '#0f172a',
      windowGlass: ['#38bdf8', '#7dd3fc', '#ffffff', '#fbbf24', '#c084fc'],
      ribStyle: 'stone' as const,
    },
    {
      seed: 303,
      name: 'Classic Terraced Masonry',
      brickColorA: '#8c6239',
      brickColorB: '#6b4725',
      mortarColor: '#3a2717',
      windowTrim: '#2c1e12',
      windowGlass: ['#fde68a', '#f59e0b', '#fb923c', '#93c5fd', '#ffffff'],
      ribStyle: 'classic' as const,
    },
  ];

  return styles.map((style) => {
    const w = 1024;
    const h = 1024;
    const rand = seededRand(style.seed);

    const albedoCanvas = document.createElement('canvas');
    albedoCanvas.width = w;
    albedoCanvas.height = h;
    const actx = albedoCanvas.getContext('2d')!;

    const emissiveCanvas = document.createElement('canvas');
    emissiveCanvas.width = w;
    emissiveCanvas.height = h;
    const ectx = emissiveCanvas.getContext('2d')!;

    // 1. Realistic Mortar & Brick Background
    actx.fillStyle = style.mortarColor;
    actx.fillRect(0, 0, w, h);

    ectx.fillStyle = '#000000';
    ectx.fillRect(0, 0, w, h);

    const brickRows = 36;
    const brickCols = 16;
    const rowH = h / brickRows;
    const colW = w / brickCols;

    for (let r = 0; r < brickRows; r++) {
      const rowOffset = (r % 2 === 0) ? 0 : colW * 0.5;
      for (let c = -1; c <= brickCols; c++) {
        const bx = c * colW + rowOffset;
        const by = r * rowH;
        const bw = colW - 4;
        const bh = rowH - 4;

        const shadeVar = rand();
        actx.fillStyle = shadeVar > 0.5 ? style.brickColorA : style.brickColorB;
        actx.fillRect(bx + 2, by + 2, bw, bh);

        // Subtle brick texture noise grain
        for (let b = 0; b < 6; b++) {
          const nx = bx + 4 + rand() * (bw - 8);
          const ny = by + 4 + rand() * (bh - 8);
          actx.fillStyle = rand() > 0.5 ? 'rgba(0,0,0,0.18)' : 'rgba(255,255,255,0.08)';
          actx.fillRect(nx, ny, 3, 2);
        }
      }
    }

    // 2. Vertical architectural concrete pilasters / piers (like reference HighRiseResidential0101)
    const pierCount = 4;
    const pierWidth = 44;
    for (let p = 0; p < pierCount; p++) {
      const px = (p + 0.5) * (w / pierCount) - pierWidth * 0.5;
      const pierGrad = actx.createLinearGradient(px, 0, px + pierWidth, 0);
      pierGrad.addColorStop(0, '#2d333b');
      pierGrad.addColorStop(0.5, '#48525e');
      pierGrad.addColorStop(1, '#21262d');
      actx.fillStyle = pierGrad;
      actx.fillRect(px, 0, pierWidth, h);

      // Pier shadow edges
      actx.fillStyle = 'rgba(0,0,0,0.45)';
      actx.fillRect(px, 0, 4, h);
      actx.fillStyle = 'rgba(255,255,255,0.08)';
      actx.fillRect(px + pierWidth - 4, 0, 4, h);
    }

    // 3. Multi-pane Windows with Balcony Rails, Frames & Interior Room Lighting
    const winRows = 18;
    const winCols = 12;
    const winCellW = w / winCols;
    const winCellH = h / winRows;

    for (let wr = 1; wr < winRows - 1; wr++) {
      for (let wc = 0; wc < winCols; wc++) {
        // Skip windows overlapping vertical piers
        const cx = (wc + 0.5) * winCellW;
        let isPierOverlap = false;
        for (let p = 0; p < pierCount; p++) {
          const px = (p + 0.5) * (w / pierCount) - pierWidth * 0.5;
          if (cx > px - 10 && cx < px + pierWidth + 10) {
            isPierOverlap = true;
            break;
          }
        }
        if (isPierOverlap) continue;

        const wx = wc * winCellW + 10;
        const wy = wr * winCellH + 12;
        const ww = winCellW - 20;
        const wh = winCellH - 22;

        const isLit = rand() > 0.32;
        const glassColor = style.windowGlass[Math.floor(rand() * style.windowGlass.length)];

        // Outer window frame / casing
        actx.fillStyle = style.windowTrim;
        actx.fillRect(wx - 3, wy - 3, ww + 6, wh + 6);

        if (!isLit) {
          actx.fillStyle = '#080c14';
          actx.fillRect(wx, wy, ww, wh);

          // Dark glass reflection sheen
          actx.fillStyle = 'rgba(255,255,255,0.06)';
          actx.fillRect(wx, wy, ww * 0.5, wh);
          continue;
        }

        // Lit interior glass pane
        const bright = 0.6 + rand() * 0.4;
        actx.fillStyle = glassColor;
        actx.globalAlpha = 0.55;
        actx.fillRect(wx, wy, ww, wh);
        actx.globalAlpha = 1;

        // Interior room furniture / office desk silhouettes
        if (rand() > 0.4) {
          actx.fillStyle = 'rgba(15, 23, 42, 0.65)';
          actx.fillRect(wx + 4, wy + wh * 0.65, ww - 8, wh * 0.3);
        }

        // Emissive map for night glowing windows
        ectx.fillStyle = glassColor;
        ectx.globalAlpha = bright;
        ectx.fillRect(wx, wy, ww, wh);
        ectx.globalAlpha = 1;

        // Window mullions (3-pane vertical division like reference)
        actx.fillStyle = style.windowTrim;
        actx.fillRect(wx + ww * 0.33, wy, 3, wh);
        actx.fillRect(wx + ww * 0.66, wy, 3, wh);
        actx.fillRect(wx, wy + wh * 0.72, ww, 3);

        // Balcony railing bar at bottom of window
        actx.fillStyle = '#64748b';
        actx.fillRect(wx - 4, wy + wh - 4, ww + 8, 4);
      }
    }

    const nw = 256;
    const nh = 256;
    const nHeight = new Float32Array(nw * nh);
    const nRand = seededRand(style.seed + 555);
    const scaleX = nw / w;
    const scaleY = nh / h;

    // Mortar base + brick elevation + vertical pilasters + recessed windows
    for (let y = 0; y < nh; y++) {
      const r = Math.floor((y / nh) * brickRows);
      const rowPhase = ((y / nh) * brickRows) % 1;
      const isMortarH = rowPhase < 0.14;
      const rowOffset = r % 2 === 0 ? 0 : 0.5;
      for (let x = 0; x < nw; x++) {
        const colPhase = ((x / nw) * brickCols + rowOffset) % 1;
        const isMortarV = colPhase < 0.08;
        let hv = isMortarH || isMortarV ? 0.28 : 0.62 + (nRand() - 0.5) * 0.09;

        const origX = x / scaleX;
        const origY = y / scaleY;
        for (let p = 0; p < pierCount; p++) {
          const px = (p + 0.5) * (w / pierCount) - pierWidth * 0.5;
          if (origX >= px && origX <= px + pierWidth) {
            hv = 0.92;
            break;
          }
        }

        const wr = Math.floor(origY / winCellH);
        const wc = Math.floor(origX / winCellW);
        if (wr >= 1 && wr < winRows - 1) {
          const cx = (wc + 0.5) * winCellW;
          let pierOverlap = false;
          for (let p = 0; p < pierCount; p++) {
            const px = (p + 0.5) * (w / pierCount) - pierWidth * 0.5;
            if (cx > px - 10 && cx < px + pierWidth + 10) {
              pierOverlap = true;
              break;
            }
          }
          if (!pierOverlap) {
            const wx = wc * winCellW + 10;
            const wy = wr * winCellH + 12;
            const ww = winCellW - 20;
            const wh = winCellH - 22;
            if (origX >= wx - 3 && origX <= wx + ww + 3 && origY >= wy - 3 && origY <= wy + wh + 3) {
              const insideGlass = origX >= wx && origX <= wx + ww && origY >= wy && origY <= wy + wh;
              hv = insideGlass ? 0.12 : 0.78;
            }
          }
        }
        nHeight[y * nw + x] = hv;
      }
    }

    const normalMap = buildNormalTextureFromHeight(nHeight, nw, nh, 2.2, maxAnisotropy);

    const map = new THREE.CanvasTexture(albedoCanvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.wrapS = THREE.RepeatWrapping;
    map.wrapT = THREE.RepeatWrapping;
    map.anisotropy = maxAnisotropy;

    const emissiveMap = new THREE.CanvasTexture(emissiveCanvas);
    emissiveMap.colorSpace = THREE.SRGBColorSpace;
    emissiveMap.wrapS = THREE.RepeatWrapping;
    emissiveMap.wrapT = THREE.RepeatWrapping;
    emissiveMap.anisotropy = maxAnisotropy;

    return { map, emissiveMap, normalMap };
  });
}

export function createRoadTextures(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  normalMap: THREE.DataTexture;
} {
  const w = 512;
  const h = 512;
  const rand = seededRand(777);

  const albedo = document.createElement('canvas');
  albedo.width = w;
  albedo.height = h;
  const actx = albedo.getContext('2d')!;

  const emissive = document.createElement('canvas');
  emissive.width = w;
  emissive.height = h;
  const ectx = emissive.getContext('2d')!;

  const rough = document.createElement('canvas');
  rough.width = w;
  rough.height = h;
  const rctx = rough.getContext('2d')!;

  actx.fillStyle = '#151922';
  actx.fillRect(0, 0, w, h);

  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, w, h);

  rctx.fillStyle = '#a8a8a8';
  rctx.fillRect(0, 0, w, h);

  for (let i = 0; i < 6500; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const v = Math.floor(18 + rand() * 24);
    actx.fillStyle = `rgb(${v},${v + 3},${v + 8})`;
    actx.fillRect(x, y, 2, 2);

    const rv = Math.floor(110 + rand() * 90);
    rctx.fillStyle = `rgb(${rv},${rv},${rv})`;
    rctx.fillRect(x, y, 3, 4);
  }

  const trackPositions = [0.22, 0.38, 0.62, 0.78];
  for (const tp of trackPositions) {
    const gx = tp * w;
    const grad = rctx.createLinearGradient(gx - 28, 0, gx + 28, 0);
    grad.addColorStop(0, 'rgba(90,90,90,0)');
    grad.addColorStop(0.5, 'rgba(60,60,60,0.65)');
    grad.addColorStop(1, 'rgba(90,90,90,0)');
    rctx.fillStyle = grad;
    rctx.fillRect(gx - 28, 0, 56, h);
  }

  for (let y = 0; y < h; y += 128) {
    actx.fillStyle = 'rgba(0,0,0,0.45)';
    actx.fillRect(0, y, w, 3);
  }

  actx.fillStyle = '#38bdf8';
  actx.fillRect(18, 0, 5, h);
  actx.fillRect(w - 23, 0, 5, h);

  ectx.fillStyle = '#0ea5e9';
  ectx.fillRect(18, 0, 5, h);
  ectx.fillRect(w - 23, 0, 5, h);

  actx.fillStyle = '#f59e0b';
  ectx.fillStyle = '#d97706';
  for (let y = 16; y < h; y += 64) {
    actx.fillRect(w * 0.5 - 6, y, 3, 32);
    actx.fillRect(w * 0.5 + 3, y, 3, 32);
    ectx.fillStyle = '#f59e0b';
    ectx.fillRect(w * 0.5 - 6, y, 3, 32);
    ectx.fillRect(w * 0.5 + 3, y, 3, 32);
  }

  actx.fillStyle = 'rgba(203, 213, 225, 0.35)';
  for (let y = 0; y < h; y += 48) {
    actx.fillRect(w * 0.25 - 1, y, 2, 20);
    actx.fillRect(w * 0.75 - 1, y, 2, 20);
  }

  const map = new THREE.CanvasTexture(albedo);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = maxAnisotropy;

  const emissiveMap = new THREE.CanvasTexture(emissive);
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  emissiveMap.wrapS = THREE.RepeatWrapping;
  emissiveMap.wrapT = THREE.RepeatWrapping;
  emissiveMap.anisotropy = maxAnisotropy;

  const roughnessMap = new THREE.CanvasTexture(rough);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.anisotropy = maxAnisotropy;

  // Road micro-asphalt + expansion joints + subtle wheel track depressions
  const rnw = 256;
  const rnh = 256;
  const rHeight = new Float32Array(rnw * rnh);
  const rnRand = seededRand(888);
  for (let y = 0; y < rnh; y++) {
    const seam = y % 64 < 2 ? -0.35 : 0;
    for (let x = 0; x < rnw; x++) {
      const u = x / rnw;
      let track = 0;
      for (let t = 0; t < trackPositions.length; t++) {
        const d = Math.abs(u - trackPositions[t]);
        if (d < 0.06) {
          track -= (1 - d / 0.06) * 0.14;
        }
      }
      rHeight[y * rnw + x] = 0.5 + (rnRand() - 0.5) * 0.18 + seam + track;
    }
  }
  const normalMap = buildNormalTextureFromHeight(rHeight, rnw, rnh, 1.85, maxAnisotropy);

  return { map, emissiveMap, roughnessMap, normalMap };
}

export function createCloudTexture(): THREE.CanvasTexture {
  const size = 1024;
  const half = size / 2;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = seededRand(417);

  ctx.clearRect(0, 0, size, size);

  const paintPuff = (
    qx: number,
    qy: number,
    lx: number,
    ly: number,
    rx: number,
    ry: number,
    alpha: number,
    shade = 255,
  ) => {
    const cx = qx + lx * half;
    const cy = qy + ly * half;
    const r = Math.max(rx, ry) * half;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale((rx * half) / r, (ry * half) / r);
    const g = ctx.createRadialGradient(0, -r * 0.1, r * 0.06, 0, 0, r);
    g.addColorStop(0, `rgba(${shade},${Math.min(255, shade + 2)},255,${alpha})`);
    g.addColorStop(0.45, `rgba(${Math.max(210, shade - 6)},${Math.max(215, shade - 3)},252,${alpha * 0.62})`);
    g.addColorStop(0.78, `rgba(${Math.max(198, shade - 14)},${Math.max(206, shade - 9)},244,${alpha * 0.22})`);
    g.addColorStop(1, 'rgba(240,246,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  // Quadrant (0, 0) -> shader UV row 1 (top-left): Classic flat-base towering Cumulus
  {
    const qx = 0;
    const qy = 0;
    // Soft flat base shelf
    for (let i = 0; i < 7; i++) {
      const u = 0.24 + (i / 6) * 0.52;
      paintPuff(qx, qy, u, 0.68 + (rand() - 0.5) * 0.03, 0.14 + rand() * 0.04, 0.08 + rand() * 0.02, 0.36, 224);
    }
    // Mid convective body
    const midPuffs = [
      [0.31, 0.58, 0.15, 0.14, 0.42, 240],
      [0.44, 0.55, 0.18, 0.17, 0.48, 246],
      [0.57, 0.57, 0.17, 0.15, 0.44, 242],
      [0.69, 0.61, 0.13, 0.12, 0.36, 236],
      [0.24, 0.63, 0.11, 0.10, 0.32, 235],
    ];
    for (const [lx, ly, rx, ry, a, s] of midPuffs) {
      paintPuff(qx, qy, lx, ly, rx, ry, a, s);
    }
    // Cauliflower upper domes & sunlit rim wisps
    const topPuffs = [
      [0.48, 0.37, 0.15, 0.16, 0.46, 255],
      [0.37, 0.44, 0.13, 0.14, 0.40, 254],
      [0.59, 0.43, 0.13, 0.14, 0.38, 252],
      [0.45, 0.28, 0.10, 0.11, 0.34, 255],
      [0.54, 0.33, 0.09, 0.10, 0.30, 255],
    ];
    for (const [lx, ly, rx, ry, a, s] of topPuffs) {
      paintPuff(qx, qy, lx, ly, rx, ry, a, s);
    }
    for (let i = 0; i < 10; i++) {
      paintPuff(
        qx,
        qy,
        0.25 + rand() * 0.5,
        0.3 + rand() * 0.36,
        0.05 + rand() * 0.06,
        0.04 + rand() * 0.05,
        0.18 + rand() * 0.12,
        255,
      );
    }
  }

  // Quadrant (1, 0) -> shader UV (0.5..1.0, 0.5..1.0): Broad Stratocumulus layer bank
  {
    const qx = half;
    const qy = 0;
    for (let i = 0; i < 12; i++) {
      const u = 0.16 + (i / 11) * 0.68;
      const arch = Math.sin((i / 11) * Math.PI);
      paintPuff(
        qx,
        qy,
        u,
        0.60 - arch * 0.08 + (rand() - 0.5) * 0.04,
        0.11 + rand() * 0.05,
        0.065 + arch * 0.035,
        0.28 + arch * 0.14,
        228 + Math.round(arch * 20),
      );
    }
    for (let i = 0; i < 9; i++) {
      const u = 0.22 + (i / 8) * 0.56;
      const arch = Math.sin((i / 8) * Math.PI);
      paintPuff(
        qx,
        qy,
        u,
        0.47 - arch * 0.06 + (rand() - 0.5) * 0.03,
        0.09 + rand() * 0.04,
        0.06 + arch * 0.03,
        0.24 + arch * 0.12,
        252,
      );
    }
  }

  // Quadrant (0, 1) -> shader UV (0.0..0.5, 0.0..0.5): Asymmetric broken Cumulus Humilis
  {
    const qx = 0;
    const qy = half;
    const puffs = [
      [0.34, 0.58, 0.15, 0.11, 0.40, 236],
      [0.46, 0.54, 0.17, 0.13, 0.44, 245],
      [0.62, 0.59, 0.14, 0.10, 0.36, 240],
      [0.72, 0.62, 0.10, 0.08, 0.28, 235],
      [0.42, 0.43, 0.12, 0.11, 0.38, 255],
      [0.54, 0.45, 0.11, 0.10, 0.34, 254],
      [0.24, 0.62, 0.09, 0.07, 0.24, 242],
    ];
    for (const [lx, ly, rx, ry, a, s] of puffs) {
      paintPuff(qx, qy, lx, ly, rx, ry, a, s);
    }
    for (let i = 0; i < 8; i++) {
      paintPuff(
        qx,
        qy,
        0.24 + rand() * 0.52,
        0.40 + rand() * 0.24,
        0.05 + rand() * 0.05,
        0.04 + rand() * 0.04,
        0.18,
        254,
      );
    }
  }

  // Quadrant (1, 1) -> shader UV (0.5..1.0, 0.0..0.5): Feathery high-altitude Cirrus streaks
  {
    const qx = half;
    const qy = half;
    for (let s = 0; s < 5; s++) {
      const baseY = 0.36 + s * 0.07 + (rand() - 0.5) * 0.03;
      const startU = 0.16 + s * 0.04;
      const lenU = 0.48 + rand() * 0.18;
      for (let k = 0; k < 14; k++) {
        const t = k / 13;
        const u = startU + t * lenU;
        const v = baseY - t * 0.1 + Math.sin(t * Math.PI * 1.4 + s) * 0.025;
        paintPuff(
          qx,
          qy,
          u,
          v,
          0.08 + (1 - t) * 0.045,
          0.024 + (1 - t) * 0.014,
          0.16 + Math.sin(t * Math.PI) * 0.14,
          252,
        );
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  return tex;
}

export function createWindshieldRainTexture(): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const rand = seededRand(909);

  ctx.clearRect(0, 0, w, h);

  for (let i = 0; i < 240; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const r = 1.6 + rand() * 3.2;
    const tipH = r * (1.8 + rand() * 1.1);

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x, y - tipH);
    ctx.bezierCurveTo(x + r * 0.9, y - r * 0.3, x + r, y + r * 0.85, x, y + r);
    ctx.bezierCurveTo(x - r, y + r * 0.85, x - r * 0.9, y - r * 0.3, x, y - tipH);
    ctx.closePath();

    const bodyGrad = ctx.createRadialGradient(x, y + r * 0.25, r * 0.1, x, y, r * 1.25);
    bodyGrad.addColorStop(0, 'rgba(186, 230, 253, 0.08)');
    bodyGrad.addColorStop(0.75, 'rgba(224, 242, 254, 0.26)');
    bodyGrad.addColorStop(1, 'rgba(255, 255, 255, 0.52)');
    ctx.fillStyle = bodyGrad;
    ctx.fill();

    // Top-left glint
    ctx.fillStyle = 'rgba(255, 255, 255, 0.82)';
    ctx.beginPath();
    ctx.arc(x - r * 0.28, y - r * 0.15, Math.max(0.6, r * 0.22), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export class DashboardDisplay {
  public readonly texture: THREE.CanvasTexture;
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private lastDraw = -1;
  private lastSignalKey = '';

  constructor(maxAnisotropy: number) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = 640;
    this.canvas.height = 180;
    this.ctx = this.canvas.getContext('2d')!;
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.generateMipmaps = false;
    this.texture.minFilter = THREE.LinearFilter;
    this.texture.magFilter = THREE.LinearFilter;
    this.texture.anisotropy = 1;
    this.update(0, 0, 'road', 0, 0, 'clear', 0, false, false, 'Корускант');
  }

  public update(
    speedKmh: number,
    altitudeM: number,
    flightState: VehicleFlightState,
    rollRad: number,
    pitchRad: number,
    weather: WeatherMode,
    elapsed: number,
    inSpace: boolean,
    inOrbit: boolean,
    planetName: string,
    active = true,
    headlightsOn = false,
    leftBlinkerOn = false,
    rightBlinkerOn = false,
  ): void {
    if (!active) return;
    const signalKey = `${headlightsOn ? 1 : 0}${leftBlinkerOn ? 1 : 0}${rightBlinkerOn ? 1 : 0}`;
    if (elapsed - this.lastDraw < 0.1 && this.lastDraw >= 0 && signalKey === this.lastSignalKey) {
      return;
    }
    this.lastDraw = elapsed;
    this.lastSignalKey = signalKey;

    const { ctx, canvas } = this;
    const w = canvas.width;
    const h = canvas.height;
    const isOrbitPhase = flightState === 'orbit' || flightState === 'launching_orbit';
    const isSpace =
      inSpace || flightState === 'launching' || flightState === 'entering' || isOrbitPhase;
    const isAir = flightState !== 'road';
    const accent = isOrbitPhase ? '#38bdf8' : isSpace ? '#a78bfa' : isAir ? '#38bdf8' : '#f59e0b';

    ctx.fillStyle = '#060a12';
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = 'rgba(255,255,255,0.025)';
    for (let y = 0; y < h; y += 6) {
      ctx.fillRect(0, y, w, 1);
    }

    ctx.strokeStyle = isOrbitPhase
      ? 'rgba(56,189,248,0.55)'
      : isSpace
        ? 'rgba(167,139,250,0.45)'
        : isAir
          ? 'rgba(56,189,248,0.45)'
          : 'rgba(245,158,11,0.45)';
    ctx.lineWidth = 2;
    ctx.strokeRect(6, 6, w - 12, h - 12);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 16px "Manrope", sans-serif';
    ctx.fillText('СКОРОСТЬ', 28, 38);

    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 58px "JetBrains Mono", monospace';
    ctx.fillText(String(Math.round(speedKmh)).padStart(3, '0'), 26, 102);

    ctx.fillStyle = accent;
    ctx.font = '600 18px "Manrope", sans-serif';
    ctx.fillText('КМ/Ч', 142, 102);

    const maxSpeed = isSpace ? 900 : isAir ? 360 : 260;
    const speedRatio = Math.min(1, Math.max(0, speedKmh / maxSpeed));
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(28, 124, 175, 10);
    ctx.fillStyle = accent;
    ctx.fillRect(28, 124, 175 * speedRatio, 10);

    const cx = w * 0.5;
    const cy = h * 0.52;
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, 56, 0, Math.PI * 2);
    ctx.clip();

    ctx.fillStyle = '#0c1626';
    ctx.fillRect(cx - 60, cy - 60, 120, 120);

    ctx.translate(cx, cy);
    ctx.rotate(-rollRad * 1.4);
    const pitchOffset = THREE.MathUtils.clamp(pitchRad * 120, -35, 35);
    ctx.fillStyle = isOrbitPhase
      ? 'rgba(56,189,248,0.2)'
      : isSpace
        ? 'rgba(167,139,250,0.18)'
        : isAir
          ? 'rgba(56,189,248,0.18)'
          : 'rgba(245,158,11,0.14)';
    ctx.fillRect(-70, pitchOffset, 140, 70);

    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-55, pitchOffset);
    ctx.lineTo(55, pitchOffset);
    ctx.stroke();
    ctx.restore();

    ctx.strokeStyle = 'rgba(226,232,240,0.3)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy, 56, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx - 14, cy);
    ctx.lineTo(cx - 5, cy);
    ctx.moveTo(cx + 5, cy);
    ctx.lineTo(cx + 14, cy);
    ctx.stroke();

    ctx.fillStyle = accent;
    ctx.font = '600 13px "Manrope", sans-serif';
    ctx.textAlign = 'center';
    const modeLabel =
      flightState === 'road'
        ? 'РЕЖИМ: ТРАССА'
        : flightState === 'ascending'
          ? 'РЕПУЛЬСОРЫ: ВЗЛЁТ'
          : flightState === 'descending'
            ? 'РЕПУЛЬСОРЫ: ПОСАДКА'
            : flightState === 'launching_orbit'
              ? 'ВЫХОД НА ОРБИТУ'
              : flightState === 'orbit'
                ? 'РЕЖИМ: ОРБИТА'
                : flightState === 'launching'
                  ? 'ПРЫЖОК В КОСМОС'
                  : flightState === 'entering'
                    ? 'ПОСАДКА В ГОРОД'
                    : flightState === 'space'
                      ? inOrbit
                        ? 'ОРБИТА ПЛАНЕТЫ'
                        : 'РЕЖИМ: КОСМОС'
                      : 'РЕЖИМ: ПОЛЁТ В ОБЛАКАХ';
    ctx.fillText(modeLabel, cx, 26);
    ctx.textAlign = 'left';

    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 16px "Manrope", sans-serif';
    ctx.fillText(inSpace || isOrbitPhase ? 'СЕКТОР' : 'ВЫСОТА', 435, 38);

    if (inSpace || isOrbitPhase) {
      ctx.fillStyle = '#f8fafc';
      ctx.font = '700 22px "Exo 2", sans-serif';
      ctx.fillText(planetName.toUpperCase(), 435, 84);
      ctx.fillStyle = accent;
      ctx.font = '500 14px "Manrope", sans-serif';
      ctx.fillText(
        isOrbitPhase ? 'ОРБИТА · ВЫБОР ГОРОДА' : inOrbit ? 'ОРБИТАЛЬНАЯ ДУГА' : 'ГЛУБОКИЙ КОСМОС',
        435,
        134,
      );
    } else {
      ctx.fillStyle = '#f8fafc';
      ctx.font = '700 46px "JetBrains Mono", monospace';
      ctx.fillText(`${Math.round(altitudeM)}`, 435, 92);

      ctx.fillStyle = accent;
      ctx.font = '600 18px "Manrope", sans-serif';
      ctx.fillText('М', 555, 92);

      const weatherNames: Record<WeatherMode, string> = {
        clear: 'ПОГОДА: ЯСНО',
        cloudy: 'ПОГОДА: ОБЛАЧНО',
        rain: 'ПОГОДА: ДОЖДЬ',
        storm: 'ПОГОДА: ГРОЗА',
        snow: 'ПОГОДА: СНЕГ',
      };
      ctx.fillStyle = '#cbd5e1';
      ctx.font = '500 14px "Manrope", sans-serif';
      ctx.fillText(weatherNames[weather], 435, 134);
    }

    // Left / Right automatic turn signal indicator arrows
    const drawTurnArrow = (ax: number, ay: number, dir: -1 | 1, lit: boolean) => {
      ctx.save();
      ctx.translate(ax, ay);
      ctx.beginPath();
      ctx.moveTo(dir * 16, 0);
      ctx.lineTo(dir * 2, -11);
      ctx.lineTo(dir * 2, -5);
      ctx.lineTo(-dir * 14, -5);
      ctx.lineTo(-dir * 14, 5);
      ctx.lineTo(dir * 2, 5);
      ctx.lineTo(dir * 2, 11);
      ctx.closePath();
      if (lit) {
        ctx.fillStyle = '#22c55e';
        ctx.fill();
        ctx.strokeStyle = '#86efac';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      } else {
        ctx.fillStyle = 'rgba(148,163,184,0.16)';
        ctx.fill();
      }
      ctx.restore();
    };
    drawTurnArrow(216, 26, -1, leftBlinkerOn);
    drawTurnArrow(424, 26, 1, rightBlinkerOn);

    // Front headlights telltale badge
    ctx.save();
    const hlX = 248;
    const hlY = 158;
    ctx.fillStyle = headlightsOn ? 'rgba(56,189,248,0.2)' : 'rgba(148,163,184,0.08)';
    ctx.fillRect(hlX - 42, hlY - 12, 84, 20);
    ctx.strokeStyle = headlightsOn ? '#38bdf8' : 'rgba(148,163,184,0.22)';
    ctx.lineWidth = 1;
    ctx.strokeRect(hlX - 42, hlY - 12, 84, 20);
    ctx.fillStyle = headlightsOn ? '#7dd3fc' : '#64748b';
    ctx.font = '700 11px "Manrope", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(headlightsOn ? '☀ ФАРЫ ВКЛ' : 'ФАРЫ ВЫКЛ', hlX, hlY + 2);
    ctx.restore();

    this.texture.needsUpdate = true;
  }

  public dispose(): void {
    this.texture.dispose();
  }
}

export function createNeonSignTextures(maxAnisotropy: number): THREE.CanvasTexture[] {
  const configs = [
    {
      bg: '#16080d',
      border: '#ef4444',
      accent: '#fde047',
      title: 'ЗЕМЛЯ ПЛОСКАЯ',
      sub: 'ЛЕДЯНОЙ КУПОЛ ЗА ГОРИЗОНТОМ · ФАКТ',
      glyphs: '👁 △ 👁',
    },
    {
      bg: '#09101c',
      border: '#f59e0b',
      accent: '#38bdf8',
      title: 'НЕ ВЕРЬ ОФИЦИАЛАМ',
      sub: 'ОНИ СКРЫВАЮТ КАРТУ МИРА · ПРОСНИСЬ',
      glyphs: '⚠ ◈ ⚠',
    },
    {
      bg: '#0c1614',
      border: '#10b981',
      accent: '#fde047',
      title: 'ПТИЦЫ — ДРОНЫ',
      sub: 'ПОДЗАРЯДКА НА ЛЭП 24/7 · ХРОНИКА',
      glyphs: '✦ ⌖ ✦',
    },
    {
      bg: '#140b1c',
      border: '#c084fc',
      accent: '#fb7185',
      title: 'ОНИ СЛЕДЯТ ЗА НАМИ',
      sub: 'ВЫШКИ 9G СИНХРОНИЗИРОВАНЫ',
      glyphs: '◉ ▽ ◉',
    },
    {
      bg: '#121008',
      border: '#eab308',
      accent: '#ef4444',
      title: 'КУПОЛ НАД МИРОМ',
      sub: 'РЕПТИЛОИДЫ ЗА ЛЕДЯНОЙ СТЕНОЙ',
      glyphs: '◩ △ ◪',
    },
    {
      bg: '#07111a',
      border: '#22d3ee',
      accent: '#f472b6',
      title: 'ЛУНА — ГОЛОГРАММА',
      sub: 'СПУТНИКИ НЕ СУЩЕСТВУЮТ · АРХИВ 404',
      glyphs: '☾ ◎ ☽',
    },
    {
      bg: '#08101c',
      border: '#38bdf8',
      accent: '#f59e0b',
      title: 'СЕКТОР 44 · ТРАНЗИТ',
      sub: 'НЕБЕСНЫЙ ПОРТ · СЕРВИС 24/7',
      glyphs: '◇ ◈ ◇',
    },
    {
      bg: '#140f08',
      border: '#fb923c',
      accent: '#fde047',
      title: 'АЭРО-КАФЕ 1313',
      sub: 'КОФЕ · БУРГЕРЫ · СВЕЖАЯ ПРЕССА',
      glyphs: '△ ▽ △',
    },
    {
      bg: '#041a24',
      border: '#06b6d4',
      accent: '#67e8f9',
      title: 'АКВАПАРК · ЛИФТ',
      sub: '12 ЭТАЖ · ГОРКИ И БАССЕЙНЫ 24/7',
      glyphs: '≈ 🌊 ≈',
    },
    {
      bg: '#1c071b',
      border: '#ec4899',
      accent: '#fde047',
      title: 'КИНОТЕАТР 3D · IMAX',
      sub: 'ПРЕМЬЕРЫ КАЖДЫЙ ЧАС · ВХОД ВДОЛЬ АЛЛЕИ',
      glyphs: '★ 🎬 ★',
    },
  ];

  return configs.map((cfg) => {
    const w = 512;
    const h = 256;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = cfg.bg;
    ctx.fillRect(0, 0, w, h);

    // Scanline texture
    ctx.fillStyle = 'rgba(255,255,255,0.04)';
    for (let y = 0; y < h; y += 6) {
      ctx.fillRect(0, y, w, 2);
    }

    // Outer neon border
    ctx.strokeStyle = cfg.border;
    ctx.lineWidth = 6;
    ctx.strokeRect(12, 12, w - 24, h - 24);

    // Inner accent bars
    ctx.fillStyle = cfg.accent;
    ctx.fillRect(24, 28, 12, h - 56);
    ctx.fillRect(w - 36, 28, 12, h - 56);

    // Geometric emblem
    ctx.fillStyle = cfg.accent;
    ctx.font = '700 28px "Exo 2", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(cfg.glyphs, w * 0.5, 68);

    // Main glowing title (auto-scale width cleanly so long phrases fit)
    ctx.shadowColor = cfg.border;
    ctx.shadowBlur = 14;
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 38px "Exo 2", sans-serif';
    ctx.fillText(cfg.title, w * 0.5, 138, w - 92);
    ctx.shadowBlur = 0;

    // Subtitle
    ctx.fillStyle = cfg.border;
    ctx.font = '600 18px "JetBrains Mono", monospace';
    ctx.fillText(cfg.sub, w * 0.5, 198, w - 88);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAnisotropy;
    return tex;
  });
}

export function createFieldGroundTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = seededRand(7741);

  ctx.fillStyle = '#9ab47a';
  ctx.fillRect(0, 0, size, size);

  // Broad organic field & meadow bands
  for (let i = 0; i < 18; i++) {
    const y = (i / 18) * size;
    const h = size / 18 + 6;
    const tone = i % 2 === 0 ? 'rgba(154, 182, 118, 0.34)' : 'rgba(116, 146, 88, 0.3)';
    ctx.fillStyle = tone;
    ctx.fillRect(0, y, size, h);
  }

  // Organic grass / wildflower / earth patches
  for (let i = 0; i < 1600; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 3 + rand() * 13;
    const shade = rand();
    ctx.fillStyle =
      shade > 0.76
        ? 'rgba(202, 198, 134, 0.22)'
        : shade > 0.36
          ? 'rgba(98, 138, 66, 0.28)'
          : 'rgba(68, 98, 48, 0.26)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Fine grass blades & soil grain
  for (let i = 0; i < 4200; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const light = rand() > 0.58;
    ctx.fillStyle = light ? 'rgba(220,235,190,0.16)' : 'rgba(32,48,22,0.26)';
    ctx.fillRect(x, y, 2, 5 + rand() * 3);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createFieldNormalTexture(maxAnisotropy: number): THREE.DataTexture {
  const size = 256;
  const height = new Float32Array(size * size);
  const rand = seededRand(7742);
  for (let y = 0; y < size; y++) {
    const furrow = Math.sin((y / size) * Math.PI * 18) * 0.12;
    for (let x = 0; x < size; x++) {
      const mound = Math.sin((x / size) * Math.PI * 8 + (y / size) * Math.PI * 6) * 0.08;
      height[y * size + x] = 0.5 + furrow + mound + (rand() - 0.5) * 0.22;
    }
  }
  const normalMap = buildNormalTextureFromHeight(height, size, size, 1.5, maxAnisotropy);
  normalMap.repeat.set(6, 6);
  return normalMap;
}

export function createCarbonWeaveTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#0c1017';
  ctx.fillRect(0, 0, size, size);

  const cell = 8;
  for (let y = 0; y < size; y += cell) {
    for (let x = 0; x < size; x += cell) {
      const idx = ((x / cell) + (y / cell)) % 4;
      ctx.fillStyle = idx < 2 ? '#1b2434' : '#0f1520';
      ctx.fillRect(x + 1, y + 1, cell - 2, cell - 2);
      ctx.fillStyle = idx === 0 ? 'rgba(148,163,184,0.12)' : 'rgba(15,23,42,0.22)';
      ctx.fillRect(x + 1, y + 1, cell - 2, 2);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(10, 10);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createWoodFloorTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = seededRand(4419);

  ctx.fillStyle = '#5b3c27';
  ctx.fillRect(0, 0, size, size);

  const planks = 8;
  const plankW = size / planks;
  for (let p = 0; p < planks; p++) {
    const px = p * plankW;
    const toneShift = Math.round((rand() - 0.5) * 18);
    ctx.fillStyle = `rgb(${91 + toneShift}, ${60 + Math.round(toneShift * 0.7)}, ${39 + Math.round(toneShift * 0.5)})`;
    ctx.fillRect(px, 0, plankW - 2, size);

    for (let g = 0; g < 36; g++) {
      const gx = px + 3 + rand() * (plankW - 8);
      ctx.fillStyle = rand() > 0.5 ? 'rgba(32, 18, 10, 0.18)' : 'rgba(146, 104, 72, 0.14)';
      ctx.fillRect(gx, 0, 1 + rand() * 2.2, size);
    }

    const jointY = Math.round(((p * 173 + 90) % size));
    ctx.fillStyle = 'rgba(20, 11, 6, 0.65)';
    ctx.fillRect(px, jointY, plankW, 2);
    ctx.fillRect(px + plankW - 2, 0, 2, size);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 4);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createCarPaintFlakeNormalTexture(maxAnisotropy: number): THREE.DataTexture {
  const size = 128;
  const height = new Float32Array(size * size);
  const rand = seededRand(9023);
  for (let i = 0; i < size * size; i++) {
    height[i] = 0.5 + (rand() - 0.5) * 0.12;
  }
  const normalMap = buildNormalTextureFromHeight(height, size, size, 0.85, maxAnisotropy);
  normalMap.repeat.set(18, 18);
  return normalMap;
}

export class MovieScreenDisplay {
  public readonly texture: THREE.CanvasTexture;
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private lastDraw = -1;

  constructor(maxAnisotropy: number) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = 480;
    this.canvas.height = 270;
    this.ctx = this.canvas.getContext('2d')!;
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.generateMipmaps = false;
    this.texture.minFilter = THREE.LinearFilter;
    this.texture.magFilter = THREE.LinearFilter;
    this.texture.anisotropy = 1;
    this.drawFrame(0, false);
  }

  public update(elapsed: number, active: boolean): void {
    if (!active) return;
    if (this.lastDraw >= 0 && elapsed - this.lastDraw < 1 / 12) return;
    this.lastDraw = elapsed;
    this.drawFrame(elapsed, true);
  }

  private drawFrame(elapsed: number, active: boolean): void {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;

    const skyGrad = ctx.createLinearGradient(0, 0, 0, h * 0.68);
    skyGrad.addColorStop(0, '#070b1a');
    skyGrad.addColorStop(0.55, '#1d1138');
    skyGrad.addColorStop(1, '#7c2d6e');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, w, h);

    // Twinkling starfield
    for (let i = 0; i < 36; i++) {
      const sx = ((i * 97 + elapsed * (4 + (i % 3) * 3)) % (w + 16)) - 8;
      const sy = (i * 43) % (h * 0.56);
      const alpha = 0.35 + 0.55 * Math.abs(Math.sin(elapsed * 2.1 + i));
      ctx.fillStyle = `rgba(224,242,254,${alpha.toFixed(2)})`;
      ctx.fillRect(sx, sy, i % 4 === 0 ? 2.5 : 1.5, i % 4 === 0 ? 2.5 : 1.5);
    }

    // Twin neon sunset & planet ring
    const sunY = h * 0.48 + Math.sin(elapsed * 0.45) * 6;
    const sunGrad = ctx.createLinearGradient(0, sunY - 46, 0, sunY + 46);
    sunGrad.addColorStop(0, '#fde047');
    sunGrad.addColorStop(0.5, '#fb7185');
    sunGrad.addColorStop(1, '#c026d3');
    ctx.fillStyle = sunGrad;
    ctx.beginPath();
    ctx.arc(w * 0.5, sunY, 46, 0, Math.PI * 2);
    ctx.fill();

    // Horizon grid ground
    const horizonY = h * 0.62;
    ctx.fillStyle = '#090d1a';
    ctx.fillRect(0, horizonY, w, h - horizonY);

    ctx.strokeStyle = 'rgba(56, 189, 248, 0.58)';
    ctx.lineWidth = 1.4;
    for (let i = -7; i <= 7; i++) {
      ctx.beginPath();
      ctx.moveTo(w * 0.5 + i * 18, horizonY);
      ctx.lineTo(w * 0.5 + i * 74, h);
      ctx.stroke();
    }
    const scroll = (elapsed * 0.7) % 1;
    for (let r = 0; r < 6; r++) {
      const f = Math.pow((r + scroll) / 6, 1.85);
      const gy = horizonY + f * (h - horizonY);
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.lineTo(w, gy);
      ctx.stroke();
    }

    // Flying hero starship silhouette across frame
    const shipX = w * 0.5 + Math.sin(elapsed * 0.9) * 110;
    const shipY = h * 0.44 + Math.cos(elapsed * 1.4) * 14;
    ctx.save();
    ctx.translate(shipX, shipY);
    ctx.rotate(Math.sin(elapsed * 0.9) * 0.12);
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.moveTo(0, -10);
    ctx.lineTo(28, 7);
    ctx.lineTo(8, 10);
    ctx.lineTo(-8, 10);
    ctx.lineTo(-28, 7);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(-7, 8, 5, 4);
    ctx.fillRect(2, 8, 5, 4);
    ctx.restore();

    // Film overlay & playback progress bar
    ctx.fillStyle = 'rgba(6, 10, 18, 0.68)';
    ctx.fillRect(0, h - 36, w, 36);
    ctx.fillStyle = '#f8fafc';
    ctx.font = '600 13px "Exo 2", sans-serif';
    ctx.fillText(active ? '▶ ФИЛЬМ · ЗВЁЗДНЫЙ ГОРИЗОНТ' : '❚❚ ЗВЁЗДНЫЙ ГОРИЗОНТ', 14, h - 14);

    const progress = ((elapsed * 0.04) % 1);
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(265, h - 21, 196, 6);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(265, h - 21, 196 * progress, 6);

    this.texture.needsUpdate = true;
  }

  public dispose(): void {
    this.texture.dispose();
  }
}
