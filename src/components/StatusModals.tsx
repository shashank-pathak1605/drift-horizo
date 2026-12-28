import { Camera, Flag, Gauge, Maximize2, Minimize2, Radio, Volume2, VolumeX } from 'lucide-react';
import { UiSoundKind } from '../game/audio';
import { RADIO_STATIONS, VISOR_TINTS, getRoad, getSeason, getTerrain, getWeather } from '../game/catalog';
import { formatDistanceKm, formatTimeClock } from '../game/physics';
import { HudSnapshot, RadioStationId, VisorTintId } from '../game/types';

interface PauseModalProps {
  hud: HudSnapshot;
  muted: boolean;
  radioStation: RadioStationId;
  visorTint: VisorTintId;
  checkpointsEnabled: boolean;
  isFullscreen: boolean;
  onToggleMute: () => void;
  onSelectRadioStation: (station: RadioStationId) => void;
  onSelectVisorTint: (tint: VisorTintId) => void;
  onToggleCruiseControl?: () => void;
  onToggleCheckpoints: () => void;
  onToggleFullscreen: () => void;
  onEnterPhotoMode: () => void;
  onResume: () => void;
  onRestart: () => void;
  onSaveEndless?: () => void;
  onReturnTitle: () => void;
  onUiSound: (kind: UiSoundKind) => void;
}

