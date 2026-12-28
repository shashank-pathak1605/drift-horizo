import {
  BikeColors,
  BikeCustomization,
  BikeDef,
  BikeStats,
  BikeUpgrades,
  ChampionshipStage,
  DifficultyDef,
  DifficultyId,
  EndlessCustomPool,
  EndlessTimePreset,
  EndlessWeatherPreset,
  ExhaustStyle,
  GripStyle,
  LiveryStyle,
  MirrorStyle,
  PhotoLightingPreset,
  RadioStationId,
  RivalPersonality,
  RoadDef,
  SeasonDef,
  TerrainDef,
  TireCompoundId,
  UpgradeKey,
  VisorTintId,
  WeatherDef,
  WindscreenTint,
  WorldSelection,
} from './types';

export const TERRAINS: TerrainDef[] = [
  {
    id: 'alpine-meadow',
    name: 'Alpine Meadow',
    description: 'Sunlit green pastures framed by distant limestone peaks.',
    groundColor: '#6ea35c',
    groundAltColor: '#5c8f4d',
    hillColor: '#7a9e73',
    skyTop: '#2f72ab',
    skyBottom: '#c9e2f2',
    fogColor: '#c7dfe9',
    fogDensity: 0.0029,
    propKind: 'pine',
    propPrimary: '#245236',
    propSecondary: '#356c47',
    accentPropColor: '#f2e8cf',
    hillHeight: 16,
    hillFreq: 0.018,
    curveScale: 1.0,
  },
  {
    id: 'pine-forest',
    name: 'Pine Forest',
    description: 'Tall evergreens and soft dappled shade along curving bends.',
    groundColor: '#4e6f4a',
    groundAltColor: '#3f5d3c',
    hillColor: '#486246',
    skyTop: '#3e6e8f',
    skyBottom: '#c2d8d5',
    fogColor: '#b9cfc9',
    fogDensity: 0.0052,
    propKind: 'pine',
    propPrimary: '#244732',
    propSecondary: '#315e42',
    accentPropColor: '#7a5a3a',
    hillHeight: 18,
    hillFreq: 0.021,
    curveScale: 1.15,
  },
  {
    id: 'red-canyon',
    name: 'Red Canyon',
    description: 'Warm sandstone mesas carved beneath wide desert skies.',
    groundColor: '#c97b52',
    groundAltColor: '#b06440',
    hillColor: '#a65336',
    skyTop: '#4c7fb8',
    skyBottom: '#f2d3b1',
    fogColor: '#ebd0b3',
    fogDensity: 0.0038,
    propKind: 'canyonrock',
    propPrimary: '#9d4c32',
    propSecondary: '#c46c47',
    accentPropColor: '#7b8c58',
    hillHeight: 24,
    hillFreq: 0.016,
    curveScale: 1.1,
  },
  {
    id: 'golden-desert',
    name: 'Golden Desert',
    description: 'Rolling honeyed dunes glowing warmly in the afternoon breeze.',
    groundColor: '#dfb474',
    groundAltColor: '#cf9e5d',
    hillColor: '#d9ac6a',
    skyTop: '#5691c4',
    skyBottom: '#f6e2bc',
    fogColor: '#f1dfb8',
    fogDensity: 0.0036,
    propKind: 'cactus',
    propPrimary: '#4d7c4f',
    propSecondary: '#659664',
    accentPropColor: '#b8844c',
    hillHeight: 14,
    hillFreq: 0.014,
    curveScale: 0.9,
  },
  {
    id: 'coastal-cliffs',
    name: 'Coastal Cliffs',
    description: 'Sea-breeze ridges sweeping beside turquoise coves.',
    groundColor: '#82a167',
    groundAltColor: '#6f8f59',
    hillColor: '#9e9788',
    skyTop: '#3e84b8',
    skyBottom: '#d8eef4',
    fogColor: '#cde5ec',
    fogDensity: 0.004,
    propKind: 'palm',
    propPrimary: '#3e7d4b',
    propSecondary: '#589c62',
    accentPropColor: '#dfd7c5',
    hillHeight: 12,
    hillFreq: 0.015,
    curveScale: 1.05,
    ambientWater: '#3c96a8',
  },
  {
    id: 'snowy-tundra',
    name: 'Snowy Tundra',
    description: 'Crisp powder valleys under pale winter sunlight.',
    groundColor: '#dfe8ef',
    groundAltColor: '#c9d7e3',
    hillColor: '#d0dce6',
    skyTop: '#5c82ad',
    skyBottom: '#e7eef4',
    fogColor: '#dde6ee',
    fogDensity: 0.0048,
    propKind: 'snowpine',
    propPrimary: '#3b5759',
    propSecondary: '#eef4f8',
    accentPropColor: '#8d9fb0',
    hillHeight: 19,
    hillFreq: 0.017,
    curveScale: 0.95,
  },
  {
    id: 'cherry-blossom-valley',
    name: 'Cherry Blossom Valley',
    description: 'Soft pink canopies drifting petals across tranquil hills.',
    groundColor: '#7eb06e',
    groundAltColor: '#6fa15e',
    hillColor: '#8ca87d',
    skyTop: '#6ba2cf',
    skyBottom: '#f7e4e8',
    fogColor: '#f0dfe3',
    fogDensity: 0.0044,
    propKind: 'sakura',
    propPrimary: '#e89bb0',
    propSecondary: '#f4c2d0',
    accentPropColor: '#b9473a',
    hillHeight: 13,
    hillFreq: 0.017,
    curveScale: 1.0,
  },
  {
    id: 'autumn-maple-woods',
    name: 'Autumn Maple Woods',
    description: 'Amber and crimson groves shimmering in crisp fall light.',
    groundColor: '#9c834c',
    groundAltColor: '#876d3f',
    hillColor: '#996a41',
    skyTop: '#4e78a6',
    skyBottom: '#f2d9b6',
    fogColor: '#e8cfb0',
    fogDensity: 0.0045,
    propKind: 'maple',
    propPrimary: '#c4512d',
    propSecondary: '#e08e36',
    accentPropColor: '#6e4b32',
    hillHeight: 15,
    hillFreq: 0.019,
    curveScale: 1.08,
  },
  {
    id: 'lavender-hills',
    name: 'Lavender Hills',
    description: 'Fragrant violet ridges glowing gently across southern slopes.',
    groundColor: '#7d8c6a',
    groundAltColor: '#886ea3',
    hillColor: '#8e7ba3',
    skyTop: '#668fc4',
    skyBottom: '#ebe3f2',
    fogColor: '#e2d8eb',
    fogDensity: 0.0041,
    propKind: 'lavender',
    propPrimary: '#7d5fa8',
    propSecondary: '#9f82c4',
    accentPropColor: '#4e6f48',
    hillHeight: 12,
    hillFreq: 0.016,
    curveScale: 0.95,
  },
  {
    id: 'bamboo-grove',
    name: 'Bamboo Grove',
    description: 'Swaying jade stalks lining a serene misty valley road.',
    groundColor: '#56784c',
    groundAltColor: '#46663d',
    hillColor: '#4b6e4a',
    skyTop: '#568582',
    skyBottom: '#d0e2d6',
    fogColor: '#c3d9cb',
    fogDensity: 0.0056,
    propKind: 'bamboo',
    propPrimary: '#4f8245',
    propSecondary: '#73a65f',
    accentPropColor: '#9aa88a',
    hillHeight: 17,
    hillFreq: 0.02,
    curveScale: 1.12,
  },
  {
    id: 'volcanic-highlands',
    name: 'Volcanic Highlands',
    description: 'Dramatic basalt spires and mossy black ridges under warm mist.',
    groundColor: '#4d4a49',
    groundAltColor: '#5c5850',
    hillColor: '#3f3d3e',
    skyTop: '#4c5f70',
    skyBottom: '#cfbfb4',
    fogColor: '#c2b4aa',
    fogDensity: 0.005,
    propKind: 'basalt',
    propPrimary: '#363538',
    propSecondary: '#54504e',
    accentPropColor: '#768255',
    hillHeight: 23,
    hillFreq: 0.022,
    curveScale: 1.18,
  },
  {
    id: 'misty-highlands',
    name: 'Misty Highlands',
    description: 'Emerald heather moorlands drifting through silver low clouds.',
    groundColor: '#667a57',
    groundAltColor: '#596b4d',
    hillColor: '#637062',
    skyTop: '#6d8499',
    skyBottom: '#d8e0e3',
    fogColor: '#cfd8dc',
    fogDensity: 0.0062,
    propKind: 'rock',
    propPrimary: '#6d7375',
    propSecondary: '#868d8c',
    accentPropColor: '#8d6e8f',
    hillHeight: 21,
    hillFreq: 0.015,
    curveScale: 1.05,
  },
  {
    id: 'emerald-rice-terraces',
    name: 'Emerald Rice Terraces',
    description: 'Stepped jade hillsides catching warm morning sky reflections.',
    groundColor: '#699c4d',
    groundAltColor: '#82b55c',
    hillColor: '#588a45',
    skyTop: '#5697b8',
    skyBottom: '#dfefd9',
    fogColor: '#d1e5cf',
    fogDensity: 0.0044,
    propKind: 'terrace',
    propPrimary: '#528740',
    propSecondary: '#8bc263',
    accentPropColor: '#a3895d',
    hillHeight: 14,
    hillFreq: 0.018,
    curveScale: 1.02,
  },
  {
    id: 'sunset-savanna',
    name: 'Sunset Savanna',
    description: 'Amber grasslands dotted with flat-topped acacia silhouettes.',
    groundColor: '#bd9d57',
    groundAltColor: '#a88946',
    hillColor: '#a37b4b',
    skyTop: '#4f6d9e',
    skyBottom: '#f2be8a',
    fogColor: '#e8b98a',
    fogDensity: 0.004,
    propKind: 'acacia',
    propPrimary: '#4d6636',
    propSecondary: '#667a41',
    accentPropColor: '#7a5233',
    hillHeight: 10,
    hillFreq: 0.012,
    curveScale: 0.88,
  },
  {
    id: 'birch-lakefront',
    name: 'Birch Lakefront',
    description: 'Silver-barked woods skirting calm cerulean highland water.',
    groundColor: '#7aa062',
    groundAltColor: '#6c9156',
    hillColor: '#6d8b7d',
    skyTop: '#4a88bd',
    skyBottom: '#dbeaf2',
    fogColor: '#cee1eb',
    fogDensity: 0.0042,
    propKind: 'birch',
    propPrimary: '#d8b75a',
    propSecondary: '#e8d9a8',
    accentPropColor: '#e6e2d8',
    hillHeight: 14,
    hillFreq: 0.016,
    curveScale: 0.96,
    ambientWater: '#4e8ca8',
  },
  {
    id: 'coral-causeway',
    name: 'Coral Causeway',
    description: 'Sun-warmed coastal banks lined with turquoise reef shallows.',
    groundColor: '#d9ccb2',
    groundAltColor: '#c9b797',
    hillColor: '#58a3a8',
    skyTop: '#2f82b8',
    skyBottom: '#c9eef2',
    fogColor: '#c2e8ee',
    fogDensity: 0.0038,
    propKind: 'coral',
    propPrimary: '#db7c6c',
    propSecondary: '#eba48f',
    accentPropColor: '#4fa3a5',
    hillHeight: 7,
    hillFreq: 0.013,
    curveScale: 0.92,
    ambientWater: '#2b9ea6',
  },
];

