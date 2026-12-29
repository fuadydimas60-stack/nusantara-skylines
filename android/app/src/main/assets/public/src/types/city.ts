export const GRID_SIZE = 96;
export const MAP_OFFSET = 32;
export const HIGHWAY_Z = 15 + MAP_OFFSET;
export const TILE_SIZE = 2.0;
export const WORLD_SIZE = GRID_SIZE * TILE_SIZE;
export const HALF_WORLD = WORLD_SIZE / 2;

export type TileType =
  | 'empty'
  | 'river'
  | 'road'
  | 'road_avenue'
  | 'bridge'
  | 'highway'
  | 'interchange'
  | 'residential'
  | 'commercial'
  | 'industrial'
  | 'power_wind'
  | 'power_coal'
  | 'power_solar'
  | 'water_tower'
  | 'water_pump'
  | 'sewage_drain'
  | 'sewage_treatment'
  | 'sewage_treatment_part'
  | 'landfill'
  | 'landfill_part'
  | 'recycling_center'
  | 'recycling_center_part'
  | 'waste_to_energy'
  | 'waste_to_energy_part'
  | 'hospital'
  | 'police'
  | 'fire'
  | 'school'
  | 'park'
  | 'plaza_fountain'
  | 'plaza_fountain_part'
  | 'aquatic_center'
  | 'aquatic_center_part'
  | 'library_museum'
  | 'library_museum_part'
  | 'stadium'
  | 'stadium_part'
  | 'tree_grove'
  | 'street_prop'
  | 'bus_depot'
  | 'metro_entrance'
  | 'train_station'
  | 'cargo_center'
  | 'harbor'
  | 'cargo_harbor'
  | 'airport'
  | 'space_elevator';

export type BuildTool =
  | 'inspect'
  | 'road'
  | 'road_avenue'
  | 'highway'
  | 'interchange'
  | 'traffic_control'
  | 'zone_residential'
  | 'zone_commercial'
  | 'zone_industrial'
  | 'water_pipe'
  | 'water_tower'
  | 'water_pump'
  | 'sewage_drain'
  | 'sewage_treatment'
  | 'power_wind'
  | 'power_coal'
  | 'power_solar'
  | 'landfill'
  | 'recycling_center'
  | 'waste_to_energy'
  | 'hospital'
  | 'police'
  | 'fire'
  | 'school'
  | 'bus_depot'
  | 'metro_entrance'
  | 'train_station'
  | 'cargo_center'
  | 'harbor'
  | 'cargo_harbor'
  | 'airport'
  | 'space_elevator'
  | 'park'
  | 'plaza_fountain'
  | 'aquatic_center'
  | 'library_museum'
  | 'stadium'
  | 'tree_grove'
  | 'street_prop'
  | 'bulldoze';

export type ToolCategory =
  | 'inspect'
  | 'roads'
  | 'zones'
  | 'utilities'
  | 'garbage'
  | 'services'
  | 'transport'
  | 'parks'
  | 'bulldoze'
  | 'overlays';

export type InfoOverlay =
  | 'none'
  | 'power'
  | 'water'
  | 'garbage'
  | 'traffic'
  | 'landValue'
  | 'services';

export type SimSpeed = 0 | 1 | 2 | 3;

export type IntersectionControlMode = 'auto' | 'traffic_light' | 'stop_sign' | 'priority';
export type ResolvedIntersectionControl = 'traffic_light' | 'stop_sign' | 'priority';

export type SeasonType = 'rainy' | 'dry';

export type WeatherType =
  | 'sunny'
  | 'partly_cloudy'
  | 'overcast'
  | 'rain_light'
  | 'rain_heavy'
  | 'storm';

export type AnnualClimate = 'normal' | 'la_nina' | 'el_nino';

export interface CalendarWeatherState {
  dayOfMonth: number; // 1..30
  month: number; // 1..12
  year: number; // e.g. 2026
  season: SeasonType;
  weather: WeatherType;
  annualClimate: AnnualClimate;
  temperatureC: number;
  solarEfficiency: number; // 0.70 when overcast/rain/storm, 1.0 otherwise
  waterDemandMultiplier: number; // 1.15 when hot dry sunny, 1.0 otherwise
  trafficSpeedMultiplier: number; // slowed during rain/storm
}

