import { useCallback, useEffect, useRef, useState } from 'react';
import { EndlessCustomModal } from './components/EndlessCustomModal';
import { GarageModal } from './components/GarageModal';
import { HudOverlay } from './components/HudOverlay';
import { LeaderboardModal } from './components/LeaderboardModal';
import { FinishModal, PauseModal } from './components/StatusModals';
import { TitleOverlay } from './components/TitleOverlay';
import { WorldModal } from './components/WorldModal';
import {
  CHAMPIONSHIP_STAGES,
  DEFAULT_WORLD,
  MAX_UPGRADE_LEVEL,
  createDefaultEndlessPool,
  getBike,
  getDefaultColorsForBike,
  getDefaultUpgrades,
  getRoad,
  getSeason,
  getTerrain,
  getUpgradeCost,
  getWeather,
} from './game/catalog';
import { UiSoundKind } from './game/audio';
import { HorizonDriftEngine } from './game/engine';
import { addLeaderboardScore, loadSaveData, persistSaveData } from './game/storage';
import {
  BikeColors,
  DifficultyId,
  EndlessCustomPool,
  EndlessVariant,
  GameMode,
  HudSnapshot,
  SaveData,
  ScreenState,
  UpgradeKey,
  WorldSelection,
} from './game/types';

type TitleDrawer = 'none' | 'garage' | 'world' | 'leaderboard' | 'endlessCustom';

