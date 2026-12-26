import { ChevronLeft, ChevronRight, Flame, Pause } from 'lucide-react';
import { formatTimeClock } from '../game/physics';
import { HudSnapshot } from '../game/types';

interface HudOverlayProps {
  hud: HudSnapshot;
  onPause: () => void;
  onTouchInput: (key: 'left' | 'right' | 'nitro', active: boolean) => void;
}

/** Mechanical Analog Speedometer Dial */
function SpeedometerGauge({
  speedKmh,
  nightFactor,
  hazardHitKind,
}: {
  speedKmh: number;
  nightFactor: number;
  hazardHitKind?: 'pothole' | 'oil' | 'puddle' | null;
}) {
  const maxDial = 400;
  const clamped = Math.max(0, Math.min(maxDial, speedKmh));
  // Sweep from -130 deg to +130 deg (260 deg total)
  const angleDeg = -130 + (clamped / maxDial) * 260;
  const ticks = [0, 50, 100, 150, 200, 250, 300, 350, 400];
  const glowOpacity = 0.14 + nightFactor * 0.45;
  const ringColor =
    hazardHitKind === 'pothole'
      ? '#d94c3e'
      : hazardHitKind === 'oil'
        ? '#c77dff'
        : hazardHitKind === 'puddle'
          ? '#4ea8de'
          : null;

  return (
    <div
      className="relative flex h-[96px] w-[96px] items-center justify-center rounded-full border-2 shadow-[0_10px_28px_rgba(0,0,0,0.58)] transition-colors duration-150 sm:h-[108px] sm:w-[108px]"
      style={{
        borderColor: ringColor ?? 'rgba(168,139,90,0.75)',
        boxShadow: ringColor ? `0 0 22px ${ringColor}88, 0 10px 28px rgba(0,0,0,0.58)` : undefined,
        background: 'radial-gradient(circle at 50% 42%, #232b28 0%, #141917 72%, #0e1210 100%)',
      }}
      aria-label={`Speedometer ${speedKmh} kilometers per hour`}
    >
      {/* Night instrument backlight ring */}
      <div
        className="pointer-events-none absolute inset-1.5 rounded-full border border-[#f5c77e]/40"
        style={{ opacity: glowOpacity }}
      />
      <svg viewBox="0 0 120 120" className="h-full w-full">
        {/* Outer redline arc */}
        <path
          d="M 88 26 A 46 46 0 0 1 99 84"
          fill="none"
          stroke="#d9534f"
          strokeWidth="4"
          strokeLinecap="round"
          opacity="0.72"
        />
        {/* Dial ticks & numerals */}
        {ticks.map((val) => {
          const a = ((-130 + (val / maxDial) * 260 - 90) * Math.PI) / 180;
          const x1 = 60 + Math.cos(a) * 44;
          const y1 = 60 + Math.sin(a) * 44;
          const x2 = 60 + Math.cos(a) * 51;
          const y2 = 60 + Math.sin(a) * 51;
          const tx = 60 + Math.cos(a) * 34;
          const ty = 60 + Math.sin(a) * 34;
          const isMajor = val % 100 === 0;
          return (
            <g key={val}>
              <line
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke={val >= 300 ? '#e0674f' : '#efe7d6'}
                strokeWidth={isMajor ? 2.2 : 1.2}
                strokeLinecap="round"
                opacity={isMajor ? 0.95 : 0.6}
              />
              {isMajor && (
                <text
                  x={tx}
                  y={ty + 2.5}
                  textAnchor="middle"
                  fill="#e8dfcc"
                  style={{ fontSize: '8.5px', fontFamily: 'JetBrains Mono, monospace', fontWeight: 600 }}
                >
                  {val}
                </text>
              )}
            </g>
          );
        })}

        {/* Digital speed inset */}
        <rect x="40" y="75" width="40" height="16" rx="3" fill="#0d1110" stroke="rgba(245,240,230,0.18)" strokeWidth="0.8" />
        <text
          x="60"
          y="86.5"
          textAnchor="middle"
          fill="#f4d35e"
          data-testid="hud-speed"
          style={{ fontSize: '10.5px', fontFamily: 'JetBrains Mono, monospace', fontWeight: 700 }}
        >
          {speedKmh}
        </text>
        <text
          x="60"
          y="101"
          textAnchor="middle"
          fill="#b7b0a0"
          style={{ fontSize: '7px', fontFamily: 'Plus Jakarta Sans, sans-serif', letterSpacing: '0.08em' }}
        >
          KM/H
        </text>

        {/* Sweeping physical needle */}
        <g transform={`rotate(${angleDeg} 60 60)`}>
          <polygon points="58.2,64 61.8,64 60,17" fill="#e07a3f" />
          <circle cx="60" cy="60" r="6.5" fill="#2c3330" stroke="#a88b5a" strokeWidth="1.6" />
          <circle cx="60" cy="60" r="2.2" fill="#f4d35e" />
        </g>
      </svg>
    </div>
  );
}

