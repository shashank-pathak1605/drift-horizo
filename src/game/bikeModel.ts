import * as THREE from 'three';
import { BikeArchetype, BikeColors } from './types';

export interface BikeRig {
  root: THREE.Group;
  tiltPivot: THREE.Group;
  frontFork: THREE.Group;
  frontWheel: THREE.Group;
  rearWheel: THREE.Group;
  scarfSegments: THREE.Mesh[];
  nitroFlames: THREE.Mesh[];
  headlightCone: THREE.Mesh;
  headlightSpot: THREE.SpotLight;
  headlightLensMat: THREE.MeshStandardMaterial;
  taillightMat: THREE.MeshStandardMaterial;
  setFirstPersonMode: (fpv: boolean) => void;
  getCockpitEyeLocal: (target: THREE.Vector3) => THREE.Vector3;
  applyColors: (colors: BikeColors) => void;
  updateAnimation: (params: {
    leanAngle: number;
    steerAngle: number;
    pitchAngle: number;
    speed: number;
    nitroActive: boolean;
    lightsOn: boolean;
    time: number;
    dt: number;
  }) => void;
  dispose: () => void;
}

const ARCHETYPE_TUNING: Record<
  BikeArchetype,
  { tankScale: [number, number, number]; riderForward: number; wheelRadius: number; hasFairing: boolean; exhaustHeight: number }
> = {
  tourer: { tankScale: [0.56, 0.42, 0.92], riderForward: 0.16, wheelRadius: 0.4, hasFairing: true, exhaustHeight: 0.36 },
  scrambler: { tankScale: [0.48, 0.36, 0.84], riderForward: 0.08, wheelRadius: 0.44, hasFairing: false, exhaustHeight: 0.62 },
  caferacer: { tankScale: [0.46, 0.34, 1.02], riderForward: 0.32, wheelRadius: 0.39, hasFairing: false, exhaustHeight: 0.38 },
  superbike: { tankScale: [0.58, 0.4, 1.06], riderForward: 0.42, wheelRadius: 0.39, hasFairing: true, exhaustHeight: 0.48 },
};

