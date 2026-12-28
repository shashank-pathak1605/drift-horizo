export type GameMode = 'endless' | 'competitive' | 'timetrial';

export type ScreenState = 'title' | 'playing' | 'paused' | 'gameover';

export type EndlessVariant = 'random' | 'custom' | 'scenic-tour';

export type DifficultyId = 'easy' | 'normal' | 'hard' | 'extra-hard' | 'unfair';

export interface DifficultyDef {
  id: DifficultyId;
  name: string;
  shortLabel: string;
  description: string;
  aiPaceMult: number;
  timeLimitMult: number;
  hazardDensityMult: number;
  hazardPenaltyMult: number;
  rewardMult: number;
  accentColor: string;
}

export interface EndlessCustomPool {
  terrainIds: string[];
  roadIds: string[];
  seasonIds: string[];
  weatherIds: WeatherKind[];
}

export type HazardKind = 'pothole' | 'oil' | 'puddle';

export interface RoadHazard {
  id: number;
  kind: HazardKind;
  distance: number;     // meters along road
  laneOffset: number;   // meters from center
  radiusX: number;      // lateral hit half-width (m)
  radiusZ: number;      // longitudinal hit half-length (m)
  triggered: boolean;
}

export type TerrainPropKind =
  | 'pine'
  | 'oak'
  | 'sakura'
  | 'maple'
  | 'cactus'
  | 'palm'
  | 'bamboo'
  | 'birch'
  | 'acacia'
  | 'rock'
  | 'basalt'
  | 'lavender'
  | 'terrace'
  | 'coral'
  | 'snowpine'
  | 'canyonrock';

export interface TerrainDef {
  id: string;
  name: string;
  description: string;
  groundColor: string;
  groundAltColor: string;
  hillColor: string;
  skyTop: string;
  skyBottom: string;
  fogColor: string;
  fogDensity: number;
  propKind: TerrainPropKind;
  propPrimary: string;
  propSecondary: string;
  accentPropColor: string;
  hillHeight: number;
  hillFreq: number;
  curveScale: number;
  ambientWater?: string;
}

export type RoadPattern =
  | 'asphalt'
  | 'cobble'
  | 'boardwalk'
  | 'clay'
  | 'gravel'
  | 'concrete'
  | 'flagstone'
  | 'snowpack';

export interface RoadDef {
  id: string;
  name: string;
  description: string;
  baseColor: string;
  secondaryColor: string;
  lineColor: string;
  shoulderColor: string;
  pattern: RoadPattern;
  grip: number;       // 0.72 - 1.05
  speedMult: number;  // 0.90 - 1.05
  roughness: number;
  rumbleAmp: number;
}

export interface SeasonDef {
  id: string;
  name: string;
  description: string;
  sunColor: string;
  sunIntensity: number;
  sunElevation: number;
  sunAzimuth: number;
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  skyTint: string;
  fogTint: string;
  fogMult: number;
  foliageTint: string;
  foliageBlend: number;
  lightsOn: boolean;
}

export type WeatherKind = 'clear' | 'rain' | 'snow' | 'fog';

export interface WeatherDef {
  id: WeatherKind;
  name: string;
  description: string;
  gripMult: number;
  fogMult: number;
  particleCount: number;
  roadWetness: number; // reduces road roughness & boosts sheen
  ambientDim: number;
}

export type BikeArchetype = 'tourer' | 'scrambler' | 'caferacer' | 'superbike';

export interface BikeStats {
  topSpeed: number;     // m/s base before nitro
  accel: number;        // m/s^2
  handling: number;     // lateral steering responsiveness
  grip: number;         // tire traction
  nitroPower: number;   // speed multiplier boost during nitro
  nitroCapacity: number;// max seconds of nitro
  nitroRegen: number;   // seconds per second regen
}

export interface BikeDef {
  id: string;
  name: string;
  subtitle: string;
  archetype: BikeArchetype;
  baseColor: string;
  accentColor: string;
  rimColor: string;
  scarfColor: string;
  helmetColor: string;
  baseStats: BikeStats;
  maxStats: BikeStats;
  price: number;
}

