import * as THREE from 'three';

export type SurfaceTextureKind =
  | 'scales'
  | 'armor'
  | 'fur'
  | 'runeCloth'
  | 'crystal'
  | 'pharaohGold';

export type HoloRenderModeId = 'solid_vision_hd' | 'museum_pbr' | 'holo_wireframe';

export interface HoloRenderModeSpec {
  id: HoloRenderModeId;
  label: string;
  shortDesc: string;
  rimScale: number;
  scanStrength: number;
  wireframe: boolean;
  metalnessBoost: number;
}

export const HOLO_RENDER_MODES: Record<HoloRenderModeId, HoloRenderModeSpec> = {
  solid_vision_hd: {
    id: 'solid_vision_hd',
    label: 'Solid-Vision HD',
    shortDesc: 'PBR sculpté + aura Fresnel & veines énergétiques KaibaCorp',
    rimScale: 1.0,
    scanStrength: 1.0,
    wireframe: false,
    metalnessBoost: 0,
  },
  museum_pbr: {
    id: 'museum_pbr',
    label: 'Statue Musée PBR',
    shortDesc: 'Rendu figurine collector pur sans lignes de balayage',
    rimScale: 0.22,
    scanStrength: 0.0,
    wireframe: false,
    metalnessBoost: 0.08,
  },
  holo_wireframe: {
    id: 'holo_wireframe',
    label: 'Maillage Holo',
    shortDesc: 'Inspection topologique 3D Solid-Vision haute densité',
    rimScale: 1.45,
    scanStrength: 1.2,
    wireframe: true,
    metalnessBoost: 0,
  },
};

export interface SolidVisionUniforms {
  uHoloTime: { value: number };
  uHoloRimColor: { value: THREE.Color };
  uHoloRimIntensity: { value: number };
  uHoloGlitch: { value: number };
  uHoloCharge: { value: number };
  uHoloHoverGrid: { value: number };
  uHoloDeathCrack: { value: number };
  uHoloScanStrength?: { value: number };
}

export interface PbrSurfaceProfile {
  kind: SurfaceTextureKind;
  clearcoat: number;
  clearcoatRoughness: number;
  iridescence: number;
  iridescenceIOR: number;
  sheen: number;
  sheenRoughness: number;
  anisotropy: number;
  normalScale: number;
  envMapIntensity: number;
}

export function getPbrSurfaceProfile(kind: SurfaceTextureKind): PbrSurfaceProfile {
  switch (kind) {
    case 'scales':
      return {
        kind,
        clearcoat: 0.72,
        clearcoatRoughness: 0.18,
        iridescence: 0.42,
        iridescenceIOR: 1.42,
        sheen: 0.0,
        sheenRoughness: 0.5,
        anisotropy: 0.0,
        normalScale: 1.35,
        envMapIntensity: 1.35,
      };
    case 'pharaohGold':
      return {
        kind,
        clearcoat: 0.64,
        clearcoatRoughness: 0.14,
        iridescence: 0.18,
        iridescenceIOR: 1.5,
        sheen: 0.0,
        sheenRoughness: 0.4,
        anisotropy: 0.75,
        normalScale: 1.15,
        envMapIntensity: 1.65,
      };
    case 'armor':
      return {
        kind,
        clearcoat: 0.58,
        clearcoatRoughness: 0.2,
        iridescence: 0.14,
        iridescenceIOR: 1.38,
        sheen: 0.0,
        sheenRoughness: 0.4,
        anisotropy: 0.62,
        normalScale: 1.2,
        envMapIntensity: 1.48,
      };
    case 'crystal':
      return {
        kind,
        clearcoat: 1.0,
        clearcoatRoughness: 0.06,
        iridescence: 0.78,
        iridescenceIOR: 1.68,
        sheen: 0.0,
        sheenRoughness: 0.2,
        anisotropy: 0.0,
        normalScale: 1.05,
        envMapIntensity: 1.85,
      };
    case 'runeCloth':
      return {
        kind,
        clearcoat: 0.05,
        clearcoatRoughness: 0.7,
        iridescence: 0.08,
        iridescenceIOR: 1.25,
        sheen: 0.72,
        sheenRoughness: 0.48,
        anisotropy: 0.0,
        normalScale: 1.0,
        envMapIntensity: 0.92,
      };
    case 'fur':
      return {
        kind,
        clearcoat: 0.0,
        clearcoatRoughness: 0.9,
        iridescence: 0.0,
        iridescenceIOR: 1.2,
        sheen: 0.85,
        sheenRoughness: 0.62,
        anisotropy: 0.0,
        normalScale: 1.3,
        envMapIntensity: 0.78,
      };
  }
}

