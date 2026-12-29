import React from 'react';
import {
  AlertTriangle,
  Anchor,
  Building2,
  Bus,
  Car,
  ChevronDown,
  ChevronUp,
  Columns2,
  Container,
  Droplets,
  Eye,
  Factory,
  Filter,
  Flame,
  GitBranch,
  GitFork,
  GraduationCap,
  Hammer,
  Home,
  Hospital,
  Landmark,
  Layers,
  Mail,
  Milestone,
  Paintbrush,
  Plane,
  Recycle,
  Rocket,
  Route,
  Search,
  Shield,
  Ship,
  SlidersHorizontal,
  Sparkles,
  Sun,
  TrainFront,
  TramFront,
  Trash2,
  Trees,
  TrendingUp,
  Trophy,
  Waves,
  Wind,
  Zap,
} from 'lucide-react';
import {
  BuildTool,
  CityStats,
  InfoOverlay,
  RCIDemand,
  TOOL_SPECS,
  ToolCategory,
} from '../types/city';

interface BottomToolbarProps {
  activeCategory: ToolCategory;
  activeTool: BuildTool;
  activeOverlay: InfoOverlay;
  zoneBrushSize: 1 | 2 | 3;
  undergroundMode: boolean;
  stats: CityStats;
  rci: RCIDemand;
  money: number;
  collapsed: boolean;
  onToggleCollapsed: () => void;
  onToggleUndergroundMode: () => void;
  onSelectCategory: (cat: ToolCategory) => void;
  onSelectTool: (tool: BuildTool) => void;
  onChangeZoneBrushSize: (size: 1 | 2 | 3) => void;
  onSelectOverlay: (ov: InfoOverlay) => void;
}

const CATEGORIES: Array<{
  id: ToolCategory;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  accent: string;
}> = [
  { id: 'inspect', label: 'Inspeksi', icon: Search, accent: 'text-sky-300' },
  { id: 'roads', label: 'Jalan', icon: Route, accent: 'text-slate-200' },
  { id: 'zones', label: 'Zona', icon: Home, accent: 'text-emerald-400' },
  { id: 'utilities', label: 'Listrik & Air', icon: Zap, accent: 'text-amber-300' },
  { id: 'garbage', label: 'Sampah', icon: Trash2, accent: 'text-amber-400' },
  { id: 'services', label: 'Layanan', icon: Hospital, accent: 'text-rose-400' },
  { id: 'transport', label: 'Transport', icon: Bus, accent: 'text-sky-400' },
  { id: 'parks', label: 'Taman & Rekreasi', icon: Trees, accent: 'text-emerald-300' },
  { id: 'bulldoze', label: 'Hapus', icon: Hammer, accent: 'text-red-400' },
  { id: 'overlays', label: 'Info', icon: Layers, accent: 'text-cyan-300' },
];

const CATEGORY_TOOLS: Partial<Record<ToolCategory, BuildTool[]>> = {
  roads: ['road', 'road_avenue', 'highway', 'interchange', 'traffic_control'],
  zones: ['zone_residential', 'zone_commercial', 'zone_industrial'],
  utilities: [
    'water_pipe',
    'water_tower',
    'water_pump',
    'sewage_drain',
    'sewage_treatment',
    'power_wind',
    'power_solar',
    'power_coal',
  ],
  garbage: ['landfill', 'recycling_center', 'waste_to_energy'],
  services: ['hospital', 'police', 'fire', 'school'],
  transport: [
    'bus_depot',
    'metro_entrance',
    'train_station',
    'cargo_center',
    'harbor',
    'cargo_harbor',
    'airport',
    'space_elevator',
  ],
  parks: [
    'park',
    'plaza_fountain',
    'aquatic_center',
    'library_museum',
    'stadium',
    'tree_grove',
    'street_prop',
  ],
};

