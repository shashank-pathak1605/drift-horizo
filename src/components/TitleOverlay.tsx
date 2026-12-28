import { Bike, BookOpen, Compass, Flag, Maximize2, Minimize2, Play, Radio, SlidersHorizontal, Trophy, Volume2, VolumeX } from 'lucide-react';
import { UiSoundKind } from '../game/audio';
import {
  CHAMPIONSHIP_STAGES,
  DIFFICULTIES,
  ENDLESS_TIME_PRESETS,
  ENDLESS_WEATHER_PRESETS,
  RADIO_STATIONS,
  TIRE_COMPOUNDS,
  getBike,
  getDifficulty,
  getRoad,
  getSeason,
  getTerrain,
  getWeather,
} from '../game/catalog';
import {
  DifficultyId,
  EndlessCustomPool,
  EndlessTimePreset,
  EndlessVariant,
  EndlessWeatherPreset,
  GameMode,
  RadioStationId,
  TireCompoundId,
  WorldSelection,
} from '../game/types';

interface TitleOverlayProps {
  mode: GameMode;
  onSelectMode: (mode: GameMode) => void;
  endlessVariant: EndlessVariant;
  onSelectEndlessVariant: (variant: EndlessVariant) => void;
  endlessPool: EndlessCustomPool;
  onOpenEndlessCustom: () => void;
  endlessTimePreset: EndlessTimePreset;
  onSelectEndlessTimePreset: (preset: EndlessTimePreset) => void;
  endlessWeatherPreset: EndlessWeatherPreset;
  onSelectEndlessWeatherPreset: (preset: EndlessWeatherPreset) => void;
  difficultyId: DifficultyId;
  onSelectDifficulty: (id: DifficultyId) => void;
  tireCompound: TireCompoundId;
  onSelectTireCompound: (id: TireCompoundId) => void;
  selectedStageRound: number;
  onSelectStageRound: (round: number) => void;
  selectedBikeId: string;
  world: WorldSelection;
  credits: number;
  muted: boolean;
  radioStation: RadioStationId;
  checkpointsEnabled: boolean;
  isFullscreen: boolean;
  onToggleMute: () => void;
  onCycleRadio: () => void;
  onToggleCheckpoints: () => void;
  onToggleFullscreen: () => void;
  onStart: () => void;
  onOpenGarage: () => void;
  onOpenWorld: () => void;
  onOpenJournal: () => void;
  onOpenLeaderboard: () => void;
  onUiSound: (kind: UiSoundKind) => void;
}

const MODE_ITEMS: { id: GameMode | 'online'; label: string; sub: string; disabled?: boolean }[] = [
  { id: 'endless', label: 'ENDLESS', sub: 'Free roam · Unlimited N2O' },
  { id: 'competitive', label: 'CHAMPIONSHIP', sub: 'AI Pack · 4-Stage Series' },
  { id: 'timetrial', label: 'TIME TRIAL', sub: 'Beat Gold Split · Solo' },
  { id: 'online', label: 'ONLINE', sub: 'Coming soon', disabled: true },
];

