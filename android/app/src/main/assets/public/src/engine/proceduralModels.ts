import * as THREE from 'three';
import { HIGHWAY_Z, MAP_OFFSET, TILE_SIZE, TileData, TileType } from '../types/city';
import { getRiverCenterX } from './simulation';

export interface AnimatedHooks {
  craneJibs: THREE.Object3D[];
  turbineRotors: THREE.Object3D[];
  radarDishes: THREE.Object3D[];
  elevatorCores: THREE.Object3D[];
  smokePositions: THREE.Vector3[];
  landfillMounds: Array<{ x: number; z: number; mesh: THREE.Object3D }>;
  parkPalms: Array<{ x: number; y: number; z: number; scale: number; rot: number }>;
}

export class MaterialLibrary {
  public readonly maxAniso: number;
  private textures: THREE.Texture[] = [];
  private materials: THREE.Material[] = [];

  // Shared Full HD PBR Materials (Indonesian Urban Palette)
  public readonly concrete: THREE.MeshStandardMaterial;
  public readonly darkConcrete: THREE.MeshStandardMaterial;
  public readonly sidewalk: THREE.MeshStandardMaterial;
  public readonly asphaltPlain: THREE.MeshStandardMaterial;
  public readonly terracotta: THREE.MeshStandardMaterial;
  public readonly slateRoof: THREE.MeshStandardMaterial;
  public readonly spandekBlue: THREE.MeshStandardMaterial;
  public readonly spandekMaroon: THREE.MeshStandardMaterial;
  public readonly warmPlaster: THREE.MeshStandardMaterial;
  public readonly creamWall: THREE.MeshStandardMaterial;
  public readonly brickWall: THREE.MeshStandardMaterial;
  public readonly stoneCladding: THREE.MeshStandardMaterial;
  public readonly woodPost: THREE.MeshStandardMaterial;
  public readonly brushedSteel: THREE.MeshStandardMaterial;
  public readonly darkSteel: THREE.MeshStandardMaterial;
  public readonly craneYellow: THREE.MeshStandardMaterial;
  public readonly craneRed: THREE.MeshStandardMaterial;
  public readonly solarBlue: THREE.MeshStandardMaterial;
  public readonly waterTankBlue: THREE.MeshStandardMaterial;
  public readonly sewageMud: THREE.MeshStandardMaterial;
  public readonly ecoGreen: THREE.MeshStandardMaterial;
  public readonly aerationWater: THREE.MeshStandardMaterial;
  public readonly landfillDirt: THREE.MeshStandardMaterial;
  public readonly landfillTrash: THREE.MeshStandardMaterial;
  public readonly recycleSignMat: THREE.MeshStandardMaterial;
  public readonly torenOrange: THREE.MeshStandardMaterial;
  public readonly transitOrange: THREE.MeshStandardMaterial;
  public readonly transitBlue: THREE.MeshStandardMaterial;
  public readonly transitYellow: THREE.MeshStandardMaterial;
  public readonly glassOffice: THREE.MeshPhysicalMaterial;
  public readonly glassSkyscraper: THREE.MeshPhysicalMaterial;
  public readonly glassCurvedTeal: THREE.MeshPhysicalMaterial;
  public readonly energyCyan: THREE.MeshStandardMaterial;
  public readonly windowGlowWarm: THREE.MeshStandardMaterial;
  public readonly windowGlowCool: THREE.MeshStandardMaterial;
  public readonly hospitalWhite: THREE.MeshStandardMaterial;
  public readonly hospitalRed: THREE.MeshStandardMaterial;
  public readonly policeNavy: THREE.MeshStandardMaterial;
  public readonly fireRed: THREE.MeshStandardMaterial;
  public readonly schoolOchre: THREE.MeshStandardMaterial;
  public readonly parkGrass: THREE.MeshStandardMaterial;
  public readonly parkStone: THREE.MeshStandardMaterial;
  public readonly bronzeStatue: THREE.MeshStandardMaterial;
  public readonly treeTrunk: THREE.MeshStandardMaterial;
  public readonly treeCanopyA: THREE.MeshStandardMaterial;
  public readonly treeCanopyB: THREE.MeshStandardMaterial;
  public readonly treeCanopyC: THREE.MeshStandardMaterial;
  public readonly zoneResMat: THREE.MeshStandardMaterial;
  public readonly zoneComMat: THREE.MeshStandardMaterial;
  public readonly zoneIndMat: THREE.MeshStandardMaterial;
  public readonly lampGlowMat: THREE.MeshStandardMaterial;
  public readonly poolWaterMat: THREE.MeshStandardMaterial;
  public readonly fountainWaterMat: THREE.MeshStandardMaterial;
  public readonly fountainWarmGlowMat: THREE.MeshStandardMaterial;
  public readonly stadiumPitchMat: THREE.MeshStandardMaterial;
  public readonly floodlightGlowMat: THREE.MeshStandardMaterial;
  public readonly museumDomeMat: THREE.MeshStandardMaterial;

  // Shipping Container vibrant PBR materials
  public readonly containerMats: THREE.MeshStandardMaterial[];

  // Full HD 1024x1024 Indonesian Facades (albedo + bump + night emissive window mask)
  public readonly resFacadeMats: THREE.MeshStandardMaterial[];
  public readonly rukoFacadeMats: THREE.MeshStandardMaterial[];
  public readonly comFacadeMats: THREE.MeshStandardMaterial[];
  public readonly indFacadeMat: THREE.MeshStandardMaterial;

  // Full HD Terrain detail textures
  public readonly terrainDetailTex: THREE.CanvasTexture;
  public readonly terrainBumpTex: THREE.CanvasTexture;

  // Road bitmask (0..15) per style ('two_lane' | 'avenue' | 'highway') & External Highway Full HD materials
  private roadMaskMaterials = new Map<string, THREE.MeshStandardMaterial>();
  public readonly highwayMat: THREE.MeshStandardMaterial;
  private currentRoadWetness = 0;

  // Shared APILL Traffic Light & Indonesian 256x256 Road Sign Materials (Android InstancedMesh)
  public readonly tlHousingMat: THREE.MeshStandardMaterial;
  public readonly tlRedMat: THREE.MeshStandardMaterial;
  public readonly tlYellowMat: THREE.MeshStandardMaterial;
  public readonly tlGreenMat: THREE.MeshStandardMaterial;
  public readonly signPoleMat: THREE.MeshStandardMaterial;
  public readonly signStopMat: THREE.MeshStandardMaterial;
  public readonly signSchoolMat: THREE.MeshStandardMaterial;
  public readonly signSpeedMat: THREE.MeshStandardMaterial;
  public readonly signDirectionMat: THREE.MeshStandardMaterial;

  // Shared high-detail base geometries
  public readonly unitBox = new THREE.BoxGeometry(1, 1, 1);
  public readonly unitCyl = new THREE.CylinderGeometry(0.5, 0.5, 1, 18);
  public readonly unitCone = new THREE.ConeGeometry(0.5, 1, 12);
  public readonly unitSphere = new THREE.SphereGeometry(0.5, 16, 12);
  public readonly unitFoliage = new THREE.DodecahedronGeometry(0.5, 1);