export const ROADS: RoadDef[] = [
  {
    id: 'smooth-asphalt',
    name: 'Smooth Asphalt',
    description: 'Freshly laid touring tarmac with balanced grip and crisp center dashes.',
    baseColor: '#464a4f',
    secondaryColor: '#3d4145',
    lineColor: '#e9dfc6',
    shoulderColor: '#9c9689',
    pattern: 'asphalt',
    grip: 1.0,
    speedMult: 1.03,
    roughness: 0.78,
    rumbleAmp: 0.0,
  },
  {
    id: 'cobblestone-lane',
    name: 'Cobblestone Lane',
    description: 'Historic fitted stones with cozy village texture and subtle feedback.',
    baseColor: '#7c756c',
    secondaryColor: '#665f57',
    lineColor: '#c7bba8',
    shoulderColor: '#918778',
    pattern: 'cobble',
    grip: 0.9,
    speedMult: 0.96,
    roughness: 0.85,
    rumbleAmp: 0.018,
  },
  {
    id: 'coastal-boardwalk',
    name: 'Coastal Boardwalk',
    description: 'Sun-bleached cedar planks stretching smoothly above the shoreline.',
    baseColor: '#9e7f5f',
    secondaryColor: '#82674b',
    lineColor: '#e0cfa9',
    shoulderColor: '#b59c7c',
    pattern: 'boardwalk',
    grip: 0.94,
    speedMult: 0.99,
    roughness: 0.74,
    rumbleAmp: 0.008,
  },
  {
    id: 'red-clay-trail',
    name: 'Red Clay Trail',
    description: 'Packed ochre earth that invites playful sweeping leans.',
    baseColor: '#a86442',
    secondaryColor: '#8c4f33',
    lineColor: '#d19873',
    shoulderColor: '#b87a56',
    pattern: 'clay',
    grip: 0.84,
    speedMult: 0.94,
    roughness: 0.92,
    rumbleAmp: 0.014,
  },
  {
    id: 'packed-gravel',
    name: 'Packed Gravel',
    description: 'Backcountry crushed stone ideal for scramblers and long drifts.',
    baseColor: '#8e8980',
    secondaryColor: '#757068',
    lineColor: '#bfb9ae',
    shoulderColor: '#9e978b',
    pattern: 'gravel',
    grip: 0.82,
    speedMult: 0.93,
    roughness: 0.94,
    rumbleAmp: 0.02,
  },
  {
    id: 'sunlit-concrete',
    name: 'Sunlit Concrete',
    description: 'Clean pale alpine viaduct slabs with crisp expansion joints.',
    baseColor: '#a8a7a1',
    secondaryColor: '#94938d',
    lineColor: '#e8b95a',
    shoulderColor: '#84837d',
    pattern: 'concrete',
    grip: 1.02,
    speedMult: 1.04,
    roughness: 0.7,
    rumbleAmp: 0.004,
  },
  {
    id: 'mossy-flagstone',
    name: 'Mossy Flagstone',
    description: 'Ancient garden flagstones bordered by quiet emerald tufts.',
    baseColor: '#6d7569',
    secondaryColor: '#566150',
    lineColor: '#98a68a',
    shoulderColor: '#617056',
    pattern: 'flagstone',
    grip: 0.88,
    speedMult: 0.95,
    roughness: 0.88,
    rumbleAmp: 0.012,
  },
  {
    id: 'snow-packed-pass',
    name: 'Snow-Packed Pass',
    description: 'Silky groomed mountain snow rewarding smooth steering inputs.',
    baseColor: '#cfd8de',
    secondaryColor: '#b3c1cc',
    lineColor: '#e0894a',
    shoulderColor: '#dfe7ed',
    pattern: 'snowpack',
    grip: 0.74,
    speedMult: 0.91,
    roughness: 0.65,
    rumbleAmp: 0.006,
  },
];

