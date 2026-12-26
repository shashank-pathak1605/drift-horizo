import { Bike, Compass, Maximize2, Minimize2, SlidersHorizontal, Trophy, Volume2, VolumeX } from 'lucide-react';
import {
  CHAMPIONSHIP_STAGES,
  DIFFICULTIES,
  getBike,
  getDifficulty,
  getRoad,
  getSeason,
  getTerrain,
  getWeather,
} from '../game/catalog';
import { DifficultyId, EndlessCustomPool, EndlessVariant, GameMode, WorldSelection } from '../game/types';

interface TitleOverlayProps {
  mode: GameMode;
  onSelectMode: (mode: GameMode) => void;
  endlessVariant: EndlessVariant;
  onSelectEndlessVariant: (variant: EndlessVariant) => void;
  endlessPool: EndlessCustomPool;
  onOpenEndlessCustom: () => void;
  difficultyId: DifficultyId;
  onSelectDifficulty: (id: DifficultyId) => void;
  selectedStageRound: number;
  onSelectStageRound: (round: number) => void;
  selectedBikeId: string;
  world: WorldSelection;
  credits: number;
  muted: boolean;
  isFullscreen: boolean;
  onToggleMute: () => void;
  onToggleFullscreen: () => void;
  onStart: () => void;
  onOpenGarage: () => void;
  onOpenWorld: () => void;
  onOpenLeaderboard: () => void;
}