  constructor(maxAniso: number) {
    this.maxAniso = Math.min(Math.max(1, maxAniso), 4);

    const concreteBump = this.createNoiseBumpTexture(512, 18);
    const roofBump = this.createRoofTileBumpTexture(512);
    const corrugatedBump = this.createCorrugatedBumpTexture(512);
    const grassDetail = this.createTerrainDetailTextures();
    this.terrainDetailTex = grassDetail.albedo;
    this.terrainBumpTex = grassDetail.bump;

    this.concrete = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xc5cbd4,
        roughness: 0.85,
        metalness: 0.06,
        bumpMap: concreteBump,
        bumpScale: 0.018,
      }),
    );
    this.darkConcrete = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x56606d,
        roughness: 0.88,
        metalness: 0.08,
        bumpMap: concreteBump,
        bumpScale: 0.022,
      }),
    );
    this.sidewalk = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xd0d5dd,
        roughness: 0.84,
        metalness: 0.04,
        bumpMap: concreteBump,
        bumpScale: 0.015,
      }),
    );
    this.asphaltPlain = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x2b313b,
        roughness: 0.9,
        metalness: 0.05,
        bumpMap: concreteBump,
        bumpScale: 0.024,
      }),
    );
    // Authentic Indonesian clay terracotta roof tiles (genteng tanah liat)
    this.terracotta = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xc85630,
        roughness: 0.72,
        metalness: 0.04,
        bumpMap: roofBump,
        bumpScale: 0.036,
      }),
    );
    this.slateRoof = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x3b4758,
        roughness: 0.66,
        metalness: 0.2,
        bumpMap: roofBump,
        bumpScale: 0.026,
      }),
    );
    // Corrugated steel spandek roofs iconic to Indonesian industrial estates (Cikarang/Rungkut)
    this.spandekBlue = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x265b8c,
        roughness: 0.48,
        metalness: 0.44,
        bumpMap: corrugatedBump,
        bumpScale: 0.035,
      }),
    );
    this.spandekMaroon = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x8f2d2d,
        roughness: 0.5,
        metalness: 0.4,
        bumpMap: corrugatedBump,
        bumpScale: 0.035,
      }),
    );
    this.warmPlaster = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf2e7d5,
        roughness: 0.82,
        metalness: 0.02,
        bumpMap: concreteBump,
        bumpScale: 0.012,
      }),
    );
    this.creamWall = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xe7ebf0,
        roughness: 0.76,
        metalness: 0.05,
        bumpMap: concreteBump,
        bumpScale: 0.012,
      }),
    );
    this.brickWall = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xb05b45,
        roughness: 0.84,
        metalness: 0.04,
        bumpMap: roofBump,
        bumpScale: 0.026,
      }),
    );
    // Natural Javanese gray Andesite stone accent (batu alam minimalis)
    this.stoneCladding = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x676f78,
        roughness: 0.88,
        metalness: 0.06,
        bumpMap: roofBump,
        bumpScale: 0.032,
      }),
    );
    this.woodPost = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x73492a,
        roughness: 0.85,
        metalness: 0.03,
        bumpMap: concreteBump,
        bumpScale: 0.02,
      }),
    );
    this.brushedSteel = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xd6dfe9, roughness: 0.24, metalness: 0.86 }),
    );
    this.darkSteel = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x2f3c4e, roughness: 0.32, metalness: 0.78 }),
    );
    this.craneYellow = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xf7bb1b, roughness: 0.36, metalness: 0.38 }),
    );
    this.craneRed = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xd93829, roughness: 0.38, metalness: 0.36 }),
    );
    this.solarBlue = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x123b74, roughness: 0.14, metalness: 0.82 }),
    );
    this.waterTankBlue = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x2e82c4, roughness: 0.34, metalness: 0.45 }),
    );
    this.sewageMud = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x6b5328, roughness: 0.3, metalness: 0.12 }),
    );
    this.ecoGreen = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x1e8e68, roughness: 0.44, metalness: 0.18 }),
    );
    this.aerationWater = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x22a6b3, roughness: 0.18, metalness: 0.16 }),
    );
    this.landfillDirt = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x6f5a3e,
        roughness: 0.94,
        metalness: 0.02,
        bumpMap: concreteBump,
        bumpScale: 0.032,
      }),
    );
    this.landfillTrash = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x827b60,
        roughness: 0.88,
        metalness: 0.06,
        bumpMap: concreteBump,
        bumpScale: 0.04,
      }),
    );
    this.recycleSignMat = this.createRecycleSignMaterial();
    this.poolWaterMat = this.createSwimmingPoolMaterial();
    this.fountainWaterMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: new THREE.Color(0x0ea5e9),
        emissiveIntensity: 0.12,
        roughness: 0.14,
        metalness: 0.22,
      }),
    );
    this.fountainWarmGlowMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xfef3c7,
        emissive: new THREE.Color(0xfbbf24),
        emissiveIntensity: 0.0,
        roughness: 0.25,
      }),
    );
    this.stadiumPitchMat = this.createStadiumPitchMaterial();
    this.floodlightGlowMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf8fafc,
        emissive: new THREE.Color(0xfff7ed),
        emissiveIntensity: 0.15,
        roughness: 0.18,
      }),
    );
    this.museumDomeMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x3f8f82,
        roughness: 0.36,
        metalness: 0.42,
      }),
    );
    // Iconic Indonesian orange rooftop water tank (toren air oranye!)
    this.torenOrange = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xea6a18, roughness: 0.38, metalness: 0.14 }),
    );
    this.transitOrange = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.42, metalness: 0.24 }),
    );
    this.transitBlue = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x1d63dc, roughness: 0.38, metalness: 0.34 }),
    );
    this.transitYellow = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.48, metalness: 0.2 }),
    );
    this.glassOffice = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x6eaad0,
        roughness: 0.12,
        metalness: 0.58,
        clearcoat: 0.95,
        clearcoatRoughness: 0.08,
        emissive: new THREE.Color(0x9ed7ff),
        emissiveIntensity: 0,
      }),
    );
    this.glassSkyscraper = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x3b7ca8,
        roughness: 0.08,
        metalness: 0.76,
        clearcoat: 1.0,
        clearcoatRoughness: 0.06,
        emissive: new THREE.Color(0xc2ebff),
        emissiveIntensity: 0,
      }),
    );
    this.glassCurvedTeal = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x4ca9c7,
        roughness: 0.1,
        metalness: 0.65,
        clearcoat: 1.0,
        clearcoatRoughness: 0.06,
        emissive: new THREE.Color(0x7be0ff),
        emissiveIntensity: 0.12,
      }),
    );
    this.energyCyan = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x38e8ff,
        roughness: 0.15,
        metalness: 0.2,
        emissive: new THREE.Color(0x22d3ee),
        emissiveIntensity: 1.4,
      }),
    );
    this.windowGlowWarm = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x223042,
        roughness: 0.18,
        metalness: 0.55,
        emissive: new THREE.Color(0xffcc6e),
        emissiveIntensity: 0,
      }),
    );
    this.windowGlowCool = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x203954,
        roughness: 0.16,
        metalness: 0.6,
        emissive: new THREE.Color(0x96dbff),
        emissiveIntensity: 0,
      }),
    );
    this.hospitalWhite = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xf4f7fb, roughness: 0.58, metalness: 0.08 }),
    );
    this.hospitalRed = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xdc2626,
        roughness: 0.42,
        metalness: 0.12,
        emissive: new THREE.Color(0xdc2626),
        emissiveIntensity: 0.2,
      }),
    );
    this.policeNavy = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x1b3860, roughness: 0.48, metalness: 0.3 }),
    );
    this.fireRed = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.56, metalness: 0.15 }),
    );
    this.schoolOchre = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xdfa85c, roughness: 0.75, metalness: 0.05 }),
    );
    this.parkGrass = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x4d9946,
        roughness: 0.9,
        metalness: 0.02,
        bumpMap: concreteBump,
        bumpScale: 0.016,
      }),
    );
    this.parkStone = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xdad7cf,
        roughness: 0.8,
        metalness: 0.05,
        bumpMap: concreteBump,
        bumpScale: 0.015,
      }),
    );
    this.bronzeStatue = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x85704e, roughness: 0.3, metalness: 0.82 }),
    );
    this.treeTrunk = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x5c3f2a,
        roughness: 0.92,
        metalness: 0.0,
        bumpMap: concreteBump,
        bumpScale: 0.03,
      }),
    );
    this.treeCanopyA = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x2c6f33, roughness: 0.84, metalness: 0.02 }),
    );
    this.treeCanopyB = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x468f3f, roughness: 0.82, metalness: 0.02 }),
    );
    this.treeCanopyC = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x5fa648, roughness: 0.8, metalness: 0.02 }),
    );
    this.zoneResMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x22c55e,
        roughness: 0.82,
        metalness: 0.05,
        transparent: true,
        opacity: 0.62,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
    );
    this.zoneComMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x3b82f6,
        roughness: 0.82,
        metalness: 0.05,
        transparent: true,
        opacity: 0.62,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
    );
    this.zoneIndMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xeab308,
        roughness: 0.82,
        metalness: 0.05,
        transparent: true,
        opacity: 0.62,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
    );
    this.lampGlowMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xfff5d6,
        roughness: 0.25,
        metalness: 0.1,
        emissive: new THREE.Color(0xffca68),
        emissiveIntensity: 0,
      }),
    );

    this.containerMats = [
      this.trackMat(new THREE.MeshStandardMaterial({ color: 0xd94136, roughness: 0.52, metalness: 0.32, bumpMap: corrugatedBump, bumpScale: 0.024 })),
      this.trackMat(new THREE.MeshStandardMaterial({ color: 0x246eb9, roughness: 0.52, metalness: 0.32, bumpMap: corrugatedBump, bumpScale: 0.024 })),
      this.trackMat(new THREE.MeshStandardMaterial({ color: 0x1c9c8c, roughness: 0.52, metalness: 0.32, bumpMap: corrugatedBump, bumpScale: 0.024 })),
      this.trackMat(new THREE.MeshStandardMaterial({ color: 0xe58f24, roughness: 0.52, metalness: 0.32, bumpMap: corrugatedBump, bumpScale: 0.024 })),
    ];

    // Full HD 1024x1024 Indonesian Residential / Apartment Facades (warm cream, sage-white, terracotta accent)
    this.resFacadeMats = [
      this.createHDFacadeMaterial('#f2e8d9', '#ffd17a', 5, 7, 0.66, 0.1, '#d97736'),
      this.createHDFacadeMaterial('#e4ece8', '#ffe39f', 6, 9, 0.6, 0.14, '#2a8c72'),
      this.createHDFacadeMaterial('#e8e2d8', '#ffc86e', 6, 11, 0.56, 0.16, '#c85a32'),
    ];

    // Full HD 1024x1024 Indonesian Ruko / Minimarket / Shophouse Facades!
    this.rukoFacadeMats = [
      this.createHDRukoMaterial('#f5efe6', '#d92b2b', '#f5b718', '#1d5ec4'), // Minimarket Red-Yellow-Blue strip
      this.createHDRukoMaterial('#eef3f7', '#1a68c4', '#e53935', '#f5b718'), // Blue-Red-Yellow Indonesian retail
      this.createHDRukoMaterial('#f4ebe0', '#16855c', '#e69b24', '#ffffff'), // Apotek / Kedai Kopi Nusantara
    ];

    // Full HD 1024x1024 Indonesian SCBD / Sudirman Office & Skyscraper Facades
    this.comFacadeMats = [
      this.createHDFacadeMaterial('#477096', '#b0e0ff', 7, 11, 0.18, 0.64, '#e2e8f0'),
      this.createHDFacadeMaterial('#325c82', '#ccf0ff', 8, 13, 0.14, 0.74, '#f59e0b'),
      this.createHDFacadeMaterial('#5c7388', '#fff2c8', 6, 9, 0.24, 0.52, '#38bdf8'),
    ];

    // Full HD 1024x1024 Indonesian Industrial Estate Facade (plaster + blue/gray trim + clerestory vents)
    this.indFacadeMat = this.createHDIndustrialMaterial();

    this.highwayMat = this.createHDHighwayMaterial();

    // APILL Traffic Light & 256x256 Procedural Indonesian Road Sign Materials
    this.tlHousingMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x181f29,
        roughness: 0.48,
        metalness: 0.42,
      }),
    );
    this.tlRedMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xff3b30,
        emissive: new THREE.Color(0xff1e1e),
        emissiveIntensity: 1.5,
        roughness: 0.18,
        metalness: 0.08,
      }),
    );
    this.tlYellowMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xfacc15,
        emissive: new THREE.Color(0xf59e0b),
        emissiveIntensity: 1.5,
        roughness: 0.18,
        metalness: 0.08,
      }),
    );
    this.tlGreenMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x22c55e,
        emissive: new THREE.Color(0x10ff66),
        emissiveIntensity: 1.5,
        roughness: 0.18,
        metalness: 0.08,
      }),
    );
    this.signPoleMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x9aa6b5,
        roughness: 0.34,
        metalness: 0.72,
      }),
    );
    this.signStopMat = this.createSignMaterial('stop');
    this.signSchoolMat = this.createSignMaterial('school');
    this.signSpeedMat = this.createSignMaterial('speed');
    this.signDirectionMat = this.createSignMaterial('direction');
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    this.materials.push(m);
    return m;
  }

  private createNoiseBumpTexture(size: number, contrast: number): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    const img = ctx.createImageData(size, size);
    const data = img.data;
    let seed = 1337;
    for (let i = 0; i < data.length; i += 4) {
      seed = (seed * 16807) % 2147483647;
      const n = 128 + ((seed & 255) / 255 - 0.5) * contrast * 2;
      data[i] = n;
      data[i + 1] = n;
      data[i + 2] = n;
      data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 2);
    tex.anisotropy = this.maxAniso;
    this.textures.push(tex);
    return tex;
  }

  private createRoofTileBumpTexture(size: number): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, size, size);
    const rows = 26;
    const cols = 18;
    const rh = size / rows;
    const cw = size / cols;
    for (let r = 0; r < rows; r++) {
      const grad = ctx.createLinearGradient(0, r * rh, 0, (r + 1) * rh);
      grad.addColorStop(0, '#c8c8c8');
      grad.addColorStop(0.84, '#707070');
      grad.addColorStop(1, '#2a2a2a');
      ctx.fillStyle = grad;
      ctx.fillRect(0, r * rh, size, rh);
      ctx.strokeStyle = 'rgba(25,25,25,0.48)';
      ctx.lineWidth = 2;
      for (let c = 0; c < cols; c++) {
        const ox = (r % 2) * (cw * 0.5);
        ctx.strokeRect((c * cw + ox) % size, r * rh, cw, rh);
      }
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = this.maxAniso;
    this.textures.push(tex);
    return tex;
  }

  private createCorrugatedBumpTexture(size: number): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    const ribs = 32;
    const rw = size / ribs;
    for (let i = 0; i < ribs; i++) {
      const grad = ctx.createLinearGradient(i * rw, 0, (i + 1) * rw, 0);
      grad.addColorStop(0, '#303030');
      grad.addColorStop(0.5, '#dcdcdc');
      grad.addColorStop(1, '#303030');
      ctx.fillStyle = grad;
      ctx.fillRect(i * rw, 0, rw, size);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = this.maxAniso;
    this.textures.push(tex);
    return tex;
  }

  private createTerrainDetailTextures(): { albedo: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
    const size = 512;
    const aCanvas = document.createElement('canvas');
    aCanvas.width = size;
    aCanvas.height = size;
    const actx = aCanvas.getContext('2d')!;

    const bCanvas = document.createElement('canvas');
    bCanvas.width = size;
    bCanvas.height = size;
    const bctx = bCanvas.getContext('2d')!;

    actx.fillStyle = '#efefef';
    actx.fillRect(0, 0, size, size);
    bctx.fillStyle = '#808080';
    bctx.fillRect(0, 0, size, size);

    for (let i = 0; i < 4200; i++) {
      const x = (i * 73.13) % size;
      const y = (i * 191.71) % size;
      const shade = i % 3 === 0 ? 228 : i % 3 === 1 ? 248 : 214;
      actx.fillStyle = `rgb(${shade},${Math.min(255, shade + 6)},${shade - 4})`;
      actx.fillRect(x, y, 2, 5);

      const bVal = i % 2 === 0 ? 158 : 102;
      bctx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
      bctx.fillRect(x, y, 2, 4);
    }

    const albedo = new THREE.CanvasTexture(aCanvas);
    albedo.colorSpace = THREE.SRGBColorSpace;
    albedo.wrapS = THREE.RepeatWrapping;
    albedo.wrapT = THREE.RepeatWrapping;
    albedo.repeat.set(28, 28);
    albedo.anisotropy = this.maxAniso;

    const bump = new THREE.CanvasTexture(bCanvas);
    bump.wrapS = THREE.RepeatWrapping;
    bump.wrapT = THREE.RepeatWrapping;
    bump.repeat.set(28, 28);
    bump.anisotropy = this.maxAniso;

    this.textures.push(albedo, bump);
    return { albedo, bump };
  }

  /** Full HD 1024x1024 Indonesian Ruko / Minimarket Storefront Facade */
  private createHDRukoMaterial(
    wallHex: string,
    stripeA: string,
    stripeB: string,
    stripeC: string,
  ): THREE.MeshStandardMaterial {
    const w = 1024;
    const h = 1024;
    const aCanvas = document.createElement('canvas');
    aCanvas.width = w;
    aCanvas.height = h;
    const actx = aCanvas.getContext('2d')!;

    const eCanvas = document.createElement('canvas');
    eCanvas.width = w;
    eCanvas.height = h;
    const ectx = eCanvas.getContext('2d')!;

    actx.fillStyle = wallHex;
    actx.fillRect(0, 0, w, h);
    ectx.fillStyle = '#000000';
    ectx.fillRect(0, 0, w, h);

    // 2 Ruko bays side by side with concrete dividing pilasters
    actx.fillStyle = '#cbd5e1';
    actx.fillRect(0, 0, 32, h);
    actx.fillRect(w / 2 - 18, 0, 36, h);
    actx.fillRect(w - 32, 0, 32, h);

    // Ground floor shopfront (bottom 40% of canvas)
    const gfTop = Math.floor(h * 0.58);
    // Iconic Indonesian bright 3-stripe fascia signage band!
    actx.fillStyle = stripeA;
    actx.fillRect(32, gfTop - 74, w - 64, 28);
    actx.fillStyle = stripeB;
    actx.fillRect(32, gfTop - 46, w - 64, 22);
    actx.fillStyle = stripeC;
    actx.fillRect(32, gfTop - 24, w - 64, 22);

    // Bright illuminated storefront sign glow at night
    ectx.fillStyle = '#fff5d6';
    ectx.fillRect(42, gfTop - 68, w - 84, 56);

    // Ground floor glass doors & rolling shutter bay
    for (const bx of [54, w / 2 + 34]) {
      const bw = w / 2 - 88;
      const bh = h - gfTop - 24;
      // Glass storefront bay
      const gGrad = actx.createLinearGradient(bx, gfTop + 14, bx, gfTop + bh);
      gGrad.addColorStop(0, '#1e3952');
      gGrad.addColorStop(1, '#2b5272');
      actx.fillStyle = gGrad;
      actx.fillRect(bx, gfTop + 14, bw, bh);
      // Warm glowing interior merchandise light at night
      ectx.fillStyle = '#ffe5a8';
      ectx.fillRect(bx + 12, gfTop + 26, bw - 24, bh - 24);
      // Aluminum mullions
      actx.fillStyle = '#e2e8f0';
      actx.fillRect(bx + bw * 0.33, gfTop + 14, 10, bh);
      actx.fillRect(bx + bw * 0.66, gfTop + 14, 10, bh);
    }

    // Upper floor Ruko residential/office windows (2 rows)
    for (let r = 0; r < 2; r++) {
      const wy = 95 + r * 200;
      for (const bx of [76, w / 2 + 56]) {
        const ww = w / 2 - 132;
        const wh = 122;
        actx.fillStyle = '#243b55';
        actx.fillRect(bx, wy, ww, wh);
        actx.strokeStyle = '#94a3b8';
        actx.lineWidth = 8;
        actx.strokeRect(bx, wy, ww, wh);
        // Window vertical mullions
        actx.fillStyle = '#cbd5e1';
        actx.fillRect(bx + ww * 0.5 - 4, wy, 8, wh);
        // Night glow on upper windows
        if ((r + bx) % 2 === 0 || r === 1) {
          ectx.fillStyle = '#ffd580';
          ectx.fillRect(bx + 6, wy + 6, ww - 12, wh - 12);
        }
      }
    }

    const albedo = new THREE.CanvasTexture(aCanvas);
    albedo.colorSpace = THREE.SRGBColorSpace;
    albedo.anisotropy = this.maxAniso;
    const emissive = new THREE.CanvasTexture(eCanvas);
    emissive.colorSpace = THREE.SRGBColorSpace;
    emissive.anisotropy = this.maxAniso;
    this.textures.push(albedo, emissive);

    return this.trackMat(
      new THREE.MeshStandardMaterial({
        map: albedo,
        emissive: new THREE.Color(0xffe8b5),
        emissiveMap: emissive,
        emissiveIntensity: 0,
        roughness: 0.62,
        metalness: 0.14,
      }),
    );
  }

  /** Full HD 1024x1024 Indonesian Industrial Estate Wall Texture */
  private createHDIndustrialMaterial(): THREE.MeshStandardMaterial {
    const w = 1024;
    const h = 1024;
    const aCanvas = document.createElement('canvas');
    aCanvas.width = w;
    aCanvas.height = h;
    const actx = aCanvas.getContext('2d')!;

    const eCanvas = document.createElement('canvas');
    eCanvas.width = w;
    eCanvas.height = h;
    const ectx = eCanvas.getContext('2d')!;

    // Lower concrete wall + upper corrugated steel cladding (classic Indonesian factory!)
    actx.fillStyle = '#d4dae0';
    actx.fillRect(0, 0, w, h);
    actx.fillStyle = '#7b8794';
    actx.fillRect(0, 0, w, h * 0.48);

    // Corrugated vertical panel lines on upper metal wall
    actx.fillStyle = 'rgba(15, 23, 42, 0.14)';
    for (let x = 0; x < w; x += 28) {
      actx.fillRect(x, 0, 8, h * 0.48);
    }

    // Blue/Yellow Indonesian factory safety stripe mid-band
    actx.fillStyle = '#1e5b96';
    actx.fillRect(0, h * 0.46, w, 34);
    actx.fillStyle = '#f5b718';
    actx.fillRect(0, h * 0.495, w, 14);

    ectx.fillStyle = '#000000';
    ectx.fillRect(0, 0, w, h);

    // High industrial clerestory windows
    const cols = 6;
    const cw = w / cols;
    for (let c = 0; c < cols; c++) {
      const wx = c * cw + 26;
      const wy = h * 0.16;
      const ww = cw - 52;
      const wh = 120;
      actx.fillStyle = '#25394d';
      actx.fillRect(wx, wy, ww, wh);
      ectx.fillStyle = '#ffcb6b';
      ectx.fillRect(wx + 4, wy + 4, ww - 8, wh - 8);
    }

    const albedo = new THREE.CanvasTexture(aCanvas);
    albedo.colorSpace = THREE.SRGBColorSpace;
    albedo.anisotropy = this.maxAniso;
    const emissive = new THREE.CanvasTexture(eCanvas);
    emissive.colorSpace = THREE.SRGBColorSpace;
    emissive.anisotropy = this.maxAniso;
    this.textures.push(albedo, emissive);

    return this.trackMat(
      new THREE.MeshStandardMaterial({
        map: albedo,
        emissive: new THREE.Color(0xffc966),
        emissiveMap: emissive,
        emissiveIntensity: 0,
        roughness: 0.72,
        metalness: 0.28,
      }),
    );
  }

  private createHDFacadeMaterial(
    baseHex: string,
    glowHex: string,
    cols: number,
    rows: number,
    roughness: number,
    metalness: number,
    accentHex: string,
  ): THREE.MeshStandardMaterial {
    const w = 1024;
    const h = 1024;

    const albedoCanvas = document.createElement('canvas');
    albedoCanvas.width = w;
    albedoCanvas.height = h;
    const actx = albedoCanvas.getContext('2d')!;

    const emissiveCanvas = document.createElement('canvas');
    emissiveCanvas.width = w;
    emissiveCanvas.height = h;
    const ectx = emissiveCanvas.getContext('2d')!;

    const bumpCanvas = document.createElement('canvas');
    bumpCanvas.width = w;
    bumpCanvas.height = h;
    const bctx = bumpCanvas.getContext('2d')!;

    actx.fillStyle = baseHex;
    actx.fillRect(0, 0, w, h);
    bctx.fillStyle = '#c8c8c8';
    bctx.fillRect(0, 0, w, h);

    // Indonesian modern apartment/tower vertical accent stripe
    actx.fillStyle = accentHex;
    actx.fillRect(0, 0, 26, h);
    actx.fillRect(w - 26, 0, 26, h);

    const cellW = w / cols;
    const cellH = h / rows;

    ectx.fillStyle = '#000000';
    ectx.fillRect(0, 0, w, h);

    for (let r = 0; r < rows; r++) {
      actx.fillStyle = 'rgba(15, 23, 42, 0.16)';
      actx.fillRect(0, r * cellH, w, 10);
      actx.fillStyle = 'rgba(255, 255, 255, 0.2)';
      actx.fillRect(0, r * cellH + 10, w, 4);

      bctx.fillStyle = '#e8e8e8';
      bctx.fillRect(0, r * cellH, w, 12);

      for (let c = 0; c < cols; c++) {
        const padX = cellW * 0.16;
        const padY = cellH * 0.2;
        const wx = c * cellW + padX;
        const wy = r * cellH + padY;
        const ww = cellW - padX * 2;
        const wh = cellH - padY * 2;

        actx.fillStyle = 'rgba(15, 23, 42, 0.35)';
        actx.fillRect(wx - 4, wy - 4, ww + 8, wh + 8);
        bctx.fillStyle = '#404040';
        bctx.fillRect(wx, wy, ww, wh);

        const glassGrad = actx.createLinearGradient(wx, wy, wx, wy + wh);
        glassGrad.addColorStop(0, '#182b40');
        glassGrad.addColorStop(0.45, '#274663');
        glassGrad.addColorStop(1, '#1d3247');
        actx.fillStyle = glassGrad;
        actx.fillRect(wx, wy, ww, wh);

        actx.fillStyle = 'rgba(210, 238, 255, 0.16)';
        actx.beginPath();
        actx.moveTo(wx, wy);
        actx.lineTo(wx + ww * 0.72, wy);
        actx.lineTo(wx, wy + wh * 0.58);
        actx.closePath();
        actx.fill();

        actx.fillStyle = 'rgba(226, 232, 240, 0.38)';
        actx.fillRect(wx + ww * 0.48, wy, Math.max(3, ww * 0.04), wh);

        actx.fillStyle = 'rgba(255, 255, 255, 0.3)';
        actx.fillRect(wx - 4, wy + wh + 2, ww + 8, 5);

        const seed = Math.sin(r * 31.7 + c * 17.3 + cols * 5.1) * 43758.5453;
        const frac = seed - Math.floor(seed);
        if (frac > 0.3) {
          ectx.fillStyle = glowHex;
          ectx.fillRect(wx + 2, wy + 2, ww - 4, wh - 4);
          if (frac > 0.65) {
            ectx.fillStyle = 'rgba(0, 0, 0, 0.36)';
            ectx.fillRect(wx + 2, wy + 2, ww - 4, wh * 0.34);
          }
          ectx.fillStyle = '#000000';
          ectx.fillRect(wx + ww * 0.48, wy, Math.max(3, ww * 0.04), wh);
        }
      }
    }

    const albedoTex = new THREE.CanvasTexture(albedoCanvas);
    albedoTex.colorSpace = THREE.SRGBColorSpace;
    albedoTex.anisotropy = this.maxAniso;
    albedoTex.wrapS = THREE.RepeatWrapping;
    albedoTex.wrapT = THREE.RepeatWrapping;

    const emissiveTex = new THREE.CanvasTexture(emissiveCanvas);
    emissiveTex.colorSpace = THREE.SRGBColorSpace;
    emissiveTex.anisotropy = this.maxAniso;
    emissiveTex.wrapS = THREE.RepeatWrapping;
    emissiveTex.wrapT = THREE.RepeatWrapping;

    const bumpTex = new THREE.CanvasTexture(bumpCanvas);
    bumpTex.anisotropy = this.maxAniso;
    bumpTex.wrapS = THREE.RepeatWrapping;
    bumpTex.wrapT = THREE.RepeatWrapping;

    this.textures.push(albedoTex, emissiveTex, bumpTex);

    return this.trackMat(
      new THREE.MeshStandardMaterial({
        map: albedoTex,
        emissive: new THREE.Color(glowHex),
        emissiveMap: emissiveTex,
        emissiveIntensity: 0,
        bumpMap: bumpTex,
        bumpScale: 0.03,
        roughness,
        metalness,
      }),
    );
  }

  private createRecycleSignMaterial(): THREE.MeshStandardMaterial {
    const s = 256;
    const canvas = document.createElement('canvas');
    canvas.width = s;
    canvas.height = s;
    const ctx = canvas.getContext('2d')!;

    // Eco emerald gradient sign backing
    const bg = ctx.createLinearGradient(0, 0, 0, s);
    bg.addColorStop(0, '#059669');
    bg.addColorStop(1, '#047857');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, s, s);

    // Crisp white border
    ctx.strokeStyle = '#d1fae5';
    ctx.lineWidth = 10;
    ctx.strokeRect(12, 12, s - 24, s - 24);

    // Iconic 3-arrow recycling triangle
    ctx.save();
    ctx.translate(s / 2, s / 2 + 4);
    for (let i = 0; i < 3; i++) {
      ctx.save();
      ctx.rotate((i * Math.PI * 2) / 3);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.roundRect(-42, -70, 56, 20, 5);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(10, -82);
      ctx.lineTo(38, -60);
      ctx.lineTo(10, -38);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = this.maxAniso;
    this.textures.push(tex);
    return this.trackMat(
      new THREE.MeshStandardMaterial({
        map: tex,
        roughness: 0.42,
        metalness: 0.1,
      }),
    );
  }

  private createHDHighwayMaterial(): THREE.MeshStandardMaterial {
    const s = 1024;
    const canvas = document.createElement('canvas');
    canvas.width = s;
    canvas.height = s;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = '#262c35';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 6000; i++) {
      const gx = (i * 197.3) % s;
      const gy = (i * 353.7) % s;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.06)';
      ctx.fillRect(gx, gy, 3, 3);
    }

    ctx.fillStyle = 'rgba(15, 20, 28, 0.24)';
    ctx.fillRect(0, s * 0.2, s, 46);
    ctx.fillRect(0, s * 0.36, s, 46);
    ctx.fillRect(0, s * 0.58, s, 46);
    ctx.fillRect(0, s * 0.74, s, 46);

    // Grass verge + Concrete Trans-Nusantara Toll Road barriers
    ctx.fillStyle = '#4e8a42';
    ctx.fillRect(0, 0, s, 40);
    ctx.fillRect(0, s - 40, s, 40);

    ctx.fillStyle = '#9ea7b4';
    ctx.fillRect(0, 40, s, 48);
    ctx.fillRect(0, s - 88, s, 48);

    // Paved shoulder (Bahu Jalan) + crisp solid white edge lines
    ctx.fillStyle = '#313945';
    ctx.fillRect(0, 88, s, 64);
    ctx.fillRect(0, s - 152, s, 64);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 148, s, 16);
    ctx.fillRect(0, s - 164, s, 16);

    // Double yellow Indonesian toll-road center divider
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(0, s / 2 - 22, s, 14);
    ctx.fillRect(0, s / 2 + 8, s, 14);

    // Long high-speed dashed lane dividers
    ctx.fillStyle = '#f8fafc';
    for (let x = 24; x < s; x += 220) {
      ctx.fillRect(x, s * 0.32, 124, 14);
      ctx.fillRect(x, s * 0.68 - 14, 124, 14);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = this.maxAniso;
    this.textures.push(tex);

    return this.trackMat(
      new THREE.MeshStandardMaterial({
        map: tex,
        roughness: 0.86,
        metalness: 0.06,
      }),
    );
  }

  private createSignMaterial(
    kind: 'stop' | 'school' | 'speed' | 'direction',
  ): THREE.MeshStandardMaterial {
    const s = 256;
    const canvas = document.createElement('canvas');
    canvas.width = s;
    canvas.height = s;
    const ctx = canvas.getContext('2d')!;
    ctx.clearRect(0, 0, s, s);

    if (kind === 'stop') {
      // Authentic Indonesian Red Octagon STOP Sign
      const cx = s / 2;
      const cy = s / 2;
      const drawOctagon = (r: number) => {
        ctx.beginPath();
        for (let i = 0; i < 8; i++) {
          const a = (i * Math.PI) / 4 + Math.PI / 8;
          const px = cx + Math.cos(a) * r;
          const py = cy + Math.sin(a) * r;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
      };
      drawOctagon(118);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      drawOctagon(109);
      ctx.fillStyle = '#dc2626';
      ctx.fill();
      drawOctagon(98);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 6;
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.font = '900 66px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('STOP', cx, cy + 4);
    } else if (kind === 'school') {
      // Authentic Indonesian Yellow Diamond School / Pedestrian Warning Sign
      const cx = s / 2;
      const cy = s / 2;
      const drawDiamond = (r: number) => {
        ctx.beginPath();
        ctx.moveTo(cx, cy - r);
        ctx.lineTo(cx + r, cy);
        ctx.lineTo(cx, cy + r);
        ctx.lineTo(cx - r, cy);
        ctx.closePath();
      };
      drawDiamond(118);
      ctx.fillStyle = '#facc15';
      ctx.fill();
      drawDiamond(104);
      ctx.strokeStyle = '#111827';
      ctx.lineWidth = 10;
      ctx.stroke();

      // Walking children / crossing silhouette
      ctx.fillStyle = '#111827';
      // Tall figure
      ctx.beginPath();
      ctx.arc(cx - 18, cy - 42, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(cx - 28, cy - 26, 20, 42);
      ctx.fillRect(cx - 30, cy + 14, 9, 28);
      ctx.fillRect(cx - 15, cy + 14, 9, 28);
      // Shorter child figure
      ctx.beginPath();
      ctx.arc(cx + 22, cy - 24, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(cx + 13, cy - 10, 18, 32);
      ctx.fillRect(cx + 12, cy + 20, 8, 22);
      ctx.fillRect(cx + 24, cy + 20, 8, 22);
      // Holding hands
      ctx.fillRect(cx - 10, cy - 8, 26, 7);
      // Zebra stripe hint under feet
      ctx.fillRect(cx - 46, cy + 48, 22, 8);
      ctx.fillRect(cx - 11, cy + 48, 22, 8);
      ctx.fillRect(cx + 24, cy + 48, 22, 8);
    } else if (kind === 'speed') {
      // Authentic Indonesian Red-White Circular Speed Limit Sign (60 km/h)
      const cx = s / 2;
      const cy = s / 2;
      ctx.beginPath();
      ctx.arc(cx, cy, 118, 0, Math.PI * 2);
      ctx.fillStyle = '#dc2626';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(cx, cy, 88, 0, Math.PI * 2);
      ctx.fillStyle = '#f8fafc';
      ctx.fill();

      ctx.fillStyle = '#0f172a';
      ctx.font = '900 96px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('60', cx, cy + 6);
    } else {
      // Authentic Indonesian Green Highway / Arterial Directional Signboard (Rambu Pendahulu Penunjuk Jurusan)
      ctx.fillStyle = '#0d6b3b';
      ctx.fillRect(8, 26, s - 16, s - 52);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 10;
      ctx.strokeRect(18, 36, s - 36, s - 72);

      // Divider line
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.fillRect(26, s / 2 - 2, s - 52, 4);

      // Top row: Straight arrow + PUSAT KOTA
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(58, 56);
      ctx.lineTo(74, 78);
      ctx.lineTo(64, 78);
      ctx.lineTo(64, 112);
      ctx.lineTo(52, 112);
      ctx.lineTo(52, 78);
      ctx.lineTo(42, 78);
      ctx.closePath();
      ctx.fill();

      ctx.font = '800 32px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText('KOTA', 88, 86);

      // Bottom row: Right arrow + TOL
      ctx.beginPath();
      ctx.moveTo(212, 168);
      ctx.lineTo(188, 150);
      ctx.lineTo(188, 161);
      ctx.lineTo(154, 161);
      ctx.lineTo(154, 175);
      ctx.lineTo(188, 175);
      ctx.lineTo(188, 186);
      ctx.closePath();
      ctx.fill();

      ctx.fillText('TOL', 42, 168);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = this.maxAniso;
    this.textures.push(tex);
    return this.trackMat(
      new THREE.MeshStandardMaterial({
        map: tex,
        alphaTest: 0.45,
        side: THREE.DoubleSide,
        roughness: 0.42,
        metalness: 0.12,
      }),
    );
  }

  private drawLaneArrow(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    dirAngle: number,
    includeTurn: 'none' | 'left' | 'right',
  ): void {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(dirAngle);
    ctx.fillStyle = 'rgba(248, 250, 252, 0.88)';
    // Main straight shaft + arrowhead pointing -Y (North)
    ctx.fillRect(-10, -34, 20, 92);
    ctx.beginPath();
    ctx.moveTo(0, -76);
    ctx.lineTo(-28, -30);
    ctx.lineTo(28, -30);
    ctx.closePath();
    ctx.fill();

    if (includeTurn === 'left') {
      ctx.fillRect(-40, -10, 34, 16);
      ctx.beginPath();
      ctx.moveTo(-64, -2);
      ctx.lineTo(-34, -22);
      ctx.lineTo(-34, 18);
      ctx.closePath();
      ctx.fill();
    } else if (includeTurn === 'right') {
      ctx.fillRect(6, -10, 34, 16);
      ctx.beginPath();
      ctx.moveTo(64, -2);
      ctx.lineTo(34, -22);
      ctx.lineTo(34, 18);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  /**
   * Full HD 1024x1024 Multi-Tier Indonesian Road Texture Generator:
   * - 'two_lane': 2-lane city road with crisp white edge lines, yellow/white center dashes & zebra crossings
   * - 'avenue': 4-lane boulevard with double yellow median lines, dashed lane dividers, stop lines, approach lane arrows & Yellow Box Junction
   * - 'highway': 4-lane Indonesian Toll Road (Jalan Tol) with paved emergency shoulders, solid edge lines & long lane dashes
   */
  public getRoadMaterial(
    mask: number,
    style: 'two_lane' | 'avenue' | 'highway' = 'two_lane',
    approachMask = 0,
  ): THREE.MeshStandardMaterial {
    const hasN = (mask & 1) !== 0;
    const hasE = (mask & 2) !== 0;
    const hasS = (mask & 4) !== 0;
    const hasW = (mask & 8) !== 0;
    const count = Number(hasN) + Number(hasE) + Number(hasS) + Number(hasW);
    const isStraightNS = count === 2 && hasN && hasS;
    const isStraightEW = count === 2 && hasE && hasW;
    const isCorner = count === 2 && !isStraightNS && !isStraightEW;
    const isIntersection = count >= 3;

    // Only keep relevant approach bits on straight 4-lane avenues (keeps cached texture count compact!)
    const effectiveApproach =
      style === 'avenue' && (isStraightNS || isStraightEW)
        ? isStraightNS
          ? approachMask & (1 | 4)
          : approachMask & (2 | 8)
        : 0;

    const key = `${style}_${mask}_${effectiveApproach}`;
    const cached = this.roadMaskMaterials.get(key);
    if (cached) return cached;

    const s = 1024;
    const canvas = document.createElement('canvas');
    canvas.width = s;
    canvas.height = s;
    const ctx = canvas.getContext('2d')!;

    const roadW = style === 'highway' ? 872 : style === 'avenue' ? 824 : 628;
    const pad = (s - roadW) / 2;
    const mid = s / 2;

    // 1. Verge / Sidewalk / Toll Shoulder base
    if (style === 'highway') {
      ctx.fillStyle = '#4e8a42';
      ctx.fillRect(0, 0, s, s);
      ctx.fillStyle = '#9ea7b4';
      ctx.fillRect(26, 26, s - 52, s - 52);
    } else {
      ctx.fillStyle = '#538e46';
      ctx.fillRect(0, 0, s, s);
      ctx.fillStyle = style === 'avenue' ? '#cfd5de' : '#c4c9d1';
      ctx.fillRect(16, 16, s - 32, s - 32);

      // Paving tile lines on sidewalk
      ctx.strokeStyle = 'rgba(51, 65, 85, 0.16)';
      ctx.lineWidth = 3;
      for (let p = 16; p < s - 16; p += 64) {
        ctx.beginPath();
        ctx.moveTo(p, 16);
        ctx.lineTo(p, s - 16);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(16, p);
        ctx.lineTo(s - 16, p);
        ctx.stroke();
      }
    }

    // 2. Asphalt Deck (center + connected arms)
    ctx.fillStyle = style === 'highway' ? '#232933' : style === 'avenue' ? '#282e38' : '#2d333d';
    ctx.fillRect(pad, pad, roadW, roadW);
    if (hasN) ctx.fillRect(pad, 0, roadW, pad + 14);
    if (hasS) ctx.fillRect(pad, s - pad - 14, roadW, pad + 14);
    if (hasW) ctx.fillRect(0, pad, pad + 14, roadW);
    if (hasE) ctx.fillRect(s - pad - 14, pad, pad + 14, roadW);

    // Subtle Full HD asphalt micro-grain
    for (let i = 0; i < 3800; i++) {
      const gx = (i * 173.7) % s;
      const gy = (i * 293.1) % s;
      if ((gx > pad && gx < s - pad) || (gy > pad && gy < s - pad)) {
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.032)' : 'rgba(0,0,0,0.058)';
        ctx.fillRect(gx, gy, 3, 3);
      }
    }

    // 3. Curbs / Concrete Barriers along exposed flanks
    const curb = style === 'highway' ? 26 : 22;
    const drawCurbH = (yStart: number, x0: number, x1: number) => {
      if (style === 'highway') {
        ctx.fillStyle = '#aeb7c4';
        ctx.fillRect(x0, yStart, x1 - x0, curb);
        return;
      }
      const seg = 64;
      for (let x = x0, idx = 0; x < x1; x += seg, idx++) {
        ctx.fillStyle = idx % 2 === 0 ? '#f1f5f9' : '#1e293b';
        ctx.fillRect(x, yStart, Math.min(seg, x1 - x), curb);
      }
    };
    const drawCurbV = (xStart: number, y0: number, y1: number) => {
      if (style === 'highway') {
        ctx.fillStyle = '#aeb7c4';
        ctx.fillRect(xStart, y0, curb, y1 - y0);
        return;
      }
      const seg = 64;
      for (let y = y0, idx = 0; y < y1; y += seg, idx++) {
        ctx.fillStyle = idx % 2 === 0 ? '#f1f5f9' : '#1e293b';
        ctx.fillRect(xStart, y, curb, Math.min(seg, y1 - y));
      }
    };

    if (!hasN) drawCurbH(pad - curb, pad, pad + roadW);
    if (!hasS) drawCurbH(s - pad, pad, pad + roadW);
    if (!hasW) drawCurbV(pad - curb, pad, pad + roadW);
    if (!hasE) drawCurbV(s - pad, pad, pad + roadW);

    if (isStraightNS) {
      drawCurbV(pad - curb, 0, s);
      drawCurbV(s - pad, 0, s);
    } else if (isStraightEW) {
      drawCurbH(pad - curb, 0, s);
      drawCurbH(s - pad, 0, s);
    }

    // 4. HD Lane Markings per Road Tier
    if (style === 'two_lane') {
      if (count === 0) {
        ctx.fillStyle = 'rgba(248, 250, 252, 0.85)';
        ctx.fillRect(pad + 22, pad + 22, roadW - 44, 10);
        ctx.fillRect(pad + 22, s - pad - 32, roadW - 44, 10);
        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(mid - 74, mid - 10, 148, 20);
      } else if (isStraightNS) {
        // Crisp solid white edge lines
        ctx.fillStyle = 'rgba(248, 250, 252, 0.86)';
        ctx.fillRect(pad + 22, 0, 12, s);
        ctx.fillRect(s - pad - 34, 0, 12, s);
        // Dashed yellow/white center divider
        for (let y = 28, idx = 0; y < s; y += 136, idx++) {
          ctx.fillStyle = idx % 2 === 0 ? '#fbbf24' : '#f8fafc';
          ctx.fillRect(mid - 9, y, 18, 74);
        }
      } else if (isStraightEW) {
        ctx.fillStyle = 'rgba(248, 250, 252, 0.86)';
        ctx.fillRect(0, pad + 22, s, 12);
        ctx.fillRect(0, s - pad - 34, s, 12);
        for (let x = 28, idx = 0; x < s; x += 136, idx++) {
          ctx.fillStyle = idx % 2 === 0 ? '#fbbf24' : '#f8fafc';
          ctx.fillRect(x, mid - 9, 74, 18);
        }
      } else {
        // Crisp edge ticks + center stubs approaching corner/intersection
        ctx.fillStyle = 'rgba(248, 250, 252, 0.82)';
        if (hasN) {
          ctx.fillRect(pad + 22, 0, 12, pad);
          ctx.fillRect(s - pad - 34, 0, 12, pad);
        }
        if (hasS) {
          ctx.fillRect(pad + 22, s - pad, 12, pad);
          ctx.fillRect(s - pad - 34, s - pad, 12, pad);
        }
        if (hasW) {
          ctx.fillRect(0, pad + 22, pad, 12);
          ctx.fillRect(0, s - pad - 34, pad, 12);
        }
        if (hasE) {
          ctx.fillRect(s - pad, pad + 22, pad, 12);
          ctx.fillRect(s - pad, s - pad - 34, pad, 12);
        }
        ctx.fillStyle = '#fbbf24';
        if (hasN) ctx.fillRect(mid - 9, 0, 18, Math.max(24, pad - 42));
        if (hasS) ctx.fillRect(mid - 9, s - Math.max(24, pad - 42), 18, Math.max(24, pad - 42));
        if (hasW) ctx.fillRect(0, mid - 9, Math.max(24, pad - 42), 18);
        if (hasE) ctx.fillRect(s - Math.max(24, pad - 42), mid - 9, Math.max(24, pad - 42), 18);
      }
    } else if (style === 'avenue') {
      // 4-Lane Indonesian Avenue (Double Yellow Median + Dual Dashed Lanes + Approach Arrows + Yellow Box Junction)
      const medianW = 84;
      const laneOffset = roadW * 0.275;
      const innerLaneOff = roadW * 0.165;
      const outerLaneOff = roadW * 0.375;

      if (count === 0 || isStraightNS) {
        // Solid white outer edge lines
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(pad + 18, 0, 12, s);
        ctx.fillRect(s - pad - 30, 0, 12, s);
        // Dashed white lane dividers (2 lanes left + 2 lanes right)
        ctx.fillStyle = '#f8fafc';
        for (let y = 24; y < s; y += 128) {
          ctx.fillRect(mid - laneOffset - 6, y, 12, 66);
          ctx.fillRect(mid + laneOffset - 6, y, 12, 66);
        }
        // Central landscaped median strip flanked by crisp double solid yellow lines!
        const my0 = count === 0 ? pad + 80 : 0;
        const myH = count === 0 ? roadW - 160 : s;
        ctx.fillStyle = '#4e9144';
        ctx.fillRect(mid - medianW / 2, my0, medianW, myH);
        drawCurbV(mid - medianW / 2 - 10, my0, my0 + myH);
        drawCurbV(mid + medianW / 2 - 12, my0, my0 + myH);
        // Double yellow median lines along both sides of median
        ctx.fillStyle = '#facc15';
        ctx.fillRect(mid - medianW / 2 - 26, my0, 11, myH);
        ctx.fillRect(mid + medianW / 2 + 15, my0, 11, myH);

        // Directional lane arrows approaching North intersection (right-hand side = +X heading -Z/North)
        if ((effectiveApproach & 1) !== 0) {
          this.drawLaneArrow(ctx, mid + innerLaneOff, 260, 0, 'left');
          this.drawLaneArrow(ctx, mid + outerLaneOff, 260, 0, 'right');
          // Pre-intersection approach stop bar hint
          ctx.fillStyle = 'rgba(248, 250, 252, 0.92)';
          ctx.fillRect(mid + medianW / 2 + 28, 36, roadW / 2 - medianW / 2 - 60, 20);
        }
        // Directional lane arrows approaching South intersection (right-hand side = -X heading +Z/South)
        if ((effectiveApproach & 4) !== 0) {
          this.drawLaneArrow(ctx, mid - innerLaneOff, s - 260, Math.PI, 'left');
          this.drawLaneArrow(ctx, mid - outerLaneOff, s - 260, Math.PI, 'right');
          ctx.fillStyle = 'rgba(248, 250, 252, 0.92)';
          ctx.fillRect(pad + 32, s - 56, roadW / 2 - medianW / 2 - 60, 20);
        }
      } else if (isStraightEW) {
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(0, pad + 18, s, 12);
        ctx.fillRect(0, s - pad - 30, s, 12);
        ctx.fillStyle = '#f8fafc';
        for (let x = 24; x < s; x += 128) {
          ctx.fillRect(x, mid - laneOffset - 6, 66, 12);
          ctx.fillRect(x, mid + laneOffset - 6, 66, 12);
        }
        ctx.fillStyle = '#4e9144';
        ctx.fillRect(0, mid - medianW / 2, s, medianW);
        drawCurbH(mid - medianW / 2 - 10, 0, s);
        drawCurbH(mid + medianW / 2 - 12, 0, s);
        // Double yellow median lines along both sides of median
        ctx.fillStyle = '#facc15';
        ctx.fillRect(0, mid - medianW / 2 - 26, s, 11);
        ctx.fillRect(0, mid + medianW / 2 + 15, s, 11);

        // Approaching East intersection (right-hand side = +Z heading +X/East -> angle +PI/2)
        if ((effectiveApproach & 2) !== 0) {
          this.drawLaneArrow(ctx, s - 260, mid + innerLaneOff, Math.PI / 2, 'left');
          this.drawLaneArrow(ctx, s - 260, mid + outerLaneOff, Math.PI / 2, 'right');
          ctx.fillStyle = 'rgba(248, 250, 252, 0.92)';
          ctx.fillRect(s - 56, mid + medianW / 2 + 28, 20, roadW / 2 - medianW / 2 - 60);
        }
        // Approaching West intersection (right-hand side = -Z heading -X/West -> angle -PI/2)
        if ((effectiveApproach & 8) !== 0) {
          this.drawLaneArrow(ctx, 260, mid - innerLaneOff, -Math.PI / 2, 'left');
          this.drawLaneArrow(ctx, 260, mid - outerLaneOff, -Math.PI / 2, 'right');
          ctx.fillStyle = 'rgba(248, 250, 252, 0.92)';
          ctx.fillRect(36, pad + 32, 20, roadW / 2 - medianW / 2 - 60);
        }
      } else {
        // Dead-end / Corner / Intersection: crisp double yellow median stubs + Indonesian Yellow Box Junction!
        ctx.fillStyle = '#facc15';
        const stub = Math.max(24, pad - 6);
        if (hasN) {
          ctx.fillRect(mid - 18, 0, 12, stub);
          ctx.fillRect(mid + 6, 0, 12, stub);
        }
        if (hasS) {
          ctx.fillRect(mid - 18, s - stub, 12, stub);
          ctx.fillRect(mid + 6, s - stub, 12, stub);
        }
        if (hasW) {
          ctx.fillRect(0, mid - 18, stub, 12);
          ctx.fillRect(0, mid + 6, stub, 12);
        }
        if (hasE) {
          ctx.fillRect(s - stub, mid - 18, stub, 12);
          ctx.fillRect(s - stub, mid + 6, stub, 12);
        }

        if (isIntersection) {
          // Authentic Indonesian Yellow Box Junction (Kotak Kuning Menyilang) in 4-lane intersection center
          const jb = 356;
          const x0 = mid - jb / 2;
          const y0 = mid - jb / 2;
          ctx.fillStyle = 'rgba(250, 204, 21, 0.08)';
          ctx.fillRect(x0, y0, jb, jb);
          ctx.strokeStyle = 'rgba(250, 204, 21, 0.88)';
          ctx.lineWidth = 14;
          ctx.strokeRect(x0, y0, jb, jb);
          ctx.lineWidth = 11;
          ctx.beginPath();
          // Main X diagonals
          ctx.moveTo(x0, y0);
          ctx.lineTo(x0 + jb, y0 + jb);
          ctx.moveTo(x0 + jb, y0);
          ctx.lineTo(x0, y0 + jb);
          // Secondary crisp diagonal criss-cross lattice inside box
          ctx.moveTo(x0 + jb * 0.5, y0);
          ctx.lineTo(x0 + jb, y0 + jb * 0.5);
          ctx.moveTo(x0, y0 + jb * 0.5);
          ctx.lineTo(x0 + jb * 0.5, y0 + jb);
          ctx.moveTo(x0 + jb * 0.5, y0);
          ctx.lineTo(x0, y0 + jb * 0.5);
          ctx.moveTo(x0 + jb, y0 + jb * 0.5);
          ctx.lineTo(x0 + jb * 0.5, y0 + jb);
          ctx.stroke();
        }
      }
    } else {
      // 'highway' — 4-Lane Indonesian Toll Road (Jalan Tol) with paved shoulder (bahu jalan), solid edge & long dashes
      const shoulderW = 62;
      const laneOffset = (roadW - shoulderW * 2) * 0.25;
      if (isStraightNS) {
        // Paved emergency shoulders (slightly lighter asphalt)
        ctx.fillStyle = '#313945';
        ctx.fillRect(pad, 0, shoulderW, s);
        ctx.fillRect(s - pad - shoulderW, 0, shoulderW, s);
        // Solid white outer edge lines separating shoulder from travel lanes
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(pad + shoulderW, 0, 16, s);
        ctx.fillRect(s - pad - shoulderW - 16, 0, 16, s);
        // Double solid yellow center median
        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(mid - 20, 0, 13, s);
        ctx.fillRect(mid + 7, 0, 13, s);
        // Long high-speed dashed lane dividers
        ctx.fillStyle = '#f8fafc';
        for (let y = 24; y < s; y += 220) {
          ctx.fillRect(mid - laneOffset - 7, y, 14, 122);
          ctx.fillRect(mid + laneOffset - 7, y, 14, 122);
        }
      } else if (isStraightEW || count === 0) {
        ctx.fillStyle = '#313945';
        ctx.fillRect(0, pad, s, shoulderW);
        ctx.fillRect(0, s - pad - shoulderW, s, shoulderW);
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(0, pad + shoulderW, s, 16);
        ctx.fillRect(0, s - pad - shoulderW - 16, s, 16);
        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(0, mid - 20, s, 13);
        ctx.fillRect(0, mid + 7, s, 13);
        ctx.fillStyle = '#f8fafc';
        for (let x = 24; x < s; x += 220) {
          ctx.fillRect(x, mid - laneOffset - 7, 122, 14);
          ctx.fillRect(x, mid + laneOffset - 7, 122, 14);
        }
      } else {
        ctx.fillStyle = '#f59e0b';
        if (hasN) {
          ctx.fillRect(mid - 18, 0, 12, pad + 30);
          ctx.fillRect(mid + 6, 0, 12, pad + 30);
        }
        if (hasS) {
          ctx.fillRect(mid - 18, s - pad - 30, 12, pad + 30);
          ctx.fillRect(mid + 6, s - pad - 30, 12, pad + 30);
        }
        if (hasW) {
          ctx.fillRect(0, mid - 18, pad + 30, 12);
          ctx.fillRect(0, mid + 6, pad + 30, 12);
        }
        if (hasE) {
          ctx.fillRect(s - pad - 30, mid - 18, pad + 30, 12);
          ctx.fillRect(s - pad - 30, mid + 6, pad + 30, 12);
        }
      }
    }

    // 5. Automatic Crisp White ZEBRA CROSSINGS + Thick White Stop Lines (Garis Henti) at intersections
    if (isIntersection || (isCorner && style !== 'highway')) {
      const zThick = style === 'two_lane' ? 78 : 74;
      const zStep = style === 'two_lane' ? 68 : 66;
      const zBar = 36;
      const inset = style === 'two_lane' ? pad + 36 : pad + 26;

      ctx.fillStyle = 'rgba(248, 250, 252, 0.95)';
      const drawZebraH = (yPos: number, stopLineY: number, approachRightHalf: boolean) => {
        for (let x = inset; x < s - inset - zBar * 0.5; x += zStep) {
          ctx.fillRect(x, yPos, zBar, zThick);
        }
        // Thick crisp white stop line on the approaching lane half (right-hand side) + thin full guide
        ctx.fillStyle = 'rgba(248, 250, 252, 0.96)';
        if (approachRightHalf) {
          ctx.fillRect(mid + 12, stopLineY, s - inset - mid - 12, 18);
        } else {
          ctx.fillRect(inset, stopLineY, mid - 12 - inset, 18);
        }
        ctx.fillStyle = 'rgba(248, 250, 252, 0.95)';
      };
      const drawZebraV = (xPos: number, stopLineX: number, approachBottomHalf: boolean) => {
        for (let y = inset; y < s - inset - zBar * 0.5; y += zStep) {
          ctx.fillRect(xPos, y, zThick, zBar);
        }
        ctx.fillStyle = 'rgba(248, 250, 252, 0.96)';
        if (approachBottomHalf) {
          ctx.fillRect(stopLineX, mid + 12, 18, s - inset - mid - 12);
        } else {
          ctx.fillRect(stopLineX, inset, 18, mid - 12 - inset);
        }
        ctx.fillStyle = 'rgba(248, 250, 252, 0.95)';
      };

      const zEdge = Math.max(30, pad - 4);
      // North arm: vehicles coming FROM North travel South (+Z), right-hand lane is -X (left half)
      if (hasN) drawZebraH(zEdge, Math.max(4, zEdge - 24), false);
      // South arm: vehicles coming FROM South travel North (-Z), right-hand lane is +X (right half)
      if (hasS) drawZebraH(s - zEdge - zThick, Math.min(s - 22, s - zEdge + 6), true);
      // West arm: vehicles coming FROM West travel East (+X), right-hand lane is +Z (bottom half)
      if (hasW) drawZebraV(zEdge, Math.max(4, zEdge - 24), true);
      // East arm: vehicles coming FROM East travel West (-X), right-hand lane is -Z (top half)
      if (hasE) drawZebraV(s - zEdge - zThick, Math.min(s - 22, s - zEdge + 6), false);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = this.maxAniso;
    this.textures.push(tex);

    const mat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: tex,
        roughness: style === 'highway' ? 0.85 : 0.88,
        metalness: 0.05,
      }),
    );
    this.applyWetnessToRoadMat(mat, style === 'highway' ? 0.85 : 0.88, this.currentRoadWetness);
    this.roadMaskMaterials.set(key, mat);
    return mat;
  }

  private applyWetnessToRoadMat(
    mat: THREE.MeshStandardMaterial,
    baseRoughness: number,
    wetness: number,
  ): void {
    const w = THREE.MathUtils.clamp(wetness, 0, 1);
    mat.roughness = THREE.MathUtils.lerp(baseRoughness, 0.24, w);
    mat.metalness = THREE.MathUtils.lerp(0.05, 0.36, w);
    const shade = THREE.MathUtils.lerp(1.0, 0.68, w);
    mat.color.setRGB(shade, shade, shade * 1.03);
  }

  /** Darken and gloss asphalt roads smoothly during rain/storms (zero allocations) */
  public updateRoadWetness(wetness: number): void {
    const w = THREE.MathUtils.clamp(wetness, 0, 1);
    if (Math.abs(w - this.currentRoadWetness) < 0.004) return;
    this.currentRoadWetness = w;

    this.asphaltPlain.roughness = THREE.MathUtils.lerp(0.9, 0.25, w);
    this.asphaltPlain.metalness = THREE.MathUtils.lerp(0.05, 0.35, w);
    const plainShade = THREE.MathUtils.lerp(1.0, 0.68, w);
    this.asphaltPlain.color.setRGB(
      (0x2b / 255) * plainShade,
      (0x31 / 255) * plainShade,
      (0x3b / 255) * plainShade * 1.06,
    );

    this.applyWetnessToRoadMat(this.highwayMat, 0.85, w);
    for (const [key, mat] of this.roadMaskMaterials) {
      const baseRough = key.startsWith('highway:') ? 0.85 : 0.88;
      this.applyWetnessToRoadMat(mat, baseRough, w);
    }
  }

  private createSwimmingPoolMaterial(): THREE.MeshStandardMaterial {
    const s = 512;
    const canvas = document.createElement('canvas');
    canvas.width = s;
    canvas.height = s;
    const ctx = canvas.getContext('2d')!;

    // Bright turquoise-blue ceramic tiled pool water gradient
    const grad = ctx.createLinearGradient(0, 0, s, s);
    grad.addColorStop(0, '#0ea5e9');
    grad.addColorStop(0.5, '#06b6d4');
    grad.addColorStop(1, '#0284c7');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, s, s);

    // Subtle shimmering caustic ripples
    ctx.fillStyle = 'rgba(224, 242, 254, 0.16)';
    for (let i = 0; i < 42; i++) {
      const rx = ((i * 97) % (s - 60)) + 20;
      const ry = ((i * 131) % (s - 40)) + 20;
      ctx.fillRect(rx, ry, 46, 5);
    }

    // Crisp white & navy swimming lane dividers (5 lanes horizontally)
    const lanes = 5;
    for (let i = 1; i < lanes; i++) {
      const y = (s / lanes) * i;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
      ctx.fillRect(14, y - 3, s - 28, 6);
      // Red lane end buoys
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(14, y - 4, 46, 8);
      ctx.fillRect(s - 60, y - 4, 46, 8);
    }
    // Underwater center lane T-marks
    ctx.fillStyle = 'rgba(12, 74, 110, 0.52)';
    for (let i = 0; i < lanes; i++) {
      const cy = (s / lanes) * (i + 0.5);
      ctx.fillRect(42, cy - 3, s - 84, 6);
      ctx.fillRect(42, cy - 16, 8, 32);
      ctx.fillRect(s - 50, cy - 16, 8, 32);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = this.maxAniso;
    this.textures.push(tex);
    return this.trackMat(
      new THREE.MeshStandardMaterial({
        map: tex,
        emissive: new THREE.Color(0x06d6d6),
        emissiveIntensity: 0.14,
        roughness: 0.12,
        metalness: 0.24,
      }),
    );
  }

  private createStadiumPitchMaterial(): THREE.MeshStandardMaterial {
    const w = 512;
    const h = 340;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d')!;

    // Alternating freshly mowed stadium grass stripes
    const stripes = 12;
    const stripeW = w / stripes;
    for (let i = 0; i < stripes; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#2e9b47' : '#26853c';
      ctx.fillRect(i * stripeW, 0, stripeW + 1, h);
    }

    // Crisp white football pitch markings
    const pad = 22;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.94)';
    ctx.lineWidth = 5;
    // Outer touchlines & goal lines
    ctx.strokeRect(pad, pad, w - pad * 2, h - pad * 2);
    // Halfway line
    ctx.beginPath();
    ctx.moveTo(w / 2, pad);
    ctx.lineTo(w / 2, h - pad);
    ctx.stroke();
    // Center circle & spot
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, 42, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, 5, 0, Math.PI * 2);
    ctx.fill();
    // Left & Right penalty boxes
    const penW = 78;
    const penH = 166;
    ctx.strokeRect(pad, (h - penH) / 2, penW, penH);
    ctx.strokeRect(w - pad - penW, (h - penH) / 2, penW, penH);
    // Goal boxes
    const goalW = 28;
    const goalH = 82;
    ctx.strokeRect(pad, (h - goalH) / 2, goalW, goalH);
    ctx.strokeRect(w - pad - goalW, (h - goalH) / 2, goalW, goalH);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = this.maxAniso;
    this.textures.push(tex);
    return this.trackMat(
      new THREE.MeshStandardMaterial({
        map: tex,
        roughness: 0.88,
        metalness: 0.02,
      }),
    );
  }

  public updateNightGlow(nightFactor: number, matchDayActive = false): void {
    const winGlow = nightFactor * 1.5;
    for (const m of this.resFacadeMats) m.emissiveIntensity = winGlow;
    for (const m of this.rukoFacadeMats) m.emissiveIntensity = winGlow * 1.3;
    for (const m of this.comFacadeMats) m.emissiveIntensity = winGlow * 1.15;
    this.indFacadeMat.emissiveIntensity = winGlow * 0.9;
    this.windowGlowWarm.emissiveIntensity = winGlow * 1.25;
    this.windowGlowCool.emissiveIntensity = winGlow * 1.25;
    this.glassOffice.emissiveIntensity = nightFactor * 0.48;
    this.glassSkyscraper.emissiveIntensity = nightFactor * 0.58;
    this.glassCurvedTeal.emissiveIntensity = 0.1 + nightFactor * 0.65;
    this.lampGlowMat.emissiveIntensity = nightFactor * 2.5;
    this.energyCyan.emissiveIntensity = 1.2 + nightFactor * 1.1;
    // Recreation night lighting: turquoise glowing swimming pool, warm Alun-Alun uplights, blazing Stadium floodlights!
    this.poolWaterMat.emissiveIntensity = 0.12 + nightFactor * 1.35;
    this.fountainWaterMat.emissiveIntensity = 0.1 + nightFactor * 0.95;
    this.fountainWarmGlowMat.emissiveIntensity = nightFactor * 2.4;
    this.floodlightGlowMat.emissiveIntensity =
      (matchDayActive ? 0.9 : 0.12) + nightFactor * (matchDayActive ? 3.4 : 2.6);
    // APILL Traffic light lenses glow brightly at night & dusk
    const signalGlow = 1.35 + nightFactor * 2.25;
    this.tlRedMat.emissiveIntensity = signalGlow;
    this.tlYellowMat.emissiveIntensity = signalGlow;
    this.tlGreenMat.emissiveIntensity = signalGlow;
  }

  public dispose(): void {
    this.textures.forEach((t) => t.dispose());
    this.materials.forEach((m) => m.dispose());
    this.unitBox.dispose();
    this.unitCyl.dispose();
    this.unitCone.dispose();
    this.unitSphere.dispose();
    this.unitFoliage.dispose();
  }
}