const INITIAL_HUD: HudSnapshot = {
  mode: 'endless',
  speedKmh: 0,
  maxSpeedKmh: 380,
  leanDeg: 0,
  nitroRatio: 1,
  nitroActive: false,
  unlimitedNitro: true,
  distanceMeters: 0,
  targetDistanceMeters: 0,
  elapsedSec: 0,
  timeLimitSec: 0,
  position: 1,
  totalRacers: 1,
  world: { ...DEFAULT_WORLD },
  worldShiftCountdown: 0,
  terrainsVisited: 1,
  stageName: CHAMPIONSHIP_STAGES[0].name,
  stageRound: 1,
  totalRounds: CHAMPIONSHIP_STAGES.length,
  weatherBanner: '',
  offRoad: false,
  standings: [],
  credits: 650,
  nightFactor: 0,
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<HorizonDriftEngine | null>(null);

  const [saveData, setSaveData] = useState<SaveData>(() => loadSaveData());
  const saveRef = useRef(saveData);
  saveRef.current = saveData;

  const [mode, setMode] = useState<GameMode>('endless');
  const [endlessVariant, setEndlessVariant] = useState<EndlessVariant>('random');
  const [endlessPool, setEndlessPool] = useState<EndlessCustomPool>(() => createDefaultEndlessPool());
  const [difficultyId, setDifficultyId] = useState<DifficultyId>('normal');
  const [selectedStageRound, setSelectedStageRound] = useState(1);
  const [world, setWorld] = useState<WorldSelection>({ ...DEFAULT_WORLD });
  const [screenState, setScreenState] = useState<ScreenState>('title');
  const [drawer, setDrawer] = useState<TitleDrawer>('none');
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [finishHud, setFinishHud] = useState<HudSnapshot | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [toast, setToast] = useState('');
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(''), 2600);
  }, []);

  const playUi = useCallback((kind: UiSoundKind) => {
    engineRef.current?.playUi(kind);
  }, []);

  const updateSave = useCallback((updater: (prev: SaveData) => SaveData) => {
    setSaveData((prev) => {
      const next = updater(prev);
      saveRef.current = next;
      persistSaveData(next);
      engineRef.current?.syncSaveData(next);
      return next;
    });
  }, []);

  const handleRaceFinished = useCallback(
    (snapshot: HudSnapshot) => {
      setFinishHud(snapshot);
      const res = snapshot.finishResult;
      if (!res) return;

      updateSave((prev) => {
        const next: SaveData = {
          ...prev,
          credits: prev.credits + res.rewardCredits,
        };
        if (snapshot.mode === 'competitive') {
          next.championshipPoints = prev.championshipPoints + res.championshipPointsEarned;
          if (res.position === 1 && snapshot.stageRound === snapshot.totalRounds) {
            next.championshipWins = prev.championshipWins + 1;
          }
        } else if (snapshot.mode === 'timetrial' && res.medal) {
          const existing = prev.timeTrialRecords[snapshot.world.terrainId];
          if (!existing || res.timeSec < existing.bestTimeSec) {
            next.timeTrialRecords = {
              ...prev.timeTrialRecords,
              [snapshot.world.terrainId]: {
                bestTimeSec: res.timeSec,
                medal: res.medal,
                bikeName: getBike(prev.selectedBikeId).name,
                date: new Date().toISOString().slice(0, 10),
              },
            };
          }
        }
        return next;
      });
    },
    [updateSave],
  );

  // Mount Three.js engine once
  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    const engine = new HorizonDriftEngine(el, saveRef.current, {
      onHudUpdate: (snapshot) => setHud(snapshot),
      onScreenStateChange: (nextState) => {
        setScreenState(nextState);
        if (nextState !== 'gameover') {
          setFinishHud(null);
        }
      },
      onRaceFinished: handleRaceFinished,
    });
    engineRef.current = engine;

    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      const startWorld: WorldSelection = {
        terrainId: getTerrain(params.get('terrain') || DEFAULT_WORLD.terrainId).id,
        roadId: getRoad(params.get('road') || DEFAULT_WORLD.roadId).id,
        seasonId: getSeason(params.get('season') || DEFAULT_WORLD.seasonId).id,
        weatherId: getWeather(params.get('weather') || DEFAULT_WORLD.weatherId).id,
      };
      const rawMode = params.get('mode');
      const startMode: GameMode =
        rawMode === 'competitive' || rawMode === 'timetrial' || rawMode === 'endless' ? rawMode : 'endless';
      const rawDiff = params.get('difficulty');
      const startDiff: DifficultyId =
        rawDiff === 'easy' ||
        rawDiff === 'normal' ||
        rawDiff === 'hard' ||
        rawDiff === 'extra-hard' ||
        rawDiff === 'unfair'
          ? rawDiff
          : 'normal';
      setMode(startMode);
      setDifficultyId(startDiff);
      setWorld(startWorld);
      engine.startRun({
        mode: startMode,
        world: startWorld,
        stageRound: 1,
        difficultyId: startDiff,
      });
    } else {
      document.body.dataset.state = 'title';
    }

    return () => {
      engine.dispose();
      engineRef.current = null;
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, [handleRaceFinished]);

  const toggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) {
      void document.documentElement.requestFullscreen?.().catch(() => {
        showToast('Fullscreen is restricted by this browser frame.');
      });
    } else {
      void document.exitFullscreen?.().catch(() => {});
    }
  }, [showToast]);

  const toggleMute = useCallback(() => {
    updateSave((prev) => ({ ...prev, muted: !prev.muted }));
  }, [updateSave]);

  const startCurrentMode = useCallback(() => {
    (document.activeElement as HTMLElement | null)?.blur?.();
    setDrawer('none');
    engineRef.current?.setGarageMode(false);
    engineRef.current?.startRun({
      mode,
      world,
      stageRound: selectedStageRound,
      difficultyId,
      endlessPool: mode === 'endless' && endlessVariant === 'custom' ? endlessPool : undefined,
    });
  }, [mode, world, selectedStageRound, difficultyId, endlessVariant, endlessPool]);

  // Global keyboard shortcuts (Title Enter/Space start, F fullscreen, M mute)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.code === 'KeyF') {
        e.preventDefault();
        toggleFullscreen();
      } else if (e.code === 'KeyM') {
        e.preventDefault();
        toggleMute();
      } else if (screenState === 'title' && drawer === 'none' && (e.code === 'Enter' || e.code === 'Space')) {
        e.preventDefault();
        startCurrentMode();
      }
    };
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));

    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('fullscreenchange', onFsChange);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('fullscreenchange', onFsChange);
    };
  }, [drawer, screenState, startCurrentMode, toggleFullscreen, toggleMute]);

  const handleSelectMode = (nextMode: GameMode) => {
    setMode(nextMode);
    engineRef.current?.setMode(nextMode);
  };

  const handleWorldChange = (nextWorld: WorldSelection) => {
    setWorld(nextWorld);
    engineRef.current?.setWorldSelection(nextWorld);
  };

  const handleOpenGarage = () => {
    setDrawer('garage');
    engineRef.current?.setGarageMode(true);
  };

  const handleCloseDrawer = () => {
    setDrawer('none');
    engineRef.current?.setGarageMode(false);
  };

  const handleSelectBike = (bikeId: string) => {
    updateSave((prev) => ({ ...prev, selectedBikeId: bikeId }));
  };

  const handleBuyBike = (bikeId: string) => {
    const bike = getBike(bikeId);
    updateSave((prev) => {
      if (prev.unlockedBikes.includes(bikeId) || prev.credits < bike.price) return prev;
      return {
        ...prev,
        credits: prev.credits - bike.price,
        unlockedBikes: [...prev.unlockedBikes, bikeId],
        selectedBikeId: bikeId,
      };
    });
    showToast(`${bike.name} unlocked!`);
  };

  const handleUpdateColor = (bikeId: string, field: keyof BikeColors, hex: string) => {
    const bike = getBike(bikeId);
    updateSave((prev) => {
      const current = prev.bikeColors[bikeId] ?? getDefaultColorsForBike(bike);
      const updated = { ...current, [field]: hex };
      engineRef.current?.previewBikeAppearance(bikeId, updated);
      return {
        ...prev,
        bikeColors: { ...prev.bikeColors, [bikeId]: updated },
      };
    });
  };

  const handleUpgradePart = (bikeId: string, key: UpgradeKey) => {
    const bike = getBike(bikeId);
    updateSave((prev) => {
      const current = prev.bikeUpgrades[bikeId] ?? getDefaultUpgrades();
      const level = current[key];
      if (level >= MAX_UPGRADE_LEVEL) return prev;
      const cost = getUpgradeCost(key, level);
      if (prev.credits < cost) return prev;
      return {
        ...prev,
        credits: prev.credits - cost,
        bikeUpgrades: {
          ...prev.bikeUpgrades,
          [bikeId]: { ...current, [key]: level + 1 },
        },
      };
    });
    showToast(`${bike.name} upgraded`);
  };

  const handleSaveEndlessRun = () => {
    const eng = engineRef.current;
    if (!eng) return;
    const snap = eng.getEndlessSnapshot();
    const bike = getBike(saveRef.current.selectedBikeId);
    let isBest = false;
    updateSave((prev) => {
      const result = addLeaderboardScore(prev.endlessLeaderboard, {
        riderName: prev.riderName,
        bikeId: bike.id,
        bikeName: bike.name,
        distanceMeters: snap.distanceMeters,
        durationSec: snap.durationSec,
        topSpeedKmh: snap.topSpeedKmh,
        terrainsVisited: snap.terrainsVisited,
      });
      isBest = result.isNewBest;
      return { ...prev, endlessLeaderboard: result.entries };
    });
    showToast(isBest ? 'New best Endless ride saved!' : 'Endless ride saved to leaderboard.');
  };

  const handleNextOrRetry = () => {
    if (!finishHud) return;
    if (finishHud.mode === 'competitive' && finishHud.stageRound < finishHud.totalRounds) {
      const nextRound = finishHud.stageRound + 1;
      setSelectedStageRound(nextRound);
      engineRef.current?.startRun({ mode: 'competitive', stageRound: nextRound, difficultyId });
    } else {
      engineRef.current?.startRun({
        mode: finishHud.mode,
        world: finishHud.world,
        stageRound: finishHud.stageRound,
        difficultyId,
        endlessPool: finishHud.mode === 'endless' && endlessVariant === 'custom' ? endlessPool : undefined,
      });
    }
  };

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#18211d]">
      {/* Isolated Full-Viewport WebGL Canvas Container */}
      <div ref={mountRef} className="fixed inset-0 z-0 h-full w-full" />

      {/* Title Screen */}
      {screenState === 'title' && drawer === 'none' && (
        <TitleOverlay
          mode={mode}
          onSelectMode={handleSelectMode}
          endlessVariant={endlessVariant}
          onSelectEndlessVariant={setEndlessVariant}
          endlessPool={endlessPool}
          onOpenEndlessCustom={() => setDrawer('endlessCustom')}
          difficultyId={difficultyId}
          onSelectDifficulty={setDifficultyId}
          selectedStageRound={selectedStageRound}
          onSelectStageRound={setSelectedStageRound}
          selectedBikeId={saveData.selectedBikeId}
          world={world}
          credits={saveData.credits}
          muted={saveData.muted}
          isFullscreen={isFullscreen}
          onToggleMute={toggleMute}
          onToggleFullscreen={toggleFullscreen}
          onStart={startCurrentMode}
          onOpenGarage={handleOpenGarage}
          onOpenWorld={() => setDrawer('world')}
          onOpenLeaderboard={() => setDrawer('leaderboard')}
          onUiSound={playUi}
        />
      )}

      {/* Title Drawers */}
      {screenState === 'title' && drawer === 'endlessCustom' && (
        <EndlessCustomModal
          pool={endlessPool}
          onChange={setEndlessPool}
          onClose={handleCloseDrawer}
          onApplyAndStart={() => {
            setEndlessVariant('custom');
            setDrawer('none');
            engineRef.current?.setGarageMode(false);
            engineRef.current?.startRun({
              mode: 'endless',
              world,
              endlessPool,
            });
          }}
          onUiSound={playUi}
        />
      )}

      {screenState === 'title' && drawer === 'garage' && (
        <GarageModal
          mode={mode}
          saveData={saveData}
          onClose={handleCloseDrawer}
          onSelectBike={handleSelectBike}
          onBuyBike={handleBuyBike}
          onUpdateColor={handleUpdateColor}
          onUpgradePart={handleUpgradePart}
          onRotatePreview={() => engineRef.current?.rotateGarage(0.85)}
          onUiSound={playUi}
        />
      )}

      {screenState === 'title' && drawer === 'world' && (
        <WorldModal
          world={world}
          onChange={handleWorldChange}
          onClose={handleCloseDrawer}
          onUiSound={playUi}
        />
      )}

      {screenState === 'title' && drawer === 'leaderboard' && (
        <LeaderboardModal
          saveData={saveData}
          onUpdateRiderName={(name) => updateSave((prev) => ({ ...prev, riderName: name }))}
          onClose={handleCloseDrawer}
          onUiSound={playUi}
        />
      )}

      {/* Playing HUD */}
      {screenState === 'playing' && (
        <HudOverlay
          hud={hud}
          onPause={() => engineRef.current?.pause()}
          onTouchInput={(key, active) => engineRef.current?.setInputState({ [key]: active })}
        />
      )}

      {/* Pause Modal */}
      {screenState === 'paused' && (
        <PauseModal
          hud={hud}
          muted={saveData.muted}
          isFullscreen={isFullscreen}
          onToggleMute={toggleMute}
          onToggleFullscreen={toggleFullscreen}
          onResume={() => engineRef.current?.resume()}
          onRestart={() =>
            engineRef.current?.startRun({
              mode: hud.mode,
              world: hud.world,
              stageRound: hud.stageRound,
              difficultyId,
              endlessPool: hud.mode === 'endless' && endlessVariant === 'custom' ? endlessPool : undefined,
            })
          }
          onSaveEndless={hud.mode === 'endless' ? handleSaveEndlessRun : undefined}
          onReturnTitle={() => engineRef.current?.returnToTitle()}
          onUiSound={playUi}
        />
      )}

      {/* Race / Time Trial Finish Modal */}
      {screenState === 'gameover' && finishHud && (
        <FinishModal
          hud={finishHud}
          onNextOrRetry={handleNextOrRetry}
          onReturnTitle={() => engineRef.current?.returnToTitle()}
          onUiSound={playUi}
        />
      )}

      {/* Subtle Transient Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none fixed bottom-6 left-1/2 z-30 -translate-x-1/2 rounded-xl hud-surface px-4 py-2 text-xs font-medium text-[#f5f0e6]"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
