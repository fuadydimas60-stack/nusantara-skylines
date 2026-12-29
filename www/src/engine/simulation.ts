import {
  AdvisorNotification,
  AnnualClimate,
  AVENUE_BRIDGE_COST,
  BRIDGE_COST,
  BudgetBreakdown,
  BuildTool,
  CalendarWeatherState,
  CityStats,
  getAnnualClimateLabel,
  getSeasonForMonth,
  getSeasonLabel,
  getTileLabel,
  GRID_SIZE,
  HIGHWAY_BRIDGE_COST,
  HIGHWAY_Z,
  MAP_OFFSET,
  RCIDemand,
  ResolvedIntersectionControl,
  SerializedCity,
  TaxRates,
  TileData,
  TileType,
  TOOL_SPECS,
  WeatherType,
} from '../types/city';
import { cityAudio } from './audio';

export const SAVE_STORAGE_KEY = 'nusantara_skylines_save_v2';

export type RoadBuildTool = 'road' | 'road_avenue' | 'highway';
export type ZoneBuildTool = 'zone_residential' | 'zone_commercial' | 'zone_industrial';

export interface BulldozeEvent {
  x: number;
  z: number;
  elevation: number;
  isBridge: boolean;
  refund: number;
  label: string;
}

export interface LevelUpEvent {
  x: number;
  z: number;
  elevation: number;
  level: 2 | 3;
  type: TileType;
  phase: 'start' | 'complete';
}

/** Wealth & tax yield multiplier per building level (Level 1 -> 2 -> 3) */
export function getLevelTaxMultiplier(level: 1 | 2 | 3): number {
  if (level === 3) return 2.1;
  if (level === 2) return 1.45;
  return 1.0;
}

export function isRoadBuildTool(tool: BuildTool): tool is RoadBuildTool {
  return tool === 'road' || tool === 'road_avenue' || tool === 'highway';
}

export function isZoneBuildTool(tool: BuildTool): tool is ZoneBuildTool {
  return (
    tool === 'zone_residential' ||
    tool === 'zone_commercial' ||
    tool === 'zone_industrial'
  );
}

export function isPipeBuildTool(tool: BuildTool): boolean {
  return tool === 'water_pipe';
}

export function isWaterSource(type: TileType): boolean {
  return type === 'water_tower' || type === 'water_pump';
}

export function isSewageFacility(type: TileType): boolean {
  return type === 'sewage_drain' || type === 'sewage_treatment';
}

export function isGarbageFacility(type: TileType): boolean {
  return type === 'landfill' || type === 'recycling_center' || type === 'waste_to_energy';
}

export function isRecreationFacility(type: TileType): boolean {
  return (
    type === 'park' ||
    type === 'plaza_fountain' ||
    type === 'aquatic_center' ||
    type === 'library_museum' ||
    type === 'stadium'
  );
}

export function getBuildingFootprint(type: TileType): 1 | 2 | 3 {
  if (type === 'stadium') return 3;
  if (
    type === 'sewage_treatment' ||
    type === 'landfill' ||
    type === 'recycling_center' ||
    type === 'waste_to_energy' ||
    type === 'plaza_fountain' ||
    type === 'aquatic_center' ||
    type === 'library_museum'
  ) {
    return 2;
  }
  return 1;
}

export function getToolFootprint(tool: BuildTool): 1 | 2 | 3 {
  return TOOL_SPECS[tool]?.footprint ?? 1;
}

export function isMultiTileBuilding(type: TileType): boolean {
  return getBuildingFootprint(type) > 1;
}

export function isMultiTilePart(type: TileType): boolean {
  return (
    type === 'sewage_treatment_part' ||
    type === 'landfill_part' ||
    type === 'recycling_center_part' ||
    type === 'waste_to_energy_part' ||
    type === 'plaza_fountain_part' ||
    type === 'aquatic_center_part' ||
    type === 'library_museum_part' ||
    type === 'stadium_part'
  );
}

export function is2x2Building(type: TileType): boolean {
  return getBuildingFootprint(type) === 2;
}

export function is2x2Part(type: TileType): boolean {
  return isMultiTilePart(type);
}

export function is2x2Tool(tool: BuildTool): boolean {
  return getToolFootprint(tool) === 2;
}

function getMultiTilePartType(anchorType: TileType): TileType {
  switch (anchorType) {
    case 'sewage_treatment':
      return 'sewage_treatment_part';
    case 'landfill':
      return 'landfill_part';
    case 'recycling_center':
      return 'recycling_center_part';
    case 'waste_to_energy':
      return 'waste_to_energy_part';
    case 'plaza_fountain':
      return 'plaza_fountain_part';
    case 'aquatic_center':
      return 'aquatic_center_part';
    case 'library_museum':
      return 'library_museum_part';
    case 'stadium':
      return 'stadium_part';
    default:
      return 'empty';
  }
}

/** Calculate exact 50% refund when demolishing a tile with Bulldozer */
export function getBulldozeRefund(tile: TileData): number {
  let originalCost = 0;
  switch (tile.type) {
    case 'empty':
    case 'river':
      return 0;
    case 'road':
      originalCost = TOOL_SPECS.road.cost;
      break;
    case 'road_avenue':
      originalCost = TOOL_SPECS.road_avenue.cost;
      break;
    case 'highway':
      originalCost = TOOL_SPECS.highway.cost;
      break;
    case 'bridge':
      originalCost =
        tile.level === 3
          ? HIGHWAY_BRIDGE_COST
          : tile.level === 2
            ? AVENUE_BRIDGE_COST
            : BRIDGE_COST;
      break;
    case 'residential':
      originalCost = TOOL_SPECS.zone_residential.cost;
      break;
    case 'commercial':
      originalCost = TOOL_SPECS.zone_commercial.cost;
      break;
    case 'industrial':
      originalCost = TOOL_SPECS.zone_industrial.cost;
      break;
    case 'sewage_treatment_part':
      originalCost = TOOL_SPECS.sewage_treatment.cost;
      break;
    case 'landfill_part':
      originalCost = TOOL_SPECS.landfill.cost;
      break;
    case 'recycling_center_part':
      originalCost = TOOL_SPECS.recycling_center.cost;
      break;
    case 'waste_to_energy_part':
      originalCost = TOOL_SPECS.waste_to_energy.cost;
      break;
    case 'plaza_fountain_part':
      originalCost = TOOL_SPECS.plaza_fountain.cost;
      break;
    case 'aquatic_center_part':
      originalCost = TOOL_SPECS.aquatic_center.cost;
      break;
    case 'library_museum_part':
      originalCost = TOOL_SPECS.library_museum.cost;
      break;
    case 'stadium_part':
      originalCost = TOOL_SPECS.stadium.cost;
      break;
    default: {
      const spec = TOOL_SPECS[tile.type as BuildTool];
      originalCost = spec ? spec.cost : 0;
      break;
    }
  }
  return Math.round(originalCost * 0.5);
}

export function getRoadTier(type: TileType, level = 1): number {
  if (type === 'highway') return 3;
  if (type === 'road_avenue') return 2;
  if (type === 'road') return 1;
  if (type === 'bridge') return level;
  return 0;
}

export function getToolRoadTier(tool: RoadBuildTool): 1 | 2 | 3 {
  if (tool === 'highway') return 3;
  if (tool === 'road_avenue') return 2;
  return 1;
}

export function getBridgeCostForTool(tool: RoadBuildTool): number {
  if (tool === 'highway') return HIGHWAY_BRIDGE_COST;
  if (tool === 'road_avenue') return AVENUE_BRIDGE_COST;
  return BRIDGE_COST;
}

export interface GridCoord {
  x: number;
  z: number;
}

export interface RoadPreviewResult {
  tiles: Array<{
    x: number;
    z: number;
    valid: boolean;
    cost: number;
    isBridge: boolean;
    isUpgrade: boolean;
    willIntersect: boolean;
  }>;
  totalCost: number;
  allValid: boolean;
  roadTool: RoadBuildTool;
}

export interface PipePreviewResult {
  tiles: Array<{
    x: number;
    z: number;
    valid: boolean;
    cost: number;
    alreadyHasPipe: boolean;
  }>;
  totalCost: number;
  allValid: boolean;
}

export function isDrivable(type: TileType): boolean {
  return (
    type === 'road' ||
    type === 'road_avenue' ||
    type === 'bridge' ||
    type === 'highway' ||
    type === 'interchange'
  );
}

export function isZoneTile(type: TileType): boolean {
  return type === 'residential' || type === 'commercial' || type === 'industrial';
}

export function isPowerSource(type: TileType): boolean {
  return (
    type === 'power_wind' ||
    type === 'power_coal' ||
    type === 'power_solar' ||
    type === 'waste_to_energy'
  );
}