export interface TaperedTubeOptions {
  /** Elliptical horizontal width factor (>1 makes flatter armor/neck cross-sections) */
  widthScale?: number;
  /** Elliptical vertical height factor */
  heightScale?: number;
  /** Raised dorsal keel ridge amplitude along the top edge (0..0.45) */
  dorsalRidge?: number;
  /** Optional smooth belly bulge mid-curve (0..0.35) */
  midBulge?: number;
  /** Cap start and end cleanly */
  capEnds?: boolean;
}

/**
 * Pure mathematical high-craft procedural Tapered Tube BufferGeometry along any 3D CatmullRomCurve3.
 * Replaces uniform sausage cylinders with organically tapering dragon necks, coiled serpent bodies,
 * sweeping curved horns, spiked tails, wing spars, and curved wizard hats with optional dorsal crests!
 */
export function createTaperedTubeGeometry(
  curve: THREE.Curve<THREE.Vector3>,
  tubularSegments: number,
  radiusStart: number,
  radiusEnd: number,
  radialSegments = 10,
  opts: TaperedTubeOptions = {}
): THREE.BufferGeometry {
  const segsT = Math.max(4, Math.floor(tubularSegments));
  const segsR = Math.max(5, Math.floor(radialSegments));
  const widthScale = opts.widthScale ?? 1.0;
  const heightScale = opts.heightScale ?? 1.0;
  const dorsalRidge = opts.dorsalRidge ?? 0.0;
  const midBulge = opts.midBulge ?? 0.0;

  const frames = curve.computeFrenetFrames(segsT, false);
  const ringVerts = segsR + 1;
  const totalVerts = (segsT + 1) * ringVerts + (opts.capEnds ? 2 : 0);

  const positions = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);
  const indices: number[] = [];

  const pt = new THREE.Vector3();
  const v = new THREE.Vector3();

  for (let i = 0; i <= segsT; i++) {
    const u = i / segsT;
    curve.getPointAt(u, pt);
    const N = frames.normals[i];
    const B = frames.binormals[i];

    // Smooth anatomical taper + optional mid-muscle bulge
    const baseR = radiusStart + (radiusEnd - radiusStart) * Math.pow(u, 0.92);
    const r = Math.max(0.004, baseR * (1 + Math.sin(u * Math.PI) * midBulge));

    for (let j = 0; j <= segsR; j++) {
      const vFrac = j / segsR;
      const theta = vFrac * Math.PI * 2;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);

      // Sharp raised dorsal ridge along theta ~ PI/2 when requested
      const ridgeFactor =
        dorsalRidge > 0 ? 1 + dorsalRidge * Math.pow(Math.max(0, sinT), 6) : 1;

      const rx = r * widthScale * cosT;
      const ry = r * heightScale * sinT * ridgeFactor;

      v.copy(pt)
        .addScaledVector(N, rx)
        .addScaledVector(B, ry);

      const idx = i * ringVerts + j;
      positions[idx * 3] = v.x;
      positions[idx * 3 + 1] = v.y;
      positions[idx * 3 + 2] = v.z;

      uvs[idx * 2] = vFrac;
      uvs[idx * 2 + 1] = u * 2.5;
    }
  }

  for (let i = 0; i < segsT; i++) {
    for (let j = 0; j < segsR; j++) {
      const a = i * ringVerts + j;
      const b = (i + 1) * ringVerts + j;
      const c = (i + 1) * ringVerts + (j + 1);
      const d = i * ringVerts + (j + 1);
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  if (opts.capEnds) {
    const startCenterIdx = (segsT + 1) * ringVerts;
    const endCenterIdx = startCenterIdx + 1;
    const pStart = curve.getPointAt(0);
    const pEnd = curve.getPointAt(1);
    positions[startCenterIdx * 3] = pStart.x;
    positions[startCenterIdx * 3 + 1] = pStart.y;
    positions[startCenterIdx * 3 + 2] = pStart.z;
    uvs[startCenterIdx * 2] = 0.5;
    uvs[startCenterIdx * 2 + 1] = 0;

    positions[endCenterIdx * 3] = pEnd.x;
    positions[endCenterIdx * 3 + 1] = pEnd.y;
    positions[endCenterIdx * 3 + 2] = pEnd.z;
    uvs[endCenterIdx * 2] = 0.5;
    uvs[endCenterIdx * 2 + 1] = 1;

    const lastRingStart = segsT * ringVerts;
    for (let j = 0; j < segsR; j++) {
      indices.push(startCenterIdx, j + 1, j);
      indices.push(endCenterIdx, lastRingStart + j, lastRingStart + j + 1);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

/**
 * Creates a sculpted, beveled 3D feather plume geometry with central quill shaft and tapered aerodynamic vane.
 */
export function createSculptedFeatherGeometry(length: number, width: number): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.quadraticCurveTo(width * 0.55, length * 0.28, width * 0.42, length * 0.72);
  shape.quadraticCurveTo(width * 0.18, length * 0.94, 0, length);
  shape.quadraticCurveTo(-width * 0.18, length * 0.94, -width * 0.42, length * 0.72);
  shape.quadraticCurveTo(-width * 0.55, length * 0.28, 0, 0);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.014, width * 0.12),
    bevelEnabled: true,
    bevelThickness: Math.max(0.006, width * 0.06),
    bevelSize: Math.max(0.006, width * 0.05),
    bevelSegments: 2,
    curveSegments: 8,
  });
  geo.translate(0, 0, -Math.max(0.007, width * 0.06));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates a sculpted beveled armor/blade plate from 2D contour points centered on Z.
 */
export function createBeveledPlateGeometry(
  pts: Array<[number, number]>,
  depth = 0.05,
  bevel = 0.016
): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  pts.forEach(([x, y], idx) => {
    if (idx === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  });
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments: 8,
  });
  geo.translate(0, 0, -depth * 0.5);
  geo.computeVertexNormals();
  return geo;
}