export const SEASONS: SeasonDef[] = [
  {
    id: 'spring',
    name: 'Spring',
    description: 'Soft morning warmth with lively fresh greens.',
    sunColor: '#ffecc4',
    sunIntensity: 2.3,
    sunElevation: 0.65,
    sunAzimuth: 0.55,
    hemiSky: '#7ab8e8',
    hemiGround: '#5d7549',
    hemiIntensity: 0.85,
    skyTint: '#d6ebf7',
    fogTint: '#d2e5ed',
    fogMult: 0.88,
    foliageTint: '#8cc97d',
    foliageBlend: 0.12,
    lightsOn: false,
  },
  {
    id: 'summer',
    name: 'Summer',
    description: 'Bright high sun and vivid comfortable skies.',
    sunColor: '#fff6de',
    sunIntensity: 2.4,
    sunElevation: 0.82,
    sunAzimuth: 0.4,
    hemiSky: '#90c7f2',
    hemiGround: '#8c8a66',
    hemiIntensity: 1.2,
    skyTint: '#dceefa',
    fogTint: '#e3edf2',
    fogMult: 0.82,
    foliageTint: '#78b85c',
    foliageBlend: 0.08,
    lightsOn: false,
  },
  {
    id: 'monsoon',
    name: 'Monsoon',
    description: 'Rich damp colors beneath serene silver clouds.',
    sunColor: '#dce6e8',
    sunIntensity: 1.45,
    sunElevation: 0.55,
    sunAzimuth: 0.7,
    hemiSky: '#8fa9ad',
    hemiGround: '#4a5c4f',
    hemiIntensity: 1.05,
    skyTint: '#a7bcc0',
    fogTint: '#a5b7b8',
    fogMult: 1.35,
    foliageTint: '#3e7a52',
    foliageBlend: 0.25,
    lightsOn: true,
  },
  {
    id: 'autumn',
    name: 'Autumn',
    description: 'Honeyed low light and amber-kissed foliage.',
    sunColor: '#ffd4a1',
    sunIntensity: 2.15,
    sunElevation: 0.42,
    sunAzimuth: 0.88,
    hemiSky: '#a8b7d4',
    hemiGround: '#946b44',
    hemiIntensity: 1.05,
    skyTint: '#edd3b4',
    fogTint: '#e8ceb2',
    fogMult: 1.05,
    foliageTint: '#d97836',
    foliageBlend: 0.38,
    lightsOn: false,
  },
  {
    id: 'winter',
    name: 'Winter',
    description: 'Crisp pale lavender light with quiet frosted trees.',
    sunColor: '#e6effa',
    sunIntensity: 1.75,
    sunElevation: 0.38,
    sunAzimuth: 0.6,
    hemiSky: '#b6cce0',
    hemiGround: '#a8b6c4',
    hemiIntensity: 1.15,
    skyTint: '#dce6f0',
    fogTint: '#d8e2ec',
    fogMult: 1.2,
    foliageTint: '#dce6ed',
    foliageBlend: 0.42,
    lightsOn: true,
  },
  {
    id: 'golden-dusk',
    name: 'Golden Dusk',
    description: 'Cozy twilight coral skies with glowing headlamp beams.',
    sunColor: '#ff9659',
    sunIntensity: 2.2,
    sunElevation: 0.18,
    sunAzimuth: 0.95,
    hemiSky: '#58649c',
    hemiGround: '#5e3d30',
    hemiIntensity: 0.78,
    skyTint: '#d67c63',
    fogTint: '#bd7c66',
    fogMult: 0.95,
    foliageTint: '#9c4e3d',
    foliageBlend: 0.3,
    lightsOn: true,
  },
];

