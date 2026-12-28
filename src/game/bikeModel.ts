import * as THREE from 'three';
import { GRIP_STYLES, WINDSCREEN_TINTS } from './catalog';
import { BikeArchetype, BikeColors, BikeCustomization, ExhaustStyle, LiveryStyle, MirrorStyle } from './types';

export interface CockpitTelemetryParams {
  speedKmh: number;
  maxSpeedKmh: number;
  leanDeg: number;
  nitroRatio: number;
  nitroActive: boolean;
  unlimitedNitro: boolean;
  distanceMeters: number;
  nightFactor: number; // 0 = bright day, 1 = night
  mode: 'endless' | 'competitive' | 'timetrial';
  position?: number;
  totalRacers?: number;
  clockText?: string;
  hazardFlash?: number; // 0..1
  inTunnel?: boolean;
  slipstreamActive?: boolean;
  time: number;
}

export interface BikeRig {
  root: THREE.Group;
  tiltPivot: THREE.Group;
  frontFork: THREE.Group;
  frontWheel: THREE.Group;
  rearWheel: THREE.Group;
  scarfSegments: THREE.Mesh[];
  nitroFlames: THREE.Mesh[];
  headlightCone: THREE.Mesh;
  headlightLensMat: THREE.MeshStandardMaterial;
  taillightMat: THREE.MeshStandardMaterial;
  setFirstPersonMode: (fpv: boolean) => void;
  setMirrorTexture: (texture: THREE.Texture | null) => void;
  setGhostMode: (enabled: boolean, tintHex?: number) => void;
  getCockpitEyeLocal: (target: THREE.Vector3) => THREE.Vector3;
  applyColors: (colors: BikeColors) => void;
  applyCustomization: (custom: BikeCustomization) => void;
  updateCockpitDisplay: (params: CockpitTelemetryParams) => void;
  updateAnimation: (params: {
    leanAngle: number;
    steerAngle: number;
    pitchAngle: number;
    speed: number;
    nitroActive: boolean;
    braking?: boolean;
    rainIntensity?: number;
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

function drawLiveryTexture(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  primaryHex: string,
  accentHex: string,
  style: LiveryStyle,
): void {
  ctx.fillStyle = primaryHex;
  ctx.fillRect(0, 0, w, h);
  if (style === 'solid') return;

  ctx.fillStyle = accentHex;
  if (style === 'classic-stripe') {
    ctx.fillRect(w * 0.44, 0, w * 0.12, h);
    ctx.globalAlpha = 0.55;
    ctx.fillRect(w * 0.4, 0, w * 0.018, h);
    ctx.fillRect(w * 0.582, 0, w * 0.018, h);
    ctx.globalAlpha = 1;
  } else if (style === 'twin-racing') {
    ctx.fillRect(w * 0.34, 0, w * 0.11, h);
    ctx.fillRect(w * 0.55, 0, w * 0.11, h);
  } else if (style === 'checker') {
    const size = 24;
    for (let y = 0; y < h; y += size) {
      for (let x = 0; x < w; x += size) {
        if ((Math.floor(x / size) + Math.floor(y / size)) % 2 === 0 && (y > h * 0.32 && y < h * 0.68)) {
          ctx.fillRect(x, y, size, size);
        }
      }
    }
    ctx.fillRect(0, h * 0.3, w, 6);
    ctx.fillRect(0, h * 0.69, w, 6);
  } else if (style === 'apex-wing') {
    ctx.beginPath();
    ctx.moveTo(0, h * 0.78);
    ctx.lineTo(w * 0.5, h * 0.22);
    ctx.lineTo(w, h * 0.78);
    ctx.lineTo(w, h * 0.94);
    ctx.lineTo(w * 0.5, h * 0.38);
    ctx.lineTo(0, h * 0.94);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 0.65;
    ctx.fillRect(w * 0.48, 0, w * 0.04, h);
    ctx.globalAlpha = 1;
  }
}

export function createBikeRig(
  archetype: BikeArchetype,
  initialColors: BikeColors,
  shadowTexture: THREE.CanvasTexture,
  withRider = true,
  initialCustom?: BikeCustomization,
): BikeRig {
  const tuning = ARCHETYPE_TUNING[archetype];
  const root = new THREE.Group();
  const tiltPivot = new THREE.Group();
  root.add(tiltPivot);

  let currentColors: BikeColors = { ...initialColors };
  let currentCustom: BikeCustomization = initialCustom ?? {
    livery: 'twin-racing',
    exhaustStyle: 'twin-chrome',
    windscreenTint: 'clear',
    gripStyle: 'classic-black',
    mirrorStyle: 'oval-chrome',
  };

  // Optional live livery canvas for tank & fairing paintwork
  let liveryCanvas: HTMLCanvasElement | null = null;
  let liveryCtx: CanvasRenderingContext2D | null = null;
  let liveryTex: THREE.CanvasTexture | null = null;
  if (typeof document !== 'undefined') {
    liveryCanvas = document.createElement('canvas');
    liveryCanvas.width = 256;
    liveryCanvas.height = 256;
    liveryCtx = liveryCanvas.getContext('2d');
    if (liveryCtx) {
      drawLiveryTexture(liveryCtx, 256, 256, initialColors.primary, initialColors.accent, currentCustom.livery);
    }
    liveryTex = new THREE.CanvasTexture(liveryCanvas);
    liveryTex.colorSpace = THREE.SRGBColorSpace;
  }

  // Materials — clear roughness & metalness separation across adjacent parts
  const primaryMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(liveryTex ? '#ffffff' : initialColors.primary),
    map: liveryTex ?? undefined,
    roughness: 0.24,
    metalness: 0.35,
    clearcoat: 0.85,
    clearcoatRoughness: 0.12,
  });
  const solidPrimaryMat = new THREE.MeshPhysicalMaterial({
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
  const carbonMat = new THREE.MeshStandardMaterial({
    color: 0x1e2226,
    roughness: 0.42,
    metalness: 0.48,
  });
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x242628,
    roughness: 0.88,
    metalness: 0.05,
  });
  const gripMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(GRIP_STYLES.find((g) => g.id === currentCustom.gripStyle)?.color ?? '#222426'),
    roughness: 0.86,
    metalness: 0.04,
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
    color: 0xdceef5,
    roughness: 0.08,
    metalness: 0.14,
    transparent: true,
    opacity: 0.2,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const mirrorGlassMat = new THREE.MeshBasicMaterial({
    color: 0xdce8f0,
    toneMapped: false,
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

    for (let i = 0; i < 5; i++) {
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.032, (wr - 0.12) * 1.9, 0.042), rimMat);
      spoke.rotation.x = (i * Math.PI) / 5;
      g.add(spoke);
    }
    return g;
  };

