import { GhostSample, RouteStampDef, TerrainLandmarkKind, WeatherKind, WorldSelection } from './types';

export interface TerrainLandmarkMeta {
  terrainId: string;
  kind: TerrainLandmarkKind;
  name: string;
  detail: string;
  straddlesRoad?: boolean;
  markerKind: 'fence' | 'lantern' | 'cairn' | 'post';
}

export const TERRAIN_LANDMARKS: Record<string, TerrainLandmarkMeta> = {
  'alpine-meadow': {
    terrainId: 'alpine-meadow',
    kind: 'cable-car',
    name: 'Alpine Gondola',
    detail: 'Timber lift towers with moving cable cars',
    markerKind: 'fence',
  },
  'pine-forest': {
    terrainId: 'pine-forest',
    kind: 'lookout-tower',
    name: 'Fire Lookout',
    detail: 'Elevated forest watchtower & ranger cabin',
    markerKind: 'fence',
  },
  'red-canyon': {
    terrainId: 'red-canyon',
    kind: 'sandstone-arch',
    name: 'Redrock Arch',
    detail: 'Sculpted canyon sandstone arch framing the road',
    straddlesRoad: true,
    markerKind: 'cairn',
  },
  'golden-desert': {
    terrainId: 'golden-desert',
    kind: 'desert-citadel',
    name: 'Dune Citadel',
    detail: 'Stepped sun-baked citadel & lantern tents',
    markerKind: 'lantern',
  },
  'coastal-cliffs': {
    terrainId: 'coastal-cliffs',
    kind: 'lighthouse',
    name: 'Headland Beacon',
    detail: 'Striped lighthouse with rotating dusk beam',
    markerKind: 'post',
  },
  'snowy-tundra': {
    terrainId: 'snowy-tundra',
    kind: 'radar-dome',
    name: 'Polar Station',
    detail: 'Geodesic radar dome & glowing Arctic lodge',
    markerKind: 'post',
  },
  'cherry-blossom-valley': {
    terrainId: 'cherry-blossom-valley',
    kind: 'torii-pagoda',
    name: 'Blossom Torii',
    detail: 'Vermilion shrine gate & misty pagoda tiers',
    straddlesRoad: true,
    markerKind: 'lantern',
  },
  'autumn-maple-woods': {
    terrainId: 'autumn-maple-woods',
    kind: 'covered-bridge',
    name: 'Timber Mill Bridge',
    detail: 'Red covered bridge frame & harvest silo barn',
    markerKind: 'fence',
  },
  'lavender-hills': {
    terrainId: 'lavender-hills',
    kind: 'stone-windmill',
    name: 'Provence Windmill',
    detail: 'Turning stone sails above violet ridge terraces',
    markerKind: 'fence',
  },
  'bamboo-grove': {
    terrainId: 'bamboo-grove',
    kind: 'teahouse-shrine',
    name: 'Jade Teahouse',
    detail: 'Curved-eave sanctuary glowing softly in the mist',
    markerKind: 'lantern',
  },
  'volcanic-highlands': {
    terrainId: 'volcanic-highlands',
    kind: 'geothermal-vent',
    name: 'Steam Fumarole',
    detail: 'Basalt caldera spires puffing thermal steam',
    markerKind: 'cairn',
  },
  'misty-highlands': {
    terrainId: 'misty-highlands',
    kind: 'castle-keep',
    name: 'Moorland Keep',
    detail: 'Ancient stone battlements & standing stones',
    markerKind: 'cairn',
  },
  'emerald-rice-terraces': {
    terrainId: 'emerald-rice-terraces',
    kind: 'waterwheel-pavilion',
    name: 'Terrace Wheel',
    detail: 'Spinning bamboo waterwheel & stilted pavilion',
    markerKind: 'fence',
  },
  'sunset-savanna': {
    terrainId: 'sunset-savanna',
    kind: 'water-tower',
    name: 'Savanna Watchpost',
    detail: 'Timber water tower & warm dusk safari lodge',
    markerKind: 'post',
  },
  'birch-lakefront': {
    terrainId: 'birch-lakefront',
    kind: 'nordic-boathouse',
    name: 'Nordic Boathouse',
    detail: 'Red lakeside cabin, jetty & drifting sailboat',
    markerKind: 'fence',
  },
  'coral-causeway': {
    terrainId: 'coral-causeway',
    kind: 'overwater-bungalow',
    name: 'Lagoon Bungalow',
    detail: 'Thatched reef villa & blinking channel buoy',
    markerKind: 'post',
  },
};