interface CachedSurfaceMaps {
  albedoAo: THREE.CanvasTexture;
  normal: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
}

let cachedSurfaceMapBank: Record<SurfaceTextureKind, CachedSurfaceMaps> | null = null;
let cachedClockDialTexture: THREE.CanvasTexture | null = null;

/**
 * Converts a 2D grayscale height canvas into a crisp Sobel tangent-space Normal Map canvas!
 */
function buildSobelNormalCanvas(heightCanvas: HTMLCanvasElement, strength = 2.8): HTMLCanvasElement {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const hCtx = heightCanvas.getContext('2d')!;
  const src = hCtx.getImageData(0, 0, w, h).data;

  const nCanvas = document.createElement('canvas');
  nCanvas.width = w;
  nCanvas.height = h;
  const nCtx = nCanvas.getContext('2d')!;
  const dstImg = nCtx.createImageData(w, h);
  const dst = dstImg.data;

  const sample = (x: number, y: number): number => {
    const wx = ((x % w) + w) % w;
    const wy = ((y % h) + h) % h;
    return src[(wy * w + wx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);

      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const dz = 1.0;
      const invLen = 1 / Math.hypot(dx, dy, dz);

      const outIdx = (y * w + x) * 4;
      dst[outIdx] = Math.round((-dx * invLen * 0.5 + 0.5) * 255);
      dst[outIdx + 1] = Math.round((-dy * invLen * 0.5 + 0.5) * 255);
      dst[outIdx + 2] = Math.round((dz * invLen * 0.5 + 0.5) * 255);
      dst[outIdx + 3] = 255;
    }
  }
  nCtx.putImageData(dstImg, 0, 0);
  return nCanvas;
}

/**
 * Generates a bright, micro-AO cavity tint map (range ~0.78..1.0 so it enhances relief crevices
 * without ever darkening or washing out base material albedo).
 */
