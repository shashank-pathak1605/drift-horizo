import { BIKES, getDefaultColorsForBike, getDefaultUpgrades } from './catalog';
import { LeaderboardEntry, SaveData } from './types';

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
  for (const bike of BIKES) {
    bikeColors[bike.id] = getDefaultColorsForBike(bike);
    bikeUpgrades[bike.id] = getDefaultUpgrades();
  }
  return {
    credits: 650, // starter coins so players can customize & upgrade right away in modes 2 & 3
    riderName: 'Rider',
    selectedBikeId: BIKES[0].id,
    bikeColors,
    bikeUpgrades,
    unlockedBikes: ['horizon-650', 'meadow-500'],
    endlessLeaderboard: [...SEEDED_LEADERBOARD],
    timeTrialRecords: {},
    championshipPoints: 0,
    championshipWins: 0,
    muted: false,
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
    return {
      credits: typeof parsed.credits === 'number' ? parsed.credits : fallback.credits,
      riderName: typeof parsed.riderName === 'string' && parsed.riderName.trim() ? parsed.riderName.trim() : fallback.riderName,
      selectedBikeId: BIKES.some((b) => b.id === parsed.selectedBikeId)
        ? (parsed.selectedBikeId as string)
        : fallback.selectedBikeId,
      bikeColors: mergedColors,
      bikeUpgrades: mergedUpgrades,
      unlockedBikes: Array.isArray(parsed.unlockedBikes) && parsed.unlockedBikes.length > 0
        ? Array.from(new Set(['horizon-650', 'meadow-500', ...parsed.unlockedBikes]))
        : fallback.unlockedBikes,
      endlessLeaderboard: Array.isArray(parsed.endlessLeaderboard) && parsed.endlessLeaderboard.length > 0
        ? sortLeaderboard(parsed.endlessLeaderboard)
        : fallback.endlessLeaderboard,
      timeTrialRecords: parsed.timeTrialRecords ?? {},
      championshipPoints: typeof parsed.championshipPoints === 'number' ? parsed.championshipPoints : 0,
      championshipWins: typeof parsed.championshipWins === 'number' ? parsed.championshipWins : 0,
      muted: Boolean(parsed.muted),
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