export const WEATHERS: WeatherDef[] = [
  {
    id: 'clear',
    name: 'Clear',
    description: 'Crisp visibility and warm open horizons.',
    gripMult: 1.0,
    fogMult: 1.0,
    particleCount: 0,
    roadWetness: 0.0,
    ambientDim: 1.0,
  },
  {
    id: 'rain',
    name: 'Rain',
    description: 'Gentle streaks across glossy rain-kissed roads.',
    gripMult: 0.85,
    fogMult: 1.35,
    particleCount: 280,
    roadWetness: 0.72,
    ambientDim: 0.84,
  },
  {
    id: 'snow',
    name: 'Snow',
    description: 'Quiet drifting flakes softening the road ahead.',
    gripMult: 0.8,
    fogMult: 1.45,
    particleCount: 220,
    roadWetness: 0.3,
    ambientDim: 0.94,
  },
  {
    id: 'fog',
    name: 'Mist',
    description: 'Cozy low-lying fog wrapped around distant ridges.',
    gripMult: 0.96,
    fogMult: 2.05,
    particleCount: 90,
    roadWetness: 0.18,
    ambientDim: 0.88,
  },
];

export const BIKES: BikeDef[] = [
  {
    id: 'horizon-650',
    name: 'Horizon 650',
    subtitle: 'Tourer · Balanced & Smooth',
    archetype: 'tourer',
    baseColor: '#d96b43',
    accentColor: '#f2e8d5',
    rimColor: '#c9a96e',
    scarfColor: '#e8b95a',
    helmetColor: '#f2ede2',
    price: 0,
    baseStats: {
      topSpeed: 54,
      accel: 16,
      handling: 1.0,
      grip: 0.95,
      nitroPower: 1.32,
      nitroCapacity: 3.4,
      nitroRegen: 0.5,
    },
    maxStats: {
      topSpeed: 74,
      accel: 25,
      handling: 1.3,
      grip: 1.15,
      nitroPower: 1.45,
      nitroCapacity: 5.5,
      nitroRegen: 0.9,
    },
  },
  {
    id: 'meadow-500',
    name: 'Meadow 500',
    subtitle: 'Scrambler · High Grip & Agile',
    archetype: 'scrambler',
    baseColor: '#4e8a72',
    accentColor: '#e6dcc5',
    rimColor: '#3a403d',
    scarfColor: '#e07a3f',
    helmetColor: '#e3d5ba',
    price: 0,
    baseStats: {
      topSpeed: 51,
      accel: 18,
      handling: 1.15,
      grip: 1.05,
      nitroPower: 1.34,
      nitroCapacity: 3.8,
      nitroRegen: 0.6,
    },
    maxStats: {
      topSpeed: 72,
      accel: 27,
      handling: 1.38,
      grip: 1.22,
      nitroPower: 1.45,
      nitroCapacity: 5.8,
      nitroRegen: 0.95,
    },
  },
  {
    id: 'velvet-750',
    name: 'Velvet 750',
    subtitle: 'Café Racer · Quick & Nimble',
    archetype: 'caferacer',
    baseColor: '#3c5b78',
    accentColor: '#e8b95a',
    rimColor: '#c7ccd1',
    scarfColor: '#d9534f',
    helmetColor: '#2d3740',
    price: 450,
    baseStats: {
      topSpeed: 59,
      accel: 19,
      handling: 1.08,
      grip: 0.97,
      nitroPower: 1.38,
      nitroCapacity: 3.6,
      nitroRegen: 0.55,
    },
    maxStats: {
      topSpeed: 77,
      accel: 28,
      handling: 1.35,
      grip: 1.18,
      nitroPower: 1.48,
      nitroCapacity: 5.6,
      nitroRegen: 0.92,
    },
  },
  {
    id: 'solstice-1000',
    name: 'Solstice 1000',
    subtitle: 'Superbike · Top Velocity',
    archetype: 'superbike',
    baseColor: '#b83d3d',
    accentColor: '#f5f0e6',
    rimColor: '#d4af5f',
    scarfColor: '#f5f0e6',
    helmetColor: '#202426',
    price: 900,
    baseStats: {
      topSpeed: 64,
      accel: 21,
      handling: 1.05,
      grip: 1.0,
      nitroPower: 1.42,
      nitroCapacity: 3.9,
      nitroRegen: 0.58,
    },
    maxStats: {
      topSpeed: 82,
      accel: 30,
      handling: 1.35,
      grip: 1.2,
      nitroPower: 1.5,
      nitroCapacity: 6.0,
      nitroRegen: 0.95,
    },
  },
];

