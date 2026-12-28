import { useState } from 'react';
import { Lock, RotateCw, X } from 'lucide-react';
import {
  BIKES,
  EXHAUST_STYLES,
  GRIP_STYLES,
  LIVERY_STYLES,
  MAX_UPGRADE_LEVEL,
  MIRROR_STYLES,
  PAINT_SWATCHES,
  UPGRADE_INFO,
  WINDSCREEN_TINTS,
  computeEffectiveStats,
  getBike,
  getDefaultColorsForBike,
  getDefaultCustomization,
  getDefaultUpgrades,
  getUpgradeCost,
} from '../game/catalog';
import { BikeColors, BikeCustomization, GameMode, SaveData, UpgradeKey } from '../game/types';

interface GarageModalProps {
  mode: GameMode;
  saveData: SaveData;
  onClose: () => void;
  onSelectBike: (bikeId: string) => void;
  onBuyBike: (bikeId: string) => void;
  onUpdateColor: (bikeId: string, field: keyof BikeColors, hex: string) => void;
  onUpdateCustom: <K extends keyof BikeCustomization>(
    bikeId: string,
    field: K,
    value: BikeCustomization[K],
  ) => void;
  onUpgradePart: (bikeId: string, key: UpgradeKey) => void;
  onRotatePreview: () => void;
}

type GarageTab = 'paint' | 'styling' | 'upgrades';

const UPGRADE_KEYS: UpgradeKey[] = ['engine', 'tires', 'nitro', 'aero'];
const COLOR_FIELDS: { key: keyof BikeColors; label: string }[] = [
  { key: 'primary', label: 'Body' },
  { key: 'accent', label: 'Stripe' },
  { key: 'rim', label: 'Rims' },
  { key: 'helmet', label: 'Helmet' },
  { key: 'scarf', label: 'Scarf' },
];

