import * as THREE from 'three';
import { TerrainLandmarkKind } from './types';

export interface TerrainLandmarkRig {
  kind: TerrainLandmarkKind;
  group: THREE.Group;
  glowMat?: THREE.MeshStandardMaterial;
  beamGroup?: THREE.Group;
  beamMat?: THREE.ShaderMaterial;
  spinAxis?: THREE.Object3D;
  spinAxisType?: 'x' | 'y' | 'z';
  gondola?: THREE.Object3D;
  boat?: THREE.Object3D;
  blinkMat?: THREE.MeshBasicMaterial;
  smokePuffs?: THREE.Mesh[];
  straddlesRoad?: boolean;
}

function std(color: number, roughness = 0.85, metalness = 0.08): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}

function addSmokePuffs(
  group: THREE.Group,
  x: number,
  y: number,
  z: number,
  color: number,
  count = 4,
): THREE.Mesh[] {
  const puffs: THREE.Mesh[] = [];
  const mat = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
  });
  for (let i = 0; i < count; i++) {
    const p = new THREE.Mesh(new THREE.SphereGeometry(0.65 + i * 0.22, 8, 6), mat.clone());
    p.position.set(x, y + i * 1.4, z);
    p.userData = { baseY: y, baseX: x, baseZ: z, offset: i / count };
    group.add(p);
    puffs.push(p);
  }
  return puffs;
}

