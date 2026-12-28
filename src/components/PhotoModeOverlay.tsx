import { useRef } from 'react';
import { Camera, Download, Eye, EyeOff, RotateCcw, X } from 'lucide-react';
import { UiSoundKind } from '../game/audio';
import { PHOTO_LIGHTING_PRESETS } from '../game/catalog';
import { PhotoModeState } from '../game/types';

interface PhotoModeOverlayProps {
  photoMode: PhotoModeState;
  onUpdate: (partial: Partial<PhotoModeState>) => void;
  onReset: () => void;
  onCapture: () => void;
  onExit: () => void;
  onUiSound: (kind: UiSoundKind) => void;
}

export function PhotoModeOverlay({
  photoMode,
  onUpdate,
  onReset,
  onCapture,
  onExit,
  onUiSound,
}: PhotoModeOverlayProps) {
  const dragRef = useRef<{ active: boolean; x: number; y: number; yaw: number; pitch: number }>({
    active: false,
    x: 0,
    y: 0,
    yaw: 0,
    pitch: 0,
  });

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button, input, label')) return;
    dragRef.current = {
      active: true,
      x: e.clientX,
      y: e.clientY,
      yaw: photoMode.yawDeg,
      pitch: photoMode.pitchDeg,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.x;
    const dy = e.clientY - dragRef.current.y;
    const nextYaw = ((dragRef.current.yaw - dx * 0.35 + 180) % 360 + 360) % 360 - 180;
    const nextPitch = Math.max(-8, Math.min(48, dragRef.current.pitch + dy * 0.2));
    onUpdate({
      yawDeg: Math.round(nextYaw),
      pitchDeg: Math.round(nextPitch),
    });
  };

  const handlePointerUp = () => {
    dragRef.current.active = false;
  };

  const noirFilter = photoMode.lighting === 'noir';
  const blurPx = photoMode.blur;

  return (
    <div
      className="fixed inset-0 z-30 select-none"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      style={{
        cursor: dragRef.current.active ? 'grabbing' : 'grab',
      }}
    >
      {/* Subtle lens depth-of-field edge blur & noir grade (paused frame only) */}
      {(blurPx > 0 || noirFilter) && (
        <div
          className="pointer-events-none fixed inset-0"
          style={{
            backdropFilter: `${blurPx > 0 ? `blur(${(blurPx * 0.65).toFixed(1)}px)` : ''} ${noirFilter ? 'grayscale(1) contrast(1.18)' : ''}`.trim(),
            WebkitBackdropFilter: `${blurPx > 0 ? `blur(${(blurPx * 0.65).toFixed(1)}px)` : ''} ${noirFilter ? 'grayscale(1) contrast(1.18)' : ''}`.trim(),
            maskImage: blurPx > 0 && !noirFilter
              ? 'radial-gradient(ellipse 56% 52% at 50% 50%, transparent 40%, black 100%)'
              : undefined,
            WebkitMaskImage: blurPx > 0 && !noirFilter
              ? 'radial-gradient(ellipse 56% 52% at 50% 50%, transparent 40%, black 100%)'
              : undefined,
          }}
        />
      )}

      {/* Subtle viewfinder corner brackets when UI visible */}
      {!photoMode.hideUi && (
        <div className="pointer-events-none fixed inset-6 sm:inset-10">
          <div className="absolute left-0 top-0 h-6 w-6 border-l-2 border-t-2 border-white/45" />
          <div className="absolute right-0 top-0 h-6 w-6 border-r-2 border-t-2 border-white/45" />
          <div className="absolute bottom-0 left-0 h-6 w-6 border-b-2 border-l-2 border-white/45" />
          <div className="absolute bottom-0 right-0 h-6 w-6 border-b-2 border-r-2 border-white/45" />
        </div>
      )}

      {/* Top Action Bar */}
      <div className="pointer-events-none fixed inset-x-0 top-0 flex items-center justify-between px-6 py-5 sm:px-8">
        {!photoMode.hideUi ? (
          <div className="flex items-center gap-2.5 hud-surface race-chamfer-sm px-4 py-2">
            <Camera className="h-4 w-4 text-[#f2944a]" />
            <span className="font-display text-xs font-bold uppercase tracking-[0.2em] text-white">
              Photo Mode
            </span>
            <span className="h-3 w-px bg-white/20" />
            <span className="text-[11px] text-[#b4c4ce]">Drag viewport to orbit</span>
          </div>
        ) : (
          <div />
        )}

        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            onMouseEnter={() => onUiSound('hover')}
            onClick={() => {
              onUiSound('click');
              onUpdate({ hideUi: !photoMode.hideUi });
            }}
            aria-label={photoMode.hideUi ? 'Show controls' : 'Hide controls'}
            className="race-chamfer-sm hud-surface flex h-9 items-center gap-1.5 px-3 font-display text-[11px] font-semibold uppercase tracking-[0.12em] text-white transition hover:border-[#52d6be]/70"
          >
            {photoMode.hideUi ? <Eye className="h-3.5 w-3.5 text-[#52d6be]" /> : <EyeOff className="h-3.5 w-3.5 text-[#c7d4dc]" />}
            <span className="hidden sm:inline">{photoMode.hideUi ? 'Show UI' : 'Hide UI'}</span>
          </button>
          <button
            type="button"
            onMouseEnter={() => onUiSound('hover')}
            onClick={() => {
              onUiSound('back');
              onExit();
            }}
            aria-label="Exit photo mode"
            className="race-chamfer-sm hud-surface flex h-9 w-9 items-center justify-center text-white transition hover:border-[#f2944a]/70 hover:text-[#f2944a]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Bottom Sleek Camera Console */}
      {!photoMode.hideUi && (
        <div className="pointer-events-auto fixed inset-x-4 bottom-5 mx-auto max-w-[780px] sm:inset-x-8">
          <div className="race-chamfer hud-surface-warm p-4 sm:p-5">
            <div className="mb-3.5 grid grid-cols-2 gap-x-5 gap-y-3 sm:grid-cols-5">
              <SliderControl
                label="Yaw"
                value={`${photoMode.yawDeg}°`}
                min={-180}
                max={180}
                step={1}
                numericValue={photoMode.yawDeg}
                onChange={(v) => onUpdate({ yawDeg: v })}
              />
              <SliderControl
                label="Pitch"
                value={`${photoMode.pitchDeg}°`}
                min={-8}
                max={48}
                step={1}
                numericValue={photoMode.pitchDeg}
                onChange={(v) => onUpdate({ pitchDeg: v })}
              />
              <SliderControl
                label="Zoom"
                value={`${photoMode.distance.toFixed(1)}m`}
                min={2.4}
                max={9.0}
                step={0.1}
                numericValue={photoMode.distance}
                onChange={(v) => onUpdate({ distance: v })}
              />
              <SliderControl
                label="FOV"
                value={`${photoMode.fov}°`}
                min={28}
                max={78}
                step={1}
                numericValue={photoMode.fov}
                onChange={(v) => onUpdate({ fov: v })}
              />
              <SliderControl
                label="Lens Blur"
                value={photoMode.blur.toFixed(0)}
                min={0}
                max={10}
                step={1}
                numericValue={photoMode.blur}
                onChange={(v) => onUpdate({ blur: v })}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-3">
              {/* Lighting Presets */}
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="mr-1 font-display text-[10px] font-semibold uppercase tracking-[0.16em] text-[#9cb0bc]">
                  Lighting
                </span>
                {PHOTO_LIGHTING_PRESETS.map((preset) => {
                  const active = photoMode.lighting === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onMouseEnter={() => onUiSound('hover')}
                      onClick={() => {
                        onUiSound('select');
                        onUpdate({ lighting: preset.id });
                      }}
                      className={`race-chamfer-sm px-2.5 py-1 font-display text-[10px] font-bold uppercase tracking-[0.12em] transition ${
                        active
                          ? 'bg-[#f2944a] text-[#0c1115]'
                          : 'border border-white/14 bg-white/6 text-[#d2dde4] hover:border-[#f2944a]/60'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>

              {/* Actions */}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onMouseEnter={() => onUiSound('hover')}
                  onClick={() => {
                    onUiSound('click');
                    onReset();
                  }}
                  className="race-chamfer-sm flex items-center gap-1.5 border border-white/15 bg-white/6 px-3 py-1.5 font-display text-[10px] font-bold uppercase tracking-[0.12em] text-[#dce6ec] transition hover:bg-white/12"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>Reset</span>
                </button>
                <button
                  type="button"
                  onMouseEnter={() => onUiSound('hover')}
                  onClick={() => {
                    onUiSound('upgrade');
                    onCapture();
                  }}
                  className="race-skew race-cta flex items-center gap-1.5 px-4 py-1.5 text-[#0b1014] transition active:scale-[0.98]"
                >
                  <span className="race-unskew flex items-center gap-1.5 font-display text-[11px] font-bold uppercase tracking-[0.14em]">
                    <Download className="h-3.5 w-3.5" />
                    <span>Capture PNG</span>
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function SliderControl({
  label,
  value,
  min,
  max,
  step,
  numericValue,
  onChange,
}: {
  label: string;
  value: string;
  min: number;
  max: number;
  step: number;
  numericValue: number;
  onChange: (val: number) => void;
}) {
  return (
    <label className="block">
      <div className="mb-1 flex items-center justify-between text-[10px]">
        <span className="font-display font-semibold uppercase tracking-[0.14em] text-[#b4c4ce]">
          {label}
        </span>
        <span className="font-mono-tabular font-semibold text-white">{value}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={numericValue}
        onChange={(e) => onChange(Number(e.target.value))}
        className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-white/18 accent-[#f2944a]"
      />
    </label>
  );
}