/** Mechanical Rolling-Drum Odometer Strip */
function OdometerWidget({ distanceMeters, nightFactor }: { distanceMeters: number; nightFactor: number }) {
  const totalTenths = Math.max(0, Math.floor(distanceMeters / 100));
  const tenthsDigit = totalTenths % 10;
  const kmInt = Math.floor(totalTenths / 10);
  const digits = String(kmInt).padStart(4, '0').slice(-4).split('');

  return (
    <div
      className="flex flex-col items-center rounded-xl border border-[#a88b5a]/65 px-3 py-2 shadow-[0_8px_22px_rgba(0,0,0,0.52)]"
      style={{
        background: 'linear-gradient(180deg, #1b221f 0%, #121715 100%)',
        boxShadow: nightFactor > 0.3 ? '0 0 18px rgba(244,211,94,0.16), 0 8px 22px rgba(0,0,0,0.55)' : undefined,
      }}
      aria-label={`Odometer ${(distanceMeters / 1000).toFixed(1)} kilometers`}
    >
      <div className="mb-1 text-[9px] font-semibold uppercase tracking-[0.16em] text-[#b7b0a0]">Odometer</div>
      <div className="flex items-center gap-[3px]" data-testid="hud-distance">
        {digits.map((d, idx) => (
          <div
            key={idx}
            className="font-mono-tabular flex h-7 w-[18px] items-center justify-center rounded-[3px] border border-white/12 bg-[#0b0e0d] text-sm font-bold text-[#f5f0e6] shadow-inner"
          >
            {d}
          </div>
        ))}
        <span className="px-[1px] text-xs font-bold text-[#b7b0a0]">.</span>
        <div className="font-mono-tabular flex h-7 w-[18px] items-center justify-center rounded-[3px] border border-[#e07a3f]/40 bg-[#f5efe2] text-sm font-bold text-[#1a201d] shadow-inner">
          {tenthsDigit}
        </div>
        <span className="ml-1 text-[10px] font-semibold text-[#b7b0a0]">km</span>
      </div>
    </div>
  );
}

/** Artificial Horizon / Lean Bank Inclinometer Gauge */
function LeanInclinometerGauge({ leanDeg, nightFactor }: { leanDeg: number; nightFactor: number }) {
  const clamped = Math.max(-42, Math.min(42, leanDeg));
  const marks = [-40, -20, 0, 20, 40];

  return (
    <div
      className="relative flex h-[92px] w-[92px] items-center justify-center rounded-full border-2 border-[#a88b5a]/70 shadow-[0_8px_24px_rgba(0,0,0,0.52)] sm:h-[100px] sm:w-[100px]"
      style={{
        background: 'radial-gradient(circle at 50% 42%, #232b28 0%, #141917 75%, #0e1210 100%)',
      }}
      aria-label={`Lean angle ${Math.abs(leanDeg)} degrees`}
    >
      <div
        className="pointer-events-none absolute inset-1 rounded-full border border-[#4ea892]/40"
        style={{ opacity: 0.14 + nightFactor * 0.4 }}
      />
      <svg viewBox="0 0 100 100" className="h-full w-full">
        {/* Bank degree arc ticks */}
        {marks.map((deg) => {
          const rad = ((deg - 90) * Math.PI) / 180;
          const x1 = 50 + Math.cos(rad) * 35;
          const y1 = 50 + Math.sin(rad) * 35;
          const x2 = 50 + Math.cos(rad) * 42;
          const y2 = 50 + Math.sin(rad) * 42;
          return (
            <line
              key={deg}
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke={deg === 0 ? '#f4d35e' : '#e8dfcc'}
              strokeWidth={deg === 0 ? 2 : 1.3}
              opacity={deg === 0 ? 0.95 : 0.65}
            />
          );
        })}

        {/* Rotating artificial horizon line & mini bike silhouette */}
        <g transform={`rotate(${-clamped} 50 50)`}>
          <line x1="16" y1="50" x2="84" y2="50" stroke="#4ea892" strokeWidth="1.6" opacity="0.8" />
          <polygon points="50,18 46.5,25 53.5,25" fill="#f4d35e" />
        </g>

        {/* Fixed upright bike reference crosshair */}
        <circle cx="50" cy="50" r="3" fill="#e07a3f" />
        <line x1="36" y1="50" x2="45" y2="50" stroke="#f5f0e6" strokeWidth="1.8" strokeLinecap="round" />
        <line x1="55" y1="50" x2="64" y2="50" stroke="#f5f0e6" strokeWidth="1.8" strokeLinecap="round" />

        <text
          x="50"
          y="74"
          textAnchor="middle"
          fill="#f5f0e6"
          style={{ fontSize: '10px', fontFamily: 'JetBrains Mono, monospace', fontWeight: 700 }}
        >
          {Math.abs(leanDeg)}°
        </text>
        <text
          x="50"
          y="84"
          textAnchor="middle"
          fill="#b7b0a0"
          style={{ fontSize: '6.8px', fontFamily: 'Plus Jakarta Sans, sans-serif', letterSpacing: '0.1em' }}
        >
          LEAN
        </text>
      </svg>
    </div>
  );
}