export const LANDMARK_LIST: TerrainLandmarkMeta[] = Object.values(TERRAIN_LANDMARKS);

export function getLandmarkForTerrain(terrainId: string): TerrainLandmarkMeta {
  return TERRAIN_LANDMARKS[terrainId] ?? TERRAIN_LANDMARKS['alpine-meadow'];
}

export const SCENIC_TOUR_STOPS: Array<{
  world: WorldSelection;
  timePhase: number; // 0..1 of 180s cycle
  durationSec: number;
  title: string;
}> = [
  {
    world: { terrainId: 'cherry-blossom-valley', roadId: 'mossy-flagstone', seasonId: 'spring', weatherId: 'clear' },
    timePhase: 0.08, // dawn glow
    durationSec: 26,
    title: 'Dawn Blossom Pass',
  },
  {
    world: { terrainId: 'emerald-rice-terraces', roadId: 'smooth-asphalt', seasonId: 'spring', weatherId: 'fog' },
    timePhase: 0.24, // morning mist
    durationSec: 26,
    title: 'Morning Terrace Mist',
  },
  {
    world: { terrainId: 'coastal-cliffs', roadId: 'coastal-boardwalk', seasonId: 'summer', weatherId: 'clear' },
    timePhase: 0.35, // bright midday
    durationSec: 28,
    title: 'Coastal Headland',
  },
  {
    world: { terrainId: 'red-canyon', roadId: 'red-clay-trail', seasonId: 'autumn', weatherId: 'clear' },
    timePhase: 0.52, // warm late afternoon
    durationSec: 28,
    title: 'Canyon Archway',
  },
  {
    world: { terrainId: 'lavender-hills', roadId: 'cobblestone-lane', seasonId: 'golden-dusk', weatherId: 'clear' },
    timePhase: 0.61, // golden dusk
    durationSec: 28,
    title: 'Twilight Lavender Ridge',
  },
  {
    world: { terrainId: 'birch-lakefront', roadId: 'sunlit-concrete', seasonId: 'winter', weatherId: 'snow' },
    timePhase: 0.78, // starlit night
    durationSec: 26,
    title: 'Starlit Nordic Shore',
  },
];

export const ROUTE_STAMPS: RouteStampDef[] = [
  { id: 'rain-rider', name: 'Rain Rider', detail: 'Ride through wet rain showers', color: '#52d6be' },
  { id: 'snow-nomad', name: 'Snow Nomad', detail: 'Carve through drifting snow', color: '#cce4f5' },
  { id: 'night-owl', name: 'Night Owl', detail: 'Cruise under a starlit midnight sky', color: '#8ca6e8' },
  { id: 'mist-drifter', name: 'Mist Drifter', detail: 'Cross a foggy highland stretch', color: '#b7c7cf' },
  { id: 'landmark-hunter', name: 'Sightseer', detail: 'Discover 5 terrain landmarks', color: '#f2944a' },
  { id: 'atlas-master', name: 'Atlas Master', detail: 'Discover 12 terrain landmarks', color: '#f4c96b' },
  { id: 'world-explorer', name: 'Explorer', detail: 'Visit 8 different terrains', color: '#78d48c' },
  { id: 'clean-sweeper', name: 'Clean Sweeper', detail: 'Finish a race with zero hazard hits', color: '#52d6be' },
];