function buildCavityAlbedoCanvas(heightCanvas: HTMLCanvasElement, minBright = 0.78): HTMLCanvasElement {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const hCtx = heightCanvas.getContext('2d')!;
  const src = hCtx.getImageData(0, 0, w, h).data;

  const cCanvas = document.createElement('canvas');
  cCanvas.width = w;
  cCanvas.height = h;
  const cCtx = cCanvas.getContext('2d')!;
  const dstImg = cCtx.createImageData(w, h);
  const dst = dstImg.data;

  for (let i = 0; i < src.length; i += 4) {
    const h01 = src[i] / 255;
    const shade = Math.round((minBright + (1 - minBright) * Math.pow(h01, 0.75)) * 255);
    dst[i] = shade;
    dst[i + 1] = shade;
    dst[i + 2] = shade;
    dst[i + 3] = 255;
  }
  cCtx.putImageData(dstImg, 0, 0);
  return cCanvas;
}

/**
 * Generates and caches AAAAA 512px procedural PBR texture sets (Sobel Normal + Roughness + Micro-AO)
 * for dragon scales, brushed pharaoh gold, engraved armor, dense fur, arcane rune silk, and crystal facets.
 * Safe in headless Node (returns null when document is unavailable).
 */
export function getProceduralHoloTextures(kind: SurfaceTextureKind): CachedSurfaceMaps | null {
  if (typeof document === 'undefined') return null;
  if (!cachedSurfaceMapBank) {
    const buildMapTriplet = (
      draw: (hCtx: CanvasRenderingContext2D, rCtx: CanvasRenderingContext2D, size: number) => void,
      repeat = 2,
      normalStrength = 2.6,
      cavityMin = 0.8
    ): CachedSurfaceMaps => {
      const size = 256; // Fast Sobel normal generation with crisp repeat tiling & high anisotropy
      const hCanvas = document.createElement('canvas');
      hCanvas.width = size;
      hCanvas.height = size;
      const hCtx = hCanvas.getContext('2d', { willReadFrequently: true })!;

      const rCanvas = document.createElement('canvas');
      rCanvas.width = size;
      rCanvas.height = size;
      const rCtx = rCanvas.getContext('2d')!;

      draw(hCtx, rCtx, size);

      const nCanvas = buildSobelNormalCanvas(hCanvas, normalStrength);
      const aCanvas = buildCavityAlbedoCanvas(hCanvas, cavityMin);

      const setupTex = (canvas: HTMLCanvasElement, isColor: boolean) => {
        const tex = new THREE.CanvasTexture(canvas);
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.RepeatWrapping;
        tex.repeat.set(repeat, repeat);
        tex.anisotropy = 4;
        if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
        return tex;
      };

      return {
        albedoAo: setupTex(aCanvas, true),
        normal: setupTex(nCanvas, false),
        roughness: setupTex(rCanvas, false),
      };
    };

    cachedSurfaceMapBank = {
      // 1. Overlapping armored dragon scales with raised dorsal keel ridges & specular lip
      scales: buildMapTriplet(
        (hCtx, rCtx, s) => {
          hCtx.fillStyle = '#1d1d1d';
          hCtx.fillRect(0, 0, s, s);
          rCtx.fillStyle = '#a8a8a8';
          rCtx.fillRect(0, 0, s, s);
          const step = 32;
          for (let row = -1; row <= s / step + 3; row++) {
            for (let col = -1; col <= s / step + 1; col++) {
              const cx = col * step + (row % 2 === 0 ? 0 : step * 0.5);
              const cy = row * (step * 0.68);
              const g = hCtx.createRadialGradient(cx, cy - 4, 1, cx, cy + 2, step * 0.58);
              g.addColorStop(0, '#ffffff');
              g.addColorStop(0.52, '#b6b6b6');
              g.addColorStop(0.82, '#4a4a4a');
              g.addColorStop(1, '#121212');
              hCtx.fillStyle = g;
              hCtx.beginPath();
              hCtx.moveTo(cx, cy - step * 0.52);
              hCtx.quadraticCurveTo(cx + step * 0.52, cy - step * 0.1, cx, cy + step * 0.55);
              hCtx.quadraticCurveTo(cx - step * 0.52, cy - step * 0.1, cx, cy - step * 0.52);
              hCtx.closePath();
              hCtx.fill();

              // Crisp central dragon scale keel spine
              hCtx.strokeStyle = 'rgba(255,255,255,0.72)';
              hCtx.lineWidth = 1.6;
              hCtx.beginPath();
              hCtx.moveTo(cx, cy - step * 0.36);
              hCtx.lineTo(cx, cy + step * 0.38);
              hCtx.stroke();

              // Glossy center, rougher recessed overlap
              rCtx.fillStyle = '#404040';
              rCtx.beginPath();
              rCtx.ellipse(cx, cy, step * 0.28, step * 0.34, 0, 0, Math.PI * 2);
              rCtx.fill();
            }
          }
        },
        3,
        3.1,
        0.78
      ),

      // 2. Brushed Pharaoh Gold with engraved Egyptian cartouche lines & filigree bevels
      pharaohGold: buildMapTriplet(
        (hCtx, rCtx, s) => {
          hCtx.fillStyle = '#b4b4b4';
          hCtx.fillRect(0, 0, s, s);
          rCtx.fillStyle = '#383838';
          rCtx.fillRect(0, 0, s, s);
          // Micro directional brushed gold grain
          for (let i = 0; i < 128; i++) {
            const y = (i / 128) * s;
            hCtx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.09)';
            hCtx.fillRect(0, y, s, 1);
          }
          // Recessed Egyptian geometric chevrons & filigree border
          hCtx.strokeStyle = '#242424';
          hCtx.lineWidth = 3;
          hCtx.strokeRect(8, 8, s - 16, s - 16);
          for (let k = 0; k < 4; k++) {
            const y = 32 + k * 64;
            hCtx.beginPath();
            hCtx.moveTo(0, y);
            hCtx.lineTo(s * 0.25, y - 16);
            hCtx.lineTo(s * 0.5, y);
            hCtx.lineTo(s * 0.75, y - 16);
            hCtx.lineTo(s, y);
            hCtx.stroke();
          }
          // Raised gold inner bevel highlight
          hCtx.strokeStyle = '#f2f2f2';
          hCtx.lineWidth = 1.5;
          hCtx.strokeRect(12, 12, s - 24, s - 24);
          rCtx.strokeStyle = '#9a9a9a';
          rCtx.lineWidth = 3;
          rCtx.strokeRect(8, 8, s - 16, s - 16);
        },
        2,
        2.5,
        0.84
      ),

      // 3. Machined KaibaCorp / Paladin Titanium Armor Panels + Hex Rivets
      armor: buildMapTriplet(
        (hCtx, rCtx, s) => {
          hCtx.fillStyle = '#a4a4a4';
          hCtx.fillRect(0, 0, s, s);
          rCtx.fillStyle = '#4a4a4a';
          rCtx.fillRect(0, 0, s, s);
          for (let i = 0; i < 128; i++) {
            const y = (i / 128) * s;
            hCtx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.07)';
            hCtx.fillRect(0, y, s, 1);
          }
          // Chamfered plate seams
          hCtx.strokeStyle = '#181818';
          hCtx.lineWidth = 3;
          hCtx.strokeRect(6, 6, s - 12, s - 12);
          hCtx.beginPath();
          hCtx.moveTo(0, s * 0.5);
          hCtx.lineTo(s, s * 0.5);
          hCtx.moveTo(s * 0.5, 0);
          hCtx.lineTo(s * 0.5, s);
          hCtx.stroke();
          // Raised corner rivets
          const rivets = [
            [20, 20],
            [s - 20, 20],
            [20, s - 20],
            [s - 20, s - 20],
            [s * 0.5 - 16, s * 0.5 - 16],
            [s * 0.5 + 16, s * 0.5 + 16],
          ];
          for (const [rx, ry] of rivets) {
            hCtx.fillStyle = '#f5f5f5';
            hCtx.beginPath();
            hCtx.arc(rx, ry, 4.5, 0, Math.PI * 2);
            hCtx.fill();
          }
          rCtx.strokeStyle = '#b4b4b4';
          rCtx.lineWidth = 3;
          rCtx.strokeRect(6, 6, s - 12, s - 12);
        },
        2,
        2.8,
        0.82
      ),

      // 4. Layered Plush Fur Tufts (Kuriboh & Primal Beasts)
      fur: buildMapTriplet(
        (hCtx, rCtx, s) => {
          hCtx.fillStyle = '#484848';
          hCtx.fillRect(0, 0, s, s);
          rCtx.fillStyle = '#dadada';
          rCtx.fillRect(0, 0, s, s);
          for (let i = 0; i < 480; i++) {
            const x = (i * 41) % s;
            const y = (i * 73) % s;
            const len = 10 + (i % 14);
            hCtx.strokeStyle = i % 3 === 0 ? '#ededed' : i % 2 === 0 ? '#a8a8a8' : '#646464';
            hCtx.lineWidth = 1.6;
            hCtx.beginPath();
            hCtx.moveTo(x, y);
            hCtx.quadraticCurveTo(x + ((i % 7) - 3), y + len * 0.5, x + ((i % 5) - 2), y + len);
            hCtx.stroke();
          }
        },
        3,
        2.9,
        0.74
      ),

      // 5. Woven Arcane Spellcaster Silk + Concentric Magic Sigils
      runeCloth: buildMapTriplet(
        (hCtx, rCtx, s) => {
          hCtx.fillStyle = '#6c6c6c';
          hCtx.fillRect(0, 0, s, s);
          rCtx.fillStyle = '#bcbcbc';
          rCtx.fillRect(0, 0, s, s);
          hCtx.strokeStyle = '#929292';
          hCtx.lineWidth = 1;
          for (let i = 0; i < s; i += 6) {
            hCtx.beginPath();
            hCtx.moveTo(i, 0);
            hCtx.lineTo(i, s);
            hCtx.moveTo(0, i);
            hCtx.lineTo(s, i);
            hCtx.stroke();
          }
          // Embossed metallic-thread arcane circle & star
          hCtx.strokeStyle = '#f2f2f2';
          hCtx.lineWidth = 2.4;
          hCtx.beginPath();
          hCtx.arc(s * 0.5, s * 0.5, s * 0.36, 0, Math.PI * 2);
          hCtx.stroke();
          hCtx.beginPath();
          hCtx.arc(s * 0.5, s * 0.5, s * 0.24, 0, Math.PI * 2);
          hCtx.stroke();
          rCtx.strokeStyle = '#363636';
          rCtx.lineWidth = 3;
          rCtx.beginPath();
          rCtx.arc(s * 0.5, s * 0.5, s * 0.36, 0, Math.PI * 2);
          rCtx.stroke();
        },
        2,
        2.3,
        0.82
      ),

      // 6. Full-Canvas Seamless Faceted Crystal & Energy Veins (fixes prior 1/4 canvas bug!)
      crystal: buildMapTriplet(
        (hCtx, rCtx, s) => {
          hCtx.fillStyle = '#808080';
          hCtx.fillRect(0, 0, s, s);
          rCtx.fillStyle = '#242424';
          rCtx.fillRect(0, 0, s, s);
          const facets: Array<[number, number, number, number, number, number, string]> = [
            [0, 0, s * 0.5, s * 0.34, s * 0.25, s * 0.62, '#e2e2e2'],
            [s * 0.5, s * 0.34, s, 0, s * 0.82, s * 0.58, '#5a5a5a'],
            [s * 0.25, s * 0.62, s * 0.5, s * 0.34, s * 0.82, s * 0.58, '#c8c8c8'],
            [0, s, s * 0.25, s * 0.62, s * 0.56, s, '#484848'],
            [s * 0.56, s, s * 0.82, s * 0.58, s, s, '#d8d8d8'],
            [s * 0.25, s * 0.62, s * 0.82, s * 0.58, s * 0.56, s, '#9c9c9c'],
            [0, 0, s * 0.25, s * 0.62, 0, s, '#6c6c6c'],
            [s, 0, s, s, s * 0.82, s * 0.58, '#b4b4b4'],
          ];
          for (const [x1, y1, x2, y2, x3, y3, col] of facets) {
            hCtx.fillStyle = col;
            hCtx.beginPath();
            hCtx.moveTo(x1, y1);
            hCtx.lineTo(x2, y2);
            hCtx.lineTo(x3, y3);
            hCtx.closePath();
            hCtx.fill();
            hCtx.strokeStyle = '#ffffff';
            hCtx.lineWidth = 1.4;
            hCtx.stroke();
          }
          rCtx.strokeStyle = '#606060';
          rCtx.lineWidth = 2;
          for (const [x1, y1, x2, y2, x3, y3] of facets) {
            rCtx.beginPath();
            rCtx.moveTo(x1, y1);
            rCtx.lineTo(x2, y2);
            rCtx.lineTo(x3, y3);
            rCtx.closePath();
            rCtx.stroke();
          }
        },
        2,
        2.6,
        0.88
      ),
    };
  }
  return cachedSurfaceMapBank[kind];
}