export interface BikeColors {
  primary: string;
  accent: string;
  rim: string;
  helmet: string;
  scarf: string;
}

export type UpgradeKey = 'engine' | 'tires' | 'nitro' | 'aero';

export type BikeUpgrades = Record<UpgradeKey, number>; // 0..4

export interface WorldSelection {
  terrainId: string;
  roadId: string;
  seasonId: string;
  weatherId: WeatherKind;
}

export interface ChampionshipStage {
  round: number;
  name: string;
  distanceMeters: number;
  world: WorldSelection;
  rivalPace: number;
}

export interface LeaderboardEntry {
  id: string;
  riderName: string;
  bikeId: string;
  bikeName: string;
  distanceMeters: number;
  durationSec: number;
  topSpeedKmh: number;
  terrainsVisited: number;
  date: string;
}

export interface TimeTrialRecord {
  bestTimeSec: number;
  medal: 'gold' | 'silver' | 'bronze' | 'none';
  bikeName: string;
  date: string;
}

export type LiveryStyle = 'classic-stripe' | 'twin-racing' | 'checker' | 'apex-wing' | 'solid';

export type ExhaustStyle = 'twin-chrome' | 'dual-carbon' | 'underseat' | 'high-scrambler';

export type WindscreenTint = 'clear' | 'smoke' | 'amber' | 'iridium';

export type GripStyle = 'classic-black' | 'tan-leather' | 'racing-red' | 'teal-gel';

export type MirrorStyle = 'oval-chrome' | 'bar-end' | 'aero-blade' | 'none';

export interface BikeCustomization {
  livery: LiveryStyle;
  exhaustStyle: ExhaustStyle;
  windscreenTint: WindscreenTint;
  gripStyle: GripStyle;
  mirrorStyle: MirrorStyle;
}

export type EndlessTimePreset = 'auto' | 'dawn' | 'day' | 'dusk' | 'night';

export type EndlessWeatherPreset = 'auto' | WeatherKind;

export type PhotoLightingPreset = 'live' | 'golden' | 'midnight' | 'overcast' | 'noir';

export interface PhotoModeState {
  active: boolean;
  yawDeg: number;
  pitchDeg: number;
  distance: number;
  fov: number;
  blur: number; // 0..10
  lighting: PhotoLightingPreset;
  hideUi: boolean;
}

export interface GhostSample {
  t: number; // elapsed seconds
  d: number; // distance meters
  x: number; // lane offset meters
  l: number; // lean angle radians
}

export interface CheckpointSplit {
  sector: number;     // 1..3
  totalSectors: number;
  timeSec: number;
  deltaSec: number;   // negative = ahead of pace
  timestamp: number;  // elapsed sec when triggered (for UI fade)
}

export interface ComboEvent {
  kind: 'near-miss' | 'clean-lap' | 'slipstream' | 'checkpoint';
  label: string;
  count: number;
  bonusCredits: number;
  deltaSec?: number;
  seq: number;
}

export type TerrainLandmarkKind =
  | 'cable-car'
  | 'lookout-tower'
  | 'sandstone-arch'
  | 'desert-citadel'
  | 'lighthouse'
  | 'radar-dome'
  | 'torii-pagoda'
  | 'covered-bridge'
  | 'stone-windmill'
  | 'teahouse-shrine'
  | 'geothermal-vent'
  | 'castle-keep'
  | 'waterwheel-pavilion'
  | 'water-tower'
  | 'nordic-boathouse'
  | 'overwater-bungalow';

export type RadioStationId = 'off' | 'lofi-dusk' | 'synth-horizon' | 'acoustic-rain';

export type TireCompoundId = 'soft' | 'balanced' | 'wet';

export type VisorTintId = 'clear' | 'smoke' | 'amber' | 'iridium';

export type RivalPersonality = 'blocker' | 'slipstreamer' | 'balanced' | 'charger';

export interface RouteStampDef {
  id: string;
  name: string;
  detail: string;
  color: string;
}

export interface JournalEvent {
  kind: 'landmark' | 'stamp';
  title: string;
  subtitle: string;
  seq: number;
}