function addPart(
  parent: THREE.Object3D,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  px: number,
  py: number,
  pz: number,
  sx: number,
  sy: number,
  sz: number,
  castShadow = true,
  receiveShadow = true,
): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(px, py, pz);
  m.scale.set(sx, sy, sz);
  m.castShadow = castShadow;
  m.receiveShadow = receiveShadow;
  parent.add(m);
  return m;
}

export function buildTileModel(
  tile: TileData,
  roadMask: number,
  mats: MaterialLibrary,
  hooks: AnimatedHooks,
  worldPos: THREE.Vector3,
  approachMask = 0,
): THREE.Group | null {
  const group = new THREE.Group();
  const s = TILE_SIZE;

  if (tile.type === 'road') {
    const roadMat = mats.getRoadMaterial(roadMask, 'two_lane', approachMask);
    addPart(group, mats.unitBox, roadMat, 0, 0.04, 0, s, 0.08, s, false, true);
    return group;
  }

  if (tile.type === 'road_avenue') {
    const roadMat = mats.getRoadMaterial(roadMask, 'avenue', approachMask);
    addPart(group, mats.unitBox, roadMat, 0, 0.045, 0, s, 0.09, s, false, true);

    const hasN = (roadMask & 1) !== 0;
    const hasE = (roadMask & 2) !== 0;
    const hasS = (roadMask & 4) !== 0;
    const hasW = (roadMask & 8) !== 0;
    const straightNS = hasN && hasS && !hasE && !hasW;
    const straightEW = hasE && hasW && !hasN && !hasS;

    // 3D Raised Landscaped Boulevard Median + Ornamental Tropical Tree on straight Avenue segments
    if (straightNS || straightEW) {
      addPart(
        group,
        mats.unitBox,
        mats.parkGrass,
        0,
        0.11,
        0,
        straightNS ? 0.16 : s * 0.92,
        0.05,
        straightNS ? s * 0.92 : 0.16,
        false,
        true,
      );
      if ((tile.x + tile.z) % 2 === 0) {
        addPart(group, mats.unitCyl, mats.treeTrunk, 0, 0.28, 0, 0.05, 0.34, 0.05);
        addPart(group, mats.unitFoliage, mats.treeCanopyB, 0, 0.54, 0, 0.26, 0.26, 0.26);
      }
    }
    return group;
  }

  if (tile.type === 'bridge') {
    const isIntercityCorridor = tile.z === HIGHWAY_Z;
    const bridgeStyle: 'two_lane' | 'avenue' | 'highway' =
      isIntercityCorridor || tile.level === 3
        ? 'highway'
        : tile.level === 2
          ? 'avenue'
          : 'two_lane';
    const roadMat = mats.getRoadMaterial(roadMask, bridgeStyle);
    const deckY = 0.62;
    addPart(group, mats.unitBox, roadMat, 0, deckY, 0, s, 0.16, s, true, true);
    addPart(group, mats.unitBox, mats.darkConcrete, -0.68, deckY * 0.5 - 0.16, -0.68, 0.28, deckY + 0.6, 0.28);
    addPart(group, mats.unitBox, mats.darkConcrete, 0.68, deckY * 0.5 - 0.16, 0.68, 0.28, deckY + 0.6, 0.28);
    addPart(group, mats.unitBox, mats.concrete, 0, deckY - 0.13, 0, s * 0.98, 0.12, s * 0.9);

    const eastWest = (roadMask & 2) !== 0 || (roadMask & 8) !== 0;
    if (eastWest) {
      addPart(group, mats.unitBox, mats.brushedSteel, 0, deckY + 0.16, -0.9, s, 0.18, 0.07);
      addPart(group, mats.unitBox, mats.brushedSteel, 0, deckY + 0.16, 0.9, s, 0.18, 0.07);
    } else {
      addPart(group, mats.unitBox, mats.brushedSteel, -0.9, deckY + 0.16, 0, 0.07, 0.18, s);
      addPart(group, mats.unitBox, mats.brushedSteel, 0.9, deckY + 0.16, 0, 0.07, 0.18, s);
    }

    // Grand Indonesian Merah-Putih Cable-Stayed Pylon on the Intercity Bridge (Suramadu/Pasupati style!)
    if (isIntercityCorridor && tile.x % 2 === 1) {
      addPart(group, mats.unitBox, mats.hospitalWhite, 0, 2.25, -0.92, 0.22, 3.25, 0.22);
      addPart(group, mats.unitBox, mats.hospitalWhite, 0, 2.25, 0.92, 0.22, 3.25, 0.22);
      // Red & White cross-beams overhead
      addPart(group, mats.unitBox, mats.hospitalRed, 0, 3.45, 0, 0.24, 0.28, 2.08);
      addPart(group, mats.unitBox, mats.hospitalWhite, 0, 2.5, 0, 0.18, 0.16, 1.92);
      // Angled stay cables
      for (const side of [-0.9, 0.9]) {
        const c1 = addPart(group, mats.unitCyl, mats.brushedSteel, -0.52, 2.05, side, 0.035, 2.55, 0.035, false, false);
        c1.rotation.z = -0.38;
        const c2 = addPart(group, mats.unitCyl, mats.brushedSteel, 0.52, 2.05, side, 0.035, 2.55, 0.035, false, false);
        c2.rotation.z = 0.38;
      }
      // Illuminated night beacon on pylon top
      addPart(group, mats.unitSphere, mats.hospitalRed, 0, 3.92, -0.92, 0.12, 0.12, 0.12, false, false);
      addPart(group, mats.unitSphere, mats.hospitalRed, 0, 3.92, 0.92, 0.12, 0.12, 0.12, false, false);
    }
    return group;
  }

  if (tile.type === 'highway') {
    const hwMat = mats.getRoadMaterial(roadMask, 'highway');
    addPart(group, mats.unitBox, hwMat, 0, 0.06, 0, s, 0.12, s, false, true);

    const hasN = (roadMask & 1) !== 0;
    const hasE = (roadMask & 2) !== 0;
    const hasS = (roadMask & 4) !== 0;
    const hasW = (roadMask & 8) !== 0;

    // Place concrete/steel toll barriers only on non-connected flanks so intersections stay open!
    if (!hasN) addPart(group, mats.unitBox, mats.brushedSteel, 0, 0.18, -0.92, s, 0.13, 0.07);
    if (!hasS) addPart(group, mats.unitBox, mats.brushedSteel, 0, 0.18, 0.92, s, 0.13, 0.07);
    if (!hasW) addPart(group, mats.unitBox, mats.brushedSteel, -0.92, 0.18, 0, 0.07, 0.13, s);
    if (!hasE) addPart(group, mats.unitBox, mats.brushedSteel, 0.92, 0.18, 0, 0.07, 0.13, s);

    // Indonesian Highway Overhead Blue Direction Sign Gantry at City Entrances
    if (tile.z === HIGHWAY_Z && (tile.x === 4 + MAP_OFFSET || tile.x === 28 + MAP_OFFSET)) {
      addPart(group, mats.unitCyl, mats.brushedSteel, 0, 0.82, -0.92, 0.08, 1.5, 0.08);
      addPart(group, mats.unitCyl, mats.brushedSteel, 0, 0.82, 0.92, 0.08, 1.5, 0.08);
      addPart(group, mats.unitBox, mats.brushedSteel, 0, 1.52, 0, 0.08, 0.1, 1.94);
      addPart(group, mats.unitBox, mats.transitBlue, 0.06, 1.54, 0, 0.06, 0.34, 1.38);
      addPart(group, mats.unitBox, mats.hospitalWhite, 0.1, 1.58, 0, 0.02, 0.08, 1.04, false, false);
    }
    return group;
  }

  if (tile.type === 'interchange') {
    return buildInterchange(roadMask, mats);
  }

  if (
    (tile.type === 'residential' || tile.type === 'commercial' || tile.type === 'industrial') &&
    tile.constructionProgress === 0
  ) {
    const zMat =
      tile.type === 'residential'
        ? mats.zoneResMat
        : tile.type === 'commercial'
          ? mats.zoneComMat
          : mats.zoneIndMat;
    addPart(group, mats.unitBox, zMat, 0, 0.03, 0, s * 0.92, 0.04, s * 0.92, false, true);
    return group;
  }

  if (
    (tile.type === 'residential' || tile.type === 'commercial' || tile.type === 'industrial') &&
    tile.constructionProgress > 0 &&
    tile.constructionProgress < 1
  ) {
    return buildConstructionSite(tile, mats, hooks);
  }

  switch (tile.type) {
    case 'residential':
      return buildIndonesianResidential(tile, mats);
    case 'commercial':
      return buildIndonesianCommercial(tile, mats);
    case 'industrial':
      return buildIndonesianIndustrial(tile, mats, hooks, worldPos);
    case 'power_wind':
      return buildWindTurbine(mats, hooks);
    case 'power_coal':
      return buildCoalPlant(mats, hooks, worldPos);
    case 'power_solar':
      return buildSolarFarm(mats);
    case 'water_tower':
      return buildWaterTower(mats);
    case 'water_pump':
      return buildWaterPump(tile, mats);
    case 'sewage_drain':
      return buildSewageDrain(tile, mats);
    case 'sewage_treatment':
      return buildEcoTreatmentPlant(mats);
    case 'sewage_treatment_part':
    case 'landfill_part':
    case 'recycling_center_part':
    case 'waste_to_energy_part':
    case 'plaza_fountain_part':
    case 'aquatic_center_part':
    case 'library_museum_part':
    case 'stadium_part':
      return null;
    case 'landfill':
      return buildLandfill(tile, mats, hooks);
    case 'recycling_center':
      return buildRecyclingCenter(mats);
    case 'waste_to_energy':
      return buildWasteToEnergy(mats, hooks, worldPos);
    case 'hospital':
      return buildHospital(mats);
    case 'police':
      return buildPoliceStation(mats);
    case 'fire':
      return buildFireStation(mats);
    case 'school':
      return buildSchool(mats);
    case 'park':
      return buildTropicalCityPark(tile, mats, hooks, worldPos);
    case 'plaza_fountain':
      return buildPlazaFountain(mats);
    case 'aquatic_center':
      return buildAquaticCenter(mats);
    case 'library_museum':
      return buildLibraryMuseum(mats);
    case 'stadium':
      return buildCityStadium(mats);
    case 'tree_grove':
      return buildBroadleafTree(tile, mats);
    case 'street_prop':
      return buildStreetProp(tile, mats);
    case 'bus_depot':
      return buildBusDepot(mats);
    case 'metro_entrance':
      return buildMetroEntrance(mats);
    case 'train_station':
      return buildTrainStation(mats);
    case 'cargo_center':
      return buildCargoCenter(mats);
    case 'harbor':
      return buildPassengerHarbor(mats);
    case 'cargo_harbor':
      return buildCargoHarbor(mats);
    case 'airport':
      return buildAirport(mats, hooks);
    case 'space_elevator':
      return buildSpaceElevator(mats, hooks);
    default:
      return null;
  }
}

