import { Maximize2, Minimize2, Volume2, VolumeX } from 'lucide-react';
import { UiSoundKind } from '../game/audio';
import { getRoad, getSeason, getTerrain, getWeather } from '../game/catalog';
import { formatDistanceKm, formatTimeClock } from '../game/physics';
import { HudSnapshot } from '../game/types';

interface PauseModalProps {
  hud: HudSnapshot;
  muted: boolean;
  isFullscreen: boolean;
  onToggleMute: () => void;
  onToggleFullscreen: () => void;
  onResume: () => void;
  onRestart: () => void;
  onSaveEndless?: () => void;
  onReturnTitle: () => void;
  onUiSound?: (kind: UiSoundKind) => void;
}

export function PauseModal({
  hud,
  muted,
  isFullscreen,
  onToggleMute,
  onToggleFullscreen,
  onResume,
  onRestart,
  onSaveEndless,
  onReturnTitle,
  onUiSound,
}: PauseModalProps) {
  const terrain = getTerrain(hud.world.terrainId);
  const road = getRoad(hud.world.roadId);
  const season = getSeason(hud.world.seasonId);
  const weather = getWeather(hud.world.weatherId);

  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center bg-black/52 p-4">
      <div className="hud-surface-warm w-full max-w-[390px] rounded-2xl p-6 text-center">
        <h2 className="font-display mb-1 text-2xl font-bold text-[#f5f0e6]">Paused</h2>
        <p className="mb-4 text-xs text-[#b7b0a0]">
          {terrain.name} · {road.name} · {season.name} · {weather.name}
        </p>

        {/* Settings Row inside Pause Menu */}
        <div className="mb-4 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onToggleMute}
            className="flex items-center justify-center gap-2 rounded-xl bg-white/8 px-3 py-2.5 text-xs font-medium text-[#f5f0e6] transition hover:bg-white/14"
          >
            {muted ? <VolumeX className="h-4 w-4 text-[#e07a3f]" /> : <Volume2 className="h-4 w-4 text-[#4ea892]" />}
            <span>{muted ? 'Audio Off' : 'Audio On'}</span>
          </button>
          <button
            type="button"
            onClick={onToggleFullscreen}
            className="flex items-center justify-center gap-2 rounded-xl bg-white/8 px-3 py-2.5 text-xs font-medium text-[#f5f0e6] transition hover:bg-white/14"
          >
            {isFullscreen ? <Minimize2 className="h-4 w-4 text-[#e07a3f]" /> : <Maximize2 className="h-4 w-4 text-[#4ea892]" />}
            <span>{isFullscreen ? 'Exit Full' : 'Fullscreen'}</span>
          </button>
        </div>

        <div className="space-y-2.5">
          <button
            type="button"
            onMouseEnter={() => onUiSound?.('hover')}
            onClick={() => {
              onUiSound?.('confirm');
              onResume();
            }}
            className="launch-btn w-full bg-[#f4efe6] py-2.5 text-sm font-extrabold uppercase tracking-wider text-[#101615] transition hover:bg-white"
          >
            Resume
          </button>
          {onSaveEndless && (
            <button
              type="button"
              onMouseEnter={() => onUiSound?.('hover')}
              onClick={() => {
                onUiSound?.('confirm');
                onSaveEndless();
              }}
              className="w-full rounded-md bg-[#4ea892] py-2.5 text-sm font-bold text-[#0f1615] transition hover:brightness-110"
            >
              Save Ride to Leaderboard
            </button>
          )}
          <button
            type="button"
            onMouseEnter={() => onUiSound?.('hover')}
            onClick={() => {
              onUiSound?.('start');
              onRestart();
            }}
            className="w-full rounded-md bg-white/10 py-2.5 text-sm font-semibold text-[#f4efe6] transition hover:bg-white/16"
          >
            Restart
          </button>
          <button
            type="button"
            onMouseEnter={() => onUiSound?.('hover')}
            onClick={() => {
              onUiSound?.('back');
              onReturnTitle();
            }}
            className="w-full rounded-md bg-transparent py-2 text-xs font-semibold uppercase tracking-wider text-[#a8a397] transition hover:text-[#f4efe6]"
          >
            Return to Title
          </button>
        </div>

        <div className="mt-4 border-t border-white/10 pt-3 text-[11px] text-[#a6a092]">
          A / D or ← / → Steer · Space Nitro · Esc Resume
        </div>
      </div>
    </div>
  );
}

interface FinishModalProps {
  hud: HudSnapshot;
  onNextOrRetry: () => void;
  onReturnTitle: () => void;
  onUiSound?: (kind: UiSoundKind) => void;
}