export const MONTH_NAMES_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
] as const;

/** Indonesia tropical seasons: Musim Hujan (Okt–Mar), Musim Kemarau (Apr–Sep) */
export function getSeasonForMonth(month: number): SeasonType {
  return month >= 10 || month <= 3 ? 'rainy' : 'dry';
}

export function getSeasonLabel(season: SeasonType): string {
  return season === 'rainy' ? 'Musim Hujan' : 'Musim Kemarau';
}

export function getWeatherLabel(weather: WeatherType, season?: SeasonType): string {
  switch (weather) {
    case 'sunny':
      return season === 'dry' ? 'Cerah Terik' : 'Cerah';
    case 'partly_cloudy':
      return 'Berawan Tipis';
    case 'overcast':
      return 'Mendung';
    case 'rain_light':
      return 'Hujan Ringan';
    case 'rain_heavy':
      return 'Hujan Deras';
    case 'storm':
      return 'Badai Petir';
  }
}

export function getAnnualClimateLabel(climate: AnnualClimate): string {
  switch (climate) {
    case 'la_nina':
      return 'Tahun Basah (La Niña)';
    case 'el_nino':
      return 'Kemarau Panjang (El Niño)';
    default:
      return 'Tahun Normal';
  }
}

export function formatCityDate(dayOfMonth: number, month: number, year: number): string {
  const mName = MONTH_NAMES_SHORT[Math.max(0, Math.min(11, month - 1))];
  return `${dayOfMonth} ${mName} ${year}`;
}

export interface TileData {
  x: number;
  z: number;
  type: TileType;
  isRiverBed: boolean;
  elevation: number;
  level: 1 | 2 | 3;
  /** 0 = zoned empty lot, 0.01..0.99 = under construction (tower crane), 1 = built */
  constructionProgress: number;
  residents: number;
  jobs: number;
  visitors: number;
  hasRoadAccess: boolean;
  powered: boolean;
  watered: boolean;
  hasPipe: boolean;
  pipeCovered: boolean;
  sewageConnected: boolean;
  waterWarning: boolean;
  garbage: number; // 0..100 waste accumulation on buildings
  garbageWarning: boolean; // true when garbage > 80%
  landfillFill: number; // 0..100 fill % on landfill anchor tiles
  landfillEmptying: boolean; // true when player toggled "Kosongkan TPA"
  parentX?: number;
  parentZ?: number;
  hasParkAccess: boolean;
  hasSchoolAccess: boolean;
  hasPoliceAccess: boolean;
  hasFireAccess: boolean;
  hasHospitalAccess: boolean;
  highTaxWarning: boolean;
  taxPerDay: number;
  landValue: number; // 0..100
  pollution: number; // 0..100
  traffic: number; // 0..100
  trafficControl?: IntersectionControlMode;
  variant: number; // 0..2 architectural style
  hasTree: boolean;
}

export interface TaxRates {
  residential: number; // 5..20 (%)
  commercial: number; // 5..20 (%)
  industrial: number; // 5..20 (%)
}

export interface RCIDemand {
  residential: number; // 0..100
  commercial: number; // 0..100
  industrial: number; // 0..100
}

export interface BudgetBreakdown {
  taxResidential: number;
  taxCommercial: number;
  taxIndustrial: number;
  recyclingIncome: number;
  recreationIncome: number;
  upkeepRoads: number;
  upkeepUtilities: number;
  upkeepServices: number;
  upkeepParks: number;
  netDaily: number;
}

