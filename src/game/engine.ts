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
  getDefaultCustomization,
  getDefaultUpgrades,
  getDifficulty,
  getRoad,
  getSeason,
  getTerrain,
  getTireCompound,
  getTimeTrialMedal,
  getTimeTrialTargets,
  getWeather,
} from './catalog';
import { EngineAudio, UiSoundKind } from './audio';
import { BikeRig, createBikeRig } from './bikeModel';
import {
  CHECKPOINT_FRACTIONS,
  computeGhostDeltaSec,
  computeSlipstreamFactor,
  computeTunnelFactor,
  computeWheeliePitch,
  detectHazardNearMisses,
  detectRivalNearMisses,
  getCheckpointSectorReached,
  getTimePresetPhase,
  getTunnelRangeForIndex,
  sampleGhostAtTime,
  TUNNEL_LENGTH,
} from './gameplay';
import { checkHazardCollision, generateRaceHazards } from './hazards';
import {
  SCENIC_TOUR_STOPS,
  evaluateNewRouteStamps,
  getLandmarkForTerrain,
  pickRandomRivalOffset,
} from './landmarks';
import {
  TerrainLandmarkRig,
  createDeerSilhouette,
  createHorizonSilhouetteRing,
  createRainCurtain,
  createSunshaftCone,
  createTerrainLandmark,
} from './landmarks3d';
import {
  PlayerPhysicsState,
  computeStandings,
  createInitialPlayerState,
  formatTimeClock,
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
  BikeCustomization,
  CheckpointSplit,
  ComboEvent,
  DifficultyId,
  EndlessCustomPool,
  EndlessTimePreset,
  EndlessWeatherPreset,
  GameMode,
  GhostSample,
  HazardKind,
  HudSnapshot,
  InputState,
  JournalEvent,
  PhotoModeState,
  RadioStationId,
  RoadHazard,
  SaveData,
  ScreenState,
  TerrainLandmarkKind,
  TerrainPropKind,
  TireCompoundId,
  WorldSelection,
} from './types';
import {
  createBirdGeometry,
  createFinishGantry,
  createGuidepostGeometry,
  createOverheadSign,
  createStreetLampParts,
  createTunnelSegment,
  getBiomePropDefinition,
  getRoadsideFloraGeometry,
  TunnelInstance,
} from './worldBuilder';

const ROAD_SEGMENTS = 88;
const ROAD_LOOKBACK = 20;
const ROAD_LOOKAHEAD = 250;
const TERRAIN_SIDE_VERTS = 10;
const TERRAIN_HALF_SPAN = 112;
const PROP_COUNT = 124;
const PROP_SPACING = 3.8;
const FLORA_COUNT = 96;
const FLORA_SPACING = 2.6;
const HAZARD_MESH_POOL = 28;
const WIND_STREAK_COUNT = 44;
const WEATHER_PARTICLE_COUNT = 320;
const DUST_PARTICLE_COUNT = 48;
const STAR_COUNT = 260;

export interface JournalDiscoveryPayload {
  terrainId?: string;
  roadId?: string;
  landmarkKind?: TerrainLandmarkKind;
  newStamps?: string[];
  event?: JournalEvent;
}

