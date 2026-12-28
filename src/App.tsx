import { useCallback, useEffect, useRef, useState } from 'react';
import { RotateCw } from 'lucide-react';
import { GameManager } from './game/gameManager';
import {
  createDefaultCustomization,
  createInitialSaveData,
  getVehicleById,
  loadSaveData,
  MISSIONS,
  persistSaveData,
} from './game/catalog';
import {
  DistrictDef,
  GameScreen,
  GameSettings,
  MissionDef,
  MissionResult,
  SaveData,
  TelemetrySnapshot,
  VehicleCustomization,
} from './game/types';
import { MainMenu } from './components/MainMenu';
import { HudOverlay } from './components/HudOverlay';
import { MobileControls } from './components/MobileControls';
import { GarageScreen } from './components/GarageScreen';
import { WorldMapScreen } from './components/WorldMapScreen';
import { MissionsScreen } from './components/MissionsScreen';
import { SettingsScreen } from './components/SettingsScreen';
import { PauseModal } from './components/PauseModal';
import { ResultsModal } from './components/ResultsModal';

const INITIAL_TELEMETRY: TelemetrySnapshot = {
  speedKmh: 0,
  rpm: 0.14,
  gear: 'N',
  nitro: 100,
  nitroActive: false,
  condition: 100,
  driftScore: 0,
  activeDrift: 0,
  drifting: false,
  headlightsOn: true,
  leftIndicator: false,
  rightIndicator: false,
  surface: 'highway',
  districtName: 'Neon Downtown',
  playerX: 0,
  playerZ: 36,
  playerYaw: 0,
  cameraMode: 'chase',
  weather: 'sunset',
  fps: 60,
  trafficDots: [],
  rivalDots: [],
  mission: null,
  bannerText: null,
  repairNearby: false,
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const gameRef = useRef<GameManager | null>(null);

  const [save, setSave] = useState<SaveData>(() => loadSaveData());
  const [screen, setScreen] = useState<GameScreen>('loading');
  const [prevScreen, setPrevScreen] = useState<GameScreen>('menu');
  const [telemetry, setTelemetry] = useState<TelemetrySnapshot>(INITIAL_TELEMETRY);
  const [missionResult, setMissionResult] = useState<MissionResult | null>(null);
  const [activeMissionDef, setActiveMissionDef] = useState<MissionDef>(MISSIONS[0]);
  const [isPortrait, setIsPortrait] = useState(false);
  const [showTouch, setShowTouch] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  });

  const screenRef = useRef<GameScreen>('loading');
  screenRef.current = screen;

  const saveRef = useRef<SaveData>(save);
  saveRef.current = save;

  const updateSave = useCallback((updater: (prev: SaveData) => SaveData) => {
    setSave((prev) => {
      const next = updater(prev);
      persistSaveData(next);
      return next;
    });
  }, []);

  // Strict landscape orientation check
  useEffect(() => {
    const check = () => {
      setIsPortrait(window.innerHeight > window.innerWidth && window.innerWidth < 900);
    };
    check();
    window.addEventListener('resize', check);
    window.addEventListener('orientationchange', check);
    return () => {
      window.removeEventListener('resize', check);
      window.removeEventListener('orientationchange', check);
    };
  }, []);

  const requestLandscapeFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
        await document.documentElement.requestFullscreen();
      }
      const orient = window.screen as unknown as { orientation?: { lock?: (o: string) => Promise<void> } };
      if (orient?.orientation?.lock) {
        await orient.orientation.lock('landscape');
      }
    } catch {
      // Orientation lock not supported on all desktop browsers
    }
  }, []);

  // Initialize isolated Three.js + Rapier GameManager once
  useEffect(() => {
    if (!mountRef.current) return;
    const initial = saveRef.current;
    const cust =
      initial.customizations[initial.selectedVehicleId] ??
      createDefaultCustomization(getVehicleById(initial.selectedVehicleId));

    const mgr = new GameManager(
      mountRef.current,
      initial.selectedVehicleId,
      cust,
      initial.settings,
      {
        onTelemetry: (snap) => {
          setTelemetry(snap);
        },
        onMissionResult: (res) => {
          setMissionResult(res);
          setScreen(res.success ? 'victory' : 'gameover');
          gameRef.current?.setScreen(res.success ? 'victory' : 'gameover');
          if (res.success) {
            updateSave((prev) => ({
              ...prev,
              credits: prev.credits + res.reward,
              completedMissions: prev.completedMissions.includes(res.missionId)
                ? prev.completedMissions
                : [...prev.completedMissions, res.missionId],
              topSpeedKmh: Math.max(prev.topSpeedKmh, res.topSpeedKmh),
            }));
          }
        },
        onPauseRequest: () => {
          if (screenRef.current === 'playing') {
            setScreen('paused');
            gameRef.current?.setScreen('paused');
          } else if (screenRef.current === 'paused') {
            setScreen('playing');
            gameRef.current?.setScreen('playing');
          }
        },
        onReady: () => {
          setScreen('menu');
          mgr.setScreen('menu');
        },
      }
    );
    gameRef.current = mgr;

    return () => {
      mgr.dispose();
      gameRef.current = null;
    };
  }, [updateSave]);

  const navigate = useCallback((next: GameScreen) => {
    gameRef.current?.audio.playUiClick();
    setPrevScreen((cur) => (screenRef.current === 'playing' || screenRef.current === 'paused' ? screenRef.current : cur));
    setScreen(next);
    gameRef.current?.setScreen(next);
  }, []);

  const handlePlay = useCallback(() => {
    gameRef.current?.audio.unlock();
    gameRef.current?.audio.playUiClick();
    setActiveMissionDef(MISSIONS[0]);
    gameRef.current?.startMission(MISSIONS[0]);
    setScreen('playing');
  }, []);

  const handleStartMission = useCallback((m: MissionDef) => {
    gameRef.current?.audio.unlock();
    gameRef.current?.audio.playUiClick();
    setActiveMissionDef(m);
    setMissionResult(null);
    gameRef.current?.startMission(m);
    setScreen('playing');
  }, []);

  const handleFastTravel = useCallback((d: DistrictDef) => {
    gameRef.current?.audio.unlock();
    gameRef.current?.audio.playUiClick();
    gameRef.current?.teleportTo(d.spawn.x, d.spawn.z, d.spawn.yaw, d.name);
    gameRef.current?.setScreen('playing');
    setScreen('playing');
  }, []);

  const handleSelectVehicle = useCallback(
    (id: string) => {
      gameRef.current?.audio.playUiClick();
      const spec = getVehicleById(id);
      const cust = saveRef.current.customizations[id] ?? createDefaultCustomization(spec);
      gameRef.current?.setVehicle(id, cust);
      updateSave((prev) => ({
        ...prev,
        selectedVehicleId: id,
        customizations: {
          ...prev.customizations,
          [id]: cust,
        },
      }));
    },
    [updateSave]
  );

  const handleBuyVehicle = useCallback(
    (id: string, price: number) => {
      gameRef.current?.audio.playCheckpoint();
      updateSave((prev) => {
        if (prev.credits < price || prev.unlockedVehicles.includes(id)) return prev;
        return {
          ...prev,
          credits: prev.credits - price,
          unlockedVehicles: [...prev.unlockedVehicles, id],
          selectedVehicleId: id,
        };
      });
    },
    [updateSave]
  );

  const handleUpdateCustomization = useCallback(
    (nextCust: VehicleCustomization) => {
      const id = saveRef.current.selectedVehicleId;
      gameRef.current?.updateCustomization(nextCust);
      updateSave((prev) => ({
        ...prev,
        customizations: {
          ...prev.customizations,
          [id]: nextCust,
        },
      }));
    },
    [updateSave]
  );

  const handleBuyUpgrade = useCallback(
    (stat: 'engine' | 'brakes' | 'handling' | 'nitro', cost: number) => {
      gameRef.current?.audio.playCheckpoint();
      updateSave((prev) => {
        const id = prev.selectedVehicleId;
        const curr = prev.customizations[id] ?? createDefaultCustomization(getVehicleById(id));
        if (prev.credits < cost || curr.upgrades[stat] >= 3) return prev;
        const updated: VehicleCustomization = {
          ...curr,
          upgrades: {
            ...curr.upgrades,
            [stat]: curr.upgrades[stat] + 1,
          },
        };
        gameRef.current?.updateCustomization(updated);
        return {
          ...prev,
          credits: prev.credits - cost,
          customizations: { ...prev.customizations, [id]: updated },
        };
      });
    },
    [updateSave]
  );

  const handleSettingsChange = useCallback(
    (next: GameSettings) => {
      gameRef.current?.updateSettings(next);
      updateSave((prev) => ({ ...prev, settings: next }));
    },
    [updateSave]
  );

  const handleToggleAudio = useCallback(() => {
    const next = { ...saveRef.current.settings, audioEnabled: !saveRef.current.settings.audioEnabled };
    handleSettingsChange(next);
  }, [handleSettingsChange]);

  const handleResetSave = useCallback(() => {
    const fresh = createInitialSaveData();
    persistSaveData(fresh);
    setSave(fresh);
    gameRef.current?.updateSettings(fresh.settings);
    const cust = fresh.customizations[fresh.selectedVehicleId];
    gameRef.current?.setVehicle(fresh.selectedVehicleId, cust);
  }, []);

  // Enter / Space shortcut from Main Menu
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (screenRef.current === 'menu' && (e.code === 'Enter' || e.code === 'Space')) {
        e.preventDefault();
        handlePlay();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handlePlay]);

  const selectedSpec = getVehicleById(save.selectedVehicleId);
  const currentCust =
    save.customizations[save.selectedVehicleId] ?? createDefaultCustomization(selectedSpec);
  const safeSelectedId = save.unlockedVehicles.includes(save.selectedVehicleId)
    ? save.selectedVehicleId
    : save.unlockedVehicles[0] ?? 'aether-gtx';

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#05080f]">
      {/* Isolated Full-Bleed WebGL Canvas Container */}
      <div ref={mountRef} className="fixed inset-0 h-full w-full" />

      {/* LOADING SCREEN (Landscape 16:9) */}
      {screen === 'loading' && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#05080f] p-6">
          <div className="font-[var(--font-display)] text-4xl font-extrabold tracking-widest text-white">
            NEON <span className="text-cyan-400">DRIVE</span>
          </div>
          <div className="mt-2 font-[var(--font-ui)] text-xs tracking-[0.35em] text-slate-400 uppercase">
            Initializing 3D World &amp; Physics
          </div>
          <div className="mt-6 h-1.5 w-64 overflow-hidden rounded bg-slate-800">
            <div className="h-full w-2/3 bg-cyan-400" />
          </div>
        </div>
      )}

      {/* MAIN MENU */}
      {screen === 'menu' && (
        <MainMenu
          credits={save.credits}
          selectedVehicle={getVehicleById(safeSelectedId)}
          audioEnabled={save.settings.audioEnabled}
          onPlay={handlePlay}
          onGarage={() => navigate('garage')}
          onMap={() => navigate('map')}
          onMissions={() => navigate('missions')}
          onSettings={() => navigate('settings')}
          onToggleAudio={handleToggleAudio}
          onFullscreen={() => void requestLandscapeFullscreen()}
        />
      )}

      {/* ACTIVE GAMEPLAY HUD */}
      {screen === 'playing' && (
        <>
          <HudOverlay
            telemetry={telemetry}
            settings={save.settings}
            showTouch={showTouch}
            onCycleCamera={() => gameRef.current?.cycleCamera()}
            onToggleLights={() => gameRef.current?.toggleHeadlights()}
            onToggleAudio={handleToggleAudio}
            onToggleTouch={() => setShowTouch((v) => !v)}
            onOpenMap={() => navigate('map')}
            onPause={() => {
              setScreen('paused');
              gameRef.current?.setScreen('paused');
            }}
            onRepair={() => gameRef.current?.repairVehicle()}
          />
          {showTouch && gameRef.current && (
            <MobileControls
              steeringMode={save.settings.steeringMode}
              touchInput={gameRef.current.controller.touchInput}
              onCameraCycle={() => gameRef.current?.cycleCamera()}
            />
          )}
        </>
      )}

      {/* GARAGE (360° 3D SHOWROOM) */}
      {screen === 'garage' && (
        <GarageScreen
          credits={save.credits}
          unlockedVehicles={save.unlockedVehicles}
          selectedVehicleId={save.selectedVehicleId}
          customization={currentCust}
          onSelectVehicle={handleSelectVehicle}
          onBuyVehicle={handleBuyVehicle}
          onUpdateCustomization={handleUpdateCustomization}
          onBuyUpgrade={handleBuyUpgrade}
          onOrbit={(dx, dz) => gameRef.current?.orbitGarage(dx, dz)}
          onBack={() => {
            if (!save.unlockedVehicles.includes(save.selectedVehicleId)) {
              handleSelectVehicle(safeSelectedId);
            }
            navigate('menu');
          }}
          onDriveNow={handlePlay}
        />
      )}

      {/* WORLD MAP */}
      {screen === 'map' && (
        <WorldMapScreen
          playerX={telemetry.playerX}
          playerZ={telemetry.playerZ}
          onFastTravel={handleFastTravel}
          onBack={() => navigate(prevScreen === 'playing' ? 'playing' : 'menu')}
        />
      )}

      {/* MISSIONS */}
      {screen === 'missions' && (
        <MissionsScreen
          completedMissions={save.completedMissions}
          onStartMission={handleStartMission}
          onBack={() => navigate('menu')}
        />
      )}

      {/* SETTINGS */}
      {screen === 'settings' && (
        <SettingsScreen
          settings={save.settings}
          onChange={handleSettingsChange}
          onBack={() => navigate(prevScreen === 'paused' ? 'paused' : 'menu')}
          onFullscreen={() => void requestLandscapeFullscreen()}
          onResetSave={handleResetSave}
        />
      )}

      {/* PAUSE MODAL */}
      {screen === 'paused' && (
        <PauseModal
          onResume={() => {
            setScreen('playing');
            gameRef.current?.setScreen('playing');
          }}
          onRestart={() => handleStartMission(activeMissionDef)}
          onGarage={() => navigate('garage')}
          onSettings={() => navigate('settings')}
          onMenu={() => navigate('menu')}
        />
      )}

      {/* VICTORY / GAME OVER MODAL */}
      {(screen === 'victory' || screen === 'gameover') && missionResult && (
        <ResultsModal
          result={missionResult}
          onRetry={() => handleStartMission(activeMissionDef)}
          onMissions={() => navigate('missions')}
          onMenu={() => navigate('menu')}
        />
      )}

      {/* STRICT LANDSCAPE-ONLY ROTATION GUARD (mobile held vertically) */}
      {isPortrait && (
        <div className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[#05080f] p-8 text-center">
          <RotateCw className="h-12 w-12 text-cyan-400" />
          <h2 className="mt-4 font-[var(--font-display)] text-xl font-extrabold tracking-wider text-white">
            ROTATE TO LANDSCAPE
          </h2>
          <p className="mt-2 max-w-xs text-sm text-slate-300">
            NEON DRIVE is designed strictly for horizontal 16:9 widescreen gameplay. Turn your device sideways to play.
          </p>
        </div>
      )}
    </div>
  );
}