/** Pressurized Analog Nitro Boost Gauge */
function NitroPressureGauge({
  nitroRatio,
  nitroActive,
  unlimited,
  nightFactor,
}: {
  nitroRatio: number;
  nitroActive: boolean;
  unlimited: boolean;
  nightFactor: number;
}) {
  const fill = unlimited ? 1 : Math.max(0, Math.min(1, nitroRatio));
  const needleDeg = -115 + fill * 230;
  const arcLen = 180;
  const dashOffset = arcLen * (1 - fill);

  return (
    <div
      className="relative flex h-[92px] w-[92px] items-center justify-center rounded-full border-2 border-[#a88b5a]/70 shadow-[0_8px_24px_rgba(0,0,0,0.52)] sm:h-[100px] sm:w-[100px]"
      style={{
        background: 'radial-gradient(circle at 50% 42%, #232b28 0%, #141917 75%, #0e1210 100%)',
      }}
      aria-label={unlimited ? 'Nitro boost unlimited' : `Nitro boost ${Math.round(fill * 100)} percent`}
    >
      <div
        className="pointer-events-none absolute inset-1 rounded-full border"
        style={{
          borderColor: nitroActive ? 'rgba(244,211,94,0.85)' : 'rgba(78,168,146,0.45)',
          opacity: nitroActive ? 0.95 : 0.14 + nightFactor * 0.4,
        }}
      />
      <svg viewBox="0 0 100 100" className="h-full w-full">
        {/* Background track arc */}
        <path
          d="M 19 67 A 35 35 0 1 1 81 67"
          fill="none"
          stroke="rgba(245,240,230,0.16)"
          strokeWidth="6"
          strokeLinecap="round"
        />
        {/* Active pressurized boost arc */}
        <path
          d="M 19 67 A 35 35 0 1 1 81 67"
          fill="none"
          stroke={nitroActive ? '#f4d35e' : '#4ea892'}
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={arcLen}
          strokeDashoffset={dashOffset}
        />

        {/* Needle */}
        <g transform={`rotate(${needleDeg} 50 50)`}>
          <polygon points="48.6,53 51.4,53 50,18" fill={nitroActive ? '#f4d35e' : '#4ea892'} />
          <circle cx="50" cy="50" r="5" fill="#2c3330" stroke="#a88b5a" strokeWidth="1.4" />
        </g>

        <text
          x="50"
          y="74"
          textAnchor="middle"
          fill={nitroActive ? '#f4d35e' : '#f5f0e6'}
          style={{ fontSize: unlimited ? '13px' : '9.5px', fontFamily: 'JetBrains Mono, monospace', fontWeight: 700 }}
        >
          {unlimited ? '∞' : `${Math.round(fill * 100)}%`}
        </text>
        <text
          x="50"
          y="85"
          textAnchor="middle"
          fill="#b7b0a0"
          style={{ fontSize: '6.8px', fontFamily: 'Plus Jakarta Sans, sans-serif', letterSpacing: '0.1em' }}
        >
          NITRO
        </text>
      </svg>
    </div>
  );
}

