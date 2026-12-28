import { ChevronLeft, ChevronRight, Flame, Gauge, MapPin, Pause } from 'lucide-react';
import { VISOR_TINTS } from '../game/catalog';
import { formatTimeClock } from '../game/physics';
import { HudSnapshot, VisorTintId } from '../game/types';

interface HudOverlayProps {
  hud: HudSnapshot;
  visorTint: VisorTintId;
  onPause: () => void;
  onTouchInput: (key: 'left' | 'right' | 'nitro', active: boolean) => void;
}

/**
 * Ultra-clean active racing HUD.
 * All motorcycle gauges (Speed, Tach/Shift LEDs, Gear, Lean, Odometer, Nitro) now live
 * embedded directly inside the 3D bike's physical TFT cockpit screen.
 */
export function HudOverlay({ hud, visorTint, onPause, onTouchInput }: HudOverlayProps) {
  const progressPct =
    hud.targetDistanceMeters > 0
      ? Math.min(100, (hud.distanceMeters / hud.targetDistanceMeters) * 100)
      : 0;
  const visorCss = VISOR_TINTS.find((v) => v.id === visorTint)?.cssOverlay ?? '';

  const impactColor =
    hud.hazardHitKind === 'pothole'
      ? 'rgba(220, 72, 54, 0.34)'
      : hud.hazardHitKind === 'oil'
        ? 'rgba(176, 98, 224, 0.28)'
        : hud.hazardHitKind === 'puddle'
          ? 'rgba(72, 168, 220, 0.28)'
          : null;

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-4 sm:p-6">
      {/* Subtle transparent helmet visor tint (zero backdrop-filter) */}
      {visorCss && (
        <div
          className="pointer-events-none fixed inset-0"
          style={{
            background: `linear-gradient(180deg, ${visorCss} 0%, transparent 45%, transparent 82%, ${visorCss} 100%)`,
          }}
        />
      )}

      {/* Subtle atmospheric lightning flash in rain */}
      {(hud.lightningFlash ?? 0) > 0.05 && (
        <div
          className="pointer-events-none fixed inset-0 bg-[#e6f0ff]"
          style={{ opacity: Math.min(0.28, (hud.lightningFlash ?? 0) * 0.28) }}
        />
      )}

      {/* Subtle transient edge impact vignette on pothole/oil/puddle hit */}
      {impactColor && (
        <div
          className="pointer-events-none fixed inset-0 transition-opacity duration-200"
          style={{
            boxShadow: `inset 0 0 95px ${impactColor}`,
          }}
        />
      )}

      {/* Screen-reader / DOM telemetry mirror without floating HTML widgets covering the bike */}
      <div className="sr-only" aria-live="off">
        <span data-testid="hud-speed">{hud.speedKmh}</span>
        <span data-testid="hud-distance">{(hud.distanceMeters / 1000).toFixed(2)} km</span>
      </div>

      {/* Top Perimeter: Minimal angled race timing ribbon + transient cues */}
      <div className="flex items-start justify-between gap-4">
        <div className="flex flex-col items-start gap-2">
          {hud.mode !== 'endless' ? (
            <div className="race-skew hud-surface border-l-4 border-[#f2944a] px-5 py-2">
              <div className="race-unskew">
                {hud.mode === 'competitive' ? (
                  <div className="flex items-baseline gap-4">
                    <div>
                      <div className="font-display text-[9px] font-semibold uppercase tracking-[0.2em] text-[#9eb1bc]">
                        Position
                      </div>
                      <div className="font-display text-2xl font-bold leading-none text-[#f4c96b]">
                        {hud.position}
                        <span className="ml-0.5 text-xs text-[#c7d4dc]">/{hud.totalRacers}</span>
                      </div>
                    </div>
                    <div className="border-l border-white/15 pl-4">
                      <div className="font-display text-[9px] font-semibold uppercase tracking-[0.2em] text-[#9eb1bc]">
                        Race 0{hud.stageRound}
                      </div>
                      <div className="font-mono-tabular text-lg font-bold leading-none text-white">
                        {formatTimeClock(hud.elapsedSec)}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-baseline gap-4">
                    <div>
                      <div className="font-display text-[9px] font-semibold uppercase tracking-[0.2em] text-[#9eb1bc]">
                        Split
                      </div>
                      <div className="font-mono-tabular text-2xl font-bold leading-none text-white">
                        {formatTimeClock(hud.elapsedSec)}
                      </div>
                    </div>
                    <div className="border-l border-white/15 pl-4">
                      <div className="font-display text-[9px] font-semibold uppercase tracking-[0.2em] text-[#9eb1bc]">
                        Gold
                      </div>
                      <div className="font-mono-tabular text-lg font-bold leading-none text-[#f4c96b]">
                        {formatTimeClock(hud.timeLimitSec)}
                      </div>
                    </div>
                    {hud.ghostActive && typeof hud.ghostDeltaSec === 'number' && (
                      <div className="border-l border-white/15 pl-4">
                        <div className="font-display text-[9px] font-semibold uppercase tracking-[0.2em] text-[#9eb1bc]">
                          Ghost
                        </div>
                        <div
                          className={`font-mono-tabular text-lg font-bold leading-none ${
                            hud.ghostDeltaSec <= 0 ? 'text-[#52d6be]' : 'text-[#f2944a]'
                          }`}
                        >
                          {hud.ghostDeltaSec <= 0 ? '' : '+'}
                          {hud.ghostDeltaSec.toFixed(1)}s
                        </div>
                      </div>
                    )}
                  </div>
                )}
                <div className="mt-1.5 h-[3px] w-44 overflow-hidden bg-white/12">
                  <div
                    className="h-full bg-[#f2944a] transition-[width] duration-100"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
              </div>
            </div>
          ) : null}

          {/* Transient status strip: Tunnel / Slipstream / Cruise */}
          <div className="flex items-center gap-2">
            {hud.inTunnel && (
              <div className="race-chamfer-sm hud-surface border-l-2 border-[#f4c96b] px-3 py-1 font-display text-[10px] font-bold uppercase tracking-[0.18em] text-[#f4c96b]">
                Tunnel
              </div>
            )}
            {hud.mode === 'endless' && hud.cruiseControlActive && (
              <div className="race-chamfer-sm hud-surface flex items-center gap-1.5 border-l-2 border-[#52d6be] px-3 py-1 font-display text-[10px] font-bold uppercase tracking-[0.16em] text-[#52d6be]">
                <Gauge className="h-3 w-3" />
                <span>Cruise {hud.cruiseSpeedKmh ?? 0}</span>
              </div>
            )}
            {hud.slipstreamActive && (
              <div className="race-chamfer-sm hud-surface flex items-center gap-2 border-l-2 border-[#52d6be] px-3 py-1">
                <span className="font-display text-[10px] font-bold uppercase tracking-[0.18em] text-[#52d6be]">
                  Slipstream
                </span>
                <div className="h-1.5 w-14 overflow-hidden bg-white/15">
                  <div
                    className="h-full bg-[#52d6be] transition-[width] duration-75"
                    style={{ width: `${Math.round((hud.slipstreamRatio ?? 0) * 100)}%` }}
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right Perimeter: Transient Combo / Checkpoint toast + mobile pause */}
        <div className="flex flex-col items-end gap-2">
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onPause();
            }}
            tabIndex={-1}
            aria-label="Pause game"
            className="pointer-events-auto race-chamfer-sm hud-surface flex h-10 w-10 items-center justify-center text-white sm:hidden"
          >
            <Pause className="h-4 w-4" />
          </button>

          {hud.lastCheckpoint && hud.elapsedSec - hud.lastCheckpoint.timestamp < 3.0 && (
            <div className="race-chamfer-sm hud-surface border-r-2 border-[#52d6be] px-3.5 py-1.5 text-right">
              <div className="font-display text-[9px] font-bold uppercase tracking-[0.2em] text-[#9eb1bc]">
                Sector {hud.lastCheckpoint.sector}/{hud.lastCheckpoint.totalSectors}
              </div>
              <div className="flex items-baseline justify-end gap-2">
                <span className="font-mono-tabular text-xs font-bold text-white">
                  {formatTimeClock(hud.lastCheckpoint.timeSec)}
                </span>
                <span
                  className={`font-mono-tabular text-xs font-bold ${
                    hud.lastCheckpoint.deltaSec <= 0 ? 'text-[#52d6be]' : 'text-[#f2944a]'
                  }`}
                >
                  {hud.lastCheckpoint.deltaSec <= 0 ? '' : '+'}
                  {hud.lastCheckpoint.deltaSec.toFixed(1)}s
                </span>
              </div>
            </div>
          )}

          {hud.lastComboEvent && (
            <div
              key={hud.lastComboEvent.seq}
              className="race-chamfer-sm hud-surface border-r-2 border-[#f2944a] px-3.5 py-1.5 text-right"
            >
              <div className="font-display text-[10px] font-bold uppercase tracking-[0.18em] text-[#f2944a]">
                {hud.lastComboEvent.label}
                {hud.lastComboEvent.count > 1 ? ` ×${hud.lastComboEvent.count}` : ''}
              </div>
              {hud.lastComboEvent.bonusCredits > 0 && (
                <div className="font-mono-tabular text-[10px] font-semibold text-[#f4c96b]">
                  +{hud.lastComboEvent.bonusCredits} CR
                </div>
              )}
            </div>
          )}

          {hud.journalEvent && (
            <div
              key={hud.journalEvent.seq}
              className="race-chamfer-sm hud-surface flex items-center gap-2 border-r-2 border-[#52d6be] px-3.5 py-1.5 text-right"
            >
              <MapPin className="h-3.5 w-3.5 text-[#52d6be]" />
              <div>
                <div className="font-display text-[9px] font-bold uppercase tracking-[0.16em] text-[#52d6be]">
                  {hud.journalEvent.subtitle}
                </div>
                <div className="font-display text-[11px] font-bold uppercase tracking-wide text-white">
                  {hud.journalEvent.title}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Perimeter: Touch pads on small phones ONLY — desktop is pure 1st-person cockpit! */}
      <div className="flex items-end justify-between sm:hidden">
        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            aria-label="Steer left"
            onPointerDown={() => onTouchInput('left', true)}
            onPointerUp={() => onTouchInput('left', false)}
            onPointerLeave={() => onTouchInput('left', false)}
            onPointerCancel={() => onTouchInput('left', false)}
            className="race-chamfer-sm hud-surface flex h-12 w-12 items-center justify-center text-white active:bg-[#f2944a] active:text-[#0d1216]"
          >
            <ChevronLeft className="h-6 w-6" />
          </button>
          <button
            type="button"
            aria-label="Steer right"
            onPointerDown={() => onTouchInput('right', true)}
            onPointerUp={() => onTouchInput('right', false)}
            onPointerLeave={() => onTouchInput('right', false)}
            onPointerCancel={() => onTouchInput('right', false)}
            className="race-chamfer-sm hud-surface flex h-12 w-12 items-center justify-center text-white active:bg-[#f2944a] active:text-[#0d1216]"
          >
            <ChevronRight className="h-6 w-6" />
          </button>
        </div>

        <button
          type="button"
          aria-label="Activate nitro"
          onPointerDown={() => onTouchInput('nitro', true)}
          onPointerUp={() => onTouchInput('nitro', false)}
          onPointerLeave={() => onTouchInput('nitro', false)}
          onPointerCancel={() => onTouchInput('nitro', false)}
          className="pointer-events-auto race-chamfer-sm hud-surface flex h-12 w-12 items-center justify-center text-[#52d6be] active:bg-[#52d6be] active:text-[#091214]"
        >
          <Flame className="h-5 w-5" />
        </button>
      </div>
    </div>
  );
}
