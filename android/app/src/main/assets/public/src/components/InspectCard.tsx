import React from 'react';
import {
  AlertTriangle,
  ArrowRightLeft,
  Briefcase,
  Car,
  Check,
  Coins,
  Droplets,
  Flame,
  GitBranch,
  GraduationCap,
  Hospital,
  Recycle,
  Route,
  Shield,
  SlidersHorizontal,
  Trash2,
  Trees,
  TrendingUp,
  Trophy,
  Users,
  Wind,
  X,
  Zap,
} from 'lucide-react';
import {
  BuildTool,
  getTileLabel,
  ResolvedIntersectionControl,
  TileData,
  TOOL_SPECS,
} from '../types/city';
import {
  getBulldozeRefund,
  getLevelTaxMultiplier,
  isDrivable,
  isGarbageFacility,
  isPowerSource,
  isRecreationFacility,
  isSewageFacility,
  isWaterSource,
  isZoneTile,
} from '../engine/simulation';

interface InspectCardProps {
  tile: TileData;
  dockCollapsed?: boolean;
  intersectionControl?: ResolvedIntersectionControl | null;
  onClose: () => void;
  onBulldoze: (x: number, z: number) => void;
  onToggleEmptyLandfill?: (x: number, z: number) => void;
  onChangeIntersectionControl?: (
    x: number,
    z: number,
    mode: ResolvedIntersectionControl,
  ) => void;
}

