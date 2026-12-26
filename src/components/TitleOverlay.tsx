import { Bike, Compass, Maximize2, Minimize2, Play, SlidersHorizontal, Trophy, Volume2, VolumeX } from 'lucide-react';
import { UiSoundKind } from '../game/audio';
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
  onUiSound?: (kind: UiSoundKind) => void;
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
  onUiSound,
}: TitleOverlayProps) {
  const bike = getBike(selectedBikeId);
  const terrain = getTerrain(world.terrainId);
  const road = getRoad(world.roadId);
  const season = getSeason(world.seasonId);
  const weather = getWeather(world.weatherId);
  const stage = CHAMPIONSHIP_STAGES[selectedStageRound - 1] ?? CHAMPIONSHIP_STAGES[0];
  const difficulty = getDifficulty(difficultyId);

  const hover = () => onUiSound?.('hover');
  const click = () => onUiSound?.('click');

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-4 sm:p-6 lg:p-8">
      {/* Top Row: Frameless Cinematic Title Wordmark + Slim Motorsport Utility Bar */}
      <div className="flex items-start justify-between gap-4">
        <div className="hud-text-shadow select-none">
          <svg
            viewBox="0 0 380 76"
            className="h-14 w-auto sm:h-16 lg:h-[72px]"
            role="img"
            aria-label="Horizon Drift"
          >
            <g>
              <circle cx="30" cy="36" r="24" fill="#e07a3f" opacity="0.22" />
              <path
                d="M10 44 C18 24, 34 22, 50 38"
                fill="none"
                stroke="#f4efe6"
                strokeWidth="3.2"
                strokeLinecap="round"
              />
              <circle cx="18" cy="46" r="6.5" fill="none" stroke="#e07a3f" strokeWidth="3" />
              <circle cx="42" cy="46" r="6.5" fill="none" stroke="#e07a3f" strokeWidth="3" />
              <path d="M16 32 L36 28 L42 38" fill="none" stroke="#4ea892" strokeWidth="2.8" strokeLinecap="round" />
              <line x1="4" y1="54" x2="58" y2="54" stroke="#f4efe6" strokeWidth="1.5" opacity="0.5" />
            </g>
            <text
              x="70"
              y="42"
              fill="#f4efe6"
              style={{
                fontFamily: 'Fraunces, Georgia, serif',
                fontWeight: 700,
                fontSize: '38px',
                letterSpacing: '-0.025em',
              }}
            >
              Horizon Drift
            </text>
            <text
              x="72"
              y="62"
              fill="#ded7c7"
              style={{
                fontFamily: 'Plus Jakarta Sans, sans-serif',
                fontWeight: 600,
                fontSize: '11.5px',
                letterSpacing: '0.16em',
              }}
            >
              16 BIOMES · 8 ROADS · 6 SEASONS · 4 WEATHERS
            </text>
          </svg>
        </div>

        {/* Right Top Nav Strip */}
        <div className="pointer-events-auto flex flex-wrap items-center justify-end gap-1.5 sm:gap-2">
          <div className="mr-1 hidden flex-col items-end hud-text-shadow md:flex">
            <span className="text-xs font-semibold text-[#f4efe6]">{bike.name}</span>
            <span className="font-mono-tabular text-[11px] font-semibold text-[#f4d35e]">{credits} CR</span>
          </div>

          <button
            type="button"
            onMouseEnter={hover}
            onClick={() => {
              click();
              onOpenGarage();
            }}
            className="hud-surface flex h-10 items-center gap-2 rounded-lg px-3.5 text-xs font-semibold text-[#f4efe6] transition duration-150 hover:border-[#e07a3f]/70 hover:text-[#e07a3f]"
          >
            <Bike className="h-3.5 w-3.5 text-[#e07a3f]" />
            <span className="hidden sm:inline">Garage</span>
          </button>

          <button
            type="button"
            onMouseEnter={hover}
            onClick={() => {
              click();
              onOpenWorld();
            }}
            className="hud-surface flex h-10 items-center gap-2 rounded-lg px-3.5 text-xs font-semibold text-[#f4efe6] transition duration-150 hover:border-[#4ea892]/70 hover:text-[#4ea892]"
          >
            <Compass className="h-3.5 w-3.5 text-[#4ea892]" />
            <span className="hidden sm:inline">World</span>
          </button>

          <button
            type="button"
            onMouseEnter={hover}
            onClick={() => {
              click();
              onOpenLeaderboard();
            }}
            className="hud-surface flex h-10 items-center gap-2 rounded-lg px-3.5 text-xs font-semibold text-[#f4efe6] transition duration-150 hover:border-[#f4d35e]/70 hover:text-[#f4d35e]"
          >
            <Trophy className="h-3.5 w-3.5 text-[#f4d35e]" />
            <span className="hidden sm:inline">Records</span>
          </button>

          <div className="mx-0.5 hidden h-5 w-px bg-white/18 sm:block" />

          <button
            type="button"
            onMouseEnter={hover}
            onClick={() => {
              click();
              onToggleMute();
            }}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            className="hud-surface flex h-10 w-10 items-center justify-center rounded-lg text-[#f4efe6] transition duration-150 hover:border-[#e07a3f]/70 hover:text-[#e07a3f]"
          >
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onMouseEnter={hover}
            onClick={() => {
              click();
              onToggleFullscreen();
            }}
            aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
            className="hud-surface flex h-10 w-10 items-center justify-center rounded-lg text-[#f4efe6] transition duration-150 hover:border-[#e07a3f]/70 hover:text-[#e07a3f]"
          >
            {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Bottom Launch Dock — keeps the entire 3D showcase wide open */}
      <div className="flex flex-col gap-2">
        <div className="pointer-events-auto hud-surface-warm mx-auto w-full max-w-[1060px] rounded-xl border border-white/15 px-3 py-3 sm:px-5 sm:py-3.5">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between lg:gap-5">
            {/* Left: Mode Selector Tabs */}
            <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Game modes">
              {(
                [
                  ['endless', 'Endless'],
                  ['competitive', 'Competitive'],
                  ['timetrial', 'Time Trial'],
                ] as [GameMode, string][]
              ).map(([m, label]) => {
                const active = mode === m;
                return (
                  <button
                    key={m}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onMouseEnter={hover}
                    onClick={() => {
                      click();
                      onSelectMode(m);
                    }}
                    className={`rounded-md px-3.5 py-2 text-xs font-bold uppercase tracking-[0.1em] transition duration-150 whitespace-nowrap ${
                      active
                        ? 'bg-[#e07a3f] text-[#111716] shadow-[0_0_16px_rgba(224,122,63,0.4)]'
                        : 'bg-white/6 text-[#d2ccc0] hover:bg-white/12 hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>

            {/* Center: Contextual Mode Settings */}
            <div className="flex flex-1 flex-wrap items-center gap-2.5 lg:justify-center">
              {mode === 'endless' && (
                <>
                  <div className="flex items-center gap-1 rounded-md bg-white/5 p-0.5">
                    <button
                      type="button"
                      aria-pressed={endlessVariant === 'random'}
                      onMouseEnter={hover}
                      onClick={() => {
                        click();
                        onSelectEndlessVariant('random');
                      }}
                      className={`rounded px-3 py-1.5 text-[11px] font-semibold transition whitespace-nowrap ${
                        endlessVariant === 'random'
                          ? 'bg-[#4ea892] text-[#0e1514]'
                          : 'text-[#bdb7a9] hover:text-white'
                      }`}
                    >
                      Random Roam
                    </button>
                    <button
                      type="button"
                      aria-pressed={endlessVariant === 'custom'}
                      onMouseEnter={hover}
                      onClick={() => {
                        click();
                        onSelectEndlessVariant('custom');
                      }}
                      className={`rounded px-3 py-1.5 text-[11px] font-semibold transition whitespace-nowrap ${
                        endlessVariant === 'custom'
                          ? 'bg-[#4ea892] text-[#0e1514]'
                          : 'text-[#bdb7a9] hover:text-white'
                      }`}
                    >
                      Custom Pool
                    </button>
                  </div>

                  {endlessVariant === 'custom' ? (
                    <button
                      type="button"
                      onMouseEnter={hover}
                      onClick={() => {
                        click();
                        onOpenEndlessCustom();
                      }}
                      className="flex items-center gap-2 rounded-md border border-[#4ea892]/50 bg-[#4ea892]/12 px-3 py-1.5 text-xs font-semibold text-[#f4efe6] transition hover:bg-[#4ea892]/22 whitespace-nowrap"
                    >
                      <SlidersHorizontal className="h-3.5 w-3.5 text-[#4ea892]" />
                      <span className="font-mono-tabular">
                        {endlessPool.terrainIds.length}T · {endlessPool.roadIds.length}R · {endlessPool.seasonIds.length}S ·{' '}
                        {endlessPool.weatherIds.length}W
                      </span>
                    </button>
                  ) : (
                    <span className="hidden text-xs text-[#b5b0a2] sm:inline">
                      All biomes evolve smoothly · Zero hazards · Unlimited N₂O
                    </span>
                  )}
                </>
              )}

              {mode === 'competitive' && (
                <>
                  <div className="flex items-center gap-1 rounded-md bg-white/5 p-0.5">
                    {CHAMPIONSHIP_STAGES.map((st) => (
                      <button
                        key={st.round}
                        type="button"
                        onMouseEnter={hover}
                        onClick={() => {
                          click();
                          onSelectStageRound(st.round);
                        }}
                        className={`rounded px-2.5 py-1.5 text-[11px] font-semibold transition whitespace-nowrap ${
                          selectedStageRound === st.round
                            ? 'bg-[#4ea892] text-[#0e1514]'
                            : 'text-[#c9c2b2] hover:bg-white/10 hover:text-white'
                        }`}
                      >
                        R{st.round}
                      </button>
                    ))}
                  </div>
                  <div className="h-4 w-px bg-white/15 hidden sm:block" />
                  <div className="flex items-center gap-1">
                    {DIFFICULTIES.map((d) => {
                      const active = difficultyId === d.id;
                      return (
                        <button
                          key={d.id}
                          type="button"
                          aria-pressed={active}
                          title={d.description}
                          onMouseEnter={hover}
                          onClick={() => {
                            click();
                            onSelectDifficulty(d.id);
                          }}
                          style={active ? { backgroundColor: d.accentColor, color: '#0f1413' } : undefined}
                          className={`rounded px-2 py-1.5 text-[10px] font-bold uppercase tracking-wider transition whitespace-nowrap ${
                            active ? '' : 'bg-white/6 text-[#c9c2b2] hover:bg-white/12 hover:text-white'
                          }`}
                        >
                          {d.shortLabel}
                        </button>
                      );
                    })}
                  </div>
                  <span className="hidden text-[11px] font-medium xl:inline" style={{ color: difficulty.accentColor }}>
                    {difficulty.name}
                  </span>
                </>
              )}

              {mode === 'timetrial' && (
                <>
                  <span className="truncate text-xs text-[#c9c2b2] max-w-[230px]">
                    {terrain.name} · {road.name} · {season.name} · {weather.name}
                  </span>
                  <div className="h-4 w-px bg-white/15 hidden sm:block" />
                  <div className="flex items-center gap-1">
                    {DIFFICULTIES.map((d) => {
                      const active = difficultyId === d.id;
                      return (
                        <button
                          key={d.id}
                          type="button"
                          aria-pressed={active}
                          title={d.description}
                          onMouseEnter={hover}
                          onClick={() => {
                            click();
                            onSelectDifficulty(d.id);
                          }}
                          style={active ? { backgroundColor: d.accentColor, color: '#0f1413' } : undefined}
                          className={`rounded px-2 py-1.5 text-[10px] font-bold uppercase tracking-wider transition whitespace-nowrap ${
                            active ? '' : 'bg-white/6 text-[#c9c2b2] hover:bg-white/12 hover:text-white'
                          }`}
                        >
                          {d.shortLabel}
                        </button>
                      );
                    })}
                  </div>
                </>
              )}
            </div>

            {/* Right: Chamfered High-Contrast Launch CTA */}
            <button
              type="button"
              data-start="true"
              onMouseEnter={hover}
              onClick={() => {
                onUiSound?.('start');
                onStart();
              }}
              className="launch-btn flex items-center justify-center gap-2 bg-[#f4efe6] px-7 py-3 text-sm font-extrabold uppercase tracking-[0.12em] text-[#101615] transition duration-150 hover:bg-white active:scale-[0.98] whitespace-nowrap"
            >
              <Play className="h-4 w-4 fill-current" />
              <span>
                {mode === 'endless'
                  ? 'Start Ride'
                  : mode === 'competitive'
                    ? `Race ${stage.round}`
                    : 'Start Trial'}
              </span>
            </button>
          </div>
        </div>

        {/* Quiet Control Legend Line */}
        <div className="flex items-center justify-between px-1 text-[11px] font-medium tracking-wide text-[#e5dfd3]/82 hud-text-shadow">
          <span className="whitespace-nowrap">A / D or ← / → Steer · Space N₂O · S Brake · Esc Pause</span>
          <span className="hidden whitespace-nowrap sm:inline">F Fullscreen · M Audio</span>
        </div>
      </div>
    </div>
  );
}