export function PauseModal({
  hud,
  muted,
  radioStation,
  visorTint,
  checkpointsEnabled,
  isFullscreen,
  onToggleMute,
  onSelectRadioStation,
  onSelectVisorTint,
  onToggleCruiseControl,
  onToggleCheckpoints,
  onToggleFullscreen,
  onEnterPhotoMode,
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
    <div className="fixed inset-0 z-20 flex items-center justify-center bg-[#06090c]/68 p-4">
      <div className="race-chamfer hud-surface-warm w-full max-w-[400px] overflow-hidden">
        <div className="race-header-bar px-6 py-4 text-left">
          <div className="font-display text-[10px] font-bold uppercase tracking-[0.24em] text-[#f2944a]">
            Session Paused
          </div>
          <h2 className="font-display mt-0.5 text-3xl font-bold uppercase italic tracking-tight text-white">
            Pause Menu
          </h2>
          <p className="mt-1 text-[11px] text-[#9fb1bc]">
            {terrain.name} · {road.name} · {season.name} · {weather.name}
          </p>
        </div>

        <div className="p-6">
          <div className="mb-3 grid grid-cols-2 gap-2">
            <button
              type="button"
              onMouseEnter={() => onUiSound('hover')}
              onClick={() => {
                onUiSound('click');
                onToggleMute();
              }}
              className="race-chamfer-sm flex items-center justify-center gap-1.5 border border-white/14 bg-white/6 px-2.5 py-2 font-display text-[11px] font-semibold uppercase tracking-[0.1em] text-white transition hover:border-[#f2944a]/70"
            >
              {muted ? <VolumeX className="h-3.5 w-3.5 text-[#f2944a]" /> : <Volume2 className="h-3.5 w-3.5 text-[#52d6be]" />}
              <span>{muted ? 'Muted' : 'Audio'}</span>
            </button>
            <button
              type="button"
              onMouseEnter={() => onUiSound('hover')}
              onClick={() => {
                onUiSound('click');
                onToggleFullscreen();
              }}
              className="race-chamfer-sm flex items-center justify-center gap-1.5 border border-white/14 bg-white/6 px-2.5 py-2 font-display text-[11px] font-semibold uppercase tracking-[0.1em] text-white transition hover:border-[#52d6be]/70"
            >
              {isFullscreen ? <Minimize2 className="h-3.5 w-3.5 text-[#f2944a]" /> : <Maximize2 className="h-3.5 w-3.5 text-[#52d6be]" />}
              <span>{isFullscreen ? 'Exit Full' : 'Fullscreen'}</span>
            </button>
            {hud.mode === 'endless' && onToggleCruiseControl && (
              <button
                type="button"
                onMouseEnter={() => onUiSound('hover')}
                onClick={() => {
                  onUiSound('select');
                  onToggleCruiseControl();
                }}
                className={`race-chamfer-sm col-span-2 flex items-center justify-center gap-1.5 border px-2.5 py-2 font-display text-[11px] font-semibold uppercase tracking-[0.1em] transition ${
                  hud.cruiseControlActive
                    ? 'border-[#52d6be]/70 bg-[#52d6be]/18 text-[#52d6be]'
                    : 'border-white/14 bg-white/6 text-[#cfdbe2] hover:border-[#52d6be]/70'
                }`}
              >
                <Gauge className="h-3.5 w-3.5" />
                <span>{hud.cruiseControlActive ? `Cruise Lock · ${hud.cruiseSpeedKmh ?? 0} km/h` : 'Cruise Control (C)'}</span>
              </button>
            )}
            {hud.mode !== 'endless' && (
              <button
                type="button"
                onMouseEnter={() => onUiSound('hover')}
                onClick={() => {
                  onUiSound('click');
                  onToggleCheckpoints();
                }}
                className={`race-chamfer-sm col-span-2 flex items-center justify-center gap-1.5 border px-2.5 py-2 font-display text-[11px] font-semibold uppercase tracking-[0.1em] transition ${
                  checkpointsEnabled
                    ? 'border-[#f4c96b]/60 bg-[#f4c96b]/14 text-[#f4c96b]'
                    : 'border-white/14 bg-white/6 text-[#b7c6ce] hover:border-white/30'
                }`}
              >
                <Flag className="h-3.5 w-3.5" />
                <span>{checkpointsEnabled ? 'Sector Splits On' : 'Sector Splits Off'}</span>
              </button>
            )}
          </div>

          {/* Radio Station Selector */}
          <div className="mb-3">
            <div className="mb-1 flex items-center gap-1.5 font-display text-[10px] font-bold uppercase tracking-[0.16em] text-[#9eb1bc]">
              <Radio className="h-3 w-3 text-[#52d6be]" />
              <span>Radio Station</span>
            </div>
            <div className="grid grid-cols-4 gap-1">
              {RADIO_STATIONS.map((st) => {
                const active = radioStation === st.id;
                return (
                  <button
                    key={st.id}
                    type="button"
                    onMouseEnter={() => onUiSound('hover')}
                    onClick={() => {
                      onUiSound('select');
                      onSelectRadioStation(st.id);
                    }}
                    className={`border py-1.5 font-display text-[9px] font-bold uppercase tracking-wider transition ${
                      active
                        ? 'border-[#52d6be] bg-[#52d6be]/20 text-[#52d6be]'
                        : 'border-white/12 bg-white/4 text-[#b7c6ce] hover:border-white/30'
                    }`}
                  >
                    {st.shortLabel}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Helmet Visor Tint Selector */}
          <div className="mb-4">
            <div className="mb-1 font-display text-[10px] font-bold uppercase tracking-[0.16em] text-[#9eb1bc]">
              Helmet Visor Tint
            </div>
            <div className="grid grid-cols-4 gap-1">
              {VISOR_TINTS.map((v) => {
                const active = visorTint === v.id;
                return (
                  <button
                    key={v.id}
                    type="button"
                    onMouseEnter={() => onUiSound('hover')}
                    onClick={() => {
                      onUiSound('select');
                      onSelectVisorTint(v.id);
                    }}
                    className={`border py-1.5 font-display text-[9px] font-bold uppercase tracking-wider transition ${
                      active
                        ? 'border-[#f2944a] bg-[#f2944a]/20 text-[#f2944a]'
                        : 'border-white/12 bg-white/4 text-[#b7c6ce] hover:border-white/30'
                    }`}
                  >
                    {v.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2.5">
            <button
              type="button"
              onMouseEnter={() => onUiSound('hover')}
              onClick={() => {
                onUiSound('select');
                onResume();
              }}
              className="race-skew race-cta flex w-full items-center justify-center py-2.5 text-[#0b1014] transition active:scale-[0.98]"
            >
              <span className="race-unskew font-display text-sm font-bold uppercase tracking-[0.18em]">
                Resume Ride
              </span>
            </button>
            <button
              type="button"
              onMouseEnter={() => onUiSound('hover')}
              onClick={() => {
                onUiSound('tab');
                onEnterPhotoMode();
              }}
              className="race-chamfer-sm flex w-full items-center justify-center gap-2 border border-[#f2944a]/60 bg-[#f2944a]/14 py-2.5 font-display text-xs font-bold uppercase tracking-[0.16em] text-[#f2944a] transition hover:bg-[#f2944a]/24"
            >
              <Camera className="h-4 w-4" />
              <span>Photo Mode</span>
            </button>
            {onSaveEndless && (
              <button
                type="button"
                onMouseEnter={() => onUiSound('hover')}
                onClick={() => {
                  onUiSound('upgrade');
                  onSaveEndless();
                }}
                className="race-chamfer-sm w-full bg-[#52d6be] py-2.5 font-display text-xs font-bold uppercase tracking-[0.14em] text-[#091214] transition hover:brightness-110"
              >
                Save Ride to Leaderboard
              </button>
            )}
            <button
              type="button"
              onMouseEnter={() => onUiSound('hover')}
              onClick={() => {
                onUiSound('start');
                onRestart();
              }}
              className="race-chamfer-sm w-full border border-white/15 bg-white/8 py-2.5 font-display text-xs font-semibold uppercase tracking-[0.14em] text-white transition hover:bg-white/14"
            >
              Restart
            </button>
            <button
              type="button"
              onMouseEnter={() => onUiSound('hover')}
              onClick={() => {
                onUiSound('back');
                onReturnTitle();
              }}
              className="w-full py-2 font-display text-xs font-semibold uppercase tracking-[0.16em] text-[#9fb1bc] transition hover:text-white"
            >
              Return to Title
            </button>
          </div>

          <div className="mt-4 border-t border-white/10 pt-3 text-center text-[10px] font-medium uppercase tracking-[0.1em] text-[#8fa1ac]">
            A / D Steer · Space Nitro · Esc Resume
          </div>
        </div>
      </div>
    </div>
  );
}

interface FinishModalProps {
  hud: HudSnapshot;
  seasonTotals?: Record<string, number>;
  onNextOrRetry: () => void;
  onReturnTitle: () => void;
  onUiSound: (kind: UiSoundKind) => void;
}

export function FinishModal({ hud, seasonTotals, onNextOrRetry, onReturnTitle, onUiSound }: FinishModalProps) {
  const res = hud.finishResult;
  if (!res) return null;

  const isComp = hud.mode === 'competitive';
  const hasNextStage = isComp && hud.stageRound < hud.totalRounds;
  const podiumOrder = [hud.standings[1], hud.standings[0], hud.standings[2]].filter(Boolean);
  const seriesRows = seasonTotals
    ? Object.entries(seasonTotals)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 6)
    : [];

  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center bg-[#06090c]/66 p-4">
      <div className="race-chamfer hud-surface-warm w-full max-w-[460px] overflow-hidden">
        <div className="race-header-bar px-6 py-5 text-center">
          <div className="font-display text-[11px] font-bold uppercase tracking-[0.24em] text-[#f2944a]">
            {isComp ? `Championship Race 0${hud.stageRound}` : 'Time Trial Complete'}
          </div>
          <h2 className="font-display mt-1 text-4xl font-bold uppercase italic text-white">
            {isComp
              ? res.position === 1
                ? 'Victory'
                : `P${res.position} Finish`
              : res.medal && res.medal !== 'none'
                ? `${res.medal} Medal`
                : 'Complete'}
          </h2>
          {res.isNewBest && !isComp && (
            <div className="mt-1 font-display text-xs font-bold uppercase tracking-[0.18em] text-[#f4c96b]">
              New Personal Best
            </div>
          )}
        </div>

        <div className="p-6">
          <div className="mb-4 grid grid-cols-3 gap-2 border border-white/10 bg-white/4 p-3 text-center">
            <div>
              <div className="font-display text-[10px] uppercase tracking-[0.18em] text-[#9fb1bc]">Time</div>
              <div className="font-mono-tabular text-base font-bold text-white">{formatTimeClock(res.timeSec)}</div>
            </div>
            <div className="border-x border-white/10">
              <div className="font-display text-[10px] uppercase tracking-[0.18em] text-[#9fb1bc]">Top Speed</div>
              <div className="font-mono-tabular text-base font-bold text-[#52d6be]">{res.topSpeedKmh} km/h</div>
            </div>
            <div>
              <div className="font-display text-[10px] uppercase tracking-[0.18em] text-[#9fb1bc]">Reward</div>
              <div className="font-mono-tabular text-base font-bold text-[#f4c96b]">+{res.rewardCredits} CR</div>
            </div>
          </div>

          {((res.comboBonusCredits ?? 0) > 0 || (res.nearMissTotal ?? 0) > 0 || res.cleanRun || res.ghostSaved) && (
            <div className="mb-4 flex flex-wrap items-center justify-center gap-2 text-[10px] font-display font-bold uppercase tracking-[0.14em]">
              {(res.nearMissTotal ?? 0) > 0 && (
                <span className="race-chamfer-sm border border-[#f2944a]/45 bg-[#f2944a]/14 px-2.5 py-1 text-[#f2944a]">
                  Near Misses · {res.nearMissTotal}
                </span>
              )}
              {res.cleanRun && (
                <span className="race-chamfer-sm border border-[#52d6be]/45 bg-[#52d6be]/14 px-2.5 py-1 text-[#52d6be]">
                  Clean Run Bonus
                </span>
              )}
              {(res.comboBonusCredits ?? 0) > 0 && (
                <span className="race-chamfer-sm border border-[#f4c96b]/45 bg-[#f4c96b]/14 px-2.5 py-1 text-[#f4c96b]">
                  +{res.comboBonusCredits} CR Bonus
                </span>
              )}
              {res.ghostSaved && (
                <span className="race-chamfer-sm border border-[#52d6be]/50 bg-[#52d6be]/18 px-2.5 py-1 text-[#d7faf3]">
                  New PB Ghost Saved
                </span>
              )}
            </div>
          )}

          {isComp && (
            <div className="mb-5 space-y-3">
              {/* Podium Pedestal */}
              {podiumOrder.length >= 3 && (
                <div className="grid grid-cols-3 items-end gap-2 px-2 pt-2">
                  {podiumOrder.map((p) => {
                    const height = p.position === 1 ? 'h-16' : p.position === 2 ? 'h-11' : 'h-8';
                    const accent = p.position === 1 ? '#f4c96b' : p.position === 2 ? '#d8e3ea' : '#d1905c';
                    return (
                      <div key={p.id} className="flex flex-col items-center text-center">
                        <div className="mb-1 max-w-full truncate text-[10px] font-semibold text-white">
                          {p.name}
                        </div>
                        <div
                          className={`flex w-full ${height} items-center justify-center rounded-t-md border-t-2 bg-white/6 font-display text-sm font-bold`}
                          style={{ borderColor: accent, color: accent }}
                        >
                          P{p.position}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="divide-y divide-white/8 border border-white/10 bg-white/3">
                {hud.standings.slice(0, 6).map((s) => (
                  <div
                    key={s.id}
                    className={`flex items-center justify-between px-3.5 py-2 text-xs ${
                      s.isPlayer ? 'bg-[#f2944a]/16 font-semibold text-white' : 'text-[#c4d1d9]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="font-mono-tabular w-5 font-bold text-[#f4c96b]">P{s.position}</span>
                      <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: s.color }} />
                      <span>{s.name}</span>
                    </div>
                    <div className="font-mono-tabular">
                      {s.finishTimeSec !== null ? formatTimeClock(s.finishTimeSec) : formatDistanceKm(s.distance)}
                      <span className="ml-2 text-[#52d6be]">+{s.points}PT</span>
                    </div>
                  </div>
                ))}
              </div>

              {seriesRows.length > 0 && (
                <div className="rounded-lg border border-white/10 bg-white/4 px-3 py-2">
                  <div className="mb-1 font-display text-[9px] font-bold uppercase tracking-[0.18em] text-[#52d6be]">
                    Championship Series Standings
                  </div>
                  <div className="grid grid-cols-2 gap-x-4 gap-y-0.5 text-[10px]">
                    {seriesRows.map(([name, pts], idx) => (
                      <div key={name} className="flex items-center justify-between text-[#d0dce3]">
                        <span className="truncate">{idx + 1}. {name}</span>
                        <span className="font-mono-tabular font-semibold text-[#f4c96b]">{pts} PT</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {!isComp && res.targetGoldSec && (
            <div className="mb-5 flex items-center justify-around border border-white/10 bg-white/4 py-2.5 font-display text-xs uppercase tracking-wider text-[#b7c6ce]">
              <span>Gold <strong className="font-mono-tabular text-[#f4c96b]">{formatTimeClock(res.targetGoldSec)}</strong></span>
              <span>Silver <strong className="font-mono-tabular text-[#dce6ec]">{formatTimeClock(res.targetSilverSec ?? 0)}</strong></span>
              <span>Bronze <strong className="font-mono-tabular text-[#d1905c]">{formatTimeClock(res.targetBronzeSec ?? 0)}</strong></span>
            </div>
          )}

          <div className="flex gap-3">
            <button
              type="button"
              data-start="true"
              onMouseEnter={() => onUiSound('hover')}
              onClick={() => {
                onUiSound('start');
                onNextOrRetry();
              }}
              className="race-skew race-cta flex flex-1 items-center justify-center py-3 text-[#0b1014]"
            >
              <span className="race-unskew font-display text-sm font-bold uppercase tracking-[0.16em]">
                {hasNextStage ? `Next Race (${hud.stageRound + 1}/${hud.totalRounds})` : 'Ride Again'}
              </span>
            </button>
            <button
              type="button"
              onMouseEnter={() => onUiSound('hover')}
              onClick={() => {
                onUiSound('back');
                onReturnTitle();
              }}
              className="race-chamfer-sm border border-white/16 bg-white/8 px-5 py-3 font-display text-xs font-semibold uppercase tracking-[0.14em] text-white transition hover:bg-white/16"
            >
              Title
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