/**
 * Full HD Indonesian Urban Residential Architecture (Lv 1–3)
 * Lv 1: Rumah Minimalis Tropis Indonesia (Atap Genteng Limasan, Pagar, Carport Baja Ringan, Batu Alam)
 * Lv 2: Rumah Cluster 2–3 Lantai / Indekos Tropis (Balkon Kisi Kayu, Toren Air Oranye, Genteng Limasan)
 * Lv 3: Apartemen Modern Perkotaan Indonesia (Podium Komersial, Menara Aksen Tropis, Taman Atap)
 */
function buildIndonesianResidential(tile: TileData, mats: MaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  const v = tile.variant;

  addPart(g, mats.unitBox, mats.parkGrass, 0, 0.03, 0, 1.9, 0.06, 1.9, false, true);

  if (tile.level === 1) {
    // Rumah Minimalis Tropis Indonesia
    const wallMat = v === 0 ? mats.warmPlaster : v === 1 ? mats.creamWall : mats.hospitalWhite;
    const roofMat = v === 2 ? mats.slateRoof : mats.terracotta;
    // Paving carport & front yard wall + minimalist iron gate (pagar rumah Indonesia!)
    addPart(g, mats.unitBox, mats.parkStone, 0.36, 0.07, 0.62, 0.68, 0.04, 0.64, false, true);
    addPart(g, mats.unitBox, mats.stoneCladding, -0.46, 0.22, 0.88, 0.86, 0.32, 0.08);
    addPart(g, mats.unitBox, mats.darkSteel, 0.38, 0.2, 0.88, 0.7, 0.28, 0.04);

    // Main house foundation & walls with Andesite stone accent pillar
    addPart(g, mats.unitBox, mats.concrete, -0.05, 0.09, -0.1, 1.48, 0.08, 1.24);
    addPart(g, mats.unitBox, wallMat, -0.08, 0.48, -0.14, 1.32, 0.72, 1.04);
    addPart(g, mats.unitBox, mats.stoneCladding, -0.52, 0.48, 0.4, 0.28, 0.72, 0.14);

    // Authentic wide-eave Indonesian Limasan Clay Tile Roof + Ridge Cap
    const roof = addPart(g, mats.unitCone, roofMat, -0.08, 1.12, -0.14, 1.82, 0.56, 1.54);
    roof.rotation.y = Math.PI / 4;
    addPart(g, mats.unitBox, roofMat, -0.08, 1.34, -0.14, 0.46, 0.1, 0.14);

    // Carport lightweight steel canopy on right side
    addPart(g, mats.unitBox, mats.darkSteel, 0.44, 0.64, 0.48, 0.62, 0.04, 0.68);
    addPart(g, mats.unitBox, mats.darkSteel, 0.72, 0.35, 0.76, 0.05, 0.58, 0.05);

    // Wooden front door & warm glowing windows
    addPart(g, mats.unitBox, mats.woodPost, -0.1, 0.32, 0.4, 0.22, 0.42, 0.04);
    addPart(g, mats.unitBox, mats.windowGlowWarm, 0.24, 0.48, 0.4, 0.32, 0.24, 0.04, false, false);
    addPart(g, mats.unitBox, mats.windowGlowWarm, -0.75, 0.48, -0.14, 0.04, 0.24, 0.42, false, false);

    // Backyard mango/tropical shrub
    addPart(g, mats.unitFoliage, mats.treeCanopyB, -0.68, 0.3, 0.6, 0.36, 0.38, 0.36);
  } else if (tile.level === 2) {
    // Rumah Cluster 2–3 Lantai / Townhouse Tropis Indonesia
    const facade = mats.resFacadeMats[v];
    addPart(g, mats.unitBox, mats.sidewalk, 0, 0.06, 0, 1.86, 0.08, 1.86, false, true);
    addPart(g, mats.unitBox, mats.stoneCladding, 0, 0.26, 0, 1.52, 0.32, 1.4);
    addPart(g, mats.unitBox, facade, 0, 1.12, 0, 1.44, 1.46, 1.32);

    // Tropical wooden louver sun-shading accent + balcony overhang
    addPart(g, mats.unitBox, mats.woodPost, -0.44, 1.24, 0.69, 0.38, 0.88, 0.06);
    addPart(g, mats.unitBox, mats.brushedSteel, 0.16, 0.96, 0.71, 0.76, 0.12, 0.16);
    addPart(g, mats.unitBox, mats.brushedSteel, 0.16, 1.44, 0.71, 0.76, 0.12, 0.16);

    // Limasan Terracotta Roof over Townhouse + Iconic Indonesian Orange Water Tank (Toren Air!)
    const roof = addPart(g, mats.unitCone, mats.terracotta, -0.08, 2.12, -0.05, 1.86, 0.58, 1.72);
    roof.rotation.y = Math.PI / 4;
    addPart(g, mats.unitBox, mats.concrete, 0.46, 1.94, -0.36, 0.44, 0.12, 0.44);
    addPart(g, mats.unitCyl, mats.torenOrange, 0.48, 2.16, -0.36, 0.28, 0.34, 0.28);
  } else {
    // Apartemen Modern Perkotaan Indonesia (Jakarta / Surabaya / Bandung style)
    const facade = mats.resFacadeMats[(v + 1) % 3];
    const towerH = 3.5 + v * 0.55;
    addPart(g, mats.unitBox, mats.sidewalk, 0, 0.06, 0, 1.9, 0.08, 1.9, false, true);
    // Commercial ground podium with shaded walkway
    addPart(g, mats.unitBox, mats.stoneCladding, 0, 0.38, 0, 1.7, 0.62, 1.7);
    addPart(g, mats.unitBox, mats.windowGlowWarm, 0, 0.32, 0.86, 1.38, 0.36, 0.04, false, false);
    // Main apartment tower with tropical vertical sun-shading fins
    addPart(g, mats.unitBox, facade, 0, 0.69 + towerH * 0.5, 0, 1.34, towerH, 1.24);
    addPart(g, mats.unitBox, mats.glassOffice, 0.44, 0.69 + towerH * 0.38, 0.28, 0.56, towerH * 0.76, 0.82);
    // Crown parapet, rooftop pool/garden & orange/blue rooftop water tanks
    addPart(g, mats.unitBox, mats.creamWall, 0, 0.69 + towerH + 0.09, 0, 1.42, 0.18, 1.32);
    addPart(g, mats.unitBox, mats.slateRoof, -0.18, 0.69 + towerH + 0.34, -0.1, 0.72, 0.38, 0.68);
    addPart(g, mats.unitBox, mats.waterTankBlue, 0.38, 0.69 + towerH + 0.2, 0.28, 0.44, 0.08, 0.46);
    addPart(g, mats.unitCyl, mats.brushedSteel, -0.18, 0.69 + towerH + 0.9, -0.1, 0.06, 0.78, 0.06);
  }

  g.rotation.y = (v * Math.PI) / 2;
  return g;
}

/**
 * Full HD Indonesian Commercial Architecture (Lv 1–3)
 * Lv 1: Deretan Ruko & Minimarket Indonesia (Strip Merah-Kuning-Biru, Kanopi Spandek, AC Outdoor, Parkir Paving)
 * Lv 2: Plaza / Mall & Gedung Perkantoran Modern (Kaca Teal Melengkung, Kanopi Drop-Off Merah-Putih, Videotron)
 * Lv 3: Menara Pencakar Langit SCBD / Sudirman (Sirip Aluminium Vertikal, Mahkota Bercahaya, Spire)
 */