/**
 * Procedural Roman-Numeral Collector Clock Dial texture for Magicien du Temps!
 */
export function getClockDialTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  if (cachedClockDialTexture) return cachedClockDialTexture;

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;

  const bg = ctx.createRadialGradient(cx, cy, 12, cx, cy, 122);
  bg.addColorStop(0, '#fffdf5');
  bg.addColorStop(0.76, '#f6ebd2');
  bg.addColorStop(1, '#d4b882');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  // Outer brass chapter ring
  ctx.strokeStyle = '#78350f';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(cx, cy, 112, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#b45309';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, 84, 0, Math.PI * 2);
  ctx.stroke();

  // 12 Roman numerals & minute ticks
  const numerals = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
  ctx.fillStyle = '#1e293b';
  ctx.font = 'bold 16px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
    const nx = cx + Math.cos(a) * 97;
    const ny = cy + Math.sin(a) * 97;
    ctx.fillText(numerals[i], nx, ny);
  }
  for (let m = 0; m < 60; m++) {
    const a = (m / 60) * Math.PI * 2;
    const rIn = m % 5 === 0 ? 108 : 112;
    ctx.strokeStyle = m % 5 === 0 ? '#92400e' : '#b45309';
    ctx.lineWidth = m % 5 === 0 ? 2.2 : 1;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * rIn, cy + Math.sin(a) * rIn);
    ctx.lineTo(cx + Math.cos(a) * 118, cy + Math.sin(a) * 118);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  cachedClockDialTexture = tex;
  return tex;
}