export const PAINT_SWATCHES = [
  { name: 'Sunset Copper', hex: '#d96b43' },
  { name: 'Alpine Sage', hex: '#4e8a72' },
  { name: 'Harbor Slate', hex: '#3c5b78' },
  { name: 'Crimson Lacquer', hex: '#b83d3d' },
  { name: 'Honey Ochre', hex: '#d99e3e' },
  { name: 'Sakura Clay', hex: '#cf7d8a' },
  { name: 'Warm Cream', hex: '#ebe3d3' },
  { name: 'Forest Pine', hex: '#2e4f3e' },
  { name: 'Dusk Indigo', hex: '#4d537a' },
  { name: 'Charcoal Satin', hex: '#34383b' },
];

export const UPGRADE_INFO: Record<UpgradeKey, { label: string; detail: string; baseCost: number }> = {
  engine: { label: 'Engine Tune', detail: 'Top speed & acceleration', baseCost: 140 },
  tires: { label: 'Touring Tires', detail: 'Corner grip & stability', baseCost: 120 },
  nitro: { label: 'Nitro System', detail: 'Boost power & capacity', baseCost: 130 },
  aero: { label: 'Aero Frame', detail: 'Steering tilt agility', baseCost: 125 },
};

export const MAX_UPGRADE_LEVEL = 4;

export function getUpgradeCost(key: UpgradeKey, currentLevel: number): number {
  if (currentLevel >= MAX_UPGRADE_LEVEL) return 0;
  return UPGRADE_INFO[key].baseCost * (currentLevel + 1);
}

export function computeEffectiveStats(
  bike: BikeDef,
  upgrades: BikeUpgrades,
  forceMax: boolean,
): BikeStats {
  if (forceMax) {
    return { ...bike.maxStats };
  }
  const e = Math.min(MAX_UPGRADE_LEVEL, Math.max(0, upgrades.engine)) / MAX_UPGRADE_LEVEL;
  const t = Math.min(MAX_UPGRADE_LEVEL, Math.max(0, upgrades.tires)) / MAX_UPGRADE_LEVEL;
  const n = Math.min(MAX_UPGRADE_LEVEL, Math.max(0, upgrades.nitro)) / MAX_UPGRADE_LEVEL;
  const a = Math.min(MAX_UPGRADE_LEVEL, Math.max(0, upgrades.aero)) / MAX_UPGRADE_LEVEL;

  const lerp = (min: number, max: number, f: number) => min + (max - min) * f;
  return {
    topSpeed: lerp(bike.baseStats.topSpeed, bike.maxStats.topSpeed, e),
    accel: lerp(bike.baseStats.accel, bike.maxStats.accel, e),
    handling: lerp(bike.baseStats.handling, bike.maxStats.handling, a),
    grip: lerp(bike.baseStats.grip, bike.maxStats.grip, t),
    nitroPower: lerp(bike.baseStats.nitroPower, bike.maxStats.nitroPower, n),
    nitroCapacity: lerp(bike.baseStats.nitroCapacity, bike.maxStats.nitroCapacity, n),
    nitroRegen: lerp(bike.baseStats.nitroRegen, bike.maxStats.nitroRegen, n),
  };
}