export interface SaveData {
  credits: number;
  riderName: string;
  selectedBikeId: string;
  bikeColors: Record<string, BikeColors>;
  bikeUpgrades: Record<string, BikeUpgrades>;
  bikeCustom: Record<string, BikeCustomization>;
  unlockedBikes: string[];
  endlessLeaderboard: LeaderboardEntry[];
  timeTrialRecords: Record<string, TimeTrialRecord>;
  timeTrialGhosts: Record<string, GhostSample[]>;
  championshipPoints: number;
  championshipWins: number;
  championshipSeasonTotals: Record<string, number>;
  discoveredTerrains: string[];
  discoveredRoads: string[];
  discoveredLandmarks: string[];
  routeStamps: string[];
  muted: boolean;
  radioOn: boolean;
  radioStation: RadioStationId;
  visorTint: VisorTintId;
  checkpointsEnabled: boolean;
}

export interface AiRacerState {
  id: string;
  name: string;
  bikeId: string;
  primaryColor: string;
  accentColor: string;
  helmetColor: string;
  scarfColor: string;
  distance: number;     // meters along road
  laneOffset: number;   // meters from center
  targetLane: number;
  speed: number;
  leanAngle: number;
  paceFactor: number;
  laneTimer: number;
  personality?: RivalPersonality;
  saluted?: boolean;
}

export interface RaceStanding {
  id: string;
  name: string;
  isPlayer: boolean;
  distance: number;
  finishTimeSec: number | null;
  position: number;
  points: number;
  color: string;
}

export interface HudSnapshot {
  mode: GameMode;
  speedKmh: number;
  maxSpeedKmh: number;
  leanDeg: number;
  nitroRatio: number; // 0..1
  nitroActive: boolean;
  unlimitedNitro: boolean;
  distanceMeters: number;
  targetDistanceMeters: number;
  elapsedSec: number;
  timeLimitSec: number;
  position: number;
  totalRacers: number;
  world: WorldSelection;
  worldShiftCountdown: number;
  nightFactor: number;
  dayPhaseLabel?: 'Dawn' | 'Day' | 'Dusk' | 'Night';
  rpmRatio?: number;
  gear?: number;
  cockpitVibX?: number;
  cockpitVibY?: number;
  cockpitPitchDeg?: number;
  cockpitRollDeg?: number;
  terrainsVisited: number;
  stageName: string;
  stageRound: number;
  totalRounds: number;
  weatherBanner: string;
  offRoad: boolean;
  hazardHitKind?: HazardKind | null;
  hazardHitIntensity?: number;
  difficulty?: DifficultyId;
  inTunnel?: boolean;
  slipstreamActive?: boolean;
  slipstreamRatio?: number; // 0..1
  nearMissCount?: number;
  comboCount?: number;
  comboCreditsEarned?: number;
  lastCheckpoint?: CheckpointSplit | null;
  lastComboEvent?: ComboEvent | null;
  ghostActive?: boolean;
  ghostDeltaSec?: number | null;
  wheelieDeg?: number;
  cruiseControlActive?: boolean;
  cruiseSpeedKmh?: number;
  tireCompound?: TireCompoundId;
  activeLandmarkName?: string;
  journalEvent?: JournalEvent | null;
  lightningFlash?: number;
  standings: RaceStanding[];
  credits: number;
  finishResult?: {
    won: boolean;
    position: number;
    timeSec: number;
    targetGoldSec?: number;
    targetSilverSec?: number;
    targetBronzeSec?: number;
    medal?: 'gold' | 'silver' | 'bronze' | 'none';
    rewardCredits: number;
    comboBonusCredits?: number;
    nearMissTotal?: number;
    cleanRun?: boolean;
    championshipPointsEarned: number;
    distanceMeters: number;
    topSpeedKmh: number;
    terrainsVisited: number;
    isNewBest: boolean;
    ghostSaved?: boolean;
  };
}

export interface InputState {
  left: boolean;
  right: boolean;
  nitro: boolean;
  brake: boolean;
}
