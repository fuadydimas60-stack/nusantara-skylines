import React from 'react';
import {
  AlertTriangle,
  Cloud,
  CloudDrizzle,
  CloudLightning,
  CloudRain,
  CloudSun,
  FastForward,
  Layers,
  Moon,
  Pause,
  Play,
  SlidersHorizontal,
  Smile,
  Frown,
  Meh,
  Sun,
  Sunrise,
  Sunset,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  Wallet,
} from 'lucide-react';
import {
  CityStats,
  formatCityDate,
  getAnnualClimateLabel,
  getSeasonLabel,
  getWeatherLabel,
  InfoOverlay,
  SimSpeed,
  WeatherType,
} from '../types/city';

interface TopHudProps {
  stats: CityStats;
  speed: SimSpeed;
  muted: boolean;
  activeOverlay: InfoOverlay;
  onChangeSpeed: (s: SimSpeed) => void;
  onToggleMute: () => void;
  onOpenEconomy: () => void;
  onOpenOverlays: () => void;
}

function formatTime(hourFloat: number): string {
  const h = Math.floor(hourFloat) % 24;
  const m = Math.floor((hourFloat - Math.floor(hourFloat)) * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function formatMoneyCompact(val: number): string {
  if (Math.abs(val) >= 1_000_000) return `$${(val / 1_000_000).toFixed(2)}M`;
  if (Math.abs(val) >= 100_000) return `$${(val / 1_000).toFixed(1)}K`;
  return `$${val.toLocaleString('id-ID')}`;
}

function getWeatherVisual(weather: WeatherType, hour: number): {
  Icon: React.ComponentType<{ className?: string }>;
  color: string;
} {
  if (weather === 'storm') return { Icon: CloudLightning, color: 'text-amber-300' };
  if (weather === 'rain_heavy') return { Icon: CloudRain, color: 'text-sky-300' };
  if (weather === 'rain_light') return { Icon: CloudDrizzle, color: 'text-sky-300' };
  if (weather === 'overcast') return { Icon: Cloud, color: 'text-slate-300' };
  if (weather === 'partly_cloudy') return { Icon: CloudSun, color: 'text-amber-200' };
  if (hour >= 6 && hour < 8.5) return { Icon: Sunrise, color: 'text-amber-300' };
  if (hour >= 8.5 && hour < 17) return { Icon: Sun, color: 'text-amber-300' };
  if (hour >= 17 && hour < 19.5) return { Icon: Sunset, color: 'text-orange-300' };
  return { Icon: Moon, color: 'text-sky-200' };
}

export const TopHud: React.FC<TopHudProps> = ({
  stats,
  speed,
  muted,
  activeOverlay,
  onChangeSpeed,
  onToggleMute,
  onOpenEconomy,
  onOpenOverlays,
}) => {
  const hour = stats.timeOfDay;
  const cal = stats.calendar;
  const { Icon: WeatherIcon, color: weatherIconColor } = getWeatherVisual(cal.weather, hour);
  const formattedDate = formatCityDate(cal.dayOfMonth, cal.month, cal.year);
  const seasonLabel = getSeasonLabel(cal.season);
  const weatherLabel = getWeatherLabel(cal.weather, cal.season);
  const climateLabel = getAnnualClimateLabel(cal.annualClimate);

  const weatherEffects: string[] = [];
  if (cal.solarEfficiency < 1) weatherEffects.push('PLTS -30%');
  if (cal.waterDemandMultiplier > 1) weatherEffects.push('Air +15%');
  if (cal.trafficSpeedMultiplier < 0.95) weatherEffects.push('Lalu lintas melambat');
  const weatherTooltip = `${formattedDate} — ${seasonLabel} | ${weatherLabel} ${cal.temperatureC}°C | ${climateLabel}${
    weatherEffects.length > 0 ? ` | Dampak: ${weatherEffects.join(', ')}` : ''
  }`;

  const HappyIcon = stats.happiness >= 65 ? Smile : stats.happiness >= 42 ? Meh : Frown;
  const happyColor =
    stats.happiness >= 65
      ? 'text-emerald-400'
      : stats.happiness >= 42
        ? 'text-amber-400'
        : 'text-rose-400';

  const incomePositive = stats.netIncomePerDay >= 0;
  const powerLow = stats.powerDemand > stats.powerSupply;
  const waterLow = stats.waterDemand > stats.waterSupply;
  const sewageLow = stats.sewageDemand > stats.sewageSupply;
  const waterContaminated = stats.waterContaminated;
  const landfillFull = stats.landfillCount > 0 && stats.landfillStoredPct >= 95;
  const garbageAlert = stats.garbageAlertCount > 0;
  const highTaxActive =
    stats.taxes.residential > 13 ||
    stats.taxes.commercial > 13 ||
    stats.taxes.industrial > 13;

  return (
    <header className="fixed safe-top left-0 right-0 safe-x z-30 pointer-events-none flex justify-center">
      <div className="pointer-events-auto hud-panel rounded-2xl w-full max-w-[1160px] px-2.5 sm:px-3.5 py-1.5 flex items-center justify-between gap-2 overflow-x-auto no-scrollbar">
        {/* Left: City Name + Full Calendar & Dynamic Weather + Core Metrics */}
        <div className="flex items-center gap-2 sm:gap-3.5 shrink-0">
          <button
            type="button"
            onClick={onOpenEconomy}
            className="min-h-[44px] px-2 rounded-xl hover:bg-white/6 active:bg-white/10 transition-colors flex items-center gap-2.5 text-left cursor-pointer shrink-0"
            title={weatherTooltip}
          >
            <WeatherIcon className={`w-5 h-5 shrink-0 ${weatherIconColor}`} />
            <div className="flex flex-col">
              <div className="flex items-center gap-1.5 leading-tight">
                <span className="text-xs sm:text-sm font-bold text-slate-50 max-w-[120px] sm:max-w-[165px] truncate">
                  {stats.cityName}
                </span>
                <span className="text-slate-600 text-[10px]" aria-hidden="true">·</span>
                <span className="font-mono-num text-[11px] font-semibold text-amber-200 whitespace-nowrap">
                  {cal.temperatureC}°C
                </span>
                <span className="hidden md:inline text-[10px] text-slate-400 whitespace-nowrap">
                  {weatherLabel}
                </span>
              </div>
              <div className="flex items-center gap-1 text-[10px] text-slate-300 leading-tight whitespace-nowrap">
                <span className="font-medium text-slate-200">
                  {formattedDate} — {seasonLabel}
                </span>
                <span className="text-slate-500" aria-hidden="true">·</span>
                <span className="font-mono-num text-slate-400">{formatTime(stats.timeOfDay)}</span>
              </div>
            </div>
          </button>

          <div className="h-6 w-px bg-slate-700/70 shrink-0" />

          {/* Population */}
          <div className="flex items-center gap-1.5 shrink-0" title="Populasi">
            <Users className="w-3.5 h-3.5 text-sky-400 shrink-0" />
            <span className="font-mono-num text-xs sm:text-sm font-semibold text-slate-100 whitespace-nowrap">
              {stats.population.toLocaleString('id-ID')}
            </span>
          </div>

          {/* Treasury & Daily Income */}
          <button
            type="button"
            onClick={onOpenEconomy}
            className="min-h-[44px] px-1.5 rounded-lg hover:bg-white/6 transition-colors flex items-center gap-1.5 cursor-pointer shrink-0"
            title="Kas Kota & Pendapatan Harian"
          >
            <Wallet className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <div className="flex flex-col items-start leading-tight">
              <span className="font-mono-num text-xs sm:text-sm font-bold text-slate-50 whitespace-nowrap">
                {formatMoneyCompact(stats.money)}
              </span>
              <span
                className={`font-mono-num text-[10px] font-medium whitespace-nowrap ${
                  incomePositive ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {incomePositive ? '+' : ''}
                {stats.netIncomePerDay}/hr
              </span>
            </div>
          </button>

          {/* Happiness */}
          <div className="flex items-center gap-1 shrink-0" title="Kebahagiaan Warga">
            <HappyIcon className={`w-4 h-4 shrink-0 ${happyColor}`} />
            <span className={`font-mono-num text-xs sm:text-sm font-semibold whitespace-nowrap ${happyColor}`}>
              {stats.happiness}%
            </span>
          </div>

          {/* Active Stadium Match Day Indicator */}
          {stats.matchDayActive && (
            <div
              className="hidden md:flex items-center gap-1.5 text-[11px] font-bold px-2 py-1 rounded-lg bg-emerald-500/20 border border-emerald-400/45 text-emerald-200 whitespace-nowrap"
              title="Hari Pertandingan Stadion Kota sedang berlangsung! Arus kendaraan meningkat."
            >
              <Trophy className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span>Hari Pertandingan!</span>
            </div>
          )}

          {/* Compact Utility, Water Quality & Waste Warning Indicator */}
          {(waterContaminated || powerLow || waterLow || sewageLow || landfillFull || garbageAlert) && (
            <button
              type="button"
              onClick={
                waterContaminated || waterLow || sewageLow || landfillFull || garbageAlert
                  ? onOpenOverlays
                  : onOpenEconomy
              }
              className={`hidden md:flex items-center gap-1.5 text-[11px] font-semibold px-2 py-1 rounded-lg border whitespace-nowrap cursor-pointer ${
                waterContaminated || landfillFull
                  ? 'text-rose-200 hover:text-white bg-rose-500/20 border-rose-400/50'
                  : 'text-amber-300 hover:text-amber-200 bg-amber-500/12 border-amber-400/25'
              }`}
            >
              {(waterContaminated || landfillFull) && (
                <AlertTriangle className="w-3.5 h-3.5 text-rose-300 shrink-0" />
              )}
              <span>
                {waterContaminated
                  ? 'Air Tercemar!'
                  : landfillFull
                    ? 'TPA Penuh!'
                    : powerLow
                      ? 'Listrik Kurang'
                      : waterLow
                        ? 'Air Kurang'
                        : sewageLow
                          ? 'Limbah Penuh'
                          : 'Sampah Menumpuk'}
              </span>
            </button>
          )}
        </div>

        {/* Right: Speed Controls + Economy + Audio */}
        <div className="flex items-center gap-1 shrink-0">
          <div className="flex items-center bg-slate-900/90 border border-slate-700/60 rounded-xl p-0.5">
            {(
              [
                { val: 0 as SimSpeed, label: 'Jeda', icon: Pause },
                { val: 1 as SimSpeed, label: '1x', icon: Play },
                { val: 2 as SimSpeed, label: '2x', icon: FastForward },
                { val: 3 as SimSpeed, label: '3x', icon: FastForward },
              ] as const
            ).map((btn) => {
              const Icon = btn.icon;
              const active = speed === btn.val;
              return (
                <button
                  key={btn.val}
                  type="button"
                  onClick={() => onChangeSpeed(btn.val)}
                  aria-label={`Kecepatan ${btn.label}`}
                  className={`min-w-[38px] sm:min-w-[40px] min-h-[38px] sm:min-h-[40px] px-1.5 rounded-lg text-xs font-bold flex items-center justify-center gap-0.5 transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-sky-500 text-slate-950'
                      : 'text-slate-300 hover:text-white hover:bg-white/8'
                  }`}
                >
                  {btn.val === 0 ? (
                    <Icon className="w-3.5 h-3.5 fill-current" />
                  ) : btn.val === 1 ? (
                    <Icon className="w-3.5 h-3.5 fill-current" />
                  ) : (
                    <span className="font-mono-num">{btn.label}</span>
                  )}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={onOpenOverlays}
            aria-label="Lapisan Info Peta"
            title="Lapisan Info (Listrik, Air, Lalu Lintas, Nilai Tanah)"
            className={`min-w-[44px] min-h-[44px] px-2.5 rounded-xl flex items-center justify-center gap-1.5 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
              activeOverlay !== 'none'
                ? 'bg-sky-500 text-slate-950'
                : 'bg-slate-800/80 hover:bg-slate-700/80 text-slate-200'
            }`}
          >
            <Layers className="w-4 h-4 shrink-0" />
            <span className="hidden md:inline">
              {activeOverlay === 'power'
                ? 'Listrik'
                : activeOverlay === 'water'
                  ? 'Air'
                  : activeOverlay === 'garbage'
                    ? 'Sampah'
                    : activeOverlay === 'traffic'
                      ? 'Lalu Lintas'
                      : activeOverlay === 'landValue'
                        ? 'Nilai Tanah'
                        : activeOverlay === 'services'
                          ? 'Layanan'
                          : 'Lapisan Info'}
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenEconomy}
            aria-label="Anggaran Kota & Pajak"
            title="Buka Panel Anggaran Kota & Pajak (5%–20%)"
            className={`min-w-[44px] min-h-[44px] px-2.5 rounded-xl flex items-center justify-center gap-1.5 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
              highTaxActive
                ? 'bg-rose-500/25 hover:bg-rose-500/35 border border-rose-400/50 text-rose-200'
                : 'bg-slate-800/80 hover:bg-slate-700/80 text-slate-200'
            }`}
          >
            {highTaxActive ? (
              <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0" />
            ) : (
              <SlidersHorizontal className="w-4 h-4 shrink-0" />
            )}
            <span className="hidden sm:inline">Anggaran</span>
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Aktifkan Suara' : 'Matikan Suara (Hemat Baterai)'}
            aria-pressed={muted}
            title={muted ? 'Suara Mati — Ketuk untuk aktifkan' : 'Suara Aktif — Ketuk untuk bisukan (Hemat Baterai)'}
            className={`min-w-[44px] min-h-[44px] px-2.5 rounded-xl flex items-center justify-center gap-1.5 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
              muted
                ? 'bg-slate-900/90 hover:bg-slate-800 border border-slate-700/70 text-slate-400'
                : 'bg-sky-500/18 hover:bg-sky-500/28 border border-sky-400/35 text-sky-200'
            }`}
          >
            {muted ? (
              <VolumeX className="w-4 h-4 text-rose-400 shrink-0" />
            ) : (
              <Volume2 className="w-4 h-4 text-sky-300 shrink-0" />
            )}
            <span className="hidden lg:inline">{muted ? 'Bisu' : 'Suara'}</span>
          </button>
        </div>
      </div>
    </header>
  );
};