function buildIndonesianCommercial(tile: TileData, mats: MaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  const v = tile.variant;
  addPart(g, mats.unitBox, mats.sidewalk, 0, 0.05, 0, 1.9, 0.08, 1.9, false, true);

  if (tile.level === 1) {
    // Iconic Indonesian Ruko 2.5 Lantai & Minimarket!
    const rukoMat = mats.rukoFacadeMats[v];
    const awningMat = v === 0 ? mats.hospitalRed : v === 1 ? mats.transitBlue : mats.treeCanopyB;
    // Main Ruko block (slightly recessed for front scooter/car parking!)
    addPart(g, mats.unitBox, rukoMat, 0, 0.74, -0.16, 1.62, 1.32, 1.24);
    // Spandek overhang canopy above storefront
    addPart(g, mats.unitBox, awningMat, 0, 0.66, 0.56, 1.66, 0.08, 0.3);
    // Illuminated vertical shop neon-box sign sticking out!
    addPart(g, mats.unitBox, mats.transitYellow, 0.76, 1.04, 0.58, 0.14, 0.52, 0.24);
    // Flat concrete roof deck with parapet, AC outdoor condensers & toren air
    addPart(g, mats.unitBox, mats.darkConcrete, 0, 1.44, -0.16, 1.68, 0.1, 1.3);
    addPart(g, mats.unitCyl, mats.torenOrange, -0.52, 1.64, -0.42, 0.26, 0.3, 0.26);
    addPart(g, mats.unitBox, mats.brushedSteel, 0.42, 1.56, -0.25, 0.3, 0.16, 0.26);
    // Parking bollards in front of ruko
    addPart(g, mats.unitCyl, mats.transitYellow, -0.68, 0.18, 0.78, 0.07, 0.22, 0.07);
    addPart(g, mats.unitCyl, mats.transitYellow, 0.68, 0.18, 0.78, 0.07, 0.22, 0.07);
  } else if (tile.level === 2) {
    // Modern Indonesian Plaza / Office (Cities: Skylines Curved-Glass Landmark + Indonesian Drop-off!)
    const facade = mats.comFacadeMats[v];
    addPart(g, mats.unitBox, mats.warmPlaster, -0.14, 1.14, -0.16, 1.24, 2.08, 0.98);
    addPart(g, mats.unitBox, facade, -0.14, 1.2, -0.16, 1.28, 1.76, 0.88);
    // Curved turquoise glass corner atrium tower
    addPart(g, mats.unitCyl, mats.glassCurvedTeal, 0.5, 1.2, 0.36, 0.68, 2.22, 0.68);
    addPart(g, mats.unitCyl, mats.brushedSteel, 0.5, 2.34, 0.36, 0.72, 0.08, 0.72);
    // Iconic Merah-Putih entrance drop-off canopy
    addPart(g, mats.unitBox, mats.hospitalRed, -0.18, 0.56, 0.56, 1.0, 0.12, 0.48);
    addPart(g, mats.unitBox, mats.hospitalWhite, -0.18, 0.64, 0.56, 0.96, 0.08, 0.44);
    // Glowing corner LED Videotron billboard!
    addPart(g, mats.unitBox, mats.windowGlowCool, -0.14, 1.65, 0.36, 0.68, 0.42, 0.05, false, false);
    addPart(g, mats.unitBox, mats.concrete, -0.16, 2.28, -0.16, 0.64, 0.22, 0.52);
  } else {
    // Menara Pencakar Langit SCBD / Sudirman Indonesia
    const facade = mats.comFacadeMats[(v + 1) % 3];
    const h = 4.8 + v * 0.9;
    addPart(g, mats.unitBox, mats.darkSteel, 0, 0.44, 0, 1.76, 0.74, 1.76);
    addPart(g, mats.unitBox, facade, 0, 0.81 + h * 0.35, 0, 1.46, h * 0.7, 1.46);
    addPart(g, mats.unitBox, mats.glassSkyscraper, 0, 0.81 + h * 0.7 + h * 0.15, 0, 1.14, h * 0.3, 1.14);
    // Tropical aluminum sun-shading vertical fins
    addPart(g, mats.unitBox, mats.brushedSteel, -0.74, 0.81 + h * 0.35, 0.74, 0.1, h * 0.72, 0.1);
    addPart(g, mats.unitBox, mats.brushedSteel, 0.74, 0.81 + h * 0.35, -0.74, 0.1, h * 0.72, 0.1);
    addPart(g, mats.unitBox, mats.brushedSteel, 0.74, 0.81 + h * 0.35, 0.74, 0.1, h * 0.72, 0.1);
    // Illuminated architectural crown & spire
    addPart(g, mats.unitBox, mats.windowGlowWarm, 0, 0.81 + h + 0.09, 0, 1.18, 0.16, 1.18, false, false);
    addPart(g, mats.unitBox, mats.darkSteel, 0, 0.81 + h + 0.3, 0, 0.78, 0.32, 0.78);
    addPart(g, mats.unitCyl, mats.brushedSteel, 0, 0.81 + h + 1.14, 0, 0.08, 1.46, 0.08);
  }

  g.rotation.y = (v * Math.PI) / 2;
  return g;
}

/**
 * Full HD Indonesian Industrial Estate Architecture (Cikarang / Karawang / Rungkut)
 * Lv 1: Gudang Spandek Biru/Marun dengan Pintu Loading Dock & Kontainer
 * Lv 2: Pabrik Manufaktur Atap Monitor Ventilasi Tropis + Pos Satpam + Cerobong
 * Lv 3: Kompleks Industri Besar dengan Silo Baja, Pipa & Cerobong Belang Merah-Putih
 */
function buildIndonesianIndustrial(
  tile: TileData,
  mats: MaterialLibrary,
  hooks: AnimatedHooks,
  worldPos: THREE.Vector3,
): THREE.Group {
  const g = new THREE.Group();
  const v = tile.variant;
  const roofMat = v === 1 ? mats.spandekMaroon : mats.spandekBlue;
  addPart(g, mats.unitBox, mats.darkConcrete, 0, 0.05, 0, 1.92, 0.08, 1.92, false, true);

  if (tile.level === 1) {
    // Gudang Pergudangan Atap Spandek Gelombang Khas Indonesia
    addPart(g, mats.unitBox, mats.indFacadeMat, 0, 0.5, -0.1, 1.6, 0.84, 1.24);
    // Sloped corrugated spandek pitched roof (2 tilted planes)
    const rLeft = addPart(g, mats.unitBox, roofMat, 0, 1.0, -0.4, 1.68, 0.08, 0.72);
    rLeft.rotation.x = -0.22;
    const rRight = addPart(g, mats.unitBox, roofMat, 0, 1.0, 0.2, 1.68, 0.08, 0.72);
    rRight.rotation.x = 0.22;
    // Loading dock roller shutters + security booth
    addPart(g, mats.unitBox, mats.darkSteel, -0.36, 0.34, 0.54, 0.48, 0.52, 0.06);
    addPart(g, mats.unitBox, mats.darkSteel, 0.36, 0.34, 0.54, 0.48, 0.52, 0.06);
    addPart(g, mats.unitBox, mats.containerMats[v % 4], 0.56, 0.22, 0.78, 0.42, 0.24, 0.22);
    addPart(g, mats.unitBox, mats.creamWall, -0.72, 0.28, 0.76, 0.28, 0.38, 0.26);
  } else if (tile.level === 2) {
    // Pabrik Manufaktur Tropis dengan Ventilasi Atap Monitor & Cerobong
    addPart(g, mats.unitBox, mats.indFacadeMat, -0.08, 0.64, 0.1, 1.54, 1.14, 1.28);
    // Spandek main roof + elevated tropical heat-vent roof monitor!
    addPart(g, mats.unitBox, roofMat, -0.08, 1.24, 0.1, 1.62, 0.12, 1.36);
    addPart(g, mats.unitBox, mats.darkSteel, -0.08, 1.4, 0.1, 1.32, 0.18, 0.44);
    addPart(g, mats.unitBox, roofMat, -0.08, 1.52, 0.1, 1.4, 0.08, 0.56);
    // Steel storage silo & blue-white factory office annex
    addPart(g, mats.unitCyl, mats.brushedSteel, 0.66, 0.68, -0.45, 0.48, 1.24, 0.48);
    // Smokestacks with red/white safety bands
    addPart(g, mats.unitCyl, mats.concrete, -0.58, 1.22, -0.62, 0.24, 2.34, 0.24);
    addPart(g, mats.unitCyl, mats.hospitalRed, -0.58, 2.1, -0.62, 0.26, 0.24, 0.26);
    addPart(g, mats.unitCyl, mats.darkSteel, -0.22, 1.04, -0.62, 0.2, 1.96, 0.2);
    hooks.smokePositions.push(new THREE.Vector3(worldPos.x - 0.58, worldPos.y + 2.45, worldPos.z - 0.62));
  } else {
    // Kompleks Industri & Kilang Besar
    addPart(g, mats.unitBox, mats.indFacadeMat, 0, 0.86, 0.15, 1.66, 1.58, 1.26);
    addPart(g, mats.unitBox, roofMat, 0, 1.72, 0.15, 1.74, 0.16, 1.34);
    addPart(g, mats.unitCyl, mats.hospitalWhite, 0.56, 0.88, -0.56, 0.56, 1.64, 0.56);
    addPart(g, mats.unitCyl, mats.transitBlue, 0.56, 1.42, -0.56, 0.58, 0.18, 0.58);
    addPart(g, mats.unitCyl, mats.brushedSteel, 0.0, 0.74, -0.56, 0.48, 1.36, 0.48);
    addPart(g, mats.unitCyl, mats.concrete, -0.58, 1.58, -0.56, 0.26, 3.05, 0.26);
    addPart(g, mats.unitCyl, mats.hospitalRed, -0.58, 2.78, -0.56, 0.28, 0.28, 0.28);
    addPart(g, mats.unitCyl, mats.hospitalRed, -0.58, 2.24, -0.56, 0.28, 0.24, 0.28);
    addPart(g, mats.unitCyl, mats.concrete, -0.24, 1.34, -0.56, 0.22, 2.58, 0.22);
    hooks.smokePositions.push(new THREE.Vector3(worldPos.x - 0.58, worldPos.y + 3.18, worldPos.z - 0.56));
  }

  if (tile.level === 1) g.rotation.y = (v * Math.PI) / 2;
  return g;
}

/**
 * 1. Taman Kota Tropis (1x1): Neat green lawn, circular walkway, benches, night garden lamps,
 * and 4 instanced tropical palm/shade trees (zero extra GPU draw calls on Android!)
 */
function buildTropicalCityPark(
  tile: TileData,
  mats: MaterialLibrary,
  hooks: AnimatedHooks,
  worldPos: THREE.Vector3,
): THREE.Group {
  const g = new THREE.Group();
  // Neat lush lawn base + raised stone curb border
  addPart(g, mats.unitBox, mats.parkGrass, 0, 0.05, 0, 1.94, 0.1, 1.94, false, true);

  // Circular paved walkway + 4 neat entry paths
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.6, 20), mats.parkStone);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.112;
  ring.receiveShadow = true;
  g.add(ring);
  addPart(g, mats.unitBox, mats.parkStone, 0, 0.106, 0, 1.9, 0.02, 0.18, false, true);
  addPart(g, mats.unitBox, mats.parkStone, 0, 0.106, 0, 0.18, 0.02, 1.9, false, true);

  // Central tropical planter bed with flowering shrub accent
  addPart(g, mats.unitCyl, mats.parkStone, 0, 0.15, 0, 0.56, 0.1, 0.56);
  addPart(g, mats.unitCyl, mats.parkGrass, 0, 0.19, 0, 0.44, 0.05, 0.44, false, true);
  addPart(g, mats.unitFoliage, mats.treeCanopyC, 0, 0.28, 0, 0.28, 0.18, 0.28);

  // 2 wooden park benches facing the walkway
  addPart(g, mats.unitBox, mats.woodPost, -0.46, 0.17, 0.0, 0.1, 0.07, 0.34);
  addPart(g, mats.unitBox, mats.woodPost, 0.46, 0.17, 0.0, 0.1, 0.07, 0.34);

  // 2 garden lamps that glow warmly at night
  for (const [lx, lz] of [
    [-0.36, -0.36],
    [0.36, 0.36],
  ]) {
    addPart(g, mats.unitCyl, mats.darkSteel, lx, 0.34, lz, 0.04, 0.48, 0.04);
    addPart(g, mats.unitSphere, mats.lampGlowMat, lx, 0.62, lz, 0.14, 0.14, 0.14, false, false);
  }

  // Register 4 tropical palm/shade trees into InstancedMesh hooks for ultra-light 60 FPS rendering
  const palmOffsets: Array<[number, number, number]> = [
    [-0.68, -0.68, 0.96],
    [0.68, -0.68, 1.06],
    [-0.68, 0.68, 1.02],
    [0.68, 0.68, 0.92],
  ];
  palmOffsets.forEach(([px, pz, sc], idx) => {
    hooks.parkPalms.push({
      x: worldPos.x + px,
      y: worldPos.y + 0.08,
      z: worldPos.z + pz,
      scale: sc * (0.94 + ((tile.variant + idx) % 3) * 0.07),
      rot: (tile.x * 1.7 + tile.z * 2.3 + idx * 1.4) % (Math.PI * 2),
    });
  });

  return g;
}

/**
 * 2. Alun-Alun & Bundaran Air Mancur (2x2): Wide Indonesian paved plaza, tiered central fountain pool,
 * heritage Tugu monument obelisk, landscaped corner planters, and warm uplights at night!
 */
function buildPlazaFountain(mats: MaterialLibrary): THREE.Group {
  const root = new THREE.Group();
  const g = new THREE.Group();
  g.position.set(TILE_SIZE * 0.5, 0, TILE_SIZE * 0.5);
  root.add(g);

  // Expansive Indonesian patterned stone plaza base (3.88 x 3.88)
  addPart(g, mats.unitBox, mats.parkStone, 0, 0.06, 0, 3.88, 0.12, 3.88, false, true);
  addPart(g, mats.unitBox, mats.concrete, 0, 0.125, 0, 3.52, 0.03, 3.52, false, true);

  // 4 lush corner tropical garden planters + wooden benches
  const corners: Array<[number, number]> = [
    [-1.42, -1.42],
    [1.42, -1.42],
    [-1.42, 1.42],
    [1.42, 1.42],
  ];
  for (const [cx, cz] of corners) {
    addPart(g, mats.unitBox, mats.stoneCladding, cx, 0.18, cz, 0.86, 0.14, 0.86);
    addPart(g, mats.unitBox, mats.parkGrass, cx, 0.25, cz, 0.74, 0.05, 0.74, false, true);
    addPart(g, mats.unitCyl, mats.treeTrunk, cx, 0.48, cz, 0.08, 0.44, 0.08);
    addPart(g, mats.unitFoliage, mats.treeCanopyB, cx, 0.84, cz, 0.52, 0.46, 0.52);
  }
  // Plaza benches on 4 cardinal sides
  addPart(g, mats.unitBox, mats.woodPost, 0, 0.2, -1.55, 0.76, 0.1, 0.16);
  addPart(g, mats.unitBox, mats.woodPost, 0, 0.2, 1.55, 0.76, 0.1, 0.16);
  addPart(g, mats.unitBox, mats.woodPost, -1.55, 0.2, 0, 0.16, 0.1, 0.76);
  addPart(g, mats.unitBox, mats.woodPost, 1.55, 0.2, 0, 0.16, 0.1, 0.76);

  // Central Tiered Circular Fountain Pool (Bundaran Air Mancur)
  addPart(g, mats.unitCyl, mats.hospitalWhite, 0, 0.22, 0, 2.08, 0.22, 2.08);
  addPart(g, mats.unitCyl, mats.fountainWaterMat, 0, 0.28, 0, 1.86, 0.12, 1.86, false, true);
  // Tier 2 basin
  addPart(g, mats.unitCyl, mats.hospitalWhite, 0, 0.44, 0, 1.12, 0.24, 1.12);
  addPart(g, mats.unitCyl, mats.fountainWaterMat, 0, 0.52, 0, 0.96, 0.1, 0.96, false, true);
  // Rising water jets around the monument
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    addPart(
      g,
      mats.unitCyl,
      mats.fountainWaterMat,
      Math.cos(a) * 0.62,
      0.56,
      Math.sin(a) * 0.62,
      0.08,
      0.42,
      0.08,
      false,
      false,
    );
  }

  // Iconic Indonesian Heritage Tugu Monument in center of fountain
  addPart(g, mats.unitBox, mats.stoneCladding, 0, 0.72, 0, 0.46, 0.36, 0.46);
  addPart(g, mats.unitBox, mats.hospitalWhite, 0, 1.38, 0, 0.24, 1.02, 0.24);
  addPart(g, mats.unitBox, mats.hospitalWhite, 0, 1.88, 0, 0.38, 0.1, 0.38);
  addPart(g, mats.unitCone, mats.craneYellow, 0, 2.12, 0, 0.22, 0.38, 0.22);

  // 4 Warm Golden Night Uplights ringing the fountain plaza
  for (const [lx, lz] of [
    [-1.12, -1.12],
    [1.12, -1.12],
    [-1.12, 1.12],
    [1.12, 1.12],
  ]) {
    addPart(g, mats.unitCyl, mats.darkSteel, lx, 0.44, lz, 0.06, 0.64, 0.06);
    addPart(g, mats.unitSphere, mats.fountainWarmGlowMat, lx, 0.82, lz, 0.2, 0.2, 0.2, false, false);
  }

  return root;
}

/**
 * 3. Kolam Renang Umum / Arena Akuatik (2x2): Modern blue-and-white ticket pavilion,
 * large bright-blue lane-marked swimming pool glowing turquoise at night, and poolside umbrellas!
 */
function buildAquaticCenter(mats: MaterialLibrary): THREE.Group {
  const root = new THREE.Group();
  const g = new THREE.Group();
  g.position.set(TILE_SIZE * 0.5, 0, TILE_SIZE * 0.5);
  root.add(g);

  // Bright sunlit stone pool deck + neat green perimeter strip
  addPart(g, mats.unitBox, mats.parkGrass, 0, 0.04, 0, 3.92, 0.08, 3.92, false, true);
  addPart(g, mats.unitBox, mats.parkStone, 0, 0.1, 0, 3.68, 0.09, 3.68, false, true);

  // Modern Blue-and-White Ticket Pavilion & Locker Hall along the North side
  addPart(g, mats.unitBox, mats.hospitalWhite, 0, 0.52, -1.26, 3.24, 0.78, 0.92);
  addPart(g, mats.unitBox, mats.windowGlowWarm, 0, 0.52, -0.79, 2.35, 0.44, 0.05, false, false);
  // Sweeping modern blue-white layered canopy roof
  addPart(g, mats.unitBox, mats.transitBlue, 0, 0.98, -1.22, 3.44, 0.14, 1.18);
  addPart(g, mats.unitBox, mats.hospitalWhite, 0, 1.09, -1.26, 2.6, 0.1, 0.86);
  addPart(g, mats.unitBox, mats.transitBlue, 0, 1.18, -1.26, 1.4, 0.09, 0.58);

  // Large Olympic Swimming Pool with procedural lane lines & night turquoise glow!
  addPart(g, mats.unitBox, mats.hospitalWhite, 0, 0.16, 0.24, 2.94, 0.1, 1.72, false, true);
  addPart(g, mats.unitBox, mats.poolWaterMat, 0, 0.2, 0.24, 2.74, 0.05, 1.52, false, true);

  // 5 white competition starting blocks along the West edge of the pool
  for (let i = 0; i < 5; i++) {
    const bz = -0.36 + i * 0.3;
    addPart(g, mats.unitBox, mats.hospitalWhite, -1.46, 0.26, bz, 0.14, 0.14, 0.12);
  }

  // Poolside colorful lounge umbrellas & wooden sunbeds along the South deck
  const umbrellaMats = [mats.transitOrange, mats.transitBlue, mats.craneYellow, mats.hospitalRed];
  for (let i = 0; i < 4; i++) {
    const ux = -1.14 + i * 0.76;
    const uz = 1.42;
    addPart(g, mats.unitBox, mats.woodPost, ux + 0.14, 0.19, uz, 0.24, 0.06, 0.42);
    addPart(g, mats.unitCyl, mats.brushedSteel, ux, 0.46, uz, 0.04, 0.62, 0.04);
    addPart(g, mats.unitCone, umbrellaMats[i % umbrellaMats.length], ux, 0.82, uz, 0.56, 0.2, 0.56);
  }

  // 2 poolside night lamps
  addPart(g, mats.unitCyl, mats.darkSteel, -1.64, 0.48, 0.24, 0.05, 0.72, 0.05);
  addPart(g, mats.unitSphere, mats.lampGlowMat, -1.64, 0.88, 0.24, 0.15, 0.15, 0.15, false, false);
  addPart(g, mats.unitCyl, mats.darkSteel, 1.64, 0.48, 0.24, 0.05, 0.72, 0.05);
  addPart(g, mats.unitSphere, mats.lampGlowMat, 1.64, 0.88, 0.24, 0.15, 0.15, 0.15, false, false);

  return root;
}

/**
 * 4. Perpustakaan & Museum Kota (2x2): Modern-classical domed civic landmark with colonnade pillars,
 * wide grand staircase, and warm glowing glass windows at night!
 */
