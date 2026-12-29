/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import {
  AdvisorNotification,
  BuildTool,
  CityStats,
  InfoOverlay,
  ResolvedIntersectionControl,
  SimSpeed,
  TaxRates,
  TileData,
  ToolCategory,
} from './types/city';
import { cityAudio } from './engine/audio';
import { CitySimulation, SAVE_STORAGE_KEY } from './engine/simulation';
import { CityWorld3D, DragCostPreview } from './engine/CityWorld3D';
import { TitleScreen } from './components/TitleScreen';
import { TopHud } from './components/TopHud';
import { BottomToolbar } from './components/BottomToolbar';
import { CameraControls } from './components/CameraControls';
import { InspectCard } from './components/InspectCard';
import { EconomyModal } from './components/EconomyModal';
import { AdvisorToast } from './components/AdvisorToast';

const CATEGORY_DEFAULT_TOOL: Partial<Record<ToolCategory, BuildTool>> = {
  inspect: 'inspect',
  roads: 'road',
  zones: 'zone_residential',
  utilities: 'power_wind',
  garbage: 'landfill',
  services: 'hospital',
  transport: 'bus_depot',
  parks: 'park',
  bulldoze: 'bulldoze',
};

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const simRef = useRef<CitySimulation | null>(null);
  const worldRef = useRef<CityWorld3D | null>(null);
  const toastTimeoutRef = useRef<number | null>(null);
  const inspectedCoordRef = useRef<{ x: number; z: number } | null>(null);

  const [inTitle, setInTitle] = useState(true);
  const [hasSavedCity, setHasSavedCity] = useState(false);
  const [stats, setStats] = useState<CityStats | null>(null);
  const [speed, setSpeed] = useState<SimSpeed>(1);
  const [muted, setMuted] = useState(() => cityAudio.isMuted());
  const [activeCategory, setActiveCategory] = useState<ToolCategory>('inspect');
  const [activeTool, setActiveTool] = useState<BuildTool>('inspect');
  const [activeOverlay, setActiveOverlay] = useState<InfoOverlay>('none');
  const [zoneBrushSize, setZoneBrushSize] = useState<1 | 2 | 3>(2);
  const [undergroundMode, setUndergroundMode] = useState(false);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [cameraPanMode, setCameraPanMode] = useState(false);
  const [inspectedTile, setInspectedTile] = useState<TileData | null>(null);
  const [economyOpen, setEconomyOpen] = useState(false);
  const [notification, setNotification] = useState<AdvisorNotification | null>(null);
  const [dragPreview, setDragPreview] = useState<DragCostPreview | null>(null);

  const pushToast = useCallback((note: AdvisorNotification) => {
    setNotification(note);
    if (toastTimeoutRef.current) {
      window.clearTimeout(toastTimeoutRef.current);
    }
    toastTimeoutRef.current = window.setTimeout(() => {
      setNotification((cur) => (cur?.id === note.id ? null : cur));
    }, 4400);
  }, []);

  // Mount isolated Three.js canvas & simulation engine exactly once
  useEffect(() => {
    const mountEl = canvasMountRef.current;
    if (!mountEl) return;

    const hadSave = (() => {
      try {
        return Boolean(localStorage.getItem(SAVE_STORAGE_KEY));
      } catch {
        return false;
      }
    })();
    setHasSavedCity(hadSave);

    const sim = new CitySimulation(
      () => {
        worldRef.current?.markVisualsDirty();
      },
      (note) => {
        // Always defer toast React setState outside the requestAnimationFrame stack
        window.setTimeout(() => {
          pushToast(note);
        }, 0);
      },
    );
    simRef.current = sim;
    setStats({ ...sim.stats });

    const world = new CityWorld3D(mountEl, sim, {
      onInspectTile: (tile) => {
        if (tile) {
          inspectedCoordRef.current = { x: tile.x, z: tile.z };
          setInspectedTile({ ...tile });
          cityAudio.playTap();
        } else {
          inspectedCoordRef.current = null;
          setInspectedTile(null);
        }
      },
      onStatsTick: () => {
        setStats({ ...sim.stats });
        if (inspectedCoordRef.current) {
          const fresh = sim.getTile(inspectedCoordRef.current.x, inspectedCoordRef.current.z);
          setInspectedTile(fresh ? { ...fresh } : null);
        }
      },
      onDragPreview: (preview) => {
        setDragPreview(preview);
      },
    });
    worldRef.current = world;

    return () => {
      if (toastTimeoutRef.current) window.clearTimeout(toastTimeoutRef.current);
      world.dispose();
      worldRef.current = null;
      simRef.current = null;
    };
  }, [pushToast]);

  // Global gameplay keyboard shortcuts
  useEffect(() => {
    if (inTitle) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.code === 'KeyH') {
        setDockCollapsed((prev) => !prev);
      } else if (e.code === 'Space') {
        e.preventDefault();
        setSpeed((prev) => {
          const next: SimSpeed = prev === 0 ? 1 : 0;
          worldRef.current?.setSpeed(next);
          return next;
        });
      } else if (e.code === 'Escape') {
        if (economyOpen) {
          setEconomyOpen(false);
        } else if (inspectedTile) {
          inspectedCoordRef.current = null;
          setInspectedTile(null);
          worldRef.current?.clearSelection();
        } else if (activeTool !== 'inspect') {
          setActiveCategory('inspect');
          setActiveTool('inspect');
          setCameraPanMode(false);
          setUndergroundMode(false);
          worldRef.current?.setUndergroundMode(false);
          worldRef.current?.setTool('inspect');
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [inTitle, economyOpen, inspectedTile, activeTool]);

  const handleStartGame = useCallback(() => {
    cityAudio.playTap();
    setInTitle(false);
    worldRef.current?.startGameplay();
    simRef.current?.pushNotification(
      'Koridor Nusantara aktif! Kota 1 & Kota 2 kini terhubung melalui Tol dan Jembatan Merah-Putih.',
      'info',
    );
  }, []);

  const handleNewCityFromTitle = useCallback(() => {
    cityAudio.playTap();
    simRef.current?.resetCity();
    worldRef.current?.markVisualsDirty();
    setHasSavedCity(false);
    setInTitle(false);
    worldRef.current?.startGameplay();
  }, []);

  const handleChangeSpeed = useCallback((next: SimSpeed) => {
    cityAudio.playTap();
    setSpeed(next);
    worldRef.current?.setSpeed(next);
  }, []);

  const handleToggleMute = useCallback(() => {
    const nextMuted = cityAudio.toggleMute();
    setMuted(nextMuted);
  }, []);

  const handleSelectCategory = useCallback((cat: ToolCategory) => {
    cityAudio.playTap();
    setActiveCategory(cat);
    const defaultTool = CATEGORY_DEFAULT_TOOL[cat];
    if (defaultTool) {
      setActiveTool(defaultTool);
      setCameraPanMode(false);
      if (defaultTool !== 'bulldoze') {
        setUndergroundMode(false);
        worldRef.current?.setUndergroundMode(false);
      }
      worldRef.current?.setTool(defaultTool);
      if (defaultTool !== 'inspect') {
        inspectedCoordRef.current = null;
        setInspectedTile(null);
      }
    }
  }, []);

  const handleSelectTool = useCallback((tool: BuildTool) => {
    cityAudio.playTap();
    setActiveTool(tool);
    setCameraPanMode(false);
    if (tool !== 'bulldoze') {
      setUndergroundMode(false);
      worldRef.current?.setUndergroundMode(false);
    }
    worldRef.current?.setTool(tool);
    if (tool !== 'inspect') {
      inspectedCoordRef.current = null;
      setInspectedTile(null);
    }
  }, []);

  const handleToggleUndergroundMode = useCallback(() => {
    cityAudio.playTap();
    setUndergroundMode((prev) => {
      const next = !prev;
      worldRef.current?.setUndergroundMode(next);
      return next;
    });
  }, []);

  const handleSelectOverlay = useCallback((ov: InfoOverlay) => {
    cityAudio.playTap();
    setActiveOverlay(ov);
    worldRef.current?.setOverlay(ov);
  }, []);

  const handleOpenOverlays = useCallback(() => {
    cityAudio.playTap();
    setDockCollapsed(false);
    setActiveCategory('overlays');
  }, []);

  const handleChangeZoneBrushSize = useCallback((size: 1 | 2 | 3) => {
    cityAudio.playTap();
    setZoneBrushSize(size);
    worldRef.current?.setZoneBrushSize(size);
  }, []);

  const handleTogglePanMode = useCallback(() => {
    cityAudio.playTap();
    setCameraPanMode((prev) => {
      const next = !prev;
      worldRef.current?.setCameraPanOverride(next);
      return next;
    });
  }, []);

  const handleBulldozeTile = useCallback((x: number, z: number) => {
    const sim = simRef.current;
    if (!sim) return;
    if (sim.applyToolAt('bulldoze', x, z)) {
      inspectedCoordRef.current = null;
      setInspectedTile(null);
      worldRef.current?.clearSelection();
      setStats({ ...sim.stats });
    }
  }, []);

  const handleToggleEmptyLandfill = useCallback((x: number, z: number) => {
    const sim = simRef.current;
    if (!sim) return;
    cityAudio.playTap();
    if (sim.toggleEmptyLandfill(x, z)) {
      const fresh = sim.getTile(x, z);
      if (fresh) setInspectedTile({ ...fresh });
      setStats({ ...sim.stats });
    }
  }, []);

  const handleChangeIntersectionControl = useCallback(
    (x: number, z: number, mode: ResolvedIntersectionControl) => {
      const sim = simRef.current;
      if (!sim) return;
      if (sim.setIntersectionControl(x, z, mode)) {
        const fresh = sim.getTile(x, z);
        if (fresh) setInspectedTile({ ...fresh });
        worldRef.current?.rebuildCityVisuals();
      }
    },
    [],
  );

  const handleUpdateTaxes = useCallback((taxes: Partial<TaxRates>) => {
    const sim = simRef.current;
    if (!sim) return;
    sim.setTaxRates(taxes);
    worldRef.current?.refreshTaxWarnings();
    setStats({ ...sim.stats });
  }, []);

  const handleRenameCity = useCallback((name: string) => {
    const sim = simRef.current;
    if (!sim) return;
    sim.setCityName(name);
    setStats({ ...sim.stats });
  }, []);

  const handleManualSave = useCallback(() => {
    cityAudio.playTap();
    simRef.current?.saveToStorage();
    setHasSavedCity(true);
  }, []);

  const handleResetCity = useCallback(() => {
    cityAudio.playBulldoze();
    const sim = simRef.current;
    if (!sim) return;
    sim.resetCity();
    inspectedCoordRef.current = null;
    setInspectedTile(null);
    worldRef.current?.clearSelection();
    worldRef.current?.markVisualsDirty();
    worldRef.current?.resetCamera();
    setStats({ ...sim.stats });
  }, []);

  return (
    <div className="fixed inset-0 w-screen h-dvh overflow-hidden overscroll-none touch-none bg-[#0b111d]">
      {/* Isolated Full-Bleed 3D WebGL Canvas Mount */}
      <div
        ref={canvasMountRef}
        className="fixed inset-0 w-screen h-dvh overflow-hidden overscroll-none touch-none z-0"
      />

      {/* Title Screen over live orbiting 3D valley */}
      {inTitle && stats && (
        <TitleScreen
          hasSavedCity={hasSavedCity}
          savedCityName={stats.cityName}
          savedPopulation={stats.population}
          onStart={handleStartGame}
          onNewCity={handleNewCityFromTitle}
        />
      )}

      {/* Active Gameplay HUD */}
      {!inTitle && stats && (
        <>
          <TopHud
            stats={stats}
            speed={speed}
            muted={muted}
            activeOverlay={activeOverlay}
            onChangeSpeed={handleChangeSpeed}
            onToggleMute={handleToggleMute}
            onOpenOverlays={handleOpenOverlays}
            onOpenEconomy={() => {
              cityAudio.playTap();
              setEconomyOpen(true);
            }}
          />

          <AdvisorToast notification={notification} />

          {/* Active Lapisan Info (Info View) Compact Banner when building or dock collapsed */}
          {activeOverlay !== 'none' && !dragPreview?.visible && (activeCategory !== 'overlays' || dockCollapsed) && (
            <div className="fixed safe-top-banner left-1/2 -translate-x-1/2 z-30 pointer-events-auto">
              <div className="hud-surface-subtle rounded-xl px-3 py-1.5 text-xs font-semibold text-slate-100 flex items-center gap-2.5 shadow-lg border border-sky-400/35">
                <span className="whitespace-nowrap">
                  Lapisan Info:{' '}
                  <span
                    className={
                      activeOverlay === 'power'
                        ? 'text-blue-300 font-bold'
                        : activeOverlay === 'water'
                          ? 'text-cyan-300 font-bold'
                          : activeOverlay === 'garbage'
                            ? 'text-amber-300 font-bold'
                            : activeOverlay === 'traffic'
                              ? 'text-amber-300 font-bold'
                              : activeOverlay === 'services'
                                ? 'text-rose-300 font-bold'
                                : 'text-green-300 font-bold'
                    }
                  >
                    {activeOverlay === 'power'
                      ? `Listrik (${stats.powerCoveragePct}%)`
                      : activeOverlay === 'water'
                        ? `Air ${stats.waterCoveragePct}% · Limbah ${stats.sewageCoveragePct}%${
                            stats.waterContaminated ? ' (Tercemar!)' : ''
                          }`
                        : activeOverlay === 'garbage'
                          ? `Sampah (${stats.garbageProduced}/${stats.garbageCapacity} ton/hr${
                              stats.landfillCount > 0 ? ` · TPA ${stats.landfillStoredPct}%` : ''
                            })`
                          : activeOverlay === 'traffic'
                            ? `Lalu Lintas (${stats.trafficFlow}%)`
                            : activeOverlay === 'services'
                              ? `Layanan (Polisi ${stats.policeCoveragePct}% · Damkar ${stats.fireCoveragePct}% · RS ${stats.hospitalCoveragePct}%)`
                              : `Nilai Tanah (${stats.avgLandValue}/100)`}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => handleSelectOverlay('none')}
                  aria-label="Matikan Lapisan Info"
                  className="min-w-[28px] min-h-[28px] rounded-lg bg-slate-800/90 hover:bg-slate-700 text-slate-200 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* Underground Pipe View Indicator Banner */}
          {(activeTool === 'water_pipe' || (activeTool === 'bulldoze' && undergroundMode)) &&
            activeOverlay === 'none' &&
            !dragPreview?.visible && (
              <div className="fixed safe-top-banner left-1/2 -translate-x-1/2 z-30 pointer-events-auto">
                <div className="hud-surface-subtle rounded-xl px-3 py-1.5 text-xs font-semibold text-cyan-100 flex items-center gap-2.5 shadow-lg border border-cyan-400/45">
                  <span className="whitespace-nowrap">
                    <span className="text-cyan-300 font-bold">Mode Bawah Tanah</span>
                    {' · '}
                    {activeTool === 'water_pipe'
                      ? 'Pipa Air (Biru) & Limbah (Cokelat)'
                      : 'Buldoser Hapus Pipa Bawah Tanah'}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      if (activeTool === 'water_pipe') {
                        handleSelectTool('inspect');
                        setActiveCategory('inspect');
                      } else {
                        handleToggleUndergroundMode();
                      }
                    }}
                    aria-label="Keluar dari Mode Bawah Tanah"
                    className="min-w-[28px] min-h-[28px] rounded-lg bg-slate-800/90 hover:bg-slate-700 text-slate-200 flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}

          {/* Live Road Drag Cost Indicator */}
          {dragPreview?.visible && (
            <div className="fixed safe-top-drag left-1/2 -translate-x-1/2 z-30 pointer-events-none">
              <div
                className={`hud-surface-subtle rounded-xl px-3.5 py-1.5 text-xs font-bold flex items-center gap-2 shadow-lg border ${
                  dragPreview.valid
                    ? 'border-emerald-400/55 text-emerald-200'
                    : 'border-rose-400/55 text-rose-200'
                }`}
              >
                <span>{dragPreview.roadLabel}</span>
                {dragPreview.hasIntersection && dragPreview.valid && (
                  <>
                    <span className="text-slate-400">·</span>
                    <span className="text-sky-300">Simpang + Zebra Cross</span>
                  </>
                )}
                <span className="text-slate-400">·</span>
                <span className="font-mono-num">{dragPreview.count} Petak</span>
                <span className="text-slate-400">·</span>
                <span className="font-mono-num">
                  {dragPreview.isRefund ? `+$${dragPreview.cost}` : `$${dragPreview.cost}`}
                </span>
              </div>
            </div>
          )}

          {/* Active Intersection Traffic Control Banner */}
          {activeTool === 'traffic_control' && activeOverlay === 'none' && !dragPreview?.visible && (
            <div className="fixed safe-top-banner left-1/2 -translate-x-1/2 z-30 pointer-events-auto">
              <div className="hud-surface-subtle rounded-xl px-3 py-1.5 text-xs font-semibold text-slate-100 flex items-center gap-2.5 shadow-lg border border-emerald-400/45">
                <span className="whitespace-nowrap flex items-center gap-2">
                  <span className="text-emerald-300 font-bold">Atur Persimpangan</span>
                  <span className="text-slate-400">·</span>
                  <span className="text-emerald-300">Hijau: APILL</span>
                  <span className="text-rose-300">Merah: STOP</span>
                  <span className="text-sky-300">Biru: Prioritas</span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    handleSelectTool('inspect');
                    setActiveCategory('inspect');
                  }}
                  aria-label="Keluar dari Mode Atur Persimpangan"
                  className="min-w-[28px] min-h-[28px] rounded-lg bg-slate-800/90 hover:bg-slate-700 text-slate-200 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          {inspectedTile && (
            <InspectCard
              tile={inspectedTile}
              dockCollapsed={dockCollapsed}
              intersectionControl={
                simRef.current?.getEffectiveIntersectionControl(
                  inspectedTile.x,
                  inspectedTile.z,
                ) ?? null
              }
              onClose={() => {
                inspectedCoordRef.current = null;
                setInspectedTile(null);
                worldRef.current?.clearSelection();
              }}
              onBulldoze={handleBulldozeTile}
              onToggleEmptyLandfill={handleToggleEmptyLandfill}
              onChangeIntersectionControl={handleChangeIntersectionControl}
            />
          )}

          <CameraControls
            showPanToggle={activeTool !== 'inspect' && activeTool !== 'traffic_control'}
            cameraPanMode={cameraPanMode}
            onTogglePanMode={handleTogglePanMode}
            onZoomIn={() => worldRef.current?.zoomBy(-6)}
            onZoomOut={() => worldRef.current?.zoomBy(6)}
            onRotateLeft={() => worldRef.current?.rotateBy(-0.42)}
            onRotateRight={() => worldRef.current?.rotateBy(0.42)}
            onResetView={() => worldRef.current?.resetCamera()}
            onFocusRegion={(region) => {
              cityAudio.playTap();
              worldRef.current?.focusCityRegion(region);
            }}
            dockCollapsed={dockCollapsed}
          />

          <BottomToolbar
            activeCategory={activeCategory}
            activeTool={activeTool}
            activeOverlay={activeOverlay}
            zoneBrushSize={zoneBrushSize}
            undergroundMode={undergroundMode}
            stats={stats}
            rci={stats.rci}
            money={stats.money}
            collapsed={dockCollapsed}
            onToggleCollapsed={() => {
              cityAudio.playTap();
              setDockCollapsed((prev) => !prev);
            }}
            onToggleUndergroundMode={handleToggleUndergroundMode}
            onSelectCategory={handleSelectCategory}
            onSelectTool={handleSelectTool}
            onChangeZoneBrushSize={handleChangeZoneBrushSize}
            onSelectOverlay={handleSelectOverlay}
          />

          {economyOpen && (
            <EconomyModal
              stats={stats}
              onClose={() => setEconomyOpen(false)}
              onUpdateTaxes={handleUpdateTaxes}
              onRenameCity={handleRenameCity}
              onManualSave={handleManualSave}
              onResetCity={handleResetCity}
              onOpenServicesOverlay={() => {
                cityAudio.playTap();
                setEconomyOpen(false);
                setActiveOverlay('services');
                worldRef.current?.setOverlay('services');
                setDockCollapsed(false);
                setActiveCategory('overlays');
              }}
            />
          )}
        </>
      )}
    </div>
  );
}