export function createBikeRig(
  archetype: BikeArchetype,
  initialColors: BikeColors,
  shadowTexture: THREE.CanvasTexture,
  withRider = true,
): BikeRig {
  const tuning = ARCHETYPE_TUNING[archetype];
  const root = new THREE.Group();
  const tiltPivot = new THREE.Group();
  root.add(tiltPivot);

  // Materials — clear roughness & metalness separation across adjacent parts
  const primaryMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(initialColors.primary),
    roughness: 0.24,
    metalness: 0.35,
    clearcoat: 0.85,
    clearcoatRoughness: 0.12,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(initialColors.accent),
    roughness: 0.35,
    metalness: 0.2,
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(initialColors.rim),
    roughness: 0.22,
    metalness: 0.88,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xd9dde0,
    roughness: 0.18,
    metalness: 0.92,
  });
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x242628,
    roughness: 0.88,
    metalness: 0.05,
  });
  const chassisMat = new THREE.MeshStandardMaterial({
    color: 0x2b3033,
    roughness: 0.56,
    metalness: 0.55,
  });
  const seatMat = new THREE.MeshStandardMaterial({
    color: 0x4b382e,
    roughness: 0.86,
    metalness: 0.02,
  });
  const jacketMat = new THREE.MeshStandardMaterial({
    color: 0x3b4844,
    roughness: 0.8,
    metalness: 0.05,
  });
  const helmetMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(initialColors.helmet),
    roughness: 0.2,
    metalness: 0.15,
    clearcoat: 0.9,
  });
  const visorMat = new THREE.MeshPhysicalMaterial({
    color: 0x161a1d,
    roughness: 0.08,
    metalness: 0.75,
  });
  const windscreenMat = new THREE.MeshPhysicalMaterial({
    color: 0xbfe0f0,
    roughness: 0.08,
    metalness: 0.12,
    transparent: true,
    opacity: 0.14,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const mirrorGlassMat = new THREE.MeshStandardMaterial({
    color: 0xb8ccd8,
    roughness: 0.06,
    metalness: 0.9,
  });
  const gloveMat = new THREE.MeshStandardMaterial({
    color: 0x262423,
    roughness: 0.78,
    metalness: 0.08,
  });
  const scarfMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(initialColors.scarf),
    roughness: 0.92,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });
  const headlightLensMat = new THREE.MeshStandardMaterial({
    color: 0xfff5d6,
    emissive: new THREE.Color(0xffe09c),
    emissiveIntensity: 0.65,
    roughness: 0.15,
    metalness: 0.1,
  });
  const taillightMat = new THREE.MeshStandardMaterial({
    color: 0xd94338,
    emissive: new THREE.Color(0xff4c3b),
    emissiveIntensity: 1.1,
    roughness: 0.25,
    metalness: 0.1,
  });

  // Soft radial contact shadow grounded beneath bike
  const shadowGeo = new THREE.PlaneGeometry(1.7, 3.0);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTexture,
    transparent: true,
    depthWrite: false,
    opacity: 0.58,
  });
  const shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.025;
  root.add(shadowPlane);

  const wr = tuning.wheelRadius;
  const makeWheel = () => {
    const g = new THREE.Group();
    const tire = new THREE.Mesh(new THREE.TorusGeometry(wr, 0.115, 12, 24), tireMat);
    tire.rotation.y = Math.PI / 2;
    tire.castShadow = true;
    g.add(tire);

    const rim = new THREE.Mesh(new THREE.TorusGeometry(wr - 0.11, 0.04, 8, 20), rimMat);
    rim.rotation.y = Math.PI / 2;
    g.add(rim);

    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.22, 12), chromeMat);
    hub.rotation.z = Math.PI / 2;
    g.add(hub);

    const disc = new THREE.Mesh(new THREE.CylinderGeometry(wr * 0.58, wr * 0.58, 0.025, 18), chromeMat);
    disc.rotation.z = Math.PI / 2;
    disc.position.x = 0.095;
    g.add(disc);

    // 5 alloy spokes
    for (let i = 0; i < 5; i++) {
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.032, (wr - 0.12) * 1.9, 0.042), rimMat);
      spoke.rotation.x = (i * Math.PI) / 5;
      g.add(spoke);
    }
    return g;
  };

  // Wheels positioned so bottom sits cleanly at y = 0
  const rearWheel = makeWheel();
  rearWheel.position.set(0, wr + 0.06, 0.84);
  tiltPivot.add(rearWheel);

  const frontFork = new THREE.Group();
  frontFork.position.set(0, wr + 0.52, -0.78);
  tiltPivot.add(frontFork);

  const frontWheel = makeWheel();
  frontWheel.position.set(0, -0.46, -0.14);
  frontFork.add(frontWheel);

  // Twin front fork tubes
  for (const side of [-1, 1]) {
    const forkTube = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.032, 0.92, 10), chromeMat);
    forkTube.position.set(side * 0.14, -0.05, -0.08);
    forkTube.rotation.x = 0.24;
    frontFork.add(forkTube);
  }

  // Front mudguard centered squarely over top crown of front tire
  const fenderGeo = new THREE.CylinderGeometry(wr + 0.145, wr + 0.145, 0.24, 14, 1, true, -Math.PI * 0.35, Math.PI * 0.7);
  fenderGeo.rotateZ(Math.PI / 2);
  fenderGeo.rotateX(-Math.PI / 2);
  const frontFender = new THREE.Mesh(fenderGeo, primaryMat);
  frontFender.position.set(0, -0.46, -0.14);
  frontFork.add(frontFender);

  // Handlebars, machined triple-clamp crown, switch cubes, brake fluid reservoir, levers & mirrors
  const anodizedMat = new THREE.MeshStandardMaterial({
    color: 0xc99a3e,
    roughness: 0.28,
    metalness: 0.86,
  });
  const switchRedMat = new THREE.MeshStandardMaterial({
    color: 0xd94238,
    roughness: 0.42,
    metalness: 0.1,
  });
  const reservoirFluidMat = new THREE.MeshPhysicalMaterial({
    color: 0xd99b2a,
    roughness: 0.14,
    metalness: 0.05,
    transparent: true,
    opacity: 0.78,
  });
  const rubberTrimMat = new THREE.MeshStandardMaterial({
    color: 0x16191b,
    roughness: 0.9,
    metalness: 0.02,
  });

  // Top triple-clamp bridge + steering stem nut + ignition ring + hydraulic damper
  const tripleClamp = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.036, 0.13), chassisMat);
  tripleClamp.position.set(0, 0.37, 0.025);
  frontFork.add(tripleClamp);

  const stemNut = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 0.024, 6), anodizedMat);
  stemNut.position.set(0, 0.395, 0.025);
  frontFork.add(stemNut);

  const ignitionRing = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.026, 14), chassisMat);
  ignitionRing.position.set(0, 0.388, -0.022);
  frontFork.add(ignitionRing);
  const keySlot = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.012, 0.008), chromeMat);
  keySlot.position.set(0, 0.405, -0.022);
  keySlot.rotation.y = 0.25;
  frontFork.add(keySlot);

  // Ohlins-style transverse steering damper rod
  const damper = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.26, 10), anodizedMat);
  damper.rotation.z = Math.PI / 2;
  damper.position.set(0, 0.39, 0.075);
  frontFork.add(damper);

  // Anodized fork preload caps atop each tube
  for (const side of [-1, 1]) {
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.033, 0.033, 0.028, 12), anodizedMat);
    cap.position.set(side * 0.14, 0.395, 0.025);
    frontFork.add(cap);
    const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.016, 6), switchRedMat);
    dial.position.set(side * 0.14, 0.415, 0.025);
    frontFork.add(dial);
  }

  // Bar risers
  for (const side of [-1, 1]) {
    const riser = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.055, 0.045), chromeMat);
    riser.position.set(side * 0.075, 0.4, 0.036);
    frontFork.add(riser);
  }

  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.86, 12), chromeMat);
  bar.rotation.z = Math.PI / 2;
  bar.position.set(0, 0.42, 0.04);
  frontFork.add(bar);

  for (const side of [-1, 1]) {
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.029, 0.029, 0.155, 12), tireMat);
    grip.rotation.z = Math.PI / 2;
    grip.position.set(side * 0.37, 0.42, 0.055);
    frontFork.add(grip);

    // Machined bar-end counterweight
    const barEnd = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.021, 0.028, 10), anodizedMat);
    barEnd.rotation.z = Math.PI / 2;
    barEnd.position.set(side * 0.455, 0.42, 0.055);
    frontFork.add(barEnd);

    // Tactile handlebar switch cube + color-coded rider controls
    const cube = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.068, 0.058), chassisMat);
    cube.position.set(side * 0.272, 0.424, 0.048);
    frontFork.add(cube);

    if (side === 1) {
      // Right: red engine kill rocker + yellow starter button + amber brake fluid reservoir
      const killBtn = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.018, 0.014), switchRedMat);
      killBtn.position.set(0.268, 0.442, 0.078);
      frontFork.add(killBtn);

      const startBtn = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.013, 0.014), anodizedMat);
      startBtn.position.set(0.268, 0.408, 0.078);
      frontFork.add(startBtn);

      const resBracket = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.052, 0.012), chromeMat);
      resBracket.position.set(0.232, 0.468, 0.02);
      resBracket.rotation.z = -0.35;
      frontFork.add(resBracket);

      const resCup = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.022, 0.048, 12), reservoirFluidMat);
      resCup.position.set(0.218, 0.505, 0.012);
      frontFork.add(resCup);

      const resCap = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.014, 12), rubberTrimMat);
      resCap.position.set(0.218, 0.533, 0.012);
      frontFork.add(resCap);
    } else {
      // Left: high-beam flash + mode toggle
      const beamBtn = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.014, 0.014), mirrorGlassMat);
      beamBtn.position.set(-0.268, 0.442, 0.078);
      frontFork.add(beamBtn);

      const hornBtn = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.014, 0.014), switchRedMat);
      hornBtn.position.set(-0.268, 0.408, 0.078);
      frontFork.add(hornBtn);
    }

    // Subtle metallic brake / clutch lever blade ahead of grip
    const lever = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.013, 0.015), chromeMat);
    lever.position.set(side * 0.34, 0.415, -0.022);
    lever.rotation.y = side * 0.18;
    frontFork.add(lever);

    // Sleek angled mirror stalk + low-profile rounded housing + sky-tinted reflective glass
    const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.01, 0.165, 6), chassisMat);
    stalk.position.set(side * 0.34, 0.495, 0.02);
    stalk.rotation.z = -side * 0.46;
    frontFork.add(stalk);

    const mirrorHousing = new THREE.Group();
    mirrorHousing.position.set(side * 0.425, 0.568, 0.015);
    mirrorHousing.rotation.y = -side * 0.24;
    const mirrorShell = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 0.07, 4, 8), chassisMat);
    mirrorShell.rotation.z = Math.PI / 2;
    mirrorShell.scale.set(1, 1, 0.48);
    mirrorHousing.add(mirrorShell);
    const mirrorGlass = new THREE.Mesh(new THREE.CircleGeometry(0.037, 14), mirrorGlassMat);
    mirrorGlass.scale.set(1.48, 0.72, 1);
    mirrorGlass.position.set(0, 0, 0.019);
    mirrorHousing.add(mirrorGlass);
    frontFork.add(mirrorHousing);
  }

  // Headlight housing + lens + soft twilight beam cone
  const hlHousing = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.145, 0.18, 16), chromeMat);
  hlHousing.rotation.x = Math.PI / 2;
  hlHousing.position.set(0, 0.24, -0.17);
  frontFork.add(hlHousing);

  const hlLens = new THREE.Mesh(new THREE.CircleGeometry(0.118, 16), headlightLensMat);
  hlLens.rotation.y = Math.PI;
  hlLens.position.set(0, 0.24, -0.265);
  frontFork.add(hlLens);

  const coneGeo = new THREE.ConeGeometry(2.1, 11.5, 16, 1, true);
  coneGeo.translate(0, -5.75, 0);
  coneGeo.rotateX(Math.PI / 2);
  const coneMat = new THREE.MeshBasicMaterial({
    color: 0xffe4a6,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const headlightCone = new THREE.Mesh(coneGeo, coneMat);
  headlightCone.position.set(0, 0.2, -0.36);
  headlightCone.rotation.x = -0.2;
  frontFork.add(headlightCone);

  // Real physical headlight beam SpotLight illuminating asphalt & hazards at dusk/night/fog
  const headlightSpot = new THREE.SpotLight(0xffe2ad, 0, 56, 0.56, 0.62, 1.35);
  headlightSpot.position.set(0, 0.24, -0.32);
  headlightSpot.target.position.set(0, -1.65, -26);
  frontFork.add(headlightSpot);
  frontFork.add(headlightSpot.target);

  // Main Engine Block & Frame Cradle
  const engineBlock = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.44, 0.66), chassisMat);
  engineBlock.position.set(0, wr + 0.2, 0.02);
  engineBlock.castShadow = true;
  tiltPivot.add(engineBlock);

  // Cooling fin accent bars
  for (let i = 0; i < 3; i++) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.51, 0.028, 0.36), chromeMat);
    fin.position.set(0, wr + 0.14 + i * 0.09, -0.02);
    tiltPivot.add(fin);
  }

  // Rear swingarm connecting engine to rear axle
  for (const side of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.09, 0.72), chassisMat);
    arm.position.set(side * 0.17, wr + 0.08, 0.52);
    tiltPivot.add(arm);
  }

  // Sculpted Fuel Tank
  const tank = new THREE.Mesh(new THREE.BoxGeometry(...tuning.tankScale), primaryMat);
  tank.scale.set(0.95, 0.92, 1);
  tank.position.set(0, wr + 0.56, -0.14);
  tank.castShadow = true;
  tiltPivot.add(tank);

  // Rounded tank top crown
  const tankTop = new THREE.Mesh(
    new THREE.CapsuleGeometry(tuning.tankScale[0] * 0.46, tuning.tankScale[2] * 0.55, 8, 14),
    primaryMat,
  );
  tankTop.rotation.x = Math.PI / 2;
  tankTop.position.set(0, wr + 0.66, -0.15);
  tankTop.castShadow = true;
  tiltPivot.add(tankTop);

  // Racing accent stripe along tank
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.04, tuning.tankScale[2] * 0.96), accentMat);
  stripe.position.set(0, wr + 0.89, -0.15);
  tiltPivot.add(stripe);

  // Optional aerodynamic fairing for Tourer / Superbike
  if (tuning.hasFairing) {
    const cowl = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.42, 0.58), primaryMat);
    cowl.position.set(0, wr + 0.56, -0.62);
    cowl.rotation.x = 0.25;
    cowl.castShadow = true;
    tiltPivot.add(cowl);

    // Subtle dark triple-clamp dash lip below windscreen
    const dashLip = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.09, 0.14), chassisMat);
    dashLip.position.set(0, wr + 0.73, -0.58);
    dashLip.rotation.x = -0.35;
    tiltPivot.add(dashLip);

    // Clear low-profile double-bubble windscreen glass so 1st-person POV sees road unobstructed
    const windscreen = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.28, 16, 1, true, -0.65, 1.3), windscreenMat);
    windscreen.position.set(0, wr + 0.86, -0.56);
    windscreen.rotation.y = Math.PI;
    windscreen.rotation.x = 0.42;
    tiltPivot.add(windscreen);

    // Thin dark rubber top edge trim framing the clear windscreen glass
    const trimGeo = new THREE.TorusGeometry(0.242, 0.008, 6, 20, 1.3);
    const trim = new THREE.Mesh(trimGeo, rubberTrimMat);
    trim.position.set(0, wr + 0.99, -0.505);
    trim.rotation.x = Math.PI / 2 + 0.42;
    trim.rotation.z = Math.PI / 2 - 0.65;
    tiltPivot.add(trim);
  }

  // Comfortable Seat + Tail Cowl
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.14, 0.72), seatMat);
  seat.position.set(0, wr + 0.52, 0.46);
  seat.castShadow = true;
  tiltPivot.add(seat);

  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.18, 0.44), primaryMat);
  tail.position.set(0, wr + 0.58, 0.86);
  tail.rotation.x = 0.14;
  tail.castShadow = true;
  tiltPivot.add(tail);

  // Taillight bar
  const taillight = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 0.06), taillightMat);
  taillight.position.set(0, wr + 0.6, 1.09);
  tiltPivot.add(taillight);

  // Twin Exhaust Pipes + Glowing Nitro Flame Plumes
  const nitroFlames: THREE.Mesh[] = [];
  const flameGeo = new THREE.ConeGeometry(0.095, 0.92, 10);
  flameGeo.rotateX(Math.PI / 2);
  flameGeo.translate(0, 0, 0.46);
  const flameMat = new THREE.MeshBasicMaterial({
    color: 0x52e0c4,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  for (const side of [-1, 1]) {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.06, 0.94, 10), chromeMat);
    pipe.rotation.x = Math.PI / 2 - 0.12;
    pipe.position.set(side * 0.25, tuning.exhaustHeight + 0.08, 0.62);
    pipe.castShadow = true;
    tiltPivot.add(pipe);

    const flame = new THREE.Mesh(flameGeo, flameMat);
    flame.position.set(side * 0.25, tuning.exhaustHeight + 0.14, 1.08);
    flame.scale.set(0.001, 0.001, 0.001);
    flame.visible = false;
    tiltPivot.add(flame);
    nitroFlames.push(flame);
  }

  // Stylized Cozy Rider Silhouette with Helmet & Fluttering Scarf
  const scarfSegments: THREE.Mesh[] = [];
  let riderBodyGroup: THREE.Group | null = null;
  const gloveGroup = new THREE.Group();
  gloveGroup.visible = false;
  for (const side of [-1, 1]) {
    // Sleek dark leather riding hand gripping cleanly around handlebar
    const palm = new THREE.Mesh(new THREE.CapsuleGeometry(0.035, 0.078, 4, 8), gloveMat);
    palm.rotation.z = Math.PI / 2;
    palm.position.set(side * 0.37, 0.425, 0.055);
    gloveGroup.add(palm);

    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.029, 0.044, 0.38, 10), gloveMat);
    forearm.rotation.x = Math.PI / 2 - 0.34;
    forearm.rotation.z = -side * 0.28;
    forearm.position.set(side * 0.32, 0.35, 0.22);
    gloveGroup.add(forearm);
  }
  frontFork.add(gloveGroup);

  if (withRider) {
    const rider = new THREE.Group();
    rider.position.set(0, wr + 0.64, 0.36);
    rider.rotation.x = tuning.riderForward;
    tiltPivot.add(rider);
    riderBodyGroup = rider;

    // Torso
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.42, 6, 12), jacketMat);
    torso.position.set(0, 0.38, -0.04);
    torso.castShadow = true;
    rider.add(torso);

    // Cozy leather/canvas satchel pack placed cleanly behind jacket torso (zero Z-fighting)
    const pack = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.3, 0.14), seatMat);
    pack.position.set(0, 0.38, 0.29);
    pack.castShadow = true;
    rider.add(pack);

    const packFlap = new THREE.Mesh(new THREE.BoxGeometry(0.29, 0.09, 0.155), accentMat);
    packFlap.position.set(0, 0.47, 0.295);
    rider.add(packFlap);

    // Helmet + Visor
    const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.215, 16, 14), helmetMat);
    helmet.position.set(0, 0.84, -0.06);
    helmet.castShadow = true;
    rider.add(helmet);

    const visor = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10, 0, Math.PI * 2, 0.6, 0.9), visorMat);
    visor.position.set(0, 0.85, -0.14);
    visor.rotation.x = Math.PI / 2 - 0.15;
    rider.add(visor);

    // Arms reaching forward to handlebars
    for (const side of [-1, 1]) {
      const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.062, 0.42, 5, 8), jacketMat);
      arm.position.set(side * 0.25, 0.44, -0.32);
      arm.rotation.x = Math.PI / 2 - 0.26;
      arm.rotation.z = side * 0.18;
      rider.add(arm);

      // Legs gripping tank
      const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.44, 5, 8), chassisMat);
      leg.position.set(side * 0.23, -0.06, -0.14);
      leg.rotation.x = 0.58;
      rider.add(leg);
    }

    // Multi-segment fluttering scarf attached behind collar
    for (let i = 0; i < 4; i++) {
      const seg = new THREE.Mesh(new THREE.PlaneGeometry(0.17 - i * 0.015, 0.24), scarfMat);
      seg.rotation.x = Math.PI / 2;
      seg.position.set(0, 0.66 - i * 0.02, 0.28 + i * 0.21);
      rider.add(seg);
      scarfSegments.push(seg);
    }
  }

  let wheelAngle = 0;

  return {
    root,
    tiltPivot,
    frontFork,
    frontWheel,
    rearWheel,
    scarfSegments,
    nitroFlames,
    headlightCone,
    headlightSpot,
    headlightLensMat,
    taillightMat,
    setFirstPersonMode: (fpv: boolean) => {
      if (riderBodyGroup) riderBodyGroup.visible = !fpv;
      gloveGroup.visible = fpv;
      shadowPlane.visible = !fpv;
    },
    getCockpitEyeLocal: (target: THREE.Vector3) => target.set(0, wr + 1.28, -0.06),
    applyColors: (colors: BikeColors) => {
      primaryMat.color.set(colors.primary);
      accentMat.color.set(colors.accent);
      rimMat.color.set(colors.rim);
      helmetMat.color.set(colors.helmet);
      scarfMat.color.set(colors.scarf);
    },
    updateAnimation: ({ leanAngle, steerAngle, pitchAngle, speed, nitroActive, lightsOn, time, dt }) => {
      tiltPivot.rotation.z = -leanAngle;
      tiltPivot.rotation.x = pitchAngle;
      frontFork.rotation.y = steerAngle;

      // Wheel rotation proportional to linear road velocity
      wheelAngle += (speed / Math.max(0.25, wr)) * dt;
      frontWheel.rotation.x = -wheelAngle;
      rearWheel.rotation.x = -wheelAngle;

      // Subtle riding scarf flutter proportional to speed
      for (let i = 0; i < scarfSegments.length; i++) {
        const seg = scarfSegments[i];
        const wave = Math.sin(time * (10 + speed * 0.25) - i * 1.15);
        seg.position.x = wave * (0.04 + i * 0.055) - leanAngle * (i * 0.12);
        seg.position.y = 0.64 + Math.cos(time * 9 - i * 1.2) * (0.025 + i * 0.025) - i * 0.02;
        seg.rotation.y = wave * 0.25;
      }

      // Twin nitro exhaust plumes
      for (let i = 0; i < nitroFlames.length; i++) {
        const flame = nitroFlames[i];
        flame.visible = nitroActive;
        if (nitroActive) {
          const pulse = 0.85 + Math.sin(time * 48 + i * 2.1) * 0.28;
          flame.scale.set(0.9 + pulse * 0.25, 0.9 + pulse * 0.25, pulse * 1.35);
        }
      }

      // Dynamic headlamp & taillight intensity for dusk/monsoon/winter/fog + real beam illumination
      headlightLensMat.emissiveIntensity = lightsOn ? 2.6 : 0.65;
      (headlightCone.material as THREE.MeshBasicMaterial).opacity = lightsOn ? 0.065 : 0.0;
      headlightSpot.intensity = lightsOn ? 38.0 : 0.0;
      taillightMat.emissiveIntensity = nitroActive ? 2.5 : lightsOn ? 1.75 : 0.95;
    },
    dispose: () => {
      root.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry.dispose();
          if (Array.isArray(m.material)) {
            m.material.forEach((mat) => mat.dispose());
          } else {
            m.material.dispose();
          }
        }
      });
    },
  };
}
