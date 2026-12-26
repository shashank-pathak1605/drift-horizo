import * as THREE from 'three';
import { TerrainPropKind } from './types';

export interface BiomePropMeshes {
  trunkGeo: THREE.BufferGeometry;
  canopyGeo: THREE.BufferGeometry;
  trunkColor: number;
  canopyScaleY: number;
  canopyOffsetY: number;
  hasTrunk: boolean;
}

/**
 * Safely merges multiple BufferGeometries into a single non-indexed BufferGeometry
 * with guaranteed position, normal, and uv attributes (zero attribute mismatch warnings).
 */
function mergeNormalized(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  let totalVerts = 0;
  const nonIndexed = parts.map((raw) => {
    const g = raw.index ? raw.toNonIndexed() : raw.clone();
    if (!g.getAttribute('normal')) g.computeVertexNormals();
    const pos = g.getAttribute('position');
    totalVerts += pos.count;
    raw.dispose();
    return g;
  });

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);

  let offset = 0;
  for (const g of nonIndexed) {
    const pos = g.getAttribute('position');
    const nrm = g.getAttribute('normal');
    const uv = g.getAttribute('uv');
    const count = pos.count;

    positions.set(pos.array as Float32Array, offset * 3);
    normals.set(nrm.array as Float32Array, offset * 3);
    if (uv) {
      uvs.set(uv.array as Float32Array, offset * 2);
    }
    offset += count;
    g.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  merged.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  return merged;
}

/**
 * Generates lush, multi-part composite bottom-center geometries for each of our 16 terrains.
 * Richer multi-tier pines, clustered deciduous crowns, splayed palm fronds, multi-arm cacti,
 * and stepped mesas give the 3D world unmistakable depth and organic silhouettes.
 */