const OVERLAY_ITEMS: Array<{
  id: InfoOverlay;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  colorClass: string;
  activeBg: string;
}> = [
  { id: 'none', label: 'Normal', icon: Eye, colorClass: 'text-slate-200', activeBg: 'bg-slate-200 text-slate-950' },
  { id: 'power', label: 'Listrik', icon: Zap, colorClass: 'text-blue-400', activeBg: 'bg-blue-500 text-white' },
  { id: 'water', label: 'Air', icon: Droplets, colorClass: 'text-cyan-300', activeBg: 'bg-cyan-400 text-slate-950' },
  { id: 'garbage', label: 'Sampah', icon: Trash2, colorClass: 'text-amber-400', activeBg: 'bg-amber-400 text-slate-950' },
  { id: 'traffic', label: 'Lalu Lintas', icon: Car, colorClass: 'text-amber-300', activeBg: 'bg-emerald-500 text-slate-950' },
  { id: 'landValue', label: 'Nilai Tanah', icon: TrendingUp, colorClass: 'text-emerald-400', activeBg: 'bg-green-400 text-slate-950' },
  { id: 'services', label: 'Layanan', icon: Shield, colorClass: 'text-rose-400', activeBg: 'bg-rose-500 text-white' },
];

function getToolIcon(tool: BuildTool): React.ComponentType<{ className?: string }> {
  switch (tool) {
    case 'road':
      return Route;
    case 'road_avenue':
      return Columns2;
    case 'highway':
      return Milestone;
    case 'interchange':
      return GitFork;
    case 'traffic_control':
      return SlidersHorizontal;
    case 'zone_residential':
      return Home;
    case 'zone_commercial':
      return Building2;
    case 'zone_industrial':
      return Factory;
    case 'power_wind':
      return Wind;
    case 'power_solar':
      return Sun;
    case 'power_coal':
      return Zap;
    case 'water_pipe':
      return GitBranch;
    case 'water_tower':
      return Droplets;
    case 'water_pump':
      return Waves;
    case 'sewage_drain':
      return Filter;
    case 'sewage_treatment':
      return Recycle;
    case 'landfill':
      return Trash2;
    case 'recycling_center':
      return Recycle;
    case 'waste_to_energy':
      return Flame;
    case 'hospital':
      return Hospital;
    case 'police':
      return Shield;
    case 'fire':
      return Flame;
    case 'school':
      return GraduationCap;
    case 'bus_depot':
      return Bus;
    case 'metro_entrance':
      return TramFront;
    case 'train_station':
      return TrainFront;
    case 'cargo_center':
      return Container;
    case 'harbor':
      return Ship;
    case 'cargo_harbor':
      return Anchor;
    case 'airport':
      return Plane;
    case 'space_elevator':
      return Rocket;
    case 'park':
    case 'tree_grove':
      return Trees;
    case 'plaza_fountain':
      return Sparkles;
    case 'aquatic_center':
      return Waves;
    case 'library_museum':
      return Landmark;
    case 'stadium':
      return Trophy;
    case 'street_prop':
      return Mail;
    case 'bulldoze':
      return Hammer;
    default:
      return Search;
  }
}

function getToolAccent(tool: BuildTool): string {
  switch (tool) {
    case 'road':
      return 'text-slate-200';
    case 'road_avenue':
      return 'text-emerald-300';
    case 'highway':
      return 'text-amber-300';
    case 'interchange':
      return 'text-sky-300';
    case 'traffic_control':
      return 'text-emerald-300';
    case 'zone_residential':
      return 'text-emerald-400';
    case 'zone_commercial':
      return 'text-sky-400';
    case 'zone_industrial':
      return 'text-amber-400';
    case 'power_wind':
    case 'power_solar':
    case 'power_coal':
      return 'text-yellow-300';
    case 'water_pipe':
      return 'text-sky-300';
    case 'water_tower':
    case 'water_pump':
      return 'text-cyan-300';
    case 'sewage_drain':
      return 'text-amber-500';
    case 'sewage_treatment':
      return 'text-emerald-400';
    case 'landfill':
      return 'text-amber-400';
    case 'recycling_center':
      return 'text-emerald-400';
    case 'waste_to_energy':
      return 'text-orange-400';
    case 'hospital':
      return 'text-rose-400';
    case 'police':
      return 'text-blue-400';
    case 'fire':
      return 'text-orange-400';
    case 'school':
      return 'text-amber-300';
    case 'bus_depot':
      return 'text-yellow-300';
    case 'metro_entrance':
      return 'text-sky-300';
    case 'train_station':
      return 'text-orange-400';
    case 'cargo_center':
      return 'text-amber-400';
    case 'harbor':
      return 'text-cyan-300';
    case 'cargo_harbor':
      return 'text-rose-400';
    case 'airport':
      return 'text-sky-200';
    case 'space_elevator':
      return 'text-cyan-300';
    case 'park':
    case 'tree_grove':
      return 'text-emerald-300';
    case 'plaza_fountain':
      return 'text-amber-300';
    case 'aquatic_center':
      return 'text-cyan-300';
    case 'library_museum':
      return 'text-teal-300';
    case 'stadium':
      return 'text-emerald-400';
    case 'street_prop':
      return 'text-amber-200';
    case 'bulldoze':
      return 'text-red-400';
    default:
      return 'text-slate-100';
  }
}