export const DEFAULT_WORLD: WorldSelection = {
  terrainId: 'alpine-meadow',
  roadId: 'smooth-asphalt',
  seasonId: 'spring',
  weatherId: 'clear',
};

export const CHAMPIONSHIP_STAGES: ChampionshipStage[] = [
  {
    round: 1,
    name: 'Alpine Valley Cup',
    distanceMeters: 2200,
    world: {
      terrainId: 'alpine-meadow',
      roadId: 'smooth-asphalt',
      seasonId: 'spring',
      weatherId: 'clear',
    },
    rivalPace: 0.88,
  },
  {
    round: 2,
    name: 'Red Canyon Sprint',
    distanceMeters: 2500,
    world: {
      terrainId: 'red-canyon',
      roadId: 'red-clay-trail',
      seasonId: 'summer',
      weatherId: 'clear',
    },
    rivalPace: 0.94,
  },
  {
    round: 3,
    name: 'Maple Ridge Run',
    distanceMeters: 2700,
    world: {
      terrainId: 'autumn-maple-woods',
      roadId: 'cobblestone-lane',
      seasonId: 'autumn',
      weatherId: 'rain',
    },
    rivalPace: 0.99,
  },
  {
    round: 4,
    name: 'Twilight Coast Finale',
    distanceMeters: 3000,
    world: {
      terrainId: 'coastal-cliffs',
      roadId: 'coastal-boardwalk',
      seasonId: 'golden-dusk',
      weatherId: 'fog',
    },
    rivalPace: 1.04,
  },
];

export const RIVAL_ROSTER: Array<{
  id: string;
  name: string;
  bikeId: string;
  primaryColor: string;
  accentColor: string;
  helmetColor: string;
  scarfColor: string;
  paceOffset: number;
  personality: RivalPersonality;
}> = [
  { id: 'rival-1', name: 'Mina Park', bikeId: 'velvet-750', primaryColor: '#3c5b78', accentColor: '#f5f0e6', helmetColor: '#ebe3d3', scarfColor: '#e07a3f', paceOffset: 0.04, personality: 'slipstreamer' },
  { id: 'rival-2', name: 'Tomas Lind', bikeId: 'meadow-500', primaryColor: '#4e8a72', accentColor: '#e8b95a', helmetColor: '#2e3834', scarfColor: '#f2e8cf', paceOffset: -0.02, personality: 'blocker' },
  { id: 'rival-3', name: 'Elena Novak', bikeId: 'solstice-1000', primaryColor: '#b83d3d', accentColor: '#ebe3d3', helmetColor: '#24292e', scarfColor: '#e8b95a', paceOffset: 0.08, personality: 'charger' },
  { id: 'rival-4', name: 'Kenji Sato', bikeId: 'horizon-650', primaryColor: '#d99e3e', accentColor: '#34383b', helmetColor: '#f2ede2', scarfColor: '#4e8a72', paceOffset: -0.05, personality: 'balanced' },
  { id: 'rival-5', name: 'Claire Moreau', bikeId: 'velvet-750', primaryColor: '#cf7d8a', accentColor: '#f5f0e6', helmetColor: '#3d3436', scarfColor: '#e6d5b8', paceOffset: 0.01, personality: 'slipstreamer' },
];

export const TIME_TRIAL_DISTANCE = 2400; // meters
export const ENDLESS_SHIFT_INTERVAL_SEC = 24; // random terrain/road/season/weather change
export const ROAD_HALF_WIDTH = 5.4; // meters (wide cozy 2-lane scenic road)
export const MAX_LATERAL_OFFSET = 7.4; // shoulder limit before gentle guardrail bounce

export function getTerrain(id: string): TerrainDef {
  return TERRAINS.find((t) => t.id === id) ?? TERRAINS[0];
}

export function getRoad(id: string): RoadDef {
  return ROADS.find((r) => r.id === id) ?? ROADS[0];
}

export function getSeason(id: string): SeasonDef {
  return SEASONS.find((s) => s.id === id) ?? SEASONS[0];
}

export function getWeather(id: string): WeatherDef {
  return WEATHERS.find((w) => w.id === id) ?? WEATHERS[0];
}

export function getBike(id: string): BikeDef {
  return BIKES.find((b) => b.id === id) ?? BIKES[0];
}

export function getDefaultColorsForBike(bike: BikeDef): BikeColors {
  return {
    primary: bike.baseColor,
    accent: bike.accentColor,
    rim: bike.rimColor,
    helmet: bike.helmetColor,
    scarf: bike.scarfColor,
  };
}

export function getDefaultUpgrades(): BikeUpgrades {
  return { engine: 0, tires: 0, nitro: 0, aero: 0 };
}

export function pickRandomWorld(current: WorldSelection, rng: () => number = Math.random): WorldSelection {
  const pickOther = <T extends { id: string }>(items: T[], excludeId: string): T => {
    const pool = items.filter((item) => item.id !== excludeId);
    return pool[Math.floor(rng() * pool.length) % pool.length] ?? items[0];
  };
  return {
    terrainId: pickOther(TERRAINS, current.terrainId).id,
    roadId: pickOther(ROADS, current.roadId).id,
    seasonId: pickOther(SEASONS, current.seasonId).id,
    weatherId: pickOther(WEATHERS, current.weatherId).id,
  };
}

