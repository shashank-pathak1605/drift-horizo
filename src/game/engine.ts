import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  DAY_CYCLE_SECONDS,
  createIndependentWorldTimers,
  evaluateDayNightCycle,
  IndependentWorldTimers,
  stepIndependentWorldTimers,
} from './atmosphere';
import {
  CHAMPIONSHIP_POINTS,
  CHAMPIONSHIP_STAGES,
  DEFAULT_WORLD,
  RIVAL_ROSTER,
  ROAD_HALF_WIDTH,
  TIME_TRIAL_DISTANCE,
  computeEffectiveStats,
  getBike,
  getDefaultColorsForBike,
  getDefaultUpgrades,
  getDifficulty,
  getRoad,
  getSeason,
  getTerrain,
  getTimeTrialMedal,
  getTimeTrialTargets,
  getWeather,
} from './catalog';
import { EngineAudio, UiSoundKind } from './audio';
import { BikeRig, createBikeRig } from './bikeModel';
import { checkHazardCollision, generateRaceHazards } from './hazards';
import {
  PlayerPhysicsState,
  computeStandings,
  createInitialPlayerState,
  roadCenterX,
  roadElevationY,
  roadSlopeY,
  roadTangentX,
  stepAiRacers,
  stepPlayerPhysics,
} from './physics';
import {
  createCheckerBannerTexture,
  createContactShadowTexture,
  createFoliagePbrTextures,
  createHazardTexture,
  createRainRippleNormalMap,
  createRoadTextures,
  createTerrainPbrTextures,
  PbrSurfaceMaps,
  RoadTextureSet,
} from './textures';
import {
  AiRacerState,
  BikeColors,
  DifficultyId,
  EndlessCustomPool,
  GameMode,
  HazardKind,
  HudSnapshot,
  InputState,
  RoadHazard,
  SaveData,
  ScreenState,
  TerrainPropKind,
  WorldSelection,
} from './types';
import {
  createFinishGantry,
  createGuidepostGeometry,
  getBiomePropDefinition,
  getRoadsideFloraGeometry,
} from './worldBuilder';

const ROAD_SEGMENTS = 84;
const ROAD_LOOKBACK = 22;
const ROAD_LOOKAHEAD = 265;
const TERRAIN_SIDE_VERTS = 14;
const TERRAIN_HALF_SPAN = 145;
const PROP_COUNT = 140;
const PROP_SPACING = 3.4;
const FLORA_COUNT = 112;
const FLORA_SPACING = 2.4;
const GUARDRAIL_COUNT = 96;
const GUARDRAIL_SPACING = 5.4;
const HAZARD_MESH_POOL = 28;
const WIND_STREAK_COUNT = 44;
const WEATHER_PARTICLE_COUNT = 320;
const DUST_PARTICLE_COUNT = 48;
const STAR_COUNT = 320;

export interface GameEngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onScreenStateChange: (state: ScreenState) => void;
  onRaceFinished: (snapshot: HudSnapshot) => void;
}

interface RivalRigEntry {
  state: AiRacerState;
  rig: BikeRig;
}

function damp(current: number, target: number, lambda: number, dt: number): number {
  return target + (current - target) * Math.exp(-lambda * dt);
}

export class HorizonDriftEngine {
  private container: HTMLElement;
  private callbacks: GameEngineCallbacks;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private maxAnisotropy: number;

  private sunLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private fog: THREE.FogExp2;

  private skyMesh: THREE.Mesh;
  private skyShaderMat: THREE.ShaderMaterial;
  private mountainRingMesh: THREE.Mesh;
  private mountainShaderMat: THREE.ShaderMaterial;
  private sunDiscMesh: THREE.Mesh;
  private sunDiscMat: THREE.MeshBasicMaterial;
  private moonDiscMesh: THREE.Mesh;
  private moonDiscMat: THREE.MeshBasicMaterial;
  private starPoints: THREE.Points;
  private starMat: THREE.PointsMaterial;
  private sunDirVec = new THREE.Vector3(0.35, 0.55, -0.75).normalize();

  private roadGeo: THREE.BufferGeometry;
  private roadMat: THREE.MeshStandardMaterial;
  private roadMesh: THREE.Mesh;
  private roadOverlayMat: THREE.MeshStandardMaterial;
  private roadOverlayMesh: THREE.Mesh;
  private puddleMesh: THREE.Mesh;
  private puddleMat: THREE.ShaderMaterial;
  private roadTexCache = new Map<string, RoadTextureSet>();
  private activeRoadId = '';
  private targetRoadId = '';
  private roadFadeAlpha = 0;
  private blendRoadWetness = 0;

  private reflectionRT: THREE.WebGLRenderTarget;
  private reflectCamera: THREE.PerspectiveCamera;
  private reflectBiasMatrix = new THREE.Matrix4().set(
    0.5, 0.0, 0.0, 0.5,
    0.0, 0.5, 0.0, 0.5,
    0.0, 0.0, 0.5, 0.5,
    0.0, 0.0, 0.0, 1.0,
  );
  private reflectTextureMatrix = new THREE.Matrix4();
  private rainRippleTex: THREE.DataTexture;
  private terrainPbr: PbrSurfaceMaps;
  private barkPbr: PbrSurfaceMaps;
  private foliagePbr: PbrSurfaceMaps;
  private propAoMesh: THREE.InstancedMesh;

  private terrainGeo: THREE.BufferGeometry;
  private terrainMat: THREE.MeshStandardMaterial;
  private terrainMesh: THREE.Mesh;

  private waterMesh: THREE.Mesh;
  private waterShaderMat: THREE.ShaderMaterial;
  private waterOpacity = 0;
  private blendWaterFactor = 0;

  private trunkMesh: THREE.InstancedMesh;
  private canopyMesh: THREE.InstancedMesh;
  private trunkMat: THREE.MeshStandardMaterial;
  private canopyMat: THREE.MeshStandardMaterial;
  private propSlotAssignments: Float32Array;
  private propCurrentKind: TerrainPropKind = 'pine';
  private propTargetKind: TerrainPropKind = 'pine';
  private propTransitionWave = 1; // 0..1 smooth staggered biome transition
  private propSwappedAt = 0;

  private floraMesh: THREE.InstancedMesh;
  private floraMat: THREE.MeshStandardMaterial;
  private postMesh: THREE.InstancedMesh;
  private guardrailMesh: THREE.InstancedMesh;
  private guardrailMat: THREE.MeshStandardMaterial;

  private hazardTextures: Record<HazardKind, THREE.CanvasTexture>;
  private hazardMaterials: Record<HazardKind, THREE.MeshBasicMaterial>;
  private hazardGeo: THREE.PlaneGeometry;
  private hazardMeshes: THREE.Mesh[] = [];
  private hazards: RoadHazard[] = [];

  private windStreakLines: THREE.LineSegments;
  private windStreakGeo: THREE.BufferGeometry;
  private windStreakMat: THREE.LineBasicMaterial;
  private windStreakData: Float32Array;

  private finishGantry: THREE.Group;
  private contactShadowTex: THREE.CanvasTexture;
  private playerRig: BikeRig;
  private currentBikeId = '';
  private rivalRigs: RivalRigEntry[] = [];

  private weatherPoints: THREE.Points;
  private weatherGeo: THREE.BufferGeometry;
  private weatherMat: THREE.PointsMaterial;
  private weatherPositions: Float32Array;
  private blendedWeatherOpacity = 0;
  private blendedWeatherSize = 0.25;

  private dustMesh: THREE.InstancedMesh;
  private dustAges: Float32Array;
  private dustVel: Float32Array;
  private dustPos: Float32Array;
  private dustCursor = 0;

  // Smoothly blended world color/geometry state (eliminates sudden jumps)
  private blendSkyTop = new THREE.Color('#2f72ab');
  private blendSkyBottom = new THREE.Color('#c9e2f2');
  private blendFogColor = new THREE.Color('#c7dfe9');
  private blendFogDensity = 0.003;
  private blendGround = new THREE.Color('#6ea35c');
  private blendGroundAlt = new THREE.Color('#5c8f4d');
  private blendHill = new THREE.Color('#7a9e73');
  private blendPropPrimary = new THREE.Color('#245236');
  private blendPropSecondary = new THREE.Color('#356c47');
  private blendTrunkColor = new THREE.Color('#5c4636');
  private blendSunColor = new THREE.Color('#ffecc4');
  private blendSunIntensity = 2.3;
  private blendHemiSky = new THREE.Color('#7ab8e8');
  private blendHemiGround = new THREE.Color('#5d7549');
  private blendHemiIntensity = 0.85;
  private blendRoadRoughness = 0.78;
  private blendRoadMetalness = 0.02;
  private blendWaterColor = new THREE.Color('#3c96a8');
  private blendHillHeight = 16;
  private blendHillFreq = 0.018;
  private blendCurveScale = 1.0;

  private dayTime = 0.42; // starts in crisp cozy late-morning sun
  private currentNightFactor = 0;
  private currentDayPhaseLabel: 'Dawn' | 'Day' | 'Dusk' | 'Night' = 'Day';
  private blendCloudCover = 0.36;

  private audio = new EngineAudio();
  private resizeObserver: ResizeObserver;

  private mode: GameMode = 'endless';
  private screenState: ScreenState = 'title';
  private garageMode = false;
  private garageOrbitAngle = 0.72;
  private world: WorldSelection = { ...DEFAULT_WORLD };
  private endlessPool: EndlessCustomPool | undefined = undefined;
  private difficultyId: DifficultyId = 'normal';
  private worldTimers: IndependentWorldTimers = createIndependentWorldTimers();
  private saveData: SaveData;

  private playerState: PlayerPhysicsState;
  private input: InputState = { left: false, right: false, nitro: false, brake: false };
  private stageRound = 1;
  private targetDistanceMeters = TIME_TRIAL_DISTANCE;
  private elapsedSec = 0;
  private terrainsVisitedSet = new Set<string>();
  private playerFinishTime: number | null = null;
  private rivalFinishTimes: Record<string, number | null> = {};
  private simTime = 0;
  private hudEmitAccum = 0;

  // Ultra-realistic FPV cockpit dynamics (2nd-order suspension spring, multi-harmonic jitter, hazard feedback)
  private fpvJoltPitch = 0;
  private fpvJoltPitchVel = 0;
  private fpvJoltRoll = 0;
  private fpvJoltRollVel = 0;
  private fpvShake = 0;
  private lastCockpitVibX = 0;
  private lastCockpitVibY = 0;
  private currentGear = 1;
  private currentRpmRatio = 0.3;
  private lastSpeedForAccel = 14;
  private hazardHitKind: HazardKind | null = null;
  private hazardHitTimer = 0;
  private lastHazardIntensity = 0;

  private camPos = new THREE.Vector3(0, 4.5, 9);
  private camLook = new THREE.Vector3(0, 1.5, -18);
  private frameId = 0;
  private lastFrameTs = 0;
  private disposed = false;

  // Reusable math scratch objects (zero per-frame allocations)
  private _dummy = new THREE.Object3D();
  private _vec3A = new THREE.Vector3();
  private _vec3B = new THREE.Vector3();
  private _vec3C = new THREE.Vector3();
  private _colorA = new THREE.Color();
  private _colorB = new THREE.Color();
  private _colorC = new THREE.Color();
  private _quatA = new THREE.Quaternion();

  constructor(container: HTMLElement, initialSave: SaveData, callbacks: GameEngineCallbacks) {
    this.container = container;
    this.saveData = initialSave;
    this.callbacks = callbacks;

    this.isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    const width = Math.max(320, container.clientWidth || window.innerWidth);
    const height = Math.max(240, container.clientHeight || window.innerHeight);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(width, height);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.94;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const canvas = this.renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.setAttribute('data-testid', 'game-canvas');
    container.innerHTML = '';
    container.appendChild(canvas);

    this.maxAnisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy() || 1);

    this.scene = new THREE.Scene();
    this.fog = new THREE.FogExp2(0xc7dfe9, 0.003);
    this.scene.fog = this.fog;

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(64, width / height, 0.12, 440);
    this.camera.position.copy(this.camPos);