function buildLibraryMuseum(mats: MaterialLibrary): THREE.Group {
  const root = new THREE.Group();
  const g = new THREE.Group();
  g.position.set(TILE_SIZE * 0.5, 0, TILE_SIZE * 0.5);
  root.add(g);

  // Landscaped civic terrace + twin front lawn beds
  addPart(g, mats.unitBox, mats.parkGrass, 0, 0.04, 0, 3.92, 0.08, 3.92, false, true);
  addPart(g, mats.unitBox, mats.parkStone, 0, 0.11, 0, 3.64, 0.12, 3.56, false, true);

  // Wide Grand Front Staircase (3 stepped marble/stone tiers facing +Z)
  addPart(g, mats.unitBox, mats.hospitalWhite, 0, 0.2, 1.38, 2.25, 0.09, 0.54, false, true);
  addPart(g, mats.unitBox, mats.hospitalWhite, 0, 0.28, 1.24, 2.1, 0.09, 0.36, false, true);
  addPart(g, mats.unitBox, mats.hospitalWhite, 0, 0.36, 1.12, 1.96, 0.09, 0.22, false, true);

  // Main Classical-Modern Building Hall + Flanking Wings
  addPart(g, mats.unitBox, mats.creamWall, 0, 0.92, -0.22, 3.18, 1.16, 1.96);
  // Warm glowing tall gallery glass windows on front, sides, and back
  addPart(g, mats.unitBox, mats.windowGlowWarm, 0, 0.92, 0.77, 2.48, 0.68, 0.05, false, false);
  addPart(g, mats.unitBox, mats.windowGlowWarm, -1.6, 0.92, -0.22, 0.05, 0.62, 1.38, false, false);
  addPart(g, mats.unitBox, mats.windowGlowWarm, 1.6, 0.92, -0.22, 0.05, 0.62, 1.38, false, false);
  addPart(g, mats.unitBox, mats.windowGlowWarm, 0, 0.92, -1.21, 2.35, 0.62, 0.05, false, false);

  // Roofline Classical Cornice & Portico Entablature
  addPart(g, mats.unitBox, mats.hospitalWhite, 0, 1.54, -0.1, 3.34, 0.14, 2.34);
  addPart(g, mats.unitBox, mats.stoneCladding, 0, 1.64, -0.22, 3.1, 0.1, 1.92);

  // 6 Grand White Classical Colonnade Pillars across the front portico
  for (let i = 0; i < 6; i++) {
    const px = -1.25 + i * 0.5;
    addPart(g, mats.unitCyl, mats.hospitalWhite, px, 0.92, 0.96, 0.14, 1.12, 0.14);
  }
  // Portico Pediment Crown
  addPart(g, mats.unitBox, mats.hospitalWhite, 0, 1.56, 0.96, 2.76, 0.16, 0.34);
  const ped = addPart(g, mats.unitCone, mats.creamWall, 0, 1.82, 0.96, 2.2, 0.38, 0.44);
  ped.rotation.y = Math.PI / 4;

  // Iconic Central Copper-Teal Civic Dome on Windowed Drum + Gold Finial
  addPart(g, mats.unitCyl, mats.hospitalWhite, 0, 1.84, -0.22, 1.46, 0.36, 1.46);
  addPart(g, mats.unitCyl, mats.windowGlowWarm, 0, 1.86, -0.22, 1.49, 0.16, 1.49, false, false);
  addPart(g, mats.unitSphere, mats.museumDomeMat, 0, 2.1, -0.22, 1.42, 0.96, 1.42);
  addPart(g, mats.unitCyl, mats.craneYellow, 0, 2.66, -0.22, 0.08, 0.28, 0.08);

  // Twin entrance lamps
  for (const lx of [-1.32, 1.32]) {
    addPart(g, mats.unitCyl, mats.darkSteel, lx, 0.44, 1.52, 0.05, 0.64, 0.05);
    addPart(g, mats.unitSphere, mats.fountainWarmGlowMat, lx, 0.8, 1.52, 0.16, 0.16, 0.16, false, false);
  }

  return root;
}

/**
 * 5. Stadion Kota (3x3 — 6x6 world units): Multi-tiered oval football stadium with wrap-around
 * stands, striped green grass pitch with crisp white markings, and 4 tall blazing night floodlight towers!
 */
function buildCityStadium(mats: MaterialLibrary): THREE.Group {
  const root = new THREE.Group();
  const g = new THREE.Group();
  // 3x3 anchor at (x, z) spans (x..x+2, z..z+2) -> exact center offset is (+TILE_SIZE, 0, +TILE_SIZE)
  g.position.set(TILE_SIZE, 0, TILE_SIZE);
  root.add(g);

  // Expansive stadium concourse plaza & landscaped trim (5.88 x 5.88)
  addPart(g, mats.unitBox, mats.parkGrass, 0, 0.04, 0, 5.9, 0.08, 5.9, false, true);
  addPart(g, mats.unitBox, mats.parkStone, 0, 0.09, 0, 5.62, 0.08, 5.62, false, true);

  // Crisp Green Striped Football Pitch with Procedural White Field Markings at center
  addPart(g, mats.unitBox, mats.stadiumPitchMat, 0, 0.15, 0, 3.18, 0.06, 2.1, false, true);

  // White Goal Frames at West & East ends of the pitch
  for (const gx of [-1.42, 1.42]) {
    addPart(g, mats.unitBox, mats.hospitalWhite, gx, 0.27, -0.22, 0.04, 0.2, 0.04, false, false);
    addPart(g, mats.unitBox, mats.hospitalWhite, gx, 0.27, 0.22, 0.04, 0.2, 0.04, false, false);
    addPart(g, mats.unitBox, mats.hospitalWhite, gx, 0.37, 0, 0.04, 0.04, 0.48, false, false);
  }

  // Multi-tiered Oval Stadium Bowl (built cleanly from lightweight low-poly ring segments!)
  const segments = 20;
  const rxInner = 1.88;
  const rzInner = 1.38;
  const rxOuter = 2.52;
  const rzOuter = 2.02;

  for (let i = 0; i < segments; i++) {
    const a0 = (i / segments) * Math.PI * 2;
    const a1 = ((i + 1) / segments) * Math.PI * 2;
    const am = (a0 + a1) * 0.5;
    const cosM = Math.cos(am);
    const sinM = Math.sin(am);

    const tx = -Math.sin(am) * ((rxInner + rxOuter) * 0.5);
    const tz = Math.cos(am) * ((rzInner + rzOuter) * 0.5);
    const rotY = Math.atan2(tx, tz);
    const segLen = Math.hypot(
      (Math.cos(a1) - Math.cos(a0)) * ((rxInner + rxOuter) * 0.5),
      (Math.sin(a1) - Math.sin(a0)) * ((rzInner + rzOuter) * 0.5),
    );

    // Lower seating tier (vivid Merah-Putih Indonesian stadium seats!)
    const lx = cosM * (rxInner + 0.16);
    const lz = sinM * (rzInner + 0.16);
    const lowerSeat = addPart(
      g,
      mats.unitBox,
      i % 2 === 0 ? mats.hospitalRed : mats.transitBlue,
      lx,
      0.34,
      lz,
      0.34,
      0.42,
      segLen * 1.04,
      true,
      true,
    );
    lowerSeat.rotation.y = rotY;

    // Upper seating tier + concrete stadium outer facade
    const ux = cosM * (rxInner + 0.44);
    const uz = sinM * (rzInner + 0.44);
    const upperTier = addPart(
      g,
      mats.unitBox,
      mats.hospitalWhite,
      ux,
      0.66,
      uz,
      0.36,
      1.04,
      segLen * 1.06,
      true,
      true,
    );
    upperTier.rotation.y = rotY;

    // Exterior architectural steel ribs
    const ox = cosM * rxOuter;
    const oz = sinM * rzOuter;
    const facade = addPart(
      g,
      mats.unitBox,
      mats.concrete,
      ox,
      0.66,
      oz,
      0.16,
      1.12,
      segLen * 1.08,
      true,
      true,
    );
    facade.rotation.y = rotY;

    // Sweeping cantilevered white roof canopy over the stands
    const rx = cosM * (rxInner + 0.34);
    const rz = sinM * (rzInner + 0.34);
    const canopy = addPart(
      g,
      mats.unitBox,
      mats.hospitalWhite,
      rx,
      1.26,
      rz,
      0.72,
      0.1,
      segLen * 1.08,
      true,
      true,
    );
    canopy.rotation.y = rotY;
  }

  // 4 Tall Steel Floodlight Towers at the 4 Stadium Corners (glowing brightly at night & Match Day!)
  const towerCorners: Array<[number, number]> = [
    [-2.42, -2.02],
    [2.42, -2.02],
    [-2.42, 2.02],
    [2.42, 2.02],
  ];
  for (const [tx, tz] of towerCorners) {
    // Tall steel pylon
    addPart(g, mats.unitCyl, mats.brushedSteel, tx, 1.38, tz, 0.14, 2.58, 0.14);
    // Angled lamp bank head aimed inward toward the pitch
    const head = new THREE.Group();
    head.position.set(tx, 2.66, tz);
    head.lookAt(0, 0.25, 0);
    addPart(head, mats.unitBox, mats.darkSteel, 0, 0, -0.05, 0.62, 0.36, 0.1, false, false);
    addPart(head, mats.unitBox, mats.floodlightGlowMat, 0, 0, 0.04, 0.56, 0.3, 0.06, false, false);
    g.add(head);
  }

  return root;
}

function buildInterchange(roadMask: number, mats: MaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  const s = TILE_SIZE;
  addPart(g, mats.unitBox, mats.parkGrass, 0, 0.04, 0, s, 0.08, s, false, true);
  addPart(g, mats.unitBox, mats.highwayMat, 0, 0.09, 0, s, 0.08, 0.78, false, true);
  addPart(g, mats.unitCyl, mats.concrete, -0.58, 0.34, -0.56, 0.14, 0.56, 0.14);
  addPart(g, mats.unitCyl, mats.concrete, 0.58, 0.34, 0.56, 0.14, 0.56, 0.14);
  addPart(g, mats.unitCyl, mats.concrete, -0.58, 0.34, 0.56, 0.14, 0.56, 0.14);
  addPart(g, mats.unitCyl, mats.concrete, 0.58, 0.34, -0.56, 0.14, 0.56, 0.14);

  addPart(g, mats.unitBox, mats.highwayMat, 0, 0.62, 0, 0.72, 0.12, s);
  addPart(g, mats.unitBox, mats.brushedSteel, -0.36, 0.72, 0, 0.05, 0.1, s);
  addPart(g, mats.unitBox, mats.brushedSteel, 0.36, 0.72, 0, 0.05, 0.1, s);

  const rampGeo = new THREE.TorusGeometry(0.56, 0.12, 8, 20, Math.PI * 0.55);
  rampGeo.rotateX(Math.PI / 2);
  const ramp1 = new THREE.Mesh(rampGeo, mats.asphaltPlain);
  ramp1.position.set(0.32, 0.34, 0.32);
  ramp1.rotation.z = 0.22;
  ramp1.castShadow = true;
  g.add(ramp1);

  const ramp2 = new THREE.Mesh(rampGeo, mats.asphaltPlain);
  ramp2.position.set(-0.32, 0.34, -0.32);
  ramp2.rotation.y = Math.PI;
  ramp2.rotation.z = -0.22;
  ramp2.castShadow = true;
  g.add(ramp2);

  addPart(g, mats.unitFoliage, mats.treeCanopyB, 0.72, 0.24, -0.72, 0.3, 0.32, 0.3);
  addPart(g, mats.unitFoliage, mats.treeCanopyA, -0.72, 0.24, 0.72, 0.28, 0.3, 0.28);

  if ((roadMask & 1) !== 0 && (roadMask & 4) !== 0 && (roadMask & 2) === 0) {
    g.rotation.y = Math.PI / 2;
  }
  return g;
}

function buildBroadleafTree(tile: TileData, mats: MaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  addPart(g, mats.unitCyl, mats.parkGrass, 0, 0.04, 0, 0.85, 0.08, 0.85, false, true);
  addPart(g, mats.unitCyl, mats.treeTrunk, 0, 0.52, 0, 0.22, 1.05, 0.22);
  const b1 = addPart(g, mats.unitCyl, mats.treeTrunk, 0.16, 0.92, 0.08, 0.1, 0.55, 0.1);
  b1.rotation.z = -0.52;
  const b2 = addPart(g, mats.unitCyl, mats.treeTrunk, -0.16, 0.88, -0.1, 0.1, 0.52, 0.1);
  b2.rotation.z = 0.48;

  addPart(g, mats.unitFoliage, mats.treeCanopyA, 0, 1.38, 0, 0.98, 0.82, 0.96);
  addPart(g, mats.unitFoliage, mats.treeCanopyB, 0.38, 1.24, 0.24, 0.68, 0.6, 0.66);
  addPart(g, mats.unitFoliage, mats.treeCanopyB, -0.36, 1.28, -0.22, 0.7, 0.62, 0.68);
  addPart(g, mats.unitFoliage, mats.treeCanopyC, -0.28, 1.56, 0.28, 0.58, 0.52, 0.58);
  addPart(g, mats.unitFoliage, mats.treeCanopyC, 0.24, 1.66, -0.2, 0.56, 0.54, 0.54);
  addPart(g, mats.unitFoliage, mats.treeCanopyB, 0.04, 1.92, 0.04, 0.58, 0.48, 0.56);

  g.rotation.y = (tile.variant * Math.PI) / 2.2;
  return g;
}

function buildStreetProp(tile: TileData, mats: MaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  addPart(g, mats.unitBox, mats.parkStone, 0, 0.04, 0, 1.72, 0.08, 1.72, false, true);

  addPart(g, mats.unitBox, mats.woodPost, -0.36, 0.48, 0.22, 0.14, 0.88, 0.14);
  addPart(g, mats.unitBox, mats.bronzeStatue, -0.36, 0.96, 0.22, 0.28, 0.24, 0.52);
  const archTop = addPart(g, mats.unitCyl, mats.bronzeStatue, -0.36, 1.08, 0.22, 0.28, 0.52, 0.28);
  archTop.rotation.x = Math.PI / 2;
  addPart(g, mats.unitBox, mats.hospitalRed, -0.2, 1.04, 0.32, 0.04, 0.18, 0.06);

  addPart(g, mats.unitBox, mats.woodPost, 0.34, 0.28, -0.18, 0.72, 0.07, 0.28);
  addPart(g, mats.unitBox, mats.woodPost, 0.34, 0.48, -0.3, 0.72, 0.24, 0.06);
  addPart(g, mats.unitBox, mats.darkSteel, 0.04, 0.18, -0.18, 0.06, 0.28, 0.26);
  addPart(g, mats.unitBox, mats.darkSteel, 0.64, 0.18, -0.18, 0.06, 0.28, 0.26);

  addPart(g, mats.unitBox, mats.concrete, 0.38, 0.18, 0.48, 0.48, 0.24, 0.48);
  addPart(g, mats.unitFoliage, mats.treeCanopyC, 0.38, 0.4, 0.48, 0.42, 0.3, 0.42);
  addPart(g, mats.unitCyl, mats.darkSteel, -0.52, 0.62, -0.48, 0.07, 1.15, 0.07);
  addPart(g, mats.unitSphere, mats.lampGlowMat, -0.52, 1.24, -0.48, 0.18, 0.22, 0.18, false, false);

  g.rotation.y = (tile.variant * Math.PI) / 2;
  return g;
}

function buildAirport(mats: MaterialLibrary, hooks: AnimatedHooks): THREE.Group {
  const g = new THREE.Group();
  addPart(g, mats.unitBox, mats.asphaltPlain, 0, 0.05, 0, 1.96, 0.1, 1.96, false, true);
  for (let i = -3; i <= 3; i++) {
    addPart(g, mats.unitBox, mats.hospitalWhite, i * 0.22, 0.11, 0.68, 0.12, 0.02, 0.32, false, true);
  }
  addPart(g, mats.unitBox, mats.concrete, 0, 0.26, -0.28, 1.76, 0.34, 0.72);
  addPart(g, mats.unitBox, mats.glassOffice, 0, 0.48, -0.28, 1.72, 0.22, 0.68);
  for (let x = -0.72; x <= 0.74; x += 0.24) {
    addPart(g, mats.unitBox, mats.brushedSteel, x, 0.62, -0.28, 0.06, 0.14, 0.76);
  }
  addPart(g, mats.unitBox, mats.creamWall, -0.42, 0.34, 0.22, 0.16, 0.16, 0.44);
  addPart(g, mats.unitBox, mats.creamWall, 0.32, 0.34, 0.22, 0.16, 0.16, 0.44);

  addPart(g, mats.unitCyl, mats.concrete, 0.72, 0.92, -0.68, 0.24, 1.7, 0.24);
  addPart(g, mats.unitCyl, mats.glassCurvedTeal, 0.72, 1.86, -0.68, 0.48, 0.28, 0.48);
  addPart(g, mats.unitCyl, mats.darkSteel, 0.72, 2.04, -0.68, 0.52, 0.08, 0.52);

  const radar = new THREE.Group();
  radar.position.set(0.72, 2.18, -0.68);
  addPart(radar, mats.unitBox, mats.brushedSteel, 0, 0.04, 0, 0.36, 0.12, 0.06);
  g.add(radar);
  hooks.radarDishes.push(radar);

  addPart(g, mats.unitCyl, mats.hospitalWhite, -0.42, 0.22, 0.52, 0.12, 0.52, 0.12).rotation.x = Math.PI / 2;
  addPart(g, mats.unitBox, mats.brushedSteel, -0.42, 0.22, 0.48, 0.52, 0.03, 0.12);
  addPart(g, mats.unitBox, mats.transitBlue, -0.42, 0.3, 0.28, 0.04, 0.16, 0.1);
  return g;
}

function buildBusDepot(mats: MaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  addPart(g, mats.unitBox, mats.asphaltPlain, 0, 0.05, 0, 1.92, 0.1, 1.92, false, true);
  addPart(g, mats.unitBox, mats.transitYellow, 0.18, 0.42, -0.18, 1.38, 0.68, 0.96);
  addPart(g, mats.unitBox, mats.spandekBlue, 0.18, 0.78, -0.18, 1.44, 0.1, 1.02);
  addPart(g, mats.unitBox, mats.creamWall, -0.58, 0.48, 0.18, 0.58, 0.8, 1.24);
  addPart(g, mats.unitBox, mats.glassOffice, -0.58, 0.58, 0.22, 0.62, 0.28, 1.12);
  for (let i = 0; i < 3; i++) {
    addPart(g, mats.unitBox, mats.darkSteel, -0.18 + i * 0.38, 0.32, 0.32, 0.28, 0.46, 0.05);
    addPart(g, mats.unitBox, mats.glassOffice, -0.14 + i * 0.38, 0.86, -0.18, 0.22, 0.06, 0.64);
  }
  addPart(g, mats.unitBox, mats.transitBlue, 0.25, 0.24, 0.64, 0.66, 0.22, 0.24);
  addPart(g, mats.unitBox, mats.hospitalWhite, 0.25, 0.36, 0.64, 0.64, 0.06, 0.22);
  return g;
}

function buildMetroEntrance(mats: MaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  addPart(g, mats.unitBox, mats.sidewalk, 0, 0.06, 0, 1.92, 0.12, 1.92, false, true);
  addPart(g, mats.unitBox, mats.asphaltPlain, 0, 0.13, 0.05, 0.76, 0.04, 1.08, false, true);
  addPart(g, mats.unitBox, mats.windowGlowWarm, 0, 0.16, -0.18, 0.56, 0.06, 0.46, false, false);
  const arch = new THREE.Mesh(
    new THREE.CylinderGeometry(0.46, 0.46, 0.96, 16, 1, true, 0, Math.PI),
    mats.glassOffice,
  );
  arch.rotation.z = Math.PI / 2;
  arch.rotation.y = Math.PI / 2;
  arch.position.set(0, 0.16, -0.05);
  arch.castShadow = true;
  g.add(arch);
  for (const rz of [-0.46, 0, 0.42]) {
    addPart(g, mats.unitBox, mats.brushedSteel, -0.46, 0.34, rz, 0.06, 0.42, 0.06);
    addPart(g, mats.unitBox, mats.brushedSteel, 0.46, 0.34, rz, 0.06, 0.42, 0.06);
  }
  addPart(g, mats.unitCyl, mats.darkSteel, 0.66, 0.54, 0.64, 0.07, 0.9, 0.07);
  addPart(g, mats.unitBox, mats.transitBlue, 0.66, 1.0, 0.64, 0.34, 0.34, 0.1);
  addPart(g, mats.unitBox, mats.hospitalWhite, 0.66, 1.0, 0.7, 0.18, 0.18, 0.02, false, false);
  return g;
}

function buildCargoHarbor(mats: MaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  addPart(g, mats.unitBox, mats.concrete, 0, 0.24, 0, 1.96, 0.52, 1.96, true, true);
  addPart(g, mats.unitBox, mats.creamWall, -0.44, 0.78, -0.2, 0.88, 0.56, 1.24);
  addPart(g, mats.unitBox, mats.spandekBlue, -0.44, 1.1, -0.2, 0.94, 0.1, 1.3);
  addPart(g, mats.unitBox, mats.craneRed, 0.34, 1.28, -0.35, 0.12, 1.64, 0.12);
  addPart(g, mats.unitBox, mats.craneRed, 0.34, 1.28, 0.35, 0.12, 1.64, 0.12);
  addPart(g, mats.unitBox, mats.craneRed, 0.64, 1.92, 0, 1.38, 0.14, 0.78);
  addPart(g, mats.unitBox, mats.craneRed, 0.34, 2.26, 0, 0.16, 0.52, 0.78);
  addPart(g, mats.unitBox, mats.transitBlue, -0.12, 1.18, 0.66, 0.1, 1.4, 0.1);
  const boom = addPart(g, mats.unitBox, mats.transitBlue, 0.25, 1.72, 0.66, 0.88, 0.08, 0.08);
  boom.rotation.z = 0.25;
  addPart(g, mats.unitBox, mats.containerMats[0], -0.48, 0.62, 0.66, 0.52, 0.24, 0.24);
  addPart(g, mats.unitBox, mats.containerMats[1], 0.1, 0.62, -0.66, 0.52, 0.24, 0.24);
  addPart(g, mats.unitBox, mats.containerMats[2], 0.1, 0.86, -0.66, 0.52, 0.24, 0.24);
  return g;
}

function buildPassengerHarbor(mats: MaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  addPart(g, mats.unitBox, mats.concrete, 0, 0.22, 0, 1.94, 0.44, 1.88, true, true);
  addPart(g, mats.unitBox, mats.warmPlaster, 0, 0.68, -0.18, 1.64, 0.48, 0.82);
  addPart(g, mats.unitBox, mats.glassCurvedTeal, 0, 0.7, 0.24, 1.48, 0.34, 0.06);
  addPart(g, mats.unitBox, mats.transitBlue, 0, 0.98, -0.18, 1.74, 0.12, 0.94);
  addPart(g, mats.unitBox, mats.schoolOchre, 0, 1.06, -0.18, 1.5, 0.06, 0.56);
  addPart(g, mats.unitBox, mats.woodPost, -0.5, 0.46, 0.56, 0.26, 0.06, 0.56);
  addPart(g, mats.unitBox, mats.woodPost, 0.5, 0.46, 0.56, 0.26, 0.06, 0.56);
  addPart(g, mats.unitCyl, mats.darkSteel, -0.78, 0.52, 0.78, 0.1, 0.22, 0.1);
  addPart(g, mats.unitCyl, mats.darkSteel, 0.78, 0.52, 0.78, 0.1, 0.22, 0.1);
  return g;
}