export const DIFFICULTIES: DifficultyDef[] = [
  {
    id: 'easy',
    name: 'Easy',
    shortLabel: 'Easy',
    description: 'Relaxed pace, generous clock, sparse road hazards.',
    aiPaceMult: 0.84,
    timeLimitMult: 1.24,
    hazardDensityMult: 0.48,
    hazardPenaltyMult: 0.65,
    rewardMult: 0.8,
    accentColor: '#4ea892',
  },
  {
    id: 'normal',
    name: 'Normal',
    shortLabel: 'Normal',
    description: 'Balanced pack racing and fair pothole/oil spacing.',
    aiPaceMult: 1.0,
    timeLimitMult: 1.0,
    hazardDensityMult: 0.88,
    hazardPenaltyMult: 1.0,
    rewardMult: 1.0,
    accentColor: '#f4d35e',
  },
  {
    id: 'hard',
    name: 'Hard',
    shortLabel: 'Hard',
    description: 'Faster rivals, tighter splits, frequent oil & puddles.',
    aiPaceMult: 1.1,
    timeLimitMult: 0.9,
    hazardDensityMult: 1.05,
    hazardPenaltyMult: 1.2,
    rewardMult: 1.35,
    accentColor: '#e07a3f',
  },
  {
    id: 'extra-hard',
    name: 'Extra Hard',
    shortLabel: 'Extra',
    description: 'Aggressive AI pace and demanding hazard patterns.',
    aiPaceMult: 1.18,
    timeLimitMult: 0.82,
    hazardDensityMult: 1.22,
    hazardPenaltyMult: 1.38,
    rewardMult: 1.75,
    accentColor: '#d9534f',
  },
  {
    id: 'unfair',
    name: 'Unfair',
    shortLabel: 'Unfair',
    description: 'Relentless rivals, razor clock, unforgiving lane hazards.',
    aiPaceMult: 1.26,
    timeLimitMult: 0.75,
    hazardDensityMult: 1.42,
    hazardPenaltyMult: 1.55,
    rewardMult: 2.5,
    accentColor: '#a8385d',
  },
];

export function getDifficulty(id: DifficultyId): DifficultyDef {
  return DIFFICULTIES.find((d) => d.id === id) ?? DIFFICULTIES[1];
}

export function createDefaultEndlessPool(): EndlessCustomPool {
  return {
    terrainIds: TERRAINS.map((t) => t.id),
    roadIds: ROADS.map((r) => r.id),
    seasonIds: SEASONS.map((s) => s.id),
    weatherIds: WEATHERS.map((w) => w.id),
  };
}

export function getTimeTrialTargets(
  distanceMeters: number,
  road: RoadDef,
  weather: WeatherDef,
  difficultyMult = 1.0,
) {
  const paceFactor = 1 / (road.speedMult * (0.9 + weather.gripMult * 0.1));
  const gold = Math.round((distanceMeters / 61) * paceFactor * difficultyMult);
  const silver = Math.round(gold + 8 * Math.max(0.7, difficultyMult));
  const bronze = Math.round(gold + 18 * Math.max(0.7, difficultyMult));
  return { gold, silver, bronze };
}

export function getTimeTrialMedal(
  timeSec: number,
  targets: { gold: number; silver: number; bronze: number },
): 'gold' | 'silver' | 'bronze' | 'none' {
  if (timeSec <= targets.gold) return 'gold';
  if (timeSec <= targets.silver) return 'silver';
  if (timeSec <= targets.bronze) return 'bronze';
  return 'none';
}

export const CHAMPIONSHIP_POINTS = [15, 11, 8, 5, 3, 1];

export const LIVERY_STYLES: Array<{ id: LiveryStyle; label: string; detail: string }> = [
  { id: 'classic-stripe', label: 'Classic Stripe', detail: 'Center heritage pin stripe' },
  { id: 'twin-racing', label: 'Twin Racing', detail: 'Dual motorsport fairing lines' },
  { id: 'checker', label: 'Checker Band', detail: 'Clubman rally checkered wrap' },
  { id: 'apex-wing', label: 'Apex Wing', detail: 'Swept chevron speed graphic' },
  { id: 'solid', label: 'Clean Satin', detail: 'Pure uninterrupted paintwork' },
];

export const EXHAUST_STYLES: Array<{ id: ExhaustStyle; label: string; detail: string }> = [
  { id: 'twin-chrome', label: 'Twin Chrome', detail: 'Polished touring dual cans' },
  { id: 'dual-carbon', label: 'Dual Carbon', detail: 'Lightweight angled weave pipes' },
  { id: 'underseat', label: 'Underseat', detail: 'High tucked twin tail vents' },
  { id: 'high-scrambler', label: 'High Scrambler', detail: 'Brushed swept side pipe' },
];

export const WINDSCREEN_TINTS: Array<{
  id: WindscreenTint;
  label: string;
  color: string;
  opacity: number;
  emissive?: string;
}> = [
  { id: 'clear', label: 'Clear', color: '#dceef5', opacity: 0.2 },
  { id: 'smoke', label: 'Smoke', color: '#262d35', opacity: 0.42 },
  { id: 'amber', label: 'Amber', color: '#d89b42', opacity: 0.36, emissive: '#6e4511' },
  { id: 'iridium', label: 'Iridium', color: '#3f76a8', opacity: 0.44, emissive: '#1d4a6e' },
];