export interface CityStats {
  cityName: string;
  population: number;
  money: number;
  netIncomePerDay: number;
  happiness: number; // 0..100
  powerSupply: number; // MW
  powerDemand: number; // MW
  waterSupply: number; // m3
  waterDemand: number; // m3
  sewageSupply: number; // m3/hari
  sewageDemand: number; // m3/hari
  waterContaminated: boolean;
  pipeCount: number;
  garbageProduced: number; // ton/hari
  garbageCapacity: number; // ton/hari
  landfillStoredPct: number; // 0..100 (-1 if no landfill)
  landfillCount: number;
  recyclingIncome: number; // $/hari bonus from Pusat Daur Ulang
  recreationIncome: number; // $/hari from Kolam Renang & Stadion
  matchDayActive: boolean; // true during Stadion Kota Hari Pertandingan event
  stadiumCount: number;
  garbageAlertCount: number; // buildings with garbage > 80%
  garbageCleanPct: number; // 0..100
  pollutionAvg: number; // 0..100
  day: number;
  timeOfDay: number; // 0..24 hours
  calendar: CalendarWeatherState;
  rci: RCIDemand;
  taxes: TaxRates;
  budget: BudgetBreakdown;
  buildingCount: number;
  roadCount: number;
  powerCoveragePct: number; // 0..100
  waterCoveragePct: number; // 0..100
  sewageCoveragePct: number; // 0..100
  policeCoveragePct: number; // 0..100
  fireCoveragePct: number; // 0..100
  hospitalCoveragePct: number; // 0..100
  trafficFlow: number; // 0..100 (100 = lancar, 0 = macet total)
  avgLandValue: number; // 0..100
}

export interface AdvisorNotification {
  id: number;
  message: string;
  severity: 'info' | 'warning' | 'success';
  timestamp: number;
}

export interface ToolSpec {
  id: BuildTool;
  category: ToolCategory;
  label: string;
  shortLabel: string;
  cost: number;
  upkeep: number;
  description: string;
  powerOutput?: number;
  waterOutput?: number;
  sewageOutput?: number;
  garbageOutput?: number; // ton/hari
  garbageTrucks?: number;
  footprint?: 1 | 2 | 3;
  serviceRadius?: number;
}