function buildSpaceElevator(mats: MaterialLibrary, hooks: AnimatedHooks): THREE.Group {
  const g = new THREE.Group();
  addPart(g, mats.unitCyl, mats.darkConcrete, 0, 0.14, 0, 1.92, 0.28, 1.92, true, true);
  addPart(g, mats.unitCyl, mats.brushedSteel, 0, 0.34, 0, 1.52, 0.18, 1.52);

  for (let i = 0; i < 4; i++) {
    const ang = (i * Math.PI) / 2 + Math.PI / 4;
    const legGroup = new THREE.Group();
    legGroup.rotation.y = ang;
    const buttress = addPart(legGroup, mats.unitBox, mats.concrete, 0, 0.85, 0.62, 0.34, 1.4, 0.42);
    buttress.rotation.x = -0.32;
    addPart(legGroup, mats.unitBox, mats.energyCyan, 0, 0.38, 0.84, 0.24, 0.14, 0.22, false, false);
    g.add(legGroup);
  }

  const corePivot = new THREE.Group();
  corePivot.position.set(0, 2.35, 0);
  addPart(corePivot, mats.unitCyl, mats.energyCyan, 0, 0, 0, 0.64, 3.6, 0.64, false, false);
  for (const ry of [-1.2, -0.4, 0.4, 1.2]) {
    addPart(corePivot, mats.unitCyl, mats.darkSteel, 0, ry, 0, 0.98, 0.14, 0.98);
    addPart(corePivot, mats.unitBox, mats.brushedSteel, 0.56, ry + 0.2, 0, 0.16, 0.34, 0.22);
    addPart(corePivot, mats.unitBox, mats.brushedSteel, -0.56, ry - 0.1, 0, 0.16, 0.34, 0.22);
  }
  g.add(corePivot);
  hooks.elevatorCores.push(corePivot);

  addPart(g, mats.unitCyl, mats.brushedSteel, 0, 4.35, 0, 0.78, 0.36, 0.78);
  addPart(g, mats.unitCyl, mats.energyCyan, 0, 11.5, 0, 0.1, 14.2, 0.1, false, false);
  return g;
}

function buildCargoCenter(mats: MaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  addPart(g, mats.unitBox, mats.asphaltPlain, 0, 0.05, 0, 1.94, 0.1, 1.94, false, true);
  addPart(g, mats.unitBox, mats.darkSteel, 0, 0.11, 0.74, 1.94, 0.03, 0.06, false, true);
  addPart(g, mats.unitBox, mats.darkSteel, 0, 0.11, 0.56, 1.94, 0.03, 0.06, false, true);
  addPart(g, mats.unitBox, mats.creamWall, -0.44, 0.44, -0.34, 0.92, 0.66, 0.88);
  addPart(g, mats.unitBox, mats.spandekMaroon, -0.44, 0.8, -0.34, 0.96, 0.08, 0.92);
  addPart(g, mats.unitBox, mats.darkSteel, 0.18, 0.68, -0.54, 0.08, 1.15, 0.08);
  addPart(g, mats.unitBox, mats.darkSteel, 0.76, 0.68, -0.54, 0.08, 1.15, 0.08);
  addPart(g, mats.unitBox, mats.darkSteel, 0.18, 0.68, 0.34, 0.08, 1.15, 0.08);
  addPart(g, mats.unitBox, mats.darkSteel, 0.76, 0.68, 0.34, 0.08, 1.15, 0.08);
  addPart(g, mats.unitBox, mats.craneYellow, 0.47, 1.24, -0.1, 0.72, 0.1, 1.0);
  addPart(g, mats.unitBox, mats.containerMats[0], 0.46, 0.24, -0.36, 0.48, 0.22, 0.22);
  addPart(g, mats.unitBox, mats.containerMats[2], 0.46, 0.24, -0.06, 0.48, 0.22, 0.22);
  addPart(g, mats.unitBox, mats.containerMats[1], 0.46, 0.46, -0.22, 0.48, 0.22, 0.22);
  addPart(g, mats.unitBox, mats.containerMats[3], 0.46, 0.24, 0.24, 0.48, 0.22, 0.22);
  return g;
}

function buildTrainStation(mats: MaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  addPart(g, mats.unitBox, mats.sidewalk, 0, 0.05, 0, 1.94, 0.1, 1.94, false, true);
  addPart(g, mats.unitBox, mats.darkConcrete, 0, 0.1, 0.56, 1.94, 0.05, 0.54, false, true);
  addPart(g, mats.unitBox, mats.brushedSteel, 0, 0.14, 0.42, 1.94, 0.03, 0.04, false, true);
  addPart(g, mats.unitBox, mats.brushedSteel, 0, 0.14, 0.68, 1.94, 0.03, 0.04, false, true);
  addPart(g, mats.unitBox, mats.concrete, 0, 0.48, -0.26, 1.66, 0.74, 0.94);
  addPart(g, mats.unitBox, mats.transitOrange, 0, 0.88, -0.26, 1.72, 0.14, 1.0);
  addPart(g, mats.unitBox, mats.glassOffice, 0, 0.44, -0.74, 1.38, 0.48, 0.04);
  addPart(g, mats.unitBox, mats.slateRoof, 0, 0.76, 0.46, 1.62, 0.08, 0.68);
  for (const sx of [-0.46, 0, 0.46]) {
    addPart(g, mats.unitBox, mats.glassCurvedTeal, sx, 0.97, -0.26, 0.34, 0.06, 0.64);
  }
  addPart(g, mats.unitBox, mats.hospitalWhite, 0.15, 0.28, 0.55, 1.28, 0.22, 0.24);
  addPart(g, mats.unitBox, mats.transitOrange, 0.15, 0.32, 0.68, 1.24, 0.06, 0.02, false, false);
  return g;
}

function buildConstructionSite(
  tile: TileData,
  mats: MaterialLibrary,
  hooks: AnimatedHooks,
): THREE.Group {
  const g = new THREE.Group();
  const prog = Math.max(0.08, Math.min(0.98, tile.constructionProgress));
  // Target structural core height scales dramatically for Level 1 -> Level 2 -> Level 3 skyscrapers
  const maxCoreH = tile.level === 3 ? 4.2 : tile.level === 2 ? 2.55 : 1.35;
  const h = Math.max(0.42, maxCoreH * (0.28 + prog * 0.72));

  // Concrete foundation pad + construction site safety barrier fence
  addPart(g, mats.unitBox, mats.darkConcrete, 0, 0.04, 0, 1.88, 0.08, 1.88, false, true);
  addPart(g, mats.unitBox, mats.craneYellow, 0, 0.14, 0.9, 1.8, 0.14, 0.05, false, false);
  addPart(g, mats.unitBox, mats.craneYellow, 0, 0.14, -0.9, 1.8, 0.14, 0.05, false, false);
  addPart(g, mats.unitBox, mats.craneYellow, 0.9, 0.14, 0, 0.05, 0.14, 1.8, false, false);
  addPart(g, mats.unitBox, mats.craneYellow, -0.9, 0.14, 0, 0.05, 0.14, 1.8, false, false);

  // Rising concrete core & tiered floor slabs (grows visually as constructionProgress advances)
  const coreW = tile.level === 3 ? 1.32 : tile.level === 2 ? 1.24 : 1.14;
  addPart(g, mats.unitBox, mats.concrete, 0, h * 0.5 + 0.08, 0, coreW * 0.76, h, coreW * 0.76);

  const floorCount = Math.max(1, Math.min(6, Math.floor(h / 0.58) + 1));
  for (let fl = 0; fl < floorCount; fl++) {
    const fy = 0.22 + (fl / Math.max(1, floorCount - 1)) * Math.max(0.18, h - 0.18);
    addPart(g, mats.unitBox, mats.concrete, 0, fy, 0, coreW, 0.08, coreW);
  }

  // Corner steel scaffolding columns & cross-beams rising above current slab
  const scafH = h + 0.45;
  const halfCore = coreW * 0.52;
  const offs = [
    [-halfCore, -halfCore],
    [halfCore, -halfCore],
    [-halfCore, halfCore],
    [halfCore, halfCore],
  ];
  for (const [ox, oz] of offs) {
    addPart(g, mats.unitBox, mats.darkSteel, ox, scafH * 0.5 + 0.08, oz, 0.06, scafH, 0.06);
  }
  // Top steel scaffolding ring
  addPart(g, mats.unitBox, mats.darkSteel, 0, scafH + 0.04, halfCore, coreW * 1.06, 0.05, 0.05, false, false);
  addPart(g, mats.unitBox, mats.darkSteel, 0, scafH + 0.04, -halfCore, coreW * 1.06, 0.05, 0.05, false, false);
  addPart(g, mats.unitBox, mats.darkSteel, halfCore, scafH + 0.04, 0, 0.05, 0.05, coreW * 1.06, false, false);
  addPart(g, mats.unitBox, mats.darkSteel, -halfCore, scafH + 0.04, 0, 0.05, 0.05, coreW * 1.06, false, false);

  // Tall yellow Tower Crane (scales up cleanly for Level 2 & Level 3 high-rise upgrades)
  const mastH = Math.max(scafH + 0.85, 2.25 + tile.level * 1.05);
  addPart(g, mats.unitBox, mats.darkConcrete, 0.68, 0.14, -0.68, 0.34, 0.2, 0.34);
  addPart(g, mats.unitBox, mats.craneYellow, 0.68, mastH * 0.5 + 0.08, -0.68, 0.16, mastH, 0.16);
  // Operator cabin just below jib pivot
  addPart(g, mats.unitBox, mats.glassCurvedTeal, 0.56, mastH - 0.14, -0.58, 0.18, 0.22, 0.18, false, false);

  const jibPivot = new THREE.Group();
  jibPivot.position.set(0.68, mastH + 0.08, -0.68);
  jibPivot.rotation.y = (tile.x * 1.3 + tile.z * 0.7) % (Math.PI * 2);

  // Main horizontal boom, counterweight, apex mast, and hoisted load hook
  addPart(jibPivot, mats.unitBox, mats.craneYellow, -0.48, 0.06, 0, 1.82, 0.11, 0.13);
  addPart(jibPivot, mats.unitBox, mats.darkConcrete, 0.42, 0.09, 0, 0.32, 0.24, 0.22);
  addPart(jibPivot, mats.unitBox, mats.craneYellow, 0, 0.28, 0, 0.14, 0.36, 0.14);
  // Trolley & cable hanging over building center
  const trolleyX = -0.82 - (prog * 0.32);
  const cableLen = Math.max(0.45, Math.min(1.15, mastH - h - 0.18));
  addPart(jibPivot, mats.unitBox, mats.darkSteel, trolleyX, -0.02, 0, 0.14, 0.08, 0.14, false, false);
  addPart(jibPivot, mats.unitBox, mats.darkSteel, trolleyX, -cableLen * 0.5, 0, 0.03, cableLen, 0.03, false, false);
  addPart(jibPivot, mats.unitBox, mats.craneYellow, trolleyX, -cableLen - 0.05, 0, 0.18, 0.12, 0.18);

  g.add(jibPivot);
  hooks.craneJibs.push(jibPivot);
  return g;
}

function buildWindTurbine(mats: MaterialLibrary, hooks: AnimatedHooks): THREE.Group {
  const g = new THREE.Group();
  addPart(g, mats.unitCyl, mats.concrete, 0, 0.08, 0, 1.24, 0.16, 1.24, false, true);
  const tower = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.19, 3.45, 16),
    mats.hospitalWhite,
  );
  tower.position.set(0, 1.84, 0);
  tower.castShadow = true;
  g.add(tower);

  addPart(g, mats.unitBox, mats.brushedSteel, 0, 3.6, 0.06, 0.26, 0.24, 0.54);

  const rotor = new THREE.Group();
  rotor.position.set(0, 3.6, 0.36);
  addPart(rotor, mats.unitSphere, mats.hospitalWhite, 0, 0, 0, 0.22, 0.22, 0.26);
  for (let i = 0; i < 3; i++) {
    const bladePivot = new THREE.Group();
    bladePivot.rotation.z = (i * Math.PI * 2) / 3;
    addPart(bladePivot, mats.unitBox, mats.hospitalWhite, 0, 0.74, 0, 0.1, 1.4, 0.04);
    rotor.add(bladePivot);
  }
  g.add(rotor);
  hooks.turbineRotors.push(rotor);
  return g;
}

function buildCoalPlant(
  mats: MaterialLibrary,
  hooks: AnimatedHooks,
  worldPos: THREE.Vector3,
): THREE.Group {
  const g = new THREE.Group();
  addPart(g, mats.unitBox, mats.darkConcrete, 0, 0.06, 0, 1.94, 0.1, 1.94, false, true);
  addPart(g, mats.unitBox, mats.brickWall, -0.22, 0.66, 0.24, 1.3, 1.14, 1.14);
  addPart(g, mats.unitBox, mats.spandekBlue, -0.22, 1.28, 0.24, 1.36, 0.12, 1.2);
  addPart(g, mats.unitCyl, mats.darkConcrete, 0.54, 1.52, -0.45, 0.35, 2.95, 0.35);
  addPart(g, mats.unitCyl, mats.hospitalRed, 0.54, 2.68, -0.45, 0.37, 0.24, 0.37);
  addPart(g, mats.unitCyl, mats.darkConcrete, 0.0, 1.34, -0.52, 0.28, 2.58, 0.28);
  addPart(g, mats.unitCone, mats.asphaltPlain, 0.56, 0.28, 0.52, 0.66, 0.44, 0.66);
  hooks.smokePositions.push(new THREE.Vector3(worldPos.x + 0.54, worldPos.y + 3.08, worldPos.z - 0.45));
  hooks.smokePositions.push(new THREE.Vector3(worldPos.x, worldPos.y + 2.7, worldPos.z - 0.52));
  return g;
}

function buildSolarFarm(mats: MaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  addPart(g, mats.unitBox, mats.concrete, 0, 0.05, 0, 1.9, 0.08, 1.9, false, true);
  for (let r = -1; r <= 1; r++) {
    const panel = new THREE.Mesh(mats.unitBox, mats.solarBlue);
    panel.position.set(0, 0.35, r * 0.54);
    panel.scale.set(1.58, 0.05, 0.42);
    panel.rotation.x = 0.42;
    panel.castShadow = true;
    g.add(panel);
    addPart(g, mats.unitBox, mats.brushedSteel, -0.55, 0.18, r * 0.54, 0.07, 0.26, 0.07);
    addPart(g, mats.unitBox, mats.brushedSteel, 0.55, 0.18, r * 0.54, 0.07, 0.26, 0.07);
  }
  addPart(g, mats.unitBox, mats.creamWall, -0.68, 0.24, 0.72, 0.34, 0.34, 0.26);
  return g;
}

function buildWaterTower(mats: MaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  addPart(g, mats.unitBox, mats.concrete, 0, 0.06, 0, 1.68, 0.1, 1.68, false, true);
  const legs = [
    [-0.4, -0.4],
    [0.4, -0.4],
    [-0.4, 0.4],
    [0.4, 0.4],
  ];
  for (const [lx, lz] of legs) {
    addPart(g, mats.unitCyl, mats.darkSteel, lx, 0.86, lz, 0.09, 1.64, 0.09);
  }
  addPart(g, mats.unitCyl, mats.brushedSteel, 0, 0.86, 0, 0.22, 1.64, 0.22);
  addPart(g, mats.unitCyl, mats.waterTankBlue, 0, 2.0, 0, 1.22, 0.88, 1.22);
  addPart(g, mats.unitCone, mats.brushedSteel, 0, 2.64, 0, 1.3, 0.44, 1.3);
  addPart(g, mats.unitCyl, mats.darkSteel, 0, 1.58, 0, 1.36, 0.08, 1.36);
  return g;
}

/** Stasiun Pompa Air Sungai (River Water Pumping Station) facing toward the river */
function buildWaterPump(tile: TileData, mats: MaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  const riverToEast = getRiverCenterX(tile.z) >= tile.x;

  // Heavy riverside concrete quay + embankment wall
  addPart(g, mats.unitBox, mats.concrete, 0, 0.1, 0, 1.88, 0.2, 1.84, true, true);
  addPart(g, mats.unitBox, mats.darkConcrete, 0.72, -0.1, 0, 0.44, 0.56, 1.76, true, true);

  // Main clean-water pumping hall (white plaster + bright water-blue trim)
  addPart(g, mats.unitBox, mats.creamWall, -0.22, 0.58, 0, 1.12, 0.78, 1.36);
  addPart(g, mats.unitBox, mats.waterTankBlue, -0.22, 1.02, 0, 1.18, 0.14, 1.42);
  addPart(g, mats.unitBox, mats.glassOffice, -0.79, 0.62, 0, 0.04, 0.34, 0.92, false, false);

  // Pressurized intake manifold cylinder on roof + gauges
  const manifold = addPart(g, mats.unitCyl, mats.waterTankBlue, 0.42, 0.62, 0, 0.26, 1.12, 0.26);
  manifold.rotation.x = Math.PI / 2;
  addPart(g, mats.unitCyl, mats.brushedSteel, -0.25, 1.24, -0.35, 0.26, 0.32, 0.26);
  addPart(g, mats.unitCyl, mats.brushedSteel, -0.25, 1.24, 0.35, 0.26, 0.32, 0.26);

  // Dual blue intake suction pipes dipping down into the river water (+X)
  for (const pz of [-0.36, 0.36]) {
    const horiz = addPart(g, mats.unitCyl, mats.waterTankBlue, 0.68, 0.46, pz, 0.18, 0.68, 0.18);
    horiz.rotation.z = Math.PI / 2;
    const dip = addPart(g, mats.unitCyl, mats.darkSteel, 1.06, 0.08, pz, 0.18, 0.86, 0.18);
    dip.rotation.z = 0.28;
    addPart(g, mats.unitCyl, mats.brushedSteel, 1.18, -0.3, pz, 0.26, 0.16, 0.26);
  }

  g.rotation.y = riverToEast ? 0 : Math.PI;
  return g;
}

/** Saluran Pembuangan Limbah Sungai (River Sewage Outfall Drain Pipe) */
function buildSewageDrain(tile: TileData, mats: MaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  const riverToEast = getRiverCenterX(tile.z) >= tile.x;

  // Sloped reinforced dark-concrete seawall abutment
  addPart(g, mats.unitBox, mats.darkConcrete, -0.06, 0.14, 0, 1.78, 0.28, 1.76, true, true);
  addPart(g, mats.unitBox, mats.concrete, -0.35, 0.56, 0, 0.94, 0.68, 1.38);
  addPart(g, mats.unitBox, mats.darkConcrete, -0.35, 0.92, 0, 1.02, 0.1, 1.46);
  // Valve wheel housing & yellow/dark safety stripe
  addPart(g, mats.unitBox, mats.transitYellow, 0.14, 0.82, 0, 0.08, 0.12, 1.24, false, false);
  addPart(g, mats.unitCyl, mats.darkSteel, -0.5, 1.1, -0.3, 0.22, 0.26, 0.22);

  // Huge concrete cylindrical sewage outfall pipe extending over the river (+X)
  const outfall = addPart(g, mats.unitCyl, mats.concrete, 0.56, 0.36, 0, 0.62, 1.18, 0.62);
  outfall.rotation.z = Math.PI / 2;
  // Steel flange collar + dark culvert interior bore
  const collar = addPart(g, mats.unitCyl, mats.darkSteel, 1.1, 0.36, 0, 0.66, 0.1, 0.66);
  collar.rotation.z = Math.PI / 2;
  const bore = addPart(g, mats.unitCyl, mats.asphaltPlain, 1.13, 0.36, 0, 0.46, 0.08, 0.46, false, false);
  bore.rotation.z = Math.PI / 2;

  // Brownish effluent stream pouring into river + murky splash foam pad on river surface
  const stream = addPart(g, mats.unitCyl, mats.sewageMud, 1.32, 0.04, 0, 0.32, 0.72, 0.32, false, false);
  stream.rotation.z = 0.45;
  addPart(g, mats.unitCyl, mats.sewageMud, 1.48, -0.3, 0.12, 0.92, 0.06, 1.12, false, false);

  g.rotation.y = riverToEast ? 0 : Math.PI;
  return g;
}

/**
 * Instalasi Pengolahan Air Limbah Modern / IPAL Eco (2x2 footprint = 4x4 world units)
 * Built on anchor tile (x, z) and shifted by (+TILE_SIZE*0.5, 0, +TILE_SIZE*0.5) to span (x..x+1, z..z+1)
 */
function buildEcoTreatmentPlant(mats: MaterialLibrary): THREE.Group {
  const outer = new THREE.Group();
  const g = new THREE.Group();
  g.position.set(TILE_SIZE * 0.5, 0, TILE_SIZE * 0.5);
  outer.add(g);

  // Clean landscaped 2x2 concrete + eco-green perimeter pad (3.88 x 3.88)
  addPart(g, mats.unitBox, mats.concrete, 0, 0.06, 0, 3.88, 0.12, 3.88, false, true);
  addPart(g, mats.unitBox, mats.parkGrass, 0, 0.08, 0, 3.74, 0.06, 3.74, false, true);
  addPart(g, mats.unitBox, mats.sidewalk, 0, 0.11, 0, 3.52, 0.06, 3.52, false, true);

  // 2 Large Cylindrical Grey/Eco-Green Clarifier Tanks on the West half
  for (const tz of [-0.88, 0.88]) {
    addPart(g, mats.unitCyl, mats.concrete, -0.92, 0.46, tz, 1.48, 0.68, 1.48);
    addPart(g, mats.unitCyl, mats.ecoGreen, -0.92, 0.66, tz, 1.52, 0.16, 1.52);
    // Clean treated turquoise water surface inside tank
    addPart(g, mats.unitCyl, mats.aerationWater, -0.92, 0.78, tz, 1.32, 0.06, 1.32, false, true);
    // Central hub + radial steel scraper walkway bridge across tank
    addPart(g, mats.unitCyl, mats.brushedSteel, -0.92, 0.9, tz, 0.24, 0.22, 0.24);
    addPart(g, mats.unitBox, mats.brushedSteel, -0.92, 0.92, tz, 1.48, 0.08, 0.16);
  }

  // 2 Biological Aeration Pools on the Southeast quadrant
  for (const az of [0.46, 1.24]) {
    addPart(g, mats.unitBox, mats.concrete, 0.82, 0.32, az, 1.54, 0.42, 0.66);
    addPart(g, mats.unitBox, mats.aerationWater, 0.82, 0.52, az, 1.38, 0.05, 0.52, false, true);
    // White oxygen-diffuser bubble lines
    addPart(g, mats.unitBox, mats.hospitalWhite, 0.82, 0.55, az - 0.12, 1.2, 0.02, 0.06, false, false);
    addPart(g, mats.unitBox, mats.hospitalWhite, 0.82, 0.55, az + 0.12, 1.2, 0.02, 0.06, false, false);
  }
  // Steel catwalk between aeration pools
  addPart(g, mats.unitBox, mats.brushedSteel, 0.82, 0.58, 0.85, 1.58, 0.05, 0.14);

  // Modern Eco Filtration & Control Building on the Northeast quadrant
  addPart(g, mats.unitBox, mats.creamWall, 0.82, 0.64, -0.88, 1.54, 1.04, 1.32);
  addPart(g, mats.unitBox, mats.ecoGreen, 0.82, 1.2, -0.88, 1.62, 0.14, 1.38);
  addPart(g, mats.unitBox, mats.glassCurvedTeal, 0.82, 0.72, -0.2, 1.18, 0.46, 0.05, false, false);
  addPart(g, mats.unitBox, mats.glassCurvedTeal, 1.6, 0.72, -0.88, 0.05, 0.46, 0.92, false, false);

  // Clean eco ventilation stacks (white brushed steel with green stripe — zero dark smoke)
  for (const vx of [0.46, 0.92]) {
    addPart(g, mats.unitCyl, mats.hospitalWhite, vx, 1.72, -1.24, 0.2, 1.12, 0.2);
    addPart(g, mats.unitCyl, mats.ecoGreen, vx, 2.08, -1.24, 0.22, 0.16, 0.22);
    addPart(g, mats.unitCyl, mats.brushedSteel, vx, 2.3, -1.24, 0.24, 0.08, 0.24);
  }

  // Interconnecting eco filtration pipes linking clarifier tanks to main hall
  const pipeA = addPart(g, mats.unitCyl, mats.ecoGreen, -0.05, 0.64, -0.88, 0.14, 0.86, 0.14);
  pipeA.rotation.z = Math.PI / 2;
  const pipeB = addPart(g, mats.unitCyl, mats.waterTankBlue, -0.05, 0.48, 0.88, 0.14, 0.86, 0.14);
  pipeB.rotation.z = Math.PI / 2;

  // Landscaping eco trees at entrance corners
  addPart(g, mats.unitFoliage, mats.treeCanopyC, -1.68, 0.36, 1.68, 0.34, 0.36, 0.34);
  addPart(g, mats.unitFoliage, mats.treeCanopyB, 1.68, 0.36, 1.68, 0.34, 0.36, 0.34);

  return outer;
}

