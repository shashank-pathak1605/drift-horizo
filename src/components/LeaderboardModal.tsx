import { useState } from 'react';
import { Trophy, X } from 'lucide-react';
import { getTerrain } from '../game/catalog';
import { formatDistanceKm, formatTimeClock } from '../game/physics';
import { SaveData } from '../game/types';

interface LeaderboardModalProps {
  saveData: SaveData;
  onUpdateRiderName: (name: string) => void;
  onClose: () => void;
}

export function LeaderboardModal({ saveData, onUpdateRiderName, onClose }: LeaderboardModalProps) {
  const [nameInput, setNameInput] = useState(saveData.riderName);
  const timeTrialList = Object.entries(saveData.timeTrialRecords);

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex items-center justify-center p-4">
      <div className="pointer-events-auto cozy-scroll hud-surface-warm max-h-[86vh] w-full max-w-[540px] overflow-y-auto rounded-2xl p-6">
        <div className="mb-4 flex items-start justify-between">
          <div>
            <h2 className="font-display text-2xl font-bold text-[#f5f0e6]">Records & Leaderboard</h2>
            <p className="text-xs text-[#b7b0a0]">
              Championship {saveData.championshipPoints} pts · {saveData.championshipWins} wins
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close records"
            className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/8 text-[#f5f0e6] hover:bg-white/15"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Rider Name */}
        <div className="mb-5 flex items-center gap-2">
          <label htmlFor="rider-name-input" className="text-xs text-[#c9c2b2] whitespace-nowrap">
            Rider name
          </label>
          <input
            id="rider-name-input"
            type="text"
            maxLength={20}
            value={nameInput}
            onChange={(e) => setNameInput(e.target.value)}
            onBlur={() => onUpdateRiderName(nameInput.trim() || 'Rider')}
            className="flex-1 rounded-lg border border-white/12 bg-white/6 px-3 py-1.5 text-sm text-[#f5f0e6]"
          />
          <button
            type="button"
            onClick={() => onUpdateRiderName(nameInput.trim() || 'Rider')}
            className="rounded-lg bg-white/10 px-3 py-1.5 text-xs font-medium text-[#f5f0e6] hover:bg-white/18"
          >
            Save
          </button>
        </div>

        {/* Endless Distance Leaderboard */}
        <div className="mb-5">
          <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-[#f5f0e6]">
            <Trophy className="h-4 w-4 text-[#f4d35e]" />
            <span>Endless High Scores</span>
          </div>
          <div className="divide-y divide-white/8 rounded-xl bg-white/4">
            {saveData.endlessLeaderboard.map((entry, idx) => (
              <div key={entry.id} className="flex items-center justify-between gap-3 px-4 py-2.5 text-xs">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="font-mono-tabular w-5 text-[#f4d35e]">{idx + 1}.</span>
                  <div className="min-w-0">
                    <div className="truncate font-semibold text-[#f5f0e6]">{entry.riderName}</div>
                    <div className="truncate text-[10px] text-[#b7b0a0]">
                      {entry.bikeName} · {entry.terrainsVisited} terrains · {entry.topSpeedKmh} km/h
                    </div>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="font-mono-tabular font-semibold text-[#f5f0e6]">
                    {formatDistanceKm(entry.distanceMeters)}
                  </div>
                  <div className="font-mono-tabular text-[10px] text-[#b7b0a0]">{entry.date}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Time Trial Bests */}
        <div>
          <h3 className="mb-2 text-sm font-semibold text-[#f5f0e6]">Time Trial Personal Bests</h3>
          {timeTrialList.length === 0 ? (
            <p className="rounded-xl bg-white/4 p-4 text-xs text-[#b7b0a0]">
              Complete a Time Trial run to record your best times and medals here.
            </p>
          ) : (
            <div className="divide-y divide-white/8 rounded-xl bg-white/4">
              {timeTrialList.map(([terrainId, rec]) => (
                <div key={terrainId} className="flex items-center justify-between px-4 py-2.5 text-xs">
                  <div>
                    <div className="font-semibold text-[#f5f0e6]">{getTerrain(terrainId).name}</div>
                    <div className="text-[10px] text-[#b7b0a0] capitalize">
                      {rec.medal} medal · {rec.bikeName}
                    </div>
                  </div>
                  <div className="font-mono-tabular font-semibold text-[#4ea892]">
                    {formatTimeClock(rec.bestTimeSec)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
