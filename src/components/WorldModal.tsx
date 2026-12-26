import { useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { UiSoundKind } from '../game/audio';
import { ROADS, SEASONS, TERRAINS, WEATHERS } from '../game/catalog';
import {
  getRoadPreviewUrl,
  getSeasonPreviewUrl,
  getTerrainPreviewUrl,
  getWeatherPreviewUrl,
} from '../game/previews';
import { WorldSelection } from '../game/types';

interface WorldModalProps {
  world: WorldSelection;
  onChange: (next: WorldSelection) => void;
  onClose: () => void;
  onUiSound?: (kind: UiSoundKind) => void;
}

type TabKey = 'terrains' | 'roads' | 'seasons' | 'weather';

export function WorldModal({ world, onChange, onClose, onUiSound }: WorldModalProps) {
  const [tab, setTab] = useState<TabKey>('terrains');

  const terrainPreviews = useMemo(
    () => Object.fromEntries(TERRAINS.map((t) => [t.id, getTerrainPreviewUrl(t)])),
    [],
  );
  const roadPreviews = useMemo(
    () => Object.fromEntries(ROADS.map((r) => [r.id, getRoadPreviewUrl(r)])),
    [],
  );
  const seasonPreviews = useMemo(
    () => Object.fromEntries(SEASONS.map((s) => [s.id, getSeasonPreviewUrl(s)])),
    [],
  );
  const weatherPreviews = useMemo(
    () => Object.fromEntries(WEATHERS.map((w) => [w.id, getWeatherPreviewUrl(w)])),
    [],
  );

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex items-center justify-end p-4 sm:p-8">
      <div className="pointer-events-auto cozy-scroll hud-surface-warm max-h-[86vh] w-full max-w-[500px] overflow-y-auto rounded-xl p-0">
        <div className="motorsport-header flex items-start justify-between border-b border-white/10 px-6 py-4">
          <div>
            <h2 className="font-display text-2xl font-bold text-[#f4efe6]">World Selector</h2>
            <p className="text-xs text-[#a8a397]">Preview live scenery behind this panel</p>
          </div>
          <button
            type="button"
            onMouseEnter={() => onUiSound?.('hover')}
            onClick={() => {
              onUiSound?.('back');
              onClose();
            }}
            aria-label="Close world selector"
            className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/8 text-[#f4efe6] transition hover:bg-white/15"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-6">
        {/* Tab Bar */}
        <div className="mb-4 grid grid-cols-4 gap-1 rounded-lg bg-white/6 p-1">
          {(
            [
              ['terrains', `Terrains (${TERRAINS.length})`],
              ['roads', `Roads (${ROADS.length})`],
              ['seasons', `Seasons (${SEASONS.length})`],
              ['weather', `Weather (${WEATHERS.length})`],
            ] as [TabKey, string][]
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onMouseEnter={() => onUiSound?.('hover')}
              onClick={() => {
                onUiSound?.('click');
                setTab(key);
              }}
              className={`rounded-md py-1.5 text-[11px] font-semibold transition whitespace-nowrap ${
                tab === key ? 'bg-[#e07a3f] text-[#111716]' : 'text-[#c9c2b2] hover:text-[#f4efe6]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {tab === 'terrains' && (
          <div className="grid grid-cols-2 gap-2.5">
            {TERRAINS.map((t) => {
              const active = world.terrainId === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onMouseEnter={() => onUiSound?.('hover')}
                  onClick={() => {
                    onUiSound?.('confirm');
                    onChange({ ...world, terrainId: t.id });
                  }}
                  className={`group overflow-hidden rounded-xl border text-left transition ${
                    active ? 'border-[#e07a3f] bg-[#e07a3f]/16' : 'border-white/10 bg-white/4 hover:bg-white/8'
                  }`}
                >
                  <div className="aspect-[16/9] w-full overflow-hidden bg-[#1a221f]">
                    <img
                      src={terrainPreviews[t.id]}
                      alt={t.name}
                      className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                    />
                  </div>
                  <div className="px-2.5 py-2">
                    <div className="truncate text-xs font-semibold text-[#f5f0e6]">{t.name}</div>
                    <div className="mt-0.5 line-clamp-1 text-[10px] text-[#b7b0a0]">{t.description}</div>
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {tab === 'roads' && (
          <div className="grid grid-cols-2 gap-2.5">
            {ROADS.map((r) => {
              const active = world.roadId === r.id;
              return (
                <button
                  key={r.id}
                  type="button"
                  onMouseEnter={() => onUiSound?.('hover')}
                  onClick={() => {
                    onUiSound?.('confirm');
                    onChange({ ...world, roadId: r.id });
                  }}
                  className={`group overflow-hidden rounded-xl border text-left transition ${
                    active ? 'border-[#e07a3f] bg-[#e07a3f]/16' : 'border-white/10 bg-white/4 hover:bg-white/8'
                  }`}
                >
                  <div className="aspect-[16/9] w-full overflow-hidden bg-[#1a221f]">
                    <img
                      src={roadPreviews[r.id]}
                      alt={r.name}
                      className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                    />
                  </div>
                  <div className="px-2.5 py-2">
                    <div className="flex items-center justify-between gap-1">
                      <span className="truncate text-xs font-semibold text-[#f5f0e6]">{r.name}</span>
                      <span className="font-mono-tabular shrink-0 text-[10px] text-[#4ea892]">
                        {Math.round(r.grip * 100)}%
                      </span>
                    </div>
                    <div className="mt-0.5 line-clamp-1 text-[10px] text-[#b7b0a0]">{r.description}</div>
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {tab === 'seasons' && (
          <div className="grid grid-cols-2 gap-2.5">
            {SEASONS.map((s) => {
              const active = world.seasonId === s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  onMouseEnter={() => onUiSound?.('hover')}
                  onClick={() => {
                    onUiSound?.('confirm');
                    onChange({ ...world, seasonId: s.id });
                  }}
                  className={`group overflow-hidden rounded-xl border text-left transition ${
                    active ? 'border-[#e07a3f] bg-[#e07a3f]/16' : 'border-white/10 bg-white/4 hover:bg-white/8'
                  }`}
                >
                  <div className="aspect-[16/9] w-full overflow-hidden bg-[#1a221f]">
                    <img
                      src={seasonPreviews[s.id]}
                      alt={s.name}
                      className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                    />
                  </div>
                  <div className="px-2.5 py-2">
                    <div className="truncate text-xs font-semibold text-[#f5f0e6]">{s.name}</div>
                    <div className="mt-0.5 line-clamp-1 text-[10px] text-[#b7b0a0]">{s.description}</div>
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {tab === 'weather' && (
          <div className="grid grid-cols-2 gap-2.5">
            {WEATHERS.map((w) => {
              const active = world.weatherId === w.id;
              return (
                <button
                  key={w.id}
                  type="button"
                  onMouseEnter={() => onUiSound?.('hover')}
                  onClick={() => {
                    onUiSound?.('confirm');
                    onChange({ ...world, weatherId: w.id });
                  }}
                  className={`group overflow-hidden rounded-xl border text-left transition ${
                    active ? 'border-[#e07a3f] bg-[#e07a3f]/16' : 'border-white/10 bg-white/4 hover:bg-white/8'
                  }`}
                >
                  <div className="aspect-[16/9] w-full overflow-hidden bg-[#1a221f]">
                    <img
                      src={weatherPreviews[w.id]}
                      alt={w.name}
                      className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                    />
                  </div>
                  <div className="px-2.5 py-2">
                    <div className="flex items-center justify-between gap-1">
                      <span className="truncate text-xs font-semibold text-[#f5f0e6]">{w.name}</span>
                      <span className="font-mono-tabular shrink-0 text-[10px] text-[#4ea892]">
                        {Math.round(w.gripMult * 100)}%
                      </span>
                    </div>
                    <div className="mt-0.5 line-clamp-1 text-[10px] text-[#b7b0a0]">{w.description}</div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
        </div>
      </div>
    </div>
  );
}