/**
 * TPA / Tempat Pembuangan Akhir (Landfill Site — 2x2 footprint = 4x4 world units)
 * Fenced yard, guardhouse, truck ramp & dynamic waste mound whose height scales 0%..100%.
 */
function buildLandfill(
  tile: TileData,
  mats: MaterialLibrary,
  hooks: AnimatedHooks,
): THREE.Group {
  const outer = new THREE.Group();
  const g = new THREE.Group();
  g.position.set(TILE_SIZE * 0.5, 0, TILE_SIZE * 0.5);
  outer.add(g);

  // Compacted earth & gravel perimeter yard
  addPart(g, mats.unitBox, mats.darkConcrete, 0, 0.05, 0, 3.88, 0.1, 3.88, false, true);
  addPart(g, mats.unitBox, mats.landfillDirt, 0.14, 0.09, -0.1, 3.44, 0.08, 3.44, false, true);

  // Concrete truck weighing & entrance pad on Southwest corner
  addPart(g, mats.unitBox, mats.concrete, -1.25, 0.1, 1.22, 1.22, 0.12, 1.18, false, true);
  // Guardhouse (pos jaga kecil)
  addPart(g, mats.unitBox, mats.warmPlaster, -1.46, 0.44, 1.44, 0.62, 0.58, 0.58);
  addPart(g, mats.unitBox, mats.slateRoof, -1.46, 0.78, 1.44, 0.72, 0.12, 0.68);
  addPart(g, mats.unitBox, mats.glassOffice, -1.14, 0.48, 1.44, 0.04, 0.24, 0.34, false, false);
  // Boom barrier arm (yellow/red safety bar)
  addPart(g, mats.unitBox, mats.transitYellow, -1.1, 0.34, 1.0, 0.1, 0.44, 0.1);
  addPart(g, mats.unitBox, mats.fireRed, -0.82, 0.48, 1.0, 0.58, 0.06, 0.06, false, false);

  // Perimeter Steel Fence Posts & Horizontal Rails (leaving entrance gap on South-West)
  const fenceEdge = 1.84;
  for (let i = -3; i <= 3; i++) {
    const p = i * 0.61;
    // North fence
    addPart(g, mats.unitCyl, mats.darkSteel, p, 0.28, -fenceEdge, 0.06, 0.48, 0.06, false, false);
    // East fence
    addPart(g, mats.unitCyl, mats.darkSteel, fenceEdge, 0.28, p, 0.06, 0.48, 0.06, false, false);
    // West fence (leave gap near z > 0.7)
    if (p <= 0.7) {
      addPart(g, mats.unitCyl, mats.darkSteel, -fenceEdge, 0.28, p, 0.06, 0.48, 0.06, false, false);
    }
    // South fence (leave gap near x < -0.5)
    if (p >= -0.4) {
      addPart(g, mats.unitCyl, mats.darkSteel, p, 0.28, fenceEdge, 0.06, 0.48, 0.06, false, false);
    }
  }
  // Horizontal fence rails
  for (const ry of [0.22, 0.42]) {
    addPart(g, mats.unitBox, mats.brushedSteel, 0, ry, -fenceEdge, 3.68, 0.04, 0.04, false, false);
    addPart(g, mats.unitBox, mats.brushedSteel, fenceEdge, ry, 0, 0.04, 0.04, 3.68, false, false);
    addPart(g, mats.unitBox, mats.brushedSteel, -fenceEdge, ry, -0.58, 0.04, 0.04, 2.52, false, false);
    addPart(g, mats.unitBox, mats.brushedSteel, 0.72, ry, fenceEdge, 2.24, 0.04, 0.04, false, false);
  }

  // Dynamic Garbage / Earth Mound Group (scales vertically 0%..100% fill!)
  const moundGroup = new THREE.Group();
  moundGroup.position.set(0.24, 0.11, -0.22);
  g.add(moundGroup);

  // Main layered soil/waste cones & irregular compacted ridges
  addPart(moundGroup, mats.unitCone, mats.landfillDirt, 0, 0.56, 0, 2.55, 1.12, 2.38);
  addPart(moundGroup, mats.unitCone, mats.landfillTrash, -0.52, 0.42, -0.34, 1.56, 0.84, 1.48);
  addPart(moundGroup, mats.unitCone, mats.landfillTrash, 0.56, 0.46, 0.32, 1.48, 0.92, 1.42);
  addPart(moundGroup, mats.unitFoliage, mats.landfillDirt, 0.12, 0.88, -0.06, 1.12, 0.52, 0.98);
  // Subtle compacted trash bales / tarp accents embedded on the mound slope
  addPart(moundGroup, mats.unitBox, mats.spandekBlue, 0.42, 0.58, -0.32, 0.34, 0.16, 0.28, false, false);
  addPart(moundGroup, mats.unitBox, mats.transitOrange, -0.38, 0.48, 0.26, 0.28, 0.16, 0.26, false, false);
  addPart(moundGroup, mats.unitBox, mats.concrete, 0.08, 0.34, 0.62, 0.32, 0.18, 0.24, false, false);

  const fillFrac = Math.max(0, Math.min(1, tile.landfillFill / 100));
  moundGroup.scale.set(0.75 + fillFrac * 0.32, 0.12 + fillFrac * 1.48, 0.75 + fillFrac * 0.32);
  hooks.landfillMounds.push({ x: tile.x, z: tile.z, mesh: moundGroup });

  return outer;
}

/**
 * Pusat Daur Ulang (Recycling Center — 2x2 footprint = 4x4 world units)
 * Modern green/blue roofed sorting hall with procedural recycling symbol, container yard & trees.
 */
function buildRecyclingCenter(mats: MaterialLibrary): THREE.Group {
  const outer = new THREE.Group();
  const g = new THREE.Group();
  g.position.set(TILE_SIZE * 0.5, 0, TILE_SIZE * 0.5);
  outer.add(g);

  // Landscaped concrete & green perimeter pad
  addPart(g, mats.unitBox, mats.concrete, 0, 0.05, 0, 3.88, 0.1, 3.88, false, true);
  addPart(g, mats.unitBox, mats.parkGrass, 0, 0.08, 0, 3.74, 0.06, 3.74, false, true);
  addPart(g, mats.unitBox, mats.sidewalk, 0.1, 0.11, 0.12, 3.36, 0.06, 3.36, false, true);

  // Modern Eco Sorting Hall (North-West / Center)
  addPart(g, mats.unitBox, mats.hospitalWhite, -0.35, 0.74, -0.58, 2.42, 1.24, 1.56);
  // Green & Sky-Blue layered modern roof
  addPart(g, mats.unitBox, mats.ecoGreen, -0.35, 1.42, -0.58, 2.58, 0.16, 1.7);
  addPart(g, mats.unitBox, mats.waterTankBlue, -0.35, 1.58, -0.68, 2.1, 0.18, 1.12);
  // Glass clerestory & office windows
  addPart(g, mats.unitBox, mats.glassCurvedTeal, -0.35, 0.96, 0.21, 1.9, 0.42, 0.05, false, false);
  addPart(g, mats.unitBox, mats.glassCurvedTeal, 0.87, 0.88, -0.58, 0.05, 0.46, 1.12, false, false);

  // Prominent Recycling Symbol Plaque on roof & front facade!
  addPart(g, mats.unitBox, mats.recycleSignMat, -0.35, 1.69, -0.68, 0.92, 0.04, 0.92, false, false);
  addPart(g, mats.unitBox, mats.recycleSignMat, -0.35, 0.78, 0.23, 0.62, 0.62, 0.05, false, false);

  // Covered Outdoor Sorting Bay & Color-Coded Recycling Containers (South-East)
  addPart(g, mats.unitBox, mats.asphaltPlain, 0.46, 0.14, 0.92, 2.24, 0.04, 1.18, false, true);
  // Steel canopy over container sorting area
  for (const px of [-0.42, 1.32]) {
    for (const pz of [0.46, 1.38]) {
      addPart(g, mats.unitCyl, mats.brushedSteel, px, 0.56, pz, 0.08, 0.88, 0.08);
    }
  }
  addPart(g, mats.unitBox, mats.waterTankBlue, 0.45, 1.02, 0.92, 1.94, 0.08, 1.08);
  // 4 Color-Coded Sorting Containers (Blue Paper, Yellow Plastic, Green Organic, Red Metal)
  const binColors = [mats.transitBlue, mats.transitYellow, mats.ecoGreen, mats.fireRed];
  for (let i = 0; i < 4; i++) {
    const bx = -0.18 + i * 0.42;
    addPart(g, mats.unitBox, binColors[i], bx, 0.36, 0.86, 0.32, 0.4, 0.66);
    addPart(g, mats.unitBox, mats.darkSteel, bx, 0.57, 0.86, 0.34, 0.05, 0.68, false, false);
  }

  // Compact Conveyor Chute on East side
  const chute = addPart(g, mats.unitBox, mats.brushedSteel, 1.18, 0.62, -0.32, 0.56, 0.24, 0.96);
  chute.rotation.x = 0.32;

  // Lush eco trees planted around the perimeter
  const treeCoords: Array<[number, number]> = [
    [-1.62, -1.62],
    [1.62, -1.62],
    [1.62, -0.36],
    [-1.62, 0.48],
    [-1.62, 1.56],
    [1.62, 1.58],
  ];
  for (let i = 0; i < treeCoords.length; i++) {
    const [tx, tz] = treeCoords[i];
    addPart(g, mats.unitCyl, mats.treeTrunk, tx, 0.28, tz, 0.09, 0.42, 0.09);
    const canopyMat = i % 2 === 0 ? mats.treeCanopyB : mats.treeCanopyC;
    addPart(g, mats.unitFoliage, canopyMat, tx, 0.64, tz, 0.42, 0.44, 0.42);
  }

  return outer;
}

/**
 * PLTSa / Insinerator Sampah (Waste-to-Energy Plant — 2x2 footprint = 4x4 world units)
 * Modern turbine & incinerator hall, truck unloading tipping bay, power transformer & clean smoke stack.
 */
function buildWasteToEnergy(
  mats: MaterialLibrary,
  hooks: AnimatedHooks,
  worldPos: THREE.Vector3,
): THREE.Group {
  const outer = new THREE.Group();
  const g = new THREE.Group();
  g.position.set(TILE_SIZE * 0.5, 0, TILE_SIZE * 0.5);
  outer.add(g);

  // Heavy industrial concrete slab + asphalt truck bay apron
  addPart(g, mats.unitBox, mats.darkConcrete, 0, 0.06, 0, 3.88, 0.12, 3.88, false, true);
  addPart(g, mats.unitBox, mats.asphaltPlain, 0, 0.13, 1.18, 3.56, 0.04, 1.24, false, true);

  // Main Modern Incinerator & Boiler Hall (West / Center)
  addPart(g, mats.unitBox, mats.concrete, -0.52, 0.92, -0.34, 2.34, 1.62, 2.04);
  addPart(g, mats.unitBox, mats.darkSteel, -0.52, 1.78, -0.34, 2.42, 0.16, 2.12);
  // Modern brushed-steel turbine roof penthouse + orange energy stripe
  addPart(g, mats.unitBox, mats.brushedSteel, -0.68, 2.18, -0.52, 1.64, 0.68, 1.38);
  addPart(g, mats.unitBox, mats.transitOrange, -0.52, 1.54, 0.69, 2.38, 0.14, 0.06, false, false);
  addPart(g, mats.unitBox, mats.glassCurvedTeal, -0.52, 1.18, 0.69, 1.88, 0.36, 0.05, false, false);

  // Truck Unloading Tipping Bay (3 steel roll-up doors + sloped unloading ramp + yellow bollards)
  for (const bx of [-1.22, -0.52, 0.18]) {
    addPart(g, mats.unitBox, mats.darkSteel, bx, 0.46, 0.7, 0.5, 0.66, 0.06, false, false);
    addPart(g, mats.unitBox, mats.transitYellow, bx - 0.3, 0.24, 0.94, 0.07, 0.24, 0.07, false, false);
  }
  addPart(g, mats.unitBox, mats.brushedSteel, -0.52, 0.84, 0.92, 2.26, 0.08, 0.52);

  // Steam Turbine & Electrical Grid Transformer Bay (East side)
  addPart(g, mats.unitBox, mats.creamWall, 1.12, 0.64, 0.08, 1.04, 1.08, 1.48);
  addPart(g, mats.unitBox, mats.ecoGreen, 1.12, 1.22, 0.08, 1.1, 0.12, 1.54);
  // High-voltage ceramic insulators & energy core accents (shows bonus 65 MW electricity!)
  for (const iz of [-0.28, 0.08, 0.44]) {
    addPart(g, mats.unitCyl, mats.brushedSteel, 1.12, 1.48, iz, 0.14, 0.42, 0.14);
    addPart(g, mats.unitCyl, mats.transitYellow, 1.12, 1.66, iz, 0.2, 0.08, 0.2);
  }

  // Tall Clean-Burn Flue Stack (Northeast corner) emitting thin white steam/smoke
  addPart(g, mats.unitCyl, mats.darkConcrete, 1.06, 0.54, -1.1, 0.72, 0.92, 0.72);
  addPart(g, mats.unitCyl, mats.hospitalWhite, 1.06, 2.52, -1.1, 0.44, 3.16, 0.44);
  addPart(g, mats.unitCyl, mats.transitOrange, 1.06, 3.55, -1.1, 0.47, 0.22, 0.47);
  addPart(g, mats.unitCyl, mats.brushedSteel, 1.06, 4.14, -1.1, 0.5, 0.12, 0.5);

  hooks.smokePositions.push(
    new THREE.Vector3(
      worldPos.x + TILE_SIZE * 0.5 + 1.06,
      worldPos.y + 4.28,
      worldPos.z + TILE_SIZE * 0.5 - 1.1,
    ),
  );

  return outer;
}

function buildHospital(mats: MaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  addPart(g, mats.unitBox, mats.sidewalk, 0, 0.05, 0, 1.94, 0.08, 1.94, false, true);
  addPart(g, mats.unitBox, mats.hospitalWhite, 0, 0.94, 0, 1.64, 1.72, 0.9);
  addPart(g, mats.unitBox, mats.hospitalWhite, 0, 0.94, 0, 0.9, 1.72, 1.64);
  addPart(g, mats.unitBox, mats.windowGlowCool, 0, 1.0, 0, 1.68, 0.22, 0.74, false, false);
  addPart(g, mats.unitBox, mats.windowGlowCool, 0, 1.4, 0, 1.68, 0.22, 0.74, false, false);
  addPart(g, mats.unitCyl, mats.darkConcrete, 0, 1.84, 0, 0.82, 0.08, 0.82);
  addPart(g, mats.unitBox, mats.hospitalRed, 0, 1.9, 0, 0.54, 0.06, 0.16, false, false);
  addPart(g, mats.unitBox, mats.hospitalRed, 0, 1.9, 0, 0.16, 0.06, 0.54, false, false);
  addPart(g, mats.unitBox, mats.hospitalRed, 0, 0.42, 0.88, 0.58, 0.08, 0.26);
  return g;
}

function buildPoliceStation(mats: MaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  addPart(g, mats.unitBox, mats.sidewalk, 0, 0.05, 0, 1.92, 0.08, 1.92, false, true);
  addPart(g, mats.unitBox, mats.creamWall, 0, 0.64, 0, 1.58, 1.12, 1.4);
  addPart(g, mats.unitBox, mats.policeNavy, 0, 1.26, 0, 1.64, 0.24, 1.46);
  addPart(g, mats.unitBox, mats.windowGlowCool, 0, 0.74, 0.71, 1.26, 0.36, 0.04, false, false);
  addPart(g, mats.unitBox, mats.policeNavy, 0, 0.36, 0.79, 0.68, 0.58, 0.24);
  addPart(g, mats.unitBox, mats.glassSkyscraper, 0, 1.46, 0.55, 0.44, 0.14, 0.14);
  addPart(g, mats.unitCyl, mats.brushedSteel, -0.45, 1.76, -0.35, 0.06, 0.78, 0.06);
  return g;
}

function buildFireStation(mats: MaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  addPart(g, mats.unitBox, mats.sidewalk, 0, 0.05, 0, 1.92, 0.08, 1.92, false, true);
  addPart(g, mats.unitBox, mats.fireRed, -0.1, 0.6, 0.05, 1.44, 1.04, 1.34);
  addPart(g, mats.unitBox, mats.creamWall, -0.1, 1.15, 0.05, 1.5, 0.12, 1.4);
  addPart(g, mats.unitBox, mats.brushedSteel, -0.42, 0.34, 0.73, 0.45, 0.54, 0.05);
  addPart(g, mats.unitBox, mats.brushedSteel, 0.18, 0.34, 0.73, 0.45, 0.54, 0.05);
  addPart(g, mats.unitBox, mats.fireRed, 0.58, 1.0, -0.45, 0.48, 1.86, 0.48);
  addPart(g, mats.unitCone, mats.terracotta, 0.58, 2.08, -0.45, 0.64, 0.36, 0.64);
  return g;
}

function buildSchool(mats: MaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  addPart(g, mats.unitBox, mats.parkGrass, 0, 0.04, 0, 1.94, 0.08, 1.94, false, true);
  // Classic Indonesian SD/SMP/SMA courtyard school with cream walls, terracotta limasan roofs & flagpole!
  addPart(g, mats.unitBox, mats.warmPlaster, 0, 0.48, -0.36, 1.64, 0.84, 0.7);
  addPart(g, mats.unitBox, mats.terracotta, 0, 0.96, -0.36, 1.72, 0.16, 0.78);
  addPart(g, mats.unitBox, mats.warmPlaster, -0.58, 0.44, 0.25, 0.48, 0.76, 0.78);
  addPart(g, mats.unitBox, mats.terracotta, -0.58, 0.88, 0.25, 0.54, 0.12, 0.84);
  addPart(g, mats.unitBox, mats.warmPlaster, 0.58, 0.44, 0.25, 0.48, 0.76, 0.78);
  addPart(g, mats.unitBox, mats.terracotta, 0.58, 0.88, 0.25, 0.54, 0.12, 0.84);
  // Upacara courtyard + Merah-Putih flagpole!
  addPart(g, mats.unitBox, mats.concrete, 0, 0.09, 0.36, 0.62, 0.04, 0.72, false, true);
  addPart(g, mats.unitCyl, mats.brushedSteel, 0, 0.72, 0.48, 0.035, 1.24, 0.035);
  addPart(g, mats.unitBox, mats.hospitalRed, 0.12, 1.26, 0.48, 0.22, 0.07, 0.02, false, false);
  addPart(g, mats.unitBox, mats.hospitalWhite, 0.12, 1.19, 0.48, 0.22, 0.07, 0.02, false, false);
  return g;
}

export function getPreviewDimensions(type: TileType): { h: number; color: number } {
  switch (type) {
    case 'road':
    case 'road_avenue':
    case 'highway':
    case 'bridge':
      return { h: 0.16, color: 0x38bdf8 };
    case 'interchange':
      return { h: 0.8, color: 0x38bdf8 };
    case 'residential':
      return { h: 0.35, color: 0x22c55e };
    case 'commercial':
      return { h: 0.35, color: 0x3b82f6 };
    case 'industrial':
      return { h: 0.35, color: 0xeab308 };
    case 'power_wind':
      return { h: 3.4, color: 0x38bdf8 };
    case 'power_coal':
      return { h: 2.6, color: 0xf97316 };
    case 'power_solar':
      return { h: 0.6, color: 0x0ea5e9 };
    case 'water_tower':
      return { h: 2.5, color: 0x06b6d4 };
    case 'water_pump':
      return { h: 1.3, color: 0x0ea5e9 };
    case 'sewage_drain':
      return { h: 1.0, color: 0xa16207 };
    case 'sewage_treatment':
    case 'sewage_treatment_part':
      return { h: 1.8, color: 0x10b981 };
    case 'landfill':
    case 'landfill_part':
      return { h: 1.2, color: 0xa16207 };
    case 'recycling_center':
    case 'recycling_center_part':
      return { h: 1.7, color: 0x10b981 };
    case 'waste_to_energy':
    case 'waste_to_energy_part':
      return { h: 3.4, color: 0xf97316 };
    case 'hospital':
      return { h: 1.8, color: 0xef4444 };
    case 'police':
      return { h: 1.4, color: 0x3b82f6 };
    case 'fire':
      return { h: 1.8, color: 0xdc2626 };
    case 'school':
      return { h: 1.4, color: 0xf59e0b };
    case 'bus_depot':
      return { h: 0.9, color: 0xeab308 };
    case 'metro_entrance':
      return { h: 0.7, color: 0x38bdf8 };
    case 'train_station':
      return { h: 1.0, color: 0xf97316 };
    case 'cargo_center':
      return { h: 1.3, color: 0xeab308 };
    case 'harbor':
      return { h: 1.1, color: 0x0ea5e9 };
    case 'cargo_harbor':
      return { h: 2.2, color: 0xef4444 };
    case 'airport':
      return { h: 2.1, color: 0x38bdf8 };
    case 'space_elevator':
      return { h: 4.5, color: 0x22d3ee };
    case 'park':
      return { h: 0.9, color: 0x10b981 };
    case 'plaza_fountain':
    case 'plaza_fountain_part':
      return { h: 1.8, color: 0x22c55e };
    case 'aquatic_center':
    case 'aquatic_center_part':
      return { h: 1.3, color: 0x06b6d4 };
    case 'library_museum':
    case 'library_museum_part':
      return { h: 2.3, color: 0x14b8a6 };
    case 'stadium':
    case 'stadium_part':
      return { h: 2.4, color: 0x22c55e };
    case 'tree_grove':
      return { h: 1.8, color: 0x22c55e };
    case 'street_prop':
      return { h: 1.1, color: 0xf59e0b };
    default:
      return { h: 0.3, color: 0x94a3b8 };
  }
}
