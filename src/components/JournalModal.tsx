import { useState } from 'react';
import { Award, Check, Compass, Lock, MapPin, X } from 'lucide-react';
import { ROADS, TERRAINS } from '../game/catalog';
import { LANDMARK_LIST, ROUTE_STAMPS } from '../game/landmarks';
import { SaveData } from '../game/types';

interface JournalModalProps {
  saveData: SaveData;
  onClose: () => void;
}

type JournalTab = 'landmarks' | 'atlas' | 'stamps';

export function JournalModal({ saveData, onClose }: JournalModalProps) {
  const [tab, setTab] = useState<JournalTab>('landmarks');
  const foundLandmarks = new Set(saveData.discoveredLandmarks ?? []);
  const foundTerrains = new Set(saveData.discoveredTerrains ?? []);
  const foundRoads = new Set(saveData.discoveredRoads ?? []);
  const earnedStamps = new Set(saveData.routeStamps ?? []);

  const totalProgress = foundLandmarks.size + foundTerrains.size + foundRoads.size + earnedStamps.size;
  const maxProgress = LANDMARK_LIST.length + TERRAINS.length + ROADS.length + ROUTE_STAMPS.length;
  const pct = Math.round((totalProgress / Math.max(1, maxProgress)) * 100);

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex items-center justify-center p-4">
      <div className="pointer-events-auto cozy-scroll hud-surface-warm max-h-[86vh] w-full max-w-[600px] overflow-y-auto rounded-2xl p-6">
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            <div className="font-display text-[10px] font-bold uppercase tracking-[0.22em] text-[#52d6be]">
              Rider Atlas
            </div>
            <h2 className="font-display text-2xl font-bold uppercase italic text-[#f5f0e6]">
              Ride Journal
            </h2>
            <p className="mt-0.5 text-xs text-[#b7b0a0]">
              {foundLandmarks.size}/{LANDMARK_LIST.length} Landmarks · {foundTerrains.size}/{TERRAINS.length} Terrains ·{' '}
              {earnedStamps.size}/{ROUTE_STAMPS.length} Stamps
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close journal"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/8 text-[#f5f0e6] hover:bg-white/15"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Overall Completion Bar */}
        <div className="mb-4">
          <div className="mb-1 flex items-center justify-between text-[11px] font-medium text-[#cfdbe2]">
            <span>Journal Completion</span>
            <span className="font-mono-tabular text-[#52d6be]">{pct}%</span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full bg-[#52d6be] transition-[width] duration-300"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>

        {/* Tabs */}
        <div className="mb-4 grid grid-cols-3 gap-1.5" role="tablist">
          {(
            [
              { id: 'landmarks', label: 'Landmarks', icon: MapPin, count: `${foundLandmarks.size}/${LANDMARK_LIST.length}` },
              { id: 'atlas', label: 'Biomes & Roads', icon: Compass, count: `${foundTerrains.size + foundRoads.size}/${TERRAINS.length + ROADS.length}` },
              { id: 'stamps', label: 'Route Stamps', icon: Award, count: `${earnedStamps.size}/${ROUTE_STAMPS.length}` },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(item.id)}
                className={`race-chamfer-sm flex items-center justify-center gap-1.5 border py-2 font-display text-[10px] font-bold uppercase tracking-[0.1em] transition ${
                  active
                    ? 'border-[#f2944a] bg-[#f2944a]/18 text-white'
                    : 'border-white/10 bg-white/4 text-[#aebbc3] hover:border-white/25 hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{item.label}</span>
                <span className="font-mono-tabular text-[9px] text-[#52d6be]">{item.count}</span>
              </button>
            );
          })}
        </div>

        {/* Tab Content */}
        {tab === 'landmarks' && (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {LANDMARK_LIST.map((lm) => {
              const unlocked = foundLandmarks.has(lm.kind);
              const terrainName = TERRAINS.find((t) => t.id === lm.terrainId)?.name ?? lm.terrainId;
              return (
                <div
                  key={lm.kind}
                  className={`flex items-start gap-3 rounded-xl border p-3 ${
                    unlocked
                      ? 'border-[#52d6be]/40 bg-[#52d6be]/8'
                      : 'border-white/8 bg-white/3 opacity-75'
                  }`}
                >
                  <div
                    className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md ${
                      unlocked ? 'bg-[#52d6be] text-[#091214]' : 'bg-white/8 text-[#7e8d96]'
                    }`}
                  >
                    {unlocked ? <Check className="h-3.5 w-3.5" /> : <Lock className="h-3 w-3" />}
                  </div>
                  <div className="min-w-0">
                    <div className="truncate font-display text-xs font-bold uppercase tracking-wide text-white">
                      {lm.name}
                    </div>
                    <div className="text-[10px] font-medium text-[#f2944a]">{terrainName}</div>
                    <div className="mt-0.5 text-[10px] leading-snug text-[#b7c4cc]">{lm.detail}</div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {tab === 'atlas' && (
          <div className="space-y-4">
            <div>
              <h3 className="mb-2 font-display text-xs font-bold uppercase tracking-[0.14em] text-[#f2944a]">
                Terrains ({foundTerrains.size}/{TERRAINS.length})
              </h3>
              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                {TERRAINS.map((t) => {
                  const visited = foundTerrains.has(t.id);
                  return (
                    <div
                      key={t.id}
                      className={`rounded-lg border px-2.5 py-2 text-[10px] ${
                        visited
                          ? 'border-[#52d6be]/40 bg-[#52d6be]/10 text-white'
                          : 'border-white/8 bg-white/3 text-[#7e8e97]'
                      }`}
                    >
                      <div className="truncate font-semibold">{t.name}</div>
                      <div className="text-[9px] uppercase tracking-wider opacity-75">
                        {visited ? 'Visited' : 'Undiscovered'}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div>
              <h3 className="mb-2 font-display text-xs font-bold uppercase tracking-[0.14em] text-[#52d6be]">
                Roads ({foundRoads.size}/{ROADS.length})
              </h3>
              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                {ROADS.map((r) => {
                  const visited = foundRoads.has(r.id);
                  return (
                    <div
                      key={r.id}
                      className={`rounded-lg border px-2.5 py-2 text-[10px] ${
                        visited
                          ? 'border-[#f4c96b]/40 bg-[#f4c96b]/10 text-white'
                          : 'border-white/8 bg-white/3 text-[#7e8e97]'
                      }`}
                    >
                      <div className="truncate font-semibold">{r.name}</div>
                      <div className="text-[9px] uppercase tracking-wider opacity-75">
                        {visited ? 'Ridden' : 'Unridden'}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {tab === 'stamps' && (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {ROUTE_STAMPS.map((st) => {
              const earned = earnedStamps.has(st.id);
              return (
                <div
                  key={st.id}
                  className={`flex items-center gap-3 rounded-xl border p-3 ${
                    earned ? 'bg-white/6' : 'border-white/8 bg-white/3 opacity-65'
                  }`}
                  style={earned ? { borderColor: `${st.color}66` } : undefined}
                >
                  <div
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border"
                    style={
                      earned
                        ? { backgroundColor: `${st.color}22`, borderColor: st.color, color: st.color }
                        : { backgroundColor: 'rgba(255,255,255,0.05)', borderColor: 'rgba(255,255,255,0.1)', color: '#7b8a93' }
                    }
                  >
                    <Award className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="truncate font-display text-xs font-bold uppercase tracking-wide text-white">
                      {st.name}
                    </div>
                    <div className="text-[10px] text-[#b7c4cc]">{st.detail}</div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