/**
 * Creates an AAAAA Solid-Vision PBR Material with Sobel normal maps, micro-AO cavity maps,
 * calibrated roughness, iridescent dragon sheen, anisotropic brushed gold, and dual-band Fresnel GLSL shader!
 */
export function createSolidVisionPbrMaterial(
  colorHex: string,
  uniforms: SolidVisionUniforms,
  opts: {
    metalness?: number;
    roughness?: number;
    emissive?: string;
    emissiveIntensity?: number;
    transparent?: boolean;
    opacity?: number;
    side?: THREE.Side;
    depthWrite?: boolean;
    surfaceKind?: SurfaceTextureKind;
    bumpScale?: number;
    customMap?: THREE.Texture | null;
  } = {}
): THREE.MeshPhysicalMaterial {
  const kind = opts.surfaceKind ?? 'armor';
  const maps = opts.surfaceKind ? getProceduralHoloTextures(kind) : null;
  const profile = getPbrSurfaceProfile(kind);

  if (!uniforms.uHoloScanStrength) {
    uniforms.uHoloScanStrength = { value: 1.0 };
  }

  const mat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(colorHex),
    map: opts.customMap ?? maps?.albedoAo ?? null,
    metalness: opts.metalness ?? 0.48,
    roughness: opts.roughness ?? 0.32,
    clearcoat: profile.clearcoat,
    clearcoatRoughness: profile.clearcoatRoughness,
    iridescence: profile.iridescence,
    iridescenceIOR: profile.iridescenceIOR,
    sheen: profile.sheen,
    sheenRoughness: profile.sheenRoughness,
    sheenColor: new THREE.Color(colorHex).lerp(new THREE.Color('#ffffff'), 0.4),
    anisotropy: profile.anisotropy,
    envMapIntensity: profile.envMapIntensity,
    emissive: new THREE.Color(opts.emissive ?? colorHex),
    emissiveIntensity: opts.emissiveIntensity ?? 0.06,
    transparent: opts.transparent ?? false,
    opacity: opts.opacity ?? 1.0,
    side: opts.side ?? THREE.FrontSide,
    depthWrite: opts.depthWrite ?? !(opts.transparent ?? false),
    normalMap: maps?.normal ?? null,
    normalScale: maps ? new THREE.Vector2(profile.normalScale, profile.normalScale) : new THREE.Vector2(1, 1),
    roughnessMap: maps?.roughness ?? null,
  });

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uHoloTime = uniforms.uHoloTime;
    shader.uniforms.uHoloRimColor = uniforms.uHoloRimColor;
    shader.uniforms.uHoloRimIntensity = uniforms.uHoloRimIntensity;
    shader.uniforms.uHoloGlitch = uniforms.uHoloGlitch;
    shader.uniforms.uHoloCharge = uniforms.uHoloCharge;
    shader.uniforms.uHoloHoverGrid = uniforms.uHoloHoverGrid;
    shader.uniforms.uHoloDeathCrack = uniforms.uHoloDeathCrack;
    shader.uniforms.uHoloScanStrength = uniforms.uHoloScanStrength!;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uHoloTime;
        uniform float uHoloGlitch;
        varying vec3 vHoloWorldPos;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        if (uHoloGlitch > 0.01) {
          float gSlice = sin(transformed.y * 32.0 + uHoloTime * 28.0) * step(0.55, fract(uHoloTime * 4.5));
          transformed.x += gSlice * 0.095 * uHoloGlitch;
        }`
      )
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        vHoloWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uHoloTime;
        uniform vec3 uHoloRimColor;
        uniform float uHoloRimIntensity;
        uniform float uHoloGlitch;
        uniform float uHoloCharge;
        uniform float uHoloHoverGrid;
        uniform float uHoloDeathCrack;
        uniform float uHoloScanStrength;
        varying vec3 vHoloWorldPos;`
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        float holoNdv = clamp(abs(dot(normalize(normal), normalize(vViewPosition))), 0.0, 1.0);
        // Sculpted dual-band rim: sharp anime contour + soft volumetric studio rim
        float holoFresnel = pow(1.0 - holoNdv, 3.0) + smoothstep(0.72, 0.94, 1.0 - holoNdv) * 0.34;
        float holoScan = mix(1.0, 0.94 + 0.06 * sin(vHoloWorldPos.y * 82.0 - uHoloTime * 8.2), uHoloScanStrength);
        float holoSweep = smoothstep(0.94, 1.0, sin(vHoloWorldPos.y * 4.2 - uHoloTime * 2.5)) * uHoloScanStrength;
        // Subtle ascending plasma energy veins when charged or hovered
        float vein = smoothstep(0.92, 1.0, sin(vHoloWorldPos.x * 18.0 + sin(vHoloWorldPos.y * 9.0 - uHoloTime * 3.0)) * cos(vHoloWorldPos.z * 18.0)) * (0.14 + uHoloCharge * 0.55);
        // Crisp Solid-Vision hex/diagonal lattice on hover or inspect
        float g1 = abs(fract((vHoloWorldPos.x + vHoloWorldPos.z) * 7.5 + vHoloWorldPos.y * 5.2) - 0.5);
        float g2 = abs(fract((vHoloWorldPos.x - vHoloWorldPos.z) * 7.5 - vHoloWorldPos.y * 5.2) - 0.5);
        float hoverGridLine = (1.0 - smoothstep(0.0, 0.052, min(g1, g2))) * uHoloHoverGrid;
        // Luminous incandescent fracture cracks during KO_FALL before shattering
        float crackWave = abs(sin(vHoloWorldPos.x * 16.0 + sin(vHoloWorldPos.y * 12.0)) * cos(vHoloWorldPos.z * 16.0 - vHoloWorldPos.y * 9.0));
        float deathCrack = (1.0 - smoothstep(0.0, 0.11 + uHoloDeathCrack * 0.14, crackWave)) * uHoloDeathCrack;
        vec3 holoRimCol = mix(uHoloRimColor, vec3(1.0, 0.24, 0.36), clamp(uHoloGlitch * 0.85, 0.0, 0.85));
        float chargeBoost = 1.0 + uHoloCharge * 0.82;
        totalEmissiveRadiance += holoRimCol * (holoFresnel * uHoloRimIntensity * 0.42 * chargeBoost + holoSweep * (0.12 + uHoloCharge * 0.18) + vein * 0.28 + hoverGridLine * 0.4 + uHoloGlitch * 0.38);
        totalEmissiveRadiance += vec3(1.0, 0.86, 0.48) * (deathCrack * 2.2);
        diffuseColor.rgb *= holoScan;`
      );
  };
  mat.customProgramCacheKey = () => `solid_vision_aaaaa_pbr_v6_${opts.surfaceKind ?? 'plain'}`;
  return mat;
}
