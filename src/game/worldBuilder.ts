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

export type LandmarkKind = 'lighthouse' | 'bridge' | 'windmill' | 'cabin';

export interface LandmarkInstance {
  kind: LandmarkKind;
  group: THREE.Group;
  rotor?: THREE.Object3D;
  glowMat?: THREE.MeshStandardMaterial;
}

export function createLandmark(kind: LandmarkKind): LandmarkInstance {
  const group = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x8e8982, roughness: 0.92, metalness: 0.04 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xebe6dc, roughness: 0.72, metalness: 0.05 });
  const redMat = new THREE.MeshStandardMaterial({ color: 0xba483a, roughness: 0.62, metalness: 0.08 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x6e4b34, roughness: 0.88, metalness: 0.02 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x3b4950, roughness: 0.8, metalness: 0.12 });
  const glowMat = new THREE.MeshStandardMaterial({
    color: 0xffe4a1,
    emissive: new THREE.Color(0xffc864),
    emissiveIntensity: 0.25,
    roughness: 0.3,
  });

  if (kind === 'lighthouse') {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 4.4, 2.2, 10), stoneMat);
    base.position.y = 1.1;
    group.add(base);
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 2.6, 17, 12), whiteMat);
    tower.position.y = 10.6;
    group.add(tower);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(1.88, 2.15, 4.2, 12), redMat);
    band.position.y = 11.4;
    group.add(band);
    const lamp = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.25, 2.1, 10), glowMat);
    lamp.position.y = 20.0;
    group.add(lamp);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(1.75, 2.8, 10), redMat);
    cap.position.y = 22.4;
    group.add(cap);
    return { kind, group, glowMat };
  }

  if (kind === 'windmill') {
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 3.0, 14, 10), whiteMat);
    tower.position.y = 7.0;
    group.add(tower);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(1.85, 2.4, 10), woodMat);
    roof.position.y = 15.1;
    group.add(roof);
    const rotor = new THREE.Group();
    rotor.position.set(0, 13.0, 1.85);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.55, 8), woodMat);
    hub.rotation.x = Math.PI / 2;
    rotor.add(hub);
    for (let i = 0; i < 4; i++) {
      const arm = new THREE.Group();
      arm.rotation.z = (i * Math.PI) / 2;
      const spar = new THREE.Mesh(new THREE.BoxGeometry(0.26, 7.6, 0.16), woodMat);
      spar.position.y = 3.8;
      arm.add(spar);
      const sail = new THREE.Mesh(new THREE.BoxGeometry(1.35, 6.2, 0.06), whiteMat);
      sail.position.set(0.68, 4.3, 0.08);
      arm.add(sail);
      rotor.add(arm);
    }
    group.add(rotor);
    return { kind, group, rotor };
  }

  if (kind === 'bridge') {
    // Distant scenic arched stone aqueduct silhouette
    for (let i = -2; i <= 2; i++) {
      const pier = new THREE.Mesh(new THREE.BoxGeometry(2.2, 10.5, 2.8), stoneMat);
      pier.position.set(i * 9.0, 5.25, 0);
      group.add(pier);
      if (i < 2) {
        const arch = new THREE.Mesh(new THREE.TorusGeometry(4.5, 1.1, 6, 12, Math.PI), stoneMat);
        arch.position.set(i * 9.0 + 4.5, 7.2, 0);
        group.add(arch);
      }
    }
    const deck = new THREE.Mesh(new THREE.BoxGeometry(40, 1.8, 3.2), stoneMat);
    deck.position.y = 11.4;
    group.add(deck);
    return { kind, group };
  }

  // Alpine cabin with cozy glowing windows
  const body = new THREE.Mesh(new THREE.BoxGeometry(7.2, 4.2, 5.4), woodMat);
  body.position.y = 2.1;
  group.add(body);
  const roofL = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.45, 3.9), roofMat);
  roofL.position.set(0, 5.15, 1.45);
  roofL.rotation.x = 0.52;
  group.add(roofL);
  const roofR = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.45, 3.9), roofMat);
  roofR.position.set(0, 5.15, -1.45);
  roofR.rotation.x = -0.52;
  group.add(roofR);
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.9, 3.2, 0.9), stoneMat);
  chimney.position.set(2.2, 6.2, -0.8);
  group.add(chimney);
  for (const wx of [-1.8, 1.8]) {
    const win = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 1.05), glowMat);
    win.position.set(wx, 2.35, 2.72);
    group.add(win);
  }
  return { kind, group, glowMat };
}

export interface TunnelInstance {
  group: THREE.Group;
  lightMats: THREE.MeshBasicMaterial[];
  length: number;
}