export function getBiomePropDefinition(kind: TerrainPropKind): BiomePropMeshes {
  switch (kind) {
    case 'pine':
    case 'snowpine': {
      const trunk = new THREE.CylinderGeometry(0.14, 0.28, 2.5, 7);
      trunk.translate(0, 1.25, 0);
      const flare = new THREE.CylinderGeometry(0.24, 0.42, 0.55, 7);
      flare.translate(0, 0.27, 0);

      const c1 = new THREE.ConeGeometry(1.75, 2.25, 8);
      c1.translate(0, 2.4, 0);
      const c2 = new THREE.ConeGeometry(1.38, 2.15, 8);
      c2.rotateY(0.4);
      c2.translate(0, 3.65, 0);
      const c3 = new THREE.ConeGeometry(0.95, 1.9, 7);
      c3.rotateY(0.8);
      c3.translate(0, 4.85, 0);
      const c4 = new THREE.ConeGeometry(0.52, 1.25, 7);
      c4.translate(0, 5.8, 0);

      return {
        trunkGeo: mergeNormalized([trunk, flare]),
        canopyGeo: mergeNormalized([c1, c2, c3, c4]),
        trunkColor: 0x543e2f,
        canopyScaleY: 1.0,
        canopyOffsetY: 0,
        hasTrunk: true,
      };
    }

    case 'sakura':
    case 'maple':
    case 'oak': {
      const mainTrunk = new THREE.CylinderGeometry(0.2, 0.34, 2.55, 7);
      mainTrunk.translate(0, 1.27, 0);
      const branchL = new THREE.CylinderGeometry(0.09, 0.16, 1.35, 6);
      branchL.rotateZ(0.62);
      branchL.translate(-0.46, 2.38, 0.12);
      const branchR = new THREE.CylinderGeometry(0.08, 0.14, 1.2, 6);
      branchR.rotateZ(-0.56);
      branchR.rotateX(0.32);
      branchR.translate(0.42, 2.42, -0.22);

      const p1 = new THREE.DodecahedronGeometry(1.35, 1);
      p1.scale(1.18, 0.86, 1.08);
      p1.translate(0, 3.45, 0);
      const p2 = new THREE.DodecahedronGeometry(1.02, 1);
      p2.scale(1.12, 0.8, 1.0);
      p2.translate(-0.92, 3.12, 0.25);
      const p3 = new THREE.DodecahedronGeometry(0.96, 1);
      p3.scale(1.08, 0.82, 1.05);
      p3.translate(0.84, 3.22, -0.35);
      const p4 = new THREE.DodecahedronGeometry(0.86, 1);
      p4.scale(1.05, 0.78, 1.05);
      p4.translate(0.18, 4.18, 0.22);

      return {
        trunkGeo: mergeNormalized([mainTrunk, branchL, branchR]),
        canopyGeo: mergeNormalized([p1, p2, p3, p4]),
        trunkColor: 0x5c4434,
        canopyScaleY: 1.0,
        canopyOffsetY: 0,
        hasTrunk: true,
      };
    }

    case 'birch': {
      const t1 = new THREE.CylinderGeometry(0.11, 0.17, 3.7, 6);
      t1.translate(-0.18, 1.85, 0);
      const t2 = new THREE.CylinderGeometry(0.09, 0.14, 3.1, 6);
      t2.rotateZ(-0.08);
      t2.translate(0.28, 1.55, 0.14);

      const c1 = new THREE.IcosahedronGeometry(1.12, 1);
      c1.scale(0.88, 1.25, 0.88);
      c1.translate(-0.18, 4.25, 0);
      const c2 = new THREE.IcosahedronGeometry(0.92, 1);
      c2.scale(0.86, 1.15, 0.86);
      c2.translate(0.38, 3.55, 0.18);
      const c3 = new THREE.IcosahedronGeometry(0.75, 1);
      c3.translate(-0.05, 5.15, -0.12);

      return {
        trunkGeo: mergeNormalized([t1, t2]),
        canopyGeo: mergeNormalized([c1, c2, c3]),
        trunkColor: 0xe4dfd5,
        canopyScaleY: 1.0,
        canopyOffsetY: 0,
        hasTrunk: true,
      };
    }

    case 'palm': {
      // Gently curved segmented trunk
      const seg1 = new THREE.CylinderGeometry(0.2, 0.26, 1.65, 7);
      seg1.rotateZ(-0.06);
      seg1.translate(0.05, 0.82, 0);
      const seg2 = new THREE.CylinderGeometry(0.16, 0.21, 1.65, 7);
      seg2.rotateZ(-0.16);
      seg2.translate(0.22, 2.32, 0);
      const seg3 = new THREE.CylinderGeometry(0.13, 0.17, 1.5, 7);
      seg3.rotateZ(-0.24);
      seg3.translate(0.5, 3.72, 0);

      // 6 arched radiating palm fronds
      const fronds: THREE.BufferGeometry[] = [];
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2;
        const f = new THREE.BoxGeometry(0.42, 0.08, 2.15);
        f.translate(0, 0, 1.0);
        f.rotateX(0.36 + (i % 2) * 0.14);
        f.rotateY(ang);
        f.translate(0.68, 4.38, 0);
        fronds.push(f);
      }
      const crown = new THREE.DodecahedronGeometry(0.38, 0);
      crown.translate(0.68, 4.36, 0);
      fronds.push(crown);

      return {
        trunkGeo: mergeNormalized([seg1, seg2, seg3]),
        canopyGeo: mergeNormalized(fronds),
        trunkColor: 0x846648,
        canopyScaleY: 1.0,
        canopyOffsetY: 0,
        hasTrunk: true,
      };
    }

    case 'bamboo': {
      const stalks: THREE.BufferGeometry[] = [];
      const crowns: THREE.BufferGeometry[] = [];
      const offsets: [number, number, number, number][] = [
        [0, 0, 5.4, 0.03],
        [-0.32, 0.24, 4.6, -0.05],
        [0.34, -0.18, 4.9, 0.06],
        [0.12, 0.36, 4.1, -0.04],
      ];
      for (const [ox, oz, h, tilt] of offsets) {
        const s = new THREE.CylinderGeometry(0.085, 0.115, h, 6);
        s.rotateZ(tilt);
        s.translate(ox, h * 0.5, oz);
        stalks.push(s);

        const c = new THREE.DodecahedronGeometry(0.72, 1);
        c.scale(1.18, 0.72, 1.05);
        c.translate(ox - tilt * h * 0.45, h - 0.1, oz);
        crowns.push(c);
      }
      return {
        trunkGeo: mergeNormalized(stalks),
        canopyGeo: mergeNormalized(crowns),
        trunkColor: 0x568247,
        canopyScaleY: 1.0,
        canopyOffsetY: 0,
        hasTrunk: true,
      };
    }

    case 'acacia': {
      const trunk = new THREE.CylinderGeometry(0.16, 0.28, 2.9, 6);
      trunk.rotateZ(0.06);
      trunk.translate(0, 1.45, 0);
      const b1 = new THREE.CylinderGeometry(0.08, 0.13, 1.5, 6);
      b1.rotateZ(0.72);
      b1.translate(-0.58, 2.95, 0);
      const b2 = new THREE.CylinderGeometry(0.08, 0.13, 1.4, 6);
      b2.rotateZ(-0.68);
      b2.translate(0.55, 2.9, 0.18);

      const top1 = new THREE.CylinderGeometry(2.35, 1.65, 0.58, 8);
      top1.translate(0, 3.55, 0);
      const top2 = new THREE.CylinderGeometry(1.55, 1.15, 0.46, 7);
      top2.translate(-1.15, 3.25, 0.35);
      const top3 = new THREE.CylinderGeometry(1.42, 1.05, 0.44, 7);
      top3.translate(1.12, 3.3, -0.3);

      return {
        trunkGeo: mergeNormalized([trunk, b1, b2]),
        canopyGeo: mergeNormalized([top1, top2, top3]),
        trunkColor: 0x6b4931,
        canopyScaleY: 1.0,
        canopyOffsetY: 0,
        hasTrunk: true,
      };
    }

    case 'cactus': {
      const body = new THREE.CapsuleGeometry(0.28, 2.25, 5, 8);
      body.translate(0, 1.38, 0);
      const armRH = new THREE.CapsuleGeometry(0.16, 0.55, 4, 7);
      armRH.rotateZ(Math.PI / 2);
      armRH.translate(0.45, 1.52, 0);
      const armRV = new THREE.CapsuleGeometry(0.16, 0.72, 4, 7);
      armRV.translate(0.72, 1.98, 0);

      const armLH = new THREE.CapsuleGeometry(0.15, 0.5, 4, 7);
      armLH.rotateZ(Math.PI / 2);
      armLH.translate(-0.42, 1.25, 0);
      const armLV = new THREE.CapsuleGeometry(0.15, 0.62, 4, 7);
      armLV.translate(-0.67, 1.68, 0);

      const flower = new THREE.DodecahedronGeometry(0.22, 0);
      flower.translate(0, 2.75, 0);

      return {
        trunkGeo: mergeNormalized([body, armRH, armRV, armLH, armLV]),
        canopyGeo: flower,
        trunkColor: 0x4b7a4d,
        canopyScaleY: 1.0,
        canopyOffsetY: 0,
        hasTrunk: true,
      };
    }

    case 'canyonrock': {
      const m1 = new THREE.CylinderGeometry(1.18, 1.78, 2.4, 7);
      m1.translate(0, 1.15, 0);
      const m2 = new THREE.CylinderGeometry(0.88, 1.12, 1.55, 7);
      m2.translate(0.18, 2.75, -0.1);
      const cap1 = new THREE.CylinderGeometry(0.96, 0.85, 0.65, 7);
      cap1.translate(0.18, 3.68, -0.1);
      const cap2 = new THREE.DodecahedronGeometry(0.75, 0);
      cap2.scale(1.3, 0.65, 1.1);
      cap2.translate(-0.85, 1.15, 0.65);

      return {
        trunkGeo: mergeNormalized([m1, m2]),
        canopyGeo: mergeNormalized([cap1, cap2]),
        trunkColor: 0x994930,
        canopyScaleY: 1.0,
        canopyOffsetY: 0,
        hasTrunk: true,
      };
    }

    case 'basalt': {
      const b1 = new THREE.CylinderGeometry(0.45, 0.56, 3.9, 6);
      b1.translate(0, 1.9, 0);
      const b2 = new THREE.CylinderGeometry(0.36, 0.44, 2.75, 6);
      b2.translate(0.62, 1.32, 0.28);
      const b3 = new THREE.CylinderGeometry(0.32, 0.4, 2.15, 6);
      b3.translate(-0.56, 1.02, -0.22);

      const s1 = new THREE.CylinderGeometry(0.48, 0.48, 0.3, 6);
      s1.translate(0, 3.85, 0);
      const s2 = new THREE.CylinderGeometry(0.38, 0.38, 0.28, 6);
      s2.translate(0.62, 2.72, 0.28);

      return {
        trunkGeo: mergeNormalized([b1, b2, b3]),
        canopyGeo: mergeNormalized([s1, s2]),
        trunkColor: 0x323338,
        canopyScaleY: 1.0,
        canopyOffsetY: 0,
        hasTrunk: true,
      };
    }

    case 'lavender': {
      const bush1 = new THREE.DodecahedronGeometry(0.58, 1);
      bush1.scale(1.65, 0.52, 1.15);
      bush1.translate(0, 0.26, 0);
      const b2 = new THREE.DodecahedronGeometry(0.45, 1);
      b2.scale(1.2, 0.5, 1.1);
      b2.translate(0.62, 0.24, 0.28);

      const f1 = new THREE.DodecahedronGeometry(0.54, 1);
      f1.scale(1.3, 0.68, 1.12);
      f1.translate(-0.1, 0.56, 0);
      const f2 = new THREE.DodecahedronGeometry(0.44, 1);
      f2.scale(1.15, 0.64, 1.05);
      f2.translate(0.56, 0.52, 0.24);

      return {
        trunkGeo: mergeNormalized([bush1, b2]),
        canopyGeo: mergeNormalized([f1, f2]),
        trunkColor: 0x4c6e46,
        canopyScaleY: 1.0,
        canopyOffsetY: 0,
        hasTrunk: true,
      };
    }

    case 'terrace': {
      const t1 = new THREE.CylinderGeometry(1.45, 1.65, 0.85, 8);
      t1.translate(0, 0.4, 0);
      const t2 = new THREE.CylinderGeometry(1.08, 1.28, 0.85, 8);
      t2.translate(0.12, 1.15, 0.08);
      const t3 = new THREE.CylinderGeometry(0.75, 0.92, 0.72, 8);
      t3.translate(0.18, 1.85, 0.14);
      const c1 = new THREE.DodecahedronGeometry(0.62, 1);
      c1.scale(1.25, 0.6, 1.25);
      c1.translate(0.18, 2.3, 0.14);

      return {
        trunkGeo: mergeNormalized([t1, t2, t3]),
        canopyGeo: c1,
        trunkColor: 0x4f823d,
        canopyScaleY: 1.0,
        canopyOffsetY: 0,
        hasTrunk: true,
      };
    }

    case 'coral': {
      const base = new THREE.DodecahedronGeometry(0.72, 1);
      base.scale(1.3, 0.85, 0.95);
      base.translate(0, 0.48, 0);
      const arch = new THREE.DodecahedronGeometry(0.52, 1);
      arch.translate(0.52, 0.92, 0.18);
      const top = new THREE.DodecahedronGeometry(0.42, 0);
      top.translate(-0.36, 1.05, -0.18);

      return {
        trunkGeo: mergeNormalized([base]),
        canopyGeo: mergeNormalized([arch, top]),
        trunkColor: 0xd47d6c,
        canopyScaleY: 1.0,
        canopyOffsetY: 0,
        hasTrunk: true,
      };
    }

    case 'rock':
    default: {
      const r1 = new THREE.DodecahedronGeometry(1.05, 1);
      r1.scale(1.28, 0.8, 1.05);
      r1.translate(0, 0.56, 0);
      const r2 = new THREE.DodecahedronGeometry(0.66, 0);
      r2.scale(1.1, 0.78, 1.0);
      r2.translate(0.75, 0.36, 0.4);
      const r3 = new THREE.DodecahedronGeometry(0.52, 0);
      r3.translate(-0.62, 0.32, -0.28);

      return {
        trunkGeo: mergeNormalized([r1, r2]),
        canopyGeo: r3,
        trunkColor: 0x6a7072,
        canopyScaleY: 1.0,
        canopyOffsetY: 0,
        hasTrunk: true,
      };
    }
  }
}