export const GRIP_STYLES: Array<{ id: GripStyle; label: string; color: string }> = [
  { id: 'classic-black', label: 'Classic Black', color: '#222426' },
  { id: 'tan-leather', label: 'Tan Leather', color: '#8f5e38' },
  { id: 'racing-red', label: 'Racing Red', color: '#b53939' },
  { id: 'teal-gel', label: 'Teal Gel', color: '#2e8a7d' },
];

export const MIRROR_STYLES: Array<{ id: MirrorStyle; label: string; detail: string }> = [
  { id: 'oval-chrome', label: 'Oval Chrome', detail: 'Wide classic stalks' },
  { id: 'bar-end', label: 'Bar-End', detail: 'Low café round pods' },
  { id: 'aero-blade', label: 'Aero Blade', detail: 'Sculpted angular wings' },
  { id: 'none', label: 'Track Delete', detail: 'Clean mirror-free cockpit' },
];

export function getDefaultCustomization(bike?: BikeDef): BikeCustomization {
  if (bike?.archetype === 'scrambler') {
    return {
      livery: 'checker',
      exhaustStyle: 'high-scrambler',
      windscreenTint: 'amber',
      gripStyle: 'tan-leather',
      mirrorStyle: 'oval-chrome',
    };
  }
  if (bike?.archetype === 'caferacer') {
    return {
      livery: 'classic-stripe',
      exhaustStyle: 'dual-carbon',
      windscreenTint: 'smoke',
      gripStyle: 'tan-leather',
      mirrorStyle: 'bar-end',
    };
  }
  if (bike?.archetype === 'superbike') {
    return {
      livery: 'apex-wing',
      exhaustStyle: 'underseat',
      windscreenTint: 'iridium',
      gripStyle: 'racing-red',
      mirrorStyle: 'aero-blade',
    };
  }
  return {
    livery: 'twin-racing',
    exhaustStyle: 'twin-chrome',
    windscreenTint: 'clear',
    gripStyle: 'classic-black',
    mirrorStyle: 'oval-chrome',
  };
}

export const ENDLESS_TIME_PRESETS: Array<{ id: EndlessTimePreset; label: string }> = [
  { id: 'auto', label: 'Auto Cycle' },
  { id: 'dawn', label: 'Dawn' },
  { id: 'day', label: 'Day' },
  { id: 'dusk', label: 'Dusk' },
  { id: 'night', label: 'Night' },
];

export const ENDLESS_WEATHER_PRESETS: Array<{ id: EndlessWeatherPreset; label: string }> = [
  { id: 'auto', label: 'Auto' },
  { id: 'clear', label: 'Clear' },
  { id: 'rain', label: 'Rain' },
  { id: 'snow', label: 'Snow' },
  { id: 'fog', label: 'Mist' },
];

export const PHOTO_LIGHTING_PRESETS: Array<{ id: PhotoLightingPreset; label: string }> = [
  { id: 'live', label: 'Live' },
  { id: 'golden', label: 'Golden' },
  { id: 'midnight', label: 'Midnight' },
  { id: 'overcast', label: 'Overcast' },
  { id: 'noir', label: 'Noir' },
];

export const RADIO_STATIONS: Array<{ id: RadioStationId; label: string; shortLabel: string }> = [
  { id: 'off', label: 'Radio Off', shortLabel: 'Off' },
  { id: 'lofi-dusk', label: 'Lo-Fi Dusk', shortLabel: 'Lo-Fi' },
  { id: 'synth-horizon', label: 'Synth Horizon', shortLabel: 'Synth' },
  { id: 'acoustic-rain', label: 'Acoustic Rain', shortLabel: 'Acoustic' },
];

export const TIRE_COMPOUNDS: Array<{
  id: TireCompoundId;
  label: string;
  detail: string;
  dryGripMult: number;
  wetGripMult: number;
  speedMult: number;
  accent: string;
}> = [
  {
    id: 'soft',
    label: 'Soft Slick',
    detail: 'Peak dry pace · looser in rain',
    dryGripMult: 1.12,
    wetGripMult: 0.78,
    speedMult: 1.045,
    accent: '#f2944a',
  },
  {
    id: 'balanced',
    label: 'Sport Road',
    detail: 'Reliable grip across seasons',
    dryGripMult: 1.0,
    wetGripMult: 1.0,
    speedMult: 1.0,
    accent: '#f4c96b',
  },
  {
    id: 'wet',
    label: 'Wet Grooved',
    detail: 'Carves rain & puddles cleanly',
    dryGripMult: 0.94,
    wetGripMult: 1.24,
    speedMult: 0.975,
    accent: '#52d6be',
  },
];

export function getTireCompound(id: TireCompoundId) {
  return TIRE_COMPOUNDS.find((t) => t.id === id) ?? TIRE_COMPOUNDS[1];
}

export const VISOR_TINTS: Array<{ id: VisorTintId; label: string; cssOverlay: string }> = [
  { id: 'clear', label: 'Clear', cssOverlay: '' },
  { id: 'smoke', label: 'Smoke', cssOverlay: 'rgba(18, 22, 28, 0.22)' },
  { id: 'amber', label: 'Amber', cssOverlay: 'rgba(205, 130, 38, 0.14)' },
  { id: 'iridium', label: 'Iridium', cssOverlay: 'rgba(38, 108, 165, 0.15)' },
];