export function createTunnelSegment(roadHalfWidth: number, length = 76): TunnelInstance {
  const group = new THREE.Group();
  const radius = roadHalfWidth + 2.6;
  const shellGeo = new THREE.CylinderGeometry(radius, radius, length, 20, 1, true, 0, Math.PI);
  shellGeo.rotateZ(Math.PI / 2);
  shellGeo.rotateY(Math.PI / 2);
  const shellMat = new THREE.MeshStandardMaterial({
    color: 0x3b3d40,
    roughness: 0.9,
    metalness: 0.08,
    side: THREE.DoubleSide,
  });
  const shell = new THREE.Mesh(shellGeo, shellMat);
  shell.position.y = 0.0;
  group.add(shell);

  // Thick stone entry & exit arch portals
  const portalMat = new THREE.MeshStandardMaterial({ color: 0x5d5b57, roughness: 0.88, metalness: 0.06 });
  for (const zSign of [-1, 1]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(radius + 0.35, 0.85, 8, 20, Math.PI), portalMat);
    ring.position.set(0, 0, zSign * (length * 0.5));
    group.add(ring);
  }

  // Warm overhead amber tunnel strip lights
  const lightMats: THREE.MeshBasicMaterial[] = [];
  const lampCount = 7;
  for (let i = 0; i < lampCount; i++) {
    const z = -length * 0.42 + (i / (lampCount - 1)) * (length * 0.84);
    const lMat = new THREE.MeshBasicMaterial({ color: 0xffd280, toneMapped: false });
    const strip = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.14, 2.2), lMat);
    strip.position.set(0, radius - 0.35, z);
    group.add(strip);
    lightMats.push(lMat);
  }

  return { group, lightMats, length };
}

export function createOverheadSign(roadHalfWidth: number): {
  group: THREE.Group;
  updateLabel: (title: string, subtitle: string) => void;
} {
  const group = new THREE.Group();
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x626b70, roughness: 0.55, metalness: 0.65 });
  const span = roadHalfWidth * 2 + 2.8;

  for (const side of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 6.6, 8), steelMat);
    post.position.set(side * (span * 0.5), 3.3, 0);
    group.add(post);
  }
  const truss = new THREE.Mesh(new THREE.BoxGeometry(span + 0.4, 0.32, 0.32), steelMat);
  truss.position.set(0, 6.2, 0);
  group.add(truss);

  let canvas: HTMLCanvasElement | null = null;
  let ctx: CanvasRenderingContext2D | null = null;
  let tex: THREE.CanvasTexture | null = null;
  if (typeof document !== 'undefined') {
    canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 128;
    ctx = canvas.getContext('2d');
    tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  const boardMat = new THREE.MeshStandardMaterial({
    map: tex ?? undefined,
    color: 0xffffff,
    roughness: 0.48,
    metalness: 0.12,
  });
  const board = new THREE.Mesh(new THREE.BoxGeometry(6.8, 1.55, 0.18), boardMat);
  board.position.set(0, 5.75, 0.14);
  group.add(board);

  const updateLabel = (title: string, subtitle: string) => {
    if (!ctx || !tex || !canvas) return;
    ctx.fillStyle = '#144234';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = '#e9f0ec';
    ctx.lineWidth = 6;
    ctx.strokeRect(8, 8, canvas.width - 16, canvas.height - 16);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#f4f7f5';
    ctx.font = '700 40px "Chakra Petch", sans-serif';
    ctx.fillText(title.toUpperCase(), canvas.width * 0.5, 48);
    ctx.fillStyle = '#b9dcd0';
    ctx.font = '600 24px "JetBrains Mono", monospace';
    ctx.fillText(subtitle.toUpperCase(), canvas.width * 0.5, 90);
    tex.needsUpdate = true;
  };
  updateLabel('HORIZON PASS', 'NEXT SECTOR');

  return { group, updateLabel };
}

export function createStreetLampParts(): {
  poleGeo: THREE.BufferGeometry;
  bulbGeo: THREE.BufferGeometry;
} {
  const stem = new THREE.CylinderGeometry(0.065, 0.11, 5.4, 6);
  stem.translate(0, 2.7, 0);
  const arm = new THREE.BoxGeometry(1.45, 0.1, 0.1);
  arm.translate(0.66, 5.38, 0);
  const head = new THREE.BoxGeometry(0.46, 0.14, 0.28);
  head.translate(1.26, 5.26, 0);

  const bulbGeo = new THREE.SphereGeometry(0.16, 8, 6);
  bulbGeo.translate(1.26, 5.14, 0);
  return { poleGeo: mergeNormalized([stem, arm, head]), bulbGeo };
}

export function createBirdGeometry(): THREE.BufferGeometry {
  const lw = new THREE.BoxGeometry(0.9, 0.05, 0.24);
  lw.rotateZ(0.28);
  lw.translate(-0.4, 0.12, 0);
  const rw = new THREE.BoxGeometry(0.9, 0.05, 0.24);
  rw.rotateZ(-0.28);
  rw.translate(0.4, 0.12, 0);
  return mergeNormalized([lw, rw]);
}