export function FinishModal({ hud, onNextOrRetry, onReturnTitle, onUiSound }: FinishModalProps) {
  const res = hud.finishResult;
  if (!res) return null;

  const isComp = hud.mode === 'competitive';
  const hasNextStage = isComp && hud.stageRound < hud.totalRounds;

  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center bg-black/48 p-4">
      <div className="hud-surface-warm w-full max-w-[440px] rounded-2xl p-6">
        <div className="mb-4 text-center">
          <div className="text-xs font-medium uppercase tracking-wider text-[#e07a3f]">
            {isComp ? `Championship Race ${hud.stageRound}` : 'Time Trial Complete'}
          </div>
          <h2 className="font-display mt-1 text-3xl font-bold text-[#f5f0e6]">
            {isComp
              ? res.position === 1
                ? 'First Place!'
                : `Finished ${res.position}${res.position === 2 ? 'nd' : res.position === 3 ? 'rd' : 'th'}`
              : res.medal && res.medal !== 'none'
                ? `${res.medal.charAt(0).toUpperCase() + res.medal.slice(1)} Medal!`
                : 'Course Complete'}
          </h2>
          {res.isNewBest && !isComp && (
            <div className="mt-1 text-xs font-medium text-[#f4d35e]">New Personal Best</div>
          )}
        </div>

        <div className="mb-4 grid grid-cols-3 gap-2 rounded-xl bg-white/5 p-3 text-center">
          <div>
            <div className="text-[10px] uppercase tracking-wider text-[#b7b0a0]">Time</div>
            <div className="font-mono-tabular text-base font-bold text-[#f5f0e6]">{formatTimeClock(res.timeSec)}</div>
          </div>
          <div>
            <div className="text-[10px] uppercase tracking-wider text-[#b7b0a0]">Top Speed</div>
            <div className="font-mono-tabular text-base font-bold text-[#4ea892]">{res.topSpeedKmh} km/h</div>
          </div>
          <div>
            <div className="text-[10px] uppercase tracking-wider text-[#b7b0a0]">Reward</div>
            <div className="font-mono-tabular text-base font-bold text-[#f4d35e]">+{res.rewardCredits} cr</div>
          </div>
        </div>

        {isComp && (
          <div className="mb-5 divide-y divide-white/8 rounded-xl bg-white/4">
            {hud.standings.slice(0, 6).map((s) => (
              <div
                key={s.id}
                className={`flex items-center justify-between px-3.5 py-2 text-xs ${
                  s.isPlayer ? 'bg-[#e07a3f]/15 font-semibold text-[#f5f0e6]' : 'text-[#c9c2b2]'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <span className="font-mono-tabular w-4 text-[#f4d35e]">{s.position}.</span>
                  <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: s.color }} />
                  <span>{s.name}</span>
                </div>
                <div className="font-mono-tabular">
                  {s.finishTimeSec !== null ? formatTimeClock(s.finishTimeSec) : formatDistanceKm(s.distance)}
                  <span className="ml-2 text-[#4ea892]">+{s.points}pt</span>
                </div>
              </div>
            ))}
          </div>
        )}

        {!isComp && res.targetGoldSec && (
          <div className="mb-5 flex items-center justify-around rounded-xl bg-white/4 py-2.5 text-xs text-[#c9c2b2]">
            <span>Gold <strong className="font-mono-tabular text-[#f4d35e]">{formatTimeClock(res.targetGoldSec)}</strong></span>
            <span>Silver <strong className="font-mono-tabular text-[#dce2e6]">{formatTimeClock(res.targetSilverSec ?? 0)}</strong></span>
            <span>Bronze <strong className="font-mono-tabular text-[#cf8b57]">{formatTimeClock(res.targetBronzeSec ?? 0)}</strong></span>
          </div>
        )}

        <div className="flex gap-2.5">
          <button
            type="button"
            data-start="true"
            onMouseEnter={() => onUiSound?.('hover')}
            onClick={() => {
              onUiSound?.('start');
              onNextOrRetry();
            }}
            className="launch-btn flex-1 bg-[#f4efe6] py-3 text-sm font-extrabold uppercase tracking-wider text-[#101615] transition hover:bg-white"
          >
            {hasNextStage ? `Next Race (${hud.stageRound + 1}/${hud.totalRounds})` : 'Ride Again'}
          </button>
          <button
            type="button"
            onMouseEnter={() => onUiSound?.('hover')}
            onClick={() => {
              onUiSound?.('back');
              onReturnTitle();
            }}
            className="rounded-md bg-white/10 px-5 py-3 text-sm font-semibold text-[#f4efe6] transition hover:bg-white/18"
          >
            Title
          </button>
        </div>
      </div>
    </div>
  );
}