/** Deterministic pseudo-random helper for consistent terrain & trees */
function hash2D(x: number, z: number): number {
  const n = Math.sin(x * 127.1 + z * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

/** Smooth river centerline X coordinate for any Z (also used outside playable grid) */
export function getRiverCenterX(gridZ: number): number {
  const relZ = gridZ - MAP_OFFSET;
  return 22.5 + MAP_OFFSET + Math.sin(relZ * 0.19 + 0.4) * 2.4 + Math.cos(relZ * 0.09) * 1.1;
}

/** Subtle terrain height for visual hills; keeps the entire massive valley flat & freely buildable */
export function getTerrainElevation(gridX: number, gridZ: number): { elevation: number; isRiver: boolean } {
  const riverX = getRiverCenterX(gridZ);
  const distRiver = Math.abs(gridX - riverX);
  if (distRiver < 1.55) {
    return { elevation: -0.45, isRiver: true };
  }
  const bankBlend = Math.min(1, Math.max(0, (distRiver - 1.55) / 2.2));
  const relX = gridX - MAP_OFFSET;
  const relZ = gridZ - MAP_OFFSET;
  const hillNoise =
    Math.sin(relX * 0.14) * Math.cos(relZ * 0.13) * 0.14 +
    Math.sin((relX + relZ) * 0.09) * 0.07;

  const elev = Math.max(0, hillNoise * bankBlend);
  return { elevation: elev, isRiver: false };
}

export class CitySimulation {
  public grid: TileData[][] = [];
  public cityName = 'Koridor Nusantara';
  public money = 18500;
  public day = 1;
  public timeOfDay = 9.25; // Start in bright golden morning
  public dayOfMonth = 12; // 1..30
  public month = 1; // 1..12 (1 = Jan, Musim Hujan)
  public year = 2026;
  public weather: WeatherType = 'rain_light';
  public annualClimate: AnnualClimate = 'normal';
  public taxes: TaxRates = { residential: 9, commercial: 9, industrial: 9 };
  public rci: RCIDemand = { residential: 72, commercial: 54, industrial: 58 };
  public stats: CityStats;

  private simAccumulator = 0;
  private dayProgressAccumulator = 0;
  private autoSaveTimer = 0;
  private notificationSeq = 1;
  private lastAlertTime: Record<string, number> = {};
  private baseRoadTraffic = new Uint8Array(GRID_SIZE * GRID_SIZE);
  private liveRoadCongestion = new Float32Array(GRID_SIZE * GRID_SIZE);
  public liveRoadVehicleCounts = new Uint8Array(GRID_SIZE * GRID_SIZE);
  public sewageDrainCoords: GridCoord[] = [];
  public matchDayActive = false;
  private matchDayRemainingHours = 0;
  private daysSinceMatchDay = 4;
  private plazaBoostSources: Array<{ x: number; z: number; radius: number }> = [];
  private museumBoostSources: Array<{ x: number; z: number; radius: number }> = [];
  private onGridChanged?: () => void;
  private onNotification?: (note: AdvisorNotification) => void;
  private onBulldozed?: (ev: BulldozeEvent) => void;
  private onLevelUp?: (ev: LevelUpEvent) => void;

  constructor(
    onGridChanged?: () => void,
    onNotification?: (note: AdvisorNotification) => void,
  ) {
    this.onGridChanged = onGridChanged;
    this.onNotification = onNotification;
    this.stats = this.createEmptyStats();

    if (!this.loadFromStorage()) {
      this.createFreshCity();
    }
    this.recalculateCityMetrics(true);
  }

  public setOnBulldozed(cb: ((ev: BulldozeEvent) => void) | undefined): void {
    this.onBulldozed = cb;
  }

  public setOnLevelUp(cb: ((ev: LevelUpEvent) => void) | undefined): void {
    this.onLevelUp = cb;
  }

  private createEmptyStats(): CityStats {
    return {
      cityName: this.cityName,
      population: 0,
      money: this.money,
      netIncomePerDay: 0,
      happiness: 78,
      powerSupply: 0,
      powerDemand: 0,
      waterSupply: 0,
      waterDemand: 0,
      sewageSupply: 0,
      sewageDemand: 0,
      waterContaminated: false,
      pipeCount: 0,
      garbageProduced: 0,
      garbageCapacity: 0,
      landfillStoredPct: -1,
      landfillCount: 0,
      recyclingIncome: 0,
      recreationIncome: 0,
      matchDayActive: false,
      stadiumCount: 0,
      garbageAlertCount: 0,
      garbageCleanPct: 100,
      pollutionAvg: 0,
      day: this.day,
      timeOfDay: this.timeOfDay,
      calendar: this.buildCalendarWeatherState(),
      rci: { ...this.rci },
      taxes: { ...this.taxes },
      budget: {
        taxResidential: 0,
        taxCommercial: 0,
        taxIndustrial: 0,
        recyclingIncome: 0,
        recreationIncome: 0,
        upkeepRoads: 0,
        upkeepUtilities: 0,
        upkeepServices: 0,
        upkeepParks: 0,
        netDaily: 0,
      },
      buildingCount: 0,
      roadCount: 0,
      powerCoveragePct: 100,
      waterCoveragePct: 100,
      sewageCoveragePct: 100,
      policeCoveragePct: 0,
      fireCoveragePct: 0,
      hospitalCoveragePct: 0,
      trafficFlow: 85,
      avgLandValue: 50,
    };
  }

  public getSolarEfficiency(): number {
    return this.weather === 'overcast' ||
      this.weather === 'rain_light' ||
      this.weather === 'rain_heavy' ||
      this.weather === 'storm'
      ? 0.7
      : 1.0;
  }

  public getWaterDemandMultiplier(): number {
    const season = getSeasonForMonth(this.month);
    return season === 'dry' && this.weather === 'sunny' ? 1.15 : 1.0;
  }

  public getWeatherTrafficSpeedMultiplier(): number {
    switch (this.weather) {
      case 'storm':
        return 0.76;
      case 'rain_heavy':
        return 0.8;
      case 'rain_light':
        return 0.86;
      case 'overcast':
        return 0.94;
      default:
        return 1.0;
    }
  }

  public getTemperatureC(): number {
    const season = getSeasonForMonth(this.month);
    // Tropical Indonesia diurnal curve: coolest at ~05:00, warmest at ~14:00
    const diurnal = Math.sin(((this.timeOfDay - 8) / 24) * Math.PI * 2) * 3.0;
    let base = season === 'dry' ? 32.5 : 29.5;
    switch (this.weather) {
      case 'sunny':
        base = season === 'dry' ? 33.5 : 31.0;
        break;
      case 'partly_cloudy':
        base = season === 'dry' ? 31.2 : 29.5;
        break;
      case 'overcast':
        base = 27.8;
        break;
      case 'rain_light':
        base = 26.2;
        break;
      case 'rain_heavy':
        base = 25.0;
        break;
      case 'storm':
        base = 24.2;
        break;
    }
    const climateShift =
      this.annualClimate === 'el_nino' ? 2.6 : this.annualClimate === 'la_nina' ? -1.0 : 0;
    return Math.round(base + diurnal + climateShift);
  }

  public buildCalendarWeatherState(): CalendarWeatherState {
    const season = getSeasonForMonth(this.month);
    return {
      dayOfMonth: this.dayOfMonth,
      month: this.month,
      year: this.year,
      season,
      weather: this.weather,
      annualClimate: this.annualClimate,
      temperatureC: this.getTemperatureC(),
      solarEfficiency: this.getSolarEfficiency(),
      waterDemandMultiplier: this.getWaterDemandMultiplier(),
      trafficSpeedMultiplier: this.getWeatherTrafficSpeedMultiplier(),
    };
  }

  /** Roll daily Indonesian tropical weather based on active month & annual climate */
  private rollDailyWeather(): WeatherType {
    const season = getSeasonForMonth(this.month);
    const r = Math.random();

    if (season === 'rainy') {
      // Base Musim Hujan (Okt-Mar): 55% Hujan (33% Ringan + 22% Deras), 25% Mendung, 10% Badai Petir, 10% Cerah
      let pRainLight = 0.33;
      let pRainHeavy = 0.22;
      let pStorm = 0.1;
      let pOvercast = 0.25;

      if (this.annualClimate === 'la_nina') {
        // Tahun Basah (La Niña): peluang hujan +15%
        pRainLight = 0.39;
        pRainHeavy = 0.28;
        pStorm = 0.13;
        pOvercast = 0.15;
      } else if (this.annualClimate === 'el_nino') {
        // Tahun Kemarau Panjang (El Niño): lebih kering & hangat
        pRainLight = 0.27;
        pRainHeavy = 0.16;
        pStorm = 0.07;
        pOvercast = 0.3;
      }

      if (r < pRainLight) return 'rain_light';
      if (r < pRainLight + pRainHeavy) return 'rain_heavy';
      if (r < pRainLight + pRainHeavy + pStorm) return 'storm';
      if (r < pRainLight + pRainHeavy + pStorm + pOvercast) return 'overcast';
      return 'sunny';
    } else {
      // Base Musim Kemarau (Apr-Sep): 65% Cerah Terik, 25% Berawan Tipis, 10% Hujan Ringan sesekali
      let pSunny = 0.65;
      let pPartly = 0.25;

      if (this.annualClimate === 'la_nina') {
        // Tahun Basah (La Niña): peluang hujan +15% (10% -> 25%)
        pSunny = 0.5;
        pPartly = 0.25;
      } else if (this.annualClimate === 'el_nino') {
        // Tahun Kemarau Panjang (El Niño): terik dominan
        pSunny = 0.78;
        pPartly = 0.18;
      }

      if (r < pSunny) return 'sunny';
      if (r < pSunny + pPartly) return 'partly_cloudy';
      return 'rain_light';
    }
  }

  private rollAnnualClimate(): AnnualClimate {
    const r = Math.random();
    if (r < 0.45) return 'normal';
    if (r < 0.73) return 'la_nina';
    return 'el_nino';
  }

  private advanceCalendarDay(): void {
    this.day += 1;
    const prevSeason = getSeasonForMonth(this.month);
    this.dayOfMonth += 1;

    let newYearTriggered = false;
    if (this.dayOfMonth > 30) {
      this.dayOfMonth = 1;
      this.month += 1;
      if (this.month > 12) {
        this.month = 1;
        this.year += 1;
        this.annualClimate = this.rollAnnualClimate();
        newYearTriggered = true;
      }
    }

    this.weather = this.rollDailyWeather();
    const newSeason = getSeasonForMonth(this.month);

    if (newYearTriggered) {
      const climateDesc =
        this.annualClimate === 'la_nina'
          ? `${getAnnualClimateLabel('la_nina')} — peluang hujan +15%.`
          : this.annualClimate === 'el_nino'
            ? `${getAnnualClimateLabel('el_nino')} — suhu lebih panas & kemarau terik.`
            : `${getAnnualClimateLabel('normal')} — pola cuaca seimbang.`;
      this.pushNotification(`Selamat Tahun Baru ${this.year}! ${climateDesc}`, 'info');
    } else if (newSeason !== prevSeason) {
      const msg =
        newSeason === 'rainy'
          ? `${getSeasonLabel(newSeason)} dimulai (Okt–Mar): curah hujan meningkat, output PLTS turun saat hujan.`
          : `${getSeasonLabel(newSeason)} dimulai (Apr–Sep): cuaca cerah terik, konsumsi air kota naik 15% & Kolam Renang lebih ramai!`;
      this.pushNotification(msg, 'info');
    }

    // Stadion Kota "Hari Pertandingan" periodic match event (every 5 game days when operational)
    this.daysSinceMatchDay += 1;
    let operationalStadiums = 0;
    for (let z = 0; z < GRID_SIZE; z++) {
      for (let x = 0; x < GRID_SIZE; x++) {
        const st = this.grid[z][x];
        if (st.type === 'stadium' && st.hasRoadAccess && st.powered && st.watered) {
          operationalStadiums++;
        }
      }
    }
    if (operationalStadiums > 0 && this.daysSinceMatchDay >= 5) {
      this.daysSinceMatchDay = 0;
      this.matchDayActive = true;
      this.matchDayRemainingHours = 18;
      const ticketBonus =
        (450 + Math.min(550, Math.round(this.stats.population * 0.45))) * operationalStadiums;
      this.money += ticketBonus;
      cityAudio.playLevelUp();
      this.pushNotification(
        `Hari Pertandingan di Stadion Kota! Bonus tiket +$${ticketBonus.toLocaleString('id-ID')} — arus mobil menuju stadion meningkat!`,
        'success',
      );
    }
  }

  public hasSavedCity(): boolean {
    try {
      return Boolean(localStorage.getItem(SAVE_STORAGE_KEY));
    } catch {
      return false;
    }
  }

  public createFreshCity(): void {
    this.cityName = 'Koridor Nusantara';
    this.money = 18500;
    this.day = 1;
    this.timeOfDay = 9.25;
    this.dayOfMonth = 12;
    this.month = 1;
    this.year = 2026;
    this.annualClimate = 'normal';
    this.weather = 'rain_light';
    this.taxes = { residential: 9, commercial: 9, industrial: 9 };
    this.rci = { residential: 76, commercial: 58, industrial: 62 };
    this.lastAlertTime = {};

    this.grid = [];
    for (let z = 0; z < GRID_SIZE; z++) {
      const row: TileData[] = [];
      for (let x = 0; x < GRID_SIZE; x++) {
        const { elevation, isRiver } = getTerrainElevation(x, z);
        const r = hash2D(x, z);
        const relX = x - MAP_OFFSET;
        const relZ = z - MAP_OFFSET;
        const cluster =
          Math.sin(relX * 0.24) * Math.cos(relZ * 0.22) + Math.sin((relX - relZ) * 0.16) * 0.55;
        // Natural lush tree groves across the vast open world without exceeding mobile GPU budget
        const hasTree = !isRiver && (cluster > 0.5 ? r > 0.56 : r > 0.93);

        row.push({
          x,
          z,
          type: isRiver ? 'river' : 'empty',
          isRiverBed: isRiver,
          elevation,
          level: 1,
          constructionProgress: 0,
          residents: 0,
          jobs: 0,
          visitors: 0,
          hasRoadAccess: false,
          powered: false,
          watered: false,
          hasPipe: false,
          pipeCovered: false,
          sewageConnected: false,
          waterWarning: false,
          garbage: 0,
          garbageWarning: false,
          landfillFill: 0,
          landfillEmptying: false,
          hasParkAccess: false,
          hasSchoolAccess: false,
          hasPoliceAccess: false,
          hasFireAccess: false,
          hasHospitalAccess: false,
          highTaxWarning: false,
          taxPerDay: 0,
          landValue: isRiver ? 65 : 35,
          pollution: 0,
          traffic: 0,
          variant: Math.floor(hash2D(x * 3 + 7, z * 5 + 11) * 3) % 3,
          hasTree,
        });
      }
      this.grid.push(row);
    }

    const O = MAP_OFFSET;

    // === 1. JALAN TOL TRANS-NUSANTARA (Membentang luas dari Barat ke Timur melintasi Kota 1 & Kota 2) ===
    for (let x = 0; x < GRID_SIZE; x++) {
      const t = this.getTile(x, HIGHWAY_Z);
      if (!t) continue;
      if (t.isRiverBed) {
        this.setStarterTile(x, HIGHWAY_Z, 'bridge', 3, 1);
      } else if (x === 9 + O || x === 27 + O) {
        this.setStarterTile(x, HIGHWAY_Z, 'interchange', 1, 1);
      } else {
        this.setStarterTile(x, HIGHWAY_Z, 'highway', 1, 1);
      }
    }

    // === 2. KOTA 1 — KOTA NUSANTARA BARAT (terpusat di lembah luas) ===
    for (let z = 11 + O; z <= 19 + O; z++) {
      if (z !== HIGHWAY_Z) {
        this.setStarterTile(9 + O, z, 'road_avenue', 1, 1);
        this.setStarterTile(14 + O, z, 'road', 1, 1);
      }
    }
    for (let x = 9 + O; x <= 14 + O; x++) {
      this.setStarterTile(x, 11 + O, 'road', 1, 1);
      this.setStarterTile(x, 13 + O, x === 9 + O ? 'road_avenue' : 'road', 1, 1);
      this.setStarterTile(x, 19 + O, 'road', 1, 1);
    }

    // Utilitas Kota 1
    this.setStarterTile(8 + O, 11 + O, 'power_wind', 1, 1);
    this.setStarterTile(8 + O, 12 + O, 'power_wind', 1, 1);
    this.setStarterTile(8 + O, 13 + O, 'water_tower', 1, 1);

    // Perumahan Tropis, Sekolah & Alun-Alun Kota 1
    this.setStarterTile(10 + O, 10 + O, 'residential', 1, 1);
    this.setStarterTile(11 + O, 10 + O, 'residential', 1, 1);
    this.setStarterTile(12 + O, 10 + O, 'residential', 1, 1);
    this.setStarterTile(10 + O, 12 + O, 'residential', 1, 1);
    this.setStarterTile(11 + O, 12 + O, 'residential', 2, 1);
    this.setStarterTile(12 + O, 12 + O, 'residential', 2, 1);
    this.setStarterTile(13 + O, 12 + O, 'school', 1, 1);

    // Deretan Ruko, Minimarket, Plaza & Terminal Bus Trans-Kota (Kota 1)
    this.setStarterTile(10 + O, 14 + O, 'commercial', 1, 1);
    this.setStarterTile(11 + O, 14 + O, 'park', 1, 1);
    this.setStarterTile(12 + O, 14 + O, 'commercial', 1, 1);
    this.setStarterTile(13 + O, 14 + O, 'commercial', 2, 1);
    this.setStarterTile(10 + O, 16 + O, 'commercial', 1, 1);
    this.setStarterTile(11 + O, 16 + O, 'residential', 1, 0.45); // Proyek konstruksi aktif dengan tower crane
    this.setStarterTile(12 + O, 16 + O, 'commercial', 2, 1);
    this.setStarterTile(13 + O, 16 + O, 'bus_depot', 1, 1);

    // Pemukiman & Gudang Spandek Selatan Kota 1
    this.setStarterTile(10 + O, 18 + O, 'residential', 1, 1);
    this.setStarterTile(11 + O, 18 + O, 'residential', 1, 1);
    this.setStarterTile(12 + O, 18 + O, 'industrial', 1, 1);
    this.setStarterTile(13 + O, 18 + O, 'industrial', 1, 1);

    // === 3. KOTA 2 — KOTA BAHARI TIMUR (Seberang Sungai Nusantara, bebas ekspansi ke segala arah) ===
    for (let z = 13 + O; z <= 20 + O; z++) {
      if (z !== HIGHWAY_Z) {
        this.setStarterTile(27 + O, z, 'road_avenue', 1, 1);
        this.setStarterTile(30 + O, z, 'road', 1, 1);
      }
    }
    for (let x = 27 + O; x <= 30 + O; x++) {
      this.setStarterTile(x, 13 + O, 'road', 1, 1);
    }
    for (let x = 24 + O; x <= 30 + O; x++) {
      this.setStarterTile(x, 17 + O, 'road', 1, 1);
      this.setStarterTile(x, 20 + O, 'road', 1, 1);
    }

    // Utilitas & Pelabuhan Kargo Kota 2
    this.setStarterTile(28 + O, 12 + O, 'power_solar', 1, 1);
    this.setStarterTile(29 + O, 12 + O, 'water_tower', 1, 1);
    this.setStarterTile(23 + O, 17 + O, 'cargo_harbor', 1, 1);

    // Pertokoan Ruko, Plaza & Taman Alun-Alun Kota 2
    this.setStarterTile(28 + O, 14 + O, 'commercial', 1, 1);
    this.setStarterTile(29 + O, 14 + O, 'commercial', 2, 1);
    this.setStarterTile(26 + O, 16 + O, 'commercial', 1, 1);
    this.setStarterTile(28 + O, 16 + O, 'commercial', 1, 1);
    this.setStarterTile(29 + O, 16 + O, 'park', 1, 1);

    // Kawasan Industri Pabrik & Gudang Spandek Kota 2
    this.setStarterTile(25 + O, 18 + O, 'industrial', 2, 1);
    this.setStarterTile(26 + O, 18 + O, 'industrial', 1, 1);
    this.setStarterTile(25 + O, 19 + O, 'industrial', 1, 1);
    this.setStarterTile(26 + O, 19 + O, 'industrial', 2, 1);

    // Perumahan Cluster & Minimalis Kota 2
    this.setStarterTile(28 + O, 18 + O, 'residential', 1, 1);
    this.setStarterTile(29 + O, 18 + O, 'residential', 2, 1);
    this.setStarterTile(28 + O, 19 + O, 'residential', 1, 1);
    this.setStarterTile(29 + O, 19 + O, 'residential', 1, 1);

    // === 4. JARINGAN PIPA BAWAH TANAH & SALURAN PEMBUANGAN LIMBAH HILIR (STARTER) ===
    // Kota 1 underground water+sewage pipes (radius 2 petak kiri-kanan)
    this.layStarterPipeLine(9 + O, 11 + O, 9 + O, 19 + O);
    this.layStarterPipeLine(13 + O, 11 + O, 13 + O, 19 + O);
    this.layStarterPipeLine(8 + O, 13 + O, 14 + O, 13 + O);
    this.layStarterPipeLine(9 + O, 18 + O, 14 + O, 18 + O);

    // Cross-river underground trunk pipe connecting Kota 1 & Kota 2
    this.layStarterPipeLine(13 + O, 16 + O, 29 + O, 16 + O);

    // Kota 2 underground pipes
    this.layStarterPipeLine(27 + O, 12 + O, 27 + O, 19 + O);
    this.layStarterPipeLine(29 + O, 12 + O, 29 + O, 19 + O);
    this.layStarterPipeLine(25 + O, 19 + O, 29 + O, 19 + O);

    // Starter Saluran Pembuangan Limbah Sungai di tepi barat hilir (aman di hilir kota)
    const drainZ = 21 + O;
    let drainX = Math.floor(getRiverCenterX(drainZ));
    while (drainX > 0 && this.getTile(drainX, drainZ)?.isRiverBed) {
      drainX--;
    }
    const drainTile = this.getTile(drainX, drainZ);
    if (drainTile && !drainTile.isRiverBed && drainTile.type === 'empty') {
      this.setStarterTile(drainX, drainZ, 'sewage_drain', 1, 1);
      drainTile.hasPipe = true;
      this.layStarterPipeLine(13 + O, 19 + O, 13 + O, drainZ);
      this.layStarterPipeLine(13 + O, drainZ, drainX, drainZ);
    }

    // === 5. STARTER TPA (2x2) di sisi selatan industri Kota 1 (terhubung jalan 14+O) ===
    const tpaX = 15 + O;
    const tpaZ = 18 + O;
    const tpaCells = [
      this.getTile(tpaX, tpaZ),
      this.getTile(tpaX + 1, tpaZ),
      this.getTile(tpaX, tpaZ + 1),
      this.getTile(tpaX + 1, tpaZ + 1),
    ];
    if (tpaCells.every((c) => c && !c.isRiverBed && c.type === 'empty')) {
      this.placeStarter2x2(tpaX, tpaZ, 'landfill');
      const anchor = this.getTile(tpaX, tpaZ);
      if (anchor) anchor.landfillFill = 18;
    }

    this.recalculateCityMetrics(true);
    this.onGridChanged?.();
  }

  private placeStarter2x2(x: number, z: number, type: TileType): void {
    const anchor = this.getTile(x, z);
    if (!anchor) return;
    const partType = getMultiTilePartType(type);
    anchor.type = type;
    anchor.level = 1;
    anchor.constructionProgress = 1;
    anchor.hasTree = false;
    anchor.parentX = undefined;
    anchor.parentZ = undefined;
    const parts: Array<[number, number]> = [
      [x + 1, z],
      [x, z + 1],
      [x + 1, z + 1],
    ];
    for (const [px, pz] of parts) {
      const pt = this.getTile(px, pz);
      if (!pt) continue;
      pt.type = partType;
      pt.level = 1;
      pt.constructionProgress = 1;
      pt.hasTree = false;
      pt.parentX = x;
      pt.parentZ = z;
    }
  }

  private layStarterPipeLine(x1: number, z1: number, x2: number, z2: number): void {
    if (x1 === x2) {
      const step = z2 >= z1 ? 1 : -1;
      for (let z = z1; z !== z2 + step; z += step) {
        const t = this.getTile(x1, z);
        if (t) t.hasPipe = true;
      }
    } else if (z1 === z2) {
      const step = x2 >= x1 ? 1 : -1;
      for (let x = x1; x !== x2 + step; x += step) {
        const t = this.getTile(x, z1);
        if (t) t.hasPipe = true;
      }
    }
  }

  private setStarterTile(
    x: number,
    z: number,
    type: TileType,
    level: 1 | 2 | 3,
    constructionProgress: number,
  ): void {
    const t = this.getTile(x, z);
    if (!t) return;
    if (t.isRiverBed && type !== 'bridge' && type !== 'harbor' && type !== 'cargo_harbor') return;
    t.type = type;
    t.level = level;
    t.constructionProgress = constructionProgress;
    t.hasTree = false;
  }

  public getTile(x: number, z: number): TileData | null {
    if (x < 0 || z < 0 || x >= GRID_SIZE || z >= GRID_SIZE) return null;
    return this.grid[z][x];
  }

  public resolveAnchorTile(x: number, z: number): TileData | null {
    const t = this.getTile(x, z);
    if (!t) return null;
    if (isMultiTilePart(t.type) && t.parentX !== undefined && t.parentZ !== undefined) {
      return this.getTile(t.parentX, t.parentZ) ?? t;
    }
    return t;
  }

  public isAdjacentToRiver(x: number, z: number): boolean {
    const nbs = [
      this.getTile(x + 1, z),
      this.getTile(x - 1, z),
      this.getTile(x, z + 1),
      this.getTile(x, z - 1),
    ];
    return nbs.some((nb) => Boolean(nb?.isRiverBed));
  }

  public getPipeNeighbors(x: number, z: number): { n: boolean; s: boolean; e: boolean; w: boolean } {
    return {
      n: Boolean(this.getTile(x, z - 1)?.hasPipe),
      s: Boolean(this.getTile(x, z + 1)?.hasPipe),
      e: Boolean(this.getTile(x + 1, z)?.hasPipe),
      w: Boolean(this.getTile(x - 1, z)?.hasPipe),
    };
  }

  public getRoadNeighbors(x: number, z: number): { n: boolean; s: boolean; e: boolean; w: boolean } {
    return {
      n: isDrivable(this.getTile(x, z - 1)?.type ?? 'empty'),
      s: isDrivable(this.getTile(x, z + 1)?.type ?? 'empty'),
      e: isDrivable(this.getTile(x + 1, z)?.type ?? 'empty'),
      w: isDrivable(this.getTile(x - 1, z)?.type ?? 'empty'),
    };
  }

  public hasAdjacentRoad(x: number, z: number): boolean {
    const nb = this.getRoadNeighbors(x, z);
    return nb.n || nb.s || nb.e || nb.w;
  }

  /** True when (x,z) is a city road intersection (3-way T or 4-way +) eligible for APILL/STOP/Priority */
  public isIntersectionTile(x: number, z: number): boolean {
    const tile = this.getTile(x, z);
    if (!tile) return false;
    if (tile.type !== 'road' && tile.type !== 'road_avenue') return false;
    const nb = this.getRoadNeighbors(x, z);
    const count = Number(nb.n) + Number(nb.s) + Number(nb.e) + Number(nb.w);
    return count >= 3;
  }

  /** Returns bitmask (1=N, 2=E, 4=S, 8=W) of adjacent intersection tiles so straight roads draw approach lane arrows */
  public getRoadApproachMask(x: number, z: number): number {
    let m = 0;
    if (this.isIntersectionTile(x, z - 1)) m |= 1;
    if (this.isIntersectionTile(x + 1, z)) m |= 2;
    if (this.isIntersectionTile(x, z + 1)) m |= 4;
    if (this.isIntersectionTile(x - 1, z)) m |= 8;
    return m;
  }

  /** Resolve active intersection rule: explicit player override or smart Indonesian automatic default */
  public getEffectiveIntersectionControl(x: number, z: number): ResolvedIntersectionControl | null {
    const tile = this.getTile(x, z);
    if (!tile || !this.isIntersectionTile(x, z)) return null;

    if (
      tile.trafficControl === 'traffic_light' ||
      tile.trafficControl === 'stop_sign' ||
      tile.trafficControl === 'priority'
    ) {
      return tile.trafficControl;
    }

    // Auto default: 3/4-way 4-Lane Avenue intersections automatically get APILL traffic lights!
    if (tile.type === 'road_avenue') {
      return 'traffic_light';
    }

    const nbs = [
      this.getTile(x, z - 1),
      this.getTile(x + 1, z),
      this.getTile(x, z + 1),
      this.getTile(x - 1, z),
    ];
    let avenueCount = 0;
    let majorCount = 0;
    for (const nb of nbs) {
      if (!nb) continue;
      if (nb.type === 'road_avenue') {
        avenueCount++;
        majorCount++;
      } else if (nb.type === 'highway' || nb.type === 'interchange' || (nb.type === 'bridge' && nb.level >= 2)) {
        majorCount++;
      }
    }
    if (avenueCount >= 2) return 'traffic_light';
    if (majorCount >= 1) return 'stop_sign';
    return 'priority';
  }

  public setIntersectionControl(
    x: number,
    z: number,
    mode: ResolvedIntersectionControl,
  ): boolean {
    const tile = this.getTile(x, z);
    if (!tile || !this.isIntersectionTile(x, z)) return false;
    tile.trafficControl = mode;
    cityAudio.playTap();
    this.saveToStorage();
    this.onGridChanged?.();
    const label =
      mode === 'traffic_light'
        ? 'Lampu Lalu Lintas (APILL)'
        : mode === 'stop_sign'
          ? 'Rambu STOP'
          : 'Tanpa Lampu (Prioritas)';
    this.pushNotification(`Persimpangan (${x}, ${z}) diatur: ${label}.`, 'info', 'traffic_ctrl');
    return true;
  }

  public cycleIntersectionControl(x: number, z: number): ResolvedIntersectionControl | null {
    const current = this.getEffectiveIntersectionControl(x, z);
    if (!current) {
      this.pushNotification(
        'Ketuk persimpangan 3 atau 4 arah untuk mengatur Lampu Lalu Lintas / Rambu STOP.',
        'info',
        'traffic_ctrl_hint',
      );
      cityAudio.playError();
      return null;
    }
    const next: ResolvedIntersectionControl =
      current === 'traffic_light'
        ? 'stop_sign'
        : current === 'stop_sign'
          ? 'priority'
          : 'traffic_light';
    this.setIntersectionControl(x, z, next);
    return next;
  }

  /** Compute straight cardinal road path from start to end (auto-snaps to X or Z axis) */
  public computeStraightRoadPath(
    start: GridCoord,
    end: GridCoord,
    roadTool: RoadBuildTool = 'road',
  ): RoadPreviewResult {
    const dx = end.x - start.x;
    const dz = end.z - start.z;
    const coords: GridCoord[] = [];
    const horizontal = Math.abs(dx) >= Math.abs(dz);

    if (horizontal) {
      const step = dx >= 0 ? 1 : -1;
      for (let x = start.x; x !== end.x + step; x += step) {
        coords.push({ x, z: start.z });
      }
    } else {
      const step = dz >= 0 ? 1 : -1;
      for (let z = start.z; z !== end.z + step; z += step) {
        coords.push({ x: start.x, z });
      }
    }

    const baseCost = TOOL_SPECS[roadTool].cost;
    const bridgeCost = getBridgeCostForTool(roadTool);
    const targetTier = getToolRoadTier(roadTool);

    let totalCost = 0;
    let allValid = true;
    const tiles = coords.map(({ x, z }) => {
      const t = this.getTile(x, z);
      if (!t) {
        allValid = false;
        return { x, z, valid: false, cost: 0, isBridge: false, isUpgrade: false, willIntersect: false };
      }

      const nb = this.getRoadNeighbors(x, z);
      const touchesCrossRoad = horizontal ? nb.n || nb.s : nb.e || nb.w;

      if (isDrivable(t.type)) {
        // Crossing or upgrading an existing road connects automatically into an intersection!
        const existingTier = getRoadTier(t.type, t.level);
        if (t.type !== 'interchange' && targetTier > existingTier) {
          const prevCost =
            t.type === 'bridge'
              ? t.level === 2
                ? AVENUE_BRIDGE_COST
                : BRIDGE_COST
              : t.type === 'road_avenue'
                ? TOOL_SPECS.road_avenue.cost
                : TOOL_SPECS.road.cost;
          const nextCost = t.type === 'bridge' ? bridgeCost : baseCost;
          const diff = Math.max(0, nextCost - prevCost);
          totalCost += diff;
          return {
            x,
            z,
            valid: true,
            cost: diff,
            isBridge: t.isRiverBed,
            isUpgrade: true,
            willIntersect: true,
          };
        }
        return {
          x,
          z,
          valid: true,
          cost: 0,
          isBridge: t.isRiverBed,
          isUpgrade: false,
          willIntersect: true,
        };
      }
      if (t.type === 'empty') {
        totalCost += baseCost;
        return {
          x,
          z,
          valid: true,
          cost: baseCost,
          isBridge: false,
          isUpgrade: false,
          willIntersect: touchesCrossRoad,
        };
      }
      if (t.type === 'river' && t.isRiverBed) {
        totalCost += bridgeCost;
        return {
          x,
          z,
          valid: true,
          cost: bridgeCost,
          isBridge: true,
          isUpgrade: false,
          willIntersect: touchesCrossRoad,
        };
      }
      allValid = false;
      return { x, z, valid: false, cost: 0, isBridge: false, isUpgrade: false, willIntersect: false };
    });

    if (totalCost > this.money) {
      allValid = false;
    }

    return { tiles, totalCost, allValid, roadTool };
  }

  /** Compute straight cardinal underground pipe path (auto-snaps to X or Z axis, works under roads/buildings/river) */
  public computeStraightPipePath(start: GridCoord, end: GridCoord): PipePreviewResult {
    const dx = end.x - start.x;
    const dz = end.z - start.z;
    const coords: GridCoord[] = [];
    const horizontal = Math.abs(dx) >= Math.abs(dz);

    if (horizontal) {
      const step = dx >= 0 ? 1 : -1;
      for (let x = start.x; x !== end.x + step; x += step) {
        coords.push({ x, z: start.z });
      }
    } else {
      const step = dz >= 0 ? 1 : -1;
      for (let z = start.z; z !== end.z + step; z += step) {
        coords.push({ x: start.x, z });
      }
    }

    const unitCost = TOOL_SPECS.water_pipe.cost;
    let totalCost = 0;
    let allValid = true;

    const tiles = coords.map(({ x, z }) => {
      const t = this.getTile(x, z);
      if (!t) {
        allValid = false;
        return { x, z, valid: false, cost: 0, alreadyHasPipe: false };
      }
      if (t.hasPipe) {
        return { x, z, valid: true, cost: 0, alreadyHasPipe: true };
      }
      totalCost += unitCost;
      return { x, z, valid: true, cost: unitCost, alreadyHasPipe: false };
    });

    if (totalCost > this.money) {
      allValid = false;
    }

    return { tiles, totalCost, allValid };
  }

  public buildPipeLine(start: GridCoord, end: GridCoord): boolean {
    const preview = this.computeStraightPipePath(start, end);
    if (!preview.allValid) {
      if (preview.totalCost > this.money) {
        this.pushNotification('Dana kota tidak mencukupi untuk memasang pipa!', 'warning', 'no_money');
      }
      cityAudio.playError();
      return false;
    }

    let placedAny = false;
    for (const seg of preview.tiles) {
      const tile = this.getTile(seg.x, seg.z);
      if (!tile || tile.hasPipe) continue;
      tile.hasPipe = true;
      placedAny = true;
    }

    if (placedAny) {
      this.money -= preview.totalCost;
      cityAudio.playPlace('road');
      this.recalculateCityMetrics(false);
      this.saveToStorage();
      this.onGridChanged?.();
    }
    return placedAny;
  }

  /** Delete an underground pipe segment in Underground Mode (50% refund, keeps surface buildings intact) */
  public bulldozePipeAt(x: number, z: number, silentOnNoop = false): boolean {
    const tile = this.getTile(x, z);
    if (!tile || !tile.hasPipe) {
      return false;
    }
    tile.hasPipe = false;
    const refund = Math.round(TOOL_SPECS.water_pipe.cost * 0.5);
    this.money += refund;
    cityAudio.playBulldoze();
    this.recalculateCityMetrics(false);
    this.saveToStorage();
    this.onGridChanged?.();
    this.onBulldozed?.({
      x,
      z,
      elevation: -0.4,
      isBridge: false,
      refund,
      label: 'Pipa Bawah Tanah',
    });
    if (!silentOnNoop && refund > 0) {
      this.pushNotification(`Hapus Pipa Bawah Tanah: +$${refund} (refund 50%)`, 'success');
    }
    return true;
  }

  public canPlaceToolAt(tool: BuildTool, x: number, z: number): { valid: boolean; cost: number; reason?: string } {
    const tile = this.getTile(x, z);
    if (!tile) return { valid: false, cost: 0, reason: 'Di luar batas kota' };

    if (tool === 'inspect') return { valid: true, cost: 0 };

    if (tool === 'traffic_control') {
      if (this.isIntersectionTile(x, z)) {
        return { valid: true, cost: 0 };
      }
      return { valid: false, cost: 0, reason: 'Ketuk persimpangan 3 atau 4 arah untuk mengatur lalu lintas.' };
    }

    if (tool === 'water_pipe') {
      const cost = tile.hasPipe ? 0 : TOOL_SPECS.water_pipe.cost;
      if (this.money < cost) {
        return { valid: false, cost, reason: 'Dana tidak cukup' };
      }
      return { valid: true, cost };
    }

    if (tool === 'bulldoze') {
      if (tile.type === 'empty' || tile.type === 'river') {
        return { valid: false, cost: 0 };
      }
      return {
        valid: true,
        cost: 0,
      };
    }

    if (isRoadBuildTool(tool)) {
      const baseCost = TOOL_SPECS[tool].cost;
      const bridgeCost = getBridgeCostForTool(tool);
      const targetTier = getToolRoadTier(tool);

      if (isDrivable(tile.type)) {
        const existingTier = getRoadTier(tile.type, tile.level);
        if (tile.type !== 'interchange' && targetTier > existingTier) {
          const prevCost =
            tile.type === 'bridge'
              ? tile.level === 2
                ? AVENUE_BRIDGE_COST
                : BRIDGE_COST
              : tile.type === 'road_avenue'
                ? TOOL_SPECS.road_avenue.cost
                : TOOL_SPECS.road.cost;
          const diff = Math.max(0, (tile.type === 'bridge' ? bridgeCost : baseCost) - prevCost);
          return {
            valid: this.money >= diff,
            cost: diff,
            reason: this.money < diff ? 'Dana tidak cukup' : undefined,
          };
        }
        return { valid: true, cost: 0 };
      }
      if (tile.isRiverBed && tile.type === 'river') {
        return {
          valid: this.money >= bridgeCost,
          cost: bridgeCost,
          reason: this.money < bridgeCost ? 'Dana jembatan tidak cukup' : undefined,
        };
      }
      if (tile.type === 'empty') {
        return {
          valid: this.money >= baseCost,
          cost: baseCost,
          reason: this.money < baseCost ? 'Dana tidak cukup' : undefined,
        };
      }
      return { valid: false, cost: 0, reason: 'Lahan terhalang bangunan' };
    }

    // River Water Pump & Sewage Drain Pipe: strictly riverbank placement (land tile touching river)
    if (tool === 'water_pump' || tool === 'sewage_drain') {
      const spec = TOOL_SPECS[tool];
      if (tile.isRiverBed || tile.type !== 'empty') {
        return {
          valid: false,
          cost: spec.cost,
          reason: tile.isRiverBed ? 'Letakkan di tepi daratan pinggir sungai' : 'Lahan sudah terisi',
        };
      }
      if (!this.isAdjacentToRiver(x, z)) {
        return { valid: false, cost: spec.cost, reason: 'Harus dibangun di tepi sungai' };
      }
      if (this.money < spec.cost) {
        return { valid: false, cost: spec.cost, reason: 'Dana tidak cukup' };
      }
      return { valid: true, cost: spec.cost };
    }

    // Multi-tile Facilities (2x2 & 3x3): IPAL, TPA, Daur Ulang, PLTSa, Alun-Alun, Kolam Renang, Museum, Stadion
    const footprint = getToolFootprint(tool);
    if (footprint > 1) {
      const spec = TOOL_SPECS[tool];
      for (let dz = 0; dz < footprint; dz++) {
        for (let dx = 0; dx < footprint; dx++) {
          const c = this.getTile(x + dx, z + dz);
          if (!c) {
            return { valid: false, cost: spec.cost, reason: 'Di luar batas kota' };
          }
          if (c.isRiverBed) {
            return { valid: false, cost: spec.cost, reason: `${spec.shortLabel} tidak bisa di atas sungai` };
          }
          if (c.type !== 'empty') {
            return { valid: false, cost: spec.cost, reason: `Butuh lahan kosong ${footprint}×${footprint} petak` };
          }
        }
      }
      if (this.money < spec.cost) {
        return { valid: false, cost: spec.cost, reason: 'Dana tidak cukup' };
      }
      return { valid: true, cost: spec.cost };
    }

    // Harbors can be placed on river tiles or immediately adjacent to riverbanks
    if (tool === 'harbor' || tool === 'cargo_harbor') {
      const spec = TOOL_SPECS[tool];
      const nearRiver = tile.isRiverBed || this.isAdjacentToRiver(x, z);

      const canOccupy = tile.type === 'empty' || tile.type === 'river';
      if (!canOccupy) {
        return { valid: false, cost: 0, reason: 'Lahan sudah terisi' };
      }
      if (!nearRiver) {
        return { valid: false, cost: spec.cost, reason: 'Harus dibangun di tepi sungai' };
      }
      if (this.money < spec.cost) {
        return { valid: false, cost: spec.cost, reason: 'Dana tidak cukup' };
      }
      return { valid: true, cost: spec.cost };
    }

    // All other zones & buildings require empty non-river land
    if (tile.isRiverBed || tile.type !== 'empty') {
      return { valid: false, cost: 0, reason: tile.isRiverBed ? 'Tidak bisa dibangun di sungai' : 'Lahan sudah terisi' };
    }

    const spec = TOOL_SPECS[tool];
    if (this.money < spec.cost) {
      return { valid: false, cost: spec.cost, reason: 'Dana tidak cukup' };
    }

    return { valid: true, cost: spec.cost };
  }

  public buildRoadLine(start: GridCoord, end: GridCoord, roadTool: RoadBuildTool = 'road'): boolean {
    const preview = this.computeStraightRoadPath(start, end, roadTool);
    if (!preview.allValid) {
      if (preview.totalCost > this.money) {
        this.pushNotification('Dana kota tidak mencukupi untuk membangun jalan!', 'warning', 'no_money');
      }
      cityAudio.playError();
      return false;
    }

    const targetTier = getToolRoadTier(roadTool);
    let placedAny = false;
    for (const seg of preview.tiles) {
      const tile = this.getTile(seg.x, seg.z);
      if (!tile) continue;
      if (tile.type === 'empty' || tile.type === 'river') {
        tile.type = seg.isBridge ? 'bridge' : roadTool;
        tile.hasTree = false;
        tile.constructionProgress = 1;
        tile.level = seg.isBridge ? targetTier : 1;
        placedAny = true;
      } else if (seg.isUpgrade && tile.type !== 'interchange') {
        if (tile.type === 'bridge') {
          tile.level = targetTier;
        } else {
          tile.type = roadTool;
          tile.level = 1;
        }
        placedAny = true;
      }
    }

    if (placedAny) {
      this.money -= preview.totalCost;
      cityAudio.playPlace('road');
      this.recalculateCityMetrics(true);
      this.saveToStorage();
      this.onGridChanged?.();
    }
    return placedAny;
  }

  /** Paint multiple zone tiles at once (drag-to-paint zone brush) */
  public applyZoneBrush(
    tool: ZoneBuildTool,
    coords: GridCoord[],
    silentOnNoop = true,
  ): { painted: number; totalCost: number; outOfMoney: boolean } {
    const spec = TOOL_SPECS[tool];
    const targetType: TileType =
      tool === 'zone_residential'
        ? 'residential'
        : tool === 'zone_commercial'
          ? 'commercial'
          : 'industrial';

    let painted = 0;
    let totalCost = 0;
    let outOfMoney = false;
    let anyAdjacentRoad = false;
    const seen = new Set<string>();

    for (const c of coords) {
      const key = `${c.x},${c.z}`;
      if (seen.has(key)) continue;
      seen.add(key);

      const tile = this.getTile(c.x, c.z);
      if (!tile || tile.isRiverBed || tile.type !== 'empty') continue;

      if (this.money < spec.cost) {
        outOfMoney = true;
        break;
      }

      tile.type = targetType;
      tile.hasTree = false;
      tile.level = 1;
      tile.constructionProgress = 0;
      tile.residents = 0;
      tile.jobs = 0;
      this.money -= spec.cost;
      totalCost += spec.cost;
      painted++;
      if (!anyAdjacentRoad && this.hasAdjacentRoad(c.x, c.z)) {
        anyAdjacentRoad = true;
      }
    }

    if (painted > 0) {
      cityAudio.playPlace('zone');
      if (!silentOnNoop && !anyAdjacentRoad) {
        this.pushNotification(
          'Hubungkan zona dengan jalan agar bangunan dapat tumbuh.',
          'info',
          'zone_need_road',
        );
      }
      this.recalculateCityMetrics(true);
      this.onGridChanged?.();
    } else if (outOfMoney && !silentOnNoop) {
      this.pushNotification('Kas kota tidak mencukupi!', 'warning', 'no_money');
      cityAudio.playError();
    }

    return { painted, totalCost, outOfMoney };
  }

  public applyToolAt(tool: BuildTool, x: number, z: number, silentOnNoop = false): boolean {
    const check = this.canPlaceToolAt(tool, x, z);
    const tile = this.getTile(x, z);
    if (!tile) return false;

    if (!check.valid) {
      if (!silentOnNoop) {
        if (check.reason === 'Dana tidak cukup') {
          this.pushNotification('Kas kota tidak mencukupi!', 'warning', 'no_money');
        } else if (check.reason === 'Gerbang jalan tol utama tidak dapat dihapus') {
          this.pushNotification('Gerbang jalan tol antar kota tidak bisa dihancurkan.', 'info', 'highway_lock');
        } else if (check.reason === 'Harus dibangun di tepi sungai') {
          this.pushNotification(
            tool === 'sewage_drain'
              ? 'Saluran Limbah Sungai hanya bisa ditempatkan di tepi sungai.'
              : tool === 'water_pump'
                ? 'Pompa Air Sungai harus ditempatkan di tepi sungai.'
                : 'Pelabuhan harus ditempatkan di tepi atau atas sungai.',
            'info',
            'need_river',
          );
        } else if (check.reason) {
          this.pushNotification(check.reason, 'info', 'place_invalid');
        }
        cityAudio.playError();
      }
      return false;
    }

    if (tool === 'traffic_control') {
      return this.cycleIntersectionControl(x, z) !== null;
    }

    if (tool === 'water_pipe') {
      if (tile.hasPipe) return false;
      tile.hasPipe = true;
      this.money -= check.cost;
      cityAudio.playPlace('road');
      this.recalculateCityMetrics(false);
      this.saveToStorage();
      this.onGridChanged?.();
      return true;
    }

    if (tool === 'bulldoze') {
      // Handle 2x2 & 3x3 multi-tile facility demolition cleanly via anchor tile
      if (isMultiTileBuilding(tile.type) || isMultiTilePart(tile.type)) {
        const anchor = this.resolveAnchorTile(x, z) ?? tile;
        const ax = anchor.x;
        const az = anchor.z;
        const size = getBuildingFootprint(anchor.type);
        const anchorLabel = getTileLabel(anchor.type, anchor.level);
        const refund = getBulldozeRefund(anchor);
        const prevElev = anchor.elevation;
        for (let dz = 0; dz < size; dz++) {
          for (let dx = 0; dx < size; dx++) {
            const ct = this.getTile(ax + dx, az + dz);
            if (!ct) continue;
            ct.type = ct.isRiverBed ? 'river' : 'empty';
            ct.level = 1;
            ct.constructionProgress = 0;
            ct.residents = 0;
            ct.jobs = 0;
            ct.visitors = 0;
            ct.hasRoadAccess = false;
            ct.traffic = 0;
            ct.garbage = 0;
            ct.garbageWarning = false;
            ct.landfillFill = 0;
            ct.landfillEmptying = false;
            ct.parentX = undefined;
            ct.parentZ = undefined;
          }
        }
        this.money += refund;
        cityAudio.playBulldoze();
        this.recalculateCityMetrics(true);
        this.saveToStorage();
        this.onGridChanged?.();
        this.onBulldozed?.({
          x: ax,
          z: az,
          elevation: prevElev,
          isBridge: false,
          refund,
          label: anchorLabel,
        });
        if (!silentOnNoop && refund > 0) {
          this.pushNotification(`Buldoser ${anchorLabel}: +$${refund} (pengembalian 50%)`, 'success');
        }
        return true;
      }

      const refund = getBulldozeRefund(tile);
      const demolishedLabel = getTileLabel(tile.type, tile.level);
      const wasBridge = tile.type === 'bridge';
      const prevElev = tile.elevation;

      tile.type = tile.isRiverBed ? 'river' : 'empty';
      tile.level = 1;
      tile.constructionProgress = 0;
      tile.residents = 0;
      tile.jobs = 0;
      tile.traffic = 0;
      tile.parentX = undefined;
      tile.parentZ = undefined;
      this.money += refund;
      cityAudio.playBulldoze();
      this.recalculateCityMetrics(true);
      this.saveToStorage();
      this.onGridChanged?.();
      this.onBulldozed?.({
        x,
        z,
        elevation: prevElev,
        isBridge: wasBridge,
        refund,
        label: demolishedLabel,
      });
      if (!silentOnNoop && refund > 0) {
        this.pushNotification(
          `Buldoser ${demolishedLabel}: +$${refund} (pengembalian 50%)`,
          'success',
        );
      }
      return true;
    }

    if (isRoadBuildTool(tool)) {
      const targetTier = getToolRoadTier(tool);
      const existingTier = getRoadTier(tile.type, tile.level);
      if (tile.type === 'empty' || tile.type === 'river') {
        tile.type = tile.isRiverBed ? 'bridge' : tool;
        tile.hasTree = false;
        tile.constructionProgress = 1;
        tile.level = tile.isRiverBed ? targetTier : 1;
        this.money -= check.cost;
        cityAudio.playPlace('road');
        this.recalculateCityMetrics(true);
        this.saveToStorage();
        this.onGridChanged?.();
        return true;
      }
      if (isDrivable(tile.type) && tile.type !== 'interchange' && targetTier > existingTier) {
        if (tile.type === 'bridge') {
          tile.level = targetTier;
        } else {
          tile.type = tool;
          tile.level = 1;
        }
        this.money -= check.cost;
        cityAudio.playPlace('road');
        this.recalculateCityMetrics(true);
        this.saveToStorage();
        this.onGridChanged?.();
        return true;
      }
      return false;
    }

    if (tool === 'zone_residential' || tool === 'zone_commercial' || tool === 'zone_industrial') {
      const targetType: TileType =
        tool === 'zone_residential'
          ? 'residential'
          : tool === 'zone_commercial'
            ? 'commercial'
            : 'industrial';
      tile.type = targetType;
      tile.hasTree = false;
      tile.level = 1;
      tile.constructionProgress = 0; // Starts as zoned lot; develops automatically near roads
      tile.residents = 0;
      tile.jobs = 0;
      this.money -= check.cost;
      cityAudio.playPlace('zone');
      if (!this.hasAdjacentRoad(x, z)) {
        this.pushNotification('Hubungkan zona dengan jalan agar bangunan dapat tumbuh.', 'info', 'zone_need_road');
      }
      this.recalculateCityMetrics(true);
      this.saveToStorage();
      this.onGridChanged?.();
      return true;
    }

    // Multi-tile Facilities (2x2 & 3x3): IPAL, TPA, Daur Ulang, PLTSa, Alun-Alun, Kolam Renang, Museum, Stadion
    const placeFootprint = getToolFootprint(tool);
    if (placeFootprint > 1) {
      const partType = getMultiTilePartType(tool as TileType);
      tile.type = tool as TileType;
      tile.hasTree = false;
      tile.level = 1;
      tile.constructionProgress = 1;
      tile.landfillFill = 0;
      tile.landfillEmptying = false;
      tile.garbage = 0;
      tile.garbageWarning = false;
      if (tool === 'sewage_treatment') {
        tile.hasPipe = true;
      }
      tile.parentX = undefined;
      tile.parentZ = undefined;
      for (let dz = 0; dz < placeFootprint; dz++) {
        for (let dx = 0; dx < placeFootprint; dx++) {
          if (dx === 0 && dz === 0) continue;
          const pt = this.getTile(x + dx, z + dz);
          if (!pt) continue;
          pt.type = partType;
          pt.hasTree = false;
          pt.level = 1;
          pt.constructionProgress = 1;
          pt.landfillFill = 0;
          pt.landfillEmptying = false;
          if (tool === 'sewage_treatment') {
            pt.hasPipe = true;
          }
          pt.parentX = x;
          pt.parentZ = z;
        }
      }
      this.money -= check.cost;
      cityAudio.playPlace(isRecreationFacility(tool as TileType) ? 'park' : 'building');
      if (isGarbageFacility(tool as TileType) && this.getFootprintAdjacentRoads(x, z, placeFootprint).length === 0) {
        this.pushNotification(
          `Hubungkan ${TOOL_SPECS[tool].shortLabel} ke jalan raya agar Truk Sampah 3D dapat beroperasi!`,
          'info',
          'garbage_need_road',
        );
      } else if (
        isRecreationFacility(tool as TileType) &&
        this.getFootprintAdjacentRoads(x, z, placeFootprint).length === 0
      ) {
        this.pushNotification(
          `Hubungkan ${TOOL_SPECS[tool].shortLabel} ke jalan, listrik, dan pipa air agar pengunjung & bonus optimal!`,
          'info',
          'rec_need_road',
        );
      }
      this.recalculateCityMetrics(true);
      this.saveToStorage();
      this.onGridChanged?.();
      return true;
    }

    // Civic, Utility, Park buildings
    tile.type = tool as TileType;
    tile.hasTree = false;
    tile.level = 1;
    tile.constructionProgress = 1;
    if (tool === 'water_tower' || tool === 'water_pump' || tool === 'sewage_drain') {
      tile.hasPipe = true;
    }
    this.money -= check.cost;
    cityAudio.playPlace(tool === 'park' ? 'park' : 'building');
    this.recalculateCityMetrics(true);
    this.saveToStorage();
    this.onGridChanged?.();
    return true;
  }

  public setTaxRates(taxes: Partial<TaxRates>): void {
    const prevHigh =
      this.taxes.residential > 13 || this.taxes.commercial > 13 || this.taxes.industrial > 13;

    if (taxes.residential !== undefined) {
      this.taxes.residential = Math.max(5, Math.min(20, Math.round(taxes.residential)));
    }
    if (taxes.commercial !== undefined) {
      this.taxes.commercial = Math.max(5, Math.min(20, Math.round(taxes.commercial)));
    }
    if (taxes.industrial !== undefined) {
      this.taxes.industrial = Math.max(5, Math.min(20, Math.round(taxes.industrial)));
    }
    this.recalculateCityMetrics(false);
    this.saveToStorage();

    const nowHigh =
      this.taxes.residential > 13 || this.taxes.commercial > 13 || this.taxes.industrial > 13;
    if (nowHigh && !prevHigh) {
      this.pushNotification(
        'Pajak di atas 13%! Kebahagiaan warga turun dan ikon peringatan muncul di atas gedung.',
        'warning',
        'high_tax_instant',
      );
    }
  }

  public setCityName(name: string): void {
    const trimmed = name.trim().slice(0, 26);
    if (trimmed) {
      this.cityName = trimmed;
      this.stats.cityName = trimmed;
      this.saveToStorage();
    }
  }

  /** Advance simulation by dt seconds scaled by speed (0, 1, 2, 3) */
  public update(dt: number, speed: number): boolean {
    if (speed <= 0) return false;
    const scaledDt = dt * speed;

    // Day/night progression: 1 full 24h cycle = 96 seconds at 1x speed (smooth & observable)
    const hoursPerSec = 24 / 96;
    const prevHour = this.timeOfDay;
    this.timeOfDay = (this.timeOfDay + scaledDt * hoursPerSec) % 24;
    if (this.matchDayActive) {
      this.matchDayRemainingHours -= scaledDt * hoursPerSec;
      if (this.matchDayRemainingHours <= 0) {
        this.matchDayActive = false;
        this.matchDayRemainingHours = 0;
      }
    }
    if (this.timeOfDay < prevHour) {
      this.advanceCalendarDay();
      // Collect daily net income at midnight
      this.money += this.stats.netIncomePerDay;
      this.recalculateCityMetrics(false);
      this.saveToStorage();
    }

    // Also stream fractional income smoothly every ~4s of game time so treasury feels alive
    this.dayProgressAccumulator += scaledDt;
    let changed = false;

    this.simAccumulator += scaledDt;
    if (this.simAccumulator >= 0.65) {
      this.simAccumulator = 0;
      const structureChanged = this.tickDevelopment();
      this.recalculateCityMetrics(false);
      this.checkAdvisorAlerts();
      if (structureChanged) {
        changed = true;
        this.onGridChanged?.();
      }
    }

    // Auto-save every 15 seconds
    this.autoSaveTimer += dt;
    if (this.autoSaveTimer >= 15) {
      this.autoSaveTimer = 0;
      this.saveToStorage();
    }

    this.stats.timeOfDay = this.timeOfDay;
    this.stats.day = this.day;
    this.stats.matchDayActive = this.matchDayActive;
    this.stats.calendar = this.buildCalendarWeatherState();
    this.stats.money = Math.round(this.money);
    return changed;
  }

  private tickDevelopment(): boolean {
    let visualChanged = false;
    let levelUpPlayed = false;
    const hasWasteProcessor =
      this.countTileType('recycling_center') > 0 || this.countTileType('waste_to_energy') > 0;

    for (let z = 0; z < GRID_SIZE; z++) {
      for (let x = 0; x < GRID_SIZE; x++) {
        const tile = this.grid[z][x];

        // Process active TPA emptying into Pusat Daur Ulang / PLTSa
        if (tile.type === 'landfill' && tile.landfillEmptying) {
          if (!hasWasteProcessor) {
            tile.landfillEmptying = false;
          } else if (tile.landfillFill > 0) {
            tile.landfillFill = Math.max(0, Number((tile.landfillFill - 2.6).toFixed(2)));
            if (tile.landfillFill <= 0) {
              tile.landfillFill = 0;
              tile.landfillEmptying = false;
              this.pushNotification(
                'TPA telah selesai dikosongkan dan siap menampung sampah kembali!',
                'success',
                'landfill_emptied',
              );
            }
          } else {
            tile.landfillEmptying = false;
          }
          continue;
        }

        if (!isZoneTile(tile.type)) continue;

        const adjacentRoad = this.hasAdjacentRoad(x, z);

        // Progress active construction (tower crane -> rising concrete core -> completed building)
        if (tile.constructionProgress > 0 && tile.constructionProgress < 1) {
          const prevProg = tile.constructionProgress;
          // ~4.6–5.0 seconds at 1x speed (0.65s tick * 7-8 ticks)
          tile.constructionProgress = Math.min(1, prevProg + 0.13);
          const crossedStage =
            (prevProg < 0.38 && tile.constructionProgress >= 0.38) ||
            (prevProg < 0.7 && tile.constructionProgress >= 0.7);
          if (crossedStage) {
            visualChanged = true;
          }
          if (tile.constructionProgress >= 1) {
            tile.constructionProgress = 1;
            visualChanged = true;
            if (tile.level >= 2) {
              this.onLevelUp?.({
                x,
                z,
                elevation: tile.elevation,
                level: tile.level as 2 | 3,
                type: tile.type,
                phase: 'complete',
              });
            }
          }
          continue;
        }

        // Start construction on empty zoned lots if adjacent to road and demand > 25
        if (tile.constructionProgress === 0 && adjacentRoad) {
          const demand =
            tile.type === 'residential'
              ? this.rci.residential
              : tile.type === 'commercial'
                ? this.rci.commercial
                : this.rci.industrial;

          // Higher chance when powered & watered; Perpustakaan & Museum accelerates Commercial growth
          const nearMuseum =
            tile.type === 'commercial' &&
            this.museumBoostSources.some((m) => Math.hypot(x - m.x, z - m.z) <= m.radius);
          const utilityBoost =
            (tile.powered ? 0.15 : 0.04) + (tile.watered ? 0.13 : 0.03) + (nearMuseum ? 0.08 : 0);
          const demandFactor = Math.max(0, (demand - 25) / 75);
          if (demandFactor > 0 && Math.random() < demandFactor * utilityBoost) {
            tile.constructionProgress = 0.08;
            visualChanged = true;
          }
          continue;
        }

        // Gradual garbage generation on built buildings (higher levels generate more waste)
        if (tile.constructionProgress >= 1) {
          const genRate =
            tile.level === 3 ? 1.55 : tile.level === 2 ? 1.05 : 0.6;
          tile.garbage = Math.min(100, tile.garbage + genRate);
          tile.garbageWarning = tile.garbage > 80;
        }

        // Level-Up logic (Level 1 -> 2 -> 3): requires Listrik + Air + Limbah + Sampah Terkelola + Taman/Sekolah
        if (tile.constructionProgress >= 1 && tile.level < 3 && adjacentRoad && tile.garbage <= 80) {
          const nearPlaza =
            (tile.type === 'residential' || tile.type === 'commercial') &&
            this.plazaBoostSources.some((p) => Math.hypot(x - p.x, z - p.z) <= p.radius);
          const nearMuseum =
            tile.type === 'commercial' &&
            this.museumBoostSources.some((m) => Math.hypot(x - m.x, z - m.z) <= m.radius);

          const canLv2 =
            tile.level === 1 &&
            tile.powered &&
            tile.watered &&
            tile.sewageConnected &&
            (tile.hasParkAccess || tile.hasSchoolAccess) &&
            this.stats.happiness >= 55;

          const canLv3 =
            tile.level === 2 &&
            tile.powered &&
            tile.watered &&
            tile.sewageConnected &&
            tile.hasParkAccess &&
            tile.hasSchoolAccess &&
            tile.landValue >= (tile.type === 'industrial' ? 40 : 54) &&
            this.stats.happiness >= 65;

          let upgradeChance = tile.level === 1 ? 0.075 : 0.055;
          if (nearPlaza) upgradeChance *= 1.85; // Alun-Alun strongly accelerates Res/Com Lv 2 & Lv 3!
          if (nearMuseum) upgradeChance *= 1.65; // Perpustakaan & Museum accelerates Commercial/Office!
          if ((canLv2 || canLv3) && Math.random() < upgradeChance) {
            tile.level = (tile.level + 1) as 2 | 3;
            tile.constructionProgress = 0.14; // Animated yellow tower crane upgrade phase (~4.5s)
            visualChanged = true;
            this.onLevelUp?.({
              x,
              z,
              elevation: tile.elevation,
              level: tile.level,
              type: tile.type,
              phase: 'start',
            });
            if (!levelUpPlayed) {
              levelUpPlayed = true;
              cityAudio.playLevelUp();
              const zoneLabel =
                tile.type === 'residential'
                  ? 'Perumahan'
                  : tile.type === 'commercial'
                    ? 'Komersial'
                    : 'Industri';
              this.pushNotification(
                `${zoneLabel} naik ke Level ${tile.level}! Gedung lebih tinggi & pajak lebih besar.`,
                'success',
                `levelup_${tile.level}`,
              );
            }
          }
        }
      }
    }

    return visualChanged;
  }

  public recalculateCityMetrics(resetTraffic: boolean): void {
    // 1. Collect utility sources, services, waste facilities, pollution emitters
    let powerSupply = 0;
    let waterSupply = 0;
    let sewageSupply = 0;
    let pipeCount = 0;
    let garbageCapacity = 0;
    let landfillCount = 0;
    let landfillFillSum = 0;
    let recyclingIncome = 0;
    let recreationIncome = 0;
    let stadiumCount = 0;
    const powerSeeds: GridCoord[] = [];
    const waterSources: Array<{ x: number; z: number; type: TileType }> = [];
    const sewageDrains: GridCoord[] = [];
    const ipalAnchors: GridCoord[] = [];
    const recreationAnchors: Array<{ tile: TileData; size: 1 | 2 | 3 }> = [];
    const services: Array<{ x: number; z: number; radius: number; boost: number }> = [];
    const parkSources: Array<{ x: number; z: number; radius: number }> = [];
    const schoolSources: Array<{ x: number; z: number; radius: number }> = [];
    const policeSources: Array<{ x: number; z: number; radius: number }> = [];
    const fireSources: Array<{ x: number; z: number; radius: number }> = [];
    const hospitalSources: Array<{ x: number; z: number; radius: number }> = [];
    const polluters: Array<{ x: number; z: number; radius: number; strength: number }> = [];
    const transitHubs: Array<{ x: number; z: number; radius: number; relief: number }> = [];
    this.plazaBoostSources = [];
    this.museumBoostSources = [];
    let tourismBonusIncome = 0;
    let cargoExportBonus = 0;
    let monumentHappinessBonus = 0;

    for (let z = 0; z < GRID_SIZE; z++) {
      for (let x = 0; x < GRID_SIZE; x++) {
        const t = this.grid[z][x];
        t.powered = false;
        t.watered = false;
        t.pipeCovered = false;
        t.sewageConnected = false;
        t.waterWarning = false;
        t.visitors = 0;
        t.hasRoadAccess = false;
        t.garbageWarning = isZoneTile(t.type) && t.constructionProgress >= 1 && t.garbage > 80;
        t.hasParkAccess = false;
        t.hasSchoolAccess = false;
        t.hasPoliceAccess = false;
        t.hasFireAccess = false;
        t.hasHospitalAccess = false;
        t.highTaxWarning = false;
        t.taxPerDay = 0;
        t.pollution = 0;
        if (resetTraffic && !isDrivable(t.type)) t.traffic = 0;
        if (t.hasPipe) pipeCount++;

        if (t.type === 'power_wind') {
          powerSupply += TOOL_SPECS.power_wind.powerOutput ?? 35;
          powerSeeds.push({ x, z });
        } else if (t.type === 'power_solar') {
          // Solar plant output drops 30% during Rain/Overcast/Storm weather
          powerSupply += Math.round((TOOL_SPECS.power_solar.powerOutput ?? 75) * this.getSolarEfficiency());
          powerSeeds.push({ x, z });
        } else if (t.type === 'power_coal') {
          powerSupply += TOOL_SPECS.power_coal.powerOutput ?? 150;
          powerSeeds.push({ x, z });
          polluters.push({ x, z, radius: 7, strength: 85 });
        } else if (t.type === 'water_tower') {
          waterSupply += TOOL_SPECS.water_tower.waterOutput ?? 90;
          waterSources.push({ x, z, type: t.type });
        } else if (t.type === 'water_pump') {
          waterSupply += TOOL_SPECS.water_pump.waterOutput ?? 150;
          waterSources.push({ x, z, type: t.type });
        } else if (t.type === 'sewage_drain') {
          sewageSupply += TOOL_SPECS.sewage_drain.sewageOutput ?? 120;
          sewageDrains.push({ x, z });
          polluters.push({ x, z, radius: 4.5, strength: 30 });
        } else if (t.type === 'sewage_treatment') {
          ipalAnchors.push({ x, z });
          polluters.push({ x, z, radius: 2.2, strength: 4 });
        } else if (t.type === 'landfill') {
          landfillCount++;
          landfillFillSum += t.landfillFill;
          if (t.landfillFill < 100 && !t.landfillEmptying) {
            garbageCapacity += TOOL_SPECS.landfill.garbageOutput ?? 80;
          }
          // Heavy ground pollution & strong negative land value impact around TPA
          polluters.push({ x: x + 0.5, z: z + 0.5, radius: 6.5, strength: 72 });
          services.push({ x: x + 0.5, z: z + 0.5, radius: 6.5, boost: -22 });
        } else if (t.type === 'recycling_center') {
          garbageCapacity += TOOL_SPECS.recycling_center.garbageOutput ?? 110;
          recyclingIncome += 75;
          polluters.push({ x: x + 0.5, z: z + 0.5, radius: 2.5, strength: 5 });
        } else if (t.type === 'waste_to_energy') {
          garbageCapacity += TOOL_SPECS.waste_to_energy.garbageOutput ?? 240;
          powerSupply += TOOL_SPECS.waste_to_energy.powerOutput ?? 65;
          powerSeeds.push({ x, z }, { x: x + 1, z }, { x, z: z + 1 }, { x: x + 1, z: z + 1 });
          polluters.push({ x: x + 0.5, z: z + 0.5, radius: 5.5, strength: 42 });
        } else if (t.type === 'hospital') {
          services.push({ x, z, radius: 9, boost: 22 });
          hospitalSources.push({ x, z, radius: TOOL_SPECS.hospital.serviceRadius ?? 9 });
        } else if (t.type === 'police') {
          services.push({ x, z, radius: 8, boost: 18 });
          policeSources.push({ x, z, radius: TOOL_SPECS.police.serviceRadius ?? 8 });
        } else if (t.type === 'fire') {
          services.push({ x, z, radius: 8, boost: 16 });
          fireSources.push({ x, z, radius: TOOL_SPECS.fire.serviceRadius ?? 8 });
        } else if (t.type === 'school') {
          services.push({ x, z, radius: 9, boost: 22 });
          schoolSources.push({ x, z, radius: 9 });
        } else if (isRecreationFacility(t.type)) {
          recreationAnchors.push({ tile: t, size: getBuildingFootprint(t.type) });
        } else if (t.type === 'tree_grove') {
          services.push({ x, z, radius: 4, boost: 8 });
          parkSources.push({ x, z, radius: 4 });
          polluters.push({ x, z, radius: 3, strength: -14 });
        } else if (t.type === 'street_prop') {
          services.push({ x, z, radius: 4, boost: 10 });
          parkSources.push({ x, z, radius: 4 });
        } else if (t.type === 'interchange') {
          transitHubs.push({ x, z, radius: 6, relief: 26 });
        } else if (t.type === 'bus_depot') {
          services.push({ x, z, radius: 9, boost: 12 });
          transitHubs.push({ x, z, radius: 10, relief: 24 });
        } else if (t.type === 'metro_entrance') {
          services.push({ x, z, radius: 9, boost: 20 });
          transitHubs.push({ x, z, radius: 9, relief: 35 });
        } else if (t.type === 'train_station') {
          services.push({ x, z, radius: 11, boost: 24 });
          transitHubs.push({ x, z, radius: 11, relief: 32 });
          tourismBonusIncome += 85;
        } else if (t.type === 'cargo_center') {
          transitHubs.push({ x, z, radius: 8, relief: 18 });
          polluters.push({ x, z, radius: 4, strength: 18 });
          cargoExportBonus += 130;
        } else if (t.type === 'harbor') {
          services.push({ x, z, radius: 12, boost: 26 });
          parkSources.push({ x, z, radius: 10 });
          tourismBonusIncome += 140;
          monumentHappinessBonus += 4;
        } else if (t.type === 'cargo_harbor') {
          polluters.push({ x, z, radius: 4.5, strength: 22 });
          cargoExportBonus += 180;
        } else if (t.type === 'airport') {
          services.push({ x, z, radius: 16, boost: 34 });
          tourismBonusIncome += 280;
          monumentHappinessBonus += 8;
        } else if (t.type === 'space_elevator') {
          services.push({ x, z, radius: 26, boost: 45 });
          parkSources.push({ x, z, radius: 24 });
          schoolSources.push({ x, z, radius: 24 });
          tourismBonusIncome += 460;
          monumentHappinessBonus += 14;
        } else if (t.type === 'industrial' && t.constructionProgress >= 1) {
          polluters.push({ x, z, radius: 4.5, strength: 22 + t.level * 12 });
        }
      }
    }

    this.sewageDrainCoords = sewageDrains;

    // 2. Propagate Power FIRST so 2x2 IPAL Eco Treatment Plants know if they have electricity
    this.propagateUtility(powerSeeds, 7, 'powered');

    const activeSewageSeeds: Array<{ cells: GridCoord[] }> = [];
    for (const d of sewageDrains) {
      activeSewageSeeds.push({ cells: [d] });
    }
    for (const a of ipalAnchors) {
      const cells: GridCoord[] = [
        { x: a.x, z: a.z },
        { x: a.x + 1, z: a.z },
        { x: a.x, z: a.z + 1 },
        { x: a.x + 1, z: a.z + 1 },
      ];
      const ipalPowered = cells.some((c) => Boolean(this.getTile(c.x, c.z)?.powered));
      if (ipalPowered) {
        for (const c of cells) {
          const ct = this.getTile(c.x, c.z);
          if (ct) ct.powered = true;
        }
        sewageSupply += TOOL_SPECS.sewage_treatment.sewageOutput ?? 360;
        activeSewageSeeds.push({ cells });
      }
    }

    // 2b. Underground Pipe Network BFS (dual clean water + sewage, radius 2 tiles)
    this.propagatePipeNetwork(waterSources, activeSewageSeeds);

    // 2c. River Water Contamination Check (river flows downstream toward +Z)
    let waterContaminated = false;
    for (const ws of waterSources) {
      const nearRiver = ws.type === 'water_pump' || Math.abs(ws.x - getRiverCenterX(ws.z)) <= 3.5;
      if (!nearRiver) continue;
      for (const dr of sewageDrains) {
        const dz = ws.z - dr.z; // positive = water intake is downstream of sewage drain
        const dist = Math.hypot(ws.x - dr.x, ws.z - dr.z);
        if ((dz >= -2 && dz <= 24) || dist <= 5.2) {
          waterContaminated = true;
          break;
        }
      }
      if (waterContaminated) break;
    }

    // 2d. Evaluate all 5 Recreation & Public Civic Facilities (require road + power + clean water for 100% boost)
    const isDrySeason = getSeasonForMonth(this.month) === 'dry';
    const popFactor = Math.min(2.2, 0.55 + Math.max(40, this.stats.population) / 450);
    let recreationPowerDemand = 0;
    let recreationWaterDemand = 0;

    for (const rec of recreationAnchors) {
      const t = rec.tile;
      const size = rec.size;
      const cells: TileData[] = [];
      for (let dz = 0; dz < size; dz++) {
        for (let dx = 0; dx < size; dx++) {
          const ct = this.getTile(t.x + dx, t.z + dz);
          if (ct) cells.push(ct);
        }
      }
      const hasRoad = this.getFootprintAdjacentRoads(t.x, t.z, size).length > 0;
      const hasPower = cells.some((c) => c.powered);
      const hasWater = cells.some((c) => c.watered);
      t.hasRoadAccess = hasRoad;
      t.powered = hasPower;
      t.watered = hasWater;
      for (const c of cells) {
        c.hasRoadAccess = hasRoad;
        if (hasPower) c.powered = true;
        if (hasWater) c.watered = true;
      }

      const metCount = (hasRoad ? 1 : 0) + (hasPower ? 1 : 0) + (hasWater ? 1 : 0);
      const opScale = metCount === 3 ? 1.0 : metCount === 2 ? 0.45 : metCount === 1 ? 0.2 : 0.1;
      const cx = t.x + (size - 1) * 0.5;
      const cz = t.z + (size - 1) * 0.5;

      if (t.type === 'park') {
        const r = TOOL_SPECS.park.serviceRadius ?? 4;
        services.push({ x: cx, z: cz, radius: r, boost: 22 * opScale });
        if (opScale >= 0.45) parkSources.push({ x: cx, z: cz, radius: r });
        polluters.push({ x: cx, z: cz, radius: r + 0.5, strength: -25 * opScale });
        t.visitors = Math.round((28 + 26 * popFactor) * opScale);
        recreationPowerDemand += 1;
        recreationWaterDemand += 2;
      } else if (t.type === 'plaza_fountain') {
        const r = TOOL_SPECS.plaza_fountain.serviceRadius ?? 7;
        services.push({ x: cx, z: cz, radius: r, boost: 34 * opScale });
        if (opScale >= 0.45) {
          parkSources.push({ x: cx, z: cz, radius: r });
          this.plazaBoostSources.push({ x: cx, z: cz, radius: r });
        }
        monumentHappinessBonus += 4 * opScale;
        t.visitors = Math.round((95 + 85 * popFactor) * opScale);
        recreationPowerDemand += 6;
        recreationWaterDemand += 6;
      } else if (t.type === 'aquatic_center') {
        const r = TOOL_SPECS.aquatic_center.serviceRadius ?? 7;
        services.push({ x: cx, z: cz, radius: r, boost: 28 * opScale });
        if (opScale >= 0.45) {
          parkSources.push({ x: cx, z: cz, radius: r });
          hospitalSources.push({ x: cx, z: cz, radius: r });
        }
        monumentHappinessBonus += 5 * opScale;
        const seasonMult = isDrySeason ? 1.55 : 1.0;
        t.visitors = Math.round((110 + 95 * popFactor) * seasonMult * opScale);
        const dailyTickets = Math.round((isDrySeason ? 120 : 70) * opScale * (0.7 + 0.3 * popFactor));
        recreationIncome += dailyTickets;
        t.taxPerDay = dailyTickets;
        recreationPowerDemand += 8;
        recreationWaterDemand += isDrySeason ? 24 : 18;
      } else if (t.type === 'library_museum') {
        const r = TOOL_SPECS.library_museum.serviceRadius ?? 8;
        services.push({ x: cx, z: cz, radius: r, boost: 32 * opScale });
        if (opScale >= 0.45) {
          parkSources.push({ x: cx, z: cz, radius: r });
          schoolSources.push({ x: cx, z: cz, radius: r });
          this.museumBoostSources.push({ x: cx, z: cz, radius: r });
        }
        monumentHappinessBonus += 5 * opScale;
        t.visitors = Math.round((85 + 75 * popFactor) * opScale);
        recreationPowerDemand += 7;
        recreationWaterDemand += 5;
      } else if (t.type === 'stadium') {
        stadiumCount++;
        const r = TOOL_SPECS.stadium.serviceRadius ?? 14;
        services.push({ x: cx, z: cz, radius: r, boost: 46 * opScale });
        if (opScale >= 0.45) {
          parkSources.push({ x: cx, z: cz, radius: r });
        }
        monumentHappinessBonus += (this.matchDayActive ? 14 : 9) * opScale;
        t.visitors = Math.round(
          (this.matchDayActive ? 1600 + 1400 * popFactor : 260 + 220 * popFactor) * opScale,
        );
        const dailyTickets = Math.round((this.matchDayActive ? 220 : 60) * opScale);
        recreationIncome += dailyTickets;
        t.taxPerDay = dailyTickets;
        recreationPowerDemand += 18;
        recreationWaterDemand += 16;
      }
    }

    // 3. Calculate Land Value, Pollution, Service Coverage, Population, Jobs, Demand, Budget
    let population = 0;
    let commercialJobs = 0;
    let industrialJobs = 0;
    let taxResidentialSum = 0;
    let taxCommercialSum = 0;
    let taxIndustrialSum = 0;
    let powerDemand = recreationPowerDemand;
    let baseWaterDemand = recreationWaterDemand;
    let garbageProduced = 0;
    let garbageAlertCount = 0;
    let buildingCount = 0;
    let roadCount = 0;
    let totalPollution = 0;
    let residentialCount = 0;
    let poweredZones = 0;
    let wateredZones = 0;
    let sewageCoveredZones = 0;
    let policeCoveredZones = 0;
    let fireCoveredZones = 0;
    let hospitalCoveredZones = 0;
    let totalBuiltZones = 0;

    let upkeepRoads = 0;
    let upkeepUtilities = pipeCount * TOOL_SPECS.water_pipe.upkeep;
    let upkeepServices = 0;
    let upkeepParks = 0;

    for (let z = 0; z < GRID_SIZE; z++) {
      for (let x = 0; x < GRID_SIZE; x++) {
        const t = this.grid[z][x];

        // River proximity beauty bonus
        const riverDist = Math.abs(x - getRiverCenterX(z));
        const riverBonus = riverDist < 5 ? (5 - riverDist) * 4.5 : 0;

        let lv = 32 + riverBonus;
        let poll = 0;

        for (let i = 0; i < services.length; i++) {
          const s = services[i];
          const d = Math.hypot(x - s.x, z - s.z);
          if (d <= s.radius) {
            lv += s.boost * (1 - d / (s.radius + 1));
          }
        }

        for (let i = 0; i < parkSources.length; i++) {
          const ps = parkSources[i];
          if (Math.hypot(x - ps.x, z - ps.z) <= ps.radius) {
            t.hasParkAccess = true;
            break;
          }
        }

        for (let i = 0; i < schoolSources.length; i++) {
          const ss = schoolSources[i];
          if (Math.hypot(x - ss.x, z - ss.z) <= ss.radius) {
            t.hasSchoolAccess = true;
            break;
          }
        }

        for (let i = 0; i < policeSources.length; i++) {
          const pol = policeSources[i];
          if (Math.hypot(x - pol.x, z - pol.z) <= pol.radius) {
            t.hasPoliceAccess = true;
            break;
          }
        }

        for (let i = 0; i < fireSources.length; i++) {
          const fs = fireSources[i];
          if (Math.hypot(x - fs.x, z - fs.z) <= fs.radius) {
            t.hasFireAccess = true;
            break;
          }
        }

        for (let i = 0; i < hospitalSources.length; i++) {
          const hs = hospitalSources[i];
          if (Math.hypot(x - hs.x, z - hs.z) <= hs.radius) {
            t.hasHospitalAccess = true;
            break;
          }
        }

        for (let i = 0; i < polluters.length; i++) {
          const p = polluters[i];
          const d = Math.hypot(x - p.x, z - p.z);
          if (d <= p.radius) {
            poll += p.strength * (1 - d / (p.radius + 0.5));
          }
        }

        t.pollution = Math.max(0, Math.min(100, Math.round(poll)));
        t.landValue = Math.max(5, Math.min(100, Math.round(lv - t.pollution * 0.45)));

        // Population, Jobs, Utility Demand, Upkeep
        t.residents = 0;
        t.jobs = 0;

        if (t.type === 'road' || t.type === 'road_avenue' || t.type === 'bridge' || t.type === 'interchange') {
          roadCount++;
          upkeepRoads +=
            t.type === 'interchange'
              ? TOOL_SPECS.interchange.upkeep
              : t.type === 'road_avenue'
                ? TOOL_SPECS.road_avenue.upkeep
                : t.type === 'bridge'
                  ? t.level === 3
                    ? 8
                    : t.level === 2
                      ? 6
                      : 4
                  : TOOL_SPECS.road.upkeep;
        } else if (t.type === 'highway') {
          roadCount++;
          if (t.z !== HIGHWAY_Z) {
            upkeepRoads += TOOL_SPECS.highway.upkeep;
          }
        } else if (
          isPowerSource(t.type) ||
          isWaterSource(t.type) ||
          isSewageFacility(t.type)
        ) {
          buildingCount++;
          upkeepUtilities += TOOL_SPECS[t.type as BuildTool]?.upkeep ?? 20;
          if (t.type === 'sewage_treatment') {
            powerDemand += 14;
          } else if (t.type === 'water_pump') {
            powerDemand += 4;
          }
        } else if (t.type === 'landfill' || t.type === 'recycling_center') {
          buildingCount++;
          upkeepServices += TOOL_SPECS[t.type as BuildTool]?.upkeep ?? 25;
          if (t.type === 'recycling_center') {
            powerDemand += 6;
          }
        } else if (isMultiTilePart(t.type)) {
          // Part of multi-tile facility counted at anchor tile
        } else if (
          t.type === 'hospital' ||
          t.type === 'police' ||
          t.type === 'fire' ||
          t.type === 'school' ||
          t.type === 'bus_depot' ||
          t.type === 'metro_entrance' ||
          t.type === 'train_station' ||
          t.type === 'cargo_center' ||
          t.type === 'harbor' ||
          t.type === 'cargo_harbor' ||
          t.type === 'airport' ||
          t.type === 'space_elevator'
        ) {
          buildingCount++;
          upkeepServices += TOOL_SPECS[t.type as BuildTool]?.upkeep ?? 45;
          powerDemand += t.type === 'space_elevator' ? 18 : t.type === 'airport' ? 12 : 5;
          baseWaterDemand += t.type === 'airport' ? 8 : 4;
        } else if (isRecreationFacility(t.type) || t.type === 'street_prop') {
          buildingCount++;
          upkeepParks += TOOL_SPECS[t.type as BuildTool]?.upkeep ?? 10;
        } else if (t.type === 'tree_grove') {
          buildingCount++;
        } else if (isZoneTile(t.type) && t.constructionProgress >= 1) {
          buildingCount++;
          totalBuiltZones++;
          garbageProduced += t.level === 3 ? 12 : t.level === 2 ? 6 : 3;
          if (t.garbage > 80) {
            t.garbageWarning = true;
            garbageAlertCount++;
          }
          if (t.hasPoliceAccess) policeCoveredZones++;
          if (t.hasFireAccess) fireCoveredZones++;
          if (t.hasHospitalAccess) hospitalCoveredZones++;

          const utilScale =
            (t.powered ? 0.55 : 0.2) +
            (t.watered ? 0.25 : 0.06) +
            (t.sewageConnected ? 0.2 : 0.05);
          const lvlMult = t.level === 3 ? 5.2 : t.level === 2 ? 2.4 : 1;
          const taxMult = getLevelTaxMultiplier(t.level);

          if (t.type === 'residential') {
            t.residents = Math.round(14 * lvlMult * utilScale);
            population += t.residents;
            residentialCount++;
            totalPollution += t.pollution;
            powerDemand += Math.round(2.5 * lvlMult);
            baseWaterDemand += Math.round(3.0 * lvlMult);
            t.highTaxWarning = this.taxes.residential > 13;
            t.taxPerDay = Math.max(1, Math.round(t.residents * (this.taxes.residential * 0.24) * taxMult));
            taxResidentialSum += t.taxPerDay;
          } else if (t.type === 'commercial') {
            t.jobs = Math.round(11 * lvlMult * utilScale);
            commercialJobs += t.jobs;
            powerDemand += Math.round(3.2 * lvlMult);
            baseWaterDemand += Math.round(2.4 * lvlMult);
            t.highTaxWarning = this.taxes.commercial > 13;
            t.taxPerDay = Math.max(1, Math.round(t.jobs * (this.taxes.commercial * 0.34) * taxMult));
            taxCommercialSum += t.taxPerDay;
          } else if (t.type === 'industrial') {
            t.jobs = Math.round(15 * lvlMult * utilScale);
            industrialJobs += t.jobs;
            powerDemand += Math.round(4.5 * lvlMult);
            baseWaterDemand += Math.round(3.2 * lvlMult);
            t.highTaxWarning = this.taxes.industrial > 13;
            t.taxPerDay = Math.max(1, Math.round(t.jobs * (this.taxes.industrial * 0.3) * taxMult));
            taxIndustrialSum += t.taxPerDay;
          }
        }
      }
    }

    // During hot dry sunny weather (Kemarau Terik), city water consumption rises 15%
    const waterDemand = Math.round(baseWaterDemand * this.getWaterDemandMultiplier());
    const sewageDemand = Math.round(baseWaterDemand * 0.85);

    // If total demand exceeds total supply, degrade fringe tiles proportionally & flag warnings
    const powerRatio = powerDemand > 0 ? Math.min(1, powerSupply / powerDemand) : 1;
    const waterRatio = waterDemand > 0 ? Math.min(1, waterSupply / waterDemand) : 1;
    const sewageRatio = sewageDemand > 0 ? Math.min(1, sewageSupply / sewageDemand) : 1;

    let zoneIdx = 0;
    for (let z = 0; z < GRID_SIZE; z++) {
      for (let x = 0; x < GRID_SIZE; x++) {
        const t = this.grid[z][x];
        if (!isZoneTile(t.type)) continue;
        zoneIdx++;
        if (powerRatio < 0.99 && (zoneIdx % 10) / 10 >= powerRatio) t.powered = false;
        if (waterRatio < 0.99 && (zoneIdx % 10) / 10 >= waterRatio) t.watered = false;
        if (sewageRatio < 0.99 && (zoneIdx % 10) / 10 >= sewageRatio) t.sewageConnected = false;

        if (t.constructionProgress >= 1) {
          if (t.powered) poweredZones++;
          if (t.watered) wateredZones++;
          if (t.sewageConnected) sewageCoveredZones++;
          t.waterWarning = !t.watered || !t.sewageConnected;
        }
      }
    }

    // 4. Compute Traffic Density on roads based on nearby built zones minus transit relief
    let totalRoadTraffic = 0;
    let drivableCount = 0;
    let totalLandValue = 0;
    let landValueSamples = 0;

    for (let z = 0; z < GRID_SIZE; z++) {
      for (let x = 0; x < GRID_SIZE; x++) {
        const t = this.grid[z][x];
        if (!t.isRiverBed) {
          totalLandValue += t.landValue;
          landValueSamples++;
        }
        if (!isDrivable(t.type)) continue;
        let localActivity = t.type === 'highway' ? 28 : t.type === 'interchange' ? 16 : 8;
        for (let dz = -2; dz <= 2; dz++) {
          for (let dx = -2; dx <= 2; dx++) {
            const nb = this.getTile(x + dx, z + dz);
            if (nb && isZoneTile(nb.type) && nb.constructionProgress >= 1) {
              localActivity += nb.level * 7;
            }
          }
        }
        for (let i = 0; i < transitHubs.length; i++) {
          const hub = transitHubs[i];
          const d = Math.hypot(x - hub.x, z - hub.z);
          if (d <= hub.radius) {
            localActivity -= hub.relief * (1 - d / (hub.radius + 1));
          }
        }
        // Higher-capacity 4-lane Avenues & Toll Roads relieve traffic density
        if (t.type === 'road_avenue') {
          localActivity *= 0.72;
        } else if (t.type === 'highway') {
          localActivity *= 0.58;
        }
        const idx = z * GRID_SIZE + x;
        const baseT = Math.max(4, Math.min(72, Math.round(localActivity * 0.72)));
        this.baseRoadTraffic[idx] = baseT;
        t.traffic = Math.max(baseT, Math.min(100, Math.round(this.liveRoadCongestion[idx])));
        totalRoadTraffic += t.traffic;
        drivableCount++;
      }
    }

    const avgTraffic = drivableCount > 0 ? totalRoadTraffic / drivableCount : 10;
    const trafficFlow = Math.max(0, Math.min(100, Math.round(100 - avgTraffic)));
    const avgLandValue = landValueSamples > 0 ? Math.round(totalLandValue / landValueSamples) : 45;

    // 5. Tax Income & Net Daily Budget (scaled by Level 1-3 wealth bracket + recycling, tourism & cargo bonuses)
    const taxResidential = taxResidentialSum;
    const taxCommercial = taxCommercialSum + tourismBonusIncome;
    const taxIndustrial = taxIndustrialSum + cargoExportBonus;
    const totalIncome =
      taxResidential + taxCommercial + taxIndustrial + recyclingIncome + recreationIncome;
    const totalUpkeep = upkeepRoads + upkeepUtilities + upkeepServices + upkeepParks;
    const netDaily = totalIncome - totalUpkeep;

    // 6. Happiness (0..100) — steep penalty whenever tax > 13%, water contaminated, or garbage piles up > 80%
    const avgPoll = residentialCount > 0 ? totalPollution / residentialCount : 0;
    const powerCoverage = totalBuiltZones > 0 ? poweredZones / totalBuiltZones : 1;
    const waterCoverage = totalBuiltZones > 0 ? wateredZones / totalBuiltZones : 1;
    const sewageCoverage = totalBuiltZones > 0 ? sewageCoveredZones / totalBuiltZones : 1;
    const garbageCleanRatio =
      totalBuiltZones > 0 ? Math.max(0, (totalBuiltZones - garbageAlertCount) / totalBuiltZones) : 1;
    const garbagePenalty = Math.round((1 - garbageCleanRatio) * 24);
    const policeCoverage = totalBuiltZones > 0 ? policeCoveredZones / totalBuiltZones : 0;
    const fireCoverage = totalBuiltZones > 0 ? fireCoveredZones / totalBuiltZones : 0;
    const hospitalCoverage = totalBuiltZones > 0 ? hospitalCoveredZones / totalBuiltZones : 0;
    const avgTax = (this.taxes.residential + this.taxes.commercial + this.taxes.industrial) / 3;
    const baseTaxPenalty = Math.max(0, (avgTax - 9) * 3.5) - Math.max(0, (9 - avgTax) * 2.5);
    // Extra severe unrest penalty per zone above 13% tax!
    const over13Res = Math.max(0, this.taxes.residential - 13);
    const over13Com = Math.max(0, this.taxes.commercial - 13);
    const over13Ind = Math.max(0, this.taxes.industrial - 13);
    const highTaxUnrest =
      (over13Res > 0 ? 10 + over13Res * 4.5 : 0) +
      (over13Com > 0 ? 7 + over13Com * 3.2 : 0) +
      (over13Ind > 0 ? 5 + over13Ind * 2.6 : 0);
    const contaminationPenalty = waterContaminated ? 28 : 0;
    const civicCoverageBonus = (policeCoverage + fireCoverage + hospitalCoverage) * 6;
    const serviceBonus =
      Math.min(14, services.filter((s) => s.boost > 0).length * 2.4) +
      civicCoverageBonus +
      Math.min(16, monumentHappinessBonus);
    const happiness = Math.max(
      8,
      Math.min(
        100,
        Math.round(
          42 +
            powerCoverage * 15 +
            waterCoverage * 12 +
            sewageCoverage * 9 +
            serviceBonus -
            avgPoll * 0.45 -
            baseTaxPenalty -
            highTaxUnrest -
            contaminationPenalty -
            garbagePenalty,
        ),
      ),
    );

    // 7. RCI Demand (0..100)
    const totalJobs = commercialJobs + industrialJobs;
    const workers = population * 0.62;
    const resTaxMod = (9 - this.taxes.residential) * 6 - over13Res * 5;
    const comTaxMod = (9 - this.taxes.commercial) * 6 - over13Com * 5;
    const indTaxMod = (9 - this.taxes.industrial) * 6 - over13Ind * 5;

    const rDemand = Math.max(
      5,
      Math.min(100, Math.round(58 + (totalJobs - workers) * 0.75 + (happiness - 55) * 0.4 + resTaxMod)),
    );
    const cDemand = Math.max(
      5,
      Math.min(100, Math.round(45 + (population * 0.35 - commercialJobs) * 0.9 + comTaxMod)),
    );
    const iDemand = Math.max(
      5,
      Math.min(100, Math.round(52 + (population * 0.32 - industrialJobs) * 0.85 + indTaxMod)),
    );

    this.rci = { residential: rDemand, commercial: cDemand, industrial: iDemand };

    const budget: BudgetBreakdown = {
      taxResidential,
      taxCommercial,
      taxIndustrial,
      recyclingIncome,
      recreationIncome,
      upkeepRoads,
      upkeepUtilities,
      upkeepServices,
      upkeepParks,
      netDaily,
    };

    const landfillStoredPct =
      landfillCount > 0 ? Math.round(landfillFillSum / landfillCount) : -1;

    const wasContaminated = this.stats.waterContaminated;
    this.stats = {
      cityName: this.cityName,
      population,
      money: Math.round(this.money),
      netIncomePerDay: netDaily,
      happiness,
      powerSupply,
      powerDemand,
      waterSupply,
      waterDemand,
      sewageSupply,
      sewageDemand,
      waterContaminated,
      pipeCount,
      garbageProduced,
      garbageCapacity,
      landfillStoredPct,
      landfillCount,
      recyclingIncome,
      recreationIncome,
      matchDayActive: this.matchDayActive,
      stadiumCount,
      garbageAlertCount,
      garbageCleanPct: Math.round(garbageCleanRatio * 100),
      pollutionAvg: Math.round(avgPoll),
      day: this.day,
      timeOfDay: this.timeOfDay,
      calendar: this.buildCalendarWeatherState(),
      rci: { ...this.rci },
      taxes: { ...this.taxes },
      budget,
      buildingCount,
      roadCount,
      powerCoveragePct: Math.round(powerCoverage * 100),
      waterCoveragePct: Math.round(waterCoverage * 100),
      sewageCoveragePct: Math.round(sewageCoverage * 100),
      policeCoveragePct: Math.round(policeCoverage * 100),
      fireCoveragePct: Math.round(fireCoverage * 100),
      hospitalCoveragePct: Math.round(hospitalCoverage * 100),
      trafficFlow,
      avgLandValue,
    };

    if (waterContaminated && !wasContaminated) {
      this.pushNotification(
        'Air minum tercemar limbah! Pindahkan Saluran Limbah ke hilir atau bangun IPAL Modern.',
        'warning',
        'water_contaminated_instant',
      );
    }
  }

  private propagateUtility(
    seeds: GridCoord[],
    localRadius: number,
    prop: 'powered' | 'watered',
  ): void {
    const visited = new Uint8Array(GRID_SIZE * GRID_SIZE);
    const queue: GridCoord[] = [];

    // Direct radius coverage around every utility plant + seed BFS onto adjacent roads/buildings
    for (const seed of seeds) {
      for (let dz = -localRadius; dz <= localRadius; dz++) {
        for (let dx = -localRadius; dx <= localRadius; dx++) {
          if (dx * dx + dz * dz > localRadius * localRadius) continue;
          const nx = seed.x + dx;
          const nz = seed.z + dz;
          const tile = this.getTile(nx, nz);
          if (!tile) continue;
          tile[prop] = true;
          if (isDrivable(tile.type) || tile.type !== 'empty') {
            const idx = nz * GRID_SIZE + nx;
            if (!visited[idx]) {
              visited[idx] = 1;
              queue.push({ x: nx, z: nz });
            }
          }
        }
      }
    }

    // Conduct utility seamlessly along connected road networks and adjacent developed blocks
    let head = 0;
    const dirs = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ];
    while (head < queue.length) {
      const cur = queue[head++];
      for (let i = 0; i < 4; i++) {
        const nx = cur.x + dirs[i][0];
        const nz = cur.z + dirs[i][1];
        const nb = this.getTile(nx, nz);
        if (!nb) continue;
        const idx = nz * GRID_SIZE + nx;
        if (visited[idx]) continue;

        if (isDrivable(nb.type) || (nb.type !== 'empty' && nb.type !== 'river')) {
          nb[prop] = true;
          visited[idx] = 1;
          queue.push({ x: nx, z: nz });
        }
      }
    }
  }

  /**
   * Dual underground pipe network propagation:
   * - Connected components of `hasPipe` tiles radiate a 2-tile coverage zone (`pipeCovered`).
   * - Clean water (`watered`) and sewage disposal (`sewageConnected`) ONLY activate on tiles
   *   within a pipe component connected to BOTH >= 1 water source AND >= 1 active sewage facility.
   */
  private propagatePipeNetwork(
    waterSources: Array<{ x: number; z: number }>,
    sewageFacilities: Array<{ cells: GridCoord[] }>,
  ): void {
    const total = GRID_SIZE * GRID_SIZE;
    const compId = new Int32Array(total);
    compId.fill(-1);
    const compTiles: GridCoord[][] = [];
    const dirs = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ];

    // 1. Discover connected components of underground pipes
    for (let z = 0; z < GRID_SIZE; z++) {
      for (let x = 0; x < GRID_SIZE; x++) {
        const startIdx = z * GRID_SIZE + x;
        if (!this.grid[z][x].hasPipe || compId[startIdx] !== -1) continue;
        const cid = compTiles.length;
        const members: GridCoord[] = [];
        const queue: GridCoord[] = [{ x, z }];
        compId[startIdx] = cid;
        let head = 0;
        while (head < queue.length) {
          const cur = queue[head++];
          members.push(cur);
          for (let i = 0; i < 4; i++) {
            const nx = cur.x + dirs[i][0];
            const nz = cur.z + dirs[i][1];
            const nb = this.getTile(nx, nz);
            if (!nb || !nb.hasPipe) continue;
            const nIdx = nz * GRID_SIZE + nx;
            if (compId[nIdx] !== -1) continue;
            compId[nIdx] = cid;
            queue.push({ x: nx, z: nz });
          }
        }
        compTiles.push(members);
      }
    }

    const compHasWater = new Uint8Array(compTiles.length);
    const compHasSewage = new Uint8Array(compTiles.length);

    const markTouch = (cx: number, cz: number, targetArr: Uint8Array) => {
      const checkCoords = [
        [cx, cz],
        [cx + 1, cz],
        [cx - 1, cz],
        [cx, cz + 1],
        [cx, cz - 1],
      ];
      for (const [tx, tz] of checkCoords) {
        if (tx < 0 || tz < 0 || tx >= GRID_SIZE || tz >= GRID_SIZE) continue;
        const cid = compId[tz * GRID_SIZE + tx];
        if (cid !== -1) targetArr[cid] = 1;
      }
    };

    for (const ws of waterSources) {
      markTouch(ws.x, ws.z, compHasWater);
    }
    for (const sf of sewageFacilities) {
      for (const cell of sf.cells) {
        markTouch(cell.x, cell.z, compHasSewage);
      }
    }

    // 2. Radiate 2-tile pipe coverage around every pipe tile
    for (let cid = 0; cid < compTiles.length; cid++) {
      const bothConnected = compHasWater[cid] === 1 && compHasSewage[cid] === 1;
      const members = compTiles[cid];
      for (let m = 0; m < members.length; m++) {
        const { x: px, z: pz } = members[m];
        for (let dz = -2; dz <= 2; dz++) {
          for (let dx = -2; dx <= 2; dx++) {
            if (dx * dx + dz * dz > 5) continue; // 2 tiles orthogonal + knight-step coverage
            const t = this.getTile(px + dx, pz + dz);
            if (!t) continue;
            t.pipeCovered = true;
            if (bothConnected) {
              t.watered = true;
              t.sewageConnected = true;
            }
          }
        }
      }
    }
  }

  private checkAdvisorAlerts(): void {
    if (this.stats.waterContaminated) {
      this.pushNotification(
        'Air minum tercemar limbah! Pindahkan Saluran Limbah ke hilir atau ganti dengan IPAL Modern.',
        'warning',
        'water_contaminated',
      );
    } else if (this.stats.sewageDemand > this.stats.sewageSupply) {
      this.pushNotification(
        'Kapasitas pengolahan limbah tidak cukup! Bangun Saluran Limbah atau IPAL Modern.',
        'warning',
        'low_sewage',
      );
    } else if (this.stats.powerDemand > this.stats.powerSupply) {
      this.pushNotification('Kota kekurangan listrik! Bangun Turbin Angin atau PLTS.', 'warning', 'low_power');
    } else if (this.stats.waterDemand > this.stats.waterSupply) {
      this.pushNotification('Pasokan air menipis! Tambahkan Menara Air atau Pompa Air Sungai.', 'warning', 'low_water');
    } else if (
      this.stats.buildingCount > 4 &&
      (this.stats.waterCoveragePct < 85 || this.stats.sewageCoveragePct < 85)
    ) {
      this.pushNotification(
        'Sebagian bangunan belum tersambung pipa air & limbah bawah tanah!',
        'warning',
        'pipe_unconnected',
      );
    } else if (this.stats.landfillCount > 0 && this.stats.landfillStoredPct >= 98) {
      this.pushNotification(
        'TPA hampir penuh 100%! Kosongkan TPA ke Pusat Daur Ulang/PLTSa atau bangun fasilitas sampah baru.',
        'warning',
        'landfill_full',
      );
    } else if (this.stats.garbageAlertCount > 0) {
      this.pushNotification(
        `Sampah menumpuk (>80%) di ${this.stats.garbageAlertCount} gedung! Tambah fasilitas sampah atau urai kemacetan.`,
        'warning',
        'garbage_pileup',
      );
    } else if (
      this.taxes.residential > 13 ||
      this.taxes.commercial > 13 ||
      this.taxes.industrial > 13
    ) {
      this.pushNotification(
        'Pajak di atas 13%! Warga protes dan kebahagiaan turun — turunkan di Anggaran Kota.',
        'warning',
        'high_tax',
      );
    } else if (this.rci.residential >= 82) {
      this.pushNotification('Permintaan perumahan meningkat! Perluas zona hijau.', 'info', 'high_r');
    } else if (this.rci.commercial >= 80) {
      this.pushNotification('Bisnis membutuhkan lebih banyak zona komersial.', 'info', 'high_c');
    } else if (this.rci.industrial >= 80) {
      this.pushNotification('Permintaan kawasan industri sedang tinggi.', 'info', 'high_i');
    }
  }

  public pushNotification(
    message: string,
    severity: 'info' | 'warning' | 'success',
    throttleKey?: string,
  ): void {
    const now = Date.now();
    if (throttleKey) {
      const prev = this.lastAlertTime[throttleKey] ?? 0;
      if (now - prev < 22000) return;
      this.lastAlertTime[throttleKey] = now;
    }
    this.onNotification?.({
      id: this.notificationSeq++,
      message,
      severity,
      timestamp: now,
    });
  }

  /** Collect all drivable tiles for vehicle spawning & road graph navigation */
  public getDrivableTiles(): TileData[] {
    const list: TileData[] = [];
    for (let z = 0; z < GRID_SIZE; z++) {
      for (let x = 0; x < GRID_SIZE; x++) {
        if (isDrivable(this.grid[z][x].type)) {
          list.push(this.grid[z][x]);
        }
      }
    }
    return list;
  }

  /** Collect all built Residential buildings that periodically spawn commuter vehicles */
  public getBuiltResidentialTiles(): TileData[] {
    const list: TileData[] = [];
    for (let z = 0; z < GRID_SIZE; z++) {
      for (let x = 0; x < GRID_SIZE; x++) {
        const t = this.grid[z][x];
        if (t.type === 'residential' && t.constructionProgress >= 1) {
          list.push(t);
        }
      }
    }
    return list;
  }

  /**
   * Shortest-path BFS along connected roads from a Residential building
   * to the nearest Commercial or Industrial zone.
   */
  public findCommuterRoute(
    resX: number,
    resZ: number,
  ): { path: GridCoord[]; destType: 'commercial' | 'industrial' } | null {
    const dirs = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ] as const;

    const total = GRID_SIZE * GRID_SIZE;
    const visited = new Uint8Array(total);
    const parent = new Int16Array(total);
    parent.fill(-1);

    const queueX: number[] = [];
    const queueZ: number[] = [];
    const queueDist: number[] = [];

    // Seed BFS with adjacent road tiles around the Residential building
    for (let i = 0; i < 4; i++) {
      const rx = resX + dirs[i][0];
      const rz = resZ + dirs[i][1];
      const rt = this.getTile(rx, rz);
      if (rt && isDrivable(rt.type)) {
        const idx = rz * GRID_SIZE + rx;
        if (!visited[idx]) {
          visited[idx] = 1;
          queueX.push(rx);
          queueZ.push(rz);
          queueDist.push(0);
        }
      }
    }

    if (queueX.length === 0) return null;

    const candidates: Array<{ endIdx: number; destType: 'commercial' | 'industrial'; dist: number }> = [];
    let bestDist = -1;
    let head = 0;

    while (head < queueX.length) {
      const cx = queueX[head];
      const cz = queueZ[head];
      const dist = queueDist[head];
      head++;

      if (bestDist >= 0 && dist > bestDist + 3) break;

      const cIdx = cz * GRID_SIZE + cx;

      // Check if this road tile borders a Commercial or Industrial destination (at least 1 road step away)
      if (dist >= 1) {
        let foundDest: 'commercial' | 'industrial' | null = null;
        for (let i = 0; i < 4; i++) {
          const nb = this.getTile(cx + dirs[i][0], cz + dirs[i][1]);
          if (nb && (nb.type === 'commercial' || nb.type === 'industrial') && nb.constructionProgress >= 0.5) {
            foundDest = nb.type;
            break;
          }
        }
        if (foundDest) {
          if (bestDist < 0) bestDist = dist;
          candidates.push({ endIdx: cIdx, destType: foundDest, dist });
          if (candidates.length >= 3) break;
        }
      }

      for (let i = 0; i < 4; i++) {
        const nx = cx + dirs[i][0];
        const nz = cz + dirs[i][1];
        if (nx < 0 || nz < 0 || nx >= GRID_SIZE || nz >= GRID_SIZE) continue;
        const nIdx = nz * GRID_SIZE + nx;
        if (visited[nIdx]) continue;
        if (!isDrivable(this.grid[nz][nx].type)) continue;
        visited[nIdx] = 1;
        parent[nIdx] = cIdx;
        queueX.push(nx);
        queueZ.push(nz);
        queueDist.push(dist + 1);
      }
    }

    if (candidates.length === 0) return null;

    // Pick among the nearest 1..3 Commercial/Industrial workplaces for natural road distribution
    const chosen = candidates[Math.floor(Math.random() * candidates.length)];
    const revPath: GridCoord[] = [];
    let cur = chosen.endIdx;
    while (cur >= 0) {
      const px = cur % GRID_SIZE;
      const pz = (cur - px) / GRID_SIZE;
      revPath.push({ x: px, z: pz });
      cur = parent[cur];
    }
    revPath.reverse();
    if (revPath.length < 2) return null;

    return { path: revPath, destType: chosen.destType };
  }

  /**
   * Update live traffic congestion scores from real 3D vehicles currently on each road tile.
   * When multiple vehicles bunch up on a tile, it marks that road as jammed (red) in Info View.
   */
  public reportLiveRoadVehicles(counts: Uint8Array, dt: number): void {
    if (dt <= 0) return;
    this.liveRoadVehicleCounts.set(counts);

    const alphaUp = Math.min(1, dt * 3.0);
    const alphaDown = Math.min(1, dt * 0.55);

    let totalRoadTraffic = 0;
    let drivableCount = 0;

    for (let z = 0; z < GRID_SIZE; z++) {
      for (let x = 0; x < GRID_SIZE; x++) {
        const t = this.grid[z][x];
        const idx = z * GRID_SIZE + x;
        if (!isDrivable(t.type)) {
          this.liveRoadCongestion[idx] = 0;
          continue;
        }

        const c = counts[idx];
        const tier = getRoadTier(t.type, t.level);
        // Road capacity by tier: 2-lane jams fastest, 4-lane Avenue & Toll Road handle heavier flow
        let targetJam = 0;
        if (c > 0) {
          if (tier === 1) {
            targetJam = c === 1 ? 26 : c === 2 ? 68 : c === 3 ? 90 : 100;
          } else if (tier === 2) {
            targetJam = c === 1 ? 16 : c === 2 ? 38 : c === 3 ? 66 : c === 4 ? 86 : 100;
          } else {
            targetJam = c === 1 ? 14 : c === 2 ? 28 : c === 3 ? 46 : c === 4 ? 70 : c === 5 ? 88 : 100;
          }
        }

        const prev = this.liveRoadCongestion[idx];
        const next =
          targetJam > prev
            ? prev + (targetJam - prev) * alphaUp
            : prev + (targetJam - prev) * alphaDown;
        this.liveRoadCongestion[idx] = next;

        const baseT = this.baseRoadTraffic[idx];
        t.traffic = Math.max(baseT, Math.min(100, Math.round(next)));
        totalRoadTraffic += t.traffic;
        drivableCount++;
      }
    }

    if (drivableCount > 0) {
      this.stats.trafficFlow = Math.max(
        0,
        Math.min(100, Math.round(100 - totalRoadTraffic / drivableCount)),
      );
    }
  }

  public countTileType(type: TileType): number {
    let n = 0;
    for (let z = 0; z < GRID_SIZE; z++) {
      for (let x = 0; x < GRID_SIZE; x++) {
        if (this.grid[z][x].type === type) n++;
      }
    }
    return n;
  }

  /** Toggle "Kosongkan TPA" to transfer stored landfill waste into Pusat Daur Ulang / PLTSa */
  public toggleEmptyLandfill(x: number, z: number): boolean {
    const anchor = this.resolveAnchorTile(x, z);
    if (!anchor || anchor.type !== 'landfill') return false;

    if (anchor.landfillEmptying) {
      anchor.landfillEmptying = false;
      this.recalculateCityMetrics(false);
      this.saveToStorage();
      this.pushNotification('Pengosongan TPA dihentikan — TPA kembali menerima sampah.', 'info');
      return true;
    }

    if (anchor.landfillFill <= 0) {
      this.pushNotification('TPA sudah dalam keadaan kosong (0%).', 'info');
      return false;
    }

    const hasProcessor =
      this.countTileType('recycling_center') > 0 || this.countTileType('waste_to_energy') > 0;
    if (!hasProcessor) {
      this.pushNotification(
        'Bangun Pusat Daur Ulang atau PLTSa terlebih dahulu untuk memindahkan sampah TPA!',
        'warning',
      );
      cityAudio.playError();
      return false;
    }

    anchor.landfillEmptying = true;
    cityAudio.playTap();
    this.recalculateCityMetrics(false);
    this.saveToStorage();
    this.pushNotification(
      'Pengosongan TPA dimulai — sampah dipindahkan bertahap ke Pusat Daur Ulang / PLTSa.',
      'success',
    );
    return true;
  }

  /** Find all drivable road tiles bordering the perimeter of a 1x1, 2x2, or 3x3 facility anchored at (x, z) */
  public getFootprintAdjacentRoads(x: number, z: number, size: 1 | 2 | 3): GridCoord[] {
    const roads: GridCoord[] = [];
    const seen = new Set<number>();
    const tryAdd = (rx: number, rz: number) => {
      const t = this.getTile(rx, rz);
      if (t && isDrivable(t.type)) {
        const key = rz * GRID_SIZE + rx;
        if (!seen.has(key)) {
          seen.add(key);
          roads.push({ x: rx, z: rz });
        }
      }
    };
    for (let i = 0; i < size; i++) {
      tryAdd(x + i, z - 1);
      tryAdd(x + i, z + size);
      tryAdd(x - 1, z + i);
      tryAdd(x + size, z + i);
    }
    return roads;
  }

  /** Find all drivable road tiles bordering the perimeter of a 2x2 facility anchored at (x, z) */
  public get2x2AdjacentRoads(x: number, z: number): GridCoord[] {
    return this.getFootprintAdjacentRoads(x, z, 2);
  }

  /** Find a road route from a residential building to an operational Stadion Kota during Match Day */
  public findStadiumMatchRoute(resX: number, resZ: number): GridCoord[] | null {
    const dirs = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ] as const;

    const stadiumGoalSet = new Set<number>();
    for (let z = 0; z < GRID_SIZE; z++) {
      for (let x = 0; x < GRID_SIZE; x++) {
        const t = this.grid[z][x];
        if (t.type === 'stadium' && t.hasRoadAccess) {
          const perim = this.getFootprintAdjacentRoads(x, z, 3);
          for (const r of perim) {
            stadiumGoalSet.add(r.z * GRID_SIZE + r.x);
          }
        }
      }
    }
    if (stadiumGoalSet.size === 0) return null;

    const startRoads: GridCoord[] = [];
    for (let i = 0; i < 4; i++) {
      const nb = this.getTile(resX + dirs[i][0], resZ + dirs[i][1]);
      if (nb && isDrivable(nb.type)) startRoads.push({ x: nb.x, z: nb.z });
    }
    if (startRoads.length === 0) return null;

    const total = GRID_SIZE * GRID_SIZE;
    const visited = new Uint8Array(total);
    const parent = new Int16Array(total);
    parent.fill(-1);

    const queueX: number[] = [];
    const queueZ: number[] = [];
    const queueDist: number[] = [];
    for (const r of startRoads) {
      const idx = r.z * GRID_SIZE + r.x;
      visited[idx] = 1;
      queueX.push(r.x);
      queueZ.push(r.z);
      queueDist.push(0);
    }

    let goalIdx = -1;
    let head = 0;
    while (head < queueX.length) {
      const cx = queueX[head];
      const cz = queueZ[head];
      const dist = queueDist[head];
      head++;
      const cIdx = cz * GRID_SIZE + cx;
      if (dist >= 1 && stadiumGoalSet.has(cIdx)) {
        goalIdx = cIdx;
        break;
      }
      if (dist >= 64) continue;
      for (let i = 0; i < 4; i++) {
        const nx = cx + dirs[i][0];
        const nz = cz + dirs[i][1];
        if (nx < 0 || nz < 0 || nx >= GRID_SIZE || nz >= GRID_SIZE) continue;
        const nIdx = nz * GRID_SIZE + nx;
        if (visited[nIdx]) continue;
        if (!isDrivable(this.grid[nz][nx].type)) continue;
        visited[nIdx] = 1;
        parent[nIdx] = cIdx;
        queueX.push(nx);
        queueZ.push(nz);
        queueDist.push(dist + 1);
      }
    }

    if (goalIdx < 0) return null;
    const revPath: GridCoord[] = [];
    let cur = goalIdx;
    while (cur >= 0) {
      const px = cur % GRID_SIZE;
      const pz = (cur - px) / GRID_SIZE;
      revPath.push({ x: px, z: pz });
      cur = parent[cur];
    }
    revPath.reverse();
    return revPath.length >= 2 ? revPath : null;
  }

  /** Active waste facilities connected to roads that dispatch 3D Garbage Trucks */
  public getActiveGarbageFacilities(): Array<{
    x: number;
    z: number;
    type: 'landfill' | 'recycling_center' | 'waste_to_energy';
    maxTrucks: number;
    entryRoads: GridCoord[];
  }> {
    const list: Array<{
      x: number;
      z: number;
      type: 'landfill' | 'recycling_center' | 'waste_to_energy';
      maxTrucks: number;
      entryRoads: GridCoord[];
    }> = [];

    for (let z = 0; z < GRID_SIZE; z++) {
      for (let x = 0; x < GRID_SIZE; x++) {
        const t = this.grid[z][x];
        if (!isGarbageFacility(t.type)) continue;
        if (t.type === 'landfill' && (t.landfillFill >= 100 || t.landfillEmptying)) continue;
        const entryRoads = this.get2x2AdjacentRoads(x, z);
        if (entryRoads.length === 0) continue;
        const maxTrucks = TOOL_SPECS[t.type as BuildTool]?.garbageTrucks ?? 2;
        list.push({
          x,
          z,
          type: t.type as 'landfill' | 'recycling_center' | 'waste_to_energy',
          maxTrucks,
          entryRoads,
        });
      }
    }
    return list;
  }

  /**
   * Shortest-path road BFS from a waste facility to the road tile bordering
   * the built zoned building with the highest accumulated garbage.
   */
  public findGarbageTruckRoute(
    facilityX: number,
    facilityZ: number,
  ): { path: GridCoord[]; targetGarbage: number } | null {
    const entryRoads = this.get2x2AdjacentRoads(facilityX, facilityZ);
    if (entryRoads.length === 0) return null;

    const dirs = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ] as const;

    const total = GRID_SIZE * GRID_SIZE;
    const visited = new Uint8Array(total);
    const parent = new Int16Array(total);
    parent.fill(-1);

    const queueX: number[] = [];
    const queueZ: number[] = [];
    const queueDist: number[] = [];

    for (const r of entryRoads) {
      const idx = r.z * GRID_SIZE + r.x;
      if (!visited[idx]) {
        visited[idx] = 1;
        queueX.push(r.x);
        queueZ.push(r.z);
        queueDist.push(0);
      }
    }

    let bestIdx = -1;
    let bestScore = -1;
    let bestGarbage = 0;
    let head = 0;

    while (head < queueX.length) {
      const cx = queueX[head];
      const cz = queueZ[head];
      const dist = queueDist[head];
      head++;

      const cIdx = cz * GRID_SIZE + cx;

      if (dist >= 1) {
        let localMaxGarbage = 0;
        let hasBuiltZone = false;
        for (let i = 0; i < 4; i++) {
          const nb = this.getTile(cx + dirs[i][0], cz + dirs[i][1]);
          if (nb && isZoneTile(nb.type) && nb.constructionProgress >= 1) {
            hasBuiltZone = true;
            if (nb.garbage > localMaxGarbage) {
              localMaxGarbage = nb.garbage;
            }
          }
        }
        if (hasBuiltZone) {
          // Strongly prioritize highest garbage buildings while slightly favoring closer pickups
          const score = localMaxGarbage * 2.4 - dist * 0.45 + Math.random() * 4;
          if (score > bestScore) {
            bestScore = score;
            bestIdx = cIdx;
            bestGarbage = localMaxGarbage;
          }
        }
      }

      if (dist >= 68) continue;

      for (let i = 0; i < 4; i++) {
        const nx = cx + dirs[i][0];
        const nz = cz + dirs[i][1];
        if (nx < 0 || nz < 0 || nx >= GRID_SIZE || nz >= GRID_SIZE) continue;
        const nIdx = nz * GRID_SIZE + nx;
        if (visited[nIdx]) continue;
        if (!isDrivable(this.grid[nz][nx].type)) continue;
        visited[nIdx] = 1;
        parent[nIdx] = cIdx;
        queueX.push(nx);
        queueZ.push(nz);
        queueDist.push(dist + 1);
      }
    }

    if (bestIdx < 0) return null;

    const revPath: GridCoord[] = [];
    let cur = bestIdx;
    while (cur >= 0) {
      const px = cur % GRID_SIZE;
      const pz = (cur - px) / GRID_SIZE;
      revPath.push({ x: px, z: pz });
      cur = parent[cur];
    }
    revPath.reverse();
    if (revPath.length < 2) return null;
    return { path: revPath, targetGarbage: bestGarbage };
  }

  /**
   * Called by 3D Garbage Trucks as they pass/visit road tiles:
   * resets adjacent built zones' garbage to 0% and fills parent TPA if dispatched from landfill.
   */
  public collectGarbageAlongRoad(
    roadX: number,
    roadZ: number,
    facilityX: number,
    facilityZ: number,
  ): number {
    const dirs = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ] as const;

    let collected = 0;
    for (let i = 0; i < 4; i++) {
      const nb = this.getTile(roadX + dirs[i][0], roadZ + dirs[i][1]);
      if (nb && isZoneTile(nb.type) && nb.constructionProgress >= 1 && nb.garbage > 0.5) {
        collected += nb.garbage;
        nb.garbage = 0;
        nb.garbageWarning = false;
      }
    }

    if (collected > 0) {
      const fac = this.getTile(facilityX, facilityZ);
      if (fac && fac.type === 'landfill' && !fac.landfillEmptying) {
        const prevFill = fac.landfillFill;
        // Balanced fill rate so player visibly watches TPA mound grow over game days
        fac.landfillFill = Math.min(100, Number((fac.landfillFill + collected * 0.032).toFixed(2)));
        if (prevFill < 100 && fac.landfillFill >= 100) {
          this.pushNotification(
            'TPA telah penuh 100%! Kosongkan TPA ke Pusat Daur Ulang/PLTSa atau bangun fasilitas baru.',
            'warning',
            'landfill_full_now',
          );
        }
      }
    }
    return collected;
  }

  public saveToStorage(): void {
    try {
      const tiles: SerializedCity['tiles'] = [];
      const pipes: Array<[number, number]> = [];
      for (let z = 0; z < GRID_SIZE; z++) {
        for (let x = 0; x < GRID_SIZE; x++) {
          const t = this.grid[z][x];
          if (t.hasPipe) {
            pipes.push([t.x, t.z]);
          }
          if (t.type !== 'empty' && t.type !== 'river') {
            const entry: SerializedCity['tiles'][number] = {
              x: t.x,
              z: t.z,
              type: t.type,
              level: t.level,
              cp: Number(t.constructionProgress.toFixed(2)),
              v: t.variant,
              tr: t.hasTree,
            };
            if (t.type === 'landfill') {
              entry.lf = Number(t.landfillFill.toFixed(1));
              if (t.landfillEmptying) entry.le = true;
            }
            if (isZoneTile(t.type) && t.garbage >= 5) {
              entry.gb = Math.round(t.garbage);
            }
            if (t.trafficControl && t.trafficControl !== 'auto') {
              entry.tc =
                t.trafficControl === 'traffic_light'
                  ? 'tl'
                  : t.trafficControl === 'stop_sign'
                    ? 'st'
                    : 'pr';
            }
            tiles.push(entry);
          }
        }
      }

      const payload: SerializedCity = {
        version: 2,
        gridSize: GRID_SIZE,
        cityName: this.cityName,
        money: Math.round(this.money),
        day: this.day,
        timeOfDay: Number(this.timeOfDay.toFixed(3)),
        dayOfMonth: this.dayOfMonth,
        month: this.month,
        year: this.year,
        weather: this.weather,
        annualClimate: this.annualClimate,
        taxes: { ...this.taxes },
        pipes,
        tiles,
      };
      localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota / private mode failures gracefully
    }
  }

  public loadFromStorage(): boolean {
    try {
      const raw = localStorage.getItem(SAVE_STORAGE_KEY);
      if (!raw) return false;
      const data = JSON.parse(raw) as SerializedCity;
      if (!data || (data.version !== 1 && data.version !== 2) || !Array.isArray(data.tiles)) {
        return false;
      }

      const isLegacyV1 = data.version === 1 || (data.gridSize ?? 32) < GRID_SIZE;
      const shift = isLegacyV1 ? MAP_OFFSET : 0;

      // Rebuild base terrain first
      this.grid = [];
      for (let z = 0; z < GRID_SIZE; z++) {
        const row: TileData[] = [];
        for (let x = 0; x < GRID_SIZE; x++) {
          const { elevation, isRiver } = getTerrainElevation(x, z);
          const r = hash2D(x, z);
          const relX = x - MAP_OFFSET;
          const relZ = z - MAP_OFFSET;
          const cluster =
            Math.sin(relX * 0.24) * Math.cos(relZ * 0.22) + Math.sin((relX - relZ) * 0.16) * 0.55;
          const hasTree = !isRiver && (cluster > 0.5 ? r > 0.56 : r > 0.93);
          row.push({
            x,
            z,
            type: isRiver ? 'river' : 'empty',
            isRiverBed: isRiver,
            elevation,
            level: 1,
            constructionProgress: 0,
            residents: 0,
            jobs: 0,
            visitors: 0,
            hasRoadAccess: false,
            powered: false,
            watered: false,
            hasPipe: false,
            pipeCovered: false,
            sewageConnected: false,
            waterWarning: false,
            garbage: 0,
            garbageWarning: false,
            landfillFill: 0,
            landfillEmptying: false,
            hasParkAccess: false,
            hasSchoolAccess: false,
            hasPoliceAccess: false,
            hasFireAccess: false,
            hasHospitalAccess: false,
            highTaxWarning: false,
            taxPerDay: 0,
            landValue: isRiver ? 65 : 35,
            pollution: 0,
            traffic: 0,
            variant: Math.floor(hash2D(x * 3 + 7, z * 5 + 11) * 3) % 3,
            hasTree,
          });
        }
        this.grid.push(row);
      }

      this.cityName = data.cityName || 'Kota Nusantara';
      this.money = typeof data.money === 'number' ? data.money : 12500;
      this.day = typeof data.day === 'number' ? data.day : 1;
      this.timeOfDay = typeof data.timeOfDay === 'number' ? data.timeOfDay : 9.25;
      if (typeof data.dayOfMonth === 'number' && typeof data.month === 'number' && typeof data.year === 'number') {
        this.dayOfMonth = Math.max(1, Math.min(30, Math.round(data.dayOfMonth)));
        this.month = Math.max(1, Math.min(12, Math.round(data.month)));
        this.year = Math.max(2020, Math.round(data.year));
      } else {
        // Derive clean calendar date from legacy day counter
        const offsetDays = Math.max(0, this.day - 1) + 11; // starts around 12 Jan 2026
        this.dayOfMonth = (offsetDays % 30) + 1;
        const totalMonths = Math.floor(offsetDays / 30);
        this.month = (totalMonths % 12) + 1;
        this.year = 2026 + Math.floor(totalMonths / 12);
      }
      const validWeathers: WeatherType[] = [
        'sunny',
        'partly_cloudy',
        'overcast',
        'rain_light',
        'rain_heavy',
        'storm',
      ];
      this.weather =
        data.weather && validWeathers.includes(data.weather)
          ? data.weather
          : this.rollDailyWeather();
      const validClimates: AnnualClimate[] = ['normal', 'la_nina', 'el_nino'];
      this.annualClimate =
        data.annualClimate && validClimates.includes(data.annualClimate)
          ? data.annualClimate
          : 'normal';
      this.taxes = {
        residential: data.taxes?.residential ?? 9,
        commercial: data.taxes?.commercial ?? 9,
        industrial: data.taxes?.industrial ?? 9,
      };

      // If migrating from legacy 32x32 save, extend the Trans-Nusantara highway seamlessly West & East
      if (isLegacyV1) {
        for (let x = 0; x < GRID_SIZE; x++) {
          if (x >= MAP_OFFSET && x < MAP_OFFSET + 32) continue;
          const t = this.getTile(x, HIGHWAY_Z);
          if (!t) continue;
          this.setStarterTile(x, HIGHWAY_Z, t.isRiverBed ? 'bridge' : 'highway', t.isRiverBed ? 3 : 1, 1);
        }
      }

      for (const saved of data.tiles) {
        const tile = this.getTile(saved.x + shift, saved.z + shift);
        if (!tile) continue;
        tile.type = saved.type;
        tile.level = saved.level ?? 1;
        tile.constructionProgress = saved.cp ?? 1;
        tile.variant = saved.v ?? tile.variant;
        tile.hasTree = saved.tr ?? false;
        if (typeof saved.lf === 'number') {
          tile.landfillFill = Math.max(0, Math.min(100, saved.lf));
        }
        if (saved.le) {
          tile.landfillEmptying = true;
        }
        if (typeof saved.gb === 'number') {
          tile.garbage = Math.max(0, Math.min(100, saved.gb));
          tile.garbageWarning = tile.garbage > 80;
        }
        if (saved.tc === 'tl') {
          tile.trafficControl = 'traffic_light';
        } else if (saved.tc === 'st') {
          tile.trafficControl = 'stop_sign';
        } else if (saved.tc === 'pr') {
          tile.trafficControl = 'priority';
        }
      }

      // Restore 2x2 & 3x3 multi-tile facility parent references
      for (let z = 0; z < GRID_SIZE; z++) {
        for (let x = 0; x < GRID_SIZE; x++) {
          const anchorType = this.grid[z][x].type;
          const size = getBuildingFootprint(anchorType);
          if (size > 1) {
            const partType = getMultiTilePartType(anchorType);
            for (let dz = 0; dz < size; dz++) {
              for (let dx = 0; dx < size; dx++) {
                if (dx === 0 && dz === 0) continue;
                const pt = this.getTile(x + dx, z + dz);
                if (pt) {
                  pt.type = partType;
                  pt.parentX = x;
                  pt.parentZ = z;
                  pt.constructionProgress = 1;
                }
              }
            }
          }
        }
      }

      // Restore underground pipes or auto-seed them for legacy saves without pipes
      if (Array.isArray(data.pipes)) {
        for (const [px, pz] of data.pipes) {
          const pt = this.getTile(px + shift, pz + shift);
          if (pt) pt.hasPipe = true;
        }
      } else {
        let hasAnySewage = false;
        for (let z = 0; z < GRID_SIZE; z++) {
          for (let x = 0; x < GRID_SIZE; x++) {
            const t = this.grid[z][x];
            if (isSewageFacility(t.type)) hasAnySewage = true;
            if (isDrivable(t.type) || isWaterSource(t.type) || isSewageFacility(t.type)) {
              t.hasPipe = true;
            }
          }
        }
        if (!hasAnySewage) {
          const drainZ = 21 + MAP_OFFSET;
          let drainX = Math.floor(getRiverCenterX(drainZ));
          while (drainX > 0 && this.getTile(drainX, drainZ)?.isRiverBed) drainX--;
          const dt = this.getTile(drainX, drainZ);
          if (dt && !dt.isRiverBed && dt.type === 'empty') {
            this.setStarterTile(drainX, drainZ, 'sewage_drain', 1, 1);
            dt.hasPipe = true;
            this.layStarterPipeLine(13 + MAP_OFFSET, 19 + MAP_OFFSET, 13 + MAP_OFFSET, drainZ);
            this.layStarterPipeLine(13 + MAP_OFFSET, drainZ, drainX, drainZ);
          }
        }
        this.saveToStorage();
      }

      if (isLegacyV1) {
        this.saveToStorage();
      }

      return true;
    } catch {
      return false;
    }
  }

  public resetCity(): void {
    try {
      localStorage.removeItem(SAVE_STORAGE_KEY);
    } catch {
      // ignore
    }
    this.baseRoadTraffic.fill(0);
    this.liveRoadCongestion.fill(0);
    this.liveRoadVehicleCounts.fill(0);
    this.createFreshCity();
    this.saveToStorage();
    this.pushNotification('Kota telah diatur ulang. Selamat membangun kembali!', 'info');
  }
}
