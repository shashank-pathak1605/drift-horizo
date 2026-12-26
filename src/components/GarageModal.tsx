import { Lock, RotateCw, X } from 'lucide-react';
import { UiSoundKind } from '../game/audio';
import {
  BIKES,
  MAX_UPGRADE_LEVEL,
  PAINT_SWATCHES,
  UPGRADE_INFO,
  computeEffectiveStats,
  getBike,
  getDefaultColorsForBike,
  getDefaultUpgrades,
  getUpgradeCost,
} from '../game/catalog';
import { BikeColors, GameMode, SaveData, UpgradeKey } from '../game/types';

interface GarageModalProps {
  mode: GameMode;
  saveData: SaveData;
  onClose: () => void;
  onSelectBike: (bikeId: string) => void;
  onBuyBike: (bikeId: string) => void;
  onUpdateColor: (bikeId: string, field: keyof BikeColors, hex: string) => void;
  onUpgradePart: (bikeId: string, key: UpgradeKey) => void;
  onRotatePreview: () => void;
  onUiSound?: (kind: UiSoundKind) => void;
}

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
  onUpgradePart,
  onRotatePreview,
  onUiSound,
}: GarageModalProps) {
  const isEndless = mode === 'endless';
  const bike = getBike(saveData.selectedBikeId);
  const colors = isEndless
    ? getDefaultColorsForBike(bike)
    : saveData.bikeColors[bike.id] ?? getDefaultColorsForBike(bike);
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
        onMouseEnter={() => onUiSound?.('hover')}
        onClick={() => {
          onUiSound?.('click');
          onRotatePreview();
        }}
        aria-label="Rotate bike preview"
        className="pointer-events-auto absolute bottom-6 left-6 hud-surface flex items-center gap-2 rounded-lg px-4 py-2.5 text-xs font-semibold uppercase tracking-wider text-[#f4efe6] transition hover:border-[#e07a3f]/65"
      >
        <RotateCw className="h-3.5 w-3.5 text-[#e07a3f]" />
        <span>Rotate Bike</span>
      </button>

      <div className="pointer-events-auto cozy-scroll hud-surface-warm max-h-[88vh] w-full max-w-[448px] overflow-y-auto rounded-xl p-0">
        <div className="motorsport-header flex items-start justify-between border-b border-white/10 px-6 py-4">
          <div>
            <h2 className="font-display text-2xl font-bold text-[#f4efe6]">Bike Garage</h2>
            <p className="text-xs text-[#a8a397]">
              {isEndless ? 'Endless mode · All bikes unlocked at max stats' : `Credits: ${saveData.credits} CR`}
            </p>
          </div>
          <button
            type="button"
            onMouseEnter={() => onUiSound?.('hover')}
            onClick={() => {
              onUiSound?.('back');
              onClose();
            }}
            aria-label="Close garage"
            className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/8 text-[#f4efe6] transition hover:bg-white/15"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="p-6">

        {/* Bike Selector */}
        <div className="mb-5 grid grid-cols-2 gap-2">
          {BIKES.map((b) => {
            const owned = isEndless || saveData.unlockedBikes.includes(b.id);
            const active = b.id === bike.id;
            return (
              <div
                key={b.id}
                className={`rounded-xl border p-3 transition ${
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
                    onMouseEnter={() => onUiSound?.('hover')}
                    onClick={() => {
                      onUiSound?.('confirm');
                      onSelectBike(b.id);
                    }}
                    className={`mt-2.5 w-full rounded-md py-1.5 text-xs font-bold uppercase tracking-wider transition ${
                      active ? 'bg-[#e07a3f] text-[#111716]' : 'bg-white/10 text-[#f4efe6] hover:bg-white/18'
                    }`}
                  >
                    {active ? 'Selected' : 'Select'}
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={saveData.credits < b.price}
                    onMouseEnter={() => onUiSound?.('hover')}
                    onClick={() => {
                      onUiSound?.('unlock');
                      onBuyBike(b.id);
                    }}
                    className="mt-2.5 w-full rounded-md bg-[#4ea892] py-1.5 text-xs font-bold text-[#0f1615] transition hover:brightness-110 disabled:cursor-not-allowed disabled:bg-white/10 disabled:text-[#8c877c]"
                  >
                    Unlock · {b.price} CR
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {/* Live Stats */}
        <div className="mb-5 space-y-2 border-t border-white/10 pt-4">
          {statRows.map((row) => (
            <div key={row.label}>
              <div className="mb-1 flex items-center justify-between text-xs">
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
          <div className="flex items-start gap-3 rounded-xl bg-white/6 p-4 text-xs text-[#c9c2b2]">
            <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#4ea892]" />
            <p className="leading-relaxed">
              Paint customization and part upgrades are available in <strong className="text-[#f5f0e6]">Competitive</strong> and{' '}
              <strong className="text-[#f5f0e6]">Time Trial</strong> modes. Endless mode automatically equips every bike at full stats with unlimited nitro.
            </p>
          </div>
        ) : (
          <>
            {/* Color Customization */}
            <div className="mb-5 border-t border-white/10 pt-4">
              <h3 className="mb-3 text-sm font-semibold text-[#f5f0e6]">Paint & Rider Colors</h3>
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
                            onMouseEnter={() => onUiSound?.('hover')}
                            onClick={() => {
                              onUiSound?.('click');
                              onUpdateColor(bike.id, field.key, sw.hex);
                            }}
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
            </div>

            {/* Part Upgrades */}
            <div className="border-t border-white/10 pt-4">
              <h3 className="mb-3 text-sm font-semibold text-[#f5f0e6]">Part Upgrades</h3>
              <div className="space-y-2.5">
                {UPGRADE_KEYS.map((key) => {
                  const info = UPGRADE_INFO[key];
                  const level = upgrades[key];
                  const isMax = level >= MAX_UPGRADE_LEVEL;
                  const cost = getUpgradeCost(key, level);
                  return (
                    <div key={key} className="flex items-center justify-between gap-3 rounded-xl bg-white/5 p-3">
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[#f5f0e6]">
                          {info.label} <span className="font-mono-tabular text-[#b7b0a0]">· Lv {level + 1}/5</span>
                        </div>
                        <div className="text-[11px] text-[#b7b0a0]">{info.detail}</div>
                      </div>
                      <button
                        type="button"
                        disabled={isMax || saveData.credits < cost}
                        onMouseEnter={() => onUiSound?.('hover')}
                        onClick={() => {
                          onUiSound?.('upgrade');
                          onUpgradePart(bike.id, key);
                        }}
                        className="shrink-0 rounded-md bg-[#e07a3f] px-3 py-1.5 text-xs font-bold text-[#111716] transition hover:brightness-110 disabled:cursor-not-allowed disabled:bg-white/10 disabled:text-[#8c877c] whitespace-nowrap"
                      >
                        {isMax ? 'Maxed' : `${cost} CR`}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </>
        )}
        </div>
      </div>
    </div>
  );
}