/**
 * Generates a clustered roadside secondary shrub/grass tuft geometry for verges,
 * adding crisp low-level parallax & grounding detail next to the road ribbon.
 */
export function getRoadsideFloraGeometry(): THREE.BufferGeometry {
  const b1 = new THREE.DodecahedronGeometry(0.46, 0);
  b1.scale(1.3, 0.72, 1.15);
  b1.translate(0, 0.28, 0);
  const b2 = new THREE.DodecahedronGeometry(0.32, 0);
  b2.scale(1.2, 0.65, 1.05);
  b2.translate(0.38, 0.2, 0.2);
  const b3 = new THREE.DodecahedronGeometry(0.28, 0);
  b3.scale(1.15, 0.7, 1.1);
  b3.translate(-0.32, 0.18, -0.16);
  return mergeNormalized([b1, b2, b3]);
}

/**
 * Generates a beveled roadside guidepost silhouette with angled cap.
 */
export function createGuidepostGeometry(): THREE.BufferGeometry {
  const post = new THREE.BoxGeometry(0.16, 0.94, 0.12);
  post.translate(0, 0.47, 0);
  const cap = new THREE.BoxGeometry(0.19, 0.14, 0.15);
  cap.rotateX(0.22);
  cap.translate(0, 0.94, 0);
  return mergeNormalized([post, cap]);
}

export function createFinishGantry(bannerTexture: THREE.CanvasTexture, roadHalfWidth: number): THREE.Group {
  const group = new THREE.Group();
  const pillarMat = new THREE.MeshStandardMaterial({ color: 0xf2ede2, roughness: 0.5, metalness: 0.15 });
  const accentMat = new THREE.MeshStandardMaterial({ color: 0xe07a3f, roughness: 0.4, metalness: 0.25 });
  const bannerMat = new THREE.MeshStandardMaterial({ map: bannerTexture, roughness: 0.65, metalness: 0.05 });

  const span = roadHalfWidth * 2 + 1.8;
  for (const side of [-1, 1]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.55, 6.2, 0.55), pillarMat);
    pillar.position.set(side * (span * 0.5), 3.1, 0);
    pillar.castShadow = true;
    group.add(pillar);

    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.35, 0.75), accentMat);
    cap.position.set(side * (span * 0.5), 6.25, 0);
    group.add(cap);
  }

  const crossbar = new THREE.Mesh(new THREE.BoxGeometry(span + 0.8, 1.45, 0.38), bannerMat);
  crossbar.position.set(0, 5.45, 0);
  crossbar.castShadow = true;
  group.add(crossbar);

  return group;
}
