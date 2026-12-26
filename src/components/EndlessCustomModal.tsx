import { useMemo, useState } from 'react';
import { Check, RotateCcw, X } from 'lucide-react';
import { UiSoundKind } from '../game/audio';
import { ROADS, SEASONS, TERRAINS, WEATHERS, createDefaultEndlessPool } from '../game/catalog';
import {
  getRoadPreviewUrl,
  getSeasonPreviewUrl,
  getTerrainPreviewUrl,
  getWeatherPreviewUrl,
} from '../game/previews';
import { EndlessCustomPool, WeatherKind } from '../game/types';

interface EndlessCustomModalProps {
  pool: EndlessCustomPool;
  onChange: (next: EndlessCustomPool) => void;
  onClose: () => void;
  onApplyAndStart: () => void;
  onUiSound?: (kind: UiSoundKind) => void;
}

type TabKey = 'terrains' | 'roads' | 'seasons' | 'weather';

function toggleId<T extends string>(list: T[], id: T): T[] {
  if (list.includes(id)) {
    if (list.length <= 1) return list; // keep at least 1 selected per category
    return list.filter((item) => item !== id);
  }
  return [...list, id];
}

export function EndlessCustomModal({
  pool,
  onChange,
  onClose,
  onApplyAndStart,
  onUiSound,
}: EndlessCustomModalProps) {
  const [tab, setTab] = useState<TabKey>('terrains');

  // Generate & cache procedural preview thumbnails once on mount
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

  const selectAllCurrent = () => {
    if (tab === 'terrains') onChange({ ...pool, terrainIds: TERRAINS.map((t) => t.id) });
    else if (tab === 'roads') onChange({ ...pool, roadIds: ROADS.map((r) => r.id) });
    else if (tab === 'seasons') onChange({ ...pool, seasonIds: SEASONS.map((s) => s.id) });
    else onChange({ ...pool, weatherIds: WEATHERS.map((w) => w.id) });
  };

  const keepOneCurrent = () => {
    if (tab === 'terrains') onChange({ ...pool, terrainIds: [pool.terrainIds[0] ?? TERRAINS[0].id] });
    else if (tab === 'roads') onChange({ ...pool, roadIds: [pool.roadIds[0] ?? ROADS[0].id] });
    else if (tab === 'seasons') onChange({ ...pool, seasonIds: [pool.seasonIds[0] ?? SEASONS[0].id] });
    else onChange({ ...pool, weatherIds: [pool.weatherIds[0] ?? WEATHERS[0].id] });
  };

  const resetAll = () => onChange(createDefaultEndlessPool());

  return (
    <div className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-[#0d1210]/72 p-4 sm:p-6">
      <div className="hud-surface-warm flex max-h-[88vh] w-full max-w-[780px] flex-col overflow-hidden rounded-2xl border border-white/12 shadow-2xl">
        {/* Header */}
        <div className="motorsport-header flex items-start justify-between border-b border-white/10 px-6 pt-5 pb-4">
          <div>
            <h2 className="font-display text-2xl font-bold text-[#f4efe6]">Customize Endless Run</h2>
            <p className="mt-0.5 text-xs text-[#a8a397]">
              Pick the biomes, roads, seasons, and weather included in your Endless rotation
            </p>
          </div>
          <button
            type="button"
            onMouseEnter={() => onUiSound?.('hover')}
            onClick={() => {
              onUiSound?.('back');
              onClose();
            }}
            aria-label="Close customize endless modal"
            className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/8 text-[#f4efe6] transition hover:bg-white/16"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Category Tabs + Quick Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/8 px-6 py-3">
          <div className="flex flex-wrap items-center gap-1 rounded-xl bg-white/6 p-1" role="tablist">
            {(
              [
                ['terrains', `Terrains ${pool.terrainIds.length}/${TERRAINS.length}`],
                ['roads', `Roads ${pool.roadIds.length}/${ROADS.length}`],
                ['seasons', `Seasons ${pool.seasonIds.length}/${SEASONS.length}`],
                ['weather', `Weather ${pool.weatherIds.length}/${WEATHERS.length}`],
              ] as [TabKey, string][]
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={tab === key}
                onClick={() => setTab(key)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition whitespace-nowrap ${
                  tab === key ? 'bg-[#e07a3f] text-[#141a17]' : 'text-[#c9c2b2] hover:text-[#f5f0e6]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={selectAllCurrent}
              className="rounded-lg bg-white/8 px-2.5 py-1.5 text-[11px] font-medium text-[#f5f0e6] transition hover:bg-white/16 whitespace-nowrap"
            >
              Select All
            </button>
            <button
              type="button"
              onClick={keepOneCurrent}
              className="rounded-lg bg-white/8 px-2.5 py-1.5 text-[11px] font-medium text-[#c9c2b2] transition hover:bg-white/16 whitespace-nowrap"
            >
              Only One
            </button>
            <button
              type="button"
              onClick={resetAll}
              title="Reset all pools to default"
              className="flex items-center gap-1 rounded-lg bg-white/8 px-2.5 py-1.5 text-[11px] font-medium text-[#c9c2b2] transition hover:bg-white/16 whitespace-nowrap"
            >
              <RotateCcw className="h-3 w-3" />
              <span>Reset</span>
            </button>
          </div>
        </div>

        {/* Scrollable Illustrated Option Grid */}
        <div className="cozy-scroll flex-1 overflow-y-auto px-6 py-4">
          {tab === 'terrains' && (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
              {TERRAINS.map((t) => {
                const selected = pool.terrainIds.includes(t.id);
                return (
                  <button
                    key={t.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => onChange({ ...pool, terrainIds: toggleId(pool.terrainIds, t.id) })}
                    className={`group relative overflow-hidden rounded-xl border text-left transition ${
                      selected
                        ? 'border-[#e07a3f] bg-[#e07a3f]/14 ring-1 ring-[#e07a3f]/50'
                        : 'border-white/10 bg-white/4 opacity-70 hover:opacity-100'
                    }`}
                  >
                    <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#1b2420]">
                      <img
                        src={terrainPreviews[t.id]}
                        alt={t.name}
                        className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                      />
                      <span
                        className={`absolute top-1.5 right-1.5 flex h-5 w-5 items-center justify-center rounded-full border transition ${
                          selected
                            ? 'border-[#e07a3f] bg-[#e07a3f] text-[#141a17]'
                            : 'border-white/45 bg-black/45 text-transparent'
                        }`}
                      >
                        <Check className="h-3 w-3" strokeWidth={3} />
                      </span>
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
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
              {ROADS.map((r) => {
                const selected = pool.roadIds.includes(r.id);
                return (
                  <button
                    key={r.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => onChange({ ...pool, roadIds: toggleId(pool.roadIds, r.id) })}
                    className={`group relative overflow-hidden rounded-xl border text-left transition ${
                      selected
                        ? 'border-[#e07a3f] bg-[#e07a3f]/14 ring-1 ring-[#e07a3f]/50'
                        : 'border-white/10 bg-white/4 opacity-70 hover:opacity-100'
                    }`}
                  >
                    <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#1b2420]">
                      <img
                        src={roadPreviews[r.id]}
                        alt={r.name}
                        className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                      />
                      <span
                        className={`absolute top-1.5 right-1.5 flex h-5 w-5 items-center justify-center rounded-full border transition ${
                          selected
                            ? 'border-[#e07a3f] bg-[#e07a3f] text-[#141a17]'
                            : 'border-white/45 bg-black/45 text-transparent'
                        }`}
                      >
                        <Check className="h-3 w-3" strokeWidth={3} />
                      </span>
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
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {SEASONS.map((s) => {
                const selected = pool.seasonIds.includes(s.id);
                return (
                  <button
                    key={s.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => onChange({ ...pool, seasonIds: toggleId(pool.seasonIds, s.id) })}
                    className={`group relative overflow-hidden rounded-xl border text-left transition ${
                      selected
                        ? 'border-[#e07a3f] bg-[#e07a3f]/14 ring-1 ring-[#e07a3f]/50'
                        : 'border-white/10 bg-white/4 opacity-70 hover:opacity-100'
                    }`}
                  >
                    <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#1b2420]">
                      <img
                        src={seasonPreviews[s.id]}
                        alt={s.name}
                        className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                      />
                      <span
                        className={`absolute top-1.5 right-1.5 flex h-5 w-5 items-center justify-center rounded-full border transition ${
                          selected
                            ? 'border-[#e07a3f] bg-[#e07a3f] text-[#141a17]'
                            : 'border-white/45 bg-black/45 text-transparent'
                        }`}
                      >
                        <Check className="h-3 w-3" strokeWidth={3} />
                      </span>
                    </div>
                    <div className="px-3 py-2">
                      <div className="truncate text-xs font-semibold text-[#f5f0e6]">{s.name}</div>
                      <div className="mt-0.5 line-clamp-1 text-[10px] text-[#b7b0a0]">{s.description}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {tab === 'weather' && (
            <div className="grid grid-cols-2 gap-3">
              {WEATHERS.map((w) => {
                const selected = pool.weatherIds.includes(w.id);
                return (
                  <button
                    key={w.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() =>
                      onChange({
                        ...pool,
                        weatherIds: toggleId<WeatherKind>(pool.weatherIds, w.id),
                      })
                    }
                    className={`group relative overflow-hidden rounded-xl border text-left transition ${
                      selected
                        ? 'border-[#e07a3f] bg-[#e07a3f]/14 ring-1 ring-[#e07a3f]/50'
                        : 'border-white/10 bg-white/4 opacity-70 hover:opacity-100'
                    }`}
                  >
                    <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#1b2420]">
                      <img
                        src={weatherPreviews[w.id]}
                        alt={w.name}
                        className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                      />
                      <span
                        className={`absolute top-1.5 right-1.5 flex h-5 w-5 items-center justify-center rounded-full border transition ${
                          selected
                            ? 'border-[#e07a3f] bg-[#e07a3f] text-[#141a17]'
                            : 'border-white/45 bg-black/45 text-transparent'
                        }`}
                      >
                        <Check className="h-3 w-3" strokeWidth={3} />
                      </span>
                    </div>
                    <div className="px-3 py-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-xs font-semibold text-[#f5f0e6]">{w.name}</span>
                        <span className="font-mono-tabular shrink-0 text-[10px] text-[#4ea892]">
                          Grip {Math.round(w.gripMult * 100)}%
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

        {/* Footer CTA */}
        <div className="flex items-center justify-between gap-3 border-t border-white/10 px-6 py-4">
          <span className="text-[11px] text-[#b7b0a0]">
            {pool.terrainIds.length} terrains · {pool.roadIds.length} roads · {pool.seasonIds.length} seasons ·{' '}
            {pool.weatherIds.length} weather
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onMouseEnter={() => onUiSound?.('hover')}
              onClick={() => {
                onUiSound?.('back');
                onClose();
              }}
              className="rounded-md bg-white/8 px-4 py-2 text-xs font-semibold text-[#f4efe6] transition hover:bg-white/16"
            >
              Done
            </button>
            <button
              type="button"
              onMouseEnter={() => onUiSound?.('hover')}
              onClick={() => {
                onUiSound?.('start');
                onApplyAndStart();
              }}
              className="launch-btn bg-[#f4efe6] px-6 py-2 text-xs font-extrabold uppercase tracking-wider text-[#101615] transition hover:bg-white"
            >
              Start Custom Ride
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