export function HudOverlay({ hud, onPause, onTouchInput }: HudOverlayProps) {
  const progressPct =
    hud.targetDistanceMeters > 0
      ? Math.min(100, (hud.distanceMeters / hud.targetDistanceMeters) * 100)
      : 0;

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between px-4 pt-4 pb-0 sm:px-5 sm:pt-5 sm:pb-0">
      {/* Minimal Top Perimeter: Race Clock / Position ONLY for Competitive & Time Trial, completely clean in Endless! */}
      <div className="flex items-start justify-between">
        {hud.mode !== 'endless' ? (
          <div className="hud-surface rounded-xl px-4 py-2">
            {hud.mode === 'competitive' ? (
              <div className="flex items-baseline gap-3">
                <div>
                  <div className="text-[9px] uppercase tracking-wider text-[#b7b0a0]">Pos</div>
                  <div className="font-mono-tabular text-xl font-bold leading-none text-[#f4d35e]">
                    {hud.position}
                    <span className="text-xs text-[#c9c2b2]">/{hud.totalRacers}</span>
                  </div>
                </div>
                <div className="border-l border-white/12 pl-3">
                  <div className="text-[9px] uppercase tracking-wider text-[#b7b0a0]">Race {hud.stageRound}</div>
                  <div className="font-mono-tabular text-base font-semibold leading-none text-[#f5f0e6]">
                    {formatTimeClock(hud.elapsedSec)}
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex items-baseline gap-3">
                <div>
                  <div className="text-[9px] uppercase tracking-wider text-[#b7b0a0]">Time</div>
                  <div className="font-mono-tabular text-xl font-bold leading-none text-[#f5f0e6]">
                    {formatTimeClock(hud.elapsedSec)}
                  </div>
                </div>
                <div className="border-l border-white/12 pl-3">
                  <div className="text-[9px] uppercase tracking-wider text-[#b7b0a0]">Gold</div>
                  <div className="font-mono-tabular text-base font-semibold leading-none text-[#f4d35e]">
                    {formatTimeClock(hud.timeLimitSec)}
                  </div>
                </div>
              </div>
            )}
            <div className="mt-1.5 h-1 w-36 overflow-hidden rounded-full bg-white/12">
              <div className="h-full rounded-full bg-[#e07a3f]" style={{ width: `${progressPct}%` }} />
            </div>
          </div>
        ) : (
          <div />
        )}

        {/* Tiny mobile pause button ONLY on small touch devices; desktop uses Esc / P */}
        <button
          type="button"
          onClick={(e) => {
            e.currentTarget.blur();
            onPause();
          }}
          tabIndex={-1}
          aria-label="Pause game"
          className="pointer-events-auto hud-surface flex h-10 w-10 items-center justify-center rounded-lg text-[#f5f0e6] sm:hidden"
        >
          <Pause className="h-4 w-4" />
        </button>
      </div>

      {/* Bottom Motorcycle Instrument Cluster (Real Physical Cockpit Gauges!) */}
      <div className="flex items-end justify-between gap-3">
        {/* Touch Steer Pads (mobile only) */}
        <div className="pointer-events-auto mb-4 flex items-center gap-2 sm:hidden">
          <button
            type="button"
            aria-label="Steer left"
            onPointerDown={() => onTouchInput('left', true)}
            onPointerUp={() => onTouchInput('left', false)}
            onPointerLeave={() => onTouchInput('left', false)}
            onPointerCancel={() => onTouchInput('left', false)}
            className="hud-surface flex h-12 w-12 items-center justify-center rounded-xl text-[#f5f0e6] active:bg-[#e07a3f]"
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
            className="hud-surface flex h-12 w-12 items-center justify-center rounded-xl text-[#f5f0e6] active:bg-[#e07a3f]"
          >
            <ChevronRight className="h-6 w-6" />
          </button>
        </div>

        {/* Centered Sleek Low-Profile Motorcycle Instrument Dash (reveals full triple-clamp & road!) */}
        <div className="mx-auto mb-0 flex items-end gap-2.5 px-3 pb-1.5 sm:gap-3.5">
          <div className="mb-1">
            <LeanInclinometerGauge leanDeg={hud.leanDeg} nightFactor={hud.nightFactor} />
          </div>
          <div className="flex flex-col items-center gap-1 rounded-t-2xl border border-b-0 border-white/10 bg-[#111714]/82 px-2.5 pt-2 pb-1 shadow-[0_-4px_20px_rgba(0,0,0,0.45)]">
            <SpeedometerGauge
              speedKmh={hud.speedKmh}
              nightFactor={hud.nightFactor}
              hazardHitKind={hud.hazardHitKind}
            />
            <OdometerWidget distanceMeters={hud.distanceMeters} nightFactor={hud.nightFactor} />
          </div>
          <div className="mb-1">
            <NitroPressureGauge
              nitroRatio={hud.nitroRatio}
              nitroActive={hud.nitroActive}
              unlimited={hud.unlimitedNitro}
              nightFactor={hud.nightFactor}
            />
          </div>
        </div>

        {/* Touch Nitro Pad (mobile only) */}
        <button
          type="button"
          aria-label="Activate nitro"
          onPointerDown={() => onTouchInput('nitro', true)}
          onPointerUp={() => onTouchInput('nitro', false)}
          onPointerLeave={() => onTouchInput('nitro', false)}
          onPointerCancel={() => onTouchInput('nitro', false)}
          className="pointer-events-auto mb-4 hud-surface flex h-12 w-12 items-center justify-center rounded-xl text-[#4ea892] active:bg-[#4ea892] active:text-[#121916] sm:hidden"
        >
          <Flame className="h-5 w-5" />
        </button>
      </div>
    </div>
  );
}