  const rearWheel = makeWheel();
  rearWheel.position.set(0, wr + 0.06, 0.84);
  tiltPivot.add(rearWheel);

  const frontFork = new THREE.Group();
  frontFork.position.set(0, wr + 0.52, -0.78);
  tiltPivot.add(frontFork);

  const frontWheel = makeWheel();
  frontWheel.position.set(0, -0.46, -0.14);
  frontFork.add(frontWheel);

  for (const side of [-1, 1]) {
    const forkTube = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.032, 0.92, 10), chromeMat);
    forkTube.position.set(side * 0.14, -0.05, -0.08);
    forkTube.rotation.x = 0.24;
    frontFork.add(forkTube);
  }

  const fenderGeo = new THREE.CylinderGeometry(wr + 0.145, wr + 0.145, 0.24, 14, 1, true, -Math.PI * 0.35, Math.PI * 0.7);
  fenderGeo.rotateZ(Math.PI / 2);
  fenderGeo.rotateX(-Math.PI / 2);
  const frontFender = new THREE.Mesh(fenderGeo, solidPrimaryMat);
  frontFender.position.set(0, -0.46, -0.14);
  frontFork.add(frontFender);

  const anodizedMat = new THREE.MeshStandardMaterial({ color: 0xc99a3e, roughness: 0.28, metalness: 0.86 });
  const switchRedMat = new THREE.MeshStandardMaterial({ color: 0xd94238, roughness: 0.42, metalness: 0.1 });
  const reservoirFluidMat = new THREE.MeshPhysicalMaterial({ color: 0xd99b2a, roughness: 0.14, metalness: 0.05, transparent: true, opacity: 0.78 });
  const rubberTrimMat = new THREE.MeshStandardMaterial({ color: 0x16191b, roughness: 0.9, metalness: 0.02 });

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

  const damper = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.26, 10), anodizedMat);
  damper.rotation.z = Math.PI / 2;
  damper.position.set(0, 0.39, 0.075);
  frontFork.add(damper);

  for (const side of [-1, 1]) {
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.033, 0.033, 0.028, 12), anodizedMat);
    cap.position.set(side * 0.14, 0.395, 0.025);
    frontFork.add(cap);
    const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.016, 6), switchRedMat);
    dial.position.set(side * 0.14, 0.415, 0.025);
    frontFork.add(dial);
  }

  for (const side of [-1, 1]) {
    const riser = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.055, 0.045), chromeMat);
    riser.position.set(side * 0.075, 0.4, 0.036);
    frontFork.add(riser);
  }

  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.86, 12), chromeMat);
  bar.rotation.z = Math.PI / 2;
  bar.position.set(0, 0.42, 0.04);
  frontFork.add(bar);

  // Dynamic lever & mirror groups so we can animate & swap mirror styles
  const leftLeverRef: { mesh: THREE.Mesh | null } = { mesh: null };
  const rightLeverRef: { mesh: THREE.Mesh | null } = { mesh: null };
  const mirrorGroups: Record<Exclude<MirrorStyle, 'none'>, THREE.Group[]> = {
    'oval-chrome': [],
    'bar-end': [],
    'aero-blade': [],
  };

  for (const side of [-1, 1]) {
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.029, 0.029, 0.155, 12), gripMat);
    grip.rotation.z = Math.PI / 2;
    grip.position.set(side * 0.37, 0.42, 0.055);
    frontFork.add(grip);

    const barEnd = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.021, 0.028, 10), anodizedMat);
    barEnd.rotation.z = Math.PI / 2;
    barEnd.position.set(side * 0.455, 0.42, 0.055);
    frontFork.add(barEnd);

    const cube = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.068, 0.058), chassisMat);
    cube.position.set(side * 0.272, 0.424, 0.048);
    frontFork.add(cube);

    if (side === 1) {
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
      const beamBtn = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.014, 0.014), chromeMat);
      beamBtn.position.set(-0.268, 0.442, 0.078);
      frontFork.add(beamBtn);

      const hornBtn = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.014, 0.014), switchRedMat);
      hornBtn.position.set(-0.268, 0.408, 0.078);
      frontFork.add(hornBtn);
    }

    const lever = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.013, 0.015), chromeMat);
    lever.position.set(side * 0.34, 0.415, -0.022);
    lever.rotation.y = side * 0.18;
    frontFork.add(lever);
    if (side === -1) leftLeverRef.mesh = lever;
    else rightLeverRef.mesh = lever;

    // 1) Oval Chrome mirrors (tall stalks, generous rear view glass)
    const ovalGroup = new THREE.Group();
    const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.01, 0.165, 6), chromeMat);
    stalk.position.set(side * 0.34, 0.495, 0.02);
    stalk.rotation.z = -side * 0.46;
    ovalGroup.add(stalk);
    const ovalHousing = new THREE.Group();
    ovalHousing.position.set(side * 0.425, 0.568, 0.015);
    ovalHousing.rotation.y = -side * 0.24;
    const ovalShell = new THREE.Mesh(new THREE.CapsuleGeometry(0.036, 0.078, 4, 8), chromeMat);
    ovalShell.rotation.z = Math.PI / 2;
    ovalShell.scale.set(1, 1, 0.46);
    ovalHousing.add(ovalShell);
    const ovalGlass = new THREE.Mesh(new THREE.CircleGeometry(0.034, 20), mirrorGlassMat);
    ovalGlass.scale.set(2.02, 0.96, 1);
    ovalGlass.position.set(0, 0, 0.019);
    ovalHousing.add(ovalGlass);
    ovalGroup.add(ovalHousing);
    frontFork.add(ovalGroup);
    mirrorGroups['oval-chrome'].push(ovalGroup);

    // 2) Bar-End circular café mirrors
    const barEndGroup = new THREE.Group();
    const beArm = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.095, 0.018), chassisMat);
    beArm.position.set(side * 0.47, 0.468, 0.045);
    barEndGroup.add(beArm);
    const bePod = new THREE.Group();
    bePod.position.set(side * 0.485, 0.518, 0.042);
    bePod.rotation.y = -side * 0.26;
    const beShell = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.056, 0.02, 16), chassisMat);
    beShell.rotation.x = Math.PI / 2;
    bePod.add(beShell);
    const beGlass = new THREE.Mesh(new THREE.CircleGeometry(0.049, 16), mirrorGlassMat);
    beGlass.position.set(0, 0, 0.012);
    bePod.add(beGlass);
    barEndGroup.add(bePod);
    frontFork.add(barEndGroup);
    mirrorGroups['bar-end'].push(barEndGroup);

    // 3) Aero Blade superbike mirrors
    const aeroGroup = new THREE.Group();
    const aeStalk = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.14, 0.024), carbonMat);
    aeStalk.position.set(side * 0.35, 0.488, -0.005);
    aeStalk.rotation.z = -side * 0.58;
    aeroGroup.add(aeStalk);
    const aePod = new THREE.Group();
    aePod.position.set(side * 0.445, 0.556, -0.008);
    aePod.rotation.y = -side * 0.26;
    const aeShell = new THREE.Mesh(new THREE.BoxGeometry(0.148, 0.058, 0.026), carbonMat);
    aePod.add(aeShell);
    const aeGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.132, 0.044), mirrorGlassMat);
    aeGlass.position.set(0, 0, 0.015);
    aePod.add(aeGlass);
    aeroGroup.add(aePod);
    frontFork.add(aeroGroup);
    mirrorGroups['aero-blade'].push(aeroGroup);
  }

  // Headlight housing + lens + twilight beam cone
  const hlHousing = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.145, 0.18, 16), chromeMat);
  hlHousing.rotation.x = Math.PI / 2;
  hlHousing.position.set(0, 0.24, -0.17);
  frontFork.add(hlHousing);

  const hlLens = new THREE.Mesh(new THREE.CircleGeometry(0.118, 16), headlightLensMat);
  hlLens.rotation.y = Math.PI;
  hlLens.position.set(0, 0.24, -0.265);
  frontFork.add(hlLens);

  const coneGeo = new THREE.ConeGeometry(2.2, 13.5, 16, 1, true);
  coneGeo.translate(0, -6.75, 0);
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

  // Embedded 3D TFT Instrument Cluster (mounted directly on frontFork above triple-clamp)
  let tftCanvas: HTMLCanvasElement | null = null;
  let tftCtx: CanvasRenderingContext2D | null = null;
  let tftTexture: THREE.CanvasTexture | null = null;
  let tftScreenMat: THREE.MeshBasicMaterial | null = null;
  const shiftLedMats: THREE.MeshBasicMaterial[] = [];

  if (withRider && typeof document !== 'undefined') {
    const dashGroup = new THREE.Group();
    dashGroup.position.set(0, 0.505, -0.1);
    dashGroup.rotation.x = -0.34;
    frontFork.add(dashGroup);

    for (const side of [-1, 1]) {
      const mount = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.13, 0.026), chassisMat);
      mount.position.set(side * 0.095, -0.09, -0.038);
      mount.rotation.x = -0.22;
      dashGroup.add(mount);
    }

    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.37, 0.195, 0.038), chassisMat);
    housing.position.set(0, 0, -0.019);
    dashGroup.add(housing);

    const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.352, 0.178, 0.012), chromeMat);
    bezel.position.set(0, 0, -0.002);
    dashGroup.add(bezel);

    const topHood = new THREE.Mesh(new THREE.BoxGeometry(0.378, 0.013, 0.056), rubberTrimMat);
    topHood.position.set(0, 0.099, 0.01);
    dashGroup.add(topHood);
    for (const side of [-1, 1]) {
      const sideHood = new THREE.Mesh(new THREE.BoxGeometry(0.013, 0.115, 0.048), rubberTrimMat);
      sideHood.position.set(side * 0.184, 0.038, 0.006);
      dashGroup.add(sideHood);
    }

    const ledGeo = new THREE.BoxGeometry(0.034, 0.008, 0.008);
    for (let i = 0; i < 5; i++) {
      const ledMat = new THREE.MeshBasicMaterial({ color: 0x1e252a });
      const led = new THREE.Mesh(ledGeo, ledMat);
      led.position.set(-0.084 + i * 0.042, 0.088, 0.009);
      dashGroup.add(led);
      shiftLedMats.push(ledMat);
    }

    tftCanvas = document.createElement('canvas');
    tftCanvas.width = 512;
    tftCanvas.height = 256;
    tftCtx = tftCanvas.getContext('2d');
    tftTexture = new THREE.CanvasTexture(tftCanvas);
    tftTexture.colorSpace = THREE.SRGBColorSpace;
    tftTexture.minFilter = THREE.LinearFilter;
    tftTexture.magFilter = THREE.LinearFilter;

    tftScreenMat = new THREE.MeshBasicMaterial({ map: tftTexture, toneMapped: false });
    const screenMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.338, 0.164), tftScreenMat);
    screenMesh.position.set(0, 0, 0.007);
    dashGroup.add(screenMesh);

    const glassMat = new THREE.MeshBasicMaterial({
      color: 0xdbeeff,
      transparent: true,
      opacity: 0.038,
      depthWrite: false,
    });
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(0.338, 0.164), glassMat);
    glass.position.set(0, 0, 0.009);
    dashGroup.add(glass);
  }

  // Animated raindrop streaks plane floating cleanly over cockpit windscreen during rain
  let rainCanvas: HTMLCanvasElement | null = null;
  let rainCtx: CanvasRenderingContext2D | null = null;
  let rainTex: THREE.CanvasTexture | null = null;
  let rainMesh: THREE.Mesh | null = null;
  const rainDrops: Array<{ x: number; y: number; len: number; spd: number; r: number }> = [];
  if (withRider && typeof document !== 'undefined') {
    rainCanvas = document.createElement('canvas');
    rainCanvas.width = 256;
    rainCanvas.height = 192;
    rainCtx = rainCanvas.getContext('2d');
    rainTex = new THREE.CanvasTexture(rainCanvas);
    for (let i = 0; i < 42; i++) {
      rainDrops.push({
        x: Math.random() * 256,
        y: Math.random() * 192,
        len: 10 + Math.random() * 24,
        spd: 120 + Math.random() * 210,
        r: 1.0 + Math.random() * 1.8,
      });
    }
    const rMat = new THREE.MeshBasicMaterial({
      map: rainTex,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    rainMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.44), rMat);
    rainMesh.position.set(0, 0.65, -0.02);
    rainMesh.rotation.x = -0.22;
    rainMesh.visible = false;
    frontFork.add(rainMesh);
  }

  // Engine block & frame
  const engineBlock = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.44, 0.66), chassisMat);
  engineBlock.position.set(0, wr + 0.2, 0.02);
  engineBlock.castShadow = true;
  tiltPivot.add(engineBlock);

  for (let i = 0; i < 3; i++) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.51, 0.028, 0.36), chromeMat);
    fin.position.set(0, wr + 0.14 + i * 0.09, -0.02);
    tiltPivot.add(fin);
  }

  for (const side of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.09, 0.72), chassisMat);
    arm.position.set(side * 0.17, wr + 0.08, 0.52);
    tiltPivot.add(arm);
  }

  // Sculpted Fuel Tank using live livery texture
  const tank = new THREE.Mesh(new THREE.BoxGeometry(...tuning.tankScale), primaryMat);
  tank.scale.set(0.95, 0.92, 1);
  tank.position.set(0, wr + 0.56, -0.14);
  tank.castShadow = true;
  tiltPivot.add(tank);

  const tankTop = new THREE.Mesh(
    new THREE.CapsuleGeometry(tuning.tankScale[0] * 0.46, tuning.tankScale[2] * 0.55, 8, 14),
    primaryMat,
  );
  tankTop.rotation.x = Math.PI / 2;
  tankTop.position.set(0, wr + 0.66, -0.15);
  tankTop.castShadow = true;
  tiltPivot.add(tankTop);

  // Subtle metallic trim badge strip
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.025, tuning.tankScale[2] * 0.88), accentMat);
  stripe.position.set(0, wr + 0.885, -0.15);
  tiltPivot.add(stripe);

  // Front fairing & windscreen (always subtle windscreen tint applies cleanly)
  if (tuning.hasFairing) {
    const cowl = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.42, 0.58), primaryMat);
    cowl.position.set(0, wr + 0.56, -0.62);
    cowl.rotation.x = 0.25;
    cowl.castShadow = true;
    tiltPivot.add(cowl);

    const dashLip = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.09, 0.14), chassisMat);
    dashLip.position.set(0, wr + 0.73, -0.58);
    dashLip.rotation.x = -0.35;
    tiltPivot.add(dashLip);

    const windscreen = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.28, 16, 1, true, -0.65, 1.3), windscreenMat);
    windscreen.position.set(0, wr + 0.86, -0.56);
    windscreen.rotation.y = Math.PI;
    windscreen.rotation.x = 0.42;
    tiltPivot.add(windscreen);

    const trimGeo = new THREE.TorusGeometry(0.242, 0.008, 6, 20, 1.3);
    const trim = new THREE.Mesh(trimGeo, rubberTrimMat);
    trim.position.set(0, wr + 0.99, -0.505);
    trim.rotation.x = Math.PI / 2 + 0.42;
    trim.rotation.z = Math.PI / 2 - 0.65;
    tiltPivot.add(trim);
  } else {
    // Low-profile café/scrambler flyscreen so tint customization always shows visibly!
    const flyscreen = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.24, 0.2, 14, 1, true, -0.55, 1.1), windscreenMat);
    flyscreen.position.set(0, 0.57, -0.22);
    flyscreen.rotation.y = Math.PI;
    flyscreen.rotation.x = 0.4;
    frontFork.add(flyscreen);
  }

  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.14, 0.72), seatMat);
  seat.position.set(0, wr + 0.52, 0.46);
  seat.castShadow = true;
  tiltPivot.add(seat);

  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.18, 0.44), solidPrimaryMat);
  tail.position.set(0, wr + 0.58, 0.86);
  tail.rotation.x = 0.14;
  tail.castShadow = true;
  tiltPivot.add(tail);

  const taillight = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 0.06), taillightMat);
  taillight.position.set(0, wr + 0.6, 1.09);
  tiltPivot.add(taillight);

  // 4 Swappable Exhaust Styles + Nitro Flames
  const exhaustGroups: Record<ExhaustStyle, THREE.Group> = {
    'twin-chrome': new THREE.Group(),
    'dual-carbon': new THREE.Group(),
    'underseat': new THREE.Group(),
    'high-scrambler': new THREE.Group(),
  };
  const exhaustFlameAnchors: Record<ExhaustStyle, Array<[number, number, number]>> = {
    'twin-chrome': [[-0.25, tuning.exhaustHeight + 0.14, 1.08], [0.25, tuning.exhaustHeight + 0.14, 1.08]],
    'dual-carbon': [[-0.26, tuning.exhaustHeight + 0.22, 1.04], [0.26, tuning.exhaustHeight + 0.22, 1.04]],
    'underseat': [[-0.12, wr + 0.56, 1.1], [0.12, wr + 0.56, 1.1]],
    'high-scrambler': [[0.27, wr + 0.48, 1.02], [0.27, wr + 0.48, 1.02]],
  };

  for (const side of [-1, 1]) {
    // Twin Chrome
    const tc = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.06, 0.94, 10), chromeMat);
    tc.rotation.x = Math.PI / 2 - 0.12;
    tc.position.set(side * 0.25, tuning.exhaustHeight + 0.08, 0.62);
    tc.castShadow = true;
    exhaustGroups['twin-chrome'].add(tc);

    // Dual Carbon angled sporty cans
    const dc = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.048, 0.82, 8), carbonMat);
    dc.rotation.x = Math.PI / 2 - 0.26;
    dc.position.set(side * 0.26, tuning.exhaustHeight + 0.14, 0.66);
    exhaustGroups['dual-carbon'].add(dc);
    const dcTip = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.052, 0.09, 8), anodizedMat);
    dcTip.rotation.x = Math.PI / 2 - 0.26;
    dcTip.position.set(side * 0.26, tuning.exhaustHeight + 0.23, 1.04);
    exhaustGroups['dual-carbon'].add(dcTip);

    // Underseat twin vents
    const us = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.046, 0.56, 10), chromeMat);
    us.rotation.x = Math.PI / 2 - 0.04;
    us.position.set(side * 0.12, wr + 0.52, 0.82);
    exhaustGroups['underseat'].add(us);
  }
  // High scrambler swept right pipe
  const hsPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.048, 1.05, 10), chromeMat);
  hsPipe.rotation.x = Math.PI / 2 - 0.08;
  hsPipe.position.set(0.27, wr + 0.44, 0.5);
  exhaustGroups['high-scrambler'].add(hsPipe);
  const hsShield = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.085, 0.58), anodizedMat);
  hsShield.position.set(0.325, wr + 0.44, 0.5);
  exhaustGroups['high-scrambler'].add(hsShield);

  Object.values(exhaustGroups).forEach((g) => tiltPivot.add(g));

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
  for (let i = 0; i < 2; i++) {
    const flame = new THREE.Mesh(flameGeo, flameMat);
    flame.scale.set(0.001, 0.001, 0.001);
    flame.visible = false;
    tiltPivot.add(flame);
    nitroFlames.push(flame);
  }

  // Animated Rider Hands / Gloves in First-Person POV
  const scarfSegments: THREE.Mesh[] = [];
  let riderBodyGroup: THREE.Group | null = null;
  const gloveGroup = new THREE.Group();
  gloveGroup.visible = false;
  const leftHandPivot = new THREE.Group();
  const rightHandPivot = new THREE.Group();
  leftHandPivot.position.set(-0.37, 0.425, 0.055);
  rightHandPivot.position.set(0.37, 0.425, 0.055);

  const buildHand = (side: -1 | 1, pivot: THREE.Group) => {
    const palm = new THREE.Mesh(new THREE.CapsuleGeometry(0.035, 0.078, 4, 8), gloveMat);
    palm.rotation.z = Math.PI / 2;
    pivot.add(palm);

    // Knuckle armor accent bar
    const knuckle = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.02, 0.024), carbonMat);
    knuckle.position.set(0, 0.032, -0.012);
    pivot.add(knuckle);

    // Leather glove cuff at wrist + rider jacket forearm sleeve angling back
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.044, 0.12, 8), gloveMat);
    cuff.rotation.x = Math.PI / 2 - 0.34;
    cuff.rotation.z = -side * 0.28;
    cuff.position.set(-side * 0.028, -0.032, 0.085);
    pivot.add(cuff);

    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.048, 0.34, 10), jacketMat);
    forearm.rotation.x = Math.PI / 2 - 0.34;
    forearm.rotation.z = -side * 0.28;
    forearm.position.set(-side * 0.064, -0.084, 0.215);
    pivot.add(forearm);
  };
  buildHand(-1, leftHandPivot);
  buildHand(1, rightHandPivot);
  gloveGroup.add(leftHandPivot);
  gloveGroup.add(rightHandPivot);
  frontFork.add(gloveGroup);

  if (withRider) {
    const rider = new THREE.Group();
    rider.position.set(0, wr + 0.64, 0.36);
    rider.rotation.x = tuning.riderForward;
    tiltPivot.add(rider);
    riderBodyGroup = rider;

    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.42, 6, 12), jacketMat);
    torso.position.set(0, 0.38, -0.04);
    torso.castShadow = true;
    rider.add(torso);

    const pack = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.3, 0.14), seatMat);
    pack.position.set(0, 0.38, 0.29);
    pack.castShadow = true;
    rider.add(pack);

    const packFlap = new THREE.Mesh(new THREE.BoxGeometry(0.29, 0.09, 0.155), accentMat);
    packFlap.position.set(0, 0.47, 0.295);
    rider.add(packFlap);

    const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.215, 16, 14), helmetMat);
    helmet.position.set(0, 0.84, -0.06);
    helmet.castShadow = true;
    rider.add(helmet);

    const visor = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10, 0, Math.PI * 2, 0.6, 0.9), visorMat);
    visor.position.set(0, 0.85, -0.14);
    visor.rotation.x = Math.PI / 2 - 0.15;
    rider.add(visor);

    for (const side of [-1, 1]) {
      const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.062, 0.42, 5, 8), jacketMat);
      arm.position.set(side * 0.25, 0.44, -0.32);
      arm.rotation.x = Math.PI / 2 - 0.26;
      arm.rotation.z = side * 0.18;
      rider.add(arm);

      const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.44, 5, 8), chassisMat);
      leg.position.set(side * 0.23, -0.06, -0.14);
      leg.rotation.x = 0.58;
      rider.add(leg);
    }

    for (let i = 0; i < 4; i++) {
      const seg = new THREE.Mesh(new THREE.PlaneGeometry(0.17 - i * 0.015, 0.24), scarfMat);
      seg.rotation.x = Math.PI / 2;
      seg.position.set(0, 0.66 - i * 0.02, 0.28 + i * 0.21);
      rider.add(seg);
      scarfSegments.push(seg);
    }
  }

  const redrawLivery = () => {
    if (!liveryCtx || !liveryTex) return;
    drawLiveryTexture(liveryCtx, 256, 256, currentColors.primary, currentColors.accent, currentCustom.livery);
    liveryTex.needsUpdate = true;
  };

  const applyCustomization = (custom: BikeCustomization) => {
    currentCustom = { ...custom };
    redrawLivery();

    // Swap exhaust meshes & nitro flame anchors
    (Object.keys(exhaustGroups) as ExhaustStyle[]).forEach((style) => {
      exhaustGroups[style].visible = style === custom.exhaustStyle;
    });
    const anchors = exhaustFlameAnchors[custom.exhaustStyle];
    for (let i = 0; i < nitroFlames.length; i++) {
      const a = anchors[i] ?? anchors[0];
      nitroFlames[i].position.set(a[0], a[1], a[2]);
    }

    // Windscreen tint
    const tint = WINDSCREEN_TINTS.find((w) => w.id === custom.windscreenTint) ?? WINDSCREEN_TINTS[0];
    windscreenMat.color.set(tint.color);
    windscreenMat.opacity = tint.opacity;
    windscreenMat.emissive.set(tint.emissive ?? '#000000');
    windscreenMat.emissiveIntensity = tint.emissive ? 0.28 : 0;

    // Grip color
    const grip = GRIP_STYLES.find((g) => g.id === custom.gripStyle) ?? GRIP_STYLES[0];
    gripMat.color.set(grip.color);

    // Mirror styles
    (['oval-chrome', 'bar-end', 'aero-blade'] as const).forEach((style) => {
      const show = custom.mirrorStyle === style;
      mirrorGroups[style].forEach((g) => {
        g.visible = show;
      });
    });
  };

  applyCustomization(currentCustom);

  let wheelAngle = 0;
  let lastGear = 1;
  let shiftPulse = 0;
  let ghostMat: THREE.MeshBasicMaterial | null = null;
  let rainTick = 0;

  return {
    root,
    tiltPivot,
    frontFork,
    frontWheel,
    rearWheel,
    scarfSegments,
    nitroFlames,
    headlightCone,
    headlightLensMat,
    taillightMat,
    setFirstPersonMode: (fpv: boolean) => {
      if (riderBodyGroup) riderBodyGroup.visible = !fpv;
      gloveGroup.visible = fpv;
      shadowPlane.visible = !fpv;
      if (rainMesh && !fpv) rainMesh.visible = false;
    },
    setMirrorTexture: (texture: THREE.Texture | null) => {
      if (texture) {
        mirrorGlassMat.map = texture;
        mirrorGlassMat.color.setHex(0xffffff);
      } else {
        mirrorGlassMat.map = null;
        mirrorGlassMat.color.setHex(0xb8ccd8);
      }
      mirrorGlassMat.needsUpdate = true;
    },
    setGhostMode: (enabled: boolean, tintHex = 0x52e5cf) => {
      if (!enabled) return;
      ghostMat = new THREE.MeshBasicMaterial({
        color: tintHex,
        transparent: true,
        opacity: 0.34,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      shadowPlane.visible = false;
      headlightCone.visible = false;
      root.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          if (m === shadowPlane || m === headlightCone) return;
          m.material = ghostMat!;
          m.castShadow = false;
        }
      });
    },
    getCockpitEyeLocal: (target: THREE.Vector3) => target.set(0, wr + 1.38, 0.04),
    applyColors: (colors: BikeColors) => {
      currentColors = { ...colors };
      solidPrimaryMat.color.set(colors.primary);
      accentMat.color.set(colors.accent);
      rimMat.color.set(colors.rim);
      helmetMat.color.set(colors.helmet);
      scarfMat.color.set(colors.scarf);
      redrawLivery();
    },
    applyCustomization,
    updateCockpitDisplay: ({
      speedKmh,
      maxSpeedKmh,
      leanDeg,
      nitroRatio,
      nitroActive,
      unlimitedNitro,
      distanceMeters,
      nightFactor,
      mode,
      position,
      totalRacers,
      clockText,
      hazardFlash = 0,
      inTunnel = false,
      slipstreamActive = false,
      time,
    }) => {
      if (!tftCtx || !tftTexture) return;
      const ctx = tftCtx;
      const W = 512;
      const H = 256;

      const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
      bgGrad.addColorStop(
        0,
        hazardFlash > 0.05
          ? `rgba(${Math.round(70 + hazardFlash * 110)}, 24, 18, 1)`
          : inTunnel
            ? '#130e08'
            : nightFactor > 0.4
              ? '#080e16'
              : '#0b1117',
      );
      bgGrad.addColorStop(1, '#060a0e');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, W, H);

      ctx.strokeStyle = slipstreamActive ? 'rgba(82, 232, 208, 0.55)' : 'rgba(130, 175, 200, 0.14)';
      ctx.lineWidth = slipstreamActive ? 3 : 1.5;
      ctx.strokeRect(8, 8, W - 16, H - 16);

      const maxSpd = Math.max(120, maxSpeedKmh);
      const gearThresholds = [0, 58, 108, 156, 205, 255, 999];
      let gear = 1;
      for (let g = 1; g <= 6; g++) {
        if (speedKmh >= gearThresholds[g - 1]) gear = g;
      }
      if (gear !== lastGear) {
        lastGear = gear;
        shiftPulse = 1.0; // Triggers rider clutch-hand shift animation!
      }
      const gMin = gear === 1 ? 0 : gearThresholds[gear - 1];
      const gMax = gear === 6 ? Math.max(300, maxSpd) : gearThresholds[gear];
      const gearProgress = Math.max(0, Math.min(1, (speedKmh - gMin) / Math.max(25, gMax - gMin)));
      const rpmRatio = Math.max(0.08, Math.min(1, gear === 1 ? speedKmh / 62 : 0.46 + gearProgress * 0.54));

      const ledColors = [0x2ec4a6, 0x2ec4a6, 0xf2be42, 0xe87a3d, 0xe84238];
      for (let i = 0; i < shiftLedMats.length; i++) {
        const thresh = 0.5 + i * 0.1;
        const lit = rpmRatio >= thresh || (nitroActive && i < 4) || slipstreamActive;
        shiftLedMats[i].color.setHex(lit ? (nitroActive || slipstreamActive ? 0x52e5cf : ledColors[i]) : 0x1b2126);
      }

      const barLeft = 28;
      const barRight = W - 28;
      const barCount = 28;
      const segW = (barRight - barLeft - (barCount - 1) * 4) / barCount;
      for (let i = 0; i < barCount; i++) {
        const frac = i / (barCount - 1);
        const x = barLeft + i * (segW + 4);
        const curveY = 38 - Math.sin(frac * Math.PI) * 14;
        const segH = 16 + frac * 11;
        const active = frac <= rpmRatio;
        let color = '#1c262e';
        if (active) {
          if (nitroActive || slipstreamActive) color = frac > 0.72 ? '#a2fff0' : '#43e0c8';
          else if (frac > 0.84) color = '#ef4f40';
          else if (frac > 0.66) color = '#f0a63e';
          else color = '#46cbb5';
        }
        ctx.fillStyle = color;
        ctx.fillRect(x, curveY, segW, segH);
      }

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = nitroActive || slipstreamActive ? '#7cf7e4' : '#f4f7f8';
      ctx.font = '700 108px "Chakra Petch", "JetBrains Mono", monospace';
      ctx.fillText(String(Math.round(speedKmh)).padStart(3, ' '), W * 0.5, 134);

      ctx.fillStyle = 'rgba(182, 200, 210, 0.72)';
      ctx.font = '600 18px "Chakra Petch", sans-serif';
      ctx.fillText('KM / H', W * 0.5, 186);

      ctx.fillStyle = 'rgba(224, 122, 63, 0.14)';
      ctx.fillRect(30, 88, 66, 76);
      ctx.strokeStyle = nitroActive ? 'rgba(67, 224, 200, 0.85)' : 'rgba(224, 122, 63, 0.8)';
      ctx.lineWidth = 2;
      ctx.strokeRect(30, 88, 66, 76);
      ctx.fillStyle = 'rgba(200, 212, 220, 0.65)';
      ctx.font = '600 13px "Chakra Petch", sans-serif';
      ctx.fillText('GEAR', 63, 102);
      ctx.fillStyle = nitroActive ? '#7cf7e4' : '#f6c373';
      ctx.font = '700 46px "Chakra Petch", monospace';
      ctx.fillText(String(gear), 63, 138);

      const nX = W - 92;
      const nY = 86;
      const nW = 62;
      const nH = 128;
      ctx.fillStyle = 'rgba(16, 26, 33, 0.9)';
      ctx.fillRect(nX, nY, nW, nH);
      ctx.strokeStyle = nitroActive ? '#52e5cf' : 'rgba(120, 165, 180, 0.35)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(nX, nY, nW, nH);

      const nSegs = 8;
      const fillFrac = unlimitedNitro ? 1 : Math.max(0, Math.min(1, nitroRatio));
      const segGap = 4;
      const segHt = (nH - 34 - segGap * (nSegs - 1)) / nSegs;
      for (let i = 0; i < nSegs; i++) {
        const sy = nY + nH - 8 - (i + 1) * segHt - i * segGap;
        const on = (i + 0.3) / nSegs <= fillFrac;
        const pulse = unlimitedNitro && nitroActive ? 0.75 + 0.25 * Math.sin(time * 22 + i * 0.6) : 1;
        ctx.fillStyle = on
          ? nitroActive
            ? `rgba(82, 232, 208, ${pulse.toFixed(2)})`
            : unlimitedNitro
              ? '#3cbda7'
              : '#42b8c9'
          : 'rgba(120, 150, 165, 0.14)';
        ctx.fillRect(nX + 8, sy, nW - 16, segHt);
      }
      ctx.fillStyle = nitroActive ? '#8ffce9' : 'rgba(185, 205, 214, 0.75)';
      ctx.font = '700 14px "Chakra Petch", sans-serif';
      ctx.fillText(unlimitedNitro ? 'N2O ∞' : 'N2O', nX + nW / 2, nY + 14);

      const cx = 74;
      const cy = 228;
      const r = 40;
      ctx.beginPath();
      ctx.arc(cx, cy, r, Math.PI * 1.12, Math.PI * 1.88);
      ctx.strokeStyle = 'rgba(140, 170, 185, 0.34)';
      ctx.lineWidth = 6;
      ctx.stroke();

      const leanClamped = Math.max(-42, Math.min(42, leanDeg));
      const needleAng = Math.PI * 1.5 + (leanClamped / 45) * (Math.PI * 0.36);
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(needleAng) * (r - 8), cy + Math.sin(needleAng) * (r - 8));
      ctx.strokeStyle = Math.abs(leanClamped) > 22 ? '#f0a63e' : '#52d6be';
      ctx.lineWidth = 4;
      ctx.stroke();

      ctx.fillStyle = '#070c10';
      ctx.fillRect(cx - 22, cy - 22, 44, 18);
      ctx.fillStyle = '#e6eef2';
      ctx.font = '700 16px "JetBrains Mono", monospace';
      ctx.fillText(`${Math.abs(Math.round(leanDeg))}°`, cx, cy - 12);

      const distStr = distanceMeters >= 1000 ? `${(distanceMeters / 1000).toFixed(2)} KM` : `${Math.round(distanceMeters)} M`;
      ctx.fillStyle = 'rgba(155, 178, 192, 0.65)';
      ctx.font = '600 13px "Chakra Petch", sans-serif';
      ctx.fillText('ODO', W * 0.5 - 56, 224);
      ctx.fillStyle = '#e7edf0';
      ctx.font = '700 22px "JetBrains Mono", monospace';
      ctx.fillText(distStr, W * 0.5 + 14, 224);

      ctx.font = '700 16px "Chakra Petch", sans-serif';
      if (slipstreamActive) {
        ctx.fillStyle = '#6cf7df';
        ctx.fillText('DRAFTING +', W * 0.5, 72);
      } else if (inTunnel) {
        ctx.fillStyle = '#f2be42';
        ctx.fillText('TUNNEL', W * 0.5, 72);
      } else if (mode === 'competitive' && position && totalRacers) {
        ctx.fillStyle = '#f2be42';
        ctx.fillText(`POS ${position}/${totalRacers}`, W * 0.5, 72);
      } else if (mode === 'timetrial' && clockText) {
        ctx.fillStyle = '#73e2cf';
        ctx.fillText(clockText, W * 0.5, 72);
      } else {
        ctx.fillStyle = 'rgba(115, 226, 207, 0.8)';
        ctx.fillText('FREE RIDE', W * 0.5, 72);
      }

      if (hazardFlash > 0.05) {
        ctx.strokeStyle = `rgba(239, 92, 68, ${Math.min(1, hazardFlash).toFixed(2)})`;
        ctx.lineWidth = 8;
        ctx.strokeRect(4, 4, W - 8, H - 8);
      }

      tftTexture.needsUpdate = true;
    },
    updateAnimation: ({ leanAngle, steerAngle, pitchAngle, speed, nitroActive, braking = false, rainIntensity = 0, lightsOn, time, dt }) => {
      tiltPivot.rotation.z = -leanAngle;
      tiltPivot.rotation.x = pitchAngle;
      frontFork.rotation.y = steerAngle;

      wheelAngle += (speed / Math.max(0.25, wr)) * dt;
      frontWheel.rotation.x = -wheelAngle;
      rearWheel.rotation.x = -wheelAngle;

      // Animated rider gloves: throttle twist, brake squeeze, gear shift clutch pulse, & lean shift
      shiftPulse = Math.max(0, shiftPulse - dt * 4.5);
      const throttleTwist = Math.min(0.45, speed / 150 + (nitroActive ? 0.22 : 0));
      const brakePull = braking ? 0.28 : 0;

      rightHandPivot.rotation.x = -throttleTwist + brakePull * 0.35;
      rightHandPivot.position.y = 0.425 + Math.sin(time * 24) * (nitroActive ? 0.003 : 0.0012) - leanAngle * 0.018;
      rightHandPivot.position.z = 0.055 - brakePull * 0.02;

      leftHandPivot.rotation.x = -shiftPulse * 0.36;
      leftHandPivot.position.y = 0.425 + Math.sin(time * 24 + 1.2) * 0.0012 + leanAngle * 0.018;
      leftHandPivot.position.z = 0.055 - shiftPulse * 0.024;

      if (rightLeverRef.mesh) rightLeverRef.mesh.rotation.y = 0.18 + brakePull * 0.48;
      if (leftLeverRef.mesh) leftLeverRef.mesh.rotation.y = -0.18 - shiftPulse * 0.42;

      // Animated raindrop streaks drifting outward/down across cockpit windscreen
      if (rainMesh && rainCtx && rainTex && rainCanvas) {
        if (rainIntensity > 0.05 && gloveGroup.visible) {
          rainMesh.visible = true;
          (rainMesh.material as THREE.MeshBasicMaterial).opacity = Math.min(0.75, rainIntensity * 0.72);
          rainTick += dt;
          if (rainTick > 0.032) {
            rainTick = 0;
            const W = rainCanvas.width;
            const H = rainCanvas.height;
            rainCtx.clearRect(0, 0, W, H);
            rainCtx.strokeStyle = 'rgba(225, 244, 255, 0.72)';
            rainCtx.lineCap = 'round';
            const speedBoost = 1 + speed * 0.038;
            for (const d of rainDrops) {
              d.y += d.spd * 0.034 * speedBoost;
              const dx = (d.x - W * 0.5) * 0.025 * speedBoost;
              d.x += dx + leanAngle * 8;
              if (d.y > H + 12 || d.x < -10 || d.x > W + 10) {
                d.x = Math.random() * W;
                d.y = -10 - Math.random() * 24;
              }
              rainCtx.lineWidth = d.r;
              rainCtx.beginPath();
              rainCtx.moveTo(d.x, d.y);
              rainCtx.lineTo(d.x - dx * 1.4, d.y - d.len * (0.65 + speed * 0.012));
              rainCtx.stroke();
            }
            rainTex.needsUpdate = true;
          }
        } else {
          rainMesh.visible = false;
        }
      }

      for (let i = 0; i < scarfSegments.length; i++) {
        const seg = scarfSegments[i];
        const wave = Math.sin(time * (10 + speed * 0.25) - i * 1.15);
        seg.position.x = wave * (0.04 + i * 0.055) - leanAngle * (i * 0.12);
        seg.position.y = 0.64 + Math.cos(time * 9 - i * 1.2) * (0.025 + i * 0.025) - i * 0.02;
        seg.rotation.y = wave * 0.25;
      }

      for (let i = 0; i < nitroFlames.length; i++) {
        const flame = nitroFlames[i];
        flame.visible = nitroActive;
        if (nitroActive) {
          const pulse = 0.85 + Math.sin(time * 48 + i * 2.1) * 0.28;
          flame.scale.set(0.9 + pulse * 0.25, 0.9 + pulse * 0.25, pulse * 1.35);
        }
      }

      headlightLensMat.emissiveIntensity = lightsOn ? 2.6 : 0.65;
      (headlightCone.material as THREE.MeshBasicMaterial).opacity = lightsOn ? 0.1 : 0.0;
      taillightMat.emissiveIntensity = nitroActive ? 2.3 : lightsOn ? 1.55 : 0.95;
    },
    dispose: () => {
      tftTexture?.dispose();
      tftScreenMat?.dispose();
      liveryTex?.dispose();
      rainTex?.dispose();
      ghostMat?.dispose();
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