export function GarageModal({
  mode,
  saveData,
  onClose,
  onSelectBike,
  onBuyBike,
  onUpdateColor,
  onUpdateCustom,
  onUpgradePart,
  onRotatePreview,
}: GarageModalProps) {
  const [tab, setTab] = useState<GarageTab>('styling');
  const isEndless = mode === 'endless';
  const bike = getBike(saveData.selectedBikeId);
  const colors = isEndless
    ? getDefaultColorsForBike(bike)
    : saveData.bikeColors[bike.id] ?? getDefaultColorsForBike(bike);
  const custom = isEndless
    ? getDefaultCustomization(bike)
    : saveData.bikeCustom[bike.id] ?? getDefaultCustomization(bike);
  const upgrades = saveData.bikeUpgrades[bike.id] ?? getDefaultUpgrades();
  const stats = computeEffectiveStats(bike, upgrades, isEndless);

  const statRows = [
    { label: 'Top Speed', value: `${Math.round(stats.topSpeed * 3.6)} km/h`, pct: Math.min(100, (stats.topSpeed / 84) * 100) },
    { label: 'Acceleration', value: `${Math.round(stats.accel)}`, pct: Math.min(100, (stats.accel / 32) * 100) },
    { label: 'Handling', value: `${Math.round(stats.handling * 100)}%`, pct: Math.min(100, (stats.handling / 1.45) * 100) },
    { label: 'Grip', value: `${Math.round(stats.grip * 100)}%`, pct: Math.min(100, (stats.grip / 1.25) * 100) },
    { label: 'Nitro Power', value: `${Math.round(stats.nitroPower * 100)}%`, pct: Math.min(100, ((stats.nitroPower - 1) / 0.55) * 100) },
  ];

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex items-center justify-end p-4 sm:p-8">
      {/* Transparent left area lets user admire live spinning 3D motorcycle */}
      <button
        type="button"
        onClick={onRotatePreview}
        aria-label="Rotate bike preview"
        className="pointer-events-auto absolute bottom-6 left-6 hud-surface race-chamfer-sm flex items-center gap-2 px-4 py-2.5 font-display text-xs font-semibold uppercase tracking-[0.12em] text-[#f5f0e6] transition hover:border-[#e07a3f]/60"
      >
        <RotateCw className="h-3.5 w-3.5 text-[#e07a3f]" />
        <span>Rotate Bike</span>
      </button>

      <div className="pointer-events-auto cozy-scroll hud-surface-warm race-chamfer max-h-[88vh] w-full max-w-[450px] overflow-y-auto p-6">
        <div className="mb-4 flex items-start justify-between">
          <div>
            <h2 className="font-display text-2xl font-bold uppercase italic text-[#f5f0e6]">Bike Garage</h2>
            <p className="text-xs text-[#b7b0a0]">
              {isEndless ? 'Endless mode · All bikes unlocked at max stats' : `Credits: ${saveData.credits} CR`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close garage"
            className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/8 text-[#f5f0e6] hover:bg-white/15"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Bike Selector */}
        <div className="mb-4 grid grid-cols-2 gap-2">
          {BIKES.map((b) => {
            const owned = isEndless || saveData.unlockedBikes.includes(b.id);
            const active = b.id === bike.id;
            return (
              <div
                key={b.id}
                className={`rounded-lg border p-2.5 transition ${
                  active ? 'border-[#e07a3f] bg-[#e07a3f]/15' : 'border-white/10 bg-white/4'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold text-[#f5f0e6]">{b.name}</div>
                    <div className="truncate text-[11px] text-[#b7b0a0]">{b.subtitle.split('·')[0].trim()}</div>
                  </div>
                  <span
                    className="mt-0.5 h-3.5 w-3.5 shrink-0 rounded-full border border-white/25"
                    style={{ backgroundColor: b.baseColor }}
                  />
                </div>
                {owned ? (
                  <button
                    type="button"
                    onClick={() => onSelectBike(b.id)}
                    className={`mt-2 w-full rounded py-1 font-display text-[11px] font-bold uppercase tracking-[0.12em] transition ${
                      active ? 'bg-[#e07a3f] text-[#141a17]' : 'bg-white/10 text-[#f5f0e6] hover:bg-white/18'
                    }`}
                  >
                    {active ? 'Selected' : 'Select'}
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={saveData.credits < b.price}
                    onClick={() => onBuyBike(b.id)}
                    className="mt-2 w-full rounded bg-[#4ea892] py-1 font-display text-[11px] font-bold uppercase tracking-[0.1em] text-[#121916] transition hover:brightness-110 disabled:cursor-not-allowed disabled:bg-white/10 disabled:text-[#8c877c]"
                  >
                    Unlock · {b.price} CR
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {/* Live Stats */}
        <div className="mb-4 space-y-1.5 border-t border-white/10 pt-3.5">
          {statRows.map((row) => (
            <div key={row.label}>
              <div className="mb-0.5 flex items-center justify-between text-[11px]">
                <span className="text-[#c9c2b2]">{row.label}</span>
                <span className="font-mono-tabular text-[#f5f0e6]">{row.value}</span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className={`h-full rounded-full transition-all duration-200 ${
                    isEndless ? 'bg-[#4ea892]' : 'bg-[#e07a3f]'
                  }`}
                  style={{ width: `${row.pct}%` }}
                />
              </div>
            </div>
          ))}
        </div>

        {isEndless ? (
          <div className="flex items-start gap-3 rounded-lg bg-white/6 p-4 text-xs text-[#c9c2b2]">
            <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#4ea892]" />
            <p className="leading-relaxed">
              Paint, styling decals, exhausts, mirrors, and upgrades are available in{' '}
              <strong className="text-[#f5f0e6]">Competitive</strong> and{' '}
              <strong className="text-[#f5f0e6]">Time Trial</strong> modes. Endless mode automatically equips every bike at full stats with unlimited nitro.
            </p>
          </div>
        ) : (
          <div className="border-t border-white/10 pt-3.5">
            {/* Clean Tab Strip */}
            <div className="mb-4 grid grid-cols-3 gap-1 border border-white/10 bg-white/4 p-1" role="tablist">
              {([
                { id: 'styling', label: 'Styling' },
                { id: 'paint', label: 'Paint' },
                { id: 'upgrades', label: 'Upgrades' },
              ] as { id: GarageTab; label: string }[]).map((t) => {
                const active = tab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setTab(t.id)}
                    className={`py-1.5 font-display text-[11px] font-bold uppercase tracking-[0.14em] transition ${
                      active ? 'bg-[#e07a3f] text-[#111618]' : 'text-[#c9c2b2] hover:text-white'
                    }`}
                  >
                    {t.label}
                  </button>
                );
              })}
            </div>

            {tab === 'styling' && (
              <div className="space-y-4">
                {/* Livery Decals */}
                <div>
                  <div className="mb-1.5 font-display text-[10px] font-semibold uppercase tracking-[0.16em] text-[#b7b0a0]">
                    Livery & Decals
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {LIVERY_STYLES.map((item) => {
                      const active = custom.livery === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => onUpdateCustom(bike.id, 'livery', item.id)}
                          className={`rounded border px-2.5 py-2 text-left transition ${
                            active
                              ? 'border-[#e07a3f] bg-[#e07a3f]/18 text-white'
                              : 'border-white/10 bg-white/4 text-[#cbd4d9] hover:border-white/25'
                          }`}
                        >
                          <div className="text-[11px] font-semibold">{item.label}</div>
                          <div className="text-[10px] text-[#9fb1bc]">{item.detail}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Exhaust Style */}
                <div>
                  <div className="mb-1.5 font-display text-[10px] font-semibold uppercase tracking-[0.16em] text-[#b7b0a0]">
                    Exhaust System
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {EXHAUST_STYLES.map((item) => {
                      const active = custom.exhaustStyle === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => onUpdateCustom(bike.id, 'exhaustStyle', item.id)}
                          className={`rounded border px-2.5 py-2 text-left transition ${
                            active
                              ? 'border-[#e07a3f] bg-[#e07a3f]/18 text-white'
                              : 'border-white/10 bg-white/4 text-[#cbd4d9] hover:border-white/25'
                          }`}
                        >
                          <div className="text-[11px] font-semibold">{item.label}</div>
                          <div className="text-[10px] text-[#9fb1bc]">{item.detail}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Windscreen Tint */}
                <div>
                  <div className="mb-1.5 font-display text-[10px] font-semibold uppercase tracking-[0.16em] text-[#b7b0a0]">
                    Windscreen Tint
                  </div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {WINDSCREEN_TINTS.map((item) => {
                      const active = custom.windscreenTint === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => onUpdateCustom(bike.id, 'windscreenTint', item.id)}
                          className={`flex flex-col items-center gap-1 rounded border py-2 transition ${
                            active
                              ? 'border-[#52d6be] bg-[#52d6be]/16 text-white'
                              : 'border-white/10 bg-white/4 text-[#cbd4d9] hover:border-white/25'
                          }`}
                        >
                          <span
                            className="h-3.5 w-6 rounded-sm border border-white/25"
                            style={{ backgroundColor: item.color, opacity: Math.min(1, item.opacity + 0.45) }}
                          />
                          <span className="text-[10px] font-semibold">{item.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Handlebar Grips */}
                <div>
                  <div className="mb-1.5 font-display text-[10px] font-semibold uppercase tracking-[0.16em] text-[#b7b0a0]">
                    Handlebar Grips
                  </div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {GRIP_STYLES.map((item) => {
                      const active = custom.gripStyle === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => onUpdateCustom(bike.id, 'gripStyle', item.id)}
                          className={`flex flex-col items-center gap-1 rounded border py-2 transition ${
                            active
                              ? 'border-[#52d6be] bg-[#52d6be]/16 text-white'
                              : 'border-white/10 bg-white/4 text-[#cbd4d9] hover:border-white/25'
                          }`}
                        >
                          <span
                            className="h-3 w-6 rounded-full border border-white/25"
                            style={{ backgroundColor: item.color }}
                          />
                          <span className="truncate px-1 text-[10px] font-semibold">{item.label.split(' ')[0]}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Mirrors */}
                <div>
                  <div className="mb-1.5 font-display text-[10px] font-semibold uppercase tracking-[0.16em] text-[#b7b0a0]">
                    Side Mirrors
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {MIRROR_STYLES.map((item) => {
                      const active = custom.mirrorStyle === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => onUpdateCustom(bike.id, 'mirrorStyle', item.id)}
                          className={`rounded border px-2.5 py-2 text-left transition ${
                            active
                              ? 'border-[#e07a3f] bg-[#e07a3f]/18 text-white'
                              : 'border-white/10 bg-white/4 text-[#cbd4d9] hover:border-white/25'
                          }`}
                        >
                          <div className="text-[11px] font-semibold">{item.label}</div>
                          <div className="text-[10px] text-[#9fb1bc]">{item.detail}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {tab === 'paint' && (
              <div className="space-y-3">
                {COLOR_FIELDS.map((field) => (
                  <div key={field.key}>
                    <div className="mb-1.5 text-[11px] text-[#b7b0a0]">{field.label}</div>
                    <div className="flex flex-wrap gap-1.5">
                      {PAINT_SWATCHES.map((sw) => {
                        const selected = colors[field.key].toLowerCase() === sw.hex.toLowerCase();
                        return (
                          <button
                            key={sw.hex}
                            type="button"
                            title={sw.name}
                            aria-label={`${field.label} color ${sw.name}`}
                            onClick={() => onUpdateColor(bike.id, field.key, sw.hex)}
                            className={`h-6 w-6 rounded-full border-2 transition ${
                              selected ? 'scale-110 border-[#f5f0e6]' : 'border-white/20 hover:scale-105'
                            }`}
                            style={{ backgroundColor: sw.hex }}
                          />
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {tab === 'upgrades' && (
              <div className="space-y-2.5">
                {UPGRADE_KEYS.map((key) => {
                  const info = UPGRADE_INFO[key];
                  const level = upgrades[key];
                  const isMax = level >= MAX_UPGRADE_LEVEL;
                  const cost = getUpgradeCost(key, level);
                  return (
                    <div key={key} className="flex items-center justify-between gap-3 rounded-lg bg-white/5 p-3">
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[#f5f0e6]">
                          {info.label} <span className="font-mono-tabular text-[#b7b0a0]">· Lv {level + 1}/5</span>
                        </div>
                        <div className="text-[11px] text-[#b7b0a0]">{info.detail}</div>
                      </div>
                      <button
                        type="button"
                        disabled={isMax || saveData.credits < cost}
                        onClick={() => onUpgradePart(bike.id, key)}
                        className="shrink-0 whitespace-nowrap rounded bg-[#e07a3f] px-3 py-1.5 font-display text-xs font-bold uppercase tracking-[0.08em] text-[#141a17] transition hover:brightness-110 disabled:cursor-not-allowed disabled:bg-white/10 disabled:text-[#8c877c]"
                      >
                        {isMax ? 'Maxed' : `${cost} CR`}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