export const BottomToolbar: React.FC<BottomToolbarProps> = ({
  activeCategory,
  activeTool,
  activeOverlay,
  zoneBrushSize,
  undergroundMode,
  stats,
  rci,
  money,
  collapsed,
  onToggleCollapsed,
  onToggleUndergroundMode,
  onSelectCategory,
  onSelectTool,
  onChangeZoneBrushSize,
  onSelectOverlay,
}) => {
  const subTools = CATEGORY_TOOLS[activeCategory];
  const showSubTray =
    !collapsed &&
    (activeCategory === 'inspect' ||
      activeCategory === 'overlays' ||
      activeCategory === 'bulldoze' ||
      (subTools && subTools.length > 0));

  const waterUsagePct =
    stats.waterSupply > 0
      ? Math.min(100, Math.round((stats.waterDemand / stats.waterSupply) * 100))
      : stats.waterDemand > 0
        ? 100
        : 0;
  const sewageUsagePct =
    stats.sewageSupply > 0
      ? Math.min(100, Math.round((stats.sewageDemand / stats.sewageSupply) * 100))
      : stats.sewageDemand > 0
        ? 100
        : 0;
  const waterShortage = stats.waterDemand > stats.waterSupply;
  const sewageShortage = stats.sewageDemand > stats.sewageSupply;
  const garbageUsagePct =
    stats.garbageCapacity > 0
      ? Math.min(100, Math.round((stats.garbageProduced / stats.garbageCapacity) * 100))
      : stats.garbageProduced > 0
        ? 100
        : 0;
  const garbageShortage = stats.garbageProduced > stats.garbageCapacity;

  return (
    <div className="fixed safe-bottom left-0 right-0 safe-x z-30 pointer-events-none flex flex-col items-center">
      {/* Collapse / Expand Handle */}
      <button
        type="button"
        onClick={onToggleCollapsed}
        className="pointer-events-auto mb-1 min-h-[30px] px-3.5 py-1 rounded-full hud-surface-subtle hover:bg-slate-800/95 text-[11px] font-semibold text-slate-200 flex items-center gap-1.5 shadow-md transition-colors cursor-pointer"
        aria-label={collapsed ? 'Tampilkan Alat Bangun' : 'Sembunyikan Alat Bangun'}
      >
        {collapsed ? (
          <>
            <ChevronUp className="w-3.5 h-3.5 text-sky-300" />
            <span>Menu Bangun</span>
          </>
        ) : (
          <>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
            <span>Sembunyikan</span>
          </>
        )}
      </button>

      {/* Main Dock Wrapper */}
      <div
        className={`pointer-events-auto w-full max-w-[920px] transition-all duration-200 ease-out origin-bottom ${
          collapsed ? 'translate-y-4 opacity-0 pointer-events-none h-0 overflow-hidden' : 'translate-y-0 opacity-100'
        }`}
      >
        {/* Contextual Sub-Tray (Buildings, Zones, or Info Overlays) */}
        {showSubTray && (
          <div className="mb-1.5 hud-panel rounded-2xl px-2 py-1.5">
            {activeCategory === 'overlays' ? (
              <div className="flex flex-col gap-2">
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                  {OVERLAY_ITEMS.map((ov) => {
                    const selected = activeOverlay === ov.id;
                    const OvIcon = ov.icon;
                    return (
                      <button
                        key={ov.id}
                        type="button"
                        onClick={() => onSelectOverlay(ov.id)}
                        className={`min-h-[44px] px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors shrink-0 cursor-pointer whitespace-nowrap ${
                          selected
                            ? ov.activeBg
                            : 'bg-slate-800/75 text-slate-200 hover:bg-slate-700/80'
                        }`}
                      >
                        <OvIcon className={`w-4 h-4 ${selected ? 'text-current' : ov.colorClass}`} />
                        <span>{ov.label}</span>
                      </button>
                    );
                  })}
                </div>

                {activeOverlay === 'power' && (
                  <div className="flex flex-wrap items-center justify-between gap-2 px-1.5 pb-0.5 text-[11px] text-slate-200">
                    <div className="flex items-center gap-3 flex-wrap">
                      <span className="flex items-center gap-1.5">
                        <span className="w-3 h-3 rounded-sm bg-blue-500 inline-block" />
                        <span>Area Teraliri</span>
                      </span>
                      <span className="flex items-center gap-1.5">
                        <span className="w-3 h-3 rounded-sm bg-blue-700 border border-blue-300 inline-block" />
                        <span>Pembangkit</span>
                      </span>
                      <span className="flex items-center gap-1.5">
                        <span className="w-3 h-3 rounded-sm bg-red-500 inline-block" />
                        <span>Tanpa Listrik</span>
                      </span>
                    </div>
                    <span className="font-mono-num font-semibold text-blue-300">
                      Suplai {stats.powerSupply}/{stats.powerDemand} MW · {stats.powerCoveragePct}% Teraliri
                    </span>
                  </div>
                )}

                {activeOverlay === 'water' && (
                  <div className="flex flex-col gap-2 px-1.5 pb-0.5 text-[11px] text-slate-200">
                    {/* Dual Side-by-Side Capacity Bars: Clean Water & Liquid Sewage */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <div className="px-2.5 py-1.5 rounded-xl bg-slate-900/80 border border-slate-700/60">
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className="flex items-center gap-1.5 font-semibold text-cyan-200">
                            <Droplets className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
                            <span>Suplai Air Bersih</span>
                          </span>
                          <span
                            className={`font-mono-num font-bold whitespace-nowrap ${
                              stats.waterContaminated || waterShortage ? 'text-rose-400' : 'text-cyan-300'
                            }`}
                          >
                            {stats.waterDemand}/{stats.waterSupply} m³/hr
                          </span>
                        </div>
                        <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
                          <div
                            className={`h-full transition-all duration-300 ${
                              stats.waterContaminated || waterShortage ? 'bg-rose-500' : 'bg-cyan-400'
                            }`}
                            style={{ width: `${waterUsagePct}%` }}
                          />
                        </div>
                      </div>

                      <div className="px-2.5 py-1.5 rounded-xl bg-slate-900/80 border border-slate-700/60">
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className="flex items-center gap-1.5 font-semibold text-amber-200">
                            <Recycle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                            <span>Kapasitas Limbah</span>
                          </span>
                          <span
                            className={`font-mono-num font-bold whitespace-nowrap ${
                              sewageShortage ? 'text-rose-400' : 'text-amber-300'
                            }`}
                          >
                            {stats.sewageDemand}/{stats.sewageSupply} m³/hr
                          </span>
                        </div>
                        <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
                          <div
                            className={`h-full transition-all duration-300 ${
                              sewageShortage ? 'bg-rose-500' : 'bg-amber-400'
                            }`}
                            style={{ width: `${sewageUsagePct}%` }}
                          />
                        </div>
                      </div>
                    </div>

                    {/* Legend + Contamination Warning */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 flex-wrap text-[10px]">
                        <span className="flex items-center gap-1">
                          <span className="w-2.5 h-2.5 rounded-sm bg-sky-400 inline-block" />
                          <span>Pipa Air</span>
                        </span>
                        <span className="flex items-center gap-1">
                          <span className="w-2.5 h-2.5 rounded-sm bg-amber-700 inline-block" />
                          <span>Pipa Limbah</span>
                        </span>
                        <span className="flex items-center gap-1">
                          <span className="w-2.5 h-2.5 rounded-sm bg-cyan-400/75 inline-block" />
                          <span>Radius 2 Petak</span>
                        </span>
                        <span className="flex items-center gap-1">
                          <span className="w-2.5 h-2.5 rounded-sm bg-[#6b4423] border border-amber-500/60 inline-block" />
                          <span>Polusi Sungai</span>
                        </span>
                      </div>

                      {stats.waterContaminated ? (
                        <span className="flex items-center gap-1 font-bold text-rose-200 bg-rose-500/25 border border-rose-400/50 px-2 py-0.5 rounded-md text-[10px]">
                          <AlertTriangle className="w-3 h-3 text-rose-300 shrink-0" />
                          <span>Air minum tercemar limbah!</span>
                        </span>
                      ) : (
                        <span className="font-mono-num font-semibold text-cyan-300 text-[10px]">
                          Air {stats.waterCoveragePct}% · Limbah {stats.sewageCoveragePct}% · {stats.pipeCount} Pipa
                        </span>
                      )}
                    </div>
                  </div>
                )}

                {activeOverlay === 'garbage' && (
                  <div className="flex flex-col gap-2 px-1.5 pb-0.5 text-[11px] text-slate-200">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <div className="px-2.5 py-1.5 rounded-xl bg-slate-900/80 border border-slate-700/60">
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className="flex items-center gap-1.5 font-semibold text-amber-200">
                            <Trash2 className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                            <span>Produksi vs. Pemrosesan</span>
                          </span>
                          <span
                            className={`font-mono-num font-bold whitespace-nowrap ${
                              garbageShortage ? 'text-rose-400' : 'text-emerald-300'
                            }`}
                          >
                            {stats.garbageProduced}/{stats.garbageCapacity} ton/hr
                          </span>
                        </div>
                        <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
                          <div
                            className={`h-full transition-all duration-300 ${
                              garbageShortage ? 'bg-rose-500' : 'bg-emerald-400'
                            }`}
                            style={{ width: `${garbageUsagePct}%` }}
                          />
                        </div>
                      </div>

                      <div className="px-2.5 py-1.5 rounded-xl bg-slate-900/80 border border-slate-700/60">
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className="flex items-center gap-1.5 font-semibold text-orange-200">
                            <Recycle className="w-3.5 h-3.5 text-orange-400 shrink-0" />
                            <span>Kepenuhan TPA</span>
                          </span>
                          <span
                            className={`font-mono-num font-bold whitespace-nowrap ${
                              stats.landfillStoredPct >= 85
                                ? 'text-rose-400'
                                : stats.landfillCount > 0
                                  ? 'text-amber-300'
                                  : 'text-slate-400'
                            }`}
                          >
                            {stats.landfillCount > 0 ? `${stats.landfillStoredPct}% Terisi` : 'Belum Ada TPA'}
                          </span>
                        </div>
                        <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
                          <div
                            className={`h-full transition-all duration-300 ${
                              stats.landfillStoredPct >= 85 ? 'bg-rose-500' : 'bg-amber-400'
                            }`}
                            style={{ width: `${stats.landfillCount > 0 ? stats.landfillStoredPct : 0}%` }}
                          />
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-emerald-300 font-semibold">Bersih</span>
                        <div className="w-28 sm:w-40 h-2.5 rounded-full bg-gradient-to-r from-green-500 via-yellow-400 to-red-600 border border-white/15" />
                        <span className="text-rose-400 font-semibold">Menumpuk</span>
                      </div>
                      {stats.garbageAlertCount > 0 ? (
                        <span className="flex items-center gap-1 font-bold text-amber-200 bg-amber-500/20 border border-amber-400/50 px-2 py-0.5 rounded-md text-[10px]">
                          <AlertTriangle className="w-3 h-3 text-amber-300 shrink-0" />
                          <span>{stats.garbageAlertCount} Gedung Menumpuk (&gt;80%)</span>
                        </span>
                      ) : (
                        <span className="font-mono-num font-semibold text-emerald-300 text-[10px]">
                          Kebersihan Kota {stats.garbageCleanPct}% · Daur Ulang +${stats.recyclingIncome}/hr
                        </span>
                      )}
                    </div>
                  </div>
                )}

                {activeOverlay === 'traffic' && (
                  <div className="flex flex-wrap items-center justify-between gap-2 px-1.5 pb-0.5 text-[11px] text-slate-200">
                    <div className="flex items-center gap-2">
                      <span className="text-emerald-300 font-semibold">Lancar</span>
                      <div className="w-28 sm:w-40 h-2.5 rounded-full bg-gradient-to-r from-green-500 via-yellow-400 to-red-600 border border-white/15" />
                      <span className="text-rose-400 font-semibold">Macet</span>
                    </div>
                    <span className="font-mono-num font-semibold text-emerald-300">
                      Kelancaran Lalu Lintas {stats.trafficFlow}%
                    </span>
                  </div>
                )}

                {activeOverlay === 'landValue' && (
                  <div className="flex flex-wrap items-center justify-between gap-2 px-1.5 pb-0.5 text-[11px] text-slate-200">
                    <div className="flex items-center gap-2">
                      <span className="text-slate-300 font-semibold">Rendah</span>
                      <div className="w-28 sm:w-40 h-2.5 rounded-full bg-gradient-to-r from-[#d9e5dc] via-[#4ade80] to-[#00e676] border border-white/15" />
                      <span className="text-green-300 font-semibold">Tinggi</span>
                    </div>
                    <span className="font-mono-num font-semibold text-green-300">
                      Nilai Tanah Rata-rata {stats.avgLandValue}/100
                    </span>
                  </div>
                )}

                {activeOverlay === 'services' && (
                  <div className="flex flex-wrap items-center justify-between gap-2 px-1.5 pb-0.5 text-[11px] text-slate-200">
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <span className="flex items-center gap-1">
                        <span className="w-2.5 h-2.5 rounded-full bg-blue-500 inline-block" />
                        <span>Polisi {stats.policeCoveragePct}%</span>
                      </span>
                      <span className="flex items-center gap-1">
                        <span className="w-2.5 h-2.5 rounded-full bg-orange-500 inline-block" />
                        <span>Damkar {stats.fireCoveragePct}%</span>
                      </span>
                      <span className="flex items-center gap-1">
                        <span className="w-2.5 h-2.5 rounded-full bg-rose-500 inline-block" />
                        <span>RS {stats.hospitalCoveragePct}%</span>
                      </span>
                    </div>
                    <span className="text-[10px] text-emerald-300 font-semibold">
                      Hijau = Lengkap · Kuning = Sebagian · Merah = Belum Terjangkau
                    </span>
                  </div>
                )}
              </div>
            ) : activeCategory === 'inspect' ? (
              <div className="flex items-center justify-between gap-2 px-2 py-1 min-h-[44px]">
                <div className="flex items-center gap-2 text-xs text-slate-100">
                  <Search className="w-4 h-4 text-sky-300 shrink-0" />
                  <span className="font-semibold">Mode Inspeksi</span>
                  <span className="text-slate-400">·</span>
                  <span className="text-slate-300 text-[11px]">
                    Ketuk gedung atau jalan mana saja untuk melihat detail &amp; hapus cepat
                  </span>
                </div>
              </div>
            ) : activeCategory === 'bulldoze' ? (
              <div className="flex flex-wrap items-center justify-between gap-2 px-2 py-1 min-h-[44px]">
                <div className="flex items-center gap-2 text-xs text-slate-100">
                  <Hammer className="w-4 h-4 text-rose-400 shrink-0" />
                  <span className="font-semibold">
                    {undergroundMode ? 'Hapus Pipa Bawah Tanah' : 'Buldoser Aktif'}
                  </span>
                  <span className="text-slate-400 hidden sm:inline">·</span>
                  <span className="text-slate-300 text-[11px] hidden sm:inline">
                    {undergroundMode
                      ? 'Ketuk atau geser di grid untuk menghapus pipa tanpa merusak gedung'
                      : 'Ketuk atau geser di atas bangunan untuk meratakan lahan (dana kembali 50%)'}
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={onToggleUndergroundMode}
                    className={`min-h-[36px] px-2.5 py-1 rounded-xl text-[11px] font-bold flex items-center gap-1.5 transition-colors cursor-pointer border whitespace-nowrap ${
                      undergroundMode
                        ? 'bg-cyan-400 border-cyan-200 text-slate-950'
                        : 'bg-slate-800/85 border-cyan-400/35 text-cyan-200 hover:bg-slate-700/85'
                    }`}
                  >
                    <GitBranch className="w-3.5 h-3.5 shrink-0" />
                    <span>{undergroundMode ? 'Mode Bawah Tanah: Aktif' : 'Mode Bawah Tanah (Pipa)'}</span>
                  </button>
                  <span className="text-[11px] font-bold text-emerald-300 whitespace-nowrap hidden md:inline">
                    Dana +50%
                  </span>
                </div>
              </div>
            ) : (
              <div className="flex flex-col gap-1">
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                  {subTools?.map((toolId) => {
                    const spec = TOOL_SPECS[toolId];
                    const Icon = getToolIcon(toolId);
                    const selected = activeTool === toolId;
                    const canAfford = money >= spec.cost;
                    return (
                      <button
                        key={toolId}
                        type="button"
                        onClick={() => onSelectTool(toolId)}
                        className={`min-h-[48px] px-3 py-1.5 rounded-xl flex items-center gap-2 transition-colors shrink-0 cursor-pointer border ${
                          selected
                            ? 'bg-sky-500/20 border-sky-400 text-white'
                            : 'bg-slate-800/65 border-transparent hover:bg-slate-800 text-slate-200'
                        }`}
                      >
                        <Icon className={`w-4 h-4 shrink-0 ${getToolAccent(toolId)}`} />
                        <div className="flex flex-col items-start leading-tight">
                          <span className="text-xs font-semibold whitespace-nowrap">{spec.shortLabel}</span>
                          <span
                            className={`font-mono-num text-[10px] whitespace-nowrap ${
                              canAfford ? 'text-emerald-300' : 'text-rose-400'
                            }`}
                          >
                            {toolId === 'traffic_control' ? 'Gratis · Simpang' : `$${spec.cost}`}
                            {spec.powerOutput ? ` · +${spec.powerOutput}MW` : ''}
                            {spec.waterOutput ? ` · ${spec.waterOutput}m³` : ''}
                            {spec.sewageOutput ? ` · ${spec.sewageOutput}m³` : ''}
                            {spec.garbageOutput ? ` · ${spec.garbageOutput}t/hr` : ''}
                            {spec.footprint && spec.footprint > 1 ? ` · ${spec.footprint}×${spec.footprint}` : ''}
                            {activeCategory === 'parks' && spec.serviceRadius ? ` · R${spec.serviceRadius}` : ''}
                          </span>
                        </div>
                      </button>
                    );
                  })}

                  {activeCategory === 'zones' && (
                    <div className="flex items-center gap-1 pl-2 ml-1 border-l border-slate-700/70 shrink-0">
                      <div className="flex items-center gap-1 text-[11px] font-semibold text-slate-300 pr-1">
                        <Paintbrush className="w-3.5 h-3.5 text-sky-300" />
                        <span className="hidden sm:inline">Kuas</span>
                      </div>
                      {([1, 2, 3] as const).map((sz) => {
                        const active = zoneBrushSize === sz;
                        return (
                          <button
                            key={sz}
                            type="button"
                            onClick={() => onChangeZoneBrushSize(sz)}
                            aria-label={`Ukuran Kuas ${sz}x${sz}`}
                            className={`min-w-[44px] min-h-[44px] px-2 rounded-xl font-mono-num text-xs font-bold transition-colors cursor-pointer border ${
                              active
                                ? 'bg-sky-500 border-sky-300 text-slate-950'
                                : 'bg-slate-800/75 border-slate-700/60 text-slate-200 hover:bg-slate-700/80'
                            }`}
                          >
                            {sz}×{sz}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {activeTool !== 'inspect' &&
                    activeTool !== 'water_pipe' &&
                    activeTool !== 'traffic_control' && (
                      <p className="hidden lg:block text-[11px] text-slate-400 pl-2 truncate">
                        {TOOL_SPECS[activeTool].description}
                      </p>
                    )}
                </div>

                {activeTool === 'traffic_control' && (
                  <div className="flex flex-wrap items-center justify-between gap-2 px-1.5 pt-0.5 text-[10px] text-emerald-200">
                    <span>
                      <strong className="text-emerald-300">Mode Atur Persimpangan</strong> · Ketuk persimpangan
                      3/4 arah untuk mengganti <strong className="text-emerald-300">APILL</strong>,{' '}
                      <strong className="text-rose-300">STOP</strong>, atau{' '}
                      <strong className="text-sky-300">Prioritas</strong>.
                    </span>
                    <span className="font-mono-num text-slate-300 whitespace-nowrap">
                      Geser 1 jari untuk kamera
                    </span>
                  </div>
                )}

                {activeTool === 'water_pipe' && (
                  <div className="flex flex-wrap items-center justify-between gap-2 px-1.5 pt-0.5 text-[10px] text-cyan-200">
                    <span>
                      <strong className="text-sky-300">Mode Bawah Tanah Aktif</strong> · Geser 1 jari di grid untuk
                      menarik pipa air bersih (biru) &amp; limbah (cokelat) dengan radius 2 petak.
                    </span>
                    <span className="font-mono-num text-slate-300 whitespace-nowrap">
                      Hubungkan sumber air + fasilitas limbah
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Primary Bottom Bar: RCI Demand Meter + Category Buttons */}
        <div className="hud-panel rounded-2xl px-2 py-1.5 flex items-center gap-2">
          {/* Compact RCI Demand Meter (Perumahan / Komersial / Industri) */}
          <div
            className="flex items-end gap-1 px-2 py-1 rounded-xl bg-slate-900/90 border border-slate-700/50 shrink-0 h-[48px]"
            title="Permintaan Zona: Perumahan (P), Komersial (K), Industri (I)"
          >
            {[
              { key: 'P', val: rci.residential, bar: 'bg-emerald-400', text: 'text-emerald-400' },
              { key: 'K', val: rci.commercial, bar: 'bg-sky-400', text: 'text-sky-400' },
              { key: 'I', val: rci.industrial, bar: 'bg-amber-400', text: 'text-amber-400' },
            ].map((bar) => (
              <div key={bar.key} className="flex flex-col items-center gap-0.5 w-3.5">
                <div className="w-2.5 h-7 bg-slate-800 rounded-sm overflow-hidden flex items-end">
                  <div
                    className={`w-full ${bar.bar} transition-transform duration-300 origin-bottom`}
                    style={{ height: `${Math.max(8, bar.val)}%` }}
                  />
                </div>
                <span className={`text-[9px] font-bold leading-none ${bar.text}`}>{bar.key}</span>
              </div>
            ))}
          </div>

          {/* Scrollable Touch-Friendly Category Icons (>= 44x44px) */}
          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar flex-1 justify-between sm:justify-start">
            {CATEGORIES.map((cat) => {
              const Icon = cat.icon;
              const isSelected = activeCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => onSelectCategory(cat.id)}
                  className={`min-w-[52px] sm:min-w-[66px] min-h-[48px] px-2 py-1 rounded-xl flex flex-col items-center justify-center gap-0.5 transition-colors shrink-0 cursor-pointer ${
                    isSelected
                      ? 'bg-sky-500 text-slate-950 font-bold'
                      : 'text-slate-200 hover:bg-white/8'
                  }`}
                >
                  <Icon className={`w-4 h-4 ${isSelected ? 'text-slate-950' : cat.accent}`} />
                  <span className="text-[10px] leading-tight whitespace-nowrap">{cat.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
