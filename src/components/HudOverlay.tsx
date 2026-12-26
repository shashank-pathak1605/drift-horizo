import { AlertTriangle, ChevronLeft, ChevronRight, Flame, Lightbulb, Moon, Pause, Sun, Sunrise, Sunset } from 'lucide-react';
import { formatTimeClock } from '../game/physics';
import { HudSnapshot } from '../game/types';

interface HudOverlayProps {
  hud: HudSnapshot;
  onPause: () => void;
  onTouchInput: (key: 'left' | 'right' | 'nitro', active: boolean) => void;
}

/** Machined hex bolt sitting in the cockpit console bezel */
function BezelBolt({ className = '' }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`pointer-events-none block h-2 w-2 rounded-full border border-[#5f6866] bg-[radial-gradient(circle_at_35%_35%,#8d9693_0%,#252c2b_65%,#111514_100%)] shadow-[inset_0_1px_1px_rgba(255,255,255,0.25),0_1px_2px_rgba(0,0,0,0.8)] ${className}`}
    />
  );
}

/** Embedded Center Analog Speedometer + Gear Readout + Digital inset */
function EmbeddedSpeedometer({
  speedKmh,
  gear,
  nightFactor,
  hazardHitKind,
}: {
  speedKmh: number;
  gear: number;
  nightFactor: number;
  hazardHitKind?: 'pothole' | 'oil' | 'puddle' | null;
}) {
  const maxDial = 400;
  const clamped = Math.max(0, Math.min(maxDial, speedKmh));
  const angleDeg = -132 + (clamped / maxDial) * 264;
  const ticks = [0, 40, 80, 120, 160, 200, 240, 280, 320, 360, 400];
  const glowOpacity = 0.14 + nightFactor * 0.45;
  const ringColor =
    hazardHitKind === 'pothole'
      ? '#e05344'
      : hazardHitKind === 'oil'
        ? '#c77dff'
        : hazardHitKind === 'puddle'
          ? '#4ea8de'
          : '#8a7a5c';

  return (
    <div
      className="relative flex h-[96px] w-[96px] items-center justify-center rounded-full border-[3px] shadow-[inset_0_4px_16px_rgba(0,0,0,0.85),0_2px_6px_rgba(0,0,0,0.75)] transition-colors duration-150 sm:h-[112px] sm:w-[112px]"
      style={{
        borderColor: ringColor,
        boxShadow:
          hazardHitKind
            ? `0 0 20px ${ringColor}99, inset 0 4px 16px rgba(0,0,0,0.85)`
            : 'inset 0 4px 16px rgba(0,0,0,0.88), 0 1px 0 rgba(255,255,255,0.12)',
        background: 'radial-gradient(circle at 50% 42%, #1d2423 0%, #0d1211 72%, #070a09 100%)',
      }}
      aria-label={`Speedometer ${speedKmh} kilometers per hour, gear ${gear}`}
    >
      {/* Subtle curved anti-glare glass sheen */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-full"
        style={{
          background:
            'linear-gradient(155deg, rgba(255,255,255,0.13) 0%, rgba(255,255,255,0.03) 34%, transparent 35%)',
        }}
      />
      {/* Night instrument backlight ring */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-1.5 rounded-full border border-[#f5c77e]/45"
        style={{ opacity: glowOpacity }}
      />

      <svg viewBox="0 0 120 120" className="h-full w-full">
        {/* Redline outer warning arc */}
        <path
          d="M 90 28 A 45 45 0 0 1 99 84"
          fill="none"
          stroke="#d9534f"
          strokeWidth="3.8"
          strokeLinecap="round"
          opacity="0.78"
        />

        {ticks.map((val) => {
          const a = ((-132 + (val / maxDial) * 264 - 90) * Math.PI) / 180;
          const x1 = 60 + Math.cos(a) * 44;
          const y1 = 60 + Math.sin(a) * 44;
          const x2 = 60 + Math.cos(a) * 51.5;
          const y2 = 60 + Math.sin(a) * 51.5;
          const tx = 60 + Math.cos(a) * 34;
          const ty = 60 + Math.sin(a) * 34;
          const isMajor = val % 80 === 0;
          return (
            <g key={val}>
              <line
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke={val >= 320 ? '#e05b4c' : '#ede6d8'}
                strokeWidth={isMajor ? 2.2 : 1.15}
                strokeLinecap="round"
                opacity={isMajor ? 0.95 : 0.55}
              />
              {isMajor && (
                <text
                  x={tx}
                  y={ty + 2.5}
                  textAnchor="middle"
                  fill="#ded7c7"
                  style={{ fontSize: '8px', fontFamily: 'JetBrains Mono, monospace', fontWeight: 600 }}
                >
                  {val}
                </text>
              )}
            </g>
          );
        })}

        {/* Recessed LCD digital speed + gear readout */}
        <rect
          x="33"
          y="74"
          width="39"
          height="18"
          rx="2.5"
          fill="#070a09"
          stroke="rgba(244,239,230,0.22)"
          strokeWidth="0.9"
        />
        <text
          x="52.5"
          y="87"
          textAnchor="middle"
          fill="#f4d35e"
          data-testid="hud-speed"
          style={{ fontSize: '11.5px', fontFamily: 'JetBrains Mono, monospace', fontWeight: 700 }}
        >
          {speedKmh}
        </text>
        <rect
          x="74"
          y="74"
          width="15"
          height="18"
          rx="2.5"
          fill="#1b2421"
          stroke="rgba(224,122,63,0.55)"
          strokeWidth="0.9"
        />
        <text
          x="81.5"
          y="87"
          textAnchor="middle"
          fill="#e07a3f"
          style={{ fontSize: '11px', fontFamily: 'JetBrains Mono, monospace', fontWeight: 700 }}
        >
          {gear}
        </text>
        <text
          x="60"
          y="102"
          textAnchor="middle"
          fill="#9d998d"
          style={{ fontSize: '6.5px', fontFamily: 'Plus Jakarta Sans, sans-serif', letterSpacing: '0.14em' }}
        >
          KM/H · G
        </text>

        {/* Physical weighted needle */}
        <g transform={`rotate(${angleDeg} 60 60)`}>
          <polygon points="58.2,65 61.8,65 60,15" fill="#e86f38" />
          <circle cx="60" cy="60" r="6.8" fill="#222927" stroke="#998765" strokeWidth="1.6" />
          <circle cx="60" cy="60" r="2.2" fill="#f4d35e" />
        </g>
      </svg>
    </div>
  );
}

/** Embedded Left Lean / Bank Inclinometer Dial */
function EmbeddedLeanDial({ leanDeg, nightFactor }: { leanDeg: number; nightFactor: number }) {
  const clamped = Math.max(-44, Math.min(44, leanDeg));
  const marks = [-40, -20, 0, 20, 40];

  return (
    <div
      className="relative flex h-[76px] w-[76px] items-center justify-center rounded-full border-2 border-[#6e6b62]/75 shadow-[inset_0_3px_12px_rgba(0,0,0,0.85)] sm:h-[88px] sm:w-[88px]"
      style={{
        background: 'radial-gradient(circle at 50% 42%, #1d2423 0%, #0d1211 75%, #070a09 100%)',
      }}
      aria-label={`Lean angle ${Math.abs(leanDeg)} degrees`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-full"
        style={{
          background:
            'linear-gradient(155deg, rgba(255,255,255,0.12) 0%, rgba(255,255,255,0.02) 34%, transparent 35%)',
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-1 rounded-full border border-[#4ea892]/40"
        style={{ opacity: 0.14 + nightFactor * 0.42 }}
      />
      <svg viewBox="0 0 100 100" className="h-full w-full">
        {marks.map((deg) => {
          const rad = ((deg - 90) * Math.PI) / 180;
          const x1 = 50 + Math.cos(rad) * 35;
          const y1 = 50 + Math.sin(rad) * 35;
          const x2 = 50 + Math.cos(rad) * 43;
          const y2 = 50 + Math.sin(rad) * 43;
          return (
            <line
              key={deg}
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke={deg === 0 ? '#f4d35e' : '#ddd6c6'}
              strokeWidth={deg === 0 ? 2 : 1.3}
              opacity={deg === 0 ? 0.95 : 0.6}
            />
          );
        })}

        <g transform={`rotate(${-clamped} 50 50)`}>
          <line x1="16" y1="50" x2="84" y2="50" stroke="#4ea892" strokeWidth="1.8" opacity="0.88" />
          <polygon points="50,17 46.2,25 53.8,25" fill="#f4d35e" />
        </g>

        <circle cx="50" cy="50" r="3" fill="#e07a3f" />
        <line x1="35" y1="50" x2="45" y2="50" stroke="#f4efe6" strokeWidth="1.8" strokeLinecap="round" />
        <line x1="55" y1="50" x2="65" y2="50" stroke="#f4efe6" strokeWidth="1.8" strokeLinecap="round" />

        <text
          x="50"
          y="74"
          textAnchor="middle"
          fill="#f4efe6"
          style={{ fontSize: '10.5px', fontFamily: 'JetBrains Mono, monospace', fontWeight: 700 }}
        >
          {Math.abs(leanDeg)}°
        </text>
        <text
          x="50"
          y="85"
          textAnchor="middle"
          fill="#9d998d"
          style={{ fontSize: '6.8px', fontFamily: 'Plus Jakarta Sans, sans-serif', letterSpacing: '0.12em' }}
        >
          BANK
        </text>
      </svg>
    </div>
  );
}

/** Embedded Right Pressurized Nitro Dial */
function EmbeddedNitroDial({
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
      className="relative flex h-[76px] w-[76px] items-center justify-center rounded-full border-2 shadow-[inset_0_3px_12px_rgba(0,0,0,0.85)] transition-colors duration-150 sm:h-[88px] sm:w-[88px]"
      style={{
        borderColor: nitroActive ? '#f4d35e' : 'rgba(110,107,98,0.75)',
        boxShadow: nitroActive
          ? '0 0 18px rgba(244,211,94,0.45), inset 0 3px 12px rgba(0,0,0,0.85)'
          : undefined,
        background: 'radial-gradient(circle at 50% 42%, #1d2423 0%, #0d1211 75%, #070a09 100%)',
      }}
      aria-label={unlimited ? 'Nitro boost unlimited' : `Nitro boost ${Math.round(fill * 100)} percent`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-full"
        style={{
          background:
            'linear-gradient(155deg, rgba(255,255,255,0.12) 0%, rgba(255,255,255,0.02) 34%, transparent 35%)',
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-1 rounded-full border"
        style={{
          borderColor: nitroActive ? 'rgba(244,211,94,0.85)' : 'rgba(78,168,146,0.45)',
          opacity: nitroActive ? 0.95 : 0.14 + nightFactor * 0.42,
        }}
      />
      <svg viewBox="0 0 100 100" className="h-full w-full">
        <path
          d="M 19 67 A 35 35 0 1 1 81 67"
          fill="none"
          stroke="rgba(244,239,230,0.15)"
          strokeWidth="6"
          strokeLinecap="round"
        />
        <path
          d="M 19 67 A 35 35 0 1 1 81 67"
          fill="none"
          stroke={nitroActive ? '#f4d35e' : '#4ea892'}
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={arcLen}
          strokeDashoffset={dashOffset}
        />

        <g transform={`rotate(${needleDeg} 50 50)`}>
          <polygon points="48.5,53 51.5,53 50,18" fill={nitroActive ? '#f4d35e' : '#4ea892'} />
          <circle cx="50" cy="50" r="5" fill="#222927" stroke="#998765" strokeWidth="1.4" />
        </g>

        <text
          x="50"
          y="74"
          textAnchor="middle"
          fill={nitroActive ? '#f4d35e' : '#f4efe6'}
          style={{ fontSize: unlimited ? '13.5px' : '9.5px', fontFamily: 'JetBrains Mono, monospace', fontWeight: 700 }}
        >
          {unlimited ? '∞' : `${Math.round(fill * 100)}%`}
        </text>
        <text
          x="50"
          y="85"
          textAnchor="middle"
          fill="#9d998d"
          style={{ fontSize: '6.8px', fontFamily: 'Plus Jakarta Sans, sans-serif', letterSpacing: '0.12em' }}
        >
          N₂O
        </text>
      </svg>
    </div>
  );
}

/** Flush Rolling Mechanical Odometer Drum embedded into lower cockpit fascia */
function EmbeddedOdometer({ distanceMeters }: { distanceMeters: number }) {
  const totalTenths = Math.max(0, Math.floor(distanceMeters / 100));
  const tenthsDigit = totalTenths % 10;
  const kmInt = Math.floor(totalTenths / 10);
  const digits = String(kmInt).padStart(4, '0').slice(-4).split('');

  return (
    <div
      className="flex items-center gap-[2px] rounded border border-white/15 bg-[#060908] px-2 py-0.5 shadow-[inset_0_2px_6px_rgba(0,0,0,0.9)]"
      aria-label={`Odometer ${(distanceMeters / 1000).toFixed(1)} kilometers`}
      data-testid="hud-distance"
    >
      <span className="mr-1 text-[8px] font-semibold uppercase tracking-[0.14em] text-[#8d8a7e]">ODO</span>
      {digits.map((d, idx) => (
        <span
          key={idx}
          className="font-mono-tabular flex h-4.5 w-[13px] items-center justify-center rounded-[2px] border border-white/10 bg-[linear-gradient(180deg,#080b0a_0%,#19201f_50%,#070a09_100%)] text-[11px] font-bold text-[#f4efe6]"
        >
          {d}
        </span>
      ))}
      <span className="px-[1px] text-[10px] font-bold text-[#8d8a7e]">.</span>
      <span className="font-mono-tabular flex h-4.5 w-[13px] items-center justify-center rounded-[2px] border border-[#e07a3f]/40 bg-[linear-gradient(180deg,#d8d1c2_0%,#f5efe2_50%,#d2cab8_100%)] text-[11px] font-bold text-[#141a18]">
        {tenthsDigit}
      </span>
      <span className="ml-1 text-[8px] font-semibold uppercase text-[#9d998d]">km</span>
    </div>
  );
}

/** 12-Segment RPM / Redline Shift Light Strip along upper cockpit cowl */
function ShiftLightBar({ rpmRatio, nitroActive }: { rpmRatio: number; nitroActive: boolean }) {
  const segCount = 12;
  const activeCount = Math.round(Math.max(0, Math.min(1, rpmRatio)) * segCount);
  return (
    <div className="flex items-center gap-[3px] px-1" aria-label={`Engine RPM ${Math.round(rpmRatio * 100)} percent`}>
      {Array.from({ length: segCount }).map((_, i) => {
        const lit = i < activeCount;
        const color =
          i >= 10 ? '#ef4444' : i >= 7 ? '#f59e0b' : nitroActive ? '#38bdf8' : '#4ea892';
        return (
          <span
            key={i}
            className="h-[5px] flex-1 rounded-[1px] transition-colors duration-75"
            style={{
              backgroundColor: lit ? color : 'rgba(255,255,255,0.08)',
              boxShadow: lit ? `0 0 6px ${color}cc` : 'none',
            }}
          />
        );
      })}
    </div>
  );
}

export function HudOverlay({ hud, onPause, onTouchInput }: HudOverlayProps) {
  const progressPct =
    hud.targetDistanceMeters > 0
      ? Math.min(100, (hud.distanceMeters / hud.targetDistanceMeters) * 100)
      : 0;

  const rpmRatio = hud.rpmRatio ?? Math.min(1, hud.speedKmh / Math.max(120, hud.maxSpeedKmh));
  const gear = hud.gear ?? Math.max(1, Math.min(6, Math.ceil(hud.speedKmh / 55)));
  const vibX = Math.max(-4, Math.min(4, hud.cockpitVibX ?? 0));
  const vibY = Math.max(-4, Math.min(4, hud.cockpitVibY ?? 0));
  const rollDeg = Math.max(-6, Math.min(6, (hud.cockpitRollDeg ?? 0) * 0.22));
  const pitchY = Math.max(-3, Math.min(3, (hud.cockpitPitchDeg ?? 0) * 0.28));
  const phase = hud.dayPhaseLabel ?? (hud.nightFactor > 0.5 ? 'Night' : 'Day');
  const lightsActive = hud.nightFactor > 0.25 || hud.world.weatherId !== 'clear';

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between px-3 pt-3 pb-0 sm:px-5 sm:pt-4">
      {/* Top Perimeter: Sleek angled motorsport race telemetry (Competitive & Time Trial only) */}
      <div className="flex items-start justify-between">
        {hud.mode !== 'endless' ? (
          <div
            className="hud-surface px-4 py-2"
            style={{ clipPath: 'polygon(0 0, 100% 0, calc(100% - 10px) 100%, 0 100%)' }}
          >
            {hud.mode === 'competitive' ? (
              <div className="flex items-baseline gap-4 pr-2">
                <div>
                  <div className="text-[9px] font-semibold uppercase tracking-[0.16em] text-[#9d998d]">Position</div>
                  <div className="font-mono-tabular text-2xl font-bold leading-none text-[#f4d35e]">
                    {hud.position}
                    <span className="text-xs text-[#b5b0a2]">/{hud.totalRacers}</span>
                  </div>
                </div>
                <div className="h-6 w-px bg-white/14" />
                <div>
                  <div className="text-[9px] font-semibold uppercase tracking-[0.16em] text-[#9d998d]">
                    Stage {hud.stageRound}/{hud.totalRounds}
                  </div>
                  <div className="font-mono-tabular text-base font-bold leading-none text-[#f4efe6]">
                    {formatTimeClock(hud.elapsedSec)}
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex items-baseline gap-4 pr-2">
                <div>
                  <div className="text-[9px] font-semibold uppercase tracking-[0.16em] text-[#9d998d]">Clock</div>
                  <div className="font-mono-tabular text-2xl font-bold leading-none text-[#f4efe6]">
                    {formatTimeClock(hud.elapsedSec)}
                  </div>
                </div>
                <div className="h-6 w-px bg-white/14" />
                <div>
                  <div className="text-[9px] font-semibold uppercase tracking-[0.16em] text-[#9d998d]">Gold Pace</div>
                  <div className="font-mono-tabular text-base font-bold leading-none text-[#f4d35e]">
                    {formatTimeClock(hud.timeLimitSec)}
                  </div>
                </div>
              </div>
            )}
            <div className="mt-1.5 h-[3px] w-40 overflow-hidden bg-white/12">
              <div className="h-full bg-[#e07a3f]" style={{ width: `${progressPct}%` }} />
            </div>
          </div>
        ) : (
          <div />
        )}

        {/* Mobile pause trigger */}
        <button
          type="button"
          onClick={(e) => {
            e.currentTarget.blur();
            onPause();
          }}
          tabIndex={-1}
          aria-label="Pause game"
          className="pointer-events-auto hud-surface flex h-10 w-10 items-center justify-center rounded-lg text-[#f4efe6] sm:hidden"
        >
          <Pause className="h-4 w-4" />
        </button>
      </div>

      {/* Bottom Sculpted Realistic Motorcycle Cockpit Console (widgets embedded in binnacle, NOT on 3D model) */}
      <div className="flex items-end justify-between gap-2">
        {/* Mobile Touch Steer Pads */}
        <div className="pointer-events-auto mb-3 flex items-center gap-2 sm:hidden">
          <button
            type="button"
            aria-label="Steer left"
            onPointerDown={() => onTouchInput('left', true)}
            onPointerUp={() => onTouchInput('left', false)}
            onPointerLeave={() => onTouchInput('left', false)}
            onPointerCancel={() => onTouchInput('left', false)}
            className="hud-surface flex h-12 w-12 items-center justify-center rounded-xl text-[#f4efe6] active:bg-[#e07a3f]"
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
            className="hud-surface flex h-12 w-12 items-center justify-center rounded-xl text-[#f4efe6] active:bg-[#e07a3f]"
          >
            <ChevronRight className="h-6 w-6" />
          </button>
        </div>

        {/* Physical Vibration-Coupled Embedded Cockpit Binnacle */}
        <div
          className="mx-auto will-change-transform"
          style={{
            transform: `translate3d(${vibX.toFixed(2)}px, ${(vibY + pitchY).toFixed(2)}px, 0) rotate(${rollDeg.toFixed(2)}deg)`,
          }}
        >
          {/* Curved Upper Windscreen Cowl Lip */}
          <div
            aria-hidden="true"
            className="mx-auto h-2 w-[82%] rounded-t-full border border-b-0 border-white/15 bg-[linear-gradient(180deg,#252d2b_0%,#0f1413_100%)] shadow-[0_-2px_10px_rgba(0,0,0,0.6)]"
          />

          {/* Sculpted Carbon-Weave Instrument Housing */}
          <div
            className="cockpit-carbon relative flex flex-col gap-1.5 rounded-t-[26px] border-x border-t border-white/20 px-4 pt-2 pb-1.5 sm:px-6 sm:pt-2.5 sm:pb-2"
            style={{
              boxShadow:
                hud.hazardHitKind
                  ? '0 -6px 26px rgba(239,68,68,0.35), inset 0 2px 1px rgba(255,255,255,0.14)'
                  : undefined,
            }}
          >
            <BezelBolt className="absolute top-3 left-3.5" />
            <BezelBolt className="absolute top-3 right-3.5" />
            <BezelBolt className="absolute bottom-2 left-4 hidden sm:block" />
            <BezelBolt className="absolute bottom-2 right-4 hidden sm:block" />

            {/* Integrated RPM Shift Light Bar */}
            <ShiftLightBar rpmRatio={rpmRatio} nitroActive={hud.nitroActive} />

            {/* Recessed 3-Gauge Cluster */}
            <div className="flex items-center justify-center gap-2.5 sm:gap-4">
              <EmbeddedLeanDial leanDeg={hud.leanDeg} nightFactor={hud.nightFactor} />
              <EmbeddedSpeedometer
                speedKmh={hud.speedKmh}
                gear={gear}
                nightFactor={hud.nightFactor}
                hazardHitKind={hud.hazardHitKind}
              />
              <EmbeddedNitroDial
                nitroRatio={hud.nitroRatio}
                nitroActive={hud.nitroActive}
                unlimited={hud.unlimitedNitro}
                nightFactor={hud.nightFactor}
              />
            </div>

            {/* Integrated Lower Fascia: Automotive Tell-Tale Lamps + Flush Rolling Odometer */}
            <div className="mt-0.5 flex items-center justify-between gap-3 border-t border-white/10 pt-1.5">
              {/* Left Warning / Status Lamps */}
              <div className="flex items-center gap-2.5 pl-1">
                <span
                  title={lightsActive ? 'Headlights On' : 'Headlights Off'}
                  className={lightsActive ? 'text-[#38bdf8] drop-shadow-[0_0_5px_rgba(56,189,248,0.75)]' : 'text-white/20'}
                >
                  <Lightbulb className="h-3.5 w-3.5" />
                </span>
                <span
                  title={hud.offRoad ? 'Traction Warning' : 'Traction Normal'}
                  className={
                    hud.offRoad || hud.hazardHitKind
                      ? 'text-[#f59e0b] drop-shadow-[0_0_5px_rgba(245,158,11,0.85)]'
                      : 'text-white/20'
                  }
                >
                  <AlertTriangle className="h-3.5 w-3.5" />
                </span>
                <span
                  title={hud.nitroActive ? 'Nitro Active' : 'Nitro Standby'}
                  className={
                    hud.nitroActive
                      ? 'text-[#f4d35e] drop-shadow-[0_0_6px_rgba(244,211,94,0.85)]'
                      : 'text-white/20'
                  }
                >
                  <Flame className="h-3.5 w-3.5" />
                </span>
              </div>

              {/* Center Mechanical Odometer Drum */}
              <EmbeddedOdometer distanceMeters={hud.distanceMeters} />

              {/* Right Day-Phase Lamp */}
              <div className="flex items-center gap-1 pr-1 text-[10px] font-semibold uppercase tracking-wider text-[#b9b4a8]">
                {phase === 'Dawn' && <Sunrise className="h-3.5 w-3.5 text-[#f4a261]" />}
                {phase === 'Day' && <Sun className="h-3.5 w-3.5 text-[#f4d35e]" />}
                {phase === 'Dusk' && <Sunset className="h-3.5 w-3.5 text-[#e07a3f]" />}
                {phase === 'Night' && <Moon className="h-3.5 w-3.5 text-[#93b7f5]" />}
                <span className="hidden sm:inline">{phase}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Mobile Touch Nitro Pad */}
        <button
          type="button"
          aria-label="Activate nitro"
          onPointerDown={() => onTouchInput('nitro', true)}
          onPointerUp={() => onTouchInput('nitro', false)}
          onPointerLeave={() => onTouchInput('nitro', false)}
          onPointerCancel={() => onTouchInput('nitro', false)}
          className="pointer-events-auto mb-3 hud-surface flex h-12 w-12 items-center justify-center rounded-xl text-[#4ea892] active:bg-[#4ea892] active:text-[#121916] sm:hidden"
        >
          <Flame className="h-5 w-5" />
        </button>
      </div>
    </div>
  );
}