export const TOOL_SPECS: Record<BuildTool, ToolSpec> = {
  inspect: {
    id: 'inspect',
    category: 'inspect',
    label: 'Inspeksi',
    shortLabel: 'Inspeksi',
    cost: 0,
    upkeep: 0,
    description: 'Ketuk bangunan atau jalan untuk melihat detail dan status.',
  },
  road: {
    id: 'road',
    category: 'roads',
    label: 'Jalan 2 Lajur',
    shortLabel: '2 Lajur',
    cost: 25,
    upkeep: 2,
    description: 'Jalan perkotaan 2 lajur dengan kanstin & zebra cross otomatis di persimpangan.',
  },
  road_avenue: {
    id: 'road_avenue',
    category: 'roads',
    label: 'Jalan 4 Lajur (Avenue)',
    shortLabel: '4 Lajur',
    cost: 55,
    upkeep: 5,
    description: 'Jalan protokol 4 lajur bermedian hijau dengan kapasitas tinggi & zebra cross otomatis.',
  },
  highway: {
    id: 'highway',
    category: 'roads',
    label: 'Jalan Tol',
    shortLabel: 'Jalan Tol',
    cost: 90,
    upkeep: 9,
    description: 'Jalan bebas hambatan 4 lajur berkecepatan tinggi dengan pembatas beton.',
  },
  interchange: {
    id: 'interchange',
    category: 'roads',
    label: 'Simpang Susun',
    shortLabel: 'Simpang',
    cost: 320,
    upkeep: 14,
    serviceRadius: 6,
    description: 'Simpang susun layang dengan jalur melengkung untuk mengurai kemacetan.',
  },
  traffic_control: {
    id: 'traffic_control',
    category: 'roads',
    label: 'Atur Lalu Lintas',
    shortLabel: 'Atur Simpang',
    cost: 0,
    upkeep: 0,
    description: 'Ketuk persimpangan mana saja untuk mengubah Lampu Lalu Lintas (APILL), Rambu STOP, atau Prioritas.',
  },
  zone_residential: {
    id: 'zone_residential',
    category: 'zones',
    label: 'Kuas Perumahan',
    shortLabel: 'Perumahan',
    cost: 20,
    upkeep: 0,
    description: 'Geser jari/kursor untuk mengecat banyak petak zona perumahan sekaligus.',
  },
  zone_commercial: {
    id: 'zone_commercial',
    category: 'zones',
    label: 'Kuas Komersial',
    shortLabel: 'Komersial',
    cost: 25,
    upkeep: 0,
    description: 'Geser jari/kursor untuk mengecat zona pertokoan, ruko & perkantoran sekaligus.',
  },
  zone_industrial: {
    id: 'zone_industrial',
    category: 'zones',
    label: 'Kuas Industri',
    shortLabel: 'Industri',
    cost: 25,
    upkeep: 0,
    description: 'Geser jari/kursor untuk mengecat kawasan pabrik & gudang sekaligus.',
  },
  power_wind: {
    id: 'power_wind',
    category: 'utilities',
    label: 'Turbin Angin',
    shortLabel: 'Angin',
    cost: 350,
    upkeep: 18,
    powerOutput: 35,
    serviceRadius: 8,
    description: 'Energi bersih 35 MW tanpa polusi udara.',
  },
  power_solar: {
    id: 'power_solar',
    category: 'utilities',
    label: 'PLTS Surya',
    shortLabel: 'Surya',
    cost: 700,
    upkeep: 30,
    powerOutput: 75,
    serviceRadius: 10,
    description: 'Pembangkit listrik tenaga surya 75 MW ramah lingkungan.',
  },
  power_coal: {
    id: 'power_coal',
    category: 'utilities',
    label: 'PLTU Batubara',
    shortLabel: 'PLTU',
    cost: 900,
    upkeep: 55,
    powerOutput: 150,
    serviceRadius: 12,
    description: 'Daya besar 150 MW, namun menghasilkan polusi tinggi di sekitar.',
  },
  water_pipe: {
    id: 'water_pipe',
    category: 'utilities',
    label: 'Pipa Air & Limbah',
    shortLabel: 'Pipa Bawah',
    cost: 12,
    upkeep: 1,
    serviceRadius: 2,
    description: 'Geser jari untuk menarik pipa bawah tanah (air bersih + limbah) berjangkauan 2 petak.',
  },
  water_tower: {
    id: 'water_tower',
    category: 'utilities',
    label: 'Menara Air',
    shortLabel: 'Menara Air',
    cost: 400,
    upkeep: 20,
    waterOutput: 90,
    serviceRadius: 2,
    description: 'Menyuplai 90 m³/hr air bersih di daratan. Sambungkan ke jaringan pipa bawah tanah.',
  },
  water_pump: {
    id: 'water_pump',
    category: 'utilities',
    label: 'Pompa Air Sungai',
    shortLabel: 'Pompa Sungai',
    cost: 520,
    upkeep: 26,
    waterOutput: 150,
    serviceRadius: 2,
    description: 'Dibangun di tepi sungai (150 m³/hr). Hindari meletakkan di hilir saluran limbah!',
  },
  sewage_drain: {
    id: 'sewage_drain',
    category: 'utilities',
    label: 'Saluran Limbah Sungai',
    shortLabel: 'Saluran Limbah',
    cost: 300,
    upkeep: 14,
    sewageOutput: 120,
    serviceRadius: 2,
    description: 'Pipa pembuangan tepi sungai (120 m³/hr). Murah tapi mencemari air sungai di hilirnya!',
  },
  sewage_treatment: {
    id: 'sewage_treatment',
    category: 'utilities',
    label: 'IPAL Modern (Eco)',
    shortLabel: 'IPAL 2×2',
    cost: 1600,
    upkeep: 68,
    sewageOutput: 360,
    footprint: 2,
    serviceRadius: 3,
    description: 'Instalasi pengolahan limbah 2×2 (360 m³/hr). Butuh listrik, menyaring 90% tanpa polusi sungai.',
  },
  landfill: {
    id: 'landfill',
    category: 'garbage',
    label: 'TPA (Tempat Pembuangan Akhir)',
    shortLabel: 'TPA 2×2',
    cost: 450,
    upkeep: 18,
    garbageOutput: 80,
    garbageTrucks: 2,
    footprint: 2,
    description: 'Penampungan sampah 2×2 murah (2 truk). Menimbulkan polusi tanah & bisa penuh hingga 100%.',
  },
  recycling_center: {
    id: 'recycling_center',
    category: 'garbage',
    label: 'Pusat Daur Ulang',
    shortLabel: 'Daur Ulang 2×2',
    cost: 1250,
    upkeep: 42,
    garbageOutput: 110,
    garbageTrucks: 3,
    footprint: 2,
    description: 'Pengolah sampah 2×2 ramah lingkungan (3 truk, tidak pernah penuh) + bonus pendapatan +$75/hr.',
  },
  waste_to_energy: {
    id: 'waste_to_energy',
    category: 'garbage',
    label: 'PLTSa (Insinerator Listrik)',
    shortLabel: 'PLTSa 2×2',
    cost: 2400,
    upkeep: 95,
    garbageOutput: 240,
    powerOutput: 65,
    garbageTrucks: 3,
    footprint: 2,
    description: 'Insinerator sampah 2×2 berkapasitas besar (240 ton/hr, 3 truk) + bonus listrik 65 MW.',
  },
  hospital: {
    id: 'hospital',
    category: 'services',
    label: 'Rumah Sakit',
    shortLabel: 'RS',
    cost: 1200,
    upkeep: 65,
    serviceRadius: 9,
    description: 'Meningkatkan kesehatan, kebahagiaan, dan nilai tanah.',
  },
  police: {
    id: 'police',
    category: 'services',
    label: 'Kantor Polisi',
    shortLabel: 'Polisi',
    cost: 900,
    upkeep: 48,
    serviceRadius: 8,
    description: 'Menjaga keamanan lingkungan dan mendongkrak nilai properti.',
  },
  fire: {
    id: 'fire',
    category: 'services',
    label: 'Pemadam Kebakaran',
    shortLabel: 'Damkar',
    cost: 850,
    upkeep: 45,
    serviceRadius: 8,
    description: 'Melindungi bangunan dari kebakaran dan menaikkan nilai tanah.',
  },
  school: {
    id: 'school',
    category: 'services',
    label: 'Sekolah Kota',
    shortLabel: 'Sekolah',
    cost: 950,
    upkeep: 50,
    serviceRadius: 8,
    description: 'Meningkatkan pendidikan warga agar bangunan naik ke Level 3.',
  },
  bus_depot: {
    id: 'bus_depot',
    category: 'transport',
    label: 'Depot Bus',
    shortLabel: 'Depot Bus',
    cost: 650,
    upkeep: 34,
    serviceRadius: 10,
    description: 'Menurunkan kemacetan lalu lintas & menghadirkan armada bus kota.',
  },
  metro_entrance: {
    id: 'metro_entrance',
    category: 'transport',
    label: 'Stasiun MRT',
    shortLabel: 'MRT',
    cost: 800,
    upkeep: 40,
    serviceRadius: 9,
    description: 'Pintu masuk kereta bawah tanah modern, sangat efektif mengurai macet.',
  },
  train_station: {
    id: 'train_station',
    category: 'transport',
    label: 'Stasiun Kereta',
    shortLabel: 'Kereta',
    cost: 1100,
    upkeep: 55,
    serviceRadius: 11,
    description: 'Hub kereta penumpang regional yang mendorong pertumbuhan kota.',
  },
  cargo_center: {
    id: 'cargo_center',
    category: 'transport',
    label: 'Pusat Kargo',
    shortLabel: 'Pusat Kargo',
    cost: 1200,
    upkeep: 58,
    serviceRadius: 10,
    description: 'Terminal peti kemas logistik untuk meningkatkan ekspor & pajak industri.',
  },
  harbor: {
    id: 'harbor',
    category: 'transport',
    label: 'Pelabuhan Ferry',
    shortLabel: 'Pelabuhan',
    cost: 1400,
    upkeep: 62,
    serviceRadius: 12,
    description: 'Dermaga kapal penumpang di tepi sungai, menarik wisatawan & nilai tanah.',
  },
  cargo_harbor: {
    id: 'cargo_harbor',
    category: 'transport',
    label: 'Pelabuhan Kargo',
    shortLabel: 'Dermaga Kargo',
    cost: 1650,
    upkeep: 72,
    serviceRadius: 12,
    description: 'Pelabuhan peti kemas sungai dengan derek merah raksasa & kapal kargo.',
  },
  airport: {
    id: 'airport',
    category: 'transport',
    label: 'Bandara Kota',
    shortLabel: 'Bandara',
    cost: 2800,
    upkeep: 110,
    serviceRadius: 16,
    description: 'Bandara internasional dengan garbarata & pesawat melintas di angkasa.',
  },
  space_elevator: {
    id: 'space_elevator',
    category: 'transport',
    label: 'Lift Luar Angkasa',
    shortLabel: 'Space Elev.',
    cost: 5000,
    upkeep: 140,
    serviceRadius: 24,
    description: 'Monumen futuristik ikonik dengan inti energi bercahaya & bonus kota masif.',
  },
  park: {
    id: 'park',
    category: 'parks',
    label: 'Taman Kota Tropis',
    shortLabel: 'Taman Tropis',
    cost: 220,
    upkeep: 10,
    footprint: 1,
    serviceRadius: 4,
    description: 'Taman tropis 1×1 dengan palem & lampu malam. Mengurangi polusi lokal & naikkan Nilai Tanah (radius 4).',
  },
  plaza_fountain: {
    id: 'plaza_fountain',
    category: 'parks',
    label: 'Alun-Alun & Bundaran Air Mancur',
    shortLabel: 'Alun-Alun 2×2',
    cost: 950,
    upkeep: 34,
    footprint: 2,
    serviceRadius: 7,
    description: 'Plaza paving 2×2 dengan air mancur & tugu (radius 7). Mempercepat Level-Up Perumahan & Komersial!',
  },
  aquatic_center: {
    id: 'aquatic_center',
    category: 'parks',
    label: 'Kolam Renang Umum (Arena Akuatik)',
    shortLabel: 'Kolam Renang',
    cost: 1350,
    upkeep: 48,
    footprint: 2,
    serviceRadius: 7,
    description: 'Arena renang 2×2 (radius 7). Tingkatkan Kesehatan & tiket harian (ramai saat Musim Kemarau, butuh air ekstra).',
  },
  library_museum: {
    id: 'library_museum',
    category: 'parks',
    label: 'Perpustakaan & Museum Kota',
    shortLabel: 'Perpus & Museum',
    cost: 1550,
    upkeep: 52,
    footprint: 2,
    serviceRadius: 8,
    description: 'Gedung budaya berkubah 2×2 (radius 8). Tingkatkan Pendidikan, Nilai Tanah & percepat Komersial/Perkantoran.',
  },
  stadium: {
    id: 'stadium',
    category: 'parks',
    label: 'Stadion Kota',
    shortLabel: 'Stadion 3×3',
    cost: 3800,
    upkeep: 145,
    footprint: 3,
    serviceRadius: 14,
    description: 'Stadion sepak bola 3×3 (radius 14) dengan menara sorot malam & event Hari Pertandingan berbonus tiket besar!',
  },
  tree_grove: {
    id: 'tree_grove',
    category: 'parks',
    label: 'Pohon Rimbun',
    shortLabel: 'Pohon',
    cost: 30,
    upkeep: 0,
    serviceRadius: 3,
    description: 'Tanam pohon rindang HD untuk mempercantik kota dan menyaring polusi.',
  },
  street_prop: {
    id: 'street_prop',
    category: 'parks',
    label: 'Properti Kota',
    shortLabel: 'Properti',
    cost: 45,
    upkeep: 1,
    serviceRadius: 3,
    description: 'Kotak surat klasik, bangku taman, lampu hias & pot bunga kota.',
  },
  bulldoze: {
    id: 'bulldoze',
    category: 'bulldoze',
    label: 'Buldoser (Refund 50%)',
    shortLabel: 'Hapus',
    cost: 0,
    upkeep: 0,
    description: 'Hancurkan bangunan, zona, atau jalan & dapatkan pengembalian dana 50%.',
  },
};