export function TitleOverlay({
  mode,
  onSelectMode,
  endlessVariant,
  onSelectEndlessVariant,
  endlessPool,
  onOpenEndlessCustom,
  difficultyId,
  onSelectDifficulty,
  selectedStageRound,
  onSelectStageRound,
  selectedBikeId,
  world,
  credits,
  muted,
  isFullscreen,
  onToggleMute,
  onToggleFullscreen,
  onStart,
  onOpenGarage,
  onOpenWorld,
  onOpenLeaderboard,
}: TitleOverlayProps) {
  const bike = getBike(selectedBikeId);
  const terrain = getTerrain(world.terrainId);
  const road = getRoad(world.roadId);
  const season = getSeason(world.seasonId);
  const weather = getWeather(world.weatherId);
  const stage = CHAMPIONSHIP_STAGES[selectedStageRound - 1] ?? CHAMPIONSHIP_STAGES[0];
  const difficulty = getDifficulty(difficultyId);

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-5 sm:p-8 lg:p-10">
      {/* Top Row: Quiet Right Utility Buttons */}
      <div className="flex items-start justify-between">
        <div />
        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            className="hud-surface flex h-10 w-10 items-center justify-center rounded-lg text-[#f5f0e6] transition hover:border-[#e07a3f]/60 hover:text-[#e07a3f]"
          >
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={onToggleFullscreen}
            aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
            className="hud-surface flex h-10 w-10 items-center justify-center rounded-lg text-[#f5f0e6] transition hover:border-[#e07a3f]/60 hover:text-[#e07a3f]"
          >
            {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Main Left-Anchored Lockup over Calm Negative Space */}
      <div className="pointer-events-auto max-w-[440px] rounded-2xl hud-surface-warm p-6 sm:p-7">
        {/* Custom Inline SVG Emblem Lockup */}
        <div className="mb-5">
          <svg
            viewBox="0 0 360 72"
            className="h-14 w-auto sm:h-16"
            role="img"
            aria-label="Horizon Drift"
          >
            <g>
              <circle cx="32" cy="36" r="24" fill="#e07a3f" opacity="0.2" />
              <path
                d="M12 44 C20 26, 36 24, 52 38"
                fill="none"
                stroke="#f5f0e6"
                strokeWidth="3.2"
                strokeLinecap="round"
              />
              <circle cx="20" cy="46" r="6.5" fill="none" stroke="#e07a3f" strokeWidth="3" />
              <circle cx="44" cy="46" r="6.5" fill="none" stroke="#e07a3f" strokeWidth="3" />
              <path d="M18 32 L38 28 L44 38" fill="none" stroke="#4ea892" strokeWidth="2.8" strokeLinecap="round" />
              <line x1="6" y1="53" x2="58" y2="53" stroke="#f5f0e6" strokeWidth="1.5" opacity="0.45" />
            </g>
            <text
              x="72"
              y="39"
              fill="#f5f0e6"
              style={{ fontFamily: 'Fraunces, Georgia, serif', fontWeight: 700, fontSize: '34px', letterSpacing: '-0.02em' }}
            >
              Horizon Drift
            </text>
            <text
              x="74"
              y="58"
              fill="#c9c2b2"
              style={{ fontFamily: 'Plus Jakarta Sans, sans-serif', fontWeight: 500, fontSize: '12px', letterSpacing: '0.04em' }}
            >
              16 Terrains · 8 Roads · 6 Seasons · 4 Weathers
            </text>
          </svg>
        </div>

        {/* 4 Game Modes */}
        <div className="mb-4 grid grid-cols-2 gap-2" role="tablist" aria-label="Game modes">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'endless'}
            onClick={() => onSelectMode('endless')}
            className={`rounded-xl px-3.5 py-2.5 text-left transition ${
              mode === 'endless'
                ? 'bg-[#e07a3f] text-[#141a17]'
                : 'bg-white/6 text-[#f5f0e6] hover:bg-white/12'
            }`}
          >
            <div className="text-sm font-semibold whitespace-nowrap">Endless</div>
            <div className={`text-[11px] leading-tight ${mode === 'endless' ? 'text-[#1c2421]/85' : 'text-[#b7b0a0]'}`}>
              Max stats · Free roam
            </div>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={mode === 'competitive'}
            onClick={() => onSelectMode('competitive')}
            className={`rounded-xl px-3.5 py-2.5 text-left transition ${
              mode === 'competitive'
                ? 'bg-[#e07a3f] text-[#141a17]'
                : 'bg-white/6 text-[#f5f0e6] hover:bg-white/12'
            }`}
          >
            <div className="text-sm font-semibold whitespace-nowrap">Competitive</div>
            <div className={`text-[11px] leading-tight ${mode === 'competitive' ? 'text-[#1c2421]/85' : 'text-[#b7b0a0]'}`}>
              AI Championship
            </div>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={mode === 'timetrial'}
            onClick={() => onSelectMode('timetrial')}
            className={`rounded-xl px-3.5 py-2.5 text-left transition ${
              mode === 'timetrial'
                ? 'bg-[#e07a3f] text-[#141a17]'
                : 'bg-white/6 text-[#f5f0e6] hover:bg-white/12'
            }`}
          >
            <div className="text-sm font-semibold whitespace-nowrap">Time Trial</div>
            <div className={`text-[11px] leading-tight ${mode === 'timetrial' ? 'text-[#1c2421]/85' : 'text-[#b7b0a0]'}`}>
              Race the clock
            </div>
          </button>

          <button
            type="button"
            disabled
            aria-label="Online mode coming soon"
            className="cursor-not-allowed rounded-xl bg-white/4 px-3.5 py-2.5 text-left text-[#8c877c]"
          >
            <div className="text-sm font-semibold whitespace-nowrap">Online</div>
            <div className="text-[11px] leading-tight text-[#8c877c]">Coming soon</div>
          </button>
        </div>

        {/* Mode-specific controls: Endless (Random/Customize), Competitive (Rounds + Difficulty), Time Trial (World + Difficulty) */}
        {mode === 'endless' ? (
          <div className="mb-4">
            <div className="mb-2 grid grid-cols-2 gap-1.5 rounded-xl bg-white/6 p-1">
              <button
                type="button"
                aria-pressed={endlessVariant === 'random'}
                onClick={() => onSelectEndlessVariant('random')}
                className={`rounded-lg py-1.5 text-xs font-semibold transition whitespace-nowrap ${
                  endlessVariant === 'random'
                    ? 'bg-[#4ea892] text-[#121916]'
                    : 'text-[#c9c2b2] hover:text-[#f5f0e6]'
                }`}
              >
                a. Random
              </button>
              <button
                type="button"
                aria-pressed={endlessVariant === 'custom'}
                onClick={() => onSelectEndlessVariant('custom')}
                className={`rounded-lg py-1.5 text-xs font-semibold transition whitespace-nowrap ${
                  endlessVariant === 'custom'
                    ? 'bg-[#4ea892] text-[#121916]'
                    : 'text-[#c9c2b2] hover:text-[#f5f0e6]'
                }`}
              >
                b. Customize
              </button>
            </div>
            {endlessVariant === 'custom' ? (
              <button
                type="button"
                onClick={onOpenEndlessCustom}
                className="flex w-full items-center justify-between gap-2 rounded-xl border border-[#4ea892]/45 bg-[#4ea892]/12 px-3.5 py-2.5 text-left text-xs font-semibold text-[#f5f0e6] transition hover:bg-[#4ea892]/20"
              >
                <span className="flex items-center gap-2">
                  <SlidersHorizontal className="h-3.5 w-3.5 text-[#4ea892]" />
                  <span>Choose Terrains, Roads & Weather</span>
                </span>
                <span className="font-mono-tabular shrink-0 text-[10px] text-[#4ea892]">
                  {endlessPool.terrainIds.length}T · {endlessPool.roadIds.length}R · {endlessPool.seasonIds.length}S ·{' '}
                  {endlessPool.weatherIds.length}W
                </span>
              </button>
            ) : (
              <p className="text-xs text-[#c9c2b2] leading-relaxed">
                No opponents, no hazards, no game over. Ride freely as all 16 terrains, 8 roads, 6 seasons, and 4
                weathers evolve randomly.
              </p>
            )}
          </div>
        ) : mode === 'competitive' ? (
          <div className="mb-4 space-y-2.5">
            <div>
              <div className="mb-1 flex items-center justify-between text-xs text-[#c9c2b2]">
                <span>Championship Round {stage.round} / {CHAMPIONSHIP_STAGES.length}</span>
                <span className="font-mono-tabular">{stage.distanceMeters} m</span>
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {CHAMPIONSHIP_STAGES.map((st) => (
                  <button
                    key={st.round}
                    type="button"
                    onClick={() => onSelectStageRound(st.round)}
                    className={`rounded-lg py-1.5 text-xs font-medium transition whitespace-nowrap ${
                      selectedStageRound === st.round
                        ? 'bg-[#4ea892] text-[#121916]'
                        : 'bg-white/6 text-[#d6cfc0] hover:bg-white/12'
                    }`}
                  >
                    Race {st.round}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between text-[11px] text-[#c9c2b2]">
                <span>Difficulty</span>
                <span style={{ color: difficulty.accentColor }} className="font-semibold">
                  {difficulty.name}
                </span>
              </div>
              <div className="grid grid-cols-5 gap-1">
                {DIFFICULTIES.map((d) => {
                  const active = difficultyId === d.id;
                  return (
                    <button
                      key={d.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => onSelectDifficulty(d.id)}
                      style={active ? { backgroundColor: d.accentColor, color: '#141a17' } : undefined}
                      className={`rounded-lg py-1.5 text-[10px] font-bold transition whitespace-nowrap ${
                        active ? 'shadow-sm' : 'bg-white/6 text-[#d6cfc0] hover:bg-white/12'
                      }`}
                    >
                      {d.shortLabel}
                    </button>
                  );
                })}
              </div>
              <p className="mt-1 text-[10px] text-[#b7b0a0] truncate">{difficulty.description}</p>
            </div>
          </div>
        ) : (
          <div className="mb-4 space-y-2.5">
            <p className="text-xs text-[#c9c2b2] truncate">
              {terrain.name} · {road.name} · {season.name} · {weather.name}
            </p>
            <div>
              <div className="mb-1 flex items-center justify-between text-[11px] text-[#c9c2b2]">
                <span>Difficulty</span>
                <span style={{ color: difficulty.accentColor }} className="font-semibold">
                  {difficulty.name}
                </span>
              </div>
              <div className="grid grid-cols-5 gap-1">
                {DIFFICULTIES.map((d) => {
                  const active = difficultyId === d.id;
                  return (
                    <button
                      key={d.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => onSelectDifficulty(d.id)}
                      style={active ? { backgroundColor: d.accentColor, color: '#141a17' } : undefined}
                      className={`rounded-lg py-1.5 text-[10px] font-bold transition whitespace-nowrap ${
                        active ? 'shadow-sm' : 'bg-white/6 text-[#d6cfc0] hover:bg-white/12'
                      }`}
                    >
                      {d.shortLabel}
                    </button>
                  );
                })}
              </div>
              <p className="mt-1 text-[10px] text-[#b7b0a0] truncate">{difficulty.description}</p>
            </div>
          </div>
        )}

        {/* Primary CTA */}
        <button
          type="button"
          data-start="true"
          onClick={onStart}
          className="mb-4 w-full rounded-xl bg-[#f5f0e6] px-6 py-3.5 text-base font-bold text-[#18211d] shadow-md transition hover:bg-white active:scale-[0.99] whitespace-nowrap"
        >
          {mode === 'endless' ? 'Start Endless Ride' : mode === 'competitive' ? `Start Race ${stage.round}` : 'Start Time Trial'}
        </button>

        {/* Secondary Action Row */}
        <div className="flex items-center justify-between gap-2 border-t border-white/10 pt-3.5">
          <button
            type="button"
            onClick={onOpenGarage}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-white/6 px-3 py-2 text-xs font-medium text-[#f5f0e6] transition hover:bg-white/12 whitespace-nowrap"
          >
            <Bike className="h-3.5 w-3.5 text-[#e07a3f]" />
            <span>Garage</span>
          </button>
          <button
            type="button"
            onClick={onOpenWorld}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-white/6 px-3 py-2 text-xs font-medium text-[#f5f0e6] transition hover:bg-white/12 whitespace-nowrap"
          >
            <Compass className="h-3.5 w-3.5 text-[#4ea892]" />
            <span>World</span>
          </button>
          <button
            type="button"
            onClick={onOpenLeaderboard}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-white/6 px-3 py-2 text-xs font-medium text-[#f5f0e6] transition hover:bg-white/12 whitespace-nowrap"
          >
            <Trophy className="h-3.5 w-3.5 text-[#f4d35e]" />
            <span>Records</span>
          </button>
        </div>

        {/* Quiet unboxed footer metadata */}
        <div className="mt-3 flex items-center justify-between text-[11px] text-[#b7b0a0]">
          <span className="truncate">{bike.name}</span>
          <span className="font-mono-tabular">{credits} cr</span>
        </div>
      </div>

      {/* Bottom safe margin control hint */}
      <div className="flex items-center justify-between text-xs text-[#f5f0e6]/88 hud-text-shadow">
        <span className="whitespace-nowrap">A / D or ← / → Steer · Space Nitro · Esc Pause · F Fullscreen</span>
      </div>
    </div>
  );
}
