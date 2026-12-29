import React, { useState } from 'react';
import { Compass, Hand, Minus, Plus, RotateCcw, RotateCw } from 'lucide-react';

export type CityCameraRegion = 'west' | 'bridge' | 'east' | 'overview';

interface CameraControlsProps {
  showPanToggle: boolean;
  cameraPanMode: boolean;
  onTogglePanMode: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onRotateLeft: () => void;
  onRotateRight: () => void;
  onResetView: () => void;
  onFocusRegion: (region: CityCameraRegion) => void;
  dockCollapsed: boolean;
}

export const CameraControls: React.FC<CameraControlsProps> = ({
  showPanToggle,
  cameraPanMode,
  onTogglePanMode,
  onZoomIn,
  onZoomOut,
  onRotateLeft,
  onRotateRight,
  onResetView,
  onFocusRegion,
  dockCollapsed,
}) => {
  const [activeRegion, setActiveRegion] = useState<CityCameraRegion>('overview');

  const jumpTo = (region: CityCameraRegion) => {
    setActiveRegion(region);
    onFocusRegion(region);
  };

  return (
    <div
      className={`fixed safe-right z-20 flex flex-col items-end gap-1.5 pointer-events-auto transition-transform duration-200 ${
        dockCollapsed ? 'safe-bottom-panel-collapsed' : 'safe-bottom-panel-expanded'
      }`}
    >
      {/* Quick Intercity Camera Jump: Kota 1 <-> Jembatan Merah-Putih <-> Kota 2 */}
      <div className="hud-surface-subtle rounded-xl p-1 flex flex-col gap-1 shadow-lg">
        <button
          type="button"
          onClick={() => jumpTo('west')}
          aria-label="Fokus Kota 1"
          title="Kota 1 — Nusantara Barat"
          className={`min-w-[44px] min-h-[36px] px-1.5 rounded-lg text-[10px] font-bold tracking-tight transition-colors cursor-pointer ${
            activeRegion === 'west'
              ? 'bg-sky-500 text-slate-950'
              : 'text-slate-100 hover:bg-white/10'
          }`}
        >
          Kota 1
        </button>
        <button
          type="button"
          onClick={() => jumpTo('bridge')}
          aria-label="Fokus Jembatan Merah-Putih"
          title="Jembatan Merah-Putih"
          className={`min-w-[44px] min-h-[36px] px-1.5 rounded-lg text-[10px] font-bold tracking-tight transition-colors cursor-pointer ${
            activeRegion === 'bridge'
              ? 'bg-rose-500 text-white'
              : 'text-rose-200 hover:bg-white/10'
          }`}
        >
          Tol
        </button>
        <button
          type="button"
          onClick={() => jumpTo('east')}
          aria-label="Fokus Kota 2"
          title="Kota 2 — Bahari Timur"
          className={`min-w-[44px] min-h-[36px] px-1.5 rounded-lg text-[10px] font-bold tracking-tight transition-colors cursor-pointer ${
            activeRegion === 'east'
              ? 'bg-emerald-500 text-slate-950'
              : 'text-slate-100 hover:bg-white/10'
          }`}
        >
          Kota 2
        </button>
      </div>

      {showPanToggle && (
        <button
          type="button"
          onClick={onTogglePanMode}
          aria-label="Mode Geser Kamera"
          title={cameraPanMode ? 'Kembali ke Mode Bangun' : 'Geser Kamera dengan 1 Jari'}
          className={`min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center shadow-lg transition-colors cursor-pointer border ${
            cameraPanMode
              ? 'bg-sky-500 border-sky-300 text-slate-950'
              : 'hud-surface-subtle text-slate-100 hover:bg-slate-800/95'
          }`}
        >
          <Hand className="w-4 h-4" />
        </button>
      )}

      <div className="hud-surface-subtle rounded-xl p-1 flex flex-col gap-1 shadow-lg">
        <button
          type="button"
          onClick={onZoomIn}
          aria-label="Perbesar"
          className="min-w-[40px] min-h-[40px] rounded-lg hover:bg-white/10 active:bg-white/15 text-slate-100 flex items-center justify-center cursor-pointer"
        >
          <Plus className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={onZoomOut}
          aria-label="Perkecil"
          className="min-w-[40px] min-h-[40px] rounded-lg hover:bg-white/10 active:bg-white/15 text-slate-100 flex items-center justify-center cursor-pointer"
        >
          <Minus className="w-4 h-4" />
        </button>
        <div className="h-px bg-slate-700/60 mx-1" />
        <button
          type="button"
          onClick={onRotateLeft}
          aria-label="Putar Kiri"
          className="min-w-[40px] min-h-[40px] rounded-lg hover:bg-white/10 active:bg-white/15 text-slate-100 flex items-center justify-center cursor-pointer"
        >
          <RotateCcw className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={onRotateRight}
          aria-label="Putar Kanan"
          className="min-w-[40px] min-h-[40px] rounded-lg hover:bg-white/10 active:bg-white/15 text-slate-100 flex items-center justify-center cursor-pointer"
        >
          <RotateCw className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => {
            setActiveRegion('overview');
            onResetView();
          }}
          aria-label="Reset Kamera"
          title="Lihat Seluruh Koridor Kota"
          className="min-w-[40px] min-h-[40px] rounded-lg hover:bg-white/10 active:bg-white/15 text-sky-300 flex items-center justify-center cursor-pointer"
        >
          <Compass className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
