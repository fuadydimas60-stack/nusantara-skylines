import React, { useState } from 'react';
import {
  AlertTriangle,
  Droplets,
  Flame,
  Hospital,
  Layers,
  Recycle,
  RotateCcw,
  Save,
  Shield,
  Trash2,
  Wind,
  X,
  Zap,
} from 'lucide-react';
import {
  CityStats,
  formatCityDate,
  getAnnualClimateLabel,
  getSeasonLabel,
  getWeatherLabel,
  TaxRates,
} from '../types/city';

interface EconomyModalProps {
  stats: CityStats;
  onClose: () => void;
  onUpdateTaxes: (taxes: Partial<TaxRates>) => void;
  onRenameCity: (name: string) => void;
  onManualSave: () => void;
  onResetCity: () => void;
  onOpenServicesOverlay: () => void;
}

export const EconomyModal: React.FC<EconomyModalProps> = ({
  stats,
  onClose,
  onUpdateTaxes,
  onRenameCity,
  onManualSave,
  onResetCity,
  onOpenServicesOverlay,
}) => {
  const [cityInput, setCityInput] = useState(stats.cityName);
  const [confirmReset, setConfirmReset] = useState(false);
  const [savedFeedback, setSavedFeedback] = useState(false);

  const powerPct =
    stats.powerSupply > 0
      ? Math.min(100, Math.round((stats.powerDemand / stats.powerSupply) * 100))
      : stats.powerDemand > 0
        ? 100
        : 0;
  const waterPct =
    stats.waterSupply > 0
      ? Math.min(100, Math.round((stats.waterDemand / stats.waterSupply) * 100))
      : stats.waterDemand > 0
        ? 100
        : 0;
  const sewagePct =
    stats.sewageSupply > 0
      ? Math.min(100, Math.round((stats.sewageDemand / stats.sewageSupply) * 100))
      : stats.sewageDemand > 0
        ? 100
        : 0;
  const garbagePct =
    stats.garbageCapacity > 0
      ? Math.min(100, Math.round((stats.garbageProduced / stats.garbageCapacity) * 100))
      : stats.garbageProduced > 0
        ? 100
        : 0;

  const anyTaxHigh =
    stats.taxes.residential > 13 ||
    stats.taxes.commercial > 13 ||
    stats.taxes.industrial > 13;

  const handleRenameBlur = () => {
    if (cityInput.trim() && cityInput.trim() !== stats.cityName) {
      onRenameCity(cityInput.trim());
    }
  };

  const handleSave = () => {
    onManualSave();
    setSavedFeedback(true);
    window.setTimeout(() => setSavedFeedback(false), 1800);
  };

  return (
    <div className="fixed inset-0 w-screen h-dvh z-50 flex items-center justify-center safe-screen-padding bg-slate-950/72 pointer-events-auto">
      <div className="hud-panel rounded-2xl w-full max-w-lg max-h-[88dvh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-4 py-3.5 border-b border-slate-700/60 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-white">Anggaran Kota &amp; Layanan</h2>
            <p className="text-xs text-slate-400">
              {formatCityDate(stats.calendar.dayOfMonth, stats.calendar.month, stats.calendar.year)} —{' '}
              {getSeasonLabel(stats.calendar.season)} ·{' '}
              {getWeatherLabel(stats.calendar.weather, stats.calendar.season)}{' '}
              {stats.calendar.temperatureC}°C · {getAnnualClimateLabel(stats.calendar.annualClimate)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup Anggaran Kota"
            className="min-w-[44px] min-h-[44px] rounded-xl hover:bg-white/10 text-slate-200 flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="p-4 overflow-y-auto space-y-5 text-sm">
          {/* Tax Rate Controls (5% - 20%) */}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-bold text-slate-200">Tarif Pajak Zona (5% – 20%)</h3>
              <span className="text-[11px] font-semibold text-slate-400">
                Batas nyaman ≤ 13%
              </span>
            </div>

            {anyTaxHigh && (
              <div className="flex items-start gap-2 px-3 py-2 rounded-xl bg-rose-500/18 border border-rose-400/45 text-rose-100 text-xs">
                <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                <span>
                  Pajak di atas <strong>13%</strong> menurunkan kebahagiaan warga dan memunculkan ikon
                  peringatan di atas gedung zona terkait!
                </span>
              </div>
            )}

            {(
              [
                {
                  key: 'residential' as const,
                  label: 'Pajak Perumahan',
                  value: stats.taxes.residential,
                  income: stats.budget.taxResidential,
                  accent: 'accent-emerald-400',
                },
                {
                  key: 'commercial' as const,
                  label: 'Pajak Komersial',
                  value: stats.taxes.commercial,
                  income: stats.budget.taxCommercial,
                  accent: 'accent-sky-400',
                },
                {
                  key: 'industrial' as const,
                  label: 'Pajak Industri',
                  value: stats.taxes.industrial,
                  income: stats.budget.taxIndustrial,
                  accent: 'accent-amber-400',
                },
              ] as const
            ).map((row) => {
              const isOver = row.value > 13;
              const statusText = isOver
                ? 'Terlalu Tinggi!'
                : row.value <= 9
                  ? 'Ramah Warga'
                  : 'Normal';
              return (
                <div
                  key={row.key}
                  className={`space-y-1.5 px-2.5 py-2 rounded-xl border transition-colors ${
                    isOver
                      ? 'bg-rose-500/12 border-rose-400/40'
                      : 'bg-slate-900/55 border-slate-800/80'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs gap-2">
                    <span className="text-slate-100 font-semibold flex items-center gap-1.5">
                      <span>{row.label}</span>
                      <span
                        className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md ${
                          isOver
                            ? 'bg-rose-500/25 text-rose-200'
                            : row.value <= 9
                              ? 'bg-emerald-500/18 text-emerald-300'
                              : 'bg-slate-700/70 text-slate-300'
                        }`}
                      >
                        {statusText}
                      </span>
                    </span>
                    <span className="font-mono-num text-slate-100 whitespace-nowrap">
                      <span className={isOver ? 'text-rose-300 font-bold' : 'font-bold'}>
                        {row.value}%
                      </span>{' '}
                      <span className="text-emerald-400">(+${row.income}/hr)</span>
                    </span>
                  </div>
                  <input
                    type="range"
                    min={5}
                    max={20}
                    step={1}
                    value={row.value}
                    aria-label={row.label}
                    onChange={(e) => onUpdateTaxes({ [row.key]: Number(e.target.value) })}
                    className={`w-full h-2.5 rounded-lg bg-slate-800 cursor-pointer ${
                      isOver ? 'accent-rose-500' : row.accent
                    }`}
                  />
                  <div className="flex justify-between text-[10px] font-mono-num text-slate-400 px-0.5">
                    <span>5%</span>
                    <span>9%</span>
                    <span className={isOver ? 'text-amber-300 font-bold' : 'text-slate-300'}>
                      13% (Batas)
                    </span>
                    <span className="text-rose-300">20%</span>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="h-px bg-slate-800" />

          {/* Service Coverage: Police, Fire, Hospital */}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-bold text-slate-200">Jangkauan Layanan Kota</h3>
              <button
                type="button"
                onClick={onOpenServicesOverlay}
                className="min-h-[34px] px-2.5 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/35 text-sky-200 text-[11px] font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Layers className="w-3.5 h-3.5" />
                <span>Lihat di Peta</span>
              </button>
            </div>

            {(
              [
                {
                  label: 'Kantor Polisi (Radius 8 Petak)',
                  pct: stats.policeCoveragePct,
                  icon: Shield,
                  iconColor: 'text-blue-400',
                  barColor: 'bg-blue-500',
                },
                {
                  label: 'Pemadam Kebakaran (Radius 8 Petak)',
                  pct: stats.fireCoveragePct,
                  icon: Flame,
                  iconColor: 'text-orange-400',
                  barColor: 'bg-orange-500',
                },
                {
                  label: 'Rumah Sakit (Radius 9 Petak)',
                  pct: stats.hospitalCoveragePct,
                  icon: Hospital,
                  iconColor: 'text-rose-400',
                  barColor: 'bg-rose-500',
                },
              ] as const
            ).map((svc) => {
              const Icon = svc.icon;
              return (
                <div key={svc.label}>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="flex items-center gap-1.5 text-slate-200">
                      <Icon className={`w-3.5 h-3.5 ${svc.iconColor} shrink-0`} />
                      <span>{svc.label}</span>
                    </span>
                    <span
                      className={`font-mono-num font-bold ${
                        svc.pct >= 70
                          ? 'text-emerald-300'
                          : svc.pct >= 35
                            ? 'text-amber-300'
                            : 'text-rose-300'
                      }`}
                    >
                      {svc.pct}% Terjangkau
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full transition-all duration-300 ${svc.barColor}`}
                      style={{ width: `${svc.pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="h-px bg-slate-800" />

          {/* Daily Budget Summary */}
          <div className="space-y-1.5 text-xs">
            <h3 className="text-xs font-bold text-slate-200 mb-2">Anggaran Harian</h3>
            <div className="flex justify-between text-slate-300">
              <span>Total Pendapatan Pajak</span>
              <span className="font-mono-num text-emerald-300 font-semibold">
                +${stats.budget.taxResidential + stats.budget.taxCommercial + stats.budget.taxIndustrial}
              </span>
            </div>
            {stats.budget.recyclingIncome > 0 && (
              <div className="flex justify-between text-slate-300">
                <span>Pendapatan Daur Ulang Sampah</span>
                <span className="font-mono-num text-emerald-300 font-semibold">
                  +${stats.budget.recyclingIncome}
                </span>
              </div>
            )}
            {stats.budget.recreationIncome > 0 && (
              <div className="flex justify-between text-slate-300">
                <span>Pendapatan Tiket Rekreasi &amp; Stadion</span>
                <span className="font-mono-num text-emerald-300 font-semibold">
                  +${stats.budget.recreationIncome}
                </span>
              </div>
            )}
            <div className="flex justify-between text-slate-300">
              <span>Perawatan Jalan &amp; Jembatan</span>
              <span className="font-mono-num text-rose-300">-${stats.budget.upkeepRoads}</span>
            </div>
            <div className="flex justify-between text-slate-300">
              <span>Perawatan Listrik &amp; Air</span>
              <span className="font-mono-num text-rose-300">-${stats.budget.upkeepUtilities}</span>
            </div>
            <div className="flex justify-between text-slate-300">
              <span>Perawatan Layanan Kota</span>
              <span className="font-mono-num text-rose-300">-${stats.budget.upkeepServices}</span>
            </div>
            <div className="flex justify-between text-slate-300">
              <span>Perawatan Taman &amp; Rekreasi</span>
              <span className="font-mono-num text-rose-300">-${stats.budget.upkeepParks}</span>
            </div>
            <div className="flex justify-between text-sm font-bold pt-2 border-t border-slate-800">
              <span className="text-white">Arus Kas Bersih / Hari</span>
              <span
                className={`font-mono-num ${
                  stats.budget.netDaily >= 0 ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {stats.budget.netDaily >= 0 ? '+' : ''}${stats.budget.netDaily}
              </span>
            </div>
          </div>

          <div className="h-px bg-slate-800" />

          {/* Utilities Supply vs Demand */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold text-slate-200">Utilitas &amp; Lingkungan</h3>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="flex items-center gap-1.5 text-slate-200">
                  <Zap className="w-3.5 h-3.5 text-yellow-300" />
                  Konsumsi Listrik
                </span>
                <span
                  className={`font-mono-num font-semibold ${
                    stats.powerDemand > stats.powerSupply ? 'text-rose-400' : 'text-sky-300'
                  }`}
                >
                  {stats.powerDemand} / {stats.powerSupply} MW
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
                <div
                  className={`h-full ${stats.powerDemand > stats.powerSupply ? 'bg-rose-500' : 'bg-sky-400'}`}
                  style={{ width: `${powerPct}%` }}
                />
              </div>
              {stats.calendar.solarEfficiency < 1 && (
                <p className="text-[11px] text-amber-300/90 mt-1">
                  Cuaca mendung/hujan menurunkan output PLTS Surya sebesar 30%.
                </p>
              )}
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="flex items-center gap-1.5 text-slate-200">
                  <Droplets className="w-3.5 h-3.5 text-cyan-300" />
                  Suplai Air Bersih
                </span>
                <span
                  className={`font-mono-num font-semibold ${
                    stats.waterContaminated || stats.waterDemand > stats.waterSupply
                      ? 'text-rose-400'
                      : 'text-cyan-300'
                  }`}
                >
                  {stats.waterDemand} / {stats.waterSupply} m³/hr
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
                <div
                  className={`h-full ${
                    stats.waterContaminated || stats.waterDemand > stats.waterSupply
                      ? 'bg-rose-500'
                      : 'bg-cyan-400'
                  }`}
                  style={{ width: `${waterPct}%` }}
                />
              </div>
              {stats.calendar.waterDemandMultiplier > 1 && (
                <p className="text-[11px] text-amber-300/90 mt-1">
                  Kemarau terik meningkatkan konsumsi air kota sebesar +15%.
                </p>
              )}
              {stats.waterContaminated && (
                <div className="mt-1.5 flex items-start gap-1.5 px-2.5 py-1.5 rounded-xl bg-rose-500/20 border border-rose-400/50 text-rose-100 text-[11px] font-semibold">
                  <AlertTriangle className="w-3.5 h-3.5 text-rose-300 shrink-0 mt-0.5" />
                  <span>
                    Air minum tercemar limbah! Pindahkan Saluran Limbah Sungai ke hilir atau bangun IPAL Modern.
                  </span>
                </div>
              )}
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="flex items-center gap-1.5 text-slate-200">
                  <Recycle className="w-3.5 h-3.5 text-amber-400" />
                  Kapasitas Limbah Cair
                </span>
                <span
                  className={`font-mono-num font-semibold ${
                    stats.sewageDemand > stats.sewageSupply ? 'text-rose-400' : 'text-amber-300'
                  }`}
                >
                  {stats.sewageDemand} / {stats.sewageSupply} m³/hr
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
                <div
                  className={`h-full ${
                    stats.sewageDemand > stats.sewageSupply ? 'bg-rose-500' : 'bg-amber-400'
                  }`}
                  style={{ width: `${sewagePct}%` }}
                />
              </div>
              <p className="text-[11px] text-slate-400 mt-1">
                Jaringan Pipa Bawah Tanah: <span className="font-mono-num text-slate-200 font-semibold">{stats.pipeCount} petak</span> · Cakupan Limbah {stats.sewageCoveragePct}%
              </p>
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="flex items-center gap-1.5 text-slate-200">
                  <Trash2 className="w-3.5 h-3.5 text-amber-400" />
                  Pengelolaan Sampah
                </span>
                <span
                  className={`font-mono-num font-semibold ${
                    stats.garbageProduced > stats.garbageCapacity ? 'text-rose-400' : 'text-emerald-300'
                  }`}
                >
                  {stats.garbageProduced} / {stats.garbageCapacity} ton/hr
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
                <div
                  className={`h-full ${
                    stats.garbageProduced > stats.garbageCapacity ? 'bg-rose-500' : 'bg-emerald-400'
                  }`}
                  style={{ width: `${garbagePct}%` }}
                />
              </div>
              <p className="text-[11px] text-slate-400 mt-1">
                {stats.landfillCount > 0 ? (
                  <>
                    Kepenuhan TPA:{' '}
                    <span
                      className={`font-mono-num font-semibold ${
                        stats.landfillStoredPct >= 85 ? 'text-rose-300' : 'text-amber-300'
                      }`}
                    >
                      {stats.landfillStoredPct}%
                    </span>{' '}
                    · Kebersihan Kota {stats.garbageCleanPct}%
                  </>
                ) : (
                  <>Kebersihan Kota {stats.garbageCleanPct}% · Tanpa TPA aktif</>
                )}
              </p>
            </div>

            <div className="flex justify-between text-xs pt-0.5 text-slate-300">
              <span className="flex items-center gap-1.5">
                <Wind className="w-3.5 h-3.5 text-slate-400" />
                Rata-rata Polusi Perumahan
              </span>
              <span className="font-mono-num font-semibold text-slate-100">{stats.pollutionAvg}%</span>
            </div>
          </div>

          <div className="h-px bg-slate-800" />

          {/* City Name */}
          <div>
            <label htmlFor="city-name-input" className="block text-xs font-semibold text-slate-300 mb-1.5">
              Nama Kota
            </label>
            <input
              id="city-name-input"
              type="text"
              value={cityInput}
              maxLength={26}
              onChange={(e) => setCityInput(e.target.value)}
              onBlur={handleRenameBlur}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  handleRenameBlur();
                  (e.target as HTMLInputElement).blur();
                }
              }}
              className="w-full min-h-[44px] px-3 rounded-xl bg-slate-900/90 border border-slate-700 text-slate-100 text-sm font-semibold focus:outline-none focus:border-sky-400 select-text"
            />
          </div>

          {/* Save & Reset City */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <button
              type="button"
              onClick={handleSave}
              className="min-h-[44px] px-4 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/40 text-sky-200 text-xs font-semibold flex items-center gap-2 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>{savedFeedback ? 'Tersimpan!' : 'Simpan Sekarang'}</span>
            </button>

            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="min-h-[44px] px-4 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/35 text-rose-200 text-xs font-semibold flex items-center gap-2 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Reset Kota</span>
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="min-h-[44px] px-3 rounded-xl bg-slate-800 text-slate-200 text-xs font-semibold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setConfirmReset(false);
                    onResetCity();
                    onClose();
                  }}
                  className="min-h-[44px] px-4 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold cursor-pointer"
                >
                  Ya, Hapus Kota
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