export function TitleOverlay({
  mode,
  onSelectMode,
  endlessVariant,
  onSelectEndlessVariant,
  endlessPool,
  onOpenEndlessCustom,
  endlessTimePreset,
  onSelectEndlessTimePreset,
  endlessWeatherPreset,
  onSelectEndlessWeatherPreset,
  difficultyId,
  onSelectDifficulty,
  tireCompound,
  onSelectTireCompound,
  selectedStageRound,
  onSelectStageRound,
  selectedBikeId,
  world,
  credits,
  muted,
  radioStation,
  checkpointsEnabled,
  isFullscreen,
  onToggleMute,
  onCycleRadio,
  onToggleCheckpoints,
  onToggleFullscreen,
  onStart,
  onOpenGarage,
  onOpenWorld,
  onOpenJournal,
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
  const activeStation = RADIO_STATIONS.find((s) => s.id === radioStation) ?? RADIO_STATIONS[0];
  const radioOn = radioStation !== 'off';

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between">
      {/* Directional gradient scrim keeps right 65% crystal-clear over live 3D motorcycle & terrain */}
      <div className="title-scrim pointer-events-none absolute inset-0" />

      {/* Top Perimeter: Bike badge on left, utility controls on right */}
      <header className="relative flex items-start justify-between px-6 pt-5 sm:px-10 sm:pt-7">
        <div className="flex items-center gap-3">
          <div className="h-2 w-2 rotate-45 bg-[#f2944a]" />
          <span className="font-display text-xs font-semibold uppercase tracking-[0.22em] text-[#e2ecf2]/85 hud-text-shadow">
            {bike.name}
          </span>
          <span className="h-3 w-px bg-white/20" />
          <span className="font-mono-tabular text-xs font-semibold text-[#f4c96b] hud-text-shadow">
            {credits} CR
          </span>
        </div>

        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            onMouseEnter={() => onUiSound('hover')}
            onClick={() => {
              onUiSound('click');
              onCycleRadio();
            }}
            aria-label={`Cycle radio station (current: ${activeStation.label})`}
            aria-pressed={radioOn}
            className={`race-chamfer-sm hud-surface flex h-9 items-center gap-1.5 px-3 font-display text-[10px] font-bold uppercase tracking-[0.14em] transition ${
              radioOn
                ? 'border-[#52d6be]/80 text-[#52d6be]'
                : 'text-[#cfdbe2] hover:border-[#f2944a]/70 hover:text-white'
            }`}
          >
            <Radio className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{radioOn ? activeStation.shortLabel : 'Radio'}</span>
          </button>
          <button
            type="button"
            onMouseEnter={() => onUiSound('hover')}
            onClick={() => {
              onUiSound('click');
              onToggleMute();
            }}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            className="race-chamfer-sm hud-surface flex h-9 w-9 items-center justify-center text-[#f2f4f5] transition hover:border-[#f2944a]/70 hover:text-[#f2944a]"
          >
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onMouseEnter={() => onUiSound('hover')}
            onClick={() => {
              onUiSound('click');
              onToggleFullscreen();
            }}
            aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
            className="race-chamfer-sm hud-surface flex h-9 w-9 items-center justify-center text-[#f2f4f5] transition hover:border-[#f2944a]/70 hover:text-[#f2944a]"
          >
            {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </button>
        </div>
      </header>

      {/* Main Frameless Left-Anchored Motorsport Menu */}
      <main className="pointer-events-auto relative my-auto w-full max-w-[440px] px-6 sm:px-10">
        {/* Sharp Racing Emblem Title */}
        <div className="mb-7">
          <div className="mb-2 flex items-center gap-2">
            <span className="inline-block h-[3px] w-8 bg-[#f2944a]" />
            <span className="font-display text-[11px] font-semibold uppercase tracking-[0.26em] text-[#52d6be]">
              First-Person Moto Sim
            </span>
          </div>
          <h1 className="font-display text-5xl font-bold uppercase italic leading-[0.92] tracking-[-0.02em] text-white hud-text-shadow sm:text-[58px]">
            Horizon{' '}
            <br />
            <span className="text-[#f2944a]">Drift</span>
          </h1>
          <p className="mt-2.5 text-xs font-medium tracking-[0.06em] text-[#cfdbe2]/80 hud-text-shadow">
            16 Terrains · 8 Roads · 6 Seasons · 4 Weathers
          </p>
        </div>

        {/* Sleek Angled Mode Selector Rail (Zero Boxed Card Soup!) */}
        <div className="mb-5 flex flex-col gap-1.5" role="tablist" aria-label="Game modes">
          {MODE_ITEMS.map((item) => {
            const isActive = !item.disabled && mode === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                disabled={item.disabled}
                aria-selected={isActive}
                onMouseEnter={() => {
                  if (!item.disabled) onUiSound('hover');
                }}
                onClick={() => {
                  if (item.disabled) return;
                  onUiSound('tab');
                  onSelectMode(item.id as GameMode);
                }}
                className={`group relative flex items-center justify-between px-4 py-2.5 text-left transition-all duration-150 ${
                  item.disabled
                    ? 'cursor-not-allowed border-l-2 border-white/10 text-[#8997a1]/65'
                    : isActive
                      ? 'translate-x-2 border-l-4 border-[#f2944a] bg-[#0b1116]/86 text-white shadow-[0_8px_22px_rgba(0,0,0,0.42)]'
                      : 'border-l-2 border-white/20 bg-[#0b1116]/42 text-[#d8e3ea] hover:translate-x-1 hover:border-[#52d6be] hover:bg-[#0b1116]/68'
                }`}
              >
                <div>
                  <div className="font-display text-sm font-bold tracking-[0.14em]">{item.label}</div>
                  <div className={`text-[10px] tracking-wide ${isActive ? 'text-[#f2944a]' : 'text-[#9cb0bc]'}`}>
                    {item.sub}
                  </div>
                </div>
                {isActive && <span className="h-1.5 w-1.5 rotate-45 bg-[#f2944a]" />}
              </button>
            );
          })}
        </div>

        {/* Inline Context Controls beneath Mode Rail */}
        <div className="mb-5 min-h-[68px]">
          {mode === 'endless' && (
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center gap-1.5">
                {(['random', 'custom', 'scenic-tour'] as EndlessVariant[]).map((v) => {
                  const active = endlessVariant === v;
                  return (
                    <button
                      key={v}
                      type="button"
                      aria-pressed={active}
                      onMouseEnter={() => onUiSound('hover')}
                      onClick={() => {
                        onUiSound('select');
                        onSelectEndlessVariant(v);
                      }}
                      className={`race-chamfer-sm px-3 py-1.5 font-display text-[10px] font-bold uppercase tracking-[0.12em] transition ${
                        active
                          ? 'bg-[#52d6be] text-[#091214]'
                          : 'border border-white/14 bg-[#0b1116]/64 text-[#cad7de] hover:border-[#52d6be]/60'
                      }`}
                    >
                      {v === 'random' ? 'Random Mix' : v === 'custom' ? 'Customize Pool' : 'Scenic Tour'}
                    </button>
                  );
                })}
              </div>
              {endlessVariant === 'scenic-tour' && (
                <div className="text-[10px] font-medium text-[#cfe0e6]/90 hud-text-shadow">
                  Curated 6-stop journey from dawn blossom pass to starlit Nordic shore.
                </div>
              )}
              {endlessVariant === 'custom' && (
                <button
                  type="button"
                  onMouseEnter={() => onUiSound('hover')}
                  onClick={() => {
                    onUiSound('click');
                    onOpenEndlessCustom();
                  }}
                  className="race-chamfer-sm flex w-full items-center justify-between border border-[#52d6be]/50 bg-[#0b1116]/82 px-3.5 py-2 text-left text-xs font-semibold text-white transition hover:border-[#52d6be]"
                >
                  <span className="flex items-center gap-2">
                    <SlidersHorizontal className="h-3.5 w-3.5 text-[#52d6be]" />
                    <span>Configure Biomes & Weather</span>
                  </span>
                  <span className="font-mono-tabular text-[10px] text-[#52d6be]">
                    {endlessPool.terrainIds.length}T · {endlessPool.roadIds.length}R · {endlessPool.seasonIds.length}S ·{' '}
                    {endlessPool.weatherIds.length}W
                  </span>
                </button>
              )}

              {/* Compact Time-of-Day & Weather Presets for Endless */}
              {endlessVariant !== 'scenic-tour' && (
              <div className="space-y-1.5">
                <div className="flex items-center gap-1">
                  <span className="w-14 font-display text-[10px] uppercase tracking-[0.14em] text-[#b4c4ce] hud-text-shadow">
                    Time
                  </span>
                  <div className="grid flex-1 grid-cols-5 gap-1">
                    {ENDLESS_TIME_PRESETS.map((p) => {
                      const active = endlessTimePreset === p.id;
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onMouseEnter={() => onUiSound('hover')}
                          onClick={() => {
                            onUiSound('select');
                            onSelectEndlessTimePreset(p.id);
                          }}
                          className={`border py-1 font-display text-[9px] font-bold uppercase tracking-wider transition ${
                            active
                              ? 'border-[#f2944a] bg-[#f2944a] text-[#0b1014]'
                              : 'border-white/14 bg-[#0b1116]/68 text-[#cbd8df] hover:border-white/35'
                          }`}
                        >
                          {p.id === 'auto' ? 'Auto' : p.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <span className="w-14 font-display text-[10px] uppercase tracking-[0.14em] text-[#b4c4ce] hud-text-shadow">
                    Weather
                  </span>
                  <div className="grid flex-1 grid-cols-5 gap-1">
                    {ENDLESS_WEATHER_PRESETS.map((p) => {
                      const active = endlessWeatherPreset === p.id;
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onMouseEnter={() => onUiSound('hover')}
                          onClick={() => {
                            onUiSound('select');
                            onSelectEndlessWeatherPreset(p.id);
                          }}
                          className={`border py-1 font-display text-[9px] font-bold uppercase tracking-wider transition ${
                            active
                              ? 'border-[#52d6be] bg-[#52d6be] text-[#091214]'
                              : 'border-white/14 bg-[#0b1116]/68 text-[#cbd8df] hover:border-white/35'
                          }`}
                        >
                          {p.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
              )}
            </div>
          )}

          {mode === 'competitive' && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-display text-[11px] uppercase tracking-[0.14em] text-[#cfdbe2] hud-text-shadow">
                  Round {stage.round} · {stage.distanceMeters}m
                </span>
                <div className="flex gap-1">
                  {CHAMPIONSHIP_STAGES.map((st) => (
                    <button
                      key={st.round}
                      type="button"
                      onMouseEnter={() => onUiSound('hover')}
                      onClick={() => {
                        onUiSound('select');
                        onSelectStageRound(st.round);
                      }}
                      className={`font-mono-tabular h-6 w-8 text-[11px] font-bold transition ${
                        selectedStageRound === st.round
                          ? 'bg-[#52d6be] text-[#091214]'
                          : 'bg-[#0b1116]/68 text-[#cfdbe2] border border-white/15 hover:border-[#52d6be]/60'
                      }`}
                    >
                      0{st.round}
                    </button>
                  ))}
                </div>
              </div>
              <DifficultyStrip
                difficultyId={difficultyId}
                difficultyName={difficulty.name}
                accentColor={difficulty.accentColor}
                onSelect={(id) => {
                  onUiSound('select');
                  onSelectDifficulty(id);
                }}
                onHover={() => onUiSound('hover')}
              />
              <TireCompoundStrip
                compound={tireCompound}
                onSelect={(id) => {
                  onUiSound('select');
                  onSelectTireCompound(id);
                }}
                onHover={() => onUiSound('hover')}
              />
              <button
                type="button"
                aria-pressed={checkpointsEnabled}
                onMouseEnter={() => onUiSound('hover')}
                onClick={() => {
                  onUiSound('click');
                  onToggleCheckpoints();
                }}
                className="flex items-center gap-2 text-[11px] font-medium text-[#cfdbe2] transition hover:text-white hud-text-shadow"
              >
                <Flag className={`h-3.5 w-3.5 ${checkpointsEnabled ? 'text-[#52d6be]' : 'text-[#6e7e87]'}`} />
                <span>Sector Checkpoints: {checkpointsEnabled ? 'On' : 'Off'}</span>
              </button>
            </div>
          )}

          {mode === 'timetrial' && (
            <div className="space-y-2.5">
              <div className="truncate text-[11px] font-medium text-[#cfdbe2]/90 hud-text-shadow">
                {terrain.name} · {road.name} · {season.name} · {weather.name}
              </div>
              <DifficultyStrip
                difficultyId={difficultyId}
                difficultyName={difficulty.name}
                accentColor={difficulty.accentColor}
                onSelect={(id) => {
                  onUiSound('select');
                  onSelectDifficulty(id);
                }}
                onHover={() => onUiSound('hover')}
              />
              <TireCompoundStrip
                compound={tireCompound}
                onSelect={(id) => {
                  onUiSound('select');
                  onSelectTireCompound(id);
                }}
                onHover={() => onUiSound('hover')}
              />
              <button
                type="button"
                aria-pressed={checkpointsEnabled}
                onMouseEnter={() => onUiSound('hover')}
                onClick={() => {
                  onUiSound('click');
                  onToggleCheckpoints();
                }}
                className="flex items-center gap-2 text-[11px] font-medium text-[#cfdbe2] transition hover:text-white hud-text-shadow"
              >
                <Flag className={`h-3.5 w-3.5 ${checkpointsEnabled ? 'text-[#52d6be]' : 'text-[#6e7e87]'}`} />
                <span>Sector Checkpoints: {checkpointsEnabled ? 'On' : 'Off'}</span>
              </button>
            </div>
          )}
        </div>

        {/* Sleek Skewed Primary Launch Button */}
        <button
          type="button"
          data-start="true"
          onMouseEnter={() => onUiSound('hover')}
          onClick={() => {
            onUiSound('start');
            onStart();
          }}
          className="race-skew race-cta mb-6 flex w-full max-w-[310px] items-center justify-center gap-3 px-7 py-3.5 text-[#0d1216] transition active:scale-[0.98]"
        >
          <span className="race-unskew flex items-center gap-2.5 font-display text-base font-bold uppercase tracking-[0.18em]">
            <Play className="h-4 w-4 fill-current" />
            {mode === 'endless' ? 'Launch Ride' : mode === 'competitive' ? `Start Race ${stage.round}` : 'Start Trial'}
          </span>
        </button>

        {/* Minimal Sub-Menu Action Strip */}
        <nav className="flex items-center gap-5 border-t border-white/15 pt-3.5" aria-label="Secondary menus">
          <button
            type="button"
            onMouseEnter={() => onUiSound('hover')}
            onClick={() => {
              onUiSound('click');
              onOpenGarage();
            }}
            className="flex items-center gap-1.5 font-display text-xs font-semibold uppercase tracking-[0.14em] text-[#e2ecf2] transition hover:text-[#f2944a] hud-text-shadow"
          >
            <Bike className="h-3.5 w-3.5 text-[#f2944a]" />
            <span>Garage</span>
          </button>
          <button
            type="button"
            onMouseEnter={() => onUiSound('hover')}
            onClick={() => {
              onUiSound('click');
              onOpenWorld();
            }}
            className="flex items-center gap-1.5 font-display text-xs font-semibold uppercase tracking-[0.14em] text-[#e2ecf2] transition hover:text-[#52d6be] hud-text-shadow"
          >
            <Compass className="h-3.5 w-3.5 text-[#52d6be]" />
            <span>World</span>
          </button>
          <button
            type="button"
            onMouseEnter={() => onUiSound('hover')}
            onClick={() => {
              onUiSound('click');
              onOpenJournal();
            }}
            className="flex items-center gap-1.5 font-display text-xs font-semibold uppercase tracking-[0.14em] text-[#e2ecf2] transition hover:text-[#78d48c] hud-text-shadow"
          >
            <BookOpen className="h-3.5 w-3.5 text-[#78d48c]" />
            <span>Journal</span>
          </button>
          <button
            type="button"
            onMouseEnter={() => onUiSound('hover')}
            onClick={() => {
              onUiSound('click');
              onOpenLeaderboard();
            }}
            className="flex items-center gap-1.5 font-display text-xs font-semibold uppercase tracking-[0.14em] text-[#e2ecf2] transition hover:text-[#f4c96b] hud-text-shadow"
          >
            <Trophy className="h-3.5 w-3.5 text-[#f4c96b]" />
            <span>Records</span>
          </button>
        </nav>
      </main>

      {/* Bottom Safe-Margin Control Bar */}
      <footer className="relative flex items-center justify-between px-6 pb-5 sm:px-10 sm:pb-6">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-medium tracking-[0.06em] text-[#dce7ed]/85 hud-text-shadow">
          <span><kbd className="font-mono-tabular text-[#f2944a]">A / D</kbd> STEER</span>
          <span><kbd className="font-mono-tabular text-[#52d6be]">SPACE</kbd> NITRO</span>
          <span><kbd className="font-mono-tabular text-[#f2f4f5]">ESC</kbd> PAUSE</span>
          <span><kbd className="font-mono-tabular text-[#f2f4f5]">F</kbd> FULLSCREEN</span>
        </div>
      </footer>
    </div>
  );
}

function DifficultyStrip({
  difficultyId,
  difficultyName,
  accentColor,
  onSelect,
  onHover,
}: {
  difficultyId: DifficultyId;
  difficultyName: string;
  accentColor: string;
  onSelect: (id: DifficultyId) => void;
  onHover: () => void;
}) {
  return (
    <div>
      <div className="mb-1 flex items-center justify-between font-display text-[11px] uppercase tracking-[0.14em]">
        <span className="text-[#cfdbe2] hud-text-shadow">Difficulty</span>
        <span style={{ color: accentColor }} className="font-bold hud-text-shadow">
          {difficultyName}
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
              onMouseEnter={onHover}
              onClick={() => onSelect(d.id)}
              style={active ? { backgroundColor: d.accentColor, color: '#0c1115', borderColor: d.accentColor } : undefined}
              className={`border py-1 font-display text-[10px] font-bold uppercase tracking-wider transition whitespace-nowrap ${
                active
                  ? 'shadow-sm'
                  : 'border-white/14 bg-[#0b1116]/68 text-[#cbd8df] hover:border-white/35'
              }`}
            >
              {d.shortLabel}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function TireCompoundStrip({
  compound,
  onSelect,
  onHover,
}: {
  compound: TireCompoundId;
  onSelect: (id: TireCompoundId) => void;
  onHover: () => void;
}) {
  return (
    <div className="flex items-center gap-1.5">
      <span className="w-12 font-display text-[10px] uppercase tracking-[0.14em] text-[#b4c4ce] hud-text-shadow">
        Tires
      </span>
      <div className="grid flex-1 grid-cols-3 gap-1">
        {TIRE_COMPOUNDS.map((t) => {
          const active = compound === t.id;
          return (
            <button
              key={t.id}
              type="button"
              title={t.detail}
              onMouseEnter={onHover}
              onClick={() => onSelect(t.id)}
              style={active ? { backgroundColor: t.accent, color: '#091214', borderColor: t.accent } : undefined}
              className={`border py-1 font-display text-[9px] font-bold uppercase tracking-wider transition ${
                active
                  ? ''
                  : 'border-white/14 bg-[#0b1116]/68 text-[#cbd8df] hover:border-white/35'
              }`}
            >
              {t.id === 'soft' ? 'Soft' : t.id === 'wet' ? 'Wet' : 'Sport'}
            </button>
          );
        })}
      </div>
    </div>
  );
}