export function createTerrainLandmark(kind: TerrainLandmarkKind, roadHalfWidth = 5.4): TerrainLandmarkRig {
  const group = new THREE.Group();
  const glowMat = new THREE.MeshStandardMaterial({
    color: 0xffe4ad,
    emissive: new THREE.Color(0xffb454),
    emissiveIntensity: 0.2,
    roughness: 0.35,
  });
  const rig: TerrainLandmarkRig = { kind, group, glowMat };

  switch (kind) {
    case 'cable-car': {
      // Alpine timber cable-car lift tower + moving gondola on angled cable
      const steel = std(0x4b565e, 0.52, 0.6);
      const wood = std(0x7c5338);
      for (const side of [-1, 1]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.42, 16, 6), steel);
        leg.position.set(side * 1.4, 8, 0);
        leg.rotation.z = side * 0.08;
        group.add(leg);
      }
      const arm = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.5, 0.6), steel);
      arm.position.set(0, 15.6, 0);
      group.add(arm);
      const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 26, 4), steel);
      cable.rotation.z = Math.PI / 2 - 0.14;
      cable.position.set(0, 15.2, 0.9);
      group.add(cable);
      const gondola = new THREE.Group();
      const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.8, 2.0, 2.2), std(0xc94f3a, 0.48, 0.15));
      cabin.position.y = -2.2;
      gondola.add(cabin);
      const win = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.72, 1.8), glowMat);
      win.position.y = -1.95;
      gondola.add(win);
      const hanger = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.6, 4), steel);
      hanger.position.y = -0.7;
      gondola.add(hanger);
      gondola.position.set(0, 15.2, 0.9);
      group.add(gondola);
      rig.gondola = gondola;

      // Cozy alpine chalet hut beside tower
      const hut = new THREE.Mesh(new THREE.BoxGeometry(4.8, 3.2, 4.2), wood);
      hut.position.set(-6.5, 1.6, 1);
      group.add(hut);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(4.3, 2.4, 4), std(0x473830));
      roof.position.set(-6.5, 4.4, 1);
      roof.rotation.y = Math.PI / 4;
      group.add(roof);
      rig.smokePuffs = addSmokePuffs(group, -5.2, 5.2, 1.2, 0xe8ecee, 4);
      break;
    }

    case 'lookout-tower': {
      // Forest fire lookout tower on tall stilts + ranger cabin
      const timber = std(0x6e4f36);
      const darkWood = std(0x443225);
      for (const sx of [-1.8, 1.8]) {
        for (const sz of [-1.8, 1.8]) {
          const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 12.5, 6), timber);
          leg.position.set(sx, 6.2, sz);
          leg.rotation.z = sx > 0 ? 0.06 : -0.06;
          leg.rotation.x = sz > 0 ? -0.06 : 0.06;
          group.add(leg);
        }
      }
      const deck = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.4, 5.6), darkWood);
      deck.position.y = 12.2;
      group.add(deck);
      const cab = new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.8, 4.2), std(0xe5dfd0));
      cab.position.y = 13.8;
      group.add(cab);
      const glassBand = new THREE.Mesh(new THREE.BoxGeometry(4.32, 1.0, 4.32), glowMat);
      glassBand.position.y = 14.1;
      group.add(glassBand);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(3.8, 1.9, 4), std(0x3a5440));
      roof.position.y = 16.2;
      roof.rotation.y = Math.PI / 4;
      group.add(roof);
      rig.smokePuffs = addSmokePuffs(group, 1.2, 16.8, 0.5, 0xdfe4e2, 3);
      break;
    }

    case 'sandstone-arch': {
      // Monumental natural red-rock sandstone arch straddling the road
      rig.straddlesRoad = true;
      const rock = std(0xb35c3b, 0.94, 0.02);
      const rockDark = std(0x8a4127, 0.96, 0.02);
      const archR = roadHalfWidth + 4.8;
      const span = new THREE.Mesh(new THREE.TorusGeometry(archR, 2.35, 8, 16, Math.PI), rock);
      span.position.y = 1.6;
      span.scale.set(1.06, 0.95, 1.85);
      group.add(span);
      for (const side of [-1, 1]) {
        const pillar = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 4.4, 10, 7), rockDark);
        pillar.position.set(side * (archR * 1.02), 3.6, 0);
        group.add(pillar);
        const shelf = new THREE.Mesh(new THREE.BoxGeometry(5.6, 1.8, 6.2), rock);
        shelf.position.set(side * (archR * 1.2), 1.0, 0.5);
        group.add(shelf);
      }
      break;
    }

    case 'desert-citadel': {
      // Stepped adobe desert citadel & caravan lantern tent
      const sand = std(0xcfa16e, 0.92, 0.02);
      const trim = std(0x9e6f40, 0.88, 0.04);
      const base = new THREE.Mesh(new THREE.BoxGeometry(11, 5.2, 8), sand);
      base.position.y = 2.6;
      group.add(base);
      const mid = new THREE.Mesh(new THREE.BoxGeometry(7.2, 4.4, 5.6), sand);
      mid.position.set(0, 7.2, 0);
      group.add(mid);
      const spire = new THREE.Mesh(new THREE.BoxGeometry(3.2, 4.8, 3.2), trim);
      spire.position.set(2.8, 8.8, 0);
      group.add(spire);
      const dome = new THREE.Mesh(new THREE.SphereGeometry(2.0, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), glowMat);
      dome.position.set(2.8, 11.2, 0);
      group.add(dome);
      for (const wx of [-3.2, 0, 3.2]) {
        const win = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.5), glowMat);
        win.position.set(wx, 3.1, 4.05);
        group.add(win);
      }
      break;
    }

    case 'lighthouse': {
      // Striped coastal headland lighthouse with rotating translucent beam cone
      const base = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 3.0, 16, 12), std(0xf2ede2));
      base.position.y = 8;
      group.add(base);
      const stripe1 = new THREE.Mesh(new THREE.CylinderGeometry(2.48, 2.74, 3.6, 12), std(0xc94938));
      stripe1.position.y = 5.4;
      group.add(stripe1);
      const stripe2 = new THREE.Mesh(new THREE.CylinderGeometry(2.24, 2.45, 3.2, 12), std(0xc94938));
      stripe2.position.y = 11.2;
      group.add(stripe2);
      const gallery = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 2.8, 0.5, 12), std(0x28343a));
      gallery.position.y = 16.2;
      group.add(gallery);
      const lantern = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 2.2, 12), glowMat);
      lantern.position.y = 17.5;
      group.add(lantern);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(2.2, 2.6, 12), std(0xc94938));
      cap.position.y = 19.8;
      group.add(cap);

      const beamGroup = new THREE.Group();
      beamGroup.position.set(0, 17.5, 0);
      const beamMat = new THREE.ShaderMaterial({
        uniforms: {
          uColor: { value: new THREE.Color(0xffeeb5) },
          uOpacity: { value: 0.0 },
        },
        vertexShader: `
          varying vec2 vUv;
          varying vec3 vNormalView;
          void main() {
            vUv = uv;
            vNormalView = normalize(normalMatrix * normal);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform vec3 uColor;
          uniform float uOpacity;
          varying vec2 vUv;
          varying vec3 vNormalView;
          void main() {
            float along = smoothstep(0.08, 0.96, vUv.y);
            float softEdge = pow(abs(vNormalView.z), 1.4);
            float alpha = uOpacity * along * along * softEdge;
            gl_FragColor = vec4(uColor, alpha);
          }
        `,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      });
      const coneGeo = new THREE.ConeGeometry(4.8, 32, 16, 1, true);
      coneGeo.translate(0, -16, 0);
      coneGeo.rotateZ(Math.PI / 2);
      const coneA = new THREE.Mesh(coneGeo, beamMat);
      const coneB = coneA.clone();
      coneB.rotation.y = Math.PI;
      beamGroup.add(coneA, coneB);
      beamGroup.visible = false;
      group.add(beamGroup);
      rig.beamGroup = beamGroup;
      rig.beamMat = beamMat;
      break;
    }

    case 'radar-dome': {
      // Polar geodesic radar dome & glowing Arctic research station
      const white = std(0xeef4f8, 0.62, 0.1);
      const red = std(0xc24838, 0.55, 0.12);
      const plinth = new THREE.Mesh(new THREE.CylinderGeometry(3.8, 4.4, 3.8, 12), std(0x4b5a66));
      plinth.position.y = 1.9;
      group.add(plinth);
      const dome = new THREE.Mesh(new THREE.IcosahedronGeometry(3.6, 1), white);
      dome.position.y = 6.2;
      group.add(dome);
      const lodge = new THREE.Mesh(new THREE.BoxGeometry(6.8, 2.8, 3.6), red);
      lodge.position.set(5.4, 1.4, 1.2);
      group.add(lodge);
      const win = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.9, 3.7), glowMat);
      win.position.set(5.4, 1.65, 1.2);
      group.add(win);
      const blinkMat = new THREE.MeshBasicMaterial({ color: 0xff5a4a });
      const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.45, 8, 6), blinkMat);
      beacon.position.y = 10.1;
      group.add(beacon);
      rig.blinkMat = blinkMat;
      break;
    }

    case 'torii-pagoda': {
      // Vermilion torii gate straddling the road + misty side pagoda
      rig.straddlesRoad = true;
      const vermilion = std(0xc93b2f, 0.58, 0.08);
      const dark = std(0x232528, 0.72, 0.1);
      const span = roadHalfWidth + 1.8;
      for (const side of [-1, 1]) {
        const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 10.2, 10), vermilion);
        pillar.position.set(side * span, 5.1, 0);
        group.add(pillar);
        const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.72, 1.1, 10), dark);
        foot.position.set(side * span, 0.55, 0);
        group.add(foot);
      }
      const lowerBar = new THREE.Mesh(new THREE.BoxGeometry(span * 2 + 2.8, 0.65, 0.7), vermilion);
      lowerBar.position.y = 8.4;
      group.add(lowerBar);
      const topBar = new THREE.Mesh(new THREE.BoxGeometry(span * 2 + 4.4, 0.95, 1.15), vermilion);
      topBar.position.y = 10.2;
      group.add(topBar);
      const capBar = new THREE.Mesh(new THREE.BoxGeometry(span * 2 + 5.0, 0.38, 1.35), dark);
      capBar.position.y = 10.8;
      group.add(capBar);
      const plaque = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.4, 0.45), glowMat);
      plaque.position.y = 9.3;
      group.add(plaque);

      // 3-tier pagoda beside gate
      const pagX = span + 8.5;
      for (let t = 0; t < 3; t++) {
        const s = 4.4 - t * 0.9;
        const body = new THREE.Mesh(new THREE.BoxGeometry(s * 0.75, 2.5, s * 0.75), std(0xefe6d5));
        body.position.set(pagX, 1.5 + t * 3.1, -2);
        group.add(body);
        const eave = new THREE.Mesh(new THREE.ConeGeometry(s, 1.25, 4), dark);
        eave.position.set(pagX, 3.1 + t * 3.1, -2);
        eave.rotation.y = Math.PI / 4;
        group.add(eave);
      }
      break;
    }

    case 'covered-bridge': {
      // Autumn red covered timber bridge + harvest barn silo
      const barnRed = std(0x9e3628, 0.78, 0.05);
      const roof = std(0x473c38, 0.85, 0.06);
      const bridgeBody = new THREE.Mesh(new THREE.BoxGeometry(12, 3.4, 4.4), barnRed);
      bridgeBody.position.y = 2.6;
      group.add(bridgeBody);
      const bridgeRoof = new THREE.Mesh(new THREE.ConeGeometry(4.2, 2.6, 4), roof);
      bridgeRoof.position.y = 5.4;
      bridgeRoof.scale.set(2.4, 1.0, 1.0);
      bridgeRoof.rotation.y = Math.PI / 4;
      group.add(bridgeRoof);
      const silo = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 1.8, 9.5, 10), std(0xd9d2c4));
      silo.position.set(7.6, 4.75, -1.6);
      group.add(silo);
      const siloDome = new THREE.Mesh(new THREE.SphereGeometry(1.8, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), std(0x888f94));
      siloDome.position.set(7.6, 9.5, -1.6);
      group.add(siloDome);
      const win = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.1), glowMat);
      win.position.set(-2.6, 2.7, 2.25);
      group.add(win);
      break;
    }

    case 'stone-windmill': {
      // Lavender hills stone windmill with turning timber sails
      const tower = new THREE.Mesh(new THREE.CylinderGeometry(2.0, 3.5, 13.5, 10), std(0xe6dfd1));
      tower.position.y = 6.75;
      group.add(tower);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(2.6, 3.2, 10), std(0x7c533b));
      cap.position.y = 14.9;
      group.add(cap);
      const rotor = new THREE.Group();
      rotor.position.set(0, 12.2, 2.45);
      for (let i = 0; i < 4; i++) {
        const arm = new THREE.Group();
        arm.rotation.z = (i * Math.PI) / 2;
        const spar = new THREE.Mesh(new THREE.BoxGeometry(0.28, 7.6, 0.2), std(0x5d432e));
        spar.position.y = 3.8;
        const sail = new THREE.Mesh(new THREE.BoxGeometry(1.45, 5.4, 0.08), std(0xf5efe0, 0.9, 0));
        sail.position.set(0.68, 4.4, 0.1);
        arm.add(spar, sail);
        rotor.add(arm);
      }
      group.add(rotor);
      const win = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.2), glowMat);
      win.position.set(0, 4.2, 3.18);
      group.add(win);
      rig.spinAxis = rotor;
      rig.spinAxisType = 'z';
      break;
    }

    case 'teahouse-shrine': {
      // Serene bamboo grove curved-eave teahouse with warm glowing paper doors
      const wood = std(0x5e422e);
      const dark = std(0x2f3530);
      const base = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.8, 5.6), std(0x757b70));
      base.position.y = 0.4;
      group.add(base);
      const room = new THREE.Mesh(new THREE.BoxGeometry(5.6, 3.2, 4.4), glowMat);
      room.position.y = 2.4;
      group.add(room);
      const frame = new THREE.Mesh(new THREE.BoxGeometry(5.8, 3.25, 4.6), wood);
      frame.position.y = 2.4;
      frame.scale.set(1.02, 0.14, 1.02);
      group.add(frame);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(5.6, 2.4, 4), dark);
      roof.position.y = 5.2;
      roof.rotation.y = Math.PI / 4;
      group.add(roof);
      const roofTop = new THREE.Mesh(new THREE.ConeGeometry(3.2, 1.8, 4), dark);
      roofTop.position.y = 6.9;
      roofTop.rotation.y = Math.PI / 4;
      group.add(roofTop);
      rig.smokePuffs = addSmokePuffs(group, 1.8, 6.2, 0.8, 0xd8e6da, 3);
      break;
    }

    case 'geothermal-vent': {
      // Volcanic basalt fumarole spires puffing thick thermal steam
      const basalt = std(0x2e2d30, 0.96, 0.04);
      const lavaGlow = new THREE.MeshStandardMaterial({
        color: 0xff6b35,
        emissive: new THREE.Color(0xff4a1c),
        emissiveIntensity: 1.1,
        roughness: 0.6,
      });
      const crater = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 5.8, 5.4, 9), basalt);
      crater.position.y = 2.7;
      group.add(crater);
      const core = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 1.9, 0.4, 9), lavaGlow);
      core.position.y = 5.25;
      group.add(core);
      const spire = new THREE.Mesh(new THREE.ConeGeometry(1.9, 11.2, 6), basalt);
      spire.position.set(5.4, 5.6, -1.2);
      group.add(spire);
      rig.glowMat = lavaGlow;
      rig.smokePuffs = addSmokePuffs(group, 0, 5.8, 0, 0xe8e4e0, 5);
      break;
    }

    case 'castle-keep': {
      // Misty Highlands ruined stone keep & standing stones ring
      const stone = std(0x707578, 0.92, 0.04);
      const keep = new THREE.Mesh(new THREE.BoxGeometry(6.8, 12.5, 6.8), stone);
      keep.position.y = 6.25;
      group.add(keep);
      for (const sx of [-2.4, 0, 2.4]) {
        const merlon = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.4, 6.9), stone);
        merlon.position.set(sx, 13.0, 0);
        group.add(merlon);
      }
      const turret = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.3, 15.2, 8), stone);
      turret.position.set(-4.2, 7.6, -1.2);
      group.add(turret);
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI + 0.3;
        const monolith = new THREE.Mesh(new THREE.BoxGeometry(1.1, 3.6 + (i % 2) * 1.1, 0.7), stone);
        monolith.position.set(Math.cos(a) * 8.2, 1.8, Math.sin(a) * 4.5 + 3);
        monolith.rotation.z = (i % 2 === 0 ? 1 : -1) * 0.08;
        group.add(monolith);
      }
      const slit = new THREE.Mesh(new THREE.PlaneGeometry(0.65, 1.5), glowMat);
      slit.position.set(0, 8.2, 3.45);
      group.add(slit);
      break;
    }

    case 'waterwheel-pavilion': {
      // Emerald rice terrace spinning bamboo waterwheel & stilted pavilion
      const bamboo = std(0x9a8955, 0.85, 0.04);
      const thatch = std(0x8c7046, 0.94, 0.02);
      const pavilion = new THREE.Mesh(new THREE.BoxGeometry(5.6, 2.6, 4.4), bamboo);
      pavilion.position.set(0, 3.2, 0);
      group.add(pavilion);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(4.6, 2.2, 4), thatch);
      roof.position.set(0, 5.6, 0);
      roof.rotation.y = Math.PI / 4;
      group.add(roof);
      for (const sx of [-2.4, 2.4]) {
        for (const sz of [-1.8, 1.8]) {
          const stilt = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 2.2, 6), bamboo);
          stilt.position.set(sx, 1.1, sz);
          group.add(stilt);
        }
      }
      const wheel = new THREE.Group();
      wheel.position.set(-3.6, 3.2, 0.2);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.22, 6, 16), bamboo);
      wheel.add(rim);
      for (let i = 0; i < 8; i++) {
        const paddle = new THREE.Mesh(new THREE.BoxGeometry(0.2, 5.2, 0.6), bamboo);
        paddle.rotation.z = (i * Math.PI) / 4;
        wheel.add(paddle);
      }
      group.add(wheel);
      rig.spinAxis = wheel;
      rig.spinAxisType = 'z';
      break;
    }

    case 'water-tower': {
      // Savanna timber water tower & warm dusk safari lodge
      const timber = std(0x6e4a30);
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 2.8, 3.8, 10), std(0x8e6b4a));
      tank.position.y = 10.6;
      group.add(tank);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(3.2, 2.2, 10), std(0x523b2c));
      cap.position.y = 13.6;
      group.add(cap);
      for (const sx of [-1.8, 1.8]) {
        for (const sz of [-1.8, 1.8]) {
          const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.26, 9.0, 6), timber);
          leg.position.set(sx, 4.5, sz);
          group.add(leg);
        }
      }
      const lodge = new THREE.Mesh(new THREE.BoxGeometry(6.0, 2.8, 4.0), std(0xbc9665));
      lodge.position.set(6.2, 1.4, 0.5);
      group.add(lodge);
      const win = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 0.9), glowMat);
      win.position.set(6.2, 1.7, 2.55);
      group.add(win);
      break;
    }

    case 'nordic-boathouse': {
      // Birch lakefront red Nordic boathouse, wooden jetty & drifting sailboat
      const red = std(0xa83830, 0.8, 0.05);
      const wood = std(0x8e7255);
      const cabin = new THREE.Mesh(new THREE.BoxGeometry(5.6, 3.6, 4.6), red);
      cabin.position.y = 1.8;
      group.add(cabin);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(4.4, 2.2, 4), std(0x2d3238));
      roof.position.y = 4.6;
      roof.rotation.y = Math.PI / 4;
      group.add(roof);
      const jetty = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.28, 7.6), wood);
      jetty.position.set(0, 0.35, 6.0);
      group.add(jetty);
      const win = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.2), glowMat);
      win.position.set(0, 1.9, 2.35);
      group.add(win);

      const boat = new THREE.Group();
      const hull = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.55, 3.4), std(0xf2ede2));
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 3.8, 6), wood);
      mast.position.y = 2.0;
      const sail = new THREE.Mesh(new THREE.ConeGeometry(1.1, 3.1, 3), std(0xf9f5ed));
      sail.position.set(0, 2.1, -0.35);
      sail.scale.set(0.2, 1, 1);
      boat.add(hull, mast, sail);
      boat.position.set(-5.8, 0.45, 5.2);
      group.add(boat);
      rig.boat = boat;
      break;
    }

    case 'overwater-bungalow': {
      // Coral causeway thatched overwater bungalow & blinking channel buoy
      const thatch = std(0xc9a96d, 0.92, 0.02);
      const wood = std(0x7c5a3e);
      const deck = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.35, 5.8), wood);
      deck.position.y = 1.6;
      group.add(deck);
      const hut = new THREE.Mesh(new THREE.BoxGeometry(4.6, 2.8, 4.2), std(0xefe6d4));
      hut.position.y = 3.1;
      group.add(hut);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(4.6, 2.8, 4), thatch);
      roof.position.y = 5.8;
      roof.rotation.y = Math.PI / 4;
      group.add(roof);
      const win = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.1), glowMat);
      win.position.set(0, 3.1, 2.15);
      group.add(win);
      const buoy = new THREE.Mesh(new THREE.ConeGeometry(0.75, 2.8, 8), std(0xd9483b));
      buoy.position.set(-6.4, 1.2, 2.2);
      group.add(buoy);
      const blinkMat = new THREE.MeshBasicMaterial({ color: 0x52ffe0 });
      const light = new THREE.Mesh(new THREE.SphereGeometry(0.38, 8, 6), blinkMat);
      light.position.set(-6.4, 2.8, 2.2);
      group.add(light);
      rig.blinkMat = blinkMat;
      break;
    }
  }

  return rig;
}