function getCategoryMeta(type: TileData['type']): { label: string; colorClass: string } {
  if (type === 'residential') return { label: 'Perumahan', colorClass: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/35' };
  if (type === 'commercial') return { label: 'Komersial', colorClass: 'bg-sky-500/20 text-sky-300 border-sky-400/35' };
  if (type === 'industrial') return { label: 'Industri', colorClass: 'bg-amber-500/20 text-amber-300 border-amber-400/35' };
  if (isDrivable(type)) return { label: 'Jalan & Jembatan', colorClass: 'bg-slate-600/35 text-slate-200 border-slate-500/40' };
  if (isGarbageFacility(type)) {
    return { label: 'Pengelolaan Sampah', colorClass: 'bg-amber-500/20 text-amber-200 border-amber-400/35' };
  }
  if (isPowerSource(type) || isWaterSource(type) || isSewageFacility(type)) {
    return { label: 'Listrik & Air', colorClass: 'bg-cyan-500/20 text-cyan-200 border-cyan-400/35' };
  }
  if (type === 'hospital' || type === 'police' || type === 'fire' || type === 'school') {
    return { label: 'Layanan Kota', colorClass: 'bg-rose-500/20 text-rose-200 border-rose-400/35' };
  }
  if (isRecreationFacility(type) || type === 'tree_grove' || type === 'street_prop') {
    return { label: 'Taman & Rekreasi', colorClass: 'bg-green-500/20 text-green-300 border-green-400/35' };
  }
  return { label: 'Transportasi', colorClass: 'bg-indigo-500/20 text-indigo-200 border-indigo-400/35' };
}

function getDisplayLevel(tile: TileData): 1 | 2 | 3 {
  if (isZoneTile(tile.type)) return tile.level;
  if (tile.type === 'road') return 1;
  if (tile.type === 'road_avenue') return 2;
  if (tile.type === 'highway' || tile.type === 'interchange') return 3;
  if (tile.type === 'bridge') return tile.level;
  if (
    tile.type === 'space_elevator' ||
    tile.type === 'airport' ||
    tile.type === 'sewage_treatment' ||
    tile.type === 'waste_to_energy' ||
    tile.type === 'stadium'
  ) {
    return 3;
  }
  if (
    tile.type === 'hospital' ||
    tile.type === 'power_coal' ||
    tile.type === 'power_solar' ||
    tile.type === 'water_pump' ||
    tile.type === 'recycling_center' ||
    tile.type === 'plaza_fountain' ||
    tile.type === 'aquatic_center' ||
    tile.type === 'library_museum' ||
    tile.type === 'train_station' ||
    tile.type === 'harbor' ||
    tile.type === 'cargo_harbor' ||
    tile.type === 'cargo_center'
  ) {
    return 2;
  }
  return 1;
}

function getCivicStaffCount(type: TileData['type']): number {
  switch (type) {
    case 'hospital':
      return 38;
    case 'police':
      return 24;
    case 'fire':
      return 20;
    case 'school':
      return 28;
    case 'power_wind':
      return 6;
    case 'power_solar':
      return 12;
    case 'power_coal':
      return 26;
    case 'water_tower':
      return 8;
    case 'water_pump':
      return 12;
    case 'sewage_drain':
      return 6;
    case 'sewage_treatment':
      return 26;
    case 'landfill':
      return 10;
    case 'recycling_center':
      return 18;
    case 'waste_to_energy':
      return 30;
    case 'bus_depot':
      return 18;
    case 'metro_entrance':
      return 16;
    case 'train_station':
      return 32;
    case 'cargo_center':
      return 35;
    case 'harbor':
      return 28;
    case 'cargo_harbor':
      return 42;
    case 'airport':
      return 85;
    case 'space_elevator':
      return 120;
    case 'park':
      return 4;
    case 'plaza_fountain':
      return 12;
    case 'aquatic_center':
      return 18;
    case 'library_museum':
      return 24;
    case 'stadium':
      return 64;
    default:
      return 0;
  }
}

export const InspectCard: React.FC<InspectCardProps> = ({
  tile,
  dockCollapsed = false,
  intersectionControl = null,
  onClose,
  onBulldoze,
  onToggleEmptyLandfill,
  onChangeIntersectionControl,
}) => {
  const title = getTileLabel(tile.type, tile.level);
  const category = getCategoryMeta(tile.type);
  const zoned = isZoneTile(tile.type);
  const road = isDrivable(tile.type);
  const displayLevel = getDisplayLevel(tile);
  const underConstruction = zoned && tile.constructionProgress > 0 && tile.constructionProgress < 1;
  const emptyLot = zoned && tile.constructionProgress === 0;
  const canDelete = tile.type !== 'empty' && tile.type !== 'river';
  const refund = canDelete ? getBulldozeRefund(tile) : 0;

  const toolSpec = TOOL_SPECS[tile.type as BuildTool];
  const isRecreation = isRecreationFacility(tile.type);
  const recOptimal = isRecreation && tile.hasRoadAccess && tile.powered && tile.watered;
  const civicStaff = !zoned && !road ? getCivicStaffCount(tile.type) : 0;
  const trafficStatus =
    tile.traffic >= 70 ? 'Macet' : tile.traffic >= 40 ? 'Ramai' : 'Lancar';
  const trafficTone =
    tile.traffic >= 70
      ? 'text-rose-300'
      : tile.traffic >= 40
        ? 'text-amber-300'
        : 'text-emerald-300';

  return (
    <aside
      aria-label="Detail Inspeksi Bangunan"
      className={`fixed safe-left z-30 pointer-events-auto w-[min(292px,calc(100vw-84px))] hud-panel rounded-2xl p-3.5 text-slate-100 shadow-2xl border border-sky-400/30 transition-all duration-200 ${
        dockCollapsed ? 'safe-bottom-panel-collapsed' : 'safe-bottom-panel-expanded'
      }`}
    >
      {/* Header: Category, Building/Road Name & Close */}
      <div className="flex items-start justify-between gap-2 mb-2.5">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 mb-1 flex-wrap">
            <span
              className={`inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-bold border ${category.colorClass}`}
            >
              {category.label}
            </span>
            <span className="text-[10px] font-mono-num text-slate-400">
              ({tile.x}, {tile.z})
            </span>
          </div>
          <h3 className="text-sm font-bold text-white leading-snug truncate">{title}</h3>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup Inspeksi"
          className="min-w-[36px] min-h-[36px] -mt-1 -mr-1 rounded-lg hover:bg-white/10 text-slate-300 flex items-center justify-center cursor-pointer shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Level 1-3 Visual Indicator */}
      <div className="flex items-center justify-between gap-2 mb-2.5 px-2.5 py-1.5 rounded-xl bg-slate-900/75 border border-slate-700/50">
        <span className="text-[11px] font-semibold text-slate-300">
          Level {displayLevel} / 3
        </span>
        <div className="flex items-center gap-1" aria-label={`Level ${displayLevel} dari 3`}>
          {([1, 2, 3] as const).map((lvl) => (
            <span
              key={lvl}
              className={`h-2 w-6 rounded-sm transition-colors ${
                lvl <= displayLevel ? 'bg-sky-400' : 'bg-slate-700/80'
              }`}
            />
          ))}
        </div>
      </div>

      {/* High Tax Warning Banner (> 13%) */}
      {tile.highTaxWarning && (
        <div className="mb-2.5 flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-rose-500/20 border border-rose-400/50 text-rose-100 text-[11px] font-semibold">
          <AlertTriangle className="w-3.5 h-3.5 text-amber-300 shrink-0" />
          <span>Pajak di atas 13%! Warga tidak puas.</span>
        </div>
      )}

      {/* Water / Sewage Pipe Warning Banner */}
      {tile.waterWarning && (
        <div className="mb-2.5 flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-cyan-500/18 border border-cyan-400/45 text-cyan-100 text-[11px] font-semibold">
          <Droplets className="w-3.5 h-3.5 text-amber-300 shrink-0" />
          <span>
            {!tile.pipeCovered
              ? 'Belum terjangkau pipa bawah tanah!'
              : !tile.watered && !tile.sewageConnected
                ? 'Sambungkan pipa ke sumber air & fasilitas limbah!'
                : !tile.watered
                  ? 'Suplai air bersih kurang atau belum terhubung!'
                  : 'Kapasitas limbah penuh atau belum terhubung ke pembuangan!'}
          </span>
        </div>
      )}

      {/* Garbage Overflow Warning Banner (> 80%) */}
      {tile.garbageWarning && (
        <div className="mb-2.5 flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-amber-500/20 border border-amber-400/50 text-amber-100 text-[11px] font-semibold">
          <Trash2 className="w-3.5 h-3.5 text-amber-300 shrink-0" />
          <span>Sampah menumpuk ({Math.round(tile.garbage)}%)! Menunggu Truk Sampah.</span>
        </div>
      )}

      {/* Recreation Facility Utility/Road Requirement Warning */}
      {isRecreation && !recOptimal && (
        <div className="mb-2.5 flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-amber-500/18 border border-amber-400/45 text-amber-100 text-[11px] font-semibold">
          <AlertTriangle className="w-3.5 h-3.5 text-amber-300 shrink-0" />
          <span>
            Butuh{' '}
            {[
              !tile.hasRoadAccess ? 'akses jalan' : null,
              !tile.powered ? 'listrik' : null,
              !tile.watered ? 'air bersih' : null,
            ]
              .filter(Boolean)
              .join(', ')}{' '}
            agar beroperasi 100%!
          </span>
        </div>
      )}

      {/* Construction / Empty Lot Progress */}
      {underConstruction && (
        <div className="mb-2.5">
          <div className="flex justify-between text-[11px] text-amber-300 font-medium mb-1">
            <span>
              {tile.level > 1 ? `Konstruksi Level ${tile.level} (Crane)` : 'Sedang Dibangun (Crane)'}
            </span>
            <span className="font-mono-num">{Math.round(tile.constructionProgress * 100)}%</span>
          </div>
          <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-amber-400 transition-all duration-300"
              style={{ width: `${Math.round(tile.constructionProgress * 100)}%` }}
            />
          </div>
        </div>
      )}

      {emptyLot && (
        <p className="text-[11px] text-slate-300 mb-2.5 leading-relaxed">
          Lahan zona siap bangun — menunggu permintaan RCI &amp; akses jalan.
        </p>
      )}

      {/* Residents / Workers / Traffic Primary Metric */}
      <div className="grid grid-cols-2 gap-1.5 mb-2">
        {tile.type === 'residential' && (
          <div className="col-span-2 flex items-center justify-between px-2.5 py-1.5 rounded-xl bg-slate-800/65 text-xs">
            <span className="flex items-center gap-1.5 text-slate-300">
              <Users className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>Penghuni</span>
            </span>
            <span className="font-mono-num font-bold text-white">{tile.residents} Warga</span>
          </div>
        )}

        {(tile.type === 'commercial' || tile.type === 'industrial') && (
          <div className="col-span-2 flex items-center justify-between px-2.5 py-1.5 rounded-xl bg-slate-800/65 text-xs">
            <span className="flex items-center gap-1.5 text-slate-300">
              <Briefcase className="w-3.5 h-3.5 text-sky-400 shrink-0" />
              <span>Pekerja</span>
            </span>
            <span className="font-mono-num font-bold text-white">{tile.jobs} Pekerja</span>
          </div>
        )}

        {road && (
          <div className="col-span-2 flex items-center justify-between px-2.5 py-1.5 rounded-xl bg-slate-800/65 text-xs">
            <span className="flex items-center gap-1.5 text-slate-300">
              <Car className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span>Lalu Lintas</span>
            </span>
            <span className={`font-mono-num font-bold ${trafficTone}`}>
              {tile.traffic}% ({trafficStatus})
            </span>
          </div>
        )}

        {road && intersectionControl && onChangeIntersectionControl && (
          <div className="col-span-2 flex flex-col gap-1.5 px-2.5 py-2 rounded-xl bg-slate-900/80 border border-slate-700/60">
            <div className="flex items-center justify-between text-[10px] font-bold text-slate-200">
              <span className="flex items-center gap-1.5">
                <SlidersHorizontal className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                <span>Pengaturan Persimpangan</span>
              </span>
              <span className="text-sky-300 font-semibold">
                {intersectionControl === 'traffic_light'
                  ? 'APILL'
                  : intersectionControl === 'stop_sign'
                    ? 'STOP'
                    : 'Prioritas'}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-1">
              {(
                [
                  { id: 'traffic_light', label: 'Lampu APILL', active: 'bg-emerald-500/25 border-emerald-400 text-emerald-100' },
                  { id: 'stop_sign', label: 'Rambu STOP', active: 'bg-rose-500/25 border-rose-400 text-rose-100' },
                  { id: 'priority', label: 'Prioritas', active: 'bg-sky-500/25 border-sky-400 text-sky-100' },
                ] as const
              ).map((opt) => {
                const selected = intersectionControl === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onChangeIntersectionControl(tile.x, tile.z, opt.id)}
                    className={`min-h-[36px] px-1.5 py-1 rounded-lg text-[10px] font-bold transition-colors cursor-pointer border ${
                      selected
                        ? opt.active
                        : 'bg-slate-800/75 border-slate-700/60 text-slate-300 hover:bg-slate-700/80'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {isRecreation && (
          <>
            <div className="col-span-2 flex items-center justify-between px-2.5 py-1.5 rounded-xl bg-emerald-500/14 border border-emerald-400/30 text-xs">
              <span className="flex items-center gap-1.5 text-emerald-200">
                <Users className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>Pengunjung Aktif</span>
              </span>
              <span className="font-mono-num font-bold text-white">
                {tile.visitors.toLocaleString('id-ID')} Orang
              </span>
            </div>

            <div className="col-span-2 flex items-center justify-between px-2.5 py-1.5 rounded-xl bg-slate-800/65 text-[11px]">
              <span className="flex items-center gap-1.5 text-slate-300">
                <Route className={`w-3.5 h-3.5 shrink-0 ${tile.hasRoadAccess ? 'text-emerald-400' : 'text-rose-400'}`} />
                <span>{tile.hasRoadAccess ? 'Terhubung Jalan' : 'Tanpa Akses Jalan'}</span>
              </span>
              <span className="font-mono-num font-semibold text-emerald-300">
                Radius {toolSpec?.serviceRadius ?? 4} Petak
              </span>
            </div>

            <div className="col-span-2 flex items-center justify-between px-2.5 py-1.5 rounded-xl bg-slate-800/65 text-[11px]">
              <span className="flex items-center gap-1.5 text-slate-300">
                <Coins className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                <span>Biaya Perawatan</span>
              </span>
              <span className="font-mono-num font-bold text-rose-300">
                -${toolSpec?.upkeep ?? 10}/hr
              </span>
            </div>

            {(tile.type === 'aquatic_center' || tile.type === 'stadium') && (
              <div className="col-span-2 flex items-center justify-between px-2.5 py-1.5 rounded-xl bg-cyan-500/14 border border-cyan-400/35 text-[11px] font-semibold">
                <span className="flex items-center gap-1.5 text-cyan-200">
                  {tile.type === 'stadium' ? (
                    <Trophy className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                  ) : (
                    <Coins className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                  )}
                  <span>
                    {tile.type === 'stadium' ? 'Tiket & Event Stadion' : 'Tiket Harian (Ramai Kemarau)'}
                  </span>
                </span>
                <span className="font-mono-num font-bold text-emerald-300">
                  +${tile.taxPerDay}/hr
                </span>
              </div>
            )}
          </>
        )}

        {civicStaff > 0 && !isRecreation && (
          <div className="col-span-2 flex items-center justify-between px-2.5 py-1.5 rounded-xl bg-slate-800/65 text-xs">
            <span className="flex items-center gap-1.5 text-slate-300">
              <Briefcase className="w-3.5 h-3.5 text-sky-400 shrink-0" />
              <span>Staf &amp; Output</span>
            </span>
            <span className="font-mono-num font-bold text-white text-right">
              {civicStaff} Staf
              {toolSpec?.powerOutput ? ` · +${toolSpec.powerOutput}MW` : ''}
              {toolSpec?.waterOutput ? ` · ${toolSpec.waterOutput}m³` : ''}
              {toolSpec?.sewageOutput ? ` · ${toolSpec.sewageOutput}m³/hr` : ''}
              {toolSpec?.garbageOutput ? ` · ${toolSpec.garbageOutput}t/hr` : ''}
              {(tile.type === 'police' || tile.type === 'fire' || tile.type === 'hospital') &&
              toolSpec?.serviceRadius
                ? ` · Radius ${toolSpec.serviceRadius}`
                : ''}
            </span>
          </div>
        )}

        {tile.type === 'sewage_drain' && (
          <div className="col-span-2 flex items-center justify-between px-2.5 py-1.5 rounded-xl bg-amber-500/15 border border-amber-400/35 text-[11px] font-semibold text-amber-200">
            <span>Saluran Limbah Sungai</span>
            <span className="text-rose-300">Polusi Hilir Sungai</span>
          </div>
        )}

        {tile.type === 'sewage_treatment' && (
          <div className="col-span-2 flex items-center justify-between px-2.5 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-400/35 text-[11px] font-semibold text-emerald-200">
            <span>IPAL Eco 90% Bersih (2×2)</span>
            <span className={tile.powered ? 'text-emerald-300' : 'text-rose-300'}>
              {tile.powered ? 'Beroperasi' : 'Butuh Listrik!'}
            </span>
          </div>
        )}

        {tile.type === 'landfill' && (
          <div className="col-span-2 flex flex-col gap-2 px-2.5 py-2 rounded-xl bg-amber-500/14 border border-amber-400/35 text-[11px]">
            <div className="flex items-center justify-between gap-2 font-semibold">
              <span className="text-amber-200">Kapasitas TPA Terisi</span>
              <span
                className={`font-mono-num font-bold ${
                  tile.landfillFill >= 90 ? 'text-rose-300' : 'text-amber-300'
                }`}
              >
                {Math.round(tile.landfillFill)}%
              </span>
            </div>
            <div className="w-full h-2 rounded-full bg-slate-900/90 overflow-hidden">
              <div
                className={`h-full transition-all duration-300 ${
                  tile.landfillEmptying
                    ? 'bg-sky-400'
                    : tile.landfillFill >= 90
                      ? 'bg-rose-500'
                      : 'bg-amber-400'
                }`}
                style={{ width: `${Math.min(100, Math.round(tile.landfillFill))}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-[10px] text-slate-300">
              <span>{tile.landfillEmptying ? 'Mengosongkan ke Daur Ulang/PLTSa' : '2 Truk Sampah · Polusi Tanah'}</span>
            </div>
            {onToggleEmptyLandfill && (
              <button
                type="button"
                onClick={() => onToggleEmptyLandfill(tile.x, tile.z)}
                className={`w-full min-h-[38px] rounded-lg text-[11px] font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer border ${
                  tile.landfillEmptying
                    ? 'bg-sky-500/25 border-sky-400/55 text-sky-100 hover:bg-sky-500/35'
                    : 'bg-amber-500/25 border-amber-400/55 text-amber-100 hover:bg-amber-500/35'
                }`}
              >
                <ArrowRightLeft className="w-3.5 h-3.5 shrink-0" />
                <span>{tile.landfillEmptying ? 'Hentikan Pengosongan TPA' : 'Kosongkan TPA'}</span>
              </button>
            )}
          </div>
        )}

        {tile.type === 'recycling_center' && (
          <div className="col-span-2 flex items-center justify-between px-2.5 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-400/35 text-[11px] font-semibold text-emerald-200">
            <span>3 Truk · Polusi Sangat Rendah</span>
            <span className="font-mono-num text-emerald-300">+$75/hr</span>
          </div>
        )}

        {tile.type === 'waste_to_energy' && (
          <div className="col-span-2 flex items-center justify-between px-2.5 py-1.5 rounded-xl bg-orange-500/15 border border-orange-400/35 text-[11px] font-semibold text-orange-200">
            <span>3 Truk · Insinerator PLTSa</span>
            <span className="font-mono-num text-yellow-300">+65 MW Listrik</span>
          </div>
        )}

        {zoned && tile.constructionProgress >= 1 && (
          <div className="col-span-2 flex items-center justify-between px-2.5 py-1.5 rounded-xl bg-emerald-500/12 border border-emerald-400/25 text-xs">
            <span className="flex items-center gap-1.5 text-emerald-200">
              <Coins className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span>Pajak Harian</span>
            </span>
            <span className="font-mono-num font-bold text-emerald-300">
              +${tile.taxPerDay}/hr
              {tile.level > 1 && (
                <span className="ml-1 text-[10px] text-amber-300 font-semibold">
                  (×{getLevelTaxMultiplier(tile.level).toFixed(tile.level === 2 ? 2 : 1)})
                </span>
              )}
            </span>
          </div>
        )}
      </div>

      {/* Power, Clean Water & Sewage Status Cards */}
      <div className="grid grid-cols-3 gap-1 mb-2 text-[10px] font-semibold">
        <div
          className={`flex items-center justify-center gap-1 px-1.5 py-1.5 rounded-xl border ${
            tile.powered
              ? 'bg-blue-500/15 border-blue-400/35 text-blue-200'
              : 'bg-rose-500/15 border-rose-400/35 text-rose-200'
          }`}
        >
          <Zap className={`w-3 h-3 shrink-0 ${tile.powered ? 'text-blue-400' : 'text-rose-400'}`} />
          <span className="truncate">{tile.powered ? 'Listrik' : 'Mati'}</span>
        </div>

        <div
          className={`flex items-center justify-center gap-1 px-1.5 py-1.5 rounded-xl border ${
            tile.watered
              ? 'bg-cyan-500/15 border-cyan-400/35 text-cyan-200'
              : 'bg-amber-500/15 border-amber-400/35 text-amber-200'
          }`}
        >
          <Droplets
            className={`w-3 h-3 shrink-0 ${tile.watered ? 'text-cyan-300' : 'text-amber-400'}`}
          />
          <span className="truncate">{tile.watered ? 'Air OK' : 'No Air'}</span>
        </div>

        <div
          className={`flex items-center justify-center gap-1 px-1.5 py-1.5 rounded-xl border ${
            tile.sewageConnected
              ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-200'
              : 'bg-amber-500/15 border-amber-400/35 text-amber-200'
          }`}
        >
          <Recycle
            className={`w-3 h-3 shrink-0 ${tile.sewageConnected ? 'text-emerald-300' : 'text-amber-400'}`}
          />
          <span className="truncate">{tile.sewageConnected ? 'Limbah OK' : 'No Limbah'}</span>
        </div>
      </div>

      {/* Underground Pipe Indicator */}
      {tile.hasPipe && (
        <div className="mb-2.5 flex items-center justify-between px-2.5 py-1 rounded-xl bg-sky-500/12 border border-sky-400/30 text-[10px] font-semibold text-sky-200">
          <span className="flex items-center gap-1.5">
            <GitBranch className="w-3 h-3 text-sky-300 shrink-0" />
            <span>Pipa Bawah Tanah Terpasang</span>
          </span>
          <span className="text-cyan-300">Radius 2</span>
        </div>
      )}

      {/* Police, Fire & Hospital Coverage Chips for Built Zoned Buildings */}
      {zoned && tile.constructionProgress >= 1 && (
        <div className="grid grid-cols-3 gap-1 mb-2.5 text-[10px] font-semibold">
          <div
            className={`flex items-center justify-center gap-1 px-1.5 py-1 rounded-lg border ${
              tile.hasPoliceAccess
                ? 'bg-blue-500/18 border-blue-400/40 text-blue-200'
                : 'bg-slate-800/70 border-slate-700/60 text-slate-400'
            }`}
          >
            <Shield className={`w-3 h-3 shrink-0 ${tile.hasPoliceAccess ? 'text-blue-400' : 'text-slate-500'}`} />
            <span className="truncate">Polisi</span>
          </div>
          <div
            className={`flex items-center justify-center gap-1 px-1.5 py-1 rounded-lg border ${
              tile.hasFireAccess
                ? 'bg-orange-500/18 border-orange-400/40 text-orange-200'
                : 'bg-slate-800/70 border-slate-700/60 text-slate-400'
            }`}
          >
            <Flame className={`w-3 h-3 shrink-0 ${tile.hasFireAccess ? 'text-orange-400' : 'text-slate-500'}`} />
            <span className="truncate">Damkar</span>
          </div>
          <div
            className={`flex items-center justify-center gap-1 px-1.5 py-1 rounded-lg border ${
              tile.hasHospitalAccess
                ? 'bg-rose-500/18 border-rose-400/40 text-rose-200'
                : 'bg-slate-800/70 border-slate-700/60 text-slate-400'
            }`}
          >
            <Hospital className={`w-3 h-3 shrink-0 ${tile.hasHospitalAccess ? 'text-rose-400' : 'text-slate-500'}`} />
            <span className="truncate">RS</span>
          </div>
        </div>
      )}

      {/* Level-Up Requirements Panel for Zoned Buildings */}
      {zoned && tile.constructionProgress >= 1 && (
        <div className="mb-2.5 px-2.5 py-2 rounded-xl bg-slate-900/75 border border-slate-700/55">
          {tile.level < 3 ? (
            <>
              <div className="flex items-center justify-between text-[10px] font-bold text-slate-200 mb-1.5">
                <span>Syarat Naik Level {tile.level + 1}</span>
                <span className="text-sky-300 font-semibold">
                  {tile.level === 1 ? 'Taman / Sekolah' : 'Taman & Sekolah'}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1 text-[10px] font-semibold">
                <div
                  className={`flex items-center gap-1 px-1.5 py-1 rounded-lg border ${
                    tile.hasParkAccess
                      ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-200'
                      : 'bg-slate-800/70 border-slate-700/60 text-slate-400'
                  }`}
                >
                  {tile.hasParkAccess ? (
                    <Check className="w-3 h-3 text-emerald-400 shrink-0" />
                  ) : (
                    <Trees className="w-3 h-3 text-slate-500 shrink-0" />
                  )}
                  <span className="truncate">Akses Taman</span>
                </div>
                <div
                  className={`flex items-center gap-1 px-1.5 py-1 rounded-lg border ${
                    tile.hasSchoolAccess
                      ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-200'
                      : 'bg-slate-800/70 border-slate-700/60 text-slate-400'
                  }`}
                >
                  {tile.hasSchoolAccess ? (
                    <Check className="w-3 h-3 text-emerald-400 shrink-0" />
                  ) : (
                    <GraduationCap className="w-3 h-3 text-slate-500 shrink-0" />
                  )}
                  <span className="truncate">Akses Sekolah</span>
                </div>
              </div>
            </>
          ) : (
            <div className="flex items-center justify-between text-[11px] font-semibold text-amber-300">
              <span>Level Maksimal Tercapai</span>
              <span className="text-[10px] text-emerald-300">Pajak Tertinggi</span>
            </div>
          )}
        </div>
      )}

      {/* Garbage Accumulation Meter for Built Zoned Buildings */}
      {zoned && tile.constructionProgress >= 1 && (
        <div className="mb-2.5 px-2.5 py-1.5 rounded-xl bg-slate-900/70 border border-slate-700/50">
          <div className="flex items-center justify-between text-[10px] font-semibold mb-1">
            <span className="flex items-center gap-1 text-slate-300">
              <Trash2 className="w-3 h-3 text-amber-400 shrink-0" />
              <span>Sampah Bangunan</span>
            </span>
            <span
              className={`font-mono-num font-bold ${
                tile.garbage > 80
                  ? 'text-rose-400'
                  : tile.garbage > 45
                    ? 'text-amber-300'
                    : 'text-emerald-300'
              }`}
            >
              {Math.round(tile.garbage)}%
            </span>
          </div>
          <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
            <div
              className={`h-full transition-all duration-300 ${
                tile.garbage > 80
                  ? 'bg-rose-500'
                  : tile.garbage > 45
                    ? 'bg-amber-400'
                    : 'bg-emerald-400'
              }`}
              style={{ width: `${Math.min(100, Math.round(tile.garbage))}%` }}
            />
          </div>
        </div>
      )}

      {/* Secondary Stats: Land Value & Pollution */}
      <div className="flex items-center justify-between text-[11px] text-slate-300 px-1 mb-3">
        <span className="flex items-center gap-1">
          <TrendingUp className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          <span className="font-mono-num">Nilai Tanah {tile.landValue}</span>
        </span>
        <span className="flex items-center gap-1">
          <Wind className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <span className="font-mono-num">Polusi {tile.pollution}%</span>
        </span>
      </div>

      {/* Quick Delete Button */}
      {canDelete ? (
        <button
          type="button"
          onClick={() => onBulldoze(tile.x, tile.z)}
          className="w-full min-h-[44px] rounded-xl bg-rose-500/20 hover:bg-rose-500/30 active:bg-rose-500/40 border border-rose-500/45 text-rose-100 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
        >
          <Trash2 className="w-3.5 h-3.5 shrink-0" />
          <span>
            {refund > 0 ? `Hapus Cepat (+$${refund} · 50%)` : 'Hapus Cepat (Gratis)'}
          </span>
        </button>
      ) : (
        <p className="text-[11px] text-center text-slate-400 py-1">
          Gerbang Tol Antar Kota tidak dapat dihapus
        </p>
      )}
    </aside>
  );
};