export const BRIDGE_COST = 70;
export const AVENUE_BRIDGE_COST = 110;
export const HIGHWAY_BRIDGE_COST = 150;

export function getTileLabel(type: TileType, level?: number): string {
  switch (type) {
    case 'empty':
      return 'Lahan Kosong';
    case 'river':
      return 'Sungai Nusantara';
    case 'road':
      return 'Jalan 2 Lajur';
    case 'road_avenue':
      return 'Jalan 4 Lajur (Avenue)';
    case 'bridge':
      return level === 3
        ? 'Jembatan Tol'
        : level === 2
          ? 'Jembatan 4 Lajur'
          : 'Jembatan Sungai';
    case 'highway':
      return 'Jalan Tol';
    case 'interchange':
      return 'Simpang Susun Layang';
    case 'residential':
      return level === 3
        ? 'Apartemen Modern'
        : level === 2
          ? 'Rumah Townhouse'
          : 'Rumah Tinggal';
    case 'commercial':
      return level === 3
        ? 'Menara Kaca Modern'
        : level === 2
          ? 'Gedung Perkantoran'
          : 'Ruko Komersial';
    case 'industrial':
      return level === 3
        ? 'Kompleks Industri Besar'
        : level === 2
          ? 'Pabrik Manufaktur'
          : 'Gudang Logistik';
    case 'power_wind':
      return 'Turbin Angin';
    case 'power_coal':
      return 'PLTU Batubara';
    case 'power_solar':
      return 'PLTS Surya';
    case 'water_tower':
      return 'Menara Air';
    case 'water_pump':
      return 'Stasiun Pompa Air Sungai';
    case 'sewage_drain':
      return 'Saluran Pembuangan Limbah';
    case 'sewage_treatment':
    case 'sewage_treatment_part':
      return 'IPAL Modern (Eco 2×2)';
    case 'landfill':
    case 'landfill_part':
      return 'TPA (Tempat Pembuangan Akhir 2×2)';
    case 'recycling_center':
    case 'recycling_center_part':
      return 'Pusat Daur Ulang (2×2)';
    case 'waste_to_energy':
    case 'waste_to_energy_part':
      return 'PLTSa / Insinerator (2×2)';
    case 'hospital':
      return 'Rumah Sakit Kota';
    case 'police':
      return 'Kantor Polisi';
    case 'fire':
      return 'Pos Pemadam Kebakaran';
    case 'school':
      return 'Sekolah Negeri';
    case 'park':
      return 'Taman Kota Tropis (1×1)';
    case 'plaza_fountain':
    case 'plaza_fountain_part':
      return 'Alun-Alun & Air Mancur (2×2)';
    case 'aquatic_center':
    case 'aquatic_center_part':
      return 'Kolam Renang / Arena Akuatik (2×2)';
    case 'library_museum':
    case 'library_museum_part':
      return 'Perpustakaan & Museum Kota (2×2)';
    case 'stadium':
    case 'stadium_part':
      return 'Stadion Kota (3×3)';
    case 'tree_grove':
      return 'Pohon Rimbun HD';
    case 'street_prop':
      return 'Properti & Kotak Surat';
    case 'bus_depot':
      return 'Depot Bus Kota';
    case 'metro_entrance':
      return 'Stasiun MRT Bawah Tanah';
    case 'train_station':
      return 'Stasiun Kereta Api';
    case 'cargo_center':
      return 'Pusat Logistik Kargo';
    case 'harbor':
      return 'Pelabuhan Penumpang';
    case 'cargo_harbor':
      return 'Pelabuhan Kargo Sungai';
    case 'airport':
      return 'Bandara Internasional';
    case 'space_elevator':
      return 'Lift Luar Angkasa';
  }
}

export interface SerializedCity {
  version: number;
  gridSize?: number;
  cityName: string;
  money: number;
  day: number;
  timeOfDay: number;
  dayOfMonth?: number;
  month?: number;
  year?: number;
  weather?: WeatherType;
  annualClimate?: AnnualClimate;
  taxes: TaxRates;
  pipes?: Array<[number, number]>;
  tiles: Array<{
    x: number;
    z: number;
    type: TileType;
    level: 1 | 2 | 3;
    cp: number;
    v: number;
    tr: boolean;
    lf?: number;
    le?: boolean;
    gb?: number;
    tc?: 'tl' | 'st' | 'pr';
  }>;
}