export function createHorizonSilhouetteRing(): THREE.Mesh {
  // Ultra-distant layered mountain ridge ring giving depth parallax behind every terrain
  const radialSegs = 64;
  const geo = new THREE.CylinderGeometry(245, 255, 68, radialSegs, 1, true);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    if (y > 0) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const angle = Math.atan2(z, x);
      const ridge =
        Math.sin(angle * 5) * 14 +
        Math.sin(angle * 11 + 1.4) * 9 +
        Math.cos(angle * 19 + 0.7) * 5;
      pos.setY(i, 16 + ridge);
    } else {
      pos.setY(i, -28);
    }
  }
  geo.computeVertexNormals();
  const mat = new THREE.MeshBasicMaterial({
    color: 0x8ea8b8,
    side: THREE.BackSide,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    fog: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  return mesh;
}

export function createDeerSilhouette(): THREE.Group {
  const g = new THREE.Group();
  const fur = std(0x6e4e35, 0.9, 0);
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.48, 1.05), fur);
  body.position.y = 0.85;
  const neck = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.56, 0.24), fur);
  neck.position.set(0, 1.24, -0.45);
  neck.rotation.x = -0.35;
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.22, 0.36), fur);
  head.position.set(0, 1.52, -0.62);
  g.add(body, neck, head);
  for (const sx of [-0.14, 0.14]) {
    for (const sz of [-0.36, 0.36]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.04, 0.72, 5), fur);
      leg.position.set(sx, 0.36, sz);
      g.add(leg);
    }
  }
  return g;
}

export function createSunshaftCone(): THREE.Mesh {
  // Soft radial light plane facing the camera — never clips with hard cone silhouettes
  const geo = new THREE.PlaneGeometry(140, 120);
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(0xffe1a8) },
      uOpacity: { value: 0.0 },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vUv;
      void main() {
        float diag = (vUv.x - 0.52) + (vUv.y - 0.5) * 0.42;
        float shaft = exp(-diag * diag * 26.0);
        float vert = smoothstep(0.0, 0.4, vUv.y) * smoothstep(1.0, 0.55, vUv.y);
        float horiz = smoothstep(0.0, 0.25, vUv.x) * smoothstep(1.0, 0.75, vUv.x);
        gl_FragColor = vec4(uColor, uOpacity * shaft * vert * horiz);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  return mesh;
}

export function createRainCurtain(): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(160, 48);
  const mat = new THREE.MeshBasicMaterial({
    color: 0x8ea4b2,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  return mesh;
}
