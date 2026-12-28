import { useState } from 'react';
import { Check, Download, Share2, Trophy, X } from 'lucide-react';
import { getTerrain } from '../game/catalog';
import { decodeShareCode, encodeShareCode, SharePayload } from '../game/landmarks';
import { formatDistanceKm, formatTimeClock } from '../game/physics';
import { SaveData } from '../game/types';

interface LeaderboardModalProps {
  saveData: SaveData;
  onUpdateRiderName: (name: string) => void;
  onImportGhostCode: (payload: SharePayload) => void;
  onClose: () => void;
}

export function LeaderboardModal({
  saveData,
  onUpdateRiderName,
  onImportGhostCode,
  onClose,
}: LeaderboardModalProps) {
  const [nameInput, setNameInput] = useState(saveData.riderName);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [shareText, setShareText] = useState('');
  const [importInput, setImportInput] = useState('');
  const [importStatus, setImportStatus] = useState<{ ok: boolean; msg: string } | null>(null);
  const timeTrialList = Object.entries(saveData.timeTrialRecords);

  const handleShareRecord = (terrainId: string) => {
    const rec = saveData.timeTrialRecords[terrainId];
    if (!rec) return;
    const code = encodeShareCode({
      v: 1,
      riderName: saveData.riderName,
      terrainId,
      timeSec: rec.bestTimeSec,
      bikeName: rec.bikeName,
      ghost: saveData.timeTrialGhosts?.[terrainId],
    });
    setShareText(code);
    setCopiedId(terrainId);
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(code).catch(() => {});
    }
    window.setTimeout(() => setCopiedId((prev) => (prev === terrainId ? null : prev)), 2400);
  };

  const handleImport = () => {
    const decoded = decodeShareCode(importInput);
    if (!decoded) {
      setImportStatus({ ok: false, msg: 'Invalid record code. Paste a full Horizon Drift code.' });
      return;
    }
    onImportGhostCode(decoded);
    setImportInput('');
    setImportStatus({
      ok: true,
      msg: `Loaded ${decoded.riderName}'s ${formatTimeClock(decoded.timeSec)} on ${getTerrain(decoded.terrainId).name}.`,
    });
  };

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
          <label htmlFor="rider-name-input" className="whitespace-nowrap text-xs text-[#c9c2b2]">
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
                <div className="flex min-w-0 items-center gap-3">
                  <span className="font-mono-tabular w-5 text-[#f4d35e]">{idx + 1}.</span>
                  <div className="min-w-0">
                    <div className="truncate font-semibold text-[#f5f0e6]">{entry.riderName}</div>
                    <div className="truncate text-[10px] text-[#b7b0a0]">
                      {entry.bikeName} · {entry.terrainsVisited} terrains · {entry.topSpeedKmh} km/h
                    </div>
                  </div>
                </div>
                <div className="shrink-0 text-right">
                  <div className="font-mono-tabular font-semibold text-[#f5f0e6]">
                    {formatDistanceKm(entry.distanceMeters)}
                  </div>
                  <div className="font-mono-tabular text-[10px] text-[#b7b0a0]">{entry.date}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Time Trial Bests + Share Code */}
        <div className="mb-5">
          <h3 className="mb-2 text-sm font-semibold text-[#f5f0e6]">Time Trial Personal Bests</h3>
          {timeTrialList.length === 0 ? (
            <p className="rounded-xl bg-white/4 p-4 text-xs text-[#b7b0a0]">
              Complete a Time Trial run to record your best times and generate shareable ghost codes.
            </p>
          ) : (
            <div className="divide-y divide-white/8 rounded-xl bg-white/4">
              {timeTrialList.map(([terrainId, rec]) => (
                <div key={terrainId} className="flex items-center justify-between gap-3 px-4 py-2.5 text-xs">
                  <div>
                    <div className="font-semibold text-[#f5f0e6]">{getTerrain(terrainId).name}</div>
                    <div className="text-[10px] capitalize text-[#b7b0a0]">
                      {rec.medal} medal · {rec.bikeName}
                    </div>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <div className="font-mono-tabular font-semibold text-[#4ea892]">
                      {formatTimeClock(rec.bestTimeSec)}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleShareRecord(terrainId)}
                      title="Copy share code"
                      className="flex h-7 items-center gap-1 rounded-md border border-white/14 bg-white/6 px-2 text-[10px] font-medium text-[#dce7ed] hover:border-[#52d6be] hover:text-[#52d6be]"
                    >
                      {copiedId === terrainId ? <Check className="h-3 w-3 text-[#52d6be]" /> : <Share2 className="h-3 w-3" />}
                      <span>{copiedId === terrainId ? 'Copied' : 'Share'}</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
          {shareText && (
            <div className="mt-2 rounded-lg border border-[#52d6be]/35 bg-[#0b1318] p-2">
              <div className="mb-1 text-[10px] text-[#52d6be]">Shareable Record Code</div>
              <input
                type="text"
                readOnly
                value={shareText}
                onFocus={(e) => e.currentTarget.select()}
                className="font-mono-tabular w-full bg-transparent text-[10px] text-[#e5eef2] outline-none"
              />
            </div>
          )}
        </div>

        {/* Import Friend Ghost Code */}
        <div className="rounded-xl border border-white/10 bg-white/4 p-3.5">
          <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-[#f5f0e6]">
            <Download className="h-3.5 w-3.5 text-[#f2944a]" />
            <span>Import Rival Ghost Code</span>
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              placeholder="Paste Horizon Drift record code..."
              value={importInput}
              onChange={(e) => setImportInput(e.target.value)}
              className="flex-1 rounded-lg border border-white/12 bg-white/6 px-3 py-1.5 text-xs text-[#f5f0e6] placeholder:text-[#7e8d96]"
            />
            <button
              type="button"
              onClick={handleImport}
              className="rounded-lg bg-[#f2944a] px-3 py-1.5 font-display text-[10px] font-bold uppercase tracking-wider text-[#0b1014] hover:brightness-110"
            >
              Load
            </button>
          </div>
          {importStatus && (
            <div className={`mt-1.5 text-[10px] ${importStatus.ok ? 'text-[#52d6be]' : 'text-[#f2944a]'}`}>
              {importStatus.msg}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
