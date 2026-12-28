import { BIKES, getDefaultColorsForBike, getDefaultCustomization, getDefaultUpgrades } from './catalog';
import { GhostSample, LeaderboardEntry, SaveData } from './types';

const STORAGE_KEY = 'horizon_drift_save_v1';

export const SEEDED_LEADERBOARD: LeaderboardEntry[] = [
  {
    id: 'seed-1',
    riderName: 'Maya Chen',
    bikeId: 'solstice-1000',
    bikeName: 'Solstice 1000',
    distanceMeters: 18420,
    durationSec: 268,
    topSpeedKmh: 382,
    terrainsVisited: 11,
    date: '2026-12-18',
  },
  {
    id: 'seed-2',
    riderName: 'Liam Brooks',
    bikeId: 'velvet-750',
    bikeName: 'Velvet 750',
    distanceMeters: 13650,
    durationSec: 214,
    topSpeedKmh: 344,
    terrainsVisited: 9,
    date: '2026-12-20',
  },
  {
    id: 'seed-3',
    riderName: 'Hana Mori',
    bikeId: 'horizon-650',
    bikeName: 'Horizon 650',
    distanceMeters: 9840,
    durationSec: 162,
    topSpeedKmh: 318,
    terrainsVisited: 7,
    date: '2026-12-22',
  },
  {
    id: 'seed-4',
    riderName: 'Noah Patel',
    bikeId: 'meadow-500',
    bikeName: 'Meadow 500',
    distanceMeters: 6420,
    durationSec: 116,
    topSpeedKmh: 292,
    terrainsVisited: 5,
    date: '2026-12-24',
  },
];

export function createDefaultSaveData(): SaveData {
  const bikeColors: SaveData['bikeColors'] = {};
  const bikeUpgrades: SaveData['bikeUpgrades'] = {};
  const bikeCustom: SaveData['bikeCustom'] = {};
  for (const bike of BIKES) {
    bikeColors[bike.id] = getDefaultColorsForBike(bike);
    bikeUpgrades[bike.id] = getDefaultUpgrades();
    bikeCustom[bike.id] = getDefaultCustomization(bike);
  }
  return {
    credits: 650, // starter coins so players can customize & upgrade right away in modes 2 & 3
    riderName: 'Rider',
    selectedBikeId: BIKES[0].id,
    bikeColors,
    bikeUpgrades,
    bikeCustom,
    unlockedBikes: ['horizon-650', 'meadow-500'],
    endlessLeaderboard: [...SEEDED_LEADERBOARD],
    timeTrialRecords: {},
    timeTrialGhosts: {},
    championshipPoints: 0,
    championshipWins: 0,
    championshipSeasonTotals: {},
    discoveredTerrains: ['alpine-meadow'],
    discoveredRoads: ['smooth-asphalt'],
    discoveredLandmarks: [],
    routeStamps: [],
    muted: false,
    radioOn: false,
    radioStation: 'off',
    visorTint: 'clear',
    checkpointsEnabled: true,
  };
}

export function sortLeaderboard(entries: LeaderboardEntry[]): LeaderboardEntry[] {
  return [...entries].sort((a, b) => b.distanceMeters - a.distanceMeters).slice(0, 12);
}