    this.hemiLight = new THREE.HemisphereLight(0x7ab8e8, 0x5d7549, 0.85);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xffecc4, 2.3);
    this.sunLight.position.set(35, 55, 18);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.width = 2048;
    this.sunLight.shadow.mapSize.height = 2048;
    this.sunLight.shadow.camera.near = 6;
    this.sunLight.shadow.camera.far = 150;
    this.sunLight.shadow.camera.left = -26;
    this.sunLight.shadow.camera.right = 26;
    this.sunLight.shadow.camera.top = 26;
    this.sunLight.shadow.camera.bottom = -26;
    this.sunLight.shadow.bias = -0.0004;
    this.sunLight.shadow.normalBias = 0.035;
    this.sunLight.shadow.radius = 3.8;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // Opposite rim/fill directional light for crisp silhouette separation across bike, hills & trees
    this.rimLight = new THREE.DirectionalLight(0x9bc4f0, 0.55);
    this.rimLight.position.set(-28, 22, -45);
    this.scene.add(this.rimLight);

    // Animated Procedural GLSL Sky Dome Shader (Rayleigh/Mie scattering + drifting fBM clouds)
    this.skyShaderMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        uTopColor: { value: new THREE.Color('#2f72ab') },
        uHorizonColor: { value: new THREE.Color('#c9e2f2') },
        uSunColor: { value: new THREE.Color('#fff2c4') },
        uSunDir: { value: this.sunDirVec.clone() },
        uTime: { value: 0 },
        uCloudCover: { value: 0.36 },
        uCloudTint: { value: new THREE.Color('#ffffff') },
        uDaylight: { value: 1.0 },
      },
      vertexShader: `
        varying vec3 vLocalDir;
        void main() {
          vLocalDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uTopColor;
        uniform vec3 uHorizonColor;
        uniform vec3 uSunColor;
        uniform vec3 uSunDir;
        uniform float uTime;
        uniform float uCloudCover;
        uniform vec3 uCloudTint;
        uniform float uDaylight;
        varying vec3 vLocalDir;

        float hash21(vec2 p) {
          p = fract(p * vec2(234.34, 435.345));
          p += dot(p, p + 34.23);
          return fract(p.x * p.y);
        }

        float valueNoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          float a = hash21(i);
          float b = hash21(i + vec2(1.0, 0.0));
          float c = hash21(i + vec2(0.0, 1.0));
          float d = hash21(i + vec2(1.0, 1.0));
          return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
        }

        float fbm(vec2 p) {
          float v = 0.0;
          float amp = 0.5;
          mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
          for (int i = 0; i < 4; i++) {
            v += amp * valueNoise(p);
            p = rot * p * 2.03 + vec2(17.1, 31.7);
            amp *= 0.5;
          }
          return v;
        }

        void main() {
          vec3 dir = normalize(vLocalDir);
          float elev = max(dir.y, 0.0);

          // Rayleigh vertical atmospheric gradient
          float skyGrad = pow(elev, 0.56);
          vec3 col = mix(uHorizonColor, uTopColor, skyGrad);

          // Warm Mie scattering halo near sun direction
          float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
          float mieHalo = pow(sunDot, 6.0) * 0.34 + pow(sunDot, 42.0) * 0.52;
          float horizonBoost = 1.0 - smoothstep(0.0, 0.48, elev);
          col += uSunColor * mieHalo * (0.45 + horizonBoost * 0.65) * (0.28 + uDaylight * 0.72);

          // Soft drifting procedural fBM cloud deck projected onto curved sky plane
          if (dir.y > 0.015) {
            vec2 cloudUv = dir.xz / (dir.y + 0.22) * 1.12 + vec2(uTime * 0.012, -uTime * 0.006);
            float n = fbm(cloudUv);
            float detail = valueNoise(cloudUv * 2.9 + vec2(uTime * 0.018, 0.0));
            float rawC = n * 0.78 + detail * 0.22;
            float density = smoothstep(0.68 - uCloudCover * 0.36, 0.86 - uCloudCover * 0.18, rawC);
            density *= smoothstep(0.015, 0.15, dir.y);

            float ridge = smoothstep(0.42, 0.82, rawC);
            vec3 cloudShadow = mix(uHorizonColor * 0.72, uTopColor * 0.62, 0.35);
            vec3 cloudLit = mix(uCloudTint, uSunColor * 1.14, smoothstep(0.1, 0.9, sunDot) * 0.52 + ridge * 0.28);
            vec3 cloudCol = mix(cloudShadow, cloudLit, 0.32 + ridge * 0.68 * (0.4 + uDaylight * 0.6));
            col = mix(col, cloudCol, clamp(density * (0.68 + uCloudCover * 0.32), 0.0, 0.94));
          }

          // Subtle soft haze band right along horizon line
          float haze = exp(-max(abs(dir.y), 0.0) * 12.0) * 0.22;
          col = mix(col, uHorizonColor, haze);

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    this.skyMesh = new THREE.Mesh(new THREE.SphereGeometry(320, 28, 18), this.skyShaderMat);
    this.scene.add(this.skyMesh);

    // Procedural GLSL Distant Mountain Horizon Ring (3 layered fBM ridges with true aerial perspective)
    this.mountainShaderMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      transparent: true,
      depthWrite: false,
      fog: false,
      uniforms: {
        uTopColor: { value: new THREE.Color('#2f72ab') },
        uHorizonColor: { value: new THREE.Color('#c9e2f2') },
        uSunColor: { value: new THREE.Color('#fff2c4') },
        uSunDir: { value: this.sunDirVec.clone() },
        uHillColor: { value: new THREE.Color('#6a886b') },
        uDaylight: { value: 1.0 },
        uScrollZ: { value: 0.0 },
      },
      vertexShader: `
        varying vec3 vWorldDir;
        varying float vHeightFrac;
        void main() {
          vWorldDir = normalize(position);
          vHeightFrac = clamp((position.y + 18.0) / 108.0, 0.0, 1.0);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uTopColor;
        uniform vec3 uHorizonColor;
        uniform vec3 uSunColor;
        uniform vec3 uSunDir;
        uniform vec3 uHillColor;
        uniform float uDaylight;
        uniform float uScrollZ;
        varying vec3 vWorldDir;
        varying float vHeightFrac;

        float hash11(float p) {
          p = fract(p * 0.1031);
          p *= p + 33.33;
          p *= p + p;
          return fract(p);
        }

        float noise1D(float x) {
          float i = floor(x);
          float f = fract(x);
          f = f * f * (3.0 - 2.0 * f);
          return mix(hash11(i), hash11(i + 1.0), f);
        }

        float ridgeFbm(float x) {
          float v = 0.0;
          float amp = 0.52;
          float freq = 1.0;
          for (int i = 0; i < 4; i++) {
            float n = 1.0 - abs(noise1D(x * freq) * 2.0 - 1.0);
            v += n * n * amp;
            freq *= 2.07;
            amp *= 0.48;
          }
          return v;
        }

        void main() {
          float ang = atan(vWorldDir.x, -vWorldDir.z);
          float shift = uScrollZ * 0.00018;

          // Three parallax mountain silhouettes for rich horizon depth
          float rFar = 0.34 + ridgeFbm(ang * 4.2 + 2.1 + shift * 0.35) * 0.44;
          float rMid = 0.21 + ridgeFbm(ang * 6.8 + 11.4 + shift * 0.7) * 0.36;
          float rNear = 0.10 + ridgeFbm(ang * 10.5 + 23.8 + shift) * 0.26;

          float sunDot = max(dot(normalize(vWorldDir), normalize(uSunDir)), 0.0);
          vec3 rimGlow = uSunColor * pow(sunDot, 5.0) * 0.35 * (0.3 + uDaylight * 0.7);

          vec3 colFar = mix(uHorizonColor, mix(uHillColor, uTopColor, 0.45), 0.38) + rimGlow * 0.7;
          vec3 colMid = mix(uHorizonColor, uHillColor * 0.92, 0.62) + rimGlow * 0.45;
          vec3 colNear = mix(uHorizonColor, uHillColor * 0.72, 0.84) + rimGlow * 0.25;

          float alpha = 0.0;
          vec3 col = uHorizonColor;

          if (vHeightFrac < rFar) {
            float edge = smoothstep(rFar, rFar - 0.018, vHeightFrac);
            float snow = smoothstep(rFar - 0.08, rFar - 0.01, vHeightFrac) * (0.4 + uDaylight * 0.6);
            vec3 farShaded = mix(colFar, mix(vec3(0.95, 0.97, 1.0), uSunColor, 0.22), snow * 0.42);
            col = mix(col, farShaded, edge);
            alpha = max(alpha, edge * 0.82);
          }
          if (vHeightFrac < rMid) {
            float edge = smoothstep(rMid, rMid - 0.016, vHeightFrac);
            float ridgeCrest = smoothstep(rMid - 0.05, rMid, vHeightFrac);
            vec3 midShaded = colMid + rimGlow * ridgeCrest * 0.5;
            col = mix(col, midShaded, edge);
            alpha = max(alpha, edge * 0.90);
          }
          if (vHeightFrac < rNear) {
            float edge = smoothstep(rNear, rNear - 0.015, vHeightFrac);
            float valleyMist = exp(-vHeightFrac * 9.0) * 0.38;
            vec3 nearShaded = mix(colNear, uHorizonColor, valleyMist);
            col = mix(col, nearShaded, edge);
            alpha = max(alpha, edge * 0.96);
          }

          if (alpha < 0.01) discard;
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });
    const mGeo = new THREE.CylinderGeometry(280, 280, 108, 96, 1, true);
    this.mountainRingMesh = new THREE.Mesh(mGeo, this.mountainShaderMat);
    this.mountainRingMesh.renderOrder = -1;
    this.scene.add(this.mountainRingMesh);

    // Celestial Sun & Moon discs
    this.sunDiscMat = new THREE.MeshBasicMaterial({
      color: 0xfff0b8,
      fog: false,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
    });
    this.sunDiscMesh = new THREE.Mesh(new THREE.CircleGeometry(14, 24), this.sunDiscMat);
    this.scene.add(this.sunDiscMesh);

    this.moonDiscMat = new THREE.MeshBasicMaterial({
      color: 0xdce6fa,
      fog: false,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    this.moonDiscMesh = new THREE.Mesh(new THREE.CircleGeometry(8.5, 24), this.moonDiscMat);
    this.scene.add(this.moonDiscMesh);

    // Starfield fading smoothly in during twilight & night
    const starPositions = new Float32Array(STAR_COUNT * 3);
    for (let i = 0; i < STAR_COUNT; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI * 0.46; // upper sky dome
      const r = 285;
      starPositions[i * 3] = Math.sin(phi) * Math.cos(theta) * r;
      starPositions[i * 3 + 1] = Math.cos(phi) * r + 10;
      starPositions[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * r;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    this.starMat = new THREE.PointsMaterial({
      color: 0xf4f7ff,
      size: 1.5,
      transparent: true,
      opacity: 0,
      fog: false,
      depthWrite: false,
    });
    this.starPoints = new THREE.Points(starGeo, this.starMat);
    this.starPoints.frustumCulled = false;
    this.scene.add(this.starPoints);

    // Procedural PBR surface maps (normal, roughness, ambient occlusion) + rain ripple normals
    this.terrainPbr = createTerrainPbrTextures(this.maxAnisotropy);
    this.barkPbr = createFoliagePbrTextures(this.maxAnisotropy, true);
    this.foliagePbr = createFoliagePbrTextures(this.maxAnisotropy, false);
    this.rainRippleTex = createRainRippleNormalMap(128, this.maxAnisotropy);

    // Off-screen planar reflection render target for rain puddles
    const rtSize = this.isSoftwareGl ? 256 : 512;
    this.reflectionRT = new THREE.WebGLRenderTarget(rtSize, rtSize, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      type: THREE.UnsignedByteType,
      depthBuffer: true,
      stencilBuffer: false,
    });
    this.reflectCamera = new THREE.PerspectiveCamera(64, width / height, 0.12, 440);

    // Primary + Cross-Fade Overlay Road Ribbons (with normals + uv1 for AO)
    const roadVertCount = (ROAD_SEGMENTS + 1) * 2;
    const roadPositions = new Float32Array(roadVertCount * 3);
    const roadNormals = new Float32Array(roadVertCount * 3);
    const roadUvs = new Float32Array(roadVertCount * 2);
    const roadUv1s = new Float32Array(roadVertCount * 2);
    const roadIndices: number[] = [];
    for (let i = 0; i < ROAD_SEGMENTS; i++) {
      const a = i * 2;
      roadIndices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    this.roadGeo = new THREE.BufferGeometry();
    this.roadGeo.setAttribute('position', new THREE.BufferAttribute(roadPositions, 3));
    this.roadGeo.setAttribute('normal', new THREE.BufferAttribute(roadNormals, 3));
    this.roadGeo.setAttribute('uv', new THREE.BufferAttribute(roadUvs, 2));
    this.roadGeo.setAttribute('uv1', new THREE.BufferAttribute(roadUv1s, 2));
    this.roadGeo.setIndex(roadIndices);

    this.roadMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 1.0, // modulated per-texel by roughnessMap
      metalness: 0.04,
      normalScale: new THREE.Vector2(1.05, 1.05),
      aoMapIntensity: 0.92,
      envMapIntensity: 0.85,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    this.roadMesh = new THREE.Mesh(this.roadGeo, this.roadMat);
    this.roadMesh.receiveShadow = true;
    this.roadMesh.frustumCulled = false;
    this.scene.add(this.roadMesh);

    this.roadOverlayMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 1.0,
      metalness: 0.04,
      normalScale: new THREE.Vector2(1.05, 1.05),
      aoMapIntensity: 0.92,
      envMapIntensity: 0.85,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    this.roadOverlayMesh = new THREE.Mesh(this.roadGeo, this.roadOverlayMat);
    this.roadOverlayMesh.position.y = 0.01;
    this.roadOverlayMesh.visible = false;
    this.roadOverlayMesh.receiveShadow = true;
    this.roadOverlayMesh.frustumCulled = false;
    this.scene.add(this.roadOverlayMesh);

    // Rain Puddles + True Planar Reflection Overlay Shader
    this.puddleMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
      uniforms: {
        uReflectionMap: { value: this.reflectionRT.texture },
        uPuddleMask: { value: this.rainRippleTex },
        uRippleNormal: { value: this.rainRippleTex },
        uTextureMatrix: { value: this.reflectTextureMatrix },
        uTime: { value: 0 },
        uWetness: { value: 0 },
        uFogColor: { value: new THREE.Color('#c7dfe9') },
        uFogDensity: { value: 0.003 },
        uWaterTint: { value: new THREE.Color('#0f1922') },
      },
      vertexShader: `
        uniform mat4 uTextureMatrix;
        varying vec2 vUv;
        varying vec4 vReflectCoord;
        varying vec3 vWorldPos;
        void main() {
          vUv = uv;
          vec4 worldPos = modelMatrix * vec4(position, 1.0);
          vWorldPos = worldPos.xyz;
          vReflectCoord = uTextureMatrix * worldPos;
          gl_Position = projectionMatrix * viewMatrix * worldPos;
        }
      `,
      fragmentShader: `
        uniform sampler2D uReflectionMap;
        uniform sampler2D uPuddleMask;
        uniform sampler2D uRippleNormal;
        uniform float uTime;
        uniform float uWetness;
        uniform vec3 uFogColor;
        uniform float uFogDensity;
        uniform vec3 uWaterTint;

        varying vec2 vUv;
        varying vec4 vReflectCoord;
        varying vec3 vWorldPos;

        void main() {
          // Organic puddle basin height threshold driven by rain wetness
          float maskSample = texture2D(uPuddleMask, vec2(vUv.x, vUv.y * 0.65)).r;
          float secondSample = texture2D(uPuddleMask, vec2(fract(vUv.x * 1.35 + 0.17), vUv.y * 0.28 + 0.41)).r;
          float basin = mix(maskSample, secondSample, 0.42);
          float threshold = mix(0.90, 0.25, clamp(uWetness, 0.0, 1.0));
          float puddle = smoothstep(threshold - 0.11, threshold + 0.06, basin);

          // Subtle dry road edge margin so puddles pool cleanly on the road crown
          float edgeClear = smoothstep(0.03, 0.13, min(vUv.x, 1.0 - vUv.x));
          puddle *= edgeClear;
          if (puddle < 0.015) discard;

          // Dual scrolling raindrop ripple normal samples (gentle distortion preserves crisp tree/sky reflection)
          vec2 ripUvA = vWorldPos.xz * 0.2 + vec2(uTime * 0.022, -uTime * 0.016);
          vec2 ripUvB = vWorldPos.xz * 0.34 + vec2(-uTime * 0.018, uTime * 0.026);
          vec3 nA = texture2D(uRippleNormal, ripUvA).xyz * 2.0 - 1.0;
          vec3 nB = texture2D(uRippleNormal, ripUvB).xyz * 2.0 - 1.0;
          vec2 rippleOffset = (nA.xy * 0.56 + nB.xy * 0.44) * 0.010 * clamp(uWetness, 0.0, 1.0);

          // Projected planar reflection UV with ripple perturbation
          vec2 reflUv = vReflectCoord.xy / max(0.0001, vReflectCoord.w) + rippleOffset;
          reflUv = clamp(reflUv, vec2(0.003), vec2(0.997));
          vec3 reflColor = texture2D(uReflectionMap, reflUv).rgb;

          // Schlick Fresnel so grazing road views mirror the sky, clouds, sun & trees crisply
          vec3 viewDir = normalize(cameraPosition - vWorldPos);
          vec3 surfNorm = normalize(vec3(rippleOffset.x * 18.0, 1.0, rippleOffset.y * 18.0));
          float ndotv = max(dot(surfNorm, viewDir), 0.0);
          float fresnel = 0.38 + 0.62 * pow(1.0 - ndotv, 2.2);

          // Subtle raindrop glint + dark mirror-pool contrast
          float specSpark = pow(max(dot(nA + nB, vec3(0.0, 0.35, 1.0)), 0.0), 14.0) * 0.14;
          vec3 col = mix(uWaterTint, reflColor, 0.52 + fresnel * 0.46) + vec3(specSpark);

          // Match scene exponential squared fog so distant puddles dissolve into horizon mist
          float dist = length(cameraPosition - vWorldPos);
          float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * dist * dist);
          col = mix(col, uFogColor, clamp(fogFactor, 0.0, 1.0));

          float alpha = puddle * clamp(uWetness * 1.18, 0.0, 0.96) * (0.58 + fresnel * 0.38);
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });
    this.puddleMesh = new THREE.Mesh(this.roadGeo, this.puddleMat);
    this.puddleMesh.position.y = 0.022;
    this.puddleMesh.visible = false;
    this.puddleMesh.frustumCulled = false;
    this.puddleMesh.renderOrder = 2;
    this.scene.add(this.puddleMesh);

    // Flanking rolling terrain mesh (vertex colored + world-space PBR uv/uv1)
    const cols = TERRAIN_SIDE_VERTS * 2;
    const terrainVertCount = (ROAD_SEGMENTS + 1) * cols;
    const terrainPositions = new Float32Array(terrainVertCount * 3);
    const terrainColors = new Float32Array(terrainVertCount * 3);
    const terrainUvs = new Float32Array(terrainVertCount * 2);
    const terrainUv1s = new Float32Array(terrainVertCount * 2);
    const terrainIndices: number[] = [];
    for (let r = 0; r < ROAD_SEGMENTS; r++) {
      for (let side = 0; side < 2; side++) {
        const baseOffset = side * TERRAIN_SIDE_VERTS;
        for (let c = 0; c < TERRAIN_SIDE_VERTS - 1; c++) {
          const i0 = r * cols + baseOffset + c;
          const i1 = i0 + 1;
          const i2 = (r + 1) * cols + baseOffset + c;
          const i3 = i2 + 1;
          if (side === 0) {
            terrainIndices.push(i0, i2, i1, i1, i2, i3);
          } else {
            terrainIndices.push(i0, i1, i2, i1, i3, i2);
          }
        }
      }
    }
    this.terrainGeo = new THREE.BufferGeometry();
    this.terrainGeo.setAttribute('position', new THREE.BufferAttribute(terrainPositions, 3));
    this.terrainGeo.setAttribute('color', new THREE.BufferAttribute(terrainColors, 3));
    this.terrainGeo.setAttribute('uv', new THREE.BufferAttribute(terrainUvs, 2));
    this.terrainGeo.setAttribute('uv1', new THREE.BufferAttribute(terrainUv1s, 2));
    this.terrainGeo.setIndex(terrainIndices);

    this.terrainMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      normalMap: this.terrainPbr.normalMap,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughnessMap: this.terrainPbr.roughnessMap,
      roughness: 1.0,
      aoMap: this.terrainPbr.aoMap,
      aoMapIntensity: 0.72,
      metalness: 0.0,
      flatShading: false,
    });
    this.terrainMesh = new THREE.Mesh(this.terrainGeo, this.terrainMat);
    this.terrainMesh.receiveShadow = true;
    this.terrainMesh.frustumCulled = false;
    this.scene.add(this.terrainMesh);

    // Animated Fresnel GLSL coastal/lake water shader (matches sky reflections & horizon fog)
    this.waterShaderMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        uTime: { value: 0 },
        uOpacity: { value: 0 },
        uWaterColor: { value: new THREE.Color('#2c7d96') },
        uSkyColor: { value: new THREE.Color('#b6dcf0') },
        uSunColor: { value: new THREE.Color('#fff2c4') },
        uSunDir: { value: this.sunDirVec.clone() },
        uFogColor: { value: new THREE.Color('#c7dfe9') },
        uFogDensity: { value: 0.003 },
      },
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uOpacity;
        uniform vec3 uWaterColor;
        uniform vec3 uSkyColor;
        uniform vec3 uSunColor;
        uniform vec3 uSunDir;
        uniform vec3 uFogColor;
        uniform float uFogDensity;
        varying vec3 vWorldPos;

        void main() {
          vec2 p = vWorldPos.xz;
          float w1 = sin(p.x * 0.24 + uTime * 1.45) * cos(p.y * 0.19 - uTime * 1.05);
          float w2 = sin(p.x * 0.58 - p.y * 0.42 + uTime * 2.2) * 0.45;
          float w3 = cos(p.x * 0.11 + p.y * 0.13 + uTime * 0.72) * 0.6;
          vec3 n = normalize(vec3((w1 + w2) * 0.08, 1.0, (w2 - w3) * 0.08));

          vec3 viewDir = normalize(cameraPosition - vWorldPos);
          float ndotv = max(dot(n, viewDir), 0.0);
          float fresnel = 0.22 + 0.78 * pow(1.0 - ndotv, 3.0);

          vec3 deepCol = uWaterColor * 0.68;
          vec3 col = mix(deepCol, uSkyColor, fresnel * 0.82);

          vec3 reflDir = reflect(-normalize(uSunDir), n);
          float sunSpec = pow(max(dot(reflDir, viewDir), 0.0), 48.0) * 1.15;
          float broadGlint = pow(max(dot(reflDir, viewDir), 0.0), 8.0) * 0.22;
          col += uSunColor * (sunSpec + broadGlint);

          // Soft coastal shimmer foam crests
          float crest = smoothstep(0.95, 1.35, w1 + w2 + 0.15) * 0.18;
          col = mix(col, vec3(0.92, 0.97, 1.0), crest);

          float dist = length(cameraPosition - vWorldPos);
          float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * dist * dist);
          col = mix(col, uFogColor, clamp(fogFactor, 0.0, 1.0));

          gl_FragColor = vec4(col, uOpacity * (0.78 + fresnel * 0.2));
        }
      `,
    });
    this.waterMesh = new THREE.Mesh(new THREE.PlaneGeometry(540, 440), this.waterShaderMat);
    this.waterMesh.rotation.x = -Math.PI / 2;
    this.waterMesh.visible = false;
    this.scene.add(this.waterMesh);

    // Instanced Biome Props with bark/foliage PBR maps (normal, roughness, AO)
    const initialPropDef = getBiomePropDefinition('pine');
    this.trunkMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      normalMap: this.barkPbr.normalMap,
      normalScale: new THREE.Vector2(1.0, 1.0),
      roughnessMap: this.barkPbr.roughnessMap,
      roughness: 1.0,
      aoMap: this.barkPbr.aoMap,
      aoMapIntensity: 0.75,
      metalness: 0.02,
    });
    this.canopyMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      normalMap: this.foliagePbr.normalMap,
      normalScale: new THREE.Vector2(0.9, 0.9),
      roughnessMap: this.foliagePbr.roughnessMap,
      roughness: 1.0,
      aoMap: this.foliagePbr.aoMap,
      aoMapIntensity: 0.85,
      metalness: 0.02,
      flatShading: false,
    });
    this.trunkMesh = new THREE.InstancedMesh(initialPropDef.trunkGeo, this.trunkMat, PROP_COUNT);
    this.canopyMesh = new THREE.InstancedMesh(initialPropDef.canopyGeo, this.canopyMat, PROP_COUNT);
    this.trunkMesh.frustumCulled = false;
    this.canopyMesh.frustumCulled = false;
    this.trunkMesh.castShadow = !this.isSoftwareGl;
    this.canopyMesh.castShadow = !this.isSoftwareGl;
    this.trunkMesh.receiveShadow = !this.isSoftwareGl;
    this.canopyMesh.receiveShadow = !this.isSoftwareGl;
    this.scene.add(this.trunkMesh);
    this.scene.add(this.canopyMesh);
    this.propSlotAssignments = new Float32Array(PROP_COUNT).fill(-999);
    this.propCurrentKind = 'pine';
    this.propTargetKind = 'pine';

    // Roadside secondary low flora shrubs/tufts along verges for crisp ground-level parallax
    const floraGeo = getRoadsideFloraGeometry();
    this.floraMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      normalMap: this.foliagePbr.normalMap,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughnessMap: this.foliagePbr.roughnessMap,
      roughness: 1.0,
      aoMap: this.foliagePbr.aoMap,
      aoMapIntensity: 0.78,
      metalness: 0.0,
    });
    this.floraMesh = new THREE.InstancedMesh(floraGeo, this.floraMat, FLORA_COUNT);
    this.floraMesh.frustumCulled = false;
    this.floraMesh.receiveShadow = !this.isSoftwareGl;
    this.scene.add(this.floraMesh);

    // Beveled roadside guideposts with warm reflector caps
    const postGeo = createGuidepostGeometry();
    const postMat = new THREE.MeshStandardMaterial({ color: 0xe8e0cf, roughness: 0.62 });
    this.postMesh = new THREE.InstancedMesh(postGeo, postMat, 36);
    this.postMesh.frustumCulled = false;
    this.postMesh.castShadow = !this.isSoftwareGl;
    this.scene.add(this.postMesh);

    // Continuous sleek low racing guardrails marking hard lane boundary in Competitive & Time Trial modes
    const railGeo = new THREE.BoxGeometry(0.22, 0.42, GUARDRAIL_SPACING + 0.18);
    railGeo.translate(0, 0.48, 0);
    this.guardrailMat = new THREE.MeshStandardMaterial({
      color: 0xd9e0e6,
      roughness: 0.38,
      metalness: 0.65,
    });
    this.guardrailMesh = new THREE.InstancedMesh(railGeo, this.guardrailMat, GUARDRAIL_COUNT);
    this.guardrailMesh.frustumCulled = false;
    this.guardrailMesh.castShadow = !this.isSoftwareGl;
    this.guardrailMesh.receiveShadow = !this.isSoftwareGl;
    this.guardrailMesh.visible = false;
    this.scene.add(this.guardrailMesh);

    // Pooled Road Hazard Decal Meshes (active in Competitive & Time Trial ONLY)
    const maxAniso = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    this.hazardTextures = {
      pothole: createHazardTexture('pothole'),
      oil: createHazardTexture('oil'),
      puddle: createHazardTexture('puddle'),
    };
    Object.values(this.hazardTextures).forEach((t) => {
      t.anisotropy = maxAniso;
    });
    this.hazardMaterials = {
      pothole: new THREE.MeshBasicMaterial({
        map: this.hazardTextures.pothole,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -4,
        polygonOffsetUnits: -4,
      }),
      oil: new THREE.MeshBasicMaterial({
        map: this.hazardTextures.oil,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -4,
        polygonOffsetUnits: -4,
      }),
      puddle: new THREE.MeshBasicMaterial({
        map: this.hazardTextures.puddle,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -4,
        polygonOffsetUnits: -4,
      }),
    };
    this.hazardGeo = new THREE.PlaneGeometry(1, 1);
    this.hazardGeo.rotateX(-Math.PI / 2);
    for (let i = 0; i < HAZARD_MESH_POOL; i++) {
      const hm = new THREE.Mesh(this.hazardGeo, this.hazardMaterials.pothole);
      hm.visible = false;
      hm.frustumCulled = false;
      hm.rotation.order = 'YXZ';
      hm.renderOrder = 4;
      this.scene.add(hm);
      this.hazardMeshes.push(hm);
    }

    // Peripheral High-Speed Wind Streak Lines (subtle visceral speed cue in FPV)
    this.windStreakData = new Float32Array(WIND_STREAK_COUNT * 4); // x, y, z, len
    const wsPos = new Float32Array(WIND_STREAK_COUNT * 6);
    for (let i = 0; i < WIND_STREAK_COUNT; i++) {
      const angle = Math.random() * Math.PI * 2;
      const rad = 1.6 + Math.random() * 2.8;
      this.windStreakData[i * 4] = Math.cos(angle) * rad;
      this.windStreakData[i * 4 + 1] = Math.sin(angle) * rad * 0.55 + 0.15;
      this.windStreakData[i * 4 + 2] = -Math.random() * 14 - 1.5;
      this.windStreakData[i * 4 + 3] = 0.8 + Math.random() * 1.4;
    }
    this.windStreakGeo = new THREE.BufferGeometry();
    this.windStreakGeo.setAttribute('position', new THREE.BufferAttribute(wsPos, 3));
    this.windStreakMat = new THREE.LineBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    this.windStreakLines = new THREE.LineSegments(this.windStreakGeo, this.windStreakMat);
    this.windStreakLines.frustumCulled = false;
    this.windStreakLines.visible = false;
    this.scene.add(this.windStreakLines);

    this.finishGantry = createFinishGantry(createCheckerBannerTexture(), ROAD_HALF_WIDTH);
    this.finishGantry.visible = false;
    this.scene.add(this.finishGantry);

    // Player Bike Rig + Shared Soft Radial Contact AO Decals under every prop
    this.contactShadowTex = createContactShadowTexture();
    const propAoGeo = new THREE.PlaneGeometry(4.6, 4.6);
    propAoGeo.rotateX(-Math.PI / 2);
    const propAoMat = new THREE.MeshBasicMaterial({
      map: this.contactShadowTex,
      transparent: true,
      opacity: 0.68,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    this.propAoMesh = new THREE.InstancedMesh(propAoGeo, propAoMat, PROP_COUNT);
    this.propAoMesh.frustumCulled = false;
    this.propAoMesh.renderOrder = 1;
    this.scene.add(this.propAoMesh);
    const startBike = getBike(initialSave.selectedBikeId);
    const startColors = initialSave.bikeColors[startBike.id] ?? getDefaultColorsForBike(startBike);
    this.playerRig = createBikeRig(startBike.archetype, startColors, this.contactShadowTex, true);
    this.currentBikeId = startBike.id;
    this.scene.add(this.playerRig.root);

    // Weather Particle Pool
    this.weatherPositions = new Float32Array(WEATHER_PARTICLE_COUNT * 3);
    for (let i = 0; i < WEATHER_PARTICLE_COUNT; i++) {
      this.weatherPositions[i * 3] = (Math.random() - 0.5) * 44;
      this.weatherPositions[i * 3 + 1] = Math.random() * 20;
      this.weatherPositions[i * 3 + 2] = (Math.random() - 0.5) * 60;
    }
    this.weatherGeo = new THREE.BufferGeometry();
    this.weatherGeo.setAttribute('position', new THREE.BufferAttribute(this.weatherPositions, 3));
    // Soft circular/streaked particle texture so rain & snow never look like flat squares
    const pCan = document.createElement('canvas');
    pCan.width = 32;
    pCan.height = 32;
    const pCtx = pCan.getContext('2d')!;
    const pGrad = pCtx.createRadialGradient(16, 16, 1, 16, 16, 15);
    pGrad.addColorStop(0, 'rgba(255,255,255,0.95)');
    pGrad.addColorStop(0.55, 'rgba(255,255,255,0.45)');
    pGrad.addColorStop(1, 'rgba(255,255,255,0)');
    pCtx.fillStyle = pGrad;
    pCtx.fillRect(0, 0, 32, 32);
    const weatherSpriteTex = new THREE.CanvasTexture(pCan);
    weatherSpriteTex.colorSpace = THREE.SRGBColorSpace;
    this.weatherMat = new THREE.PointsMaterial({
      color: 0xffffff,
      map: weatherSpriteTex,
      size: 0.25,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    this.weatherPoints = new THREE.Points(this.weatherGeo, this.weatherMat);
    this.weatherPoints.visible = false;
    this.weatherPoints.frustumCulled = false;
    this.scene.add(this.weatherPoints);

    // Dust / Spray Particle Pool
    const dustGeo = new THREE.DodecahedronGeometry(0.18, 0);
    const dustMat = new THREE.MeshBasicMaterial({ color: 0xe6dac4, transparent: true, opacity: 0.45, depthWrite: false });
    this.dustMesh = new THREE.InstancedMesh(dustGeo, dustMat, DUST_PARTICLE_COUNT);
    this.dustMesh.frustumCulled = false;
    this.dustAges = new Float32Array(DUST_PARTICLE_COUNT).fill(1);
    this.dustVel = new Float32Array(DUST_PARTICLE_COUNT * 3);
    this.dustPos = new Float32Array(DUST_PARTICLE_COUNT * 3);
    this.scene.add(this.dustMesh);

    const effStats = computeEffectiveStats(startBike, getDefaultUpgrades(), true);
    this.playerState = createInitialPlayerState(effStats);
    this.audio.setMuted(initialSave.muted);

    // Initialize world instantly on first mount
    this.snapWorldVisuals(this.world);
    this.updateRoadAndTerrain(0);
    this.updatePropsAndPosts(0, true);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    window.addEventListener('keydown', this.handleKeyDown, { passive: false });
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    document.addEventListener('visibilitychange', this.handleVisibility);
    canvas.addEventListener('webglcontextlost', this.handleContextLost);

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);

    this.lastFrameTs = performance.now();
    this.emitHud();
    this.scheduleNextFrame();
  }

  public syncSaveData(save: SaveData): void {
    this.saveData = save;
    this.audio.setMuted(save.muted);
    this.rebuildPlayerBikeIfNeeded();
  }

  public setMuted(muted: boolean): void {
    this.audio.setMuted(muted);
  }

  public playUi(kind: UiSoundKind): void {
    this.audio.playUi(kind);
  }

  public setGarageMode(active: boolean): void {
    this.garageMode = active;
    if (active) {
      this.playerRig.setFirstPersonMode(false);
      this.rebuildPlayerBikeIfNeeded();
    }
  }

  public rotateGarage(deltaRad: number): void {
    this.garageOrbitAngle += deltaRad;
  }

  public setWorldSelection(world: WorldSelection): void {
    this.world = { ...world };
    this.propTargetKind = getTerrain(world.terrainId).propKind;
    this.beginRoadTransition(world.roadId);
    this.emitHud();
  }

  public setMode(mode: GameMode): void {
    this.mode = mode;
    this.rebuildPlayerBikeIfNeeded();
    this.emitHud();
  }

  public previewBikeAppearance(bikeId: string, colors: BikeColors): void {
    if (bikeId !== this.currentBikeId) {
      this.rebuildPlayerBike(bikeId, colors);
    } else {
      this.playerRig.applyColors(colors);
    }
  }

  public setInputState(partial: Partial<InputState>): void {
    Object.assign(this.input, partial);
  }

  public startRun(options: {
    mode: GameMode;
    world?: WorldSelection;
    stageRound?: number;
    difficultyId?: DifficultyId;
    endlessPool?: EndlessCustomPool;
  }): void {
    this.audio.unlock(false);
    this.mode = options.mode;
    this.garageMode = false;
    this.input = { left: false, right: false, nitro: false, brake: false };
    if (options.difficultyId) this.difficultyId = options.difficultyId;
    this.endlessPool = options.endlessPool;

    this.fpvJoltPitch = 0;
    this.fpvJoltPitchVel = 0;
    this.fpvJoltRoll = 0;
    this.fpvJoltRollVel = 0;
    this.fpvShake = 0;
    this.lastCockpitVibX = 0;
    this.lastCockpitVibY = 0;
    this.currentGear = 1;
    this.currentRpmRatio = 0.25;
    this.lastSpeedForAccel = 14;
    this.hazardHitKind = null;
    this.hazardHitTimer = 0;
    this.lastHazardIntensity = 0;

    if (this.mode === 'competitive') {
      const round = Math.max(1, Math.min(CHAMPIONSHIP_STAGES.length, options.stageRound ?? 1));
      this.stageRound = round;
      const stage = CHAMPIONSHIP_STAGES[round - 1];
      this.world = { ...stage.world };
      this.targetDistanceMeters = stage.distanceMeters;
      this.dayTime = stage.world.seasonId === 'golden-dusk' ? 0.75 : 0.44;
      const diff = getDifficulty(this.difficultyId);
      this.hazards = generateRaceHazards(this.targetDistanceMeters, diff, 100 + round * 31);
    } else if (this.mode === 'timetrial') {
      this.stageRound = 1;
      this.world = options.world ? { ...options.world } : { ...this.world };
      this.targetDistanceMeters = TIME_TRIAL_DISTANCE;
      this.dayTime = this.world.seasonId === 'golden-dusk' ? 0.75 : 0.44;
      const diff = getDifficulty(this.difficultyId);
      const tSeed = this.world.terrainId.length * 41 + this.world.roadId.charCodeAt(0) * 19;
      this.hazards = generateRaceHazards(this.targetDistanceMeters, diff, tSeed);
    } else {
      this.stageRound = 1;
      if (options.endlessPool) {
        // Ensure initial world matches user's custom pool selections immediately
        const pool = options.endlessPool;
        const base = options.world ? { ...options.world } : { ...this.world };
        this.world = {
          terrainId: pool.terrainIds.includes(base.terrainId) ? base.terrainId : pool.terrainIds[0] ?? base.terrainId,
          roadId: pool.roadIds.includes(base.roadId) ? base.roadId : pool.roadIds[0] ?? base.roadId,
          seasonId: pool.seasonIds.includes(base.seasonId) ? base.seasonId : pool.seasonIds[0] ?? base.seasonId,
          weatherId: pool.weatherIds.includes(base.weatherId) ? base.weatherId : pool.weatherIds[0] ?? base.weatherId,
        };
      } else {
        this.world = options.world ? { ...options.world } : { ...this.world };
      }
      this.targetDistanceMeters = 0;
      this.worldTimers = createIndependentWorldTimers();
      this.dayTime = 0.42; // start in crisp sunlit late morning
      this.hazards = []; // Endless mode stays completely cozy & hazard-free!
    }

    this.rebuildPlayerBikeIfNeeded();
    this.playerRig.setFirstPersonMode(true); // Enter true 1st-person cockpit POV!

    const stats = this.getActiveStats();
    this.playerState = createInitialPlayerState(stats);
    this.elapsedSec = 0;
    this.terrainsVisitedSet.clear();
    this.terrainsVisitedSet.add(this.world.terrainId);
    this.playerFinishTime = null;
    this.rivalFinishTimes = {};

    this.spawnRivals();
    this.snapWorldVisuals(this.world);
    this.updateRoadAndTerrain(0);
    this.updatePropsAndPosts(0, true);
    this.updateHazardMeshes(0);
    this.updateFinishGantryPosition();

    this.guardrailMesh.visible = this.mode !== 'endless';
    this.screenState = 'playing';
    document.body.dataset.state = 'playing';
    this.callbacks.onScreenStateChange('playing');
    this.emitHud();
  }

  public pause(): void {
    if (this.screenState !== 'playing') return;
    this.screenState = 'paused';
    this.input = { left: false, right: false, nitro: false, brake: false };
    document.body.dataset.state = 'paused';
    this.audio.update(0, 1, false, false);
    this.callbacks.onScreenStateChange('paused');
  }

  public resume(): void {
    if (this.screenState !== 'paused') return;
    this.screenState = 'playing';
    this.lastFrameTs = performance.now();
    document.body.dataset.state = 'playing';
    this.callbacks.onScreenStateChange('playing');
  }

  public returnToTitle(): void {
    this.clearRivals();
    this.hazards = [];
    this.hazardMeshes.forEach((m) => (m.visible = false));
    this.windStreakLines.visible = false;
    this.finishGantry.visible = false;
    this.guardrailMesh.visible = false;
    this.playerRig.setFirstPersonMode(false);
    this.screenState = 'title';
    this.input = { left: false, right: false, nitro: false, brake: false };
    this.playerState.distance = 0;
    this.playerState.laneOffset = 0;
    this.playerState.speed = 18;
    this.fpvJoltPitch = 0;
    this.fpvJoltPitchVel = 0;
    this.fpvJoltRoll = 0;
    this.fpvJoltRollVel = 0;
    this.fpvShake = 0;
    this.hazardHitKind = null;
    this.hazardHitTimer = 0;
    this.camPos.set(2.8, 2.65, 6.8);
    this.camLook.set(-1.4, 1.15, -4.5);
    this.camera.fov = 60;
    this.camera.updateProjectionMatrix();
    document.body.dataset.state = 'title';
    this.audio.update(0, 1, false, false);
    this.callbacks.onScreenStateChange('title');
    this.emitHud();
  }

  public getEndlessSnapshot() {
    return {
      distanceMeters: Math.round(this.playerState.distance),
      durationSec: Math.round(this.elapsedSec),
      topSpeedKmh: Math.round(this.playerState.topSpeedReached * 3.6),
      terrainsVisited: Math.max(1, this.terrainsVisitedSet.size),
    };
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.resizeObserver.disconnect();
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    document.removeEventListener('visibilitychange', this.handleVisibility);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
    this.audio.dispose();
    this.playerRig.dispose();
    this.clearRivals();
    this.contactShadowTex.dispose();
    this.skyShaderMat.dispose();
    this.skyMesh.geometry.dispose();
    this.mountainShaderMat.dispose();
    this.mountainRingMesh.geometry.dispose();
    this.waterShaderMat.dispose();
    this.waterMesh.geometry.dispose();
    this.guardrailMesh.geometry.dispose();
    this.guardrailMat.dispose();
    this.roadTexCache.forEach((set) => {
      set.map.dispose();
      set.normalMap.dispose();
      set.roughnessMap.dispose();
      set.aoMap.dispose();
      set.puddleMaskMap.dispose();
    });
    this.terrainPbr.normalMap.dispose();
    this.terrainPbr.roughnessMap.dispose();
    this.terrainPbr.aoMap.dispose();
    this.barkPbr.normalMap.dispose();
    this.barkPbr.roughnessMap.dispose();
    this.barkPbr.aoMap.dispose();
    this.foliagePbr.normalMap.dispose();
    this.foliagePbr.roughnessMap.dispose();
    this.foliagePbr.aoMap.dispose();
    this.rainRippleTex.dispose();
    this.reflectionRT.dispose();
    this.puddleMat.dispose();
    this.weatherMat.map?.dispose();
    this.propAoMesh.geometry.dispose();
    (this.propAoMesh.material as THREE.Material).dispose();
    this.floraMesh.geometry.dispose();
    this.floraMat.dispose();
    this.hazardGeo.dispose();
    Object.values(this.hazardTextures).forEach((t) => t.dispose());
    Object.values(this.hazardMaterials).forEach((m) => m.dispose());
    this.windStreakGeo.dispose();
    this.windStreakMat.dispose();
    this.roadGeo.dispose();
    this.roadMat.dispose();
    this.roadOverlayMat.dispose();
    this.terrainGeo.dispose();
    this.terrainMat.dispose();
    this.trunkMesh.geometry.dispose();
    this.canopyMesh.geometry.dispose();
    this.trunkMat.dispose();
    this.canopyMat.dispose();
    this.renderer.dispose();
  }

  private getActiveStats() {
    const bike = getBike(this.saveData.selectedBikeId);
    const isEndless = this.mode === 'endless';
    const upgrades = this.saveData.bikeUpgrades[bike.id] ?? getDefaultUpgrades();
    return computeEffectiveStats(bike, upgrades, isEndless);
  }

  private getActiveColors(bikeId: string): BikeColors {
    const bike = getBike(bikeId);
    if (this.mode === 'endless') {
      return getDefaultColorsForBike(bike);
    }
    return this.saveData.bikeColors[bikeId] ?? getDefaultColorsForBike(bike);
  }

  private rebuildPlayerBikeIfNeeded(): void {
    const targetId = this.saveData.selectedBikeId;
    const colors = this.getActiveColors(targetId);
    if (targetId !== this.currentBikeId) {
      this.rebuildPlayerBike(targetId, colors);
    } else {
      this.playerRig.applyColors(colors);
    }
  }

  private rebuildPlayerBike(bikeId: string, colors: BikeColors): void {
    const oldPos = this.playerRig.root.position.clone();
    const oldRot = this.playerRig.root.rotation.clone();
    this.scene.remove(this.playerRig.root);
    this.playerRig.dispose();

    const bike = getBike(bikeId);
    this.playerRig = createBikeRig(bike.archetype, colors, this.contactShadowTex, true);
    this.playerRig.root.position.copy(oldPos);
    this.playerRig.root.rotation.copy(oldRot);
    this.playerRig.setFirstPersonMode(this.screenState === 'playing');
    this.currentBikeId = bike.id;
    this.scene.add(this.playerRig.root);
  }

  private clearRivals(): void {
    for (const r of this.rivalRigs) {
      this.scene.remove(r.rig.root);
      r.rig.dispose();
    }
    this.rivalRigs = [];
  }

  private spawnRivals(): void {
    this.clearRivals();
    if (this.mode !== 'competitive') return;

    RIVAL_ROSTER.forEach((def, idx) => {
      const bike = getBike(def.bikeId);
      const lane = (idx - 2) * 2.1;
      const startDist = 14 + idx * 8.5;
      const state: AiRacerState = {
        id: def.id,
        name: def.name,
        bikeId: def.bikeId,
        primaryColor: def.primaryColor,
        accentColor: def.accentColor,
        helmetColor: def.helmetColor,
        scarfColor: def.scarfColor,
        distance: startDist,
        laneOffset: lane,
        targetLane: lane,
        speed: 18,
        leanAngle: 0,
        paceFactor: def.paceOffset,
        laneTimer: 1.5 + idx * 0.6,
      };
      const rig = createBikeRig(
        bike.archetype,
        {
          primary: def.primaryColor,
          accent: def.accentColor,
          rim: bike.rimColor,
          helmet: def.helmetColor,
          scarf: def.scarfColor,
        },
        this.contactShadowTex,
        true,
      );
      this.scene.add(rig.root);
      this.rivalRigs.push({ state, rig });
      this.rivalFinishTimes[def.id] = null;
    });
  }

  private getRoadTextureSet(roadId: string): RoadTextureSet {
    let set = this.roadTexCache.get(roadId);
    if (!set) {
      set = createRoadTextures(getRoad(roadId), this.maxAnisotropy);
      this.roadTexCache.set(roadId, set);
    }
    return set;
  }

  private beginRoadTransition(roadId: string): void {
    if (roadId === this.activeRoadId && roadId === this.targetRoadId) return;
    if (roadId === this.targetRoadId) return;
    const set = this.getRoadTextureSet(roadId);
    this.targetRoadId = roadId;
    this.roadFadeAlpha = 0;
    this.roadOverlayMat.map = set.map;
    this.roadOverlayMat.normalMap = set.normalMap;
    this.roadOverlayMat.roughnessMap = set.roughnessMap;
    this.roadOverlayMat.aoMap = set.aoMap;
    this.roadOverlayMat.opacity = 0;
    this.roadOverlayMat.needsUpdate = true;
    this.roadOverlayMesh.visible = true;
  }

  private snapWorldVisuals(world: WorldSelection): void {
    const terrain = getTerrain(world.terrainId);
    const road = getRoad(world.roadId);
    const season = getSeason(world.seasonId);
    const weather = getWeather(world.weatherId);
    const propDef = getBiomePropDefinition(terrain.propKind);

    this.blendSkyTop.set(terrain.skyTop).lerp(this._colorB.set(season.skyTint), 0.24);
    this.blendSkyBottom.set(terrain.skyBottom).lerp(this._colorB.set(season.skyTint), 0.34);
    this.blendFogColor.set(terrain.fogColor).lerp(this._colorB.set(season.fogTint), 0.38);
    this.blendFogDensity = terrain.fogDensity * season.fogMult * weather.fogMult;
    this.blendGround.set(terrain.groundColor);
    this.blendGroundAlt.set(terrain.groundAltColor);
    this.blendHill.set(terrain.hillColor).lerp(this._colorB.set(season.foliageTint), season.foliageBlend * 0.6);
    this.blendPropPrimary.set(terrain.propPrimary).lerp(this._colorB.set(season.foliageTint), season.foliageBlend);
    this.blendPropSecondary.set(terrain.propSecondary).lerp(this._colorB.set(season.foliageTint), season.foliageBlend);
    this.blendTrunkColor.set(propDef.trunkColor);
    this.blendSunColor.set(season.sunColor);
    this.blendSunIntensity = season.sunIntensity * weather.ambientDim;
    this.blendHemiSky.set(season.hemiSky);
    this.blendHemiGround.set(season.hemiGround);
    this.blendHemiIntensity = season.hemiIntensity;
    this.blendRoadRoughness = Math.max(0.18, road.roughness - weather.roadWetness * 0.52);
    this.blendRoadMetalness = weather.roadWetness * 0.28;
    this.blendHillHeight = terrain.hillHeight;
    this.blendHillFreq = terrain.hillFreq;
    this.blendCurveScale = terrain.curveScale;
    this.blendWaterFactor = terrain.ambientWater ? 1 : 0;
    this.waterOpacity = terrain.ambientWater ? 0.88 : 0;
    if (terrain.ambientWater) this.blendWaterColor.set(terrain.ambientWater);

    const rSet = this.getRoadTextureSet(road.id);
    this.activeRoadId = road.id;
    this.targetRoadId = road.id;
    this.roadFadeAlpha = 0;
    this.roadMat.map = rSet.map;
    this.roadMat.normalMap = rSet.normalMap;
    this.roadMat.roughnessMap = rSet.roughnessMap;
    this.roadMat.aoMap = rSet.aoMap;
    this.roadMat.needsUpdate = true;
    this.puddleMat.uniforms.uPuddleMask.value = rSet.puddleMaskMap;
    this.blendRoadWetness = weather.roadWetness;
    this.puddleMat.uniforms.uWetness.value = this.blendRoadWetness;
    this.puddleMesh.visible = this.blendRoadWetness > 0.03;
    this.roadOverlayMesh.visible = false;

    this.propCurrentKind = terrain.propKind;
    this.propTargetKind = terrain.propKind;
    this.propTransitionWave = 1;
    this.propSwappedAt = 0;
    this.trunkMesh.geometry.dispose();
    this.canopyMesh.geometry.dispose();
    this.trunkMesh.geometry = propDef.trunkGeo;
    this.canopyMesh.geometry = propDef.canopyGeo;

    this.blendedWeatherOpacity = weather.id === 'clear' ? 0 : weather.id === 'rain' ? 0.65 : weather.id === 'snow' ? 0.82 : 0.2;
    this.blendCloudCover = weather.id === 'rain' ? 0.88 : weather.id === 'fog' ? 0.72 : weather.id === 'snow' ? 0.78 : 0.36;
    const dn = evaluateDayNightCycle(this.dayTime);
    this.currentDayPhaseLabel = dn.phaseLabel;
    this.syncSkyShaderUniforms(dn);
  }

  private syncSkyShaderUniforms(dn: ReturnType<typeof evaluateDayNightCycle>): void {
    const zenithWeight = 0.26 + (1 - dn.daylightFactor) * 0.68;
    const horizonWeight = 0.14 + (1 - dn.daylightFactor) * 0.72;
    this.skyShaderMat.uniforms.uTopColor.value
      .copy(this.blendSkyTop)
      .lerp(this._colorB.set(dn.skyTopTint), zenithWeight);
    this.skyShaderMat.uniforms.uHorizonColor.value
      .copy(this.blendSkyBottom)
      .lerp(this._colorB.set(dn.skyBottomTint), horizonWeight);
    this.skyShaderMat.uniforms.uSunColor.value.set(dn.sunLightColor);
    this.skyShaderMat.uniforms.uSunDir.value.copy(this.sunDirVec);
    this.skyShaderMat.uniforms.uTime.value = this.simTime;
    this.skyShaderMat.uniforms.uCloudCover.value = this.blendCloudCover;
    this.skyShaderMat.uniforms.uCloudTint.value
      .set(this.world.weatherId === 'rain' ? '#8c99a6' : '#ffffff')
      .lerp(this._colorB.set(dn.skyBottomTint), 0.22 + (1 - dn.daylightFactor) * 0.56);
    this.skyShaderMat.uniforms.uDaylight.value = dn.daylightFactor;

    // Sync distant GLSL mountain horizon silhouette ring with sky dome & fog palette
    this.mountainShaderMat.uniforms.uTopColor.value.copy(this.skyShaderMat.uniforms.uTopColor.value);
    this.mountainShaderMat.uniforms.uHorizonColor.value.copy(this.skyShaderMat.uniforms.uHorizonColor.value);
    this.mountainShaderMat.uniforms.uSunColor.value.copy(this.skyShaderMat.uniforms.uSunColor.value);
    this.mountainShaderMat.uniforms.uSunDir.value.copy(this.sunDirVec);
    this.mountainShaderMat.uniforms.uHillColor.value
      .copy(this.blendHill)
      .lerp(this._colorB.set(dn.skyTopTint), (1 - dn.daylightFactor) * 0.45);
    this.mountainShaderMat.uniforms.uDaylight.value = dn.daylightFactor;
    this.mountainShaderMat.uniforms.uScrollZ.value = this.playerState.distance;
  }

  private updateSmoothAtmosphere(dt: number, anchorPos: THREE.Vector3): void {
    const terrain = getTerrain(this.world.terrainId);
    const road = getRoad(this.world.roadId);
    const season = getSeason(this.world.seasonId);
    const weather = getWeather(this.world.weatherId);
    const propDef = getBiomePropDefinition(terrain.propKind);
    const dn = evaluateDayNightCycle(this.dayTime);
    this.currentNightFactor = dn.headlightFactor;
    this.currentDayPhaseLabel = dn.phaseLabel;

    // Gentle real-world transition rates (~4–7s silky morphing across terrain, season & weather)
    const kColor = 1 - Math.exp(-0.55 * dt);
    const kGeo = 1 - Math.exp(-0.42 * dt);

    // Smooth auto-exposure modulation (crisp bright day, cozy glowing twilight & luminous night)
    const targetExposure = 0.94 + dn.twilightFactor * 0.1 + (1 - dn.daylightFactor) * 0.22;
    this.renderer.toneMappingExposure = damp(this.renderer.toneMappingExposure, targetExposure, 0.9, dt);

    this._colorA.set(terrain.skyTop).lerp(this._colorB.set(season.skyTint), 0.24);
    this.blendSkyTop.lerp(this._colorA, kColor);

    this._colorA.set(terrain.skyBottom).lerp(this._colorB.set(season.skyTint), 0.34);
    this.blendSkyBottom.lerp(this._colorA, kColor);

    this._colorA.set(terrain.fogColor).lerp(this._colorB.set(season.fogTint), 0.38);
    this._colorC.copy(this._colorA).lerp(this._colorB.set(dn.skyBottomTint), 1 - dn.daylightFactor * 0.56);
    this.blendFogColor.lerp(this._colorC, kColor);
    this.fog.color.copy(this.blendFogColor);

    const targetFogDensity = Math.min(0.017, terrain.fogDensity * season.fogMult * weather.fogMult);
    this.blendFogDensity = damp(this.blendFogDensity, targetFogDensity, 0.5, dt);
    this.fog.density = this.blendFogDensity;

    this._colorA.set(terrain.groundColor).lerp(this._colorB.set(season.foliageTint), season.foliageBlend * 0.22);
    this.blendGround.lerp(this._colorA, kColor);
    this._colorA.set(terrain.groundAltColor).lerp(this._colorB.set(season.foliageTint), season.foliageBlend * 0.28);
    this.blendGroundAlt.lerp(this._colorA, kColor);
    this._colorA.set(terrain.hillColor).lerp(this._colorB.set(season.foliageTint), season.foliageBlend * 0.58);
    this.blendHill.lerp(this._colorA, kColor);

    this._colorA.set(terrain.propPrimary).lerp(this._colorB.set(season.foliageTint), season.foliageBlend);
    this.blendPropPrimary.lerp(this._colorA, kColor);
    this._colorA.set(terrain.propSecondary).lerp(this._colorB.set(season.foliageTint), season.foliageBlend);
    this.blendPropSecondary.lerp(this._colorA, kColor);
    this._colorA.set(propDef.trunkColor);
    this.blendTrunkColor.lerp(this._colorA, kColor);

    // Smooth hill silhouette, curvature & shoreline morphing (zero popping)
    this.blendHillHeight = damp(this.blendHillHeight, terrain.hillHeight, 0.42, dt);
    this.blendHillFreq = damp(this.blendHillFreq, terrain.hillFreq, 0.36, dt);
    this.blendCurveScale = damp(this.blendCurveScale, terrain.curveScale, 0.32, dt);
    this.blendWaterFactor = damp(this.blendWaterFactor, terrain.ambientWater ? 1 : 0, 0.48, dt);

    // Coastal animated GLSL water fade
    const targetWaterOp = terrain.ambientWater ? 0.88 : 0;
    this.waterOpacity = damp(this.waterOpacity, targetWaterOp, 0.52, dt);
    if (terrain.ambientWater) {
      this._colorA.set(terrain.ambientWater);
      this.blendWaterColor.lerp(this._colorA, kColor);
    }
    this.waterMesh.visible = this.waterOpacity > 0.02;
    this.waterShaderMat.uniforms.uTime.value = this.simTime;
    this.waterShaderMat.uniforms.uOpacity.value = this.waterOpacity;
    this.waterShaderMat.uniforms.uWaterColor.value.copy(this.blendWaterColor);
    this.waterShaderMat.uniforms.uSkyColor.value.copy(this.skyShaderMat.uniforms.uHorizonColor.value);
    this.waterShaderMat.uniforms.uSunColor.value.copy(this.skyShaderMat.uniforms.uSunColor.value);
    this.waterShaderMat.uniforms.uSunDir.value.copy(this.sunDirVec);
    this.waterShaderMat.uniforms.uFogColor.value.copy(this.fog.color);
    this.waterShaderMat.uniforms.uFogDensity.value = this.fog.density;

    // Smooth road wetness, roughness modulation, normal relief, and puddle reflection cross-fade
    this.blendRoadWetness = damp(this.blendRoadWetness, weather.roadWetness, 0.55, dt);
    const targetRough = Math.max(0.28, 1.0 - this.blendRoadWetness * 0.56);
    const targetMetal = this.blendRoadWetness * 0.24;
    this.blendRoadRoughness = damp(this.blendRoadRoughness, targetRough, 0.8, dt);
    this.blendRoadMetalness = damp(this.blendRoadMetalness, targetMetal, 0.8, dt);
    this.roadMat.roughness = this.blendRoadRoughness;
    this.roadMat.metalness = this.blendRoadMetalness;
    this.roadMat.aoMapIntensity = 0.85 + this.blendRoadWetness * 0.2;
    this.roadMat.normalScale.setScalar(1.05 - this.blendRoadWetness * 0.28);
    this.roadOverlayMat.roughness = this.blendRoadRoughness;
    this.roadOverlayMat.metalness = this.blendRoadMetalness;
    this.roadOverlayMat.normalScale.copy(this.roadMat.normalScale);

    // Subtle wet darkening across terrain & puddle reflection uniforms
    this.terrainMat.roughness = Math.max(0.58, 1.0 - this.blendRoadWetness * 0.34);
    this.rainRippleTex.offset.set(this.simTime * 0.05, this.simTime * 0.035);
    this.puddleMat.uniforms.uTime.value = this.simTime;
    this.puddleMat.uniforms.uWetness.value = this.blendRoadWetness;
    this.puddleMat.uniforms.uFogColor.value.copy(this.fog.color);
    this.puddleMat.uniforms.uFogDensity.value = this.fog.density;
    this.puddleMesh.visible = this.blendRoadWetness > 0.03;

    if (this.targetRoadId !== this.activeRoadId) {
      this.roadFadeAlpha = Math.min(1, this.roadFadeAlpha + dt * 0.24); // ~4.2s silky cross-fade
      this.roadOverlayMat.opacity = this.roadFadeAlpha;
      if (this.roadFadeAlpha >= 1) {
        const set = this.getRoadTextureSet(this.targetRoadId);
        this.roadMat.map = set.map;
        this.roadMat.normalMap = set.normalMap;
        this.roadMat.roughnessMap = set.roughnessMap;
        this.roadMat.aoMap = set.aoMap;
        this.roadMat.needsUpdate = true;
        this.puddleMat.uniforms.uPuddleMask.value = set.puddleMaskMap;
        this.activeRoadId = this.targetRoadId;
        this.roadOverlayMesh.visible = false;
        this.roadFadeAlpha = 0;
      }
    }

    // Smooth staggered horizon wave prop morph (replaces simultaneous shrink-pop)
    if (this.propTargetKind !== this.propCurrentKind) {
      this.propTransitionWave = Math.max(0, this.propTransitionWave - dt * 0.58);
      if (this.propTransitionWave <= 0.04 && this.propSwappedAt === 0) {
        const nextDef = getBiomePropDefinition(this.propTargetKind);
        this.trunkMesh.geometry.dispose();
        this.canopyMesh.geometry.dispose();
        this.trunkMesh.geometry = nextDef.trunkGeo;
        this.canopyMesh.geometry = nextDef.canopyGeo;
        this.propCurrentKind = this.propTargetKind;
        this.propSwappedAt = 1;
      }
    } else if (this.propTransitionWave < 1) {
      this.propTransitionWave = Math.min(1, this.propTransitionWave + dt * 0.55);
      if (this.propTransitionWave >= 0.99) this.propSwappedAt = 0;
    }

    // Smooth weather particles fade & sizing
    const targetWOp = weather.id === 'clear' ? 0 : weather.id === 'rain' ? 0.68 : weather.id === 'snow' ? 0.86 : 0.24;
    const targetWSize = weather.id === 'snow' ? 0.34 : weather.id === 'fog' ? 0.95 : 0.16;
    this.blendedWeatherOpacity = damp(this.blendedWeatherOpacity, targetWOp, 0.58, dt);
    this.blendedWeatherSize = damp(this.blendedWeatherSize, targetWSize, 0.8, dt);
    this.weatherPoints.visible = this.blendedWeatherOpacity > 0.02;
    this.weatherMat.opacity = this.blendedWeatherOpacity;
    this.weatherMat.size = this.blendedWeatherSize;
    this._colorA.set(weather.id === 'rain' ? 0xcfdce6 : weather.id === 'snow' ? 0xf7fbff : 0xeef2f2);
    this.weatherMat.color.lerp(this._colorA, kColor);

    // Sun, Rim & Hemisphere lights driven smoothly by BOTH Season AND 180s Day-Night Cycle
    this._colorA.set(season.sunColor).lerp(this._colorB.set(dn.sunLightColor), 1 - dn.daylightFactor * 0.55);
    this.blendSunColor.lerp(this._colorA, kGeo);
    const sunIntTarget = (0.45 + dn.daylightFactor * (season.sunIntensity - 0.35) + dn.twilightFactor * 0.32) * weather.ambientDim;
    this.blendSunIntensity = damp(this.blendSunIntensity, sunIntTarget, 1.0, dt);
    this.sunLight.color.copy(this.blendSunColor);
    this.sunLight.intensity = this.blendSunIntensity;

    this._colorA.set(season.hemiSky).lerp(this._colorB.set('#283c66'), 1 - dn.daylightFactor);
    this.blendHemiSky.lerp(this._colorA, kGeo);
    this._colorA.set(season.hemiGround).lerp(this._colorB.set('#18212b'), 1 - dn.daylightFactor);
    this.blendHemiGround.lerp(this._colorA, kGeo);
    const hemiIntTarget = (0.36 + dn.daylightFactor * (season.hemiIntensity - 0.25)) * (0.88 + weather.ambientDim * 0.12);
    this.blendHemiIntensity = damp(this.blendHemiIntensity, hemiIntTarget, 1.0, dt);
    this.hemiLight.color.copy(this.blendHemiSky);
    this.hemiLight.groundColor.copy(this.blendHemiGround);
    this.hemiLight.intensity = this.blendHemiIntensity;

    // Position sun / moon discs on sky arc & sync sky shader direction
    const arcR = 270;
    const sunX = Math.cos((this.dayTime - 0.25) * Math.PI * 2) * arcR * 0.72;
    const sunY = dn.sunElevation * arcR * 0.68;
    const sunZ = -arcR * 0.65;
    this.sunDirVec.set(sunX, Math.max(-20, sunY), sunZ).normalize();
    this.sunDiscMesh.position.set(anchorPos.x + sunX, anchorPos.y + sunY, anchorPos.z + sunZ);
    this.sunDiscMesh.lookAt(anchorPos);
    this.sunDiscMat.opacity = Math.max(0, Math.min(0.96, (dn.sunElevation + 0.08) * 3));
    this.sunDiscMat.color.set(dn.sunLightColor);

    this.moonDiscMesh.position.set(anchorPos.x - sunX, anchorPos.y - sunY, anchorPos.z + sunZ);
    this.moonDiscMesh.lookAt(anchorPos);
    this.moonDiscMat.opacity = dn.starOpacity * 0.92;

    this.starPoints.position.set(anchorPos.x, anchorPos.y, anchorPos.z);
    this.starMat.opacity = dn.starOpacity * 0.92;

    // Texel-snapped directional shadow target minimises shadow edge crawl while moving
    const snapX = Math.round(anchorPos.x * 2) / 2;
    const snapZ = Math.round(anchorPos.z * 2) / 2;
    this.sunLight.position.set(snapX + sunX * 0.22, anchorPos.y + Math.max(18, sunY * 0.25), snapZ + 18);
    this.sunLight.target.position.set(snapX, anchorPos.y, snapZ - 16);

    // Opposite rim light highlights silhouettes during golden hour, rain & moonlit night
    this._colorA.set(dn.twilightFactor > 0.25 ? '#ffc48a' : dn.daylightFactor > 0.35 ? '#9fc8f2' : '#7ba0dc');
    this.rimLight.color.lerp(this._colorA, kGeo);
    this.rimLight.intensity = 0.38 + dn.twilightFactor * 0.45 + (1 - dn.daylightFactor) * 0.28;
    this.rimLight.position.set(anchorPos.x - sunX * 0.16, anchorPos.y + 18, anchorPos.z - 42);

    const targetCloud =
      weather.id === 'rain' ? 0.9 : weather.id === 'fog' ? 0.75 : weather.id === 'snow' ? 0.8 : 0.34;
    this.blendCloudCover = damp(this.blendCloudCover, targetCloud, 0.48, dt);
    this.syncSkyShaderUniforms(dn);
  }

  private computeTerrainHeightOffset(s: number, dist: number, dir: number, waterFactor: number): number {
    const rawFrac = Math.max(0, (dist - (ROAD_HALF_WIDTH + 1.1)) / TERRAIN_HALF_SPAN);
    if (rawFrac <= 0.001) return -0.09;
    const frac = Math.min(1, Math.pow(rawFrac, 1.24));
    const ridge1 = Math.sin(s * this.blendHillFreq + dir * 1.45) * Math.cos(dist * 0.048);
    const ridge2 = Math.sin(s * this.blendHillFreq * 2.15 + dist * 0.072 + dir * 0.8) * 0.36;
    const ridge3 = Math.cos(s * this.blendHillFreq * 3.8 - dist * 0.11) * 0.14;
    const sculptural = (ridge1 + ridge2 + ridge3) * this.blendHillHeight;
    const landHeight = Math.max(-1.8, sculptural * frac) + frac * frac * this.blendHillHeight * 0.62;
    if (dir === 1 && waterFactor > 0.001) {
      const seaDrop = -Math.min(7.5, frac * 10.5) - 0.35;
      return landHeight + (seaDrop - landHeight) * waterFactor;
    }
    return landHeight;
  }

  private updateFinishGantryPosition(): void {
    if (this.mode === 'endless' || this.targetDistanceMeters <= 0) {
      this.finishGantry.visible = false;
      return;
    }
    this.finishGantry.visible = true;
    const s = this.targetDistanceMeters;
    const cx = roadCenterX(s, this.blendCurveScale);
    const cy = roadElevationY(s);
    const tx = roadTangentX(s, this.blendCurveScale);
    this.finishGantry.position.set(cx, cy, -s);
    this.finishGantry.rotation.y = -Math.atan2(tx, 1);
  }

  private updateRoadAndTerrain(focusS: number): void {
    const waterFactor = this.blendWaterFactor;

    const roadPos = this.roadGeo.attributes.position as THREE.BufferAttribute;
    const roadUv = this.roadGeo.attributes.uv as THREE.BufferAttribute;
    const roadUv1 = this.roadGeo.attributes.uv1 as THREE.BufferAttribute;
    const terrPos = this.terrainGeo.attributes.position as THREE.BufferAttribute;
    const terrCol = this.terrainGeo.attributes.color as THREE.BufferAttribute;
    const terrUv = this.terrainGeo.attributes.uv as THREE.BufferAttribute;
    const terrUv1 = this.terrainGeo.attributes.uv1 as THREE.BufferAttribute;

    const startS = Math.floor((focusS - ROAD_LOOKBACK) / 2) * 2;
    const stepS = (ROAD_LOOKBACK + ROAD_LOOKAHEAD) / ROAD_SEGMENTS;
    const cols = TERRAIN_SIDE_VERTS * 2;

    // Scenic rocky cliff / sandy beach & snow/sunlit peak tint targets
    const rockR = 0.44;
    const rockG = 0.42;
    const rockB = 0.39;
    const peakR = 0.90;
    const peakG = 0.91;
    const peakB = 0.94;
    const sandR = 0.78;
    const sandG = 0.72;
    const sandB = 0.56;

    for (let i = 0; i <= ROAD_SEGMENTS; i++) {
      const s = startS + i * stepS;
      const cx = roadCenterX(s, this.blendCurveScale);
      const cy = roadElevationY(s);
      const cz = -s;

      const tx = roadTangentX(s, this.blendCurveScale);
      const len = Math.hypot(tx, 1);
      const nx = 1 / len;
      const nz = tx / len;

      const rIdx = i * 2;
      roadPos.setXYZ(rIdx, cx - nx * ROAD_HALF_WIDTH, cy + 0.03, cz - nz * ROAD_HALF_WIDTH);
      roadPos.setXYZ(rIdx + 1, cx + nx * ROAD_HALF_WIDTH, cy + 0.03, cz + nz * ROAD_HALF_WIDTH);
      const vCoord = s * 0.085;
      roadUv.setXY(rIdx, 0, vCoord);
      roadUv.setXY(rIdx + 1, 1, vCoord);
      roadUv1.setXY(rIdx, 0, vCoord);
      roadUv1.setXY(rIdx + 1, 1, vCoord);

      for (let side = 0; side < 2; side++) {
        const dir = side === 0 ? -1 : 1;
        const baseOffset = side * TERRAIN_SIDE_VERTS;
        for (let c = 0; c < TERRAIN_SIDE_VERTS; c++) {
          const frac = c / (TERRAIN_SIDE_VERTS - 1);
          const dist = ROAD_HALF_WIDTH - 0.1 + frac * frac * TERRAIN_HALF_SPAN;
          const wx = cx + nx * dist * dir;
          const wz = cz + nz * dist * dir;
          const hOff = this.computeTerrainHeightOffset(s, dist, dir, waterFactor);
          const wy = cy + hOff;

          const vIdx = i * cols + baseOffset + c;
          terrPos.setXYZ(vIdx, wx, wy, wz);
          terrUv.setXY(vIdx, dir * dist * 0.14, s * 0.14);
          terrUv1.setXY(vIdx, dir * dist * 0.09, s * 0.09);

          // Multi-layer biome painting: verge AO -> meadow patches -> hill tint -> rocky cliff slopes -> sunlit crests
          const vergeAo = 0.80 + Math.min(1, frac * 6.5) * 0.20;
          const patch = (Math.sin(s * 0.055 + c * 1.15 + side * 2.1) + Math.cos(s * 0.029 - dist * 0.04) * 0.5 + 1.5) / 3;
          let cr = (this.blendGround.r + (this.blendGroundAlt.r - this.blendGround.r) * patch) * vergeAo;
          let cg = (this.blendGround.g + (this.blendGroundAlt.g - this.blendGround.g) * patch) * vergeAo;
          let cb = (this.blendGround.b + (this.blendGroundAlt.b - this.blendGround.b) * patch) * vergeAo;

          const hf = Math.min(1, frac * 1.12);
          cr += (this.blendHill.r - cr) * hf;
          cg += (this.blendHill.g - cg) * hf;
          cb += (this.blendHill.b - cb) * hf;

          // Cliff rock strata on steep rising flanks
          const slopeBlend = Math.max(0, Math.min(0.62, (hOff - 4.0) * 0.032)) * Math.max(0, 1 - Math.abs(hOff - 14) * 0.04);
          cr = cr + (rockR - cr) * slopeBlend;
          cg = cg + (rockG - cg) * slopeBlend;
          cb = cb + (rockB - cb) * slopeBlend;

          // Sunlit pale / snowy peak crests on tallest ridges
          const peakBlend = Math.max(0, Math.min(0.55, (hOff - Math.max(10, this.blendHillHeight * 0.72)) * 0.065));
          cr = cr + (peakR - cr) * peakBlend;
          cg = cg + (peakG - cg) * peakBlend;
          cb = cb + (peakB - cb) * peakBlend;

          // Warm coastal sand near dropping shorelines
          if (dir === 1 && waterFactor > 0.05 && hOff < -0.5) {
            const sandBlend = Math.min(0.82, waterFactor * ((-hOff - 0.5) * 0.35));
            cr = cr + (sandR - cr) * sandBlend;
            cg = cg + (sandG - cg) * sandBlend;
            cb = cb + (sandB - cb) * sandBlend;
          }

          terrCol.setXYZ(vIdx, cr, cg, cb);
        }
      }
    }

    roadPos.needsUpdate = true;
    roadUv.needsUpdate = true;
    roadUv1.needsUpdate = true;
    this.roadGeo.computeVertexNormals();
    terrPos.needsUpdate = true;
    terrCol.needsUpdate = true;
    terrUv.needsUpdate = true;
    terrUv1.needsUpdate = true;
    this.terrainGeo.computeVertexNormals();

    if (this.waterMesh.visible) {
      this.waterMesh.position.set(
        roadCenterX(focusS + 60, this.blendCurveScale) + 65,
        roadElevationY(focusS) - 2.6,
        -(focusS + 60),
      );
    }
  }

  private hash(n: number): number {
    const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
    return x - Math.floor(x);
  }

  private updatePropsAndPosts(focusS: number, forceRefresh: boolean): void {
    const waterFactor = this.blendWaterFactor;
    const hasWater = waterFactor > 0.35;
    const startSlot = Math.floor((focusS - 22) / PROP_SPACING);
    const shouldRefreshAll = forceRefresh || this.propTransitionWave < 0.999;

    for (let i = 0; i < PROP_COUNT; i++) {
      const slot = startSlot + ((i - (startSlot % PROP_COUNT) + PROP_COUNT) % PROP_COUNT);
      if (!shouldRefreshAll && this.propSlotAssignments[i] === slot) continue;
      this.propSlotAssignments[i] = slot;

      const s = slot * PROP_SPACING;
      const h1 = this.hash(slot * 3.17);
      const h2 = this.hash(slot * 7.31);
      const h3 = this.hash(slot * 11.43);

      const side = h1 > 0.5 ? 1 : -1;
      const lateral = ROAD_HALF_WIDTH + 4.4 + h2 * 34;
      const adjustedLateral = hasWater && side === 1 ? -(ROAD_HALF_WIDTH + 4.2 + h2 * 26) : lateral * side;

      const cx = roadCenterX(s, this.blendCurveScale);
      const cy = roadElevationY(s);
      const tx = roadTangentX(s, this.blendCurveScale);
      const len = Math.hypot(tx, 1);
      const nx = 1 / len;
      const nz = tx / len;

      const wx = cx + nx * adjustedLateral;
      const wz = -s + nz * adjustedLateral;
      const absLat = Math.abs(adjustedLateral);
      const dir = adjustedLateral >= 0 ? 1 : -1;
      const wy = cy + this.computeTerrainHeightOffset(s, absLat, dir, waterFactor) - 0.42;

      // Staggered horizon morph wave so distant props smoothly settle/rise during biome shifts
      const distNorm = Math.max(0, Math.min(1, (s - focusS) / 220));
      const waveLocal = Math.max(0.001, Math.min(1, this.propTransitionWave * 1.45 - (1 - distNorm) * 0.45));
      const scale = (0.85 + h3 * 0.72) * waveLocal;
      this._dummy.position.set(wx, wy, wz);
      this._dummy.rotation.set(0, h1 * Math.PI * 2, 0);
      this._dummy.scale.set(scale, scale * (0.88 + h2 * 0.34), scale);
      this._dummy.updateMatrix();

      this.trunkMesh.setMatrixAt(i, this._dummy.matrix);
      this.canopyMesh.setMatrixAt(i, this._dummy.matrix);
      this.trunkMesh.setColorAt(i, this.blendTrunkColor);
      this.canopyMesh.setColorAt(i, h3 > 0.45 ? this.blendPropPrimary : this.blendPropSecondary);

      // Soft ground-contact AO shadow decal anchored cleanly right at trunk base
      this._dummy.position.set(wx, wy + 0.56, wz);
      this._dummy.rotation.set(0, 0, 0);
      this._dummy.scale.set(scale * 1.15, 1, scale * 1.15);
      this._dummy.updateMatrix();
      this.propAoMesh.setMatrixAt(i, this._dummy.matrix);
    }

    this.trunkMesh.instanceMatrix.needsUpdate = true;
    this.canopyMesh.instanceMatrix.needsUpdate = true;
    this.propAoMesh.instanceMatrix.needsUpdate = true;
    if (this.trunkMesh.instanceColor) this.trunkMesh.instanceColor.needsUpdate = true;
    if (this.canopyMesh.instanceColor) this.canopyMesh.instanceColor.needsUpdate = true;

    const postSpacing = 14;
    const basePost = Math.floor((focusS - 14) / postSpacing);
    for (let i = 0; i < 36; i++) {
      const slot = basePost + Math.floor(i / 2);
      const side = i % 2 === 0 ? -1 : 1;
      const s = slot * postSpacing;
      const cx = roadCenterX(s, this.blendCurveScale);
      const cy = roadElevationY(s);
      const tx = roadTangentX(s, this.blendCurveScale);
      const len = Math.hypot(tx, 1);
      const nx = 1 / len;
      const nz = tx / len;
      const wx = cx + nx * (ROAD_HALF_WIDTH + 0.85) * side;
      const wz = -s + nz * (ROAD_HALF_WIDTH + 0.85) * side;
      this._dummy.position.set(wx, cy - 0.02, wz);
      this._dummy.rotation.set(0, -Math.atan2(tx, 1), 0);
      this._dummy.scale.set(1, 1, 1);
      this._dummy.updateMatrix();
      this.postMesh.setMatrixAt(i, this._dummy.matrix);
    }
    this.postMesh.instanceMatrix.needsUpdate = true;

    // Continuous low racing guardrails visually framing hard lane bounds in racing modes
    if (this.guardrailMesh.visible) {
      const railBase = Math.floor((focusS - 16) / GUARDRAIL_SPACING);
      for (let i = 0; i < GUARDRAIL_COUNT; i++) {
        const slot = railBase + Math.floor(i / 2);
        const side = i % 2 === 0 ? -1 : 1;
        const s = slot * GUARDRAIL_SPACING;
        const cx = roadCenterX(s, this.blendCurveScale);
        const cy = roadElevationY(s);
        const tx = roadTangentX(s, this.blendCurveScale);
        const sy = roadSlopeY(s);
        const len = Math.hypot(tx, 1);
        const nx = 1 / len;
        const nz = tx / len;
        const wx = cx + nx * (ROAD_HALF_WIDTH + 0.14) * side;
        const wz = -s + nz * (ROAD_HALF_WIDTH + 0.14) * side;
        this._dummy.position.set(wx, cy, wz);
        this._dummy.rotation.set(Math.atan(sy), -Math.atan2(tx, 1), 0);
        this._dummy.scale.set(1, 1, 1);
        this._dummy.updateMatrix();
        this.guardrailMesh.setMatrixAt(i, this._dummy.matrix);
      }
      this.guardrailMesh.instanceMatrix.needsUpdate = true;
    }

    // Secondary low roadside shrubs/tufts along embankments for crisp FPV parallax
    const floraBase = Math.floor((focusS - 18) / FLORA_SPACING);
    for (let i = 0; i < FLORA_COUNT; i++) {
      const slot = floraBase + ((i - (floraBase % FLORA_COUNT) + FLORA_COUNT) % FLORA_COUNT);
      const s = slot * FLORA_SPACING;
      const h1 = this.hash(slot * 5.13 + 17);
      const h2 = this.hash(slot * 9.27 + 3);
      const side = h1 > 0.5 ? 1 : -1;
      const lat = ROAD_HALF_WIDTH + 1.55 + h2 * 4.4;
      const adjLat = hasWater && side === 1 ? -(ROAD_HALF_WIDTH + 1.45 + h2 * 3.2) : lat * side;
      const cx = roadCenterX(s, this.blendCurveScale);
      const cy = roadElevationY(s);
      const tx = roadTangentX(s, this.blendCurveScale);
      const len = Math.hypot(tx, 1);
      const nx = 1 / len;
      const nz = tx / len;
      const dir = adjLat >= 0 ? 1 : -1;
      const wy = cy + this.computeTerrainHeightOffset(s, Math.abs(adjLat), dir, waterFactor) - 0.16;
      const sc = 0.68 + h2 * 0.66;
      this._dummy.position.set(cx + nx * adjLat, wy, -s + nz * adjLat);
      this._dummy.rotation.set(0, h1 * Math.PI * 2, 0);
      this._dummy.scale.set(sc, sc * (0.78 + h1 * 0.4), sc);
      this._dummy.updateMatrix();
      this.floraMesh.setMatrixAt(i, this._dummy.matrix);
      this.floraMesh.setColorAt(i, h2 > 0.5 ? this.blendPropSecondary : this.blendGroundAlt);
    }
    this.floraMesh.instanceMatrix.needsUpdate = true;
    if (this.floraMesh.instanceColor) this.floraMesh.instanceColor.needsUpdate = true;
  }

  private updateHazardMeshes(focusS: number): void {
    let used = 0;
    if (this.mode !== 'endless' && this.hazards.length > 0) {
      for (let i = 0; i < this.hazards.length && used < HAZARD_MESH_POOL; i++) {
        const h = this.hazards[i];
        const ds = h.distance - focusS;
        if (ds < -14 || ds > 195) continue;
        const m = this.hazardMeshes[used++];
        m.material = this.hazardMaterials[h.kind];
        m.visible = true;
        const cx = roadCenterX(h.distance, this.blendCurveScale);
        const cy = roadElevationY(h.distance);
        const tx = roadTangentX(h.distance, this.blendCurveScale);
        const sy = roadSlopeY(h.distance);
        const len = Math.hypot(tx, 1);
        const nx = 1 / len;
        const nz = tx / len;
        m.position.set(cx + nx * h.laneOffset, cy + 0.055, -h.distance + nz * h.laneOffset);
        m.rotation.set(Math.atan(sy), -Math.atan2(tx, 1), 0);
        m.scale.set(h.radiusX * 2.65, 1, h.radiusZ * 2.65);
      }
    }
    for (let i = used; i < HAZARD_MESH_POOL; i++) {
      this.hazardMeshes[i].visible = false;
    }
  }

  private spawnDustParticle(origin: THREE.Vector3, speed: number, nitro: boolean): void {
    const idx = this.dustCursor;
    this.dustCursor = (this.dustCursor + 1) % DUST_PARTICLE_COUNT;
    this.dustAges[idx] = 0;
    this.dustPos[idx * 3] = origin.x + (Math.random() - 0.5) * 0.4;
    this.dustPos[idx * 3 + 1] = origin.y + 0.22;
    this.dustPos[idx * 3 + 2] = origin.z + 1.05;
    this.dustVel[idx * 3] = (Math.random() - 0.5) * (nitro ? 2.4 : 1.1);
    this.dustVel[idx * 3 + 1] = 0.7 + Math.random() * 1.1;
    this.dustVel[idx * 3 + 2] = speed * 0.14;
  }

  private updateParticles(dt: number, playerWorldPos: THREE.Vector3): void {
    const weather = getWeather(this.world.weatherId);
    if (this.weatherPoints.visible) {
      const fallSpeed = weather.id === 'rain' ? 28 : weather.id === 'snow' ? 3.8 : 0.7;
      const driftX = weather.id === 'snow' ? Math.sin(this.simTime * 0.9) * 1.8 : -0.6;
      for (let i = 0; i < WEATHER_PARTICLE_COUNT; i++) {
        let px = this.weatherPositions[i * 3];
        let py = this.weatherPositions[i * 3 + 1];
        let pz = this.weatherPositions[i * 3 + 2];

        px += driftX * dt;
        py -= fallSpeed * dt;
        pz += this.playerState.speed * 0.35 * dt;

        if (py < -1 || pz > playerWorldPos.z + 12) {
          px = playerWorldPos.x + (Math.random() - 0.5) * 44;
          py = playerWorldPos.y + 12 + Math.random() * 10;
          pz = playerWorldPos.z - Math.random() * 56;
        }
        this.weatherPositions[i * 3] = px;
        this.weatherPositions[i * 3 + 1] = py;
        this.weatherPositions[i * 3 + 2] = pz;
      }
      this.weatherGeo.attributes.position.needsUpdate = true;
    }

    for (let i = 0; i < DUST_PARTICLE_COUNT; i++) {
      this.dustAges[i] += dt * 1.85;
      if (this.dustAges[i] >= 1) {
        this._dummy.scale.set(0.001, 0.001, 0.001);
        this._dummy.position.set(0, -100, 0);
      } else {
        const life = 1 - this.dustAges[i];
        this.dustPos[i * 3] += this.dustVel[i * 3] * dt;
        this.dustPos[i * 3 + 1] += this.dustVel[i * 3 + 1] * dt;
        this.dustPos[i * 3 + 2] += this.dustVel[i * 3 + 2] * dt;
        this._dummy.position.set(this.dustPos[i * 3], this.dustPos[i * 3 + 1], this.dustPos[i * 3 + 2]);
        const s = (0.55 + this.dustAges[i] * 1.65) * life;
        this._dummy.scale.setScalar(s);
      }
      this._dummy.updateMatrix();
      this.dustMesh.setMatrixAt(i, this._dummy.matrix);
    }
    this.dustMesh.instanceMatrix.needsUpdate = true;
  }

  private placeBikeOnRoad(
    rig: BikeRig,
    distance: number,
    laneOffset: number,
    leanAngle: number,
    steerAngle: number,
    pitchAngle: number,
    speed: number,
    nitroActive: boolean,
    dt: number,
  ): THREE.Vector3 {
    const cx = roadCenterX(distance, this.blendCurveScale);
    const cy = roadElevationY(distance);
    const tx = roadTangentX(distance, this.blendCurveScale);
    const sy = roadSlopeY(distance);
    const len = Math.hypot(tx, 1);
    const nx = 1 / len;
    const nz = tx / len;

    const wx = cx + nx * laneOffset;
    const wz = -distance + nz * laneOffset;
    const road = getRoad(this.world.roadId);
    const rumble = road.rumbleAmp > 0 ? Math.sin(distance * 3.1) * road.rumbleAmp * Math.min(1, speed / 30) : 0;

    rig.root.position.set(wx, cy + 0.03 + rumble, wz);
    rig.root.rotation.y = -Math.atan2(tx, 1);
    rig.root.rotation.x = Math.atan(sy);

    const season = getSeason(this.world.seasonId);
    const weather = getWeather(this.world.weatherId);
    const lightsOn = this.currentNightFactor > 0.25 || season.lightsOn || weather.id !== 'clear';

    rig.updateAnimation({
      leanAngle,
      steerAngle,
      pitchAngle,
      speed,
      nitroActive,
      lightsOn,
      time: this.simTime,
      dt,
    });
    return this._vec3A.set(wx, cy, wz);
  }

  private finishRun(): void {
    const bike = getBike(this.saveData.selectedBikeId);
    const road = getRoad(this.world.roadId);
    const weather = getWeather(this.world.weatherId);

    const standings = computeStandings(
      this.saveData.riderName,
      this.getActiveColors(bike.id).primary,
      this.playerState.distance,
      this.playerFinishTime,
      this.rivalRigs.map((r) => r.state),
      this.rivalFinishTimes,
      CHAMPIONSHIP_POINTS,
    );

    const playerStanding = standings.find((s) => s.isPlayer);
    const position = playerStanding?.position ?? 1;

    let medal: 'gold' | 'silver' | 'bronze' | 'none' | undefined;
    let targets: { gold: number; silver: number; bronze: number } | undefined;
    let rewardCredits = 0;
    let champPoints = 0;
    let isNewBest = false;

    const diff = getDifficulty(this.difficultyId);
    if (this.mode === 'competitive') {
      champPoints = CHAMPIONSHIP_POINTS[position - 1] ?? 1;
      rewardCredits = Math.round(Math.max(80, 320 - (position - 1) * 45) * diff.rewardMult);
    } else if (this.mode === 'timetrial') {
      targets = getTimeTrialTargets(this.targetDistanceMeters, road, weather, diff.timeLimitMult);
      medal = getTimeTrialMedal(this.elapsedSec, targets);
      const baseReward = medal === 'gold' ? 300 : medal === 'silver' ? 210 : medal === 'bronze' ? 140 : 75;
      rewardCredits = Math.round(baseReward * diff.rewardMult);
      const prev = this.saveData.timeTrialRecords[this.world.terrainId];
      isNewBest = !prev || this.elapsedSec < prev.bestTimeSec;
    }

    this.screenState = 'gameover';
    document.body.dataset.state = 'gameover';
    this.audio.update(0, 1, false, false);
    this.audio.playChime('finish');

    const snapshot = this.buildHudSnapshot();
    snapshot.finishResult = {
      won: this.mode === 'competitive' ? position <= 3 : medal !== 'none',
      position,
      timeSec: this.elapsedSec,
      targetGoldSec: targets?.gold,
      targetSilverSec: targets?.silver,
      targetBronzeSec: targets?.bronze,
      medal,
      rewardCredits,
      championshipPointsEarned: champPoints,
      distanceMeters: Math.round(this.playerState.distance),
      topSpeedKmh: Math.round(this.playerState.topSpeedReached * 3.6),
      terrainsVisited: Math.max(1, this.terrainsVisitedSet.size),
      isNewBest,
    };

    this.callbacks.onScreenStateChange('gameover');
    this.callbacks.onRaceFinished(snapshot);
  }

  private buildHudSnapshot(): HudSnapshot {
    const bike = getBike(this.saveData.selectedBikeId);
    const stats = this.getActiveStats();
    const standings = computeStandings(
      this.saveData.riderName,
      this.getActiveColors(bike.id).primary,
      this.playerState.distance,
      this.playerFinishTime,
      this.rivalRigs.map((r) => r.state),
      this.rivalFinishTimes,
      CHAMPIONSHIP_POINTS,
    );
    const playerStanding = standings.find((s) => s.isPlayer);
    const stage = CHAMPIONSHIP_STAGES[this.stageRound - 1] ?? CHAMPIONSHIP_STAGES[0];
    const road = getRoad(this.world.roadId);
    const weather = getWeather(this.world.weatherId);
    const diff = getDifficulty(this.difficultyId);
    const targets =
      this.mode === 'timetrial'
        ? getTimeTrialTargets(this.targetDistanceMeters, road, weather, diff.timeLimitMult)
        : undefined;

    return {
      mode: this.mode,
      speedKmh: Math.round(this.playerState.speed * 3.6),
      maxSpeedKmh: Math.round(stats.topSpeed * stats.nitroPower * 3.6),
      leanDeg: Math.round((this.playerState.leanAngle * 180) / Math.PI),
      nitroRatio: Math.min(1, Math.max(0, this.playerState.nitroEnergy / Math.max(0.1, stats.nitroCapacity))),
      nitroActive: this.playerState.nitroActive,
      unlimitedNitro: this.mode === 'endless',
      distanceMeters: Math.round(this.playerState.distance),
      targetDistanceMeters: this.targetDistanceMeters,
      elapsedSec: this.elapsedSec,
      timeLimitSec: targets?.gold ?? 0,
      position: playerStanding?.position ?? 1,
      totalRacers: standings.length,
      world: { ...this.world },
      worldShiftCountdown: 0,
      nightFactor: this.currentNightFactor,
      dayPhaseLabel: this.currentDayPhaseLabel,
      rpmRatio: this.currentRpmRatio,
      gear: this.currentGear,
      cockpitVibX: this.lastCockpitVibX,
      cockpitVibY: this.lastCockpitVibY,
      cockpitPitchDeg: (this.playerState.pitchAngle + this.fpvJoltPitch) * (180 / Math.PI),
      cockpitRollDeg: -(this.playerState.leanAngle * 0.42 + this.fpvJoltRoll * 0.48) * (180 / Math.PI),
      terrainsVisited: Math.max(1, this.terrainsVisitedSet.size),
      stageName: stage.name,
      stageRound: this.stageRound,
      totalRounds: CHAMPIONSHIP_STAGES.length,
      weatherBanner: '',
      offRoad: this.playerState.offRoad,
      hazardHitKind: this.hazardHitTimer > 0 ? this.hazardHitKind : null,
      hazardHitIntensity: this.hazardHitTimer > 0 ? this.lastHazardIntensity : 0,
      difficulty: this.difficultyId,
      standings,
      credits: this.saveData.credits,
    };
  }

  private emitHud(): void {
    this.callbacks.onHudUpdate(this.buildHudSnapshot());
  }

  private stepSimulation(dt: number): void {
    this.simTime += dt;
    const road = getRoad(this.world.roadId);
    const weather = getWeather(this.world.weatherId);
    const stats = this.getActiveStats();

    if (this.screenState === 'title') {
      this.dayTime = (this.dayTime + dt / (DAY_CYCLE_SECONDS * 2.2)) % 1;
      this.playerState.distance += 20 * dt;
      this.playerState.speed = 20;
      const sway = Math.sin(this.simTime * 0.48) * 1.4;
      this.playerState.laneOffset = sway;
      this.playerState.leanAngle = Math.cos(this.simTime * 0.48) * 0.14;
      this.playerState.steerAngle = -this.playerState.leanAngle * 0.35;
      const bikePos = this.placeBikeOnRoad(
        this.playerRig,
        this.playerState.distance,
        this.playerState.laneOffset,
        this.playerState.leanAngle,
        this.playerState.steerAngle,
        0,
        20,
        false,
        dt,
      );

      this.updateSmoothAtmosphere(dt, bikePos);
      this.updateRoadAndTerrain(this.playerState.distance);
      this.updatePropsAndPosts(this.playerState.distance, true);

      if (this.garageMode) {
        this.garageOrbitAngle += dt * 0.24;
        const dist = 4.2;
        const desiredCamPos = this._vec3B.set(
          bikePos.x + Math.sin(this.garageOrbitAngle) * dist + 1.1,
          bikePos.y + 1.65,
          bikePos.z + Math.cos(this.garageOrbitAngle) * dist + 0.5,
        );
        this.camPos.lerp(desiredCamPos, 1 - Math.exp(-7 * dt));
        const lookRight = Math.cos(this.garageOrbitAngle) * 1.35;
        const lookFwd = -Math.sin(this.garageOrbitAngle) * 1.35;
        this.camLook.lerp(
          this._vec3B.set(bikePos.x + lookRight, bikePos.y + 0.78, bikePos.z + lookFwd),
          1 - Math.exp(-9 * dt),
        );
      } else {
        const orbitX = Math.sin(this.simTime * 0.28) * 1.4 + 2.1;
        const orbitY = 2.35 + Math.sin(this.simTime * 0.34) * 0.22;
        this.camPos.set(bikePos.x + orbitX, bikePos.y + orbitY, bikePos.z + 6.4);
        this.camLook.set(bikePos.x - 1.5, bikePos.y + 1.05, bikePos.z - 4.2);
      }

      this.skyMesh.position.copy(this.camPos);
      this.mountainRingMesh.position.set(this.camPos.x, this.camPos.y - 8, this.camPos.z);
      this.updateParticles(dt, bikePos);
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(this.camLook);
      return;
    }

    if (this.screenState === 'paused' || this.screenState === 'gameover') {
      return;
    }

    // Active Playing Loop (1st-person cockpit POV + Day-Night cycle + Independent Hidden Shifts!)
    this.elapsedSec += dt;
    this.dayTime = (this.dayTime + dt / DAY_CYCLE_SECONDS) % 1;

    if (this.mode === 'endless') {
      const shifted = stepIndependentWorldTimers(
        this.worldTimers,
        this.world,
        dt,
        Math.random,
        this.endlessPool,
      );
      if (shifted.changed.terrain) {
        this.world.terrainId = shifted.world.terrainId;
        this.terrainsVisitedSet.add(this.world.terrainId);
        this.propTargetKind = getTerrain(this.world.terrainId).propKind;
      }
      if (shifted.changed.road) {
        this.world.roadId = shifted.world.roadId;
        this.beginRoadTransition(this.world.roadId);
      }
      if (shifted.changed.season) {
        this.world.seasonId = shifted.world.seasonId;
      }
      if (shifted.changed.weather) {
        this.world.weatherId = shifted.world.weatherId;
      }
    }

    stepPlayerPhysics({
      state: this.playerState,
      input: this.input,
      stats,
      road,
      weather,
      curveScale: this.blendCurveScale,
      unlimitedNitro: this.mode === 'endless',
      strictLaneBounds: this.mode !== 'endless',
      dt,
    });

    // Realistic 6-speed motorcycle transmission & RPM modeling with shift thump
    const speedRatioTop = Math.max(0, Math.min(1.42, this.playerState.speed / Math.max(1, stats.topSpeed)));
    const accelG = (this.playerState.speed - this.lastSpeedForAccel) / Math.max(0.004, dt);
    this.lastSpeedForAccel = this.playerState.speed;
    const gearBands = [0, 0.22, 0.40, 0.58, 0.74, 0.90, 1.55];
    let computedGear = 1;
    for (let g = 1; g <= 6; g++) {
      if (speedRatioTop >= gearBands[g - 1]) computedGear = g;
    }
    if (computedGear > this.currentGear && this.playerState.speed > 14) {
      // Brief clutch-kick suspension pitch dip on upshift (audio shift thump fires inside EngineAudio.update)
      this.fpvJoltPitchVel += 0.24;
    }
    this.currentGear = computedGear;
    const gMin = gearBands[computedGear - 1];
    const gMax = gearBands[computedGear];
    const localRpm = Math.max(0.18, Math.min(1.0, (speedRatioTop - gMin) / Math.max(0.08, gMax - gMin) * 0.68 + 0.30));
    this.currentRpmRatio = damp(this.currentRpmRatio, this.playerState.nitroActive ? Math.min(1, localRpm + 0.14) : localRpm, 12, dt);

    // 2nd-order damped suspension springs driven by acceleration squat, braking dive & hazard impacts
    const squatTarget = Math.max(-0.04, Math.min(0.04, accelG * 0.0014));
    this.fpvJoltPitchVel += (-this.fpvJoltPitch * 54 - this.fpvJoltPitchVel * 8.2 + squatTarget * 32) * dt;
    this.fpvJoltPitch += this.fpvJoltPitchVel * dt;
    this.fpvJoltRollVel += (-this.fpvJoltRoll * 44 - this.fpvJoltRollVel * 7.6) * dt;
    this.fpvJoltRoll += this.fpvJoltRollVel * dt;
    this.fpvShake = Math.max(0, this.fpvShake - dt * 2.1);
    if (this.hazardHitTimer > 0) {
      this.hazardHitTimer = Math.max(0, this.hazardHitTimer - dt);
    }

    // Road Hazard Collision (Competitive & Time Trial ONLY — slashes speed sharply + jolt + audio!)
    if (this.mode !== 'endless' && this.hazards.length > 0) {
      const diff = getDifficulty(this.difficultyId);
      const impact = checkHazardCollision(
        this.hazards,
        this.playerState.distance,
        this.playerState.laneOffset,
        diff,
      );
      if (impact) {
        this.playerState.speed = Math.max(7.5, this.playerState.speed * impact.speedMultiplier);
        this.playerState.lateralVel += impact.lateralImpulse;
        this.playerState.leanAngle = Math.max(
          -0.68,
          Math.min(0.68, this.playerState.leanAngle + impact.joltRoll),
        );
        this.fpvJoltPitch += impact.joltPitch;
        this.fpvJoltPitchVel += impact.joltPitch * 8.5;
        this.fpvJoltRoll += impact.joltRoll;
        this.fpvJoltRollVel += impact.joltRoll * 7.2;
        this.fpvShake = Math.min(1, this.fpvShake + impact.shakeAmount);
        this.hazardHitKind = impact.kind;
        this.hazardHitTimer = 0.62;
        this.lastHazardIntensity = impact.shakeAmount;
        this.audio.playHazardHit(impact.kind);
        // Burst splash/gravel spray particles behind bike
        const sprayOrigin = this._vec3A.set(
          roadCenterX(this.playerState.distance, this.blendCurveScale) + this.playerState.laneOffset,
          roadElevationY(this.playerState.distance),
          -this.playerState.distance,
        );
        for (let k = 0; k < 8; k++) {
          this.spawnDustParticle(sprayOrigin, this.playerState.speed * 1.4, true);
        }
        this.emitHud();
      }
    }

    if (this.mode === 'competitive') {
      const stage = CHAMPIONSHIP_STAGES[this.stageRound - 1] ?? CHAMPIONSHIP_STAGES[0];
      const diff = getDifficulty(this.difficultyId);
      stepAiRacers(
        this.rivalRigs.map((r) => r.state),
        this.playerState.distance,
        stage.rivalPace * diff.aiPaceMult,
        stats.topSpeed * 0.94,
        dt,
      );
      for (const r of this.rivalRigs) {
        if (this.rivalFinishTimes[r.state.id] === null && r.state.distance >= this.targetDistanceMeters) {
          this.rivalFinishTimes[r.state.id] = this.elapsedSec;
        }
        this.placeBikeOnRoad(
          r.rig,
          r.state.distance,
          r.state.laneOffset,
          r.state.leanAngle,
          -r.state.leanAngle * 0.25,
          0.01,
          r.state.speed,
          false,
          dt,
        );
      }
    }

    const bikePos = this.placeBikeOnRoad(
      this.playerRig,
      this.playerState.distance,
      this.playerState.laneOffset,
      this.playerState.leanAngle,
      this.playerState.steerAngle,
      this.playerState.pitchAngle + this.fpvJoltPitch,
      this.playerState.speed,
      this.playerState.nitroActive,
      dt,
    );

    if (this.playerState.nitroActive || this.playerState.offRoad || weather.id === 'rain') {
      if (Math.random() < (this.playerState.nitroActive ? 0.9 : 0.4)) {
        this.spawnDustParticle(bikePos, this.playerState.speed, this.playerState.nitroActive);
      }
    }

    this.updateSmoothAtmosphere(dt, bikePos);
    this.updateRoadAndTerrain(this.playerState.distance);
    this.updatePropsAndPosts(this.playerState.distance, true);
    this.updateHazardMeshes(this.playerState.distance);

    // True 1st-Person Cockpit POV Camera attached to leaning motorcycle frame with micro vibration & suspension jolt!
    this.playerRig.tiltPivot.updateWorldMatrix(true, false);
    this.playerRig.getCockpitEyeLocal(this._vec3B);
    this._vec3B.applyMatrix4(this.playerRig.tiltPivot.matrixWorld);

    const speedRatio = Math.min(1.45, this.playerState.speed / 58);
    const engineBuzz = 0.0016 + this.currentRpmRatio * 0.0032 + (this.playerState.nitroActive ? 0.0024 : 0);
    const roadVib = (road.rumbleAmp * 0.72 + 0.0022) * speedRatio + (this.playerState.offRoad ? 0.011 : 0);
    const aeroBuffet = Math.max(0, (speedRatio - 0.65) * 0.0065);
    const vibX =
      Math.sin(this.simTime * (46 + this.currentRpmRatio * 48)) * engineBuzz +
      Math.sin(this.simTime * 29.4) * (roadVib + aeroBuffet) +
      (Math.random() - 0.5) * this.fpvShake * 0.095;
    const vibY =
      Math.cos(this.simTime * (62 + this.currentRpmRatio * 56)) * engineBuzz * 1.1 +
      Math.sin(this.simTime * 37.8 + 0.8) * (roadVib * 1.35 + aeroBuffet) +
      (Math.random() - 0.5) * this.fpvShake * 0.125;
    this.lastCockpitVibX = vibX * 145;
    this.lastCockpitVibY = vibY * 145;
    this.camera.position.set(this._vec3B.x + vibX, this._vec3B.y + vibY, this._vec3B.z);

    // Forward look point aligned with rider tilt, gentle steering anticipation & damped impact pitch
    this._vec3C.set(this.playerState.leanAngle * 3.8 + this.fpvJoltRoll * 2.4, 1.24 + this.fpvJoltPitch * 5.6, -36);
    this._vec3C.applyMatrix4(this.playerRig.root.matrixWorld);
    this.camera.lookAt(this._vec3C);

    // Natural rider lean horizon roll matching the tilting handlebars + impact wobble
    this.camera.rotation.z += -this.playerState.leanAngle * 0.44 - this.fpvJoltRoll * 0.38;
    this.playerRig.root.getWorldQuaternion(this._quatA);

    const targetFov = this.playerState.nitroActive ? 76 : 64 + Math.min(8, (this.playerState.speed / 70) * 8);
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = damp(this.camera.fov, targetFov, 6, dt);
      this.camera.updateProjectionMatrix();
    }

    // Subtle peripheral high-speed wind streak lines (>155 km/h or nitro)
    const kmh = this.playerState.speed * 3.6;
    const streakIntensity = this.playerState.nitroActive
      ? 0.42
      : Math.max(0, Math.min(0.28, (kmh - 155) / 210));
    this.windStreakLines.visible = streakIntensity > 0.015;
    if (this.windStreakLines.visible) {
      this.windStreakMat.opacity = streakIntensity;
      this.windStreakLines.position.copy(this.camera.position);
      this.windStreakLines.quaternion.copy(this.camera.quaternion);
      const posAttr = this.windStreakGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < WIND_STREAK_COUNT; i++) {
        const idx = i * 4;
        let wz = this.windStreakData[idx + 2] + this.playerState.speed * 0.65 * dt;
        if (wz > -0.6) wz = -14 - Math.random() * 4;
        this.windStreakData[idx + 2] = wz;
        const wx = this.windStreakData[idx];
        const wy = this.windStreakData[idx + 1];
        const wl = this.windStreakData[idx + 3] * (0.8 + streakIntensity * 1.4);
        posAttr.setXYZ(i * 2, wx, wy, wz);
        posAttr.setXYZ(i * 2 + 1, wx, wy, wz - wl);
      }
      posAttr.needsUpdate = true;
    }

    this.skyMesh.position.copy(this.camera.position);
    this.mountainRingMesh.position.set(this.camera.position.x, this.camera.position.y - 8, this.camera.position.z);
    this.updateParticles(dt, bikePos);

    this.audio.update(
      this.playerState.speed,
      stats.topSpeed,
      this.playerState.nitroActive,
      this.screenState === 'playing',
      weather.id,
      this.currentGear,
      this.currentRpmRatio,
    );

    if (this.mode !== 'endless' && this.targetDistanceMeters > 0 && this.playerState.distance >= this.targetDistanceMeters) {
      this.playerFinishTime = this.elapsedSec;
      this.finishRun();
      return;
    }

    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.095) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }
  }

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.frameId = window.setTimeout(() => this.tick(), 16);
    } else {
      this.frameId = requestAnimationFrame(() => this.tick());
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (typeof gl.fenceSync === 'function') {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(cb, 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    } else {
      this.frameId = window.setTimeout(cb, 80);
    }
  }

  private renderPlanarReflectionPass(): void {
    if (!this.puddleMesh.visible) return;
    const roadY = roadElevationY(this.playerState.distance) + 0.03;

    // Mirror main camera position & forward target vertically across road plane y = roadY
    this.camera.updateMatrixWorld();
    const camPos = this._vec3A.copy(this.camera.position);
    this.camera.getWorldDirection(this._vec3B);
    const target = this._vec3C.copy(camPos).addScaledVector(this._vec3B, 28);

    this.reflectCamera.fov = this.camera.fov;
    this.reflectCamera.aspect = this.camera.aspect;
    this.reflectCamera.near = this.camera.near;
    this.reflectCamera.far = this.camera.far;
    this.reflectCamera.position.set(camPos.x, 2 * roadY - camPos.y, camPos.z);
    this.reflectCamera.up.set(0, 1, 0);
    this.reflectCamera.lookAt(target.x, 2 * roadY - target.y, target.z);
    this.reflectCamera.updateMatrixWorld();
    this.reflectCamera.updateProjectionMatrix();

    // Update texture projection matrix used by puddle shader to sample mirrored sky/trees/rivals
    this.reflectTextureMatrix
      .copy(this.reflectBiasMatrix)
      .multiply(this.reflectCamera.projectionMatrix)
      .multiply(this.reflectCamera.matrixWorldInverse);
    this.puddleMat.uniforms.uTextureMatrix.value.copy(this.reflectTextureMatrix);

    // Hide road/puddle meshes & FPV player rig during reflection capture
    const prevRoadVis = this.roadMesh.visible;
    const prevOverlayVis = this.roadOverlayMesh.visible;
    const prevPuddleVis = this.puddleMesh.visible;
    const prevWaterVis = this.waterMesh.visible;
    const prevPlayerVis = this.playerRig.root.visible;

    this.roadMesh.visible = false;
    this.roadOverlayMesh.visible = false;
    this.puddleMesh.visible = false;
    this.waterMesh.visible = false;
    if (this.screenState === 'playing') this.playerRig.root.visible = false;

    const prevTarget = this.renderer.getRenderTarget();
    this.renderer.setRenderTarget(this.reflectionRT);
    this.renderer.clear();
    this.renderer.render(this.scene, this.reflectCamera);
    this.renderer.setRenderTarget(prevTarget);

    this.roadMesh.visible = prevRoadVis;
    this.roadOverlayMesh.visible = prevOverlayVis;
    this.puddleMesh.visible = prevPuddleVis;
    this.waterMesh.visible = prevWaterVis;
    this.playerRig.root.visible = prevPlayerVis;
  }

  private tick(): void {
    if (this.disposed) return;
    const now = performance.now();
    const rawDt = (now - this.lastFrameTs) / 1000;
    this.lastFrameTs = now;
    const dt = Math.min(Math.max(rawDt, 0.008), 0.05);

    this.stepSimulation(dt);
    this.renderPlanarReflectionPass();
    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(() => this.tick());
    } else {
      this.frameId = requestAnimationFrame(() => this.tick());
    }
  }

  private handleResize(): void {
    if (this.disposed) return;
    const w = Math.max(320, this.container.clientWidth || window.innerWidth);
    const h = Math.max(240, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.reflectCamera.aspect = w / h;
    this.reflectCamera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  private handleKeyDown = (e: KeyboardEvent): void => {
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

    const code = e.code;
    this.audio.unlock(true);
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(code)) {
      e.preventDefault();
    }

    if (code === 'ArrowLeft' || code === 'KeyA') this.input.left = true;
    if (code === 'ArrowRight' || code === 'KeyD') this.input.right = true;
    if (code === 'Space') this.input.nitro = true;
    if (code === 'ArrowDown' || code === 'KeyS') this.input.brake = true;

    if (code === 'KeyP' || code === 'Escape') {
      if (this.screenState === 'playing') this.pause();
      else if (this.screenState === 'paused') this.resume();
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    const code = e.code;
    if (code === 'ArrowLeft' || code === 'KeyA') this.input.left = false;
    if (code === 'ArrowRight' || code === 'KeyD') this.input.right = false;
    if (code === 'Space') this.input.nitro = false;
    if (code === 'ArrowDown' || code === 'KeyS') this.input.brake = false;
  };

  private handleBlur = (): void => {
    this.input = { left: false, right: false, nitro: false, brake: false };
  };

  private handleVisibility = (): void => {
    if (document.hidden) {
      this.input = { left: false, right: false, nitro: false, brake: false };
    }
  };

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
  };
}