export function evaluateNewRouteStamps(params: {
  existingStamps: string[];
  weatherId: WeatherKind;
  nightFactor: number;
  discoveredLandmarksCount: number;
  discoveredTerrainsCount: number;
  cleanRaceFinish?: boolean;
}): string[] {
  const earned = new Set(params.existingStamps);
  const newlyEarned: string[] = [];
  const grant = (id: string) => {
    if (!earned.has(id)) {
      earned.add(id);
      newlyEarned.push(id);
    }
  };
  if (params.weatherId === 'rain') grant('rain-rider');
  if (params.weatherId === 'snow') grant('snow-nomad');
  if (params.weatherId === 'fog') grant('mist-drifter');
  if (params.nightFactor >= 0.72) grant('night-owl');
  if (params.discoveredLandmarksCount >= 5) grant('landmark-hunter');
  if (params.discoveredLandmarksCount >= 12) grant('atlas-master');
  if (params.discoveredTerrainsCount >= 8) grant('world-explorer');
  if (params.cleanRaceFinish) grant('clean-sweeper');
  return newlyEarned;
}

export interface SharePayload {
  v: 1;
  riderName: string;
  terrainId: string;
  timeSec: number;
  bikeName: string;
  ghost?: GhostSample[];
}

export function encodeShareCode(payload: SharePayload): string {
  const compactGhost = payload.ghost
    ? payload.ghost.slice(0, 60).map((s) => [
        Math.round(s.t * 10),
        Math.round(s.d),
        Math.round(s.x * 10),
        Math.round(s.l * 100),
      ])
    : [];
  const raw = JSON.stringify({
    v: 1,
    n: payload.riderName.slice(0, 16),
    t: payload.terrainId,
    s: Math.round(payload.timeSec * 100) / 100,
    b: payload.bikeName.slice(0, 18),
    g: compactGhost,
  });
  if (typeof btoa === 'function') {
    return btoa(unescape(encodeURIComponent(raw)))
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');
  }
  return Buffer.from(raw, 'utf8').toString('base64url');
}

export function decodeShareCode(code: string): SharePayload | null {
  try {
    const cleaned = code.trim();
    if (!cleaned || cleaned.length > 4096) return null;
    let json = '';
    if (typeof atob === 'function') {
      const b64 = cleaned.replace(/-/g, '+').replace(/_/g, '/');
      const padded = b64 + '='.repeat((4 - (b64.length % 4)) % 4);
      json = decodeURIComponent(escape(atob(padded)));
    } else {
      json = Buffer.from(cleaned, 'base64url').toString('utf8');
    }
    const obj = JSON.parse(json) as {
      v?: number;
      n?: unknown;
      t?: unknown;
      s?: unknown;
      b?: unknown;
      g?: unknown;
    };
    if (obj.v !== 1 || typeof obj.t !== 'string' || typeof obj.s !== 'number' || !Number.isFinite(obj.s) || obj.s <= 0) {
      return null;
    }
    const ghost: GhostSample[] = Array.isArray(obj.g)
      ? obj.g
          .filter((row): row is number[] => Array.isArray(row) && row.length === 4 && row.every((n) => typeof n === 'number'))
          .map((row) => ({ t: row[0] / 10, d: row[1], x: row[2] / 10, l: row[3] / 100 }))
      : [];
    return {
      v: 1,
      riderName: typeof obj.n === 'string' && obj.n.trim() ? obj.n.trim().slice(0, 18) : 'Guest',
      terrainId: obj.t,
      timeSec: obj.s,
      bikeName: typeof obj.b === 'string' && obj.b.trim() ? obj.b.trim().slice(0, 20) : 'Horizon 650',
      ghost: ghost.length >= 2 ? ghost : undefined,
    };
  } catch {
    return null;
  }
}

export function pickRandomRivalOffset(
  baseLane: number,
  playerLane: number,
  personality: 'blocker' | 'slipstreamer' | 'balanced' | 'charger',
  distGap: number, // positive = rival ahead of player
  maxLane: number,
): number {
  let target = baseLane;
  if (personality === 'blocker' && distGap > 6 && distGap < 38) {
    // Gently shades toward player's lane to make overtakes tactical
    target = baseLane * 0.35 + playerLane * 0.65;
  } else if (personality === 'slipstreamer' && distGap < -4 && distGap > -32) {
    // Tucks behind player slightly when trailing
    target = playerLane;
  } else if (personality === 'charger' && distGap > -6 && distGap < 18) {
    // Steps aside cleanly to charge down the open line
    target = playerLane >= 0 ? -maxLane * 0.55 : maxLane * 0.55;
  }
  return Math.max(-maxLane, Math.min(maxLane, target));
}