export interface GameEngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onScreenStateChange: (state: ScreenState) => void;
  onRaceFinished: (snapshot: HudSnapshot) => void;
  onJournalDiscovery?: (payload: JournalDiscoveryPayload) => void;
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
  private headlampSpot: THREE.SpotLight;
  private headlampTarget: THREE.Object3D;
  private hemiLight: THREE.HemisphereLight;
  private fog: THREE.FogExp2;

  private skyMesh: THREE.Mesh;
  private skyShaderMat: THREE.ShaderMaterial;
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
  private mirrorRT: THREE.WebGLRenderTarget;
  private mirrorCamera: THREE.PerspectiveCamera;
  private mirrorFrameCounter = 0;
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
  private waterMat: THREE.MeshStandardMaterial;
  private waterOpacity = 0;

  private trunkMesh: THREE.InstancedMesh;
  private canopyMesh: THREE.InstancedMesh;
  private trunkMat: THREE.MeshStandardMaterial;
  private canopyMat: THREE.MeshStandardMaterial;
  private propSlotAssignments: Float32Array;
  private propCurrentKind: TerrainPropKind = 'pine';
  private propTargetKind: TerrainPropKind = 'pine';
  private propScaleTransition = 1; // smoothly shrinks to 0 on biome swap then grows back to 1

  private floraMesh: THREE.InstancedMesh;
  private floraMat: THREE.MeshStandardMaterial;
  private postMesh: THREE.InstancedMesh;
  private railMesh: THREE.InstancedMesh;

  // Richer world elements: 16 bespoke terrain landmarks, horizon ring, wildlife, fireflies, wake petals, sunshafts, rain curtain, tunnel, overhead sign, lamps, birds
  private terrainLandmarkCache = new Map<TerrainLandmarkKind, TerrainLandmarkRig>();
  private activeLandmarkKind: TerrainLandmarkKind | null = null;
  private activeLandmarkName = '';
  private horizonRing: THREE.Mesh;
  private horizonRingMat: THREE.MeshBasicMaterial;
  private deerGroup: THREE.Group[] = [];
  private deerData: Array<{ s: number; side: number; lat: number; phase: number; speed: number }> = [];
  private fireflyPoints: THREE.Points;
  private fireflyGeo: THREE.BufferGeometry;
  private fireflyMat: THREE.PointsMaterial;
  private fireflyPos: Float32Array;
  private wakePoints: THREE.Points;
  private wakeGeo: THREE.BufferGeometry;
  private wakeMat: THREE.PointsMaterial;
  private wakePos: Float32Array;
  private wakeVel: Float32Array;
  private sunshaftCone: THREE.Mesh;
  private sunshaftMat: THREE.ShaderMaterial;
  private sunshaftOpacity = 0;
  private rainCurtain: THREE.Mesh;
  private rainCurtainMat: THREE.MeshBasicMaterial;
  private lightningFlash = 0;
  private lightningCooldown = 14;
  private tunnelInstance: TunnelInstance;
  private activeTunnelIdx = -1;
  private overheadSign: { group: THREE.Group; updateLabel: (t: string, s: string) => void };
  private lastSignTerrainId = '';
  private lampPoleMesh: THREE.InstancedMesh;
  private lampBulbMesh: THREE.InstancedMesh;
  private lampBulbMat: THREE.MeshStandardMaterial;
  private birdMesh: THREE.InstancedMesh;
  private birdData: Float32Array;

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
  private ghostRig: BikeRig | null = null;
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
  private blendCloudCover = 0.36;

  private audio = new EngineAudio();
  private resizeObserver: ResizeObserver;

  private mode: GameMode = 'endless';
  private screenState: ScreenState = 'title';
  private garageMode = false;
  private garageOrbitAngle = 0.72;
  private world: WorldSelection = { ...DEFAULT_WORLD };
  private endlessPool: EndlessCustomPool | undefined = undefined;
  private endlessTimePreset: EndlessTimePreset = 'auto';
  private endlessWeatherPreset: EndlessWeatherPreset = 'auto';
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

  // Gameplay depth state (tunnels, wheelies, drafting, near-miss combos, checkpoints, ghost replay, photo mode)
  private inTunnelFactor = 0;
  private slipstreamFactor = 0;
  private slipstreamWasActive = false;
  private nearMissCount = 0;
  private comboCount = 0;
  private comboCreditsEarned = 0;
  private cleanRunFlag = true;
  private passedHazardIds = new Set<number>();
  private rivalMissCooldown = new Map<string, number>();
  private checkpointCount = 0;
  private lastCheckpoint: CheckpointSplit | null = null;
  private lastComboEvent: ComboEvent | null = null;
  private comboSeq = 0;
  private ghostPlaybackSamples: GhostSample[] = [];
  private ghostRecordSamples: GhostSample[] = [];
  private ghostRecordAccum = 0;
  private ghostDeltaSec: number | null = null;
  private wheeliePitch = 0;
  private prevSpeed = 0;
  private scenicTourActive = false;
  private scenicTourIdx = 0;
  private scenicTourTimer = 0;
  private cruiseControlActive = false;
  private cruiseSpeedMs = 34;
  private tireCompound: TireCompoundId = 'balanced';
  private discoveredLandmarksSet = new Set<string>();
  private discoveredTerrainsSet = new Set<string>();
  private discoveredRoadsSet = new Set<string>();
  private earnedStampsSet = new Set<string>();
  private lastJournalEvent: JournalEvent | null = null;
  private journalSeq = 0;
  private journalEventTimer = 0;
  private stampCheckAccum = 0;
  private photoMode: PhotoModeState = {
    active: false,
    yawDeg: 34,
    pitchDeg: 14,
    distance: 4.5,
    fov: 50,
    blur: 0,
    lighting: 'live',
    hideUi: false,
  };
  private savedPhotoCamPos = new THREE.Vector3();
  private savedPhotoCamQuat = new THREE.Quaternion();
  private savedPhotoFov = 64;
  private savedPhotoSunIntensity = 2.3;
  private savedPhotoSunColor = new THREE.Color();
  private savedPhotoHemiIntensity = 0.85;
  private savedPhotoFogColor = new THREE.Color();
  private savedPhotoExposure = 0.94;

  // Ultra-realistic FPV cockpit dynamics (suspension jolt, damped camera shake, boundary scrape, hazard feedback)
  private fpvJoltPitch = 0;
  private fpvJoltRoll = 0;
  private fpvShake = 0;
  private boundaryAudioCooldown = 0;
  private curbRumble = 0;
  private tftUpdateAccum = 0;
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

    // Subtle cool counter-rim directional light for sculpted cockpit chrome & ridge depth
    this.rimLight = new THREE.DirectionalLight(0x8bb8e8, 0.52);
    this.rimLight.position.set(-28, 22, -40);
    this.scene.add(this.rimLight);

    // Real steerable night/dusk headlamp SpotLight (illuminates asphalt, hazards, and roadside trees)
    this.headlampSpot = new THREE.SpotLight(0xffe6b8, 0, 56, Math.PI * 0.24, 0.58, 1.35);
    this.headlampSpot.castShadow = false;
    this.headlampTarget = new THREE.Object3D();
    this.scene.add(this.headlampSpot);
    this.scene.add(this.headlampTarget);
    this.headlampSpot.target = this.headlampTarget;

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

    // Working rear-view mirror render target & horizontally mirrored UV texture
    const mirrorW = this.isSoftwareGl ? 128 : 256;
    const mirrorH = this.isSoftwareGl ? 64 : 128;
    this.mirrorRT = new THREE.WebGLRenderTarget(mirrorW, mirrorH, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      type: THREE.UnsignedByteType,
      depthBuffer: true,
      stencilBuffer: false,
    });
    this.mirrorRT.texture.wrapS = THREE.RepeatWrapping;
    this.mirrorRT.texture.repeat.x = -1;
    this.mirrorRT.texture.offset.x = 1;
    this.mirrorCamera = new THREE.PerspectiveCamera(56, mirrorW / mirrorH, 0.25, 650);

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
      aoMapIntensity: 0.85,
      envMapIntensity: 0.14,
      metalness: 0.0,
      flatShading: false,
    });
    this.terrainMesh = new THREE.Mesh(this.terrainGeo, this.terrainMat);
    this.terrainMesh.receiveShadow = true;
    this.terrainMesh.frustumCulled = false;
    this.scene.add(this.terrainMesh);

    this.waterMat = new THREE.MeshStandardMaterial({
      color: 0x3c96a8,
      normalMap: this.rainRippleTex,
      normalScale: new THREE.Vector2(0.35, 0.35),
      roughness: 0.16,
      metalness: 0.4,
      transparent: true,
      opacity: 0,
    });
    this.waterMesh = new THREE.Mesh(new THREE.PlaneGeometry(520, 420), this.waterMat);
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

    // Sleek steel roadside guardrails visible in Competitive & Time Trial to reinforce lane bounds
    const railGeo = new THREE.BoxGeometry(0.14, 0.34, 7.6);
    const railMat = new THREE.MeshStandardMaterial({
      color: 0xc2cbd1,
      roughness: 0.42,
      metalness: 0.72,
    });
    this.railMesh = new THREE.InstancedMesh(railGeo, railMat, 64);
    this.railMesh.frustumCulled = false;
    this.railMesh.visible = false;
    this.scene.add(this.railMesh);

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
    const startCustom = initialSave.bikeCustom?.[startBike.id] ?? getDefaultCustomization(startBike);
    this.playerRig = createBikeRig(startBike.archetype, startColors, this.contactShadowTex, true, startCustom);
    this.playerRig.setMirrorTexture(this.mirrorRT.texture);
    this.currentBikeId = startBike.id;
    this.scene.add(this.playerRig.root);

    // Richer worlds: 16 bespoke terrain landmarks (lazy-cached), ultra-distant horizon ring, wildlife, fireflies, wake petals, sunshafts, rain curtain
    this.horizonRing = createHorizonSilhouetteRing();
    this.horizonRingMat = this.horizonRing.material as THREE.MeshBasicMaterial;
    this.scene.add(this.horizonRing);

    for (let i = 0; i < 3; i++) {
      const deer = createDeerSilhouette();
      deer.visible = false;
      this.scene.add(deer);
      this.deerGroup.push(deer);
      this.deerData.push({
        s: 60 + i * 95,
        side: i % 2 === 0 ? -1 : 1,
        lat: 16 + (i % 3) * 6.5,
        phase: i * 1.9,
        speed: 3.6 + i * 0.55,
      });
    }

    const fireflyCount = 48;
    this.fireflyPos = new Float32Array(fireflyCount * 3);
    for (let i = 0; i < fireflyCount; i++) {
      this.fireflyPos[i * 3] = (Math.random() - 0.5) * 40;
      this.fireflyPos[i * 3 + 1] = 0.8 + Math.random() * 4.2;
      this.fireflyPos[i * 3 + 2] = -Math.random() * 55;
    }
    this.fireflyGeo = new THREE.BufferGeometry();
    this.fireflyGeo.setAttribute('position', new THREE.BufferAttribute(this.fireflyPos, 3));
    this.fireflyMat = new THREE.PointsMaterial({
      color: 0xffe97f,
      size: 0.24,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.fireflyPoints = new THREE.Points(this.fireflyGeo, this.fireflyMat);
    this.fireflyPoints.visible = false;
    this.fireflyPoints.frustumCulled = false;
    this.scene.add(this.fireflyPoints);

    const wakeCount = 28;
    this.wakePos = new Float32Array(wakeCount * 3);
    this.wakeVel = new Float32Array(wakeCount * 3);
    for (let i = 0; i < wakeCount; i++) {
      this.wakePos[i * 3] = (Math.random() - 0.5) * 8;
      this.wakePos[i * 3 + 1] = 0.3 + Math.random() * 2.2;
      this.wakePos[i * 3 + 2] = -Math.random() * 14;
      this.wakeVel[i * 3] = (Math.random() - 0.5) * 1.4;
      this.wakeVel[i * 3 + 1] = 0.4 + Math.random() * 0.8;
      this.wakeVel[i * 3 + 2] = 6 + Math.random() * 7;
    }
    this.wakeGeo = new THREE.BufferGeometry();
    this.wakeGeo.setAttribute('position', new THREE.BufferAttribute(this.wakePos, 3));
    this.wakeMat = new THREE.PointsMaterial({
      color: 0xf9b7cb,
      size: 0.16,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    this.wakePoints = new THREE.Points(this.wakeGeo, this.wakeMat);
    this.wakePoints.visible = false;
    this.wakePoints.frustumCulled = false;
    this.scene.add(this.wakePoints);

    this.sunshaftCone = createSunshaftCone();
    this.sunshaftMat = this.sunshaftCone.material as THREE.ShaderMaterial;
    this.scene.add(this.sunshaftCone);

    this.rainCurtain = createRainCurtain();
    this.rainCurtainMat = this.rainCurtain.material as THREE.MeshBasicMaterial;
    this.scene.add(this.rainCurtain);

    this.tunnelInstance = createTunnelSegment(ROAD_HALF_WIDTH, TUNNEL_LENGTH);
    this.tunnelInstance.group.visible = false;
    this.scene.add(this.tunnelInstance.group);

    this.overheadSign = createOverheadSign(ROAD_HALF_WIDTH);
    this.overheadSign.group.visible = false;
    this.scene.add(this.overheadSign.group);

    const lampParts = createStreetLampParts();
    const lampPoleMat = new THREE.MeshStandardMaterial({ color: 0x3b444b, roughness: 0.55, metalness: 0.65 });
    this.lampBulbMat = new THREE.MeshStandardMaterial({
      color: 0xfff0c4,
      emissive: new THREE.Color(0xffc966),
      emissiveIntensity: 0.0,
      roughness: 0.25,
    });
    this.lampPoleMesh = new THREE.InstancedMesh(lampParts.poleGeo, lampPoleMat, 18);
    this.lampBulbMesh = new THREE.InstancedMesh(lampParts.bulbGeo, this.lampBulbMat, 18);
    this.lampPoleMesh.frustumCulled = false;
    this.lampBulbMesh.frustumCulled = false;
    this.scene.add(this.lampPoleMesh);
    this.scene.add(this.lampBulbMesh);

    const birdGeo = createBirdGeometry();
    const birdMat = new THREE.MeshBasicMaterial({ color: 0x262e36, side: THREE.DoubleSide });
    this.birdMesh = new THREE.InstancedMesh(birdGeo, birdMat, 14);
    this.birdMesh.frustumCulled = false;
    this.birdData = new Float32Array(14 * 4);
    for (let i = 0; i < 14; i++) {
      this.birdData[i * 4] = (Math.random() - 0.5) * 90;
      this.birdData[i * 4 + 1] = 16 + Math.random() * 18;
      this.birdData[i * 4 + 2] = -30 - Math.random() * 110;
      this.birdData[i * 4 + 3] = Math.random() * Math.PI * 2;
    }
    this.scene.add(this.birdMesh);

    // Weather Particle Pool
    this.weatherPositions = new Float32Array(WEATHER_PARTICLE_COUNT * 3);
    for (let i = 0; i < WEATHER_PARTICLE_COUNT; i++) {
      this.weatherPositions[i * 3] = (Math.random() - 0.5) * 44;
      this.weatherPositions[i * 3 + 1] = Math.random() * 20;
      this.weatherPositions[i * 3 + 2] = (Math.random() - 0.5) * 60;
    }
    this.weatherGeo = new THREE.BufferGeometry();
    this.weatherGeo.setAttribute('position', new THREE.BufferAttribute(this.weatherPositions, 3));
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

    // Dust / Spray / Nitro Heat Smoke Particle Pool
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
    this.discoveredLandmarksSet = new Set(initialSave.discoveredLandmarks ?? []);
    this.discoveredTerrainsSet = new Set(initialSave.discoveredTerrains ?? []);
    this.discoveredRoadsSet = new Set(initialSave.discoveredRoads ?? []);
    this.earnedStampsSet = new Set(initialSave.routeStamps ?? []);
    this.audio.setMuted(initialSave.muted);
    this.audio.setRadioStation(initialSave.radioStation ?? (initialSave.radioOn ? 'lofi-dusk' : 'off'));
    this.audio.setBikeArchetype(startBike.archetype);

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
    this.discoveredLandmarksSet = new Set(save.discoveredLandmarks ?? []);
    this.discoveredTerrainsSet = new Set(save.discoveredTerrains ?? []);
    this.discoveredRoadsSet = new Set(save.discoveredRoads ?? []);
    this.earnedStampsSet = new Set(save.routeStamps ?? []);
    this.audio.setMuted(save.muted);
    this.audio.setRadioStation(save.radioStation ?? (save.radioOn ? 'lofi-dusk' : 'off'));
    this.rebuildPlayerBikeIfNeeded();
  }

  public setMuted(muted: boolean): void {
    this.audio.setMuted(muted);
  }

  public setRadioEnabled(enabled: boolean): void {
    this.audio.unlock(true);
    this.audio.setRadioEnabled(enabled);
  }

  public setRadioStation(station: RadioStationId): void {
    this.audio.unlock(true);
    this.audio.setRadioStation(station);
  }

  public setTireCompound(compound: TireCompoundId): void {
    this.tireCompound = compound;
    this.emitHud();
  }

  public toggleCruiseControl(): void {
    if (this.mode !== 'endless' || this.screenState !== 'playing') return;
    this.cruiseControlActive = !this.cruiseControlActive;
    if (this.cruiseControlActive) {
      this.cruiseSpeedMs = Math.max(16, Math.min(72, this.playerState.speed));
      this.audio.playUi('select');
    } else {
      this.audio.playUi('back');
    }
    this.emitHud();
  }

  public setCruiseControl(active: boolean): void {
    if (this.mode !== 'endless') return;
    this.cruiseControlActive = active;
    if (active) {
      this.cruiseSpeedMs = Math.max(16, Math.min(72, this.playerState.speed));
    }
    this.emitHud();
  }

  public playUiSound(kind: UiSoundKind): void {
    this.audio.unlock(true);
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

  public previewBikeAppearance(bikeId: string, colors: BikeColors, custom?: BikeCustomization): void {
    if (bikeId !== this.currentBikeId) {
      this.rebuildPlayerBike(bikeId, colors, custom);
    } else {
      this.playerRig.applyColors(colors);
      if (custom) this.playerRig.applyCustomization(custom);
    }
  }

  public setInputState(partial: Partial<InputState>): void {
    Object.assign(this.input, partial);
  }

  public enterPhotoMode(): void {
    if (this.photoMode.active) return;
    this.savedPhotoCamPos.copy(this.camera.position);
    this.savedPhotoCamQuat.copy(this.camera.quaternion);
    this.savedPhotoFov = this.camera.fov;
    this.savedPhotoSunIntensity = this.sunLight.intensity;
    this.savedPhotoSunColor.copy(this.sunLight.color);
    this.savedPhotoHemiIntensity = this.hemiLight.intensity;
    this.savedPhotoFogColor.copy(this.fog.color);
    this.savedPhotoExposure = this.renderer.toneMappingExposure;

    this.photoMode = { ...this.photoMode, active: true, hideUi: false };
    this.playerRig.setFirstPersonMode(false);
    this.applyPhotoModeCameraAndLighting();
  }

  public updatePhotoMode(partial: Partial<PhotoModeState>): void {
    this.photoMode = { ...this.photoMode, ...partial };
    if (this.photoMode.active) {
      this.applyPhotoModeCameraAndLighting();
    }
  }

  public exitPhotoMode(): void {
    if (!this.photoMode.active) return;
    this.photoMode.active = false;
    this.playerRig.setFirstPersonMode(this.screenState === 'paused' || this.screenState === 'playing');
    this.camera.position.copy(this.savedPhotoCamPos);
    this.camera.quaternion.copy(this.savedPhotoCamQuat);
    this.camera.fov = this.savedPhotoFov;
    this.camera.updateProjectionMatrix();
    this.sunLight.intensity = this.savedPhotoSunIntensity;
    this.sunLight.color.copy(this.savedPhotoSunColor);
    this.hemiLight.intensity = this.savedPhotoHemiIntensity;
    this.fog.color.copy(this.savedPhotoFogColor);
    this.renderer.toneMappingExposure = this.savedPhotoExposure;
    this.skyShaderMat.uniforms.uDaylight.value = 1 - this.currentNightFactor;
  }

  public capturePhotoDataUrl(): string {
    if (this.photoMode.active) {
      this.applyPhotoModeCameraAndLighting();
      this.renderer.render(this.scene, this.camera);
    }
    return this.renderer.domElement.toDataURL('image/png');
  }

  private applyPhotoModeCameraAndLighting(): void {
    const bikeRoot = this.playerRig.root.position;
    const yaw = (this.photoMode.yawDeg * Math.PI) / 180;
    const pitch = (this.photoMode.pitchDeg * Math.PI) / 180;
    const dist = Math.max(2.2, Math.min(9.5, this.photoMode.distance));
    const cx = bikeRoot.x + Math.sin(yaw) * Math.cos(pitch) * dist;
    const cy = bikeRoot.y + 0.95 + Math.sin(pitch) * dist;
    const cz = bikeRoot.z + Math.cos(yaw) * Math.cos(pitch) * dist;
    this.camera.position.set(cx, cy, cz);
    this.camera.lookAt(bikeRoot.x, bikeRoot.y + 0.78, bikeRoot.z);
    this.camera.fov = this.photoMode.fov;
    this.camera.updateProjectionMatrix();
    this.skyMesh.position.copy(this.camera.position);

    const p = this.photoMode.lighting;
    if (p === 'live') {
      this.sunLight.intensity = this.savedPhotoSunIntensity;
      this.sunLight.color.copy(this.savedPhotoSunColor);
      this.hemiLight.intensity = this.savedPhotoHemiIntensity;
      this.fog.color.copy(this.savedPhotoFogColor);
      this.renderer.toneMappingExposure = this.savedPhotoExposure;
    } else if (p === 'golden') {
      this.sunLight.intensity = 2.6;
      this.sunLight.color.set('#ffaa61');
      this.hemiLight.intensity = 0.85;
      this.fog.color.set('#d9936a');
      this.renderer.toneMappingExposure = 1.04;
    } else if (p === 'midnight') {
      this.sunLight.intensity = 0.7;
      this.sunLight.color.set('#7fa4e0');
      this.hemiLight.intensity = 0.36;
      this.fog.color.set('#0e172a');
      this.renderer.toneMappingExposure = 0.86;
    } else if (p === 'overcast') {
      this.sunLight.intensity = 1.25;
      this.sunLight.color.set('#d6e0e8');
      this.hemiLight.intensity = 1.15;
      this.fog.color.set('#b8c3cc');
      this.renderer.toneMappingExposure = 0.96;
    } else {
      this.sunLight.intensity = 2.15;
      this.sunLight.color.set('#f2f4f7');
      this.hemiLight.intensity = 0.42;
      this.fog.color.set('#22262b');
      this.renderer.toneMappingExposure = 1.08;
    }
    this.renderer.render(this.scene, this.camera);
  }

  public getRecordedGhostSamples(): GhostSample[] {
    return this.ghostRecordSamples;
  }

  public startRun(options: {
    mode: GameMode;
    world?: WorldSelection;
    stageRound?: number;
    difficultyId?: DifficultyId;
    endlessPool?: EndlessCustomPool;
    endlessTimePreset?: EndlessTimePreset;
    endlessWeatherPreset?: EndlessWeatherPreset;
    scenicTour?: boolean;
    tireCompound?: TireCompoundId;
  }): void {
    this.audio.unlock(false);
    this.exitPhotoMode();
    this.mode = options.mode;
    this.garageMode = false;
    this.input = { left: false, right: false, nitro: false, brake: false };
    if (options.difficultyId) this.difficultyId = options.difficultyId;
    if (options.tireCompound) this.tireCompound = options.tireCompound;
    this.endlessPool = options.endlessPool;
    this.endlessTimePreset = options.endlessTimePreset ?? 'auto';
    this.endlessWeatherPreset = options.endlessWeatherPreset ?? 'auto';
    this.scenicTourActive = this.mode === 'endless' && Boolean(options.scenicTour);
    this.scenicTourIdx = 0;
    this.scenicTourTimer = 0;
    this.cruiseControlActive = false;
    this.lightningFlash = 0;
    this.lightningCooldown = 10 + Math.random() * 14;
    this.lastJournalEvent = null;
    this.journalEventTimer = 0;

    this.fpvJoltPitch = 0;
    this.fpvJoltRoll = 0;
    this.fpvShake = 0;
    this.wheeliePitch = 0;
    this.prevSpeed = 0;
    this.inTunnelFactor = 0;
    this.slipstreamFactor = 0;
    this.slipstreamWasActive = false;
    this.nearMissCount = 0;
    this.comboCount = 0;
    this.comboCreditsEarned = 0;
    this.cleanRunFlag = true;
    this.passedHazardIds.clear();
    this.rivalMissCooldown.clear();
    this.checkpointCount = 0;
    this.lastCheckpoint = null;
    this.lastComboEvent = null;
    this.ghostRecordSamples = [];
    this.ghostRecordAccum = 0;
    this.ghostDeltaSec = null;
    this.hazardHitKind = null;
    this.hazardHitTimer = 0;
    this.lastHazardIntensity = 0;

    if (this.ghostRig) {
      this.scene.remove(this.ghostRig.root);
      this.ghostRig.dispose();
      this.ghostRig = null;
    }
    this.ghostPlaybackSamples = [];

    if (this.mode === 'competitive') {
      const round = Math.max(1, Math.min(CHAMPIONSHIP_STAGES.length, options.stageRound ?? 1));
      this.stageRound = round;
      const stage = CHAMPIONSHIP_STAGES[round - 1];
      this.world = { ...stage.world };
      this.targetDistanceMeters = stage.distanceMeters;
      this.dayTime = stage.world.seasonId === 'golden-dusk' ? 0.62 : 0.36;
      const diff = getDifficulty(this.difficultyId);
      this.hazards = generateRaceHazards(this.targetDistanceMeters, diff, 100 + round * 31);
    } else if (this.mode === 'timetrial') {
      this.stageRound = 1;
      this.world = options.world ? { ...options.world } : { ...this.world };
      this.targetDistanceMeters = TIME_TRIAL_DISTANCE;
      this.dayTime = this.world.seasonId === 'golden-dusk' ? 0.62 : 0.36;
      const diff = getDifficulty(this.difficultyId);
      const tSeed = this.world.terrainId.length * 41 + this.world.roadId.charCodeAt(0) * 19;
      this.hazards = generateRaceHazards(this.targetDistanceMeters, diff, tSeed);

      // Load personal-best ghost replay if available
      const savedGhost = this.saveData.timeTrialGhosts?.[this.world.terrainId];
      if (savedGhost && savedGhost.length >= 4) {
        this.ghostPlaybackSamples = savedGhost;
        const bike = getBike(this.saveData.selectedBikeId);
        this.ghostRig = createBikeRig(bike.archetype, getDefaultColorsForBike(bike), this.contactShadowTex, true);
        this.ghostRig.setGhostMode(true, 0x52e5cf);
        this.scene.add(this.ghostRig.root);
      }
    } else {
      this.stageRound = 1;
      if (this.scenicTourActive) {
        const stop = SCENIC_TOUR_STOPS[0];
        this.world = { ...stop.world };
        this.dayTime = stop.timePhase;
      } else if (options.endlessPool) {
        const pool = options.endlessPool;
        const base = options.world ? { ...options.world } : { ...this.world };
        this.world = {
          terrainId: pool.terrainIds.includes(base.terrainId) ? base.terrainId : pool.terrainIds[0] ?? base.terrainId,
          roadId: pool.roadIds.includes(base.roadId) ? base.roadId : pool.roadIds[0] ?? base.roadId,
          seasonId: pool.seasonIds.includes(base.seasonId) ? base.seasonId : pool.seasonIds[0] ?? base.seasonId,
          weatherId:
            this.endlessWeatherPreset !== 'auto'
              ? this.endlessWeatherPreset
              : pool.weatherIds.includes(base.weatherId)
                ? base.weatherId
                : pool.weatherIds[0] ?? base.weatherId,
        };
      } else {
        this.world = options.world ? { ...options.world } : { ...this.world };
        if (this.endlessWeatherPreset !== 'auto') {
          this.world.weatherId = this.endlessWeatherPreset;
        }
      }
      this.targetDistanceMeters = 0;
      this.worldTimers = createIndependentWorldTimers();
      if (!this.scenicTourActive) {
        this.dayTime = this.endlessTimePreset === 'auto' ? 0.36 : getTimePresetPhase(this.endlessTimePreset);
      }
      this.hazards = [];
    }

    this.rebuildPlayerBikeIfNeeded();
    this.audio.setBikeArchetype(getBike(this.saveData.selectedBikeId).archetype);
    this.playerRig.setFirstPersonMode(true);

    const stats = this.getActiveStats();
    this.playerState = createInitialPlayerState(stats);
    this.elapsedSec = 0;
    this.terrainsVisitedSet.clear();
    this.terrainsVisitedSet.add(this.world.terrainId);
    this.recordWorldDiscovery(this.world.terrainId, this.world.roadId);
    this.playerFinishTime = null;
    this.rivalFinishTimes = {};

    this.spawnRivals();
    this.snapWorldVisuals(this.world);
    this.updateRoadAndTerrain(0);
    this.updatePropsAndPosts(0, true);
    this.updateWorldLandmarksAndTunnels(0, 0);
    this.updateHazardMeshes(0);
    this.updateFinishGantryPosition();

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
    this.exitPhotoMode();
    this.screenState = 'playing';
    this.lastFrameTs = performance.now();
    document.body.dataset.state = 'playing';
    this.callbacks.onScreenStateChange('playing');
  }

  public returnToTitle(): void {
    this.exitPhotoMode();
    this.clearRivals();
    if (this.ghostRig) {
      this.scene.remove(this.ghostRig.root);
      this.ghostRig.dispose();
      this.ghostRig = null;
    }
    this.hazards = [];
    this.hazardMeshes.forEach((m) => (m.visible = false));
    this.windStreakLines.visible = false;
    this.finishGantry.visible = false;
    this.tunnelInstance.group.visible = false;
    this.overheadSign.group.visible = false;
    this.playerRig.setFirstPersonMode(false);
    this.screenState = 'title';
    this.input = { left: false, right: false, nitro: false, brake: false };
    this.playerState.distance = 0;
    this.playerState.laneOffset = 0;
    this.playerState.speed = 18;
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
    this.mirrorRT.dispose();
    this.ghostRig?.dispose();
    this.puddleMat.dispose();
    this.weatherMat.map?.dispose();
    this.propAoMesh.geometry.dispose();
    (this.propAoMesh.material as THREE.Material).dispose();
    this.floraMesh.geometry.dispose();
    this.floraMat.dispose();
    this.lampPoleMesh.geometry.dispose();
    this.lampBulbMesh.geometry.dispose();
    this.lampBulbMat.dispose();
    this.birdMesh.geometry.dispose();
    this.horizonRing.geometry.dispose();
    this.horizonRingMat.dispose();
    this.fireflyGeo.dispose();
    this.fireflyMat.dispose();
    this.wakeGeo.dispose();
    this.wakeMat.dispose();
    this.sunshaftCone.geometry.dispose();
    this.sunshaftMat.dispose();
    this.rainCurtain.geometry.dispose();
    this.rainCurtainMat.dispose();
    this.deerGroup.forEach((d) => {
      d.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          if (obj.material instanceof THREE.Material) obj.material.dispose();
        }
      });
    });
    this.terrainLandmarkCache.forEach((rig) => {
      rig.group.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          if (obj.material instanceof THREE.Material) obj.material.dispose();
        }
      });
    });
    this.terrainLandmarkCache.clear();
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
    const base = computeEffectiveStats(bike, upgrades, isEndless);
    if (isEndless) return base;
    const tire = getTireCompound(this.tireCompound);
    const wet = Math.max(0, Math.min(1, this.blendRoadWetness));
    const gripMult = tire.dryGripMult * (1 - wet) + tire.wetGripMult * wet;
    return {
      ...base,
      grip: base.grip * gripMult,
      topSpeed: base.topSpeed * tire.speedMult,
    };
  }

  private getActiveColors(bikeId: string): BikeColors {
    const bike = getBike(bikeId);
    if (this.mode === 'endless') {
      return getDefaultColorsForBike(bike);
    }
    return this.saveData.bikeColors[bikeId] ?? getDefaultColorsForBike(bike);
  }

  private getActiveCustom(bikeId: string): BikeCustomization {
    const bike = getBike(bikeId);
    return this.saveData.bikeCustom?.[bikeId] ?? getDefaultCustomization(bike);
  }

  private rebuildPlayerBikeIfNeeded(): void {
    const targetId = this.saveData.selectedBikeId;
    const colors = this.getActiveColors(targetId);
    const custom = this.getActiveCustom(targetId);
    if (targetId !== this.currentBikeId) {
      this.rebuildPlayerBike(targetId, colors, custom);
    } else {
      this.playerRig.applyColors(colors);
      this.playerRig.applyCustomization(custom);
    }
  }

  private rebuildPlayerBike(bikeId: string, colors: BikeColors, custom?: BikeCustomization): void {
    const oldPos = this.playerRig.root.position.clone();
    const oldRot = this.playerRig.root.rotation.clone();
    this.scene.remove(this.playerRig.root);
    this.playerRig.dispose();

    const bike = getBike(bikeId);
    this.playerRig = createBikeRig(
      bike.archetype,
      colors,
      this.contactShadowTex,
      true,
      custom ?? this.getActiveCustom(bike.id),
    );
    this.playerRig.setMirrorTexture(this.mirrorRT.texture);
    this.playerRig.root.position.copy(oldPos);
    this.playerRig.root.rotation.copy(oldRot);
    this.playerRig.setFirstPersonMode(this.screenState === 'playing' && !this.photoMode.active);
    this.currentBikeId = bike.id;
    this.audio.setBikeArchetype(bike.archetype);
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
        personality: def.personality,
        saluted: false,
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
    this.waterOpacity = terrain.ambientWater ? 0.85 : 0;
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
    this.propScaleTransition = 1;
    this.trunkMesh.geometry.dispose();
    this.canopyMesh.geometry.dispose();
    this.trunkMesh.geometry = propDef.trunkGeo;
    this.canopyMesh.geometry = propDef.canopyGeo;

    this.blendedWeatherOpacity = weather.id === 'clear' ? 0 : weather.id === 'rain' ? 0.65 : weather.id === 'snow' ? 0.82 : 0.2;
    this.blendCloudCover = weather.id === 'rain' ? 0.88 : weather.id === 'fog' ? 0.72 : weather.id === 'snow' ? 0.78 : 0.36;
    this.syncSkyShaderUniforms(evaluateDayNightCycle(this.dayTime));
  }

  private syncSkyShaderUniforms(dn: ReturnType<typeof evaluateDayNightCycle>): void {
    const zenithWeight = 0.28 + (1 - dn.daylightFactor) * 0.62;
    const horizonWeight = 0.16 + (1 - dn.daylightFactor) * 0.68;
    this.skyShaderMat.uniforms.uTopColor.value
      .copy(this.blendSkyTop)
      .lerp(this._colorB.set(dn.skyTopTint), zenithWeight);
    this.skyShaderMat.uniforms.uHorizonColor.value
      .copy(this.blendSkyBottom)
      .lerp(this._colorB.set(dn.skyBottomTint), horizonWeight);
    this.skyShaderMat.uniforms.uSunColor.value.set(dn.twilightFactor > 0.35 ? '#ffb06b' : '#fff3c4');
    this.skyShaderMat.uniforms.uSunDir.value.copy(this.sunDirVec);
    this.skyShaderMat.uniforms.uTime.value = this.simTime;
    this.skyShaderMat.uniforms.uCloudCover.value = this.blendCloudCover;
    this.skyShaderMat.uniforms.uCloudTint.value
      .set(this.world.weatherId === 'rain' ? '#8c99a6' : '#ffffff')
      .lerp(this._colorB.set(dn.skyBottomTint), 0.25 + (1 - dn.daylightFactor) * 0.5);
    this.skyShaderMat.uniforms.uDaylight.value = dn.daylightFactor;
  }

  private updateSmoothAtmosphere(dt: number, anchorPos: THREE.Vector3): void {
    const terrain = getTerrain(this.world.terrainId);
    const road = getRoad(this.world.roadId);
    const season = getSeason(this.world.seasonId);
    const weather = getWeather(this.world.weatherId);
    const propDef = getBiomePropDefinition(terrain.propKind);
    const dn = evaluateDayNightCycle(this.dayTime);
    this.currentNightFactor = dn.headlightFactor;

    // Butter-smooth world transitions (~4.5–6.5s per shift so terrain, season & weather melt together organically)
    const colorRate = 0.42;
    const kColor = 1 - Math.exp(-colorRate * dt);
    const kGeo = 1 - Math.exp(-0.34 * dt);

    this._colorA.set(terrain.skyTop).lerp(this._colorB.set(season.skyTint), 0.24);
    this.blendSkyTop.lerp(this._colorA, kColor);

    this._colorA.set(terrain.skyBottom).lerp(this._colorB.set(season.skyTint), 0.34);
    this.blendSkyBottom.lerp(this._colorA, kColor);

    this._colorA.set(terrain.fogColor).lerp(this._colorB.set(season.fogTint), 0.38);
    this._colorC.copy(this._colorA).lerp(this._colorB.set(dn.skyBottomTint), 1 - dn.daylightFactor * 0.58);
    this.blendFogColor.lerp(this._colorC, kColor);
    this.fog.color.copy(this.blendFogColor);

    const targetFogDensity = Math.min(0.018, terrain.fogDensity * season.fogMult * weather.fogMult);
    this.blendFogDensity = damp(this.blendFogDensity, targetFogDensity, 0.7, dt);
    this.fog.density = this.blendFogDensity;

    this._colorA.set(terrain.groundColor);
    this.blendGround.lerp(this._colorA, kColor);
    this._colorA.set(terrain.groundAltColor);
    this.blendGroundAlt.lerp(this._colorA, kColor);
    this._colorA.set(terrain.hillColor).lerp(this._colorB.set(season.foliageTint), season.foliageBlend * 0.6);
    this.blendHill.lerp(this._colorA, kColor);

    this._colorA.set(terrain.propPrimary).lerp(this._colorB.set(season.foliageTint), season.foliageBlend);
    this.blendPropPrimary.lerp(this._colorA, kColor);
    this._colorA.set(terrain.propSecondary).lerp(this._colorB.set(season.foliageTint), season.foliageBlend);
    this.blendPropSecondary.lerp(this._colorA, kColor);
    this._colorA.set(propDef.trunkColor);
    this.blendTrunkColor.lerp(this._colorA, kColor);

    // Smooth hill silhouette morphing (zero popping)
    this.blendHillHeight = damp(this.blendHillHeight, terrain.hillHeight, 0.55, dt);
    this.blendHillFreq = damp(this.blendHillFreq, terrain.hillFreq, 0.45, dt);
    this.blendCurveScale = damp(this.blendCurveScale, terrain.curveScale, 0.4, dt);

    // Coastal water fade
    const targetWaterOp = terrain.ambientWater ? 0.85 : 0;
    this.waterOpacity = damp(this.waterOpacity, targetWaterOp, 0.7, dt);
    if (terrain.ambientWater) {
      this._colorA.set(terrain.ambientWater);
      this.blendWaterColor.lerp(this._colorA, kColor);
    }
    this.waterMesh.visible = this.waterOpacity > 0.02;
    this.waterMat.opacity = this.waterOpacity;
    this.waterMat.color.copy(this.blendWaterColor);

    // Smooth road wetness, roughness modulation, normal relief, and puddle reflection cross-fade
    this.blendRoadWetness = damp(this.blendRoadWetness, weather.roadWetness, 0.85, dt);
    const targetRough = Math.max(0.28, 1.0 - this.blendRoadWetness * 0.56);
    const targetMetal = this.blendRoadWetness * 0.24;
    this.blendRoadRoughness = damp(this.blendRoadRoughness, targetRough, 1.0, dt);
    this.blendRoadMetalness = damp(this.blendRoadMetalness, targetMetal, 1.0, dt);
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
      this.roadFadeAlpha = Math.min(1, this.roadFadeAlpha + dt * 0.22); // ~4.5s silky cross-fade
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

    // Smooth prop biome shrink -> swap -> grow transition (zero pop!)
    if (this.propTargetKind !== this.propCurrentKind) {
      this.propScaleTransition = Math.max(0, this.propScaleTransition - dt * 0.58);
      if (this.propScaleTransition <= 0.02) {
        const nextDef = getBiomePropDefinition(this.propTargetKind);
        this.trunkMesh.geometry.dispose();
        this.canopyMesh.geometry.dispose();
        this.trunkMesh.geometry = nextDef.trunkGeo;
        this.canopyMesh.geometry = nextDef.canopyGeo;
        this.propCurrentKind = this.propTargetKind;
      }
    } else if (this.propScaleTransition < 1) {
      this.propScaleTransition = Math.min(1, this.propScaleTransition + dt * 0.52);
    }

    // Smooth weather particles fade & sizing
    const targetWOp = weather.id === 'clear' ? 0 : weather.id === 'rain' ? 0.65 : weather.id === 'snow' ? 0.84 : 0.2;
    const targetWSize = weather.id === 'snow' ? 0.34 : weather.id === 'fog' ? 0.95 : 0.16;
    this.blendedWeatherOpacity = damp(this.blendedWeatherOpacity, targetWOp, 1.0, dt);
    this.blendedWeatherSize = damp(this.blendedWeatherSize, targetWSize, 1.2, dt);
    this.weatherPoints.visible = this.blendedWeatherOpacity > 0.02;
    this.weatherMat.opacity = this.blendedWeatherOpacity;
    this.weatherMat.size = this.blendedWeatherSize;
    this._colorA.set(weather.id === 'rain' ? 0xcfdce6 : weather.id === 'snow' ? 0xf7fbff : 0xeef2f2);
    this.weatherMat.color.lerp(this._colorA, kColor);

    // Sun & Hemisphere light driven by BOTH Season AND Day-Night Cycle!
    this._colorA.set(season.sunColor).lerp(this._colorB.set(dn.sunLightColor), 1 - dn.daylightFactor * 0.6);
    this.blendSunColor.lerp(this._colorA, kGeo);
    const sunIntTarget = (0.35 + dn.daylightFactor * (season.sunIntensity - 0.35)) * weather.ambientDim;
    this.blendSunIntensity = damp(this.blendSunIntensity, sunIntTarget, 1.4, dt);
    this.sunLight.color.copy(this.blendSunColor);
    this.sunLight.intensity = this.blendSunIntensity;

    this._colorA.set(season.hemiSky).lerp(this._colorB.set('#223059'), 1 - dn.daylightFactor);
    this.blendHemiSky.lerp(this._colorA, kGeo);
    this._colorA.set(season.hemiGround).lerp(this._colorB.set('#141c24'), 1 - dn.daylightFactor);
    this.blendHemiGround.lerp(this._colorA, kGeo);
    const hemiIntTarget = (0.28 + dn.daylightFactor * (season.hemiIntensity - 0.28)) * (0.9 + weather.ambientDim * 0.1);
    this.blendHemiIntensity = damp(this.blendHemiIntensity, hemiIntTarget, 1.4, dt);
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
    this.sunDiscMat.opacity = Math.max(0, Math.min(0.95, (dn.sunElevation + 0.08) * 3));
    this.sunDiscMat.color.set(dn.twilightFactor > 0.35 ? '#ffb06b' : '#fff4c4');

    this.moonDiscMesh.position.set(anchorPos.x - sunX, anchorPos.y - sunY, anchorPos.z + sunZ);
    this.moonDiscMesh.lookAt(anchorPos);
    this.moonDiscMat.opacity = dn.starOpacity * 0.9;

    this.starPoints.position.set(anchorPos.x, anchorPos.y, anchorPos.z);
    this.starMat.opacity = dn.starOpacity * 0.92;

    this.sunLight.position.set(anchorPos.x + sunX * 0.22, anchorPos.y + Math.max(18, sunY * 0.25), anchorPos.z + 18);
    this.sunLight.target.position.set(anchorPos.x, anchorPos.y, anchorPos.z - 16);

    // Smooth cool counter-rim light lifts bike chrome & mountain silhouettes at dusk/night
    this.rimLight.position.set(anchorPos.x - sunX * 0.18, anchorPos.y + 20, anchorPos.z - 28);
    this.rimLight.color.set(dn.daylightFactor > 0.3 ? '#96c2ef' : '#5e83c7');
    this.rimLight.intensity = (0.34 + dn.twilightFactor * 0.3 + (1 - dn.daylightFactor) * 0.18) * (0.75 + weather.ambientDim * 0.25);

    // Dynamic headlamp SpotLight illuminating road surface & hazards cleanly at dusk/night
    const lampStrength = Math.max(dn.headlightFactor, weather.id === 'fog' ? 0.55 : weather.id === 'rain' ? 0.4 : 0);
    this.headlampSpot.intensity = lampStrength * (this.screenState === 'playing' ? 58 : 30);
    this.headlampSpot.position.set(anchorPos.x, anchorPos.y + 1.05, anchorPos.z - 0.85);
    const lookX = anchorPos.x + Math.sin(-this.playerState.steerAngle * 0.9) * 14 + this.playerState.leanAngle * 6;
    this.headlampTarget.position.set(lookX, anchorPos.y - 0.3, anchorPos.z - 26);

    const targetCloud =
      weather.id === 'rain' ? 0.9 : weather.id === 'fog' ? 0.75 : weather.id === 'snow' ? 0.8 : 0.34;
    this.blendCloudCover = damp(this.blendCloudCover, targetCloud, 0.42, dt);

    // Occasional soft lightning flash in heavy rain
    if (weather.id === 'rain' && this.screenState === 'playing') {
      this.lightningCooldown -= dt;
      if (this.lightningCooldown <= 0) {
        this.lightningFlash = 0.75 + Math.random() * 0.25;
        this.lightningCooldown = 14 + Math.random() * 20;
      }
    }
    this.lightningFlash = Math.max(0, this.lightningFlash - dt * 2.6);
    if (this.lightningFlash > 0.01) {
      this.hemiLight.intensity += this.lightningFlash * 0.85;
      this.fog.color.lerp(this._colorB.set('#d5e6ff'), this.lightningFlash * 0.32);
    }

    // Distant horizon silhouette ring tinted toward blended horizon fog & dimmed at night
    this.horizonRing.position.set(anchorPos.x, anchorPos.y - 6, anchorPos.z);
    this._colorA.copy(this.blendFogColor).lerp(this.blendHill, 0.32);
    this.horizonRingMat.color.copy(this._colorA);
    this.horizonRingMat.opacity = Math.max(0.18, Math.min(0.55, 0.46 - this.blendFogDensity * 22));

    // Golden sunshafts during mist / twilight (soft additive light haze plane)
    const shaftTarget =
      (weather.id === 'fog' ? 0.14 : 0) + (dn.twilightFactor > 0.25 ? dn.twilightFactor * 0.16 : 0);
    this.sunshaftOpacity = damp(this.sunshaftOpacity, shaftTarget * (1 - this.inTunnelFactor), 1.4, dt);
    this.sunshaftMat.uniforms.uOpacity.value = this.sunshaftOpacity;
    this.sunshaftCone.visible = this.sunshaftOpacity > 0.01;
    if (this.sunshaftCone.visible) {
      this.sunshaftCone.position.set(anchorPos.x + sunX * 0.18, anchorPos.y + 28, anchorPos.z - 150);
    }

    // Distant rain curtain on horizon during wet/rain weather
    const curtainTarget = weather.id === 'rain' ? 0.24 : 0;
    this.rainCurtainMat.opacity = damp(this.rainCurtainMat.opacity, curtainTarget, 0.8, dt);
    this.rainCurtain.visible = this.rainCurtainMat.opacity > 0.01;
    if (this.rainCurtain.visible) {
      this.rainCurtain.position.set(anchorPos.x, anchorPos.y + 18, anchorPos.z - 120);
      this.rainCurtainMat.color.copy(this.blendFogColor).multiplyScalar(0.88);
    }

    this.syncSkyShaderUniforms(dn);
  }

  private getOrCreateTerrainLandmark(kind: TerrainLandmarkKind): TerrainLandmarkRig {
    let rig = this.terrainLandmarkCache.get(kind);
    if (!rig) {
      rig = createTerrainLandmark(kind, ROAD_HALF_WIDTH);
      rig.group.visible = false;
      this.scene.add(rig.group);
      this.terrainLandmarkCache.set(kind, rig);
    }
    return rig;
  }

  private recordWorldDiscovery(terrainId?: string, roadId?: string, landmarkKind?: TerrainLandmarkKind): void {
    let changed = false;
    const payload: JournalDiscoveryPayload = {};
    if (terrainId && !this.discoveredTerrainsSet.has(terrainId)) {
      this.discoveredTerrainsSet.add(terrainId);
      payload.terrainId = terrainId;
      changed = true;
    }
    if (roadId && !this.discoveredRoadsSet.has(roadId)) {
      this.discoveredRoadsSet.add(roadId);
      payload.roadId = roadId;
      changed = true;
    }
    if (landmarkKind && !this.discoveredLandmarksSet.has(landmarkKind)) {
      this.discoveredLandmarksSet.add(landmarkKind);
      payload.landmarkKind = landmarkKind;
      const meta = getLandmarkForTerrain(this.world.terrainId);
      const evt: JournalEvent = {
        kind: 'landmark',
        title: meta.name,
        subtitle: 'LANDMARK DISCOVERED',
        seq: ++this.journalSeq,
      };
      this.lastJournalEvent = evt;
      this.journalEventTimer = 3.2;
      payload.event = evt;
      this.audio.playComboCue('checkpoint');
      changed = true;
    }
    if (changed) {
      this.callbacks.onJournalDiscovery?.(payload);
    }
  }

  private checkRouteStamps(cleanRaceFinish = false): void {
    const newStamps = evaluateNewRouteStamps({
      existingStamps: Array.from(this.earnedStampsSet),
      weatherId: this.world.weatherId,
      nightFactor: this.currentNightFactor,
      discoveredLandmarksCount: this.discoveredLandmarksSet.size,
      discoveredTerrainsCount: this.discoveredTerrainsSet.size,
      cleanRaceFinish,
    });
    if (newStamps.length > 0) {
      newStamps.forEach((id) => this.earnedStampsSet.add(id));
      const evt: JournalEvent = {
        kind: 'stamp',
        title: newStamps[0].replace(/-/g, ' ').toUpperCase(),
        subtitle: 'ROUTE STAMP EARNED',
        seq: ++this.journalSeq,
      };
      this.lastJournalEvent = evt;
      this.journalEventTimer = 3.2;
      this.audio.playChime('upgrade');
      this.callbacks.onJournalDiscovery?.({ newStamps, event: evt });
    }
  }

  private computeTerrainHeightOffset(s: number, dist: number, dir: number, hasWater: boolean): number {
    const edgeStart = ROAD_HALF_WIDTH + 0.5;
    if (dist <= edgeStart) return -0.09;
    const rawFrac = Math.max(0, (dist - edgeStart) / TERRAIN_HALF_SPAN);
    const frac = Math.min(1, Math.pow(rawFrac, 1.18));

    // Gentle roadside shoulder berm dipping into sculpted valley and multi-octave mountain ridges
    const berm = Math.sin(Math.min(1, rawFrac * 7.5) * Math.PI) * 0.38;
    const f = this.blendHillFreq;
    const h = this.blendHillHeight;
    const primary = Math.sin(s * f + dir * 1.35) * Math.cos(dist * 0.048);
    const secondary = Math.sin(s * f * 2.15 + dist * 0.072 + dir * 0.8) * 0.38;
    // Ridged octave creates crisp alpine peaks & canyon walls along the distant horizon
    const ridge = (1 - Math.abs(Math.sin(s * f * 0.72 + dist * 0.022 + dir * 2.1))) * 0.85;
    const macroWave = (primary + secondary) * h + ridge * ridge * h * 0.95 * Math.pow(frac, 1.35);

    if (hasWater && dir === 1) {
      return -Math.min(8.2, frac * 11.5) - 0.35 + berm * 0.25;
    }
    return Math.max(-2.2, macroWave * frac) + frac * frac * h * 0.65 - berm;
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
    const terrain = getTerrain(this.world.terrainId);
    const hasWater = Boolean(terrain.ambientWater);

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
          const wy = cy + this.computeTerrainHeightOffset(s, dist, dir, hasWater);

          const vIdx = i * cols + baseOffset + c;
          terrPos.setXYZ(vIdx, wx, wy, wz);
          terrUv.setXY(vIdx, dir * dist * 0.14, s * 0.14);
          terrUv1.setXY(vIdx, dir * dist * 0.09, s * 0.09);

          // Rich saturated biome splatting: deep verge AO -> lush meadow/ground -> sculpted rock strata -> natural ridge depth
          const relY = wy - cy;
          const vergeAo = 0.74 + Math.min(1, frac * 6.5) * 0.26;
          const patchA = (Math.sin(s * 0.055 + dist * 0.06 + side * 2.1) + 1) * 0.5;
          const patchB = (Math.cos(s * 0.13 - dist * 0.09) + 1) * 0.5;
          const patch = patchA * 0.65 + patchB * 0.35;

          // Deepen slightly so directional sun + hemi + fog never wash grass/hills out to pastel white
          const toneScale = 0.66;
          let cr = (this.blendGround.r + (this.blendGroundAlt.r - this.blendGround.r) * patch) * vergeAo * toneScale;
          let cg = (this.blendGround.g + (this.blendGroundAlt.g - this.blendGround.g) * patch) * vergeAo * toneScale;
          let cb = (this.blendGround.b + (this.blendGroundAlt.b - this.blendGround.b) * patch) * vergeAo * toneScale;

          // Blend smoothly into mid/distant hill biome color
          const hf = Math.min(1, frac * 1.12);
          const hr = this.blendHill.r * 0.62;
          const hg = this.blendHill.g * 0.62;
          const hb = this.blendHill.b * 0.62;
          cr += (hr - cr) * hf;
          cg += (hg - cg) * hf;
          cb += (hb - cb) * hf;

          // Layered geological rock strata on mid-to-high slopes (natural earthy slate/ochre, not white!)
          const strata = Math.sin(relY * 0.95 + s * 0.035) * 0.5 + 0.5;
          const slopeMask = Math.max(0, Math.min(0.72, (relY - 3.2) / 16)) * (0.45 + strata * 0.55);
          const rockR = hr * 0.78 + 0.06;
          const rockG = hg * 0.74 + 0.05;
          const rockB = hb * 0.72 + 0.05;
          cr += (rockR - cr) * slopeMask * 0.6;
          cg += (rockG - cg) * slopeMask * 0.6;
          cb += (rockB - cb) * slopeMask * 0.6;

          // Subtle cooler valley shadow vs slightly lighter sunlit upper ridges (preserves deep saturation!)
          const ridgeLift = Math.max(0, Math.min(1, (relY - this.blendHillHeight * 0.58) / Math.max(6, this.blendHillHeight)));
          cr = cr * (0.94 + ridgeLift * 0.14);
          cg = cg * (0.95 + ridgeLift * 0.12);
          cb = cb * (0.96 + ridgeLift * 0.14);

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
    const terrain = getTerrain(this.world.terrainId);
    const hasWater = Boolean(terrain.ambientWater);
    const startSlot = Math.floor((focusS - 22) / PROP_SPACING);
    const shouldRefreshAll = forceRefresh || this.propScaleTransition < 0.999;

    for (let i = 0; i < PROP_COUNT; i++) {
      const slot = startSlot + ((i - (startSlot % PROP_COUNT) + PROP_COUNT) % PROP_COUNT);
      if (!shouldRefreshAll && this.propSlotAssignments[i] === slot) continue;
      this.propSlotAssignments[i] = slot;

      const s = slot * PROP_SPACING;
      const h1 = this.hash(slot * 3.17);
      const h2 = this.hash(slot * 7.31);
      const h3 = this.hash(slot * 11.43);

      const side = h1 > 0.5 ? 1 : -1;
      const lateral = ROAD_HALF_WIDTH + 4.4 + h2 * 28;
      const adjustedLateral = hasWater && side === 1 ? -(ROAD_HALF_WIDTH + 4.2 + h2 * 22) : lateral * side;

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
      const wy = cy + this.computeTerrainHeightOffset(s, absLat, dir, hasWater) - 0.42;

      const scale = (0.85 + h3 * 0.65) * Math.max(0.001, this.propScaleTransition);
      this._dummy.position.set(wx, wy, wz);
      this._dummy.rotation.set(0, h1 * Math.PI * 2, 0);
      this._dummy.scale.set(scale, scale * (0.88 + h2 * 0.32), scale);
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

    // Continuous brushed-steel edge guardrails in Competitive & Time Trial modes
    const showRails = this.mode !== 'endless';
    this.railMesh.visible = showRails;
    if (showRails) {
      const railSpacing = 7.2;
      const baseRail = Math.floor((focusS - 18) / railSpacing);
      for (let i = 0; i < 64; i++) {
        const slot = baseRail + Math.floor(i / 2);
        const side = i % 2 === 0 ? -1 : 1;
        const s0 = slot * railSpacing;
        const s1 = s0 + railSpacing;
        const sm = s0 + railSpacing * 0.5;
        const cx0 = roadCenterX(s0, this.blendCurveScale);
        const cy0 = roadElevationY(s0);
        const cx1 = roadCenterX(s1, this.blendCurveScale);
        const cy1 = roadElevationY(s1);
        const tx = roadTangentX(sm, this.blendCurveScale);
        const len = Math.hypot(tx, 1);
        const nx = 1 / len;
        const nz = tx / len;
        const wx0 = cx0 + nx * (ROAD_HALF_WIDTH + 0.16) * side;
        const wz0 = -s0 + nz * (ROAD_HALF_WIDTH + 0.16) * side;
        const wx1 = cx1 + nx * (ROAD_HALF_WIDTH + 0.16) * side;
        const wz1 = -s1 + nz * (ROAD_HALF_WIDTH + 0.16) * side;
        const mx = (wx0 + wx1) * 0.5;
        const my = (cy0 + cy1) * 0.5 + 0.48;
        const mz = (wz0 + wz1) * 0.5;
        const yaw = -Math.atan2(wx1 - wx0, -(wz1 - wz0));
        const pitch = Math.atan2(cy1 - cy0, Math.hypot(wx1 - wx0, wz1 - wz0));
        this._dummy.position.set(mx, my, mz);
        this._dummy.rotation.order = 'YXZ';
        this._dummy.rotation.set(pitch, yaw, 0);
        this._dummy.scale.set(1, 1, 1);
        this._dummy.updateMatrix();
        this.railMesh.setMatrixAt(i, this._dummy.matrix);
      }
      this.railMesh.instanceMatrix.needsUpdate = true;
    }

    // Secondary low roadside shrubs/tufts along embankments for crisp FPV parallax
    const floraBase = Math.floor((focusS - 18) / FLORA_SPACING);
    for (let i = 0; i < FLORA_COUNT; i++) {
      const slot = floraBase + ((i - (floraBase % FLORA_COUNT) + FLORA_COUNT) % FLORA_COUNT);
      const s = slot * FLORA_SPACING;
      const h1 = this.hash(slot * 5.13 + 17);
      const h2 = this.hash(slot * 9.27 + 3);
      const side = h1 > 0.5 ? 1 : -1;
      const lat = ROAD_HALF_WIDTH + 1.55 + h2 * 3.8;
      const adjLat = hasWater && side === 1 ? -(ROAD_HALF_WIDTH + 1.45 + h2 * 3.2) : lat * side;
      const cx = roadCenterX(s, this.blendCurveScale);
      const cy = roadElevationY(s);
      const tx = roadTangentX(s, this.blendCurveScale);
      const len = Math.hypot(tx, 1);
      const nx = 1 / len;
      const nz = tx / len;
      const dir = adjLat >= 0 ? 1 : -1;
      const wy = cy + this.computeTerrainHeightOffset(s, Math.abs(adjLat), dir, hasWater) - 0.16;
      const sc = 0.68 + h2 * 0.62;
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

  private updateWorldLandmarksAndTunnels(focusS: number, dt: number): void {
    const terrain = getTerrain(this.world.terrainId);
    const hasWater = Boolean(terrain.ambientWater);
    const lampGlow = Math.max(this.currentNightFactor, this.inTunnelFactor * 0.5);
    this.lampBulbMat.emissiveIntensity = lampGlow * 2.6;

    // Auto-illuminating roadside street lamps spaced cleanly along right/left alternating
    const lampSpacing = 38;
    const baseLamp = Math.floor((focusS - 20) / lampSpacing);
    for (let i = 0; i < 18; i++) {
      const slot = baseLamp + i;
      const s = slot * lampSpacing;
      const side = slot % 2 === 0 ? -1 : 1;
      const cx = roadCenterX(s, this.blendCurveScale);
      const cy = roadElevationY(s);
      const tx = roadTangentX(s, this.blendCurveScale);
      const len = Math.hypot(tx, 1);
      const nx = 1 / len;
      const nz = tx / len;
      const wx = cx + nx * (ROAD_HALF_WIDTH + 1.45) * side;
      const wz = -s + nz * (ROAD_HALF_WIDTH + 1.45) * side;
      this._dummy.position.set(wx, cy, wz);
      this._dummy.rotation.set(0, -Math.atan2(tx, 1) + (side === 1 ? Math.PI : 0), 0);
      this._dummy.scale.set(1, 1, 1);
      this._dummy.updateMatrix();
      this.lampPoleMesh.setMatrixAt(i, this._dummy.matrix);
      this.lampBulbMesh.setMatrixAt(i, this._dummy.matrix);
    }
    this.lampPoleMesh.instanceMatrix.needsUpdate = true;
    this.lampBulbMesh.instanceMatrix.needsUpdate = true;

    // 16 bespoke terrain-specific animated landmarks (one per biome, lazy-cached)
    const lmMeta = getLandmarkForTerrain(this.world.terrainId);
    const lmRig = this.getOrCreateTerrainLandmark(lmMeta.kind);
    if (this.activeLandmarkKind !== lmMeta.kind) {
      if (this.activeLandmarkKind) {
        const prevRig = this.terrainLandmarkCache.get(this.activeLandmarkKind);
        if (prevRig) prevRig.group.visible = false;
      }
      this.activeLandmarkKind = lmMeta.kind;
    }
    const lmSpacing = 310;
    const slot = Math.max(0, Math.floor((focusS + 40) / lmSpacing));
    const s = slot * lmSpacing + 145;
    const isAhead = s - focusS > -28 && s - focusS < 260;
    const keepClearOfFinish = this.targetDistanceMeters <= 0 || s < this.targetDistanceMeters - 70;
    const showLm = isAhead && keepClearOfFinish;
    lmRig.group.visible = showLm;
    this.activeLandmarkName = showLm ? lmMeta.name : '';
    if (showLm) {
      const cx = roadCenterX(s, this.blendCurveScale);
      const cy = roadElevationY(s);
      const tx = roadTangentX(s, this.blendCurveScale);
      const len = Math.hypot(tx, 1);
      const nx = 1 / len;
      const nz = tx / len;
      if (lmMeta.straddlesRoad) {
        lmRig.group.position.set(cx, cy, -s);
        lmRig.group.rotation.y = -Math.atan2(tx, 1);
      } else {
        const side = slot % 2 === 0 ? -1 : 1;
        const lateral = hasWater && side === 1 && lmMeta.kind !== 'overwater-bungalow' && lmMeta.kind !== 'nordic-boathouse' && lmMeta.kind !== 'lighthouse'
          ? -(26 + (slot % 2) * 8)
          : side * (24 + (slot % 2) * 7);
        const wx = cx + nx * lateral;
        const wz = -s + nz * lateral;
        const wy = cy + this.computeTerrainHeightOffset(s, Math.abs(lateral), lateral >= 0 ? 1 : -1, hasWater) - 0.8;
        lmRig.group.position.set(wx, wy, wz);
        lmRig.group.rotation.y = side * -0.45;
      }

      if (lmRig.glowMat) lmRig.glowMat.emissiveIntensity = 0.25 + this.currentNightFactor * 2.5;
      if (lmRig.beamGroup && lmRig.beamMat) {
        lmRig.beamGroup.rotation.y += dt * 0.9;
        const beamVis = Math.max(
          0,
          Math.min(0.42, this.currentNightFactor * 0.34 + (this.world.weatherId === 'fog' ? 0.16 : 0)),
        );
        lmRig.beamMat.uniforms.uOpacity.value = beamVis;
        lmRig.beamGroup.visible = beamVis > 0.02;
      }
      if (lmRig.spinAxis) {
        const axis = lmRig.spinAxisType ?? 'z';
        lmRig.spinAxis.rotation[axis] += dt * 0.85;
      }
      if (lmRig.gondola) {
        lmRig.gondola.position.x = Math.sin(this.simTime * 0.6) * 8.5;
        lmRig.gondola.position.y = 15.2 - lmRig.gondola.position.x * 0.14;
      }
      if (lmRig.boat) {
        lmRig.boat.position.x = Math.sin(this.simTime * 0.38) * 3.8;
        lmRig.boat.rotation.z = Math.sin(this.simTime * 1.4) * 0.08;
      }
      if (lmRig.blinkMat) {
        const on = Math.sin(this.simTime * 4.2) > 0.1;
        lmRig.blinkMat.color.setHex(on ? 0x52ffe0 : 0x165e52);
      }
      if (lmRig.smokePuffs) {
        lmRig.smokePuffs.forEach((p) => {
          const ud = p.userData as { baseX: number; baseY: number; baseZ: number; offset: number };
          const phase = (this.simTime * 0.38 + ud.offset) % 1;
          p.position.set(ud.baseX + Math.sin(this.simTime + ud.offset * 6) * 0.65, ud.baseY + phase * 6.5, ud.baseZ);
          p.scale.setScalar(0.65 + phase * 1.25);
          (p.material as THREE.MeshBasicMaterial).opacity = (1 - phase) * 0.4;
        });
      }

      if (this.screenState === 'playing' && s - focusS < 115 && s - focusS > -10) {
        this.recordWorldDiscovery(undefined, undefined, lmMeta.kind);
      }
    }

    // Distant wildlife silhouettes trotting peacefully along treeline
    const showDeer = !hasWater && this.world.terrainId !== 'volcanic-highlands' && this.world.terrainId !== 'golden-desert' && this.inTunnelFactor < 0.1;
    this.deerGroup.forEach((deer, idx) => {
      deer.visible = showDeer;
      if (!showDeer) return;
      const d = this.deerData[idx];
      d.s += d.speed * dt;
      if (d.s < focusS - 18 || d.s > focusS + 190) {
        d.s = focusS + 120 + Math.random() * 65;
        d.side = Math.random() < 0.5 ? -1 : 1;
        d.lat = 15 + Math.random() * 9;
      }
      const cx = roadCenterX(d.s, this.blendCurveScale);
      const cy = roadElevationY(d.s);
      const tx = roadTangentX(d.s, this.blendCurveScale);
      const len = Math.hypot(tx, 1);
      const wx = cx + (d.side * d.lat) / len;
      const wz = -d.s + (d.side * d.lat * tx) / len;
      const wy = cy + this.computeTerrainHeightOffset(d.s, d.lat, d.side, false) + Math.abs(Math.sin(this.simTime * 5 + d.phase)) * 0.18;
      deer.position.set(wx, wy, wz);
      deer.rotation.y = Math.atan2(-tx, -1);
    });

    // Firefly motes drifting softly at dusk/night in lush biomes
    const fireflyBiome = ['alpine-meadow', 'pine-forest', 'cherry-blossom-valley', 'bamboo-grove', 'lavender-hills', 'autumn-maple-woods', 'emerald-rice-terraces', 'birch-lakefront'].includes(this.world.terrainId);
    const ffTarget = fireflyBiome && this.currentNightFactor > 0.35 ? Math.min(0.85, (this.currentNightFactor - 0.3) * 1.3) : 0;
    this.fireflyMat.opacity = damp(this.fireflyMat.opacity, ffTarget, 1.4, dt);
    this.fireflyPoints.visible = this.fireflyMat.opacity > 0.02;
    if (this.fireflyPoints.visible) {
      const fAttr = this.fireflyGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < this.fireflyPos.length / 3; i++) {
        this.fireflyPos[i * 3] += Math.sin(this.simTime * 1.2 + i) * 0.8 * dt;
        this.fireflyPos[i * 3 + 1] += Math.cos(this.simTime * 1.6 + i * 1.7) * 0.45 * dt;
        this.fireflyPos[i * 3 + 2] += this.playerState.speed * 0.25 * dt;
        if (this.fireflyPos[i * 3 + 2] > -focusS + 8) {
          this.fireflyPos[i * 3] = roadCenterX(focusS + 25, this.blendCurveScale) + (Math.random() - 0.5) * 34;
          this.fireflyPos[i * 3 + 1] = roadElevationY(focusS + 25) + 0.8 + Math.random() * 3.8;
          this.fireflyPos[i * 3 + 2] = -focusS - 18 - Math.random() * 44;
        }
        fAttr.setXYZ(i, this.fireflyPos[i * 3], this.fireflyPos[i * 3 + 1], this.fireflyPos[i * 3 + 2]);
      }
      fAttr.needsUpdate = true;
    }

    // Swirling wake petals / autumn leaves triggered when leaning fast in petal/leaf biomes
    const leafBiome = this.world.terrainId === 'cherry-blossom-valley' || this.world.terrainId === 'autumn-maple-woods' || this.world.terrainId === 'bamboo-grove';
    const wakeTarget = leafBiome && this.screenState === 'playing' ? Math.min(0.85, Math.abs(this.playerState.leanAngle) * 1.8 + 0.12) : 0;
    this.wakeMat.opacity = damp(this.wakeMat.opacity, wakeTarget, 2.5, dt);
    this.wakeMat.color.setHex(
      this.world.terrainId === 'cherry-blossom-valley' ? 0xf8b9ce : this.world.terrainId === 'autumn-maple-woods' ? 0xe87b3c : 0x89c472,
    );
    this.wakePoints.visible = this.wakeMat.opacity > 0.02;
    if (this.wakePoints.visible) {
      const wAttr = this.wakeGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < this.wakePos.length / 3; i++) {
        this.wakePos[i * 3] += (this.wakeVel[i * 3] - this.playerState.leanAngle * 3.2) * dt;
        this.wakePos[i * 3 + 1] += Math.sin(this.simTime * 4 + i) * 0.9 * dt;
        this.wakePos[i * 3 + 2] += (this.wakeVel[i * 3 + 2] + this.playerState.speed * 0.45) * dt;
        if (this.wakePos[i * 3 + 2] > -focusS + 4) {
          this.wakePos[i * 3] = roadCenterX(focusS + 14, this.blendCurveScale) + (Math.random() - 0.5) * 10;
          this.wakePos[i * 3 + 1] = roadElevationY(focusS + 14) + 0.4 + Math.random() * 2.2;
          this.wakePos[i * 3 + 2] = -focusS - 6 - Math.random() * 18;
        }
        wAttr.setXYZ(i, this.wakePos[i * 3], this.wakePos[i * 3 + 1], this.wakePos[i * 3 + 2]);
      }
      wAttr.needsUpdate = true;
    }

    // Vaulted mountain tunnel arch recycling deterministically
    const nearestTunnelIdx = Math.max(0, Math.round((focusS - 340) / 520));
    const range = getTunnelRangeForIndex(nearestTunnelIdx);
    const keepClear = this.targetDistanceMeters > 0 && range.end > this.targetDistanceMeters - 90;
    const midS = (range.start + range.end) * 0.5;
    if (!keepClear && midS - focusS > -TUNNEL_LENGTH && midS - focusS < 260) {
      this.tunnelInstance.group.visible = true;
      if (this.activeTunnelIdx !== nearestTunnelIdx) {
        this.activeTunnelIdx = nearestTunnelIdx;
      }
      const cx = roadCenterX(midS, this.blendCurveScale);
      const cy = roadElevationY(midS);
      const tx = roadTangentX(midS, this.blendCurveScale);
      this.tunnelInstance.group.position.set(cx, cy - 0.15, -midS);
      this.tunnelInstance.group.rotation.y = -Math.atan2(tx, 1);
      this.tunnelInstance.lightMats.forEach((mat, i) => {
        const pulse = 0.85 + Math.sin(this.simTime * 4 + i * 0.8) * 0.15;
        mat.color.setRGB(1.0 * pulse, 0.82 * pulse, 0.48 * pulse);
      });
    } else {
      this.tunnelInstance.group.visible = false;
    }

    // Overhead scenic route sign gantry
    const signSpacing = 440;
    const signSlot = Math.max(0, Math.round((focusS + 140) / signSpacing));
    const signS = signSlot * signSpacing + 180;
    const showSign =
      signS - focusS > -20 &&
      signS - focusS < 240 &&
      (this.targetDistanceMeters <= 0 || signS < this.targetDistanceMeters - 100);
    this.overheadSign.group.visible = showSign;
    if (showSign) {
      if (this.lastSignTerrainId !== this.world.terrainId) {
        this.lastSignTerrainId = this.world.terrainId;
        this.overheadSign.updateLabel(terrain.name, this.mode === 'endless' ? 'SCENIC LOOP' : `SECTOR ${Math.min(3, Math.max(1, signSlot + 1))}`);
      }
      const cx = roadCenterX(signS, this.blendCurveScale);
      const cy = roadElevationY(signS);
      const tx = roadTangentX(signS, this.blendCurveScale);
      this.overheadSign.group.position.set(cx, cy, -signS);
      this.overheadSign.group.rotation.y = -Math.atan2(tx, 1);
    }

    // Gliding sky birds drifting softly across daylight/twilight horizons
    const birdVis = this.currentNightFactor < 0.72 && this.world.weatherId !== 'rain';
    this.birdMesh.visible = birdVis;
    if (birdVis) {
      const roadCx = roadCenterX(focusS + 75, this.blendCurveScale);
      for (let i = 0; i < 14; i++) {
        let bx = this.birdData[i * 4] + Math.sin(this.simTime * 0.4 + i) * 3.5 * dt;
        let by = this.birdData[i * 4 + 1] + Math.sin(this.simTime * 1.1 + i * 1.7) * 0.8 * dt;
        let bz = this.birdData[i * 4 + 2] + 6.5 * dt;
        const flap = this.birdData[i * 4 + 3] + dt * 7.2;
        this.birdData[i * 4 + 3] = flap;
        if (bz > -focusS + 22) {
          bz = -focusS - 95 - Math.random() * 80;
          bx = roadCx + (Math.random() - 0.5) * 90;
          by = 14 + Math.random() * 20;
        }
        this.birdData[i * 4] = bx;
        this.birdData[i * 4 + 1] = by;
        this.birdData[i * 4 + 2] = bz;
        this._dummy.position.set(bx, by, bz);
        this._dummy.rotation.set(0, 0.2, Math.sin(flap) * 0.26);
        const sc = 0.75 + (i % 3) * 0.28;
        this._dummy.scale.set(sc, sc * (0.65 + Math.abs(Math.sin(flap)) * 0.5), sc);
        this._dummy.updateMatrix();
        this.birdMesh.setMatrixAt(i, this._dummy.matrix);
      }
      this.birdMesh.instanceMatrix.needsUpdate = true;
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

    const pitchLift = Math.max(0, Math.sin(pitchAngle)) * 0.14;
    rig.root.position.set(wx, cy + 0.045 + rumble + pitchLift, wz);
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
      braking: rig === this.playerRig && this.input.brake,
      rainIntensity: rig === this.playerRig && weather.id === 'rain' ? Math.max(0.2, this.blendRoadWetness) : 0,
      lightsOn: lightsOn || this.inTunnelFactor > 0.2,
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
    const cleanBonus = this.mode !== 'endless' && this.cleanRunFlag ? Math.round(90 * diff.rewardMult) : 0;
    const totalComboBonus = this.comboCreditsEarned + cleanBonus;
    if (this.mode === 'competitive') {
      champPoints = CHAMPIONSHIP_POINTS[position - 1] ?? 1;
      rewardCredits = Math.round(Math.max(80, 320 - (position - 1) * 45) * diff.rewardMult) + totalComboBonus;
    } else if (this.mode === 'timetrial') {
      targets = getTimeTrialTargets(this.targetDistanceMeters, road, weather, diff.timeLimitMult);
      medal = getTimeTrialMedal(this.elapsedSec, targets);
      const baseReward = medal === 'gold' ? 300 : medal === 'silver' ? 210 : medal === 'bronze' ? 140 : 75;
      rewardCredits = Math.round(baseReward * diff.rewardMult) + totalComboBonus;
      const prev = this.saveData.timeTrialRecords[this.world.terrainId];
      isNewBest = !prev || this.elapsedSec < prev.bestTimeSec;
    }

    if (this.mode !== 'endless' && this.cleanRunFlag) {
      this.checkRouteStamps(true);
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
      comboBonusCredits: totalComboBonus,
      nearMissTotal: this.nearMissCount,
      cleanRun: this.cleanRunFlag,
      championshipPointsEarned: champPoints,
      distanceMeters: Math.round(this.playerState.distance),
      topSpeedKmh: Math.round(this.playerState.topSpeedReached * 3.6),
      terrainsVisited: Math.max(1, this.terrainsVisitedSet.size),
      isNewBest,
      ghostSaved: this.mode === 'timetrial' && isNewBest && this.ghostRecordSamples.length >= 4,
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
      terrainsVisited: Math.max(1, this.terrainsVisitedSet.size),
      stageName: stage.name,
      stageRound: this.stageRound,
      totalRounds: CHAMPIONSHIP_STAGES.length,
      weatherBanner: '',
      offRoad: this.playerState.offRoad,
      hazardHitKind: this.hazardHitTimer > 0 ? this.hazardHitKind : null,
      hazardHitIntensity: this.hazardHitTimer > 0 ? this.lastHazardIntensity : 0,
      difficulty: this.difficultyId,
      inTunnel: this.inTunnelFactor > 0.35,
      slipstreamActive: this.slipstreamFactor > 0.25,
      slipstreamRatio: this.slipstreamFactor,
      nearMissCount: this.nearMissCount,
      comboCount: this.comboCount,
      comboCreditsEarned: this.comboCreditsEarned,
      lastCheckpoint: this.lastCheckpoint,
      lastComboEvent: this.lastComboEvent,
      ghostActive: Boolean(this.ghostRig),
      ghostDeltaSec: this.ghostDeltaSec,
      wheelieDeg: Math.round((this.wheeliePitch * 180) / Math.PI),
      cruiseControlActive: this.cruiseControlActive,
      cruiseSpeedKmh: Math.round(this.cruiseSpeedMs * 3.6),
      tireCompound: this.tireCompound,
      activeLandmarkName: this.activeLandmarkName,
      journalEvent: this.journalEventTimer > 0 ? this.lastJournalEvent : null,
      lightningFlash: this.lightningFlash,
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
      this.updateParticles(dt, bikePos);
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(this.camLook);
      return;
    }

    if (this.screenState === 'paused' || this.screenState === 'gameover') {
      return;
    }

    // Active Playing Loop (1st-person cockpit POV + Day-Night cycle + Independent Hidden Shifts or Scenic Tour!)
    this.elapsedSec += dt;
    if (this.journalEventTimer > 0) {
      this.journalEventTimer = Math.max(0, this.journalEventTimer - dt);
    }
    this.stampCheckAccum += dt;
    if (this.stampCheckAccum >= 2.5) {
      this.stampCheckAccum = 0;
      this.checkRouteStamps(false);
    }

    if (this.scenicTourActive && this.mode === 'endless') {
      const stop = SCENIC_TOUR_STOPS[this.scenicTourIdx];
      this.scenicTourTimer += dt;
      this.dayTime = damp(this.dayTime, stop.timePhase, 0.32, dt);
      if (this.scenicTourTimer >= stop.durationSec) {
        this.scenicTourTimer = 0;
        this.scenicTourIdx = (this.scenicTourIdx + 1) % SCENIC_TOUR_STOPS.length;
        const next = SCENIC_TOUR_STOPS[this.scenicTourIdx];
        this.world = { ...next.world };
        this.terrainsVisitedSet.add(this.world.terrainId);
        this.propTargetKind = getTerrain(this.world.terrainId).propKind;
        this.beginRoadTransition(this.world.roadId);
        this.recordWorldDiscovery(this.world.terrainId, this.world.roadId);
      }
    } else if (this.mode === 'endless' && this.endlessTimePreset !== 'auto') {
      const targetPhase = getTimePresetPhase(this.endlessTimePreset);
      this.dayTime = damp(this.dayTime, targetPhase, 1.8, dt);
    } else {
      this.dayTime = (this.dayTime + dt / DAY_CYCLE_SECONDS) % 1;
    }

    if (this.mode === 'endless' && !this.scenicTourActive) {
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
        this.recordWorldDiscovery(this.world.terrainId, undefined);
      }
      if (shifted.changed.road) {
        this.world.roadId = shifted.world.roadId;
        this.beginRoadTransition(this.world.roadId);
        this.recordWorldDiscovery(undefined, this.world.roadId);
      }
      if (shifted.changed.season) {
        this.world.seasonId = shifted.world.seasonId;
      }
      if (shifted.changed.weather && this.endlessWeatherPreset === 'auto') {
        this.world.weatherId = shifted.world.weatherId;
      }
    }

    // Brake cancels Cruise Control cleanly in Endless
    if (this.cruiseControlActive && this.input.brake) {
      this.cruiseControlActive = false;
    }

    const prevDist = this.playerState.distance;
    const laneLimit = this.mode === 'endless' ? ROAD_HALF_WIDTH + 0.55 : ROAD_HALF_WIDTH - 0.58;
    const physRes = stepPlayerPhysics({
      state: this.playerState,
      input: this.input,
      stats,
      road,
      weather,
      curveScale: this.blendCurveScale,
      unlimitedNitro: this.mode === 'endless',
      dt,
      maxLateralOffset: laneLimit,
    });
    if (this.cruiseControlActive && this.mode === 'endless' && !this.input.nitro) {
      this.playerState.speed = damp(this.playerState.speed, this.cruiseSpeedMs, 3.2, dt);
    }

    // Slipstream drafting speed boost behind AI rivals in Championship mode
    if (this.mode === 'competitive' && this.rivalRigs.length > 0) {
      const targetSlip = computeSlipstreamFactor(
        this.playerState.distance,
        this.playerState.laneOffset,
        this.rivalRigs.map((r) => r.state),
      );
      this.slipstreamFactor = damp(this.slipstreamFactor, targetSlip, 6, dt);
      if (this.slipstreamFactor > 0.25) {
        const draftBonus = this.slipstreamFactor * 11.5 * dt;
        this.playerState.speed = Math.min(stats.topSpeed * stats.nitroPower * 1.12, this.playerState.speed + draftBonus);
        if (!this.slipstreamWasActive) {
          this.slipstreamWasActive = true;
          this.audio.playComboCue('slipstream');
        }
      } else {
        this.slipstreamWasActive = false;
      }
    } else {
      this.slipstreamFactor = 0;
      this.slipstreamWasActive = false;
    }

    // Tunnel echo & lighting contrast blend
    const targetTunnel = computeTunnelFactor(this.playerState.distance, this.targetDistanceMeters);
    this.inTunnelFactor = damp(this.inTunnelFactor, targetTunnel, 5, dt);

    // Wheelie / Stoppie pitch physics driven by road crest curvature, acceleration, nitro & braking
    const accelRate = (this.playerState.speed - this.prevSpeed) / Math.max(0.008, dt);
    this.prevSpeed = this.playerState.speed;
    const slopeAhead = roadSlopeY(this.playerState.distance + 4);
    const slopeHere = roadSlopeY(this.playerState.distance);
    const crestCurvature = Math.max(0, (slopeHere - slopeAhead) / 4);
    const targetWheelie = computeWheeliePitch({
      accelRate,
      nitroActive: this.playerState.nitroActive,
      braking: this.input.brake,
      speed: this.playerState.speed,
      crestCurvature,
    });
    this.wheeliePitch = damp(this.wheeliePitch, targetWheelie, 7.5, dt);

    this.boundaryAudioCooldown = Math.max(0, this.boundaryAudioCooldown - dt);
    this.curbRumble = damp(this.curbRumble, physRes.onCurb ? 1 : 0, 12, dt);
    if (physRes.hitBoundary) {
      this.fpvJoltRoll += -physRes.boundaryDir * 0.12;
      this.fpvShake = Math.min(1, this.fpvShake + 0.42);
      if (this.boundaryAudioCooldown <= 0) {
        this.audio.playUi('wallBump');
        this.boundaryAudioCooldown = 0.24;
      }
    }

    this.fpvJoltPitch = damp(this.fpvJoltPitch, 0, 8.5, dt);
    this.fpvJoltRoll = damp(this.fpvJoltRoll, 0, 7.5, dt);
    this.fpvShake = Math.max(0, this.fpvShake - dt * 2.4);
    if (this.hazardHitTimer > 0) {
      this.hazardHitTimer = Math.max(0, this.hazardHitTimer - dt);
    }

    // Road Hazard Collision (Competitive & Time Trial ONLY)
    if (this.mode !== 'endless' && this.hazards.length > 0) {
      const diff = getDifficulty(this.difficultyId);
      const impact = checkHazardCollision(
        this.hazards,
        this.playerState.distance,
        this.playerState.laneOffset,
        diff,
      );
      if (impact) {
        this.cleanRunFlag = false;
        this.comboCount = 0;
        this.playerState.speed = Math.max(7.5, this.playerState.speed * impact.speedMultiplier);
        this.playerState.lateralVel += impact.lateralImpulse;
        this.playerState.leanAngle = Math.max(-0.68, Math.min(0.68, this.playerState.leanAngle + impact.joltRoll));
        this.fpvJoltPitch += impact.joltPitch;
        this.fpvJoltRoll += impact.joltRoll;
        this.fpvShake = Math.min(1, this.fpvShake + impact.shakeAmount);
        this.hazardHitKind = impact.kind;
        this.hazardHitTimer = 0.62;
        this.lastHazardIntensity = impact.shakeAmount;
        this.audio.playHazardHit(impact.kind);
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

      // Near-miss combo detection for close clean passes past hazards
      const nearHazards = detectHazardNearMisses(prevDist, this.playerState.distance, this.playerState.laneOffset, this.hazards, this.passedHazardIds);
      if (nearHazards.length > 0) {
        this.nearMissCount += nearHazards.length;
        this.comboCount += nearHazards.length;
        const bonus = Math.min(45, 10 + this.comboCount * 5);
        this.comboCreditsEarned += bonus;
        this.lastComboEvent = {
          kind: 'near-miss',
          label: this.comboCount > 1 ? `NEAR MISS ×${this.comboCount}` : 'NEAR MISS',
          count: this.comboCount,
          bonusCredits: bonus,
          seq: ++this.comboSeq,
        };
        this.audio.playComboCue('nearMiss');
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
        if (r.state.personality) {
          r.state.targetLane = pickRandomRivalOffset(
            r.state.targetLane,
            this.playerState.laneOffset,
            r.state.personality,
            r.state.distance - this.playerState.distance,
            ROAD_HALF_WIDTH * 0.72,
          );
        }
        if (!r.state.saluted && prevDist < r.state.distance && this.playerState.distance >= r.state.distance && Math.abs(this.playerState.laneOffset - r.state.laneOffset) > 1.35) {
          r.state.saluted = true;
        }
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

      // Near-miss passes past AI rivals
      const rivalMisses = detectRivalNearMisses(
        prevDist,
        this.playerState.distance,
        this.playerState.laneOffset,
        this.rivalRigs.map((r) => r.state),
        this.rivalMissCooldown,
        this.elapsedSec,
      );
      if (rivalMisses.length > 0) {
        this.nearMissCount += rivalMisses.length;
        this.comboCount += rivalMisses.length;
        const bonus = Math.min(55, 15 + this.comboCount * 5);
        this.comboCreditsEarned += bonus;
        this.lastComboEvent = {
          kind: 'near-miss',
          label: `CLOSE PASS ×${this.comboCount}`,
          count: this.comboCount,
          bonusCredits: bonus,
          seq: ++this.comboSeq,
        };
        this.audio.playComboCue('nearMiss');
        this.emitHud();
      }
    }

    // Optional Checkpoint Splits (25%, 50%, 75%)
    if (this.mode !== 'endless' && this.saveData.checkpointsEnabled && this.targetDistanceMeters > 0) {
      const reached = getCheckpointSectorReached(this.playerState.distance, this.targetDistanceMeters, this.checkpointCount);
      if (reached !== null) {
        this.checkpointCount = reached;
        const diff = getDifficulty(this.difficultyId);
        const targetPace =
          this.mode === 'timetrial'
            ? getTimeTrialTargets(this.targetDistanceMeters, road, weather, diff.timeLimitMult).gold
            : this.targetDistanceMeters / 56;
        const expectedTime = targetPace * CHECKPOINT_FRACTIONS[reached - 1];
        const deltaSec = this.elapsedSec - expectedTime;
        this.lastCheckpoint = {
          sector: reached,
          totalSectors: CHECKPOINT_FRACTIONS.length,
          timeSec: this.elapsedSec,
          deltaSec,
          timestamp: this.elapsedSec,
        };
        this.lastComboEvent = {
          kind: 'checkpoint',
          label: `SECTOR ${reached}`,
          count: reached,
          bonusCredits: deltaSec <= 0 ? 15 : 0,
          deltaSec,
          seq: ++this.comboSeq,
        };
        if (deltaSec <= 0) this.comboCreditsEarned += 15;
        this.audio.playComboCue('checkpoint');
        this.emitHud();
      }
    }

    // Ghost Bike Recording & Replay in Time Trial
    if (this.mode === 'timetrial') {
      this.ghostRecordAccum += dt;
      if (this.ghostRecordAccum >= 0.2) {
        this.ghostRecordAccum = 0;
        this.ghostRecordSamples.push({
          t: this.elapsedSec,
          d: this.playerState.distance,
          x: this.playerState.laneOffset,
          l: this.playerState.leanAngle,
        });
      }
      if (this.ghostRig && this.ghostPlaybackSamples.length >= 2) {
        const gs = sampleGhostAtTime(this.ghostPlaybackSamples, this.elapsedSec);
        if (gs) {
          this.ghostDeltaSec = computeGhostDeltaSec(this.playerState.distance, gs.d, this.playerState.speed);
          this.placeBikeOnRoad(this.ghostRig, gs.d, gs.x, gs.l, -gs.l * 0.25, 0, this.playerState.speed, false, dt);
          this.ghostRig.root.visible = Math.abs(gs.d - this.playerState.distance) < 160;
        }
      }
    }

    const bikePos = this.placeBikeOnRoad(
      this.playerRig,
      this.playerState.distance,
      this.playerState.laneOffset,
      this.playerState.leanAngle,
      this.playerState.steerAngle,
      this.playerState.pitchAngle + this.fpvJoltPitch + this.wheeliePitch,
      this.playerState.speed,
      this.playerState.nitroActive,
      dt,
    );

    if (this.playerState.nitroActive || this.playerState.offRoad || weather.id === 'rain') {
      if (Math.random() < (this.playerState.nitroActive ? 0.92 : 0.4)) {
        this.spawnDustParticle(bikePos, this.playerState.speed, this.playerState.nitroActive);
      }
    }

    this.updateSmoothAtmosphere(dt, bikePos);
    this.updateRoadAndTerrain(this.playerState.distance);
    this.updatePropsAndPosts(this.playerState.distance, true);
    this.updateWorldLandmarksAndTunnels(this.playerState.distance, dt);
    this.updateHazardMeshes(this.playerState.distance);

    // Stronger headlamp contrast inside tunnels
    if (this.inTunnelFactor > 0.05) {
      this.headlampSpot.intensity = Math.max(this.headlampSpot.intensity, 68 * this.inTunnelFactor);
    }

    // True 1st-Person Cockpit POV Camera attached to leaning motorcycle frame with multi-frequency jitters
    this.playerRig.tiltPivot.updateWorldMatrix(true, false);
    this.playerRig.getCockpitEyeLocal(this._vec3B);
    this._vec3B.applyMatrix4(this.playerRig.tiltPivot.matrixWorld);

    const speedRatio = Math.min(1.45, this.playerState.speed / 60);
    const engineBuzz = Math.sin(this.simTime * (92 + speedRatio * 52)) * (0.0014 + speedRatio * 0.0018 + (this.playerState.nitroActive ? 0.0022 : 0));
    const roadGrain = (road.rumbleAmp * 0.62 + 0.0022) * speedRatio;
    const cornerTremble = Math.abs(this.playerState.leanAngle) * 0.004 * speedRatio;
    const curbShake = this.curbRumble * 0.009 * speedRatio;
    const vibX =
      Math.sin(this.simTime * 54) * (roadGrain + cornerTremble) +
      Math.sin(this.simTime * 118) * engineBuzz * 0.7 +
      (Math.random() - 0.5) * (this.fpvShake * 0.08 + curbShake);
    const vibY =
      Math.cos(this.simTime * 68) * (roadGrain * 1.15 + cornerTremble) +
      engineBuzz +
      Math.sin(this.simTime * 31) * 0.0025 * speedRatio +
      (Math.random() - 0.5) * (this.fpvShake * 0.1 + curbShake * 1.2);
    this.camera.position.set(this._vec3B.x + vibX, this._vec3B.y + vibY, this._vec3B.z);

    this._vec3C.set(this.playerState.leanAngle * 3.8 + this.fpvJoltRoll * 2.2, 1.22 + (this.fpvJoltPitch + this.wheeliePitch * 0.6) * 5.2, -36);
    this._vec3C.applyMatrix4(this.playerRig.root.matrixWorld);
    this.camera.lookAt(this._vec3C);
    this.camera.rotation.z += -this.playerState.leanAngle * 0.44 - this.fpvJoltRoll * 0.35;
    this.playerRig.root.getWorldQuaternion(this._quatA);

    // Update live embedded 3D TFT instrument display
    this.tftUpdateAccum += dt;
    const tftInterval = this.isSoftwareGl ? 0.08 : 0.032;
    if (this.tftUpdateAccum >= tftInterval) {
      this.tftUpdateAccum = 0;
      const nitroRatio =
        this.mode === 'endless'
          ? 1
          : this.playerState.nitroEnergy / Math.max(0.1, stats.nitroCapacity);
      const posStandings =
        this.mode === 'competitive'
          ? computeStandings(
              this.saveData.riderName,
              this.getActiveColors(this.saveData.selectedBikeId).primary,
              this.playerState.distance,
              this.playerFinishTime,
              this.rivalRigs.map((r) => r.state),
              this.rivalFinishTimes,
              CHAMPIONSHIP_POINTS,
            )
          : [];
      const playerStanding = posStandings.find((s) => s.isPlayer);
      this.playerRig.updateCockpitDisplay({
        speedKmh: this.playerState.speed * 3.6,
        maxSpeedKmh: stats.topSpeed * stats.nitroPower * 3.6,
        leanDeg: (this.playerState.leanAngle * 180) / Math.PI,
        nitroRatio,
        nitroActive: this.playerState.nitroActive,
        unlimitedNitro: this.mode === 'endless',
        distanceMeters: this.playerState.distance,
        nightFactor: this.currentNightFactor,
        mode: this.mode,
        position: playerStanding?.position,
        totalRacers: posStandings.length || undefined,
        clockText: this.mode === 'timetrial' ? formatTimeClock(this.elapsedSec) : undefined,
        hazardFlash: this.hazardHitTimer > 0 ? Math.min(1, this.hazardHitTimer / 0.5) : 0,
        inTunnel: this.inTunnelFactor > 0.35,
        slipstreamActive: this.slipstreamFactor > 0.25,
        time: this.simTime,
      });
    }

    const breathSway = Math.sin(this.simTime * 1.15) * 0.008;
    const targetFov = (this.playerState.nitroActive ? 76.5 : 64 + Math.min(8.5, (this.playerState.speed / 68) * 8.5) + this.slipstreamFactor * 3.5) + breathSway * 16;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = damp(this.camera.fov, targetFov, 6, dt);
      this.camera.updateProjectionMatrix();
    }

    const kmh = this.playerState.speed * 3.6;
    const streakIntensity = this.playerState.nitroActive
      ? 0.42
      : this.slipstreamFactor > 0.25
        ? 0.32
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
    this.updateParticles(dt, bikePos);

    this.audio.update(
      this.playerState.speed,
      stats.topSpeed,
      this.playerState.nitroActive,
      this.screenState === 'playing',
      {
        tunnelFactor: this.inTunnelFactor,
        wetness: this.blendRoadWetness,
        rainFactor: weather.id === 'rain' ? Math.max(0.4, this.blendRoadWetness) : 0,
        nightFactor: this.currentNightFactor,
        leanAngle: this.playerState.leanAngle,
      },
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

  private renderMirrorPass(): void {
    if (this.screenState !== 'playing' || this.photoMode.active) return;
    if (this.getActiveCustom(this.saveData.selectedBikeId).mirrorStyle === 'none') return;
    this.mirrorFrameCounter++;
    if (this.isSoftwareGl && this.mirrorFrameCounter % 2 !== 0) return;

    const rootPos = this.playerRig.root.position;
    const tx = roadTangentX(this.playerState.distance, this.blendCurveScale);
    this.mirrorCamera.position.set(rootPos.x, rootPos.y + 1.56, rootPos.z - 0.15);
    this.mirrorCamera.lookAt(
      rootPos.x - tx * 36 + this.playerState.leanAngle * 1.8,
      rootPos.y + 1.32,
      rootPos.z + 40,
    );
    this.mirrorCamera.updateMatrixWorld();

    const prevPlayerVis = this.playerRig.root.visible;
    const prevSkyX = this.skyMesh.position.x;
    const prevSkyY = this.skyMesh.position.y;
    const prevSkyZ = this.skyMesh.position.z;
    this.playerRig.root.visible = false;
    this.skyMesh.position.copy(this.mirrorCamera.position);
    const prevTarget = this.renderer.getRenderTarget();
    this.renderer.setRenderTarget(this.mirrorRT);
    this.renderer.clear();
    this.renderer.render(this.scene, this.mirrorCamera);
    this.renderer.setRenderTarget(prevTarget);
    this.playerRig.root.visible = prevPlayerVis;
    this.skyMesh.position.set(prevSkyX, prevSkyY, prevSkyZ);
  }

  private tick(): void {
    if (this.disposed) return;
    const now = performance.now();
    const rawDt = (now - this.lastFrameTs) / 1000;
    this.lastFrameTs = now;
    const dt = Math.min(Math.max(rawDt, 0.008), 0.05);

    this.stepSimulation(dt);
    this.renderPlanarReflectionPass();
    this.renderMirrorPass();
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
    if (code === 'KeyC' && !e.repeat && this.mode === 'endless' && this.screenState === 'playing') {
      this.toggleCruiseControl();
    }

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