export function loadSaveData(): SaveData {
  const fallback = createDefaultSaveData();
  if (typeof window === 'undefined' || !window.localStorage) {
    return fallback;
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    const mergedColors = { ...fallback.bikeColors, ...(parsed.bikeColors ?? {}) };
    const mergedUpgrades = { ...fallback.bikeUpgrades, ...(parsed.bikeUpgrades ?? {}) };
    const mergedCustom = { ...fallback.bikeCustom };
    if (parsed.bikeCustom && typeof parsed.bikeCustom === 'object') {
      for (const bike of BIKES) {
        const saved = parsed.bikeCustom[bike.id];
        if (saved && typeof saved === 'object') {
          mergedCustom[bike.id] = { ...fallback.bikeCustom[bike.id], ...saved };
        }
      }
    }
    return {
      credits: typeof parsed.credits === 'number' ? parsed.credits : fallback.credits,
      riderName: typeof parsed.riderName === 'string' && parsed.riderName.trim() ? parsed.riderName.trim() : fallback.riderName,
      selectedBikeId: BIKES.some((b) => b.id === parsed.selectedBikeId)
        ? (parsed.selectedBikeId as string)
        : fallback.selectedBikeId,
      bikeColors: mergedColors,
      bikeUpgrades: mergedUpgrades,
      bikeCustom: mergedCustom,
      unlockedBikes: Array.isArray(parsed.unlockedBikes) && parsed.unlockedBikes.length > 0
        ? Array.from(new Set(['horizon-650', 'meadow-500', ...parsed.unlockedBikes]))
        : fallback.unlockedBikes,
      endlessLeaderboard: Array.isArray(parsed.endlessLeaderboard) && parsed.endlessLeaderboard.length > 0
        ? sortLeaderboard(parsed.endlessLeaderboard)
        : fallback.endlessLeaderboard,
      timeTrialRecords: parsed.timeTrialRecords ?? {},
      timeTrialGhosts: parsed.timeTrialGhosts && typeof parsed.timeTrialGhosts === 'object' ? parsed.timeTrialGhosts : {},
      championshipPoints: typeof parsed.championshipPoints === 'number' ? parsed.championshipPoints : 0,
      championshipWins: typeof parsed.championshipWins === 'number' ? parsed.championshipWins : 0,
      championshipSeasonTotals:
        parsed.championshipSeasonTotals && typeof parsed.championshipSeasonTotals === 'object'
          ? parsed.championshipSeasonTotals
          : {},
      discoveredTerrains: Array.isArray(parsed.discoveredTerrains)
        ? Array.from(new Set(parsed.discoveredTerrains))
        : fallback.discoveredTerrains,
      discoveredRoads: Array.isArray(parsed.discoveredRoads)
        ? Array.from(new Set(parsed.discoveredRoads))
        : fallback.discoveredRoads,
      discoveredLandmarks: Array.isArray(parsed.discoveredLandmarks)
        ? Array.from(new Set(parsed.discoveredLandmarks))
        : [],
      routeStamps: Array.isArray(parsed.routeStamps)
        ? Array.from(new Set(parsed.routeStamps))
        : [],
      muted: Boolean(parsed.muted),
      radioOn: Boolean(parsed.radioOn),
      radioStation:
        parsed.radioStation === 'lofi-dusk' ||
        parsed.radioStation === 'synth-horizon' ||
        parsed.radioStation === 'acoustic-rain' ||
        parsed.radioStation === 'off'
          ? parsed.radioStation
          : parsed.radioOn
            ? 'lofi-dusk'
            : 'off',
      visorTint:
        parsed.visorTint === 'smoke' ||
        parsed.visorTint === 'amber' ||
        parsed.visorTint === 'iridium' ||
        parsed.visorTint === 'clear'
          ? parsed.visorTint
          : 'clear',
      checkpointsEnabled: typeof parsed.checkpointsEnabled === 'boolean' ? parsed.checkpointsEnabled : true,
    };
  } catch {
    return fallback;
  }
}

export function persistSaveData(data: SaveData): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function addLeaderboardScore(
  existing: LeaderboardEntry[],
  entry: Omit<LeaderboardEntry, 'id' | 'date'>,
): { entries: LeaderboardEntry[]; isNewBest: boolean } {
  const prevBest = existing.length > 0 ? Math.max(...existing.map((e) => e.distanceMeters)) : 0;
  const newEntry: LeaderboardEntry = {
    ...entry,
    id: `run-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    date: new Date().toISOString().slice(0, 10),
  };
  const entries = sortLeaderboard([...existing, newEntry]);
  return { entries, isNewBest: entry.distanceMeters > prevBest };
}

export function compressGhostSamples(samples: GhostSample[], maxSamples = 420): GhostSample[] {
  if (samples.length <= maxSamples) {
    return samples.map((s) => ({
      t: Math.round(s.t * 100) / 100,
      d: Math.round(s.d * 10) / 10,
      x: Math.round(s.x * 100) / 100,
      l: Math.round(s.l * 1000) / 1000,
    }));
  }
  const step = samples.length / maxSamples;
  const out: GhostSample[] = [];
  for (let i = 0; i < maxSamples; i++) {
    const s = samples[Math.min(samples.length - 1, Math.floor(i * step))];
    out.push({
      t: Math.round(s.t * 100) / 100,
      d: Math.round(s.d * 10) / 10,
      x: Math.round(s.x * 100) / 100,
      l: Math.round(s.l * 1000) / 1000,
    });
  }
  return out;
}
