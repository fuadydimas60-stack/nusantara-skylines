import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  BuildTool,
  GRID_SIZE,
  HALF_WORLD,
  HIGHWAY_Z,
  InfoOverlay,
  ResolvedIntersectionControl,
  SimSpeed,
  TILE_SIZE,
  TileData,
  TOOL_SPECS,
  WORLD_SIZE,
} from '../types/city';
import {
  AnimatedHooks,
  buildTileModel,
  getPreviewDimensions,
  MaterialLibrary,
} from './proceduralModels';
import {
  BulldozeEvent,
  CitySimulation,
  getBuildingFootprint,
  getRiverCenterX,
  getTerrainElevation,
  getToolFootprint,
  GridCoord,
  isDrivable,
  isGarbageFacility,
  isPipeBuildTool,
  isPowerSource,
  isRecreationFacility,
  isRoadBuildTool,
  isWaterSource,
  isZoneBuildTool,
  isZoneTile,
  LevelUpEvent,
} from './simulation';

interface VehicleAgent {
  active: boolean;
  fromX: number;
  fromZ: number;
  toX: number;
  toZ: number;
  prevX: number;
  prevZ: number;
  t: number; // 0..1 progress between tiles
  speed: number;
  curSpeedFactor: number; // 0.12..1.0 congestion slowdown multiplier
  kind: 'sedan' | 'truck' | 'donut' | 'bus';
  color: THREE.Color;
  commuter: boolean;
  path: GridCoord[];
  pathIndex: number;
  stopWait: number;
}

interface GarbageTruckAgent {
  active: boolean;
  facilityX: number;
  facilityZ: number;
  fromX: number;
  fromZ: number;
  toX: number;
  toZ: number;
  t: number;
  speed: number;
  curSpeedFactor: number;
  path: GridCoord[];
  pathIndex: number;
  returning: boolean;
  bodyColor: THREE.Color;
  stopWait: number;
}

interface TrafficSignalHead {
  x: number;
  y: number;
  z: number;
  rotY: number;
  tileX: number;
  tileZ: number;
  axis: 'ns' | 'ew';
}

interface IntersectionSignalMeta {
  x: number;
  z: number;
  mode: ResolvedIntersectionControl;
  phaseOffset: number;
}

interface BuildingChunk {
  group: THREE.Group;
  box: THREE.Box3;
}

interface CitizenAgent {
  active: boolean;
  fromX: number;
  fromZ: number;
  toX: number;
  toZ: number;
  prevX: number;
  prevZ: number;
  t: number;
  speed: number;
  side: number; // -1 or +1 sidewalk
  shirtColor: THREE.Color;
  phase: number;
}

interface SmokePuff {
  x: number;
  y: number;
  z: number;
  age: number;
  life: number;
  vx: number;
  vz: number;
  baseScale: number;
}

interface DustPuff {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  life: number;
  baseScale: number;
  rotY: number;
  rotSpeed: number;
  colorIndex: number;
}

interface LevelUpSpark {
  centerX: number;
  centerZ: number;
  y: number;
  radius: number;
  angle: number;
  angularSpeed: number;
  vy: number;
  age: number;
  life: number;
  baseScale: number;
  colorIndex: number;
}

interface TaxWarningAnchor {
  x: number;
  y: number;
  z: number;
  phase: number;
}

export interface DragCostPreview {
  visible: boolean;
  cost: number;
  valid: boolean;
  count: number;
  isBridge: boolean;
  roadLabel: string;
  hasIntersection: boolean;
  isRefund?: boolean;
}

export interface CityWorldCallbacks {
  onInspectTile: (tile: TileData | null) => void;
  onStatsTick: () => void;
  onDragPreview: (preview: DragCostPreview | null) => void;
}

interface InfoViewMaterialPool {
  terrainInfo: THREE.MeshStandardMaterial;
  terrainUnderground: THREE.MeshStandardMaterial;
  buildingUnderground: THREE.MeshStandardMaterial;
  treeMuted: THREE.MeshStandardMaterial;
  neutralBuilding: THREE.MeshStandardMaterial;
  neutralRoad: THREE.MeshStandardMaterial;
  powerSource: THREE.MeshStandardMaterial;
  powerBuilding: THREE.MeshStandardMaterial;
  powerRoad: THREE.MeshStandardMaterial;
  powerMissing: THREE.MeshStandardMaterial;
  waterSource: THREE.MeshStandardMaterial;
  sewageSource: THREE.MeshStandardMaterial;
  ipalSource: THREE.MeshStandardMaterial;
  waterBuilding: THREE.MeshStandardMaterial;
  waterPipeRoad: THREE.MeshStandardMaterial;
  waterMissing: THREE.MeshStandardMaterial;
  trafficSteps: THREE.MeshStandardMaterial[];
  trafficTransit: THREE.MeshStandardMaterial;
  landValueSteps: THREE.MeshStandardMaterial[];
  servicePolice: THREE.MeshStandardMaterial;
  serviceFire: THREE.MeshStandardMaterial;
  serviceHospital: THREE.MeshStandardMaterial;
  serviceFull: THREE.MeshStandardMaterial;
  servicePartial: THREE.MeshStandardMaterial;
  serviceNone: THREE.MeshStandardMaterial;
  garbageSteps: THREE.MeshStandardMaterial[];
  garbageFacility: THREE.MeshStandardMaterial;
}

// Reusable scratch math objects (zero per-frame GC!)
const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _pos = new THREE.Vector3();
const _scale = new THREE.Vector3();
const _euler = new THREE.Euler();
const _color = new THREE.Color();
const _colorA = new THREE.Color();
const _colorB = new THREE.Color();
const _colorC = new THREE.Color();
const _colorD = new THREE.Color();
const _colorE = new THREE.Color();
const _up = new THREE.Vector3(0, 1, 0);
const _rayOrigin = new THREE.Vector3();
const _groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const _frustum = new THREE.Frustum();
const _projScreenMat = new THREE.Matrix4();

const CHUNK_TILES = 8; // 8x8 tile spatial chunks for fast per-chunk Frustum Culling
const CHUNKS_PER_SIDE = Math.ceil(GRID_SIZE / CHUNK_TILES);

const MAX_TREES = 3600;
const MAX_PARK_PALMS = 640;
const MAX_LAMPS = 1600;
const MAX_VEHICLES = 140;
const MAX_GARBAGE_TRUCKS = 36;
const MAX_CITIZENS = 52;
const MAX_SMOKE = 96;
const MAX_DUST = 240;
const MAX_LEVELUP_SPARKS = 140;
const MAX_WARNINGS = 600;
const MAX_RAIN_DROPS = 800;
const MAX_PIPE_SEGS = 9000;
const MAX_PIPE_COV = GRID_SIZE * GRID_SIZE;
const MAX_TRAFFIC_LIGHTS = 520;
const MAX_ROAD_SIGNS = 840;
const MAX_DIR_SIGNS = 240;
const MAX_INTERSECTION_MARKERS = 260;

const DUST_PALETTE = [
  new THREE.Color(0xd9cbb8),
  new THREE.Color(0xcbd5e1),
  new THREE.Color(0xb8a088),
  new THREE.Color(0x94a3b8),
  new THREE.Color(0xe2d6c4),
];

const LEVELUP_PALETTE = [
  new THREE.Color(0xfacc15), // Emas cerah
  new THREE.Color(0x4ade80), // Hijau zamrud
  new THREE.Color(0x38bdf8), // Biru langit
  new THREE.Color(0xfef08a), // Kilau kuning muda
];

export class CityWorld3D {
  private container: HTMLElement;
  private sim: CitySimulation;
  private callbacks: CityWorldCallbacks;

  private isSoftwareGl = false;
  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private mats!: MaterialLibrary;

  // Lighting, Atmosphere & Dynamic Weather (Android-optimized single THREE.Points <= 800 drops)
  private sunLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private skyMesh!: THREE.Mesh;
  private skyMat!: THREE.ShaderMaterial;
  private waterMat!: THREE.ShaderMaterial;
  private fog!: THREE.FogExp2;
  private rainPoints!: THREE.Points;
  private rainMat!: THREE.PointsMaterial;
  private rainTex!: THREE.CanvasTexture;
  private rainPositions!: Float32Array;
  private rainSpeeds!: Float32Array;
  private weatherCloudiness = 0;
  private weatherRainIntensity = 0;
  private weatherStormFactor = 0;
  private weatherWetness = 0;
  private lightningFlash = 0;
  private lightningTimer = 4.5;
  private lightningSecondFlash = 0;

  // Scene Groups, Spatial Chunks (Per-Chunk Frustum Culling) & Instanced Meshes
  private buildingsGroup = new THREE.Group();
  private buildingChunks: BuildingChunk[] = [];
  private visibleChunkGroups: THREE.Group[] = [];
  private previewGroup = new THREE.Group();
  private serviceRadiusGroup = new THREE.Group();
  private selectionRing!: THREE.Mesh;
  private terrainMesh!: THREE.Mesh;
  private terrainNormalMat!: THREE.MeshStandardMaterial;
  private treeNormalCanopyMat!: THREE.MeshStandardMaterial;
  private extHighwayWest!: THREE.Mesh;
  private extHighwayEast!: THREE.Mesh;
  private infoMats!: InfoViewMaterialPool;

  private treeTrunkMesh!: THREE.InstancedMesh;
  private treeCanopyLowMesh!: THREE.InstancedMesh;
  private treeCanopyHighMesh!: THREE.InstancedMesh;
  private parkPalmTrunkMesh!: THREE.InstancedMesh;
  private parkPalmCrownMesh!: THREE.InstancedMesh;
  private lampPoleMesh!: THREE.InstancedMesh;
  private lampBulbMesh!: THREE.InstancedMesh;
  // Instanced APILL Traffic Lights, Indonesian Road Signs & Intersection Control Markers (Android 60 FPS + Distance LOD)
  private tlPoleMesh!: THREE.InstancedMesh;
  private tlHousingMesh!: THREE.InstancedMesh;
  private tlRedMesh!: THREE.InstancedMesh;
  private tlYellowMesh!: THREE.InstancedMesh;
  private tlGreenMesh!: THREE.InstancedMesh;
  private signPoleMesh!: THREE.InstancedMesh;
  private signStopMesh!: THREE.InstancedMesh;
  private signSchoolMesh!: THREE.InstancedMesh;
  private signSpeedMesh!: THREE.InstancedMesh;
  private dirSignPoleMesh!: THREE.InstancedMesh;
  private dirSignBoardMesh!: THREE.InstancedMesh;
  private trafficControlMarkerMesh!: THREE.InstancedMesh;
  private signalHeads: TrafficSignalHead[] = [];
  private intersectionMap = new Map<number, IntersectionSignalMeta>();
  private trafficClock = 0;
  private overlayMesh!: THREE.InstancedMesh;
  private pipeWaterMesh!: THREE.InstancedMesh;
  private pipeSewageMesh!: THREE.InstancedMesh;
  private pipeCoverageMesh!: THREE.InstancedMesh;
  private warningMesh!: THREE.InstancedMesh;
  private warningTex!: THREE.CanvasTexture;
  private warningAnchors: TaxWarningAnchor[] = [];
  private waterWarningMesh!: THREE.InstancedMesh;
  private waterWarningTex!: THREE.CanvasTexture;
  private waterWarningAnchors: TaxWarningAnchor[] = [];
  private garbageWarningMesh!: THREE.InstancedMesh;
  private garbageWarningTex!: THREE.CanvasTexture;
  private garbageWarningAnchors: TaxWarningAnchor[] = [];
  private overlayRefreshTimer = 0;

  // Service & Recreation Coverage 3D Disc & Ring Materials
  private unitDiscGeo!: THREE.CircleGeometry;
  private unitRingGeo!: THREE.RingGeometry;
  private policeFillMat!: THREE.MeshBasicMaterial;
  private policeRingMat!: THREE.MeshBasicMaterial;
  private fireFillMat!: THREE.MeshBasicMaterial;
  private fireRingMat!: THREE.MeshBasicMaterial;
  private hospitalFillMat!: THREE.MeshBasicMaterial;
  private hospitalRingMat!: THREE.MeshBasicMaterial;
  private recreationFillMat!: THREE.MeshBasicMaterial;
  private recreationRingMat!: THREE.MeshBasicMaterial;

  // Vehicles (InstancedMesh x 5: body, cab, headlights, taillights, iconic Donut Van roof donut!)
  private carBodyMesh!: THREE.InstancedMesh;
  private carCabMesh!: THREE.InstancedMesh;
  private carHeadlightMesh!: THREE.InstancedMesh;
  private carTaillightMesh!: THREE.InstancedMesh;
  private carDonutMesh!: THREE.InstancedMesh;
  private carHeadlightMat!: THREE.MeshBasicMaterial;
  private vehicles: VehicleAgent[] = [];
  private tileVehicleCounts = new Uint8Array(GRID_SIZE * GRID_SIZE);
  private resSpawnTimer = 0;
  private resSpawnCursor = 0;

  // Lightweight 3D Garbage Trucks (Android 60fps InstancedMesh x 3: cab, rear compactor, trim/glass)
  private garbageTruckCabMesh!: THREE.InstancedMesh;
  private garbageTruckBodyMesh!: THREE.InstancedMesh;
  private garbageTruckTrimMesh!: THREE.InstancedMesh;
  private garbageTrucks: GarbageTruckAgent[] = [];
  private garbageDispatchTimer = 0;

  // Walking 3D Citizens (InstancedMesh x 3: head/hat, torso shirt, legs/shorts)
  private citizenHeadMesh!: THREE.InstancedMesh;
  private citizenTorsoMesh!: THREE.InstancedMesh;
  private citizenLegsMesh!: THREE.InstancedMesh;
  private citizens: CitizenAgent[] = [];

  // Animated Airport Jetliner & River Vessels (Ferry + Cargo Ship)
  private airplaneGroup!: THREE.Group;
  private ferryGroup!: THREE.Group;
  private cargoShipGroup!: THREE.Group;
  private airplaneAngle = 0;
  private ferryZ = -26;
  private cargoShipZ = 24;

  // Smoke, Bulldozer Dust & Level-Up Celebration particles (InstancedMesh)
  private smokeMesh!: THREE.InstancedMesh;
  private smokePuffs: SmokePuff[] = [];
  private smokeSpawnTimer = 0;
  private dustMesh!: THREE.InstancedMesh;
  private dustPuffs: DustPuff[] = [];
  private levelUpMesh!: THREE.InstancedMesh;
  private levelUpSparks: LevelUpSpark[] = [];

  // Animated hooks from procedural buildings
  private hooks: AnimatedHooks = {
    craneJibs: [],
    turbineRotors: [],
    radarDishes: [],
    elevatorCores: [],
    smokePositions: [],
    landfillMounds: [],
    parkPalms: [],
  };

  // State controlled by React UI (stored in fields so React never re-mounts WebGL)
  private activeTool: BuildTool = 'inspect';
  private activeOverlay: InfoOverlay = 'none';
  private undergroundMode = false;
  private simSpeed: SimSpeed = 1;
  private isTitleScreen = true;
  private cameraPanOverride = false; // Quick pan toggle on mobile while build tool is selected
  private selectedCoord: GridCoord | null = null;
  private zoneBrushSize: 1 | 2 | 3 = 2;

  // Camera Rig State (damped — framed to showcase Kota 1, Jembatan Merah-Putih & Kota 2)
  private targetPos = new THREE.Vector3(6, 0, 0);
  private desiredTarget = new THREE.Vector3(6, 0, 0);
  private camAzimuth = 0.42;
  private desiredAzimuth = 0.42;
  private camPolar = 0.86;
  private desiredPolar = 0.86;
  private camDistance = 42;
  private desiredDistance = 42;

  // Input / Gesture State
  private raycaster = new THREE.Raycaster();
  private ndc = new THREE.Vector2();
  private activePointers = new Map<number, { x: number; y: number }>();
  private primaryPointerId: number | null = null;
  private dragStartScreen = { x: 0, y: 0 };
  private lastScreen = { x: 0, y: 0 };
  private isDraggingCamera = false;
  private isRightDragging = false;
  private roadDragStart: GridCoord | null = null;
  private roadDragEnd: GridCoord | null = null;
  private pipeDragStart: GridCoord | null = null;
  private pipeDragEnd: GridCoord | null = null;
  private isPaintingZones = false;
  private lastBrushCoord: GridCoord | null = null;
  private brushPaintedCount = 0;
  private brushTotalCost = 0;
  private isBulldozing = false;
  private lastBulldozeCoord: GridCoord | null = null;
  private dragBulldozeCount = 0;
  private dragBulldozeRefund = 0;
  private hoverCoord: GridCoord | null = null;
  private prevPinchDist = 0;
  private prevPinchAngle = 0;
  private prevPinchMid = { x: 0, y: 0 };
  private heldKeys = new Set<string>();
  private lastHoverRaycast = 0;

  // Loop, Timers, Dynamic Resolution Scaling & Resize Observers
  private frameId = 0;
  private disposed = false;
  private lastTime = 0;
  private elapsedTime = 0;
  private warningRefreshTimer = 0;
  private hudSyncIntervalId: number | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private orientationResizeTimer: number | null = null;
  private basePixelRatio = 1;
  private dynamicResScale = 1.0;
  private fpsAccumTime = 0;
  private fpsAccumFrames = 0;
  private lowFpsStreak = 0;
  private highFpsStreak = 0;
  private dirtyVisuals = true;
  private dirtyOverlay = true;
  private contextLost = false;

  // Preview geometries & materials
  private previewValidMat!: THREE.MeshBasicMaterial;
  private previewInvalidMat!: THREE.MeshBasicMaterial;
  private previewWireMat!: THREE.MeshBasicMaterial;
  private previewZebraMat!: THREE.MeshBasicMaterial;
  private previewDividerMat!: THREE.MeshBasicMaterial;

  constructor(container: HTMLElement, sim: CitySimulation, callbacks: CityWorldCallbacks) {
    this.container = container;
    this.sim = sim;
    this.callbacks = callbacks;

    this.initRenderer();
    this.initSceneAndLighting();
    this.initTerrainAndWater();
    this.initInstancedSystems();
    this.initWeatherSystem();
    this.initPreviewAndSelection();
    this.rebuildCityVisuals();
    this.initVehicles();
    this.initGarbageTrucks();
    this.initCitizens();
    this.initAmbientTransitActors();
    this.sim.setOnBulldozed((ev) => this.handleBulldozeEvent(ev));
    this.sim.setOnLevelUp((ev) => this.handleLevelUpEvent(ev));
    this.bindEvents();

    // Pre-warm shaders once on hardware GPU
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Decoupled React HUD stats sync interval (strictly outside requestAnimationFrame!)
    this.hudSyncIntervalId = window.setInterval(() => {
      if (this.disposed || this.contextLost) return;
      this.callbacks.onStatsTick();
    }, 220);

    this.lastTime = performance.now();
    this.tick();
  }

  private detectSoftwareGl(): boolean {
    try {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    } catch {
      return false;
    }
  }

  private getViewportSize(): { width: number; height: number } {
    const w = Math.max(
      1,
      Math.round(this.container.clientWidth || window.visualViewport?.width || window.innerWidth),
    );
    const h = Math.max(
      1,
      Math.round(this.container.clientHeight || window.visualViewport?.height || window.innerHeight),
    );
    return { width: w, height: h };
  }

  private applyEffectivePixelRatio(): void {
    const effective = this.isSoftwareGl
      ? 1
      : Math.max(0.75, Math.min(1.5, this.basePixelRatio * this.dynamicResScale));
    this.renderer.setPixelRatio(effective);
  }

  private initRenderer(): void {
    this.isSoftwareGl = this.detectSoftwareGl();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.basePixelRatio = this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.5);
    this.dynamicResScale = 1.0;
    this.applyEffectivePixelRatio();
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const { width, height } = this.getViewportSize();
    this.renderer.setSize(width, height, false);
    this.renderer.domElement.className =
      'fixed inset-0 w-screen h-dvh block overflow-hidden touch-none overscroll-none';
    this.container.appendChild(this.renderer.domElement);

    this.camera = new THREE.PerspectiveCamera(46, width / height, 0.5, 1100);
    this.mats = new MaterialLibrary(Math.min(this.renderer.capabilities.getMaxAnisotropy(), 4));
  }

  private initSceneAndLighting(): void {
    this.scene = new THREE.Scene();
    this.fog = new THREE.FogExp2(0x9ec9e8, 0.002);
    this.scene.fog = this.fog;

    // Mandatory procedural RoomEnvironment for PBR glass & brushed metal reflections
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // Dynamic Sky Dome Shader (gradient + sun/moon glow + subtle night stars)
    const skyGeo = new THREE.SphereGeometry(520, 32, 20);
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uTopColor: { value: new THREE.Color(0x2d74c4) },
        uHorizonColor: { value: new THREE.Color(0xaed7f4) },
        uSunDir: { value: new THREE.Vector3(0.5, 0.6, 0.3).normalize() },
        uSunColor: { value: new THREE.Color(0xfff1c9) },
        uNightFactor: { value: 0.0 },
      },
      vertexShader: `
        varying vec3 vWorldDir;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldDir = normalize(position);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uTopColor;
        uniform vec3 uHorizonColor;
        uniform vec3 uSunDir;
        uniform vec3 uSunColor;
        uniform float uNightFactor;
        varying vec3 vWorldDir;

        float hash(vec3 p) {
          p = fract(p * 0.3183099 + 0.1);
          p *= 17.0;
          return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
        }

        void main() {
          vec3 dir = normalize(vWorldDir);
          float h = clamp(dir.y, 0.0, 1.0);
          vec3 col = mix(uHorizonColor, uTopColor, pow(h, 0.58));

          // Sun / Moon disc & atmospheric halo
          float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
          col += uSunColor * pow(sunDot, 22.0) * 0.42;
          col += uSunColor * smoothstep(0.996, 0.999, sunDot) * 1.1;

          // Subtle starfield at night
          if (uNightFactor > 0.05 && dir.y > 0.08) {
            vec3 cell = floor(dir * 140.0);
            float s = hash(cell);
            float star = step(0.9955, s) * uNightFactor * smoothstep(0.08, 0.35, dir.y);
            col += vec3(0.88, 0.93, 1.0) * star * 0.95;
          }

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    this.skyMesh = new THREE.Mesh(skyGeo, this.skyMat);
    this.skyMesh.frustumCulled = false;
    this.scene.add(this.skyMesh);

    // Warm/cool directional sun/moon light with Full HD crisp shadows tracking camera target
    this.sunLight = new THREE.DirectionalLight(0xfff4dc, 2.25);
    this.sunLight.position.set(36, 48, 28);
    this.sunLight.castShadow = !this.isSoftwareGl;
    const shadowRes = Math.min(window.innerWidth, window.innerHeight) >= 768 ? 2048 : 1024;
    this.sunLight.shadow.mapSize.set(shadowRes, shadowRes);
    const d = 64;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.camera.near = 4;
    this.sunLight.shadow.camera.far = 220;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.03;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // Cool sky / warm ground HemisphereLight fill
    this.hemiLight = new THREE.HemisphereLight(0x9bd0ff, 0x4b5d3f, 0.85);
    this.scene.add(this.hemiLight);

    this.initBuildingChunks();
    this.scene.add(this.buildingsGroup);
    this.scene.add(this.previewGroup);
  }

  private initBuildingChunks(): void {
    this.buildingChunks = [];
    const pad = TILE_SIZE * 2; // Margin for 2x2 / 3x3 multi-tile footprints anchored at chunk borders
    for (let cz = 0; cz < CHUNKS_PER_SIDE; cz++) {
      for (let cx = 0; cx < CHUNKS_PER_SIDE; cx++) {
        const group = new THREE.Group();
        const minX = cx * CHUNK_TILES * TILE_SIZE - HALF_WORLD - pad;
        const maxX = Math.min(GRID_SIZE, (cx + 1) * CHUNK_TILES) * TILE_SIZE - HALF_WORLD + pad;
        const minZ = cz * CHUNK_TILES * TILE_SIZE - HALF_WORLD - pad;
        const maxZ = Math.min(GRID_SIZE, (cz + 1) * CHUNK_TILES) * TILE_SIZE - HALF_WORLD + pad;
        const box = new THREE.Box3(
          new THREE.Vector3(minX, -2.5, minZ),
          new THREE.Vector3(maxX, 26, maxZ),
        );
        this.buildingsGroup.add(group);
        this.buildingChunks.push({ group, box });
      }
    }
  }

  private initTerrainAndWater(): void {
    // 1. Vast open-world terrain (920x920 world units -> seamless expanse around 96x96 playable basin)
    const extent = 920;
    const segs = 160;
    const terrainGeo = new THREE.PlaneGeometry(extent, extent, segs, segs);
    terrainGeo.rotateX(-Math.PI / 2);

    const posAttr = terrainGeo.attributes.position;
    const colors = new Float32Array(posAttr.count * 3);

    for (let i = 0; i < posAttr.count; i++) {
      const wx = posAttr.getX(i);
      const wz = posAttr.getZ(i);
      const gx = (wx + HALF_WORLD) / TILE_SIZE - 0.5;
      const gz = (wz + HALF_WORLD) / TILE_SIZE - 0.5;

      const riverX = getRiverCenterX(gz);
      const distRiver = Math.abs(gx - riverX);

      let y = 0;
      if (distRiver < 1.7) {
        // Carve smooth riverbed all the way north & south to the horizon
        const t = Math.cos((distRiver / 1.7) * (Math.PI / 2));
        y = -1.25 * t;
      } else {
        const { elevation } = getTerrainElevation(
          Math.max(0, Math.min(GRID_SIZE - 1, gx)),
          Math.max(0, Math.min(GRID_SIZE - 1, gz)),
        );
        // Very far outside the expansive playable valley, rise gently into distant horizon hills
        const outX = Math.max(0, Math.abs(wx) - HALF_WORLD - 28);
        const outZ = Math.max(0, Math.abs(wz) - HALF_WORLD - 28);
        const outDist = Math.hypot(outX, outZ);
        const outerHills =
          outDist > 0
            ? Math.min(26, outDist * 0.085) *
              (0.72 +
                0.36 * Math.sin(wx * 0.028) * Math.cos(wz * 0.024) +
                0.2 * Math.sin((wx - wz) * 0.04))
            : 0;

        // Smooth transition from riverbanks
        const bankFade = Math.min(1, (distRiver - 1.7) / 1.6);
        y = (elevation + outerHills) * bankFade;
      }

      posAttr.setY(i, y);

      // Seamless natural terrain palette (no artificial box borders)
      if (y < -0.18) {
        _color.setHex(0x6e6654); // Riverbed silt/pebble
      } else if (distRiver < 2.2) {
        _color.setHex(0x8ea064); // Fertile riverbank
      } else if (y > 6.5) {
        _color.setHex(0x3a633b); // Distant highland forest hills
      } else {
        const shade = Math.sin(wx * 0.09) * Math.cos(wz * 0.09) * 0.035;
        _color.setRGB(0.29 + shade, 0.52 + shade * 1.1, 0.25 + shade * 0.6);
      }

      colors[i * 3] = _color.r;
      colors[i * 3 + 1] = _color.g;
      colors[i * 3 + 2] = _color.b;
    }

    terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    terrainGeo.computeVertexNormals();

    this.terrainNormalMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      map: this.mats.terrainDetailTex,
      bumpMap: this.mats.terrainBumpTex,
      bumpScale: 0.045,
      roughness: 0.92,
      metalness: 0.02,
    });
    this.terrainMesh = new THREE.Mesh(terrainGeo, this.terrainNormalMat);
    this.terrainMesh.receiveShadow = true;
    this.scene.add(this.terrainMesh);

    // Ultra-subtle tile alignment grid across the expansive 96x96 playable valley
    const gridHelper = new THREE.GridHelper(WORLD_SIZE, GRID_SIZE, 0xffffff, 0xffffff);
    gridHelper.position.y = 0.045;
    const gridMat = gridHelper.material as THREE.LineBasicMaterial;
    gridMat.transparent = true;
    gridMat.opacity = 0.045;
    gridMat.depthWrite = false;
    this.scene.add(gridHelper);

    // External intercity highway approaches continuing seamlessly to West & East horizons
    const hwZ = this.gridToWorldZ(HIGHWAY_Z);
    const extLen = 364;
    this.extHighwayWest = new THREE.Mesh(
      new THREE.BoxGeometry(extLen, 0.12, TILE_SIZE),
      this.mats.highwayMat,
    );
    this.extHighwayWest.position.set(-HALF_WORLD - extLen * 0.5, 0.06, hwZ);
    this.extHighwayWest.receiveShadow = true;
    this.scene.add(this.extHighwayWest);

    this.extHighwayEast = new THREE.Mesh(
      new THREE.BoxGeometry(extLen, 0.12, TILE_SIZE),
      this.mats.highwayMat,
    );
    this.extHighwayEast.position.set(HALF_WORLD + extLen * 0.5, 0.06, hwZ);
    this.extHighwayEast.receiveShadow = true;
    this.scene.add(this.extHighwayEast);

    // 2. Flowing Animated River Water Shader stretching horizon-to-horizon
    const waterGeo = new THREE.PlaneGeometry(35.2, extent, 24, 220);
    waterGeo.rotateX(-Math.PI / 2);
    // Curve the river plane along the meandering centerline
    const wPos = waterGeo.attributes.position;
    for (let i = 0; i < wPos.count; i++) {
      const lx = wPos.getX(i);
      const wz = wPos.getZ(i);
      const gz = (wz + HALF_WORLD) / TILE_SIZE - 0.5;
      const centerWorldX = (getRiverCenterX(gz) + 0.5) * TILE_SIZE - HALF_WORLD;
      wPos.setX(i, centerWorldX + lx * 0.28);
      wPos.setY(i, -0.22);
    }
    waterGeo.computeVertexNormals();

    this.waterMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        uTime: { value: 0 },
        uDeepColor: { value: new THREE.Color(0x0f5e85) },
        uShallowColor: { value: new THREE.Color(0x2899b8) },
        uSkyReflect: { value: new THREE.Color(0x9ad1f5) },
        uSunDir: { value: new THREE.Vector3(0.5, 0.7, 0.3).normalize() },
        uNightFactor: { value: 0 },
        uDrainPos: {
          value: Array.from({ length: 8 }, () => new THREE.Vector2(99999, 99999)),
        },
        uDrainCount: { value: 0 },
      },
      vertexShader: `
        uniform float uTime;
        varying vec2 vUv;
        varying vec3 vWorldPos;
        void main() {
          vUv = uv;
          vec3 p = position;
          p.y += sin(p.z * 0.65 - uTime * 2.1 + p.x * 0.5) * 0.035;
          vec4 wp = modelMatrix * vec4(p, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uDeepColor;
        uniform vec3 uShallowColor;
        uniform vec3 uSkyReflect;
        uniform vec3 uSunDir;
        uniform float uNightFactor;
        uniform vec2 uDrainPos[8];
        uniform int uDrainCount;
        varying vec2 vUv;
        varying vec3 vWorldPos;

        void main() {
          // Animated downstream flow waves (+Z direction)
          float flowZ = vWorldPos.z * 0.45 - uTime * 1.45;
          float w1 = sin(flowZ * 3.1 + sin(vWorldPos.x * 1.7) * 1.5);
          float w2 = cos(flowZ * 5.3 - vWorldPos.x * 2.4 + uTime * 0.9);
          float ripple = (w1 + w2) * 0.25 + 0.5;

          // River bank edge foam
          float edgeDist = abs(vUv.x - 0.5) * 2.0;
          float bankFoam = smoothstep(0.66, 0.94, edgeDist + ripple * 0.08);

          vec3 base = mix(uDeepColor, uShallowColor, ripple * 0.55 + edgeDist * 0.35);

          // Downstream sewage water pollution plume from Saluran Limbah Sungai
          float pollute = 0.0;
          for (int i = 0; i < 8; i++) {
            if (i >= uDrainCount) break;
            float dz = vWorldPos.z - uDrainPos[i].y;
            float dx = abs(vWorldPos.x - uDrainPos[i].x);
            if (dz > -3.5 && dz < 48.0) {
              float along = smoothstep(-3.5, 2.2, dz) * (1.0 - smoothstep(14.0, 48.0, dz));
              float spread = 1.0 - smoothstep(1.2, 8.8 + max(0.0, dz) * 0.14, dx);
              float swirl = 0.82 + 0.18 * sin(flowZ * 2.4 + vWorldPos.x * 0.85);
              pollute = max(pollute, along * spread * swirl);
            }
          }

          // Fresnel sky reflection & sun specular glint
          vec3 viewDir = normalize(cameraPosition - vWorldPos);
          vec3 norm = normalize(vec3((w1 - w2) * 0.06, 1.0, (w1 + w2) * 0.06));
          float fresnel = pow(1.0 - max(dot(viewDir, norm), 0.0), 3.0);
          vec3 halfVec = normalize(normalize(uSunDir) + viewDir);
          float spec = pow(max(dot(norm, halfVec), 0.0), 72.0) * (1.0 - uNightFactor * 0.55) * (1.0 - pollute * 0.72);

          vec3 col = mix(base, uSkyReflect, clamp(fresnel * 0.55, 0.0, 0.6));
          col = mix(col, vec3(0.88, 0.96, 1.0), bankFoam * 0.38 * (1.0 - pollute * 0.65));

          if (pollute > 0.01) {
            vec3 mudDeep = vec3(0.32, 0.25, 0.11);
            vec3 mudLight = vec3(0.47, 0.37, 0.17);
            vec3 mudCol = mix(mudDeep, mudLight, ripple * 0.6 + bankFoam * 0.3);
            col = mix(col, mudCol, clamp(pollute * 0.92, 0.0, 0.92));
          }

          col += vec3(1.0, 0.96, 0.85) * spec * 0.85;

          gl_FragColor = vec4(col, 0.88);
        }
      `,
    });

    const waterMesh = new THREE.Mesh(waterGeo, this.waterMat);
    waterMesh.renderOrder = 2;
    this.scene.add(waterMesh);
  }

  private initInstancedSystems(): void {
    // 1. Instanced Full HD Broad-Leaf Trees (gnarled trunk + lush multi-tier leafy canopy clusters)
    const trunkGeo = new THREE.CylinderGeometry(0.065, 0.125, 0.62, 8);
    trunkGeo.translate(0, 0.31, 0);
    const canopyLowGeo = new THREE.DodecahedronGeometry(0.46, 1);
    canopyLowGeo.scale(1.05, 0.88, 1.05);
    canopyLowGeo.translate(0, 0.86, 0);
    const canopyHighGeo = new THREE.DodecahedronGeometry(0.34, 1);
    canopyHighGeo.scale(1.0, 0.92, 1.0);
    canopyHighGeo.translate(0.06, 1.24, -0.05);

    this.treeNormalCanopyMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.84,
      metalness: 0.02,
    });

    this.treeTrunkMesh = new THREE.InstancedMesh(trunkGeo, this.mats.treeTrunk, MAX_TREES);
    this.treeCanopyLowMesh = new THREE.InstancedMesh(canopyLowGeo, this.treeNormalCanopyMat, MAX_TREES);
    this.treeCanopyHighMesh = new THREE.InstancedMesh(canopyHighGeo, this.treeNormalCanopyMat, MAX_TREES);

    this.treeTrunkMesh.castShadow = !this.isSoftwareGl;
    this.treeCanopyLowMesh.castShadow = !this.isSoftwareGl;
    this.treeCanopyHighMesh.castShadow = !this.isSoftwareGl;
    this.treeCanopyLowMesh.receiveShadow = true;
    this.treeTrunkMesh.frustumCulled = false;
    this.treeCanopyLowMesh.frustumCulled = false;
    this.treeCanopyHighMesh.frustumCulled = false;

    this.scene.add(this.treeTrunkMesh, this.treeCanopyLowMesh, this.treeCanopyHighMesh);

    // 1b. Instanced Tropical Park Palms (used by Taman Kota Tropis — zero extra draw calls!)
    const palmTrunkGeo = new THREE.CylinderGeometry(0.032, 0.055, 0.66, 7);
    palmTrunkGeo.translate(0, 0.33, 0);
    const palmCrownGeo = new THREE.ConeGeometry(0.36, 0.24, 7);
    palmCrownGeo.translate(0, 0.72, 0);
    this.parkPalmTrunkMesh = new THREE.InstancedMesh(palmTrunkGeo, this.mats.treeTrunk, MAX_PARK_PALMS);
    this.parkPalmCrownMesh = new THREE.InstancedMesh(palmCrownGeo, this.mats.treeCanopyC, MAX_PARK_PALMS);
    this.parkPalmTrunkMesh.castShadow = !this.isSoftwareGl;
    this.parkPalmCrownMesh.castShadow = !this.isSoftwareGl;
    this.parkPalmTrunkMesh.frustumCulled = false;
    this.parkPalmCrownMesh.frustumCulled = false;
    this.parkPalmTrunkMesh.count = 0;
    this.parkPalmCrownMesh.count = 0;
    this.scene.add(this.parkPalmTrunkMesh, this.parkPalmCrownMesh);

    // 2. Instanced Streetlights along roads (turn on automatically at night!)
    const poleGeo = new THREE.CylinderGeometry(0.025, 0.038, 0.85, 8);
    poleGeo.translate(0, 0.425, 0);
    const bulbGeo = new THREE.SphereGeometry(0.08, 10, 8);
    bulbGeo.translate(0, 0.86, 0);

    this.lampPoleMesh = new THREE.InstancedMesh(poleGeo, this.mats.darkSteel, MAX_LAMPS);
    this.lampBulbMesh = new THREE.InstancedMesh(bulbGeo, this.mats.lampGlowMat, MAX_LAMPS);
    this.lampPoleMesh.frustumCulled = false;
    this.lampBulbMesh.frustumCulled = false;
    this.scene.add(this.lampPoleMesh, this.lampBulbMesh);

    // 2b. Instanced APILL Traffic Lights (Cantilever Gantry Pole + Housing + Glowing Red/Yellow/Green Lenses)
    const tlMast = new THREE.CylinderGeometry(0.026, 0.036, 1.08, 7);
    tlMast.translate(0, 0.54, 0);
    const tlArm = new THREE.BoxGeometry(0.42, 0.045, 0.045);
    tlArm.translate(-0.2, 1.06, 0);
    const tlPoleGeo = mergeGeometries([tlMast, tlArm]) ?? tlMast;
    if (tlPoleGeo !== tlMast) {
      tlMast.dispose();
      tlArm.dispose();
    }
    const tlHousingGeo = new THREE.BoxGeometry(0.15, 0.36, 0.11);
    tlHousingGeo.translate(-0.34, 0.94, 0);

    const tlRedGeo = new THREE.SphereGeometry(0.042, 8, 6);
    tlRedGeo.translate(-0.34, 1.045, 0.056);
    const tlYellowGeo = new THREE.SphereGeometry(0.042, 8, 6);
    tlYellowGeo.translate(-0.34, 0.94, 0.056);
    const tlGreenGeo = new THREE.SphereGeometry(0.042, 8, 6);
    tlGreenGeo.translate(-0.34, 0.835, 0.056);

    this.tlPoleMesh = new THREE.InstancedMesh(tlPoleGeo, this.mats.darkSteel, MAX_TRAFFIC_LIGHTS);
    this.tlHousingMesh = new THREE.InstancedMesh(tlHousingGeo, this.mats.tlHousingMat, MAX_TRAFFIC_LIGHTS);
    this.tlRedMesh = new THREE.InstancedMesh(tlRedGeo, this.mats.tlRedMat, MAX_TRAFFIC_LIGHTS);
    this.tlYellowMesh = new THREE.InstancedMesh(tlYellowGeo, this.mats.tlYellowMat, MAX_TRAFFIC_LIGHTS);
    this.tlGreenMesh = new THREE.InstancedMesh(tlGreenGeo, this.mats.tlGreenMat, MAX_TRAFFIC_LIGHTS);
    for (const m of [this.tlPoleMesh, this.tlHousingMesh, this.tlRedMesh, this.tlYellowMesh, this.tlGreenMesh]) {
      m.frustumCulled = false;
      m.count = 0;
    }
    this.scene.add(
      this.tlPoleMesh,
      this.tlHousingMesh,
      this.tlRedMesh,
      this.tlYellowMesh,
      this.tlGreenMesh,
    );

    // 2c. Instanced Indonesian Roadside Traffic Signs (256x256 CanvasTextures + Distance LOD)
    const signPoleGeo = new THREE.CylinderGeometry(0.017, 0.022, 0.64, 6);
    signPoleGeo.translate(0, 0.32, 0);
    const signFaceGeo = new THREE.PlaneGeometry(0.28, 0.28);
    signFaceGeo.translate(0, 0.64, 0.02);

    const dirLegL = new THREE.CylinderGeometry(0.02, 0.024, 0.86, 6);
    dirLegL.translate(-0.18, 0.43, 0);
    const dirLegR = new THREE.CylinderGeometry(0.02, 0.024, 0.86, 6);
    dirLegR.translate(0.18, 0.43, 0);
    const dirPoleGeo = mergeGeometries([dirLegL, dirLegR]) ?? dirLegL;
    if (dirPoleGeo !== dirLegL) {
      dirLegL.dispose();
      dirLegR.dispose();
    }
    const dirBoardGeo = new THREE.PlaneGeometry(0.6, 0.42);
    dirBoardGeo.translate(0, 0.88, 0.024);

    this.signPoleMesh = new THREE.InstancedMesh(signPoleGeo, this.mats.signPoleMat, MAX_ROAD_SIGNS);
    this.signStopMesh = new THREE.InstancedMesh(signFaceGeo, this.mats.signStopMat, MAX_ROAD_SIGNS);
    this.signSchoolMesh = new THREE.InstancedMesh(signFaceGeo, this.mats.signSchoolMat, MAX_ROAD_SIGNS);
    this.signSpeedMesh = new THREE.InstancedMesh(signFaceGeo, this.mats.signSpeedMat, MAX_ROAD_SIGNS);
    this.dirSignPoleMesh = new THREE.InstancedMesh(dirPoleGeo, this.mats.signPoleMat, MAX_DIR_SIGNS);
    this.dirSignBoardMesh = new THREE.InstancedMesh(dirBoardGeo, this.mats.signDirectionMat, MAX_DIR_SIGNS);
    for (const m of [
      this.signPoleMesh,
      this.signStopMesh,
      this.signSchoolMesh,
      this.signSpeedMesh,
      this.dirSignPoleMesh,
      this.dirSignBoardMesh,
    ]) {
      m.frustumCulled = false;
      m.count = 0;
    }
    this.scene.add(
      this.signPoleMesh,
      this.signStopMesh,
      this.signSchoolMesh,
      this.signSpeedMesh,
      this.dirSignPoleMesh,
      this.dirSignBoardMesh,
    );

    // 2d. Interactive Intersection Mode Markers (visible only in "Atur Lalu Lintas" mode)
    const tcMarkerGeo = new THREE.RingGeometry(0.42, 0.68, 24);
    tcMarkerGeo.rotateX(-Math.PI / 2);
    const tcMarkerMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.trafficControlMarkerMesh = new THREE.InstancedMesh(
      tcMarkerGeo,
      tcMarkerMat,
      MAX_INTERSECTION_MARKERS,
    );
    this.trafficControlMarkerMesh.frustumCulled = false;
    this.trafficControlMarkerMesh.count = 0;
    this.trafficControlMarkerMesh.visible = false;
    this.scene.add(this.trafficControlMarkerMesh);

    // 3. Instanced Full HD Vehicles (Body + Cabin + Headlights + Taillights + Iconic Donut Van Topping!)
    const carBodyGeo = new THREE.BoxGeometry(0.3, 0.15, 0.6);
    carBodyGeo.translate(0, 0.12, 0);
    const carCabGeo = new THREE.BoxGeometry(0.26, 0.13, 0.34);
    carCabGeo.translate(0, 0.24, -0.02);
    const headGeo = new THREE.BoxGeometry(0.24, 0.05, 0.04);
    headGeo.translate(0, 0.13, 0.3);
    const tailGeo = new THREE.BoxGeometry(0.24, 0.05, 0.04);
    tailGeo.translate(0, 0.13, -0.3);
    const donutGeo = new THREE.TorusGeometry(0.14, 0.06, 10, 18);
    donutGeo.rotateY(Math.PI / 2);
    donutGeo.translate(0, 0.44, -0.04);

    const carBodyMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.28,
      metalness: 0.52,
    });
    const carCabMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.14,
      metalness: 0.72,
    });
    const donutMat = new THREE.MeshStandardMaterial({
      color: 0xd98643,
      roughness: 0.48,
      metalness: 0.08,
    });
    this.carHeadlightMat = new THREE.MeshBasicMaterial({ color: 0xfff8dc });
    const tailMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });

    this.carBodyMesh = new THREE.InstancedMesh(carBodyGeo, carBodyMat, MAX_VEHICLES);
    this.carCabMesh = new THREE.InstancedMesh(carCabGeo, carCabMat, MAX_VEHICLES);
    this.carHeadlightMesh = new THREE.InstancedMesh(headGeo, this.carHeadlightMat, MAX_VEHICLES);
    this.carTaillightMesh = new THREE.InstancedMesh(tailGeo, tailMat, MAX_VEHICLES);
    this.carDonutMesh = new THREE.InstancedMesh(donutGeo, donutMat, MAX_VEHICLES);

    this.carBodyMesh.castShadow = !this.isSoftwareGl;
    this.carDonutMesh.castShadow = !this.isSoftwareGl;
    this.carBodyMesh.frustumCulled = false;
    this.carCabMesh.frustumCulled = false;
    this.carHeadlightMesh.frustumCulled = false;
    this.carTaillightMesh.frustumCulled = false;
    this.carDonutMesh.frustumCulled = false;
    this.carDonutMesh.count = 0;
    this.scene.add(
      this.carBodyMesh,
      this.carCabMesh,
      this.carHeadlightMesh,
      this.carTaillightMesh,
      this.carDonutMesh,
    );

    // 3b. Lightweight 3D Garbage Trucks (bright yellow/orange cab + rear compactor hopper + dark windshield)
    const gtCabGeo = new THREE.BoxGeometry(0.32, 0.25, 0.24);
    gtCabGeo.translate(0, 0.19, 0.25);
    const gtBodyGeo = new THREE.BoxGeometry(0.34, 0.3, 0.52);
    gtBodyGeo.translate(0, 0.22, -0.14);
    const gtTrimGeo = new THREE.BoxGeometry(0.3, 0.1, 0.14);
    gtTrimGeo.translate(0, 0.24, 0.32);

    const gtCabMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      roughness: 0.36,
      metalness: 0.28,
    });
    const gtBodyMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.44,
      metalness: 0.24,
    });
    const gtTrimMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.18,
      metalness: 0.65,
    });

    this.garbageTruckCabMesh = new THREE.InstancedMesh(gtCabGeo, gtCabMat, MAX_GARBAGE_TRUCKS);
    this.garbageTruckBodyMesh = new THREE.InstancedMesh(gtBodyGeo, gtBodyMat, MAX_GARBAGE_TRUCKS);
    this.garbageTruckTrimMesh = new THREE.InstancedMesh(gtTrimGeo, gtTrimMat, MAX_GARBAGE_TRUCKS);
    this.garbageTruckCabMesh.castShadow = !this.isSoftwareGl;
    this.garbageTruckBodyMesh.castShadow = !this.isSoftwareGl;
    this.garbageTruckCabMesh.frustumCulled = false;
    this.garbageTruckBodyMesh.frustumCulled = false;
    this.garbageTruckTrimMesh.frustumCulled = false;
    this.garbageTruckCabMesh.count = 0;
    this.garbageTruckBodyMesh.count = 0;
    this.garbageTruckTrimMesh.count = 0;
    this.scene.add(
      this.garbageTruckCabMesh,
      this.garbageTruckBodyMesh,
      this.garbageTruckTrimMesh,
    );

    // 4. Instanced Walking 3D Citizens (Screenshot 1: "Citizen")
    const headGeoC = new THREE.SphereGeometry(0.055, 8, 8);
    headGeoC.translate(0, 0.34, 0);
    const torsoGeoC = new THREE.BoxGeometry(0.11, 0.14, 0.075);
    torsoGeoC.translate(0, 0.22, 0);
    const legsGeoC = new THREE.BoxGeometry(0.095, 0.14, 0.065);
    legsGeoC.translate(0, 0.08, 0);

    const headMatC = new THREE.MeshStandardMaterial({ color: 0xf1c7a5, roughness: 0.75 });
    const torsoMatC = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.72 });
    const legsMatC = new THREE.MeshStandardMaterial({ color: 0x6b533b, roughness: 0.85 });

    this.citizenHeadMesh = new THREE.InstancedMesh(headGeoC, headMatC, MAX_CITIZENS);
    this.citizenTorsoMesh = new THREE.InstancedMesh(torsoGeoC, torsoMatC, MAX_CITIZENS);
    this.citizenLegsMesh = new THREE.InstancedMesh(legsGeoC, legsMatC, MAX_CITIZENS);
    this.citizenHeadMesh.frustumCulled = false;
    this.citizenTorsoMesh.frustumCulled = false;
    this.citizenLegsMesh.frustumCulled = false;
    this.scene.add(this.citizenHeadMesh, this.citizenTorsoMesh, this.citizenLegsMesh);

    // 4. Instanced Factory Smoke Puffs
    const smokeGeo = new THREE.DodecahedronGeometry(0.22, 1);
    const smokeMat = new THREE.MeshStandardMaterial({
      color: 0xdbe2ea,
      roughness: 1.0,
      metalness: 0.0,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    this.smokeMesh = new THREE.InstancedMesh(smokeGeo, smokeMat, MAX_SMOKE);
    this.smokeMesh.frustumCulled = false;
    this.smokeMesh.count = 0;
    this.scene.add(this.smokeMesh);

    // 4b. Instanced Bulldozer Dust & Demolition Debris Puffs
    const dustGeo = new THREE.DodecahedronGeometry(0.19, 1);
    const dustMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.96,
      metalness: 0.0,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    });
    this.dustMesh = new THREE.InstancedMesh(dustGeo, dustMat, MAX_DUST);
    this.dustMesh.frustumCulled = false;
    this.dustMesh.count = 0;
    this.dustMesh.renderOrder = 3;
    this.scene.add(this.dustMesh);

    // 4c. Instanced Level-Up Rising Golden/Emerald Sparkles
    const sparkGeo = new THREE.OctahedronGeometry(0.14, 0);
    const sparkMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
    });
    this.levelUpMesh = new THREE.InstancedMesh(sparkGeo, sparkMat, MAX_LEVELUP_SPARKS);
    this.levelUpMesh.frustumCulled = false;
    this.levelUpMesh.count = 0;
    this.levelUpMesh.renderOrder = 5;
    this.scene.add(this.levelUpMesh);

    // 5. Data Overlay Instanced Heat Tiles (Power, Water, Traffic, Land Value, Services)
    const ovGeo = new THREE.BoxGeometry(TILE_SIZE * 0.94, 0.06, TILE_SIZE * 0.94);
    const ovMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.56,
      depthWrite: false,
    });
    this.overlayMesh = new THREE.InstancedMesh(ovGeo, ovMat, GRID_SIZE * GRID_SIZE);
    this.overlayMesh.frustumCulled = false;
    this.overlayMesh.visible = false;
    this.overlayMesh.renderOrder = 4;
    this.scene.add(this.overlayMesh);

    // 5b. Underground Dual Pipes (Clean Water Blue + Sewage Brown) & 2-Tile Blue Coverage Zone
    const pipeUnitGeo = new THREE.BoxGeometry(1, 1, 1);
    const pipeWaterMat = new THREE.MeshStandardMaterial({
      color: 0x0ea5e9,
      emissive: 0x0284c7,
      emissiveIntensity: 0.48,
      roughness: 0.32,
      metalness: 0.25,
    });
    const pipeSewageMat = new THREE.MeshStandardMaterial({
      color: 0x926234,
      emissive: 0x713f12,
      emissiveIntensity: 0.34,
      roughness: 0.42,
      metalness: 0.16,
    });
    this.pipeWaterMesh = new THREE.InstancedMesh(pipeUnitGeo, pipeWaterMat, MAX_PIPE_SEGS);
    this.pipeWaterMesh.frustumCulled = false;
    this.pipeWaterMesh.visible = false;
    this.pipeWaterMesh.count = 0;
    this.pipeWaterMesh.renderOrder = 3;
    this.scene.add(this.pipeWaterMesh);

    this.pipeSewageMesh = new THREE.InstancedMesh(pipeUnitGeo, pipeSewageMat, MAX_PIPE_SEGS);
    this.pipeSewageMesh.frustumCulled = false;
    this.pipeSewageMesh.visible = false;
    this.pipeSewageMesh.count = 0;
    this.pipeSewageMesh.renderOrder = 3;
    this.scene.add(this.pipeSewageMesh);

    const covGeo = new THREE.PlaneGeometry(TILE_SIZE * 0.96, TILE_SIZE * 0.96);
    covGeo.rotateX(-Math.PI / 2);
    const covMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.pipeCoverageMesh = new THREE.InstancedMesh(covGeo, covMat, MAX_PIPE_COV);
    this.pipeCoverageMesh.frustumCulled = false;
    this.pipeCoverageMesh.visible = false;
    this.pipeCoverageMesh.count = 0;
    this.pipeCoverageMesh.renderOrder = 2;
    this.scene.add(this.pipeCoverageMesh);

    // 6. Floating 3D Tax Warning Billboard Icons above buildings when tax > 13%
    this.warningTex = this.createTaxWarningTexture();
    const warnGeo = new THREE.PlaneGeometry(1.08, 1.08);
    const warnMat = new THREE.MeshBasicMaterial({
      map: this.warningTex,
      transparent: true,
      alphaTest: 0.08,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.warningMesh = new THREE.InstancedMesh(warnGeo, warnMat, MAX_WARNINGS);
    this.warningMesh.frustumCulled = false;
    this.warningMesh.count = 0;
    this.warningMesh.renderOrder = 8;
    this.scene.add(this.warningMesh);

    // 6b. Floating 3D Water / Sewage Warning Billboard Icons above disconnected or under-served buildings
    this.waterWarningTex = this.createWaterWarningTexture();
    const waterWarnMat = new THREE.MeshBasicMaterial({
      map: this.waterWarningTex,
      transparent: true,
      alphaTest: 0.08,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.waterWarningMesh = new THREE.InstancedMesh(warnGeo, waterWarnMat, MAX_WARNINGS);
    this.waterWarningMesh.frustumCulled = false;
    this.waterWarningMesh.count = 0;
    this.waterWarningMesh.renderOrder = 8;
    this.scene.add(this.waterWarningMesh);

    // 6c. Floating 3D Trash-Bin Warning Billboard Icons when building garbage > 80%
    this.garbageWarningTex = this.createGarbageWarningTexture();
    const garbageWarnMat = new THREE.MeshBasicMaterial({
      map: this.garbageWarningTex,
      transparent: true,
      alphaTest: 0.08,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.garbageWarningMesh = new THREE.InstancedMesh(warnGeo, garbageWarnMat, MAX_WARNINGS);
    this.garbageWarningMesh.frustumCulled = false;
    this.garbageWarningMesh.count = 0;
    this.garbageWarningMesh.renderOrder = 8;
    this.scene.add(this.garbageWarningMesh);

    // 7. Service Coverage 3D Radius Rings (Police, Fire, Hospital)
    this.unitDiscGeo = new THREE.CircleGeometry(1, 48);
    this.unitDiscGeo.rotateX(-Math.PI / 2);
    this.unitRingGeo = new THREE.RingGeometry(0.955, 1.0, 48);
    this.unitRingGeo.rotateX(-Math.PI / 2);

    this.policeFillMat = new THREE.MeshBasicMaterial({
      color: 0x3b82f6,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.policeRingMat = new THREE.MeshBasicMaterial({
      color: 0x60a5fa,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.fireFillMat = new THREE.MeshBasicMaterial({
      color: 0xf97316,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.fireRingMat = new THREE.MeshBasicMaterial({
      color: 0xfb923c,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.hospitalFillMat = new THREE.MeshBasicMaterial({
      color: 0xf43f5e,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.hospitalRingMat = new THREE.MeshBasicMaterial({
      color: 0xfb7185,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.recreationFillMat = new THREE.MeshBasicMaterial({
      color: 0x22c55e,
      transparent: true,
      opacity: 0.18,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.recreationRingMat = new THREE.MeshBasicMaterial({
      color: 0x4ade80,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.serviceRadiusGroup.renderOrder = 5;
    this.scene.add(this.serviceRadiusGroup);
  }

  private createTaxWarningTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d')!;
    ctx.clearRect(0, 0, 128, 128);

    // Outer dark shadow halo
    ctx.beginPath();
    ctx.arc(64, 62, 54, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
    ctx.fill();

    // Red alert badge border
    ctx.beginPath();
    ctx.arc(64, 62, 48, 0, Math.PI * 2);
    ctx.fillStyle = '#dc2626';
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#fef08a';
    ctx.stroke();

    // Crisp warning triangle inside
    ctx.beginPath();
    ctx.moveTo(64, 24);
    ctx.lineTo(100, 88);
    ctx.lineTo(28, 88);
    ctx.closePath();
    ctx.fillStyle = '#facc15';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#7f1d1d';
    ctx.lineJoin = 'round';
    ctx.stroke();

    // Bold exclamation mark
    ctx.fillStyle = '#7f1d1d';
    ctx.fillRect(59, 43, 10, 24);
    ctx.beginPath();
    ctx.arc(64, 77, 5.8, 0, Math.PI * 2);
    ctx.fill();

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = this.mats.maxAniso;
    tex.needsUpdate = true;
    return tex;
  }

  private createWaterWarningTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d')!;
    ctx.clearRect(0, 0, 128, 128);

    // Outer dark shadow halo
    ctx.beginPath();
    ctx.arc(64, 62, 54, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.84)';
    ctx.fill();

    // Cyan-amber alert ring
    ctx.beginPath();
    ctx.arc(64, 62, 48, 0, Math.PI * 2);
    ctx.fillStyle = '#0284c7';
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#fb923c';
    ctx.stroke();

    // Water droplet silhouette
    ctx.beginPath();
    ctx.moveTo(64, 24);
    ctx.bezierCurveTo(88, 54, 92, 74, 84, 86);
    ctx.arc(64, 78, 22, 0.35, Math.PI - 0.35, false);
    ctx.bezierCurveTo(36, 74, 40, 54, 64, 24);
    ctx.closePath();
    ctx.fillStyle = '#e0f2fe';
    ctx.fill();
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = '#0c4a6e';
    ctx.stroke();

    // Bold red/orange slash/exclamation inside droplet
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(60, 48, 8, 21);
    ctx.beginPath();
    ctx.arc(64, 79, 5, 0, Math.PI * 2);
    ctx.fill();

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = this.mats.maxAniso;
    tex.needsUpdate = true;
    return tex;
  }

  private createGarbageWarningTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d')!;
    ctx.clearRect(0, 0, 128, 128);

    // Outer dark shadow halo
    ctx.beginPath();
    ctx.arc(64, 62, 54, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.84)';
    ctx.fill();

    // Amber-red garbage alert badge
    ctx.beginPath();
    ctx.arc(64, 62, 48, 0, Math.PI * 2);
    ctx.fillStyle = '#b45309';
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#fde047';
    ctx.stroke();

    // Crisp trash-bin lid & handle
    ctx.fillStyle = '#fefce8';
    ctx.fillRect(52, 26, 24, 7);
    ctx.fillRect(34, 34, 60, 9);

    // Trash-bin tapered body
    ctx.beginPath();
    ctx.moveTo(40, 46);
    ctx.lineTo(88, 46);
    ctx.lineTo(82, 92);
    ctx.lineTo(46, 92);
    ctx.closePath();
    ctx.fillStyle = '#fefce8';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#78350f';
    ctx.stroke();

    // Vertical ribs on bin
    ctx.fillStyle = '#b45309';
    ctx.fillRect(51, 54, 6, 30);
    ctx.fillRect(61, 54, 6, 30);
    ctx.fillRect(71, 54, 6, 30);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = this.mats.maxAniso;
    tex.needsUpdate = true;
    return tex;
  }

  private initPreviewAndSelection(): void {
    this.previewValidMat = new THREE.MeshBasicMaterial({
      color: 0x22c55e,
      transparent: true,
      opacity: 0.56,
      depthWrite: false,
    });
    this.previewInvalidMat = new THREE.MeshBasicMaterial({
      color: 0xef4444,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
    });
    this.previewWireMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      wireframe: true,
      transparent: true,
      opacity: 0.42,
    });
    this.previewZebraMat = new THREE.MeshBasicMaterial({
      color: 0xf8fafc,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    });
    this.previewDividerMat = new THREE.MeshBasicMaterial({
      color: 0xfde047,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    });

    // Selection highlight ring for Inspect tool
    const ringGeo = new THREE.RingGeometry(TILE_SIZE * 0.48, TILE_SIZE * 0.58, 4);
    ringGeo.rotateX(-Math.PI / 2);
    ringGeo.rotateY(Math.PI / 4);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
    });
    this.selectionRing = new THREE.Mesh(ringGeo, ringMat);
    this.selectionRing.visible = false;
    this.selectionRing.renderOrder = 6;
    this.scene.add(this.selectionRing);

    // Pooled PBR materials for Lapisan Info (Info Views) visual building/road recoloring
    this.initInfoViewMaterials();
  }

  private initInfoViewMaterials(): void {
    const trafficPalette = [
      0x16a34a, // 0: sangat lancar (hijau cerah)
      0x4ade80, // 1: lancar
      0xa3e635, // 2: cukup lancar
      0xfacc15, // 3: ramai
      0xf97316, // 4: padat
      0xf43f5e, // 5: sangat padat
      0xdc2626, // 6: macet total (merah)
    ];

    const landValuePalette = [
      0xd9e5dc, // 0: rendah (abu kehijauan lembut)
      0xbbf7d0, // 1: cukup
      0x86efac, // 2: menengah
      0x4ade80, // 3: baik (hijau terang)
      0x22c55e, // 4: tinggi
      0x10b981, // 5: sangat tinggi
      0x00e676, // 6: premium (hijau terang menyala)
    ];

    const garbagePalette = [
      0x22c55e, // 0: bersih (0-20%)
      0x84cc16, // 1: cukup bersih (20-40%)
      0xfacc15, // 2: sedang (40-60%)
      0xf97316, // 3: tinggi (60-80%)
      0xdc2626, // 4: menumpuk (>80%)
    ];

    this.infoMats = {
      terrainInfo: new THREE.MeshStandardMaterial({
        color: 0xd5dfe8,
        bumpMap: this.mats.terrainBumpTex,
        bumpScale: 0.028,
        roughness: 0.94,
        metalness: 0.0,
      }),
      terrainUnderground: new THREE.MeshStandardMaterial({
        color: 0xeaf4fc,
        roughness: 0.72,
        metalness: 0.04,
        transparent: true,
        opacity: 0.44,
        depthWrite: false,
      }),
      buildingUnderground: new THREE.MeshStandardMaterial({
        color: 0xf1f5f9,
        roughness: 0.42,
        metalness: 0.08,
        transparent: true,
        opacity: 0.22,
        depthWrite: false,
      }),
      treeMuted: new THREE.MeshStandardMaterial({
        color: 0xd2dad6,
        roughness: 0.9,
        metalness: 0.0,
      }),
      neutralBuilding: new THREE.MeshStandardMaterial({
        color: 0xe2e8f0,
        roughness: 0.72,
        metalness: 0.05,
      }),
      neutralRoad: new THREE.MeshStandardMaterial({
        color: 0xcbd5e1,
        roughness: 0.82,
        metalness: 0.04,
      }),
      powerSource: new THREE.MeshStandardMaterial({
        color: 0x1d4ed8,
        emissive: 0x3b82f6,
        emissiveIntensity: 0.48,
        roughness: 0.44,
        metalness: 0.14,
      }),
      powerBuilding: new THREE.MeshStandardMaterial({
        color: 0x2563eb,
        emissive: 0x3b82f6,
        emissiveIntensity: 0.25,
        roughness: 0.56,
        metalness: 0.08,
      }),
      powerRoad: new THREE.MeshStandardMaterial({
        color: 0x60a5fa,
        emissive: 0x2563eb,
        emissiveIntensity: 0.2,
        roughness: 0.65,
        metalness: 0.06,
      }),
      powerMissing: new THREE.MeshStandardMaterial({
        color: 0xef4444,
        emissive: 0xdc2626,
        emissiveIntensity: 0.24,
        roughness: 0.58,
        metalness: 0.06,
      }),
      waterSource: new THREE.MeshStandardMaterial({
        color: 0x0284c7,
        emissive: 0x38bdf8,
        emissiveIntensity: 0.55,
        roughness: 0.4,
        metalness: 0.16,
      }),
      sewageSource: new THREE.MeshStandardMaterial({
        color: 0x92400e,
        emissive: 0xd97706,
        emissiveIntensity: 0.45,
        roughness: 0.48,
        metalness: 0.12,
      }),
      ipalSource: new THREE.MeshStandardMaterial({
        color: 0x059669,
        emissive: 0x10b981,
        emissiveIntensity: 0.48,
        roughness: 0.42,
        metalness: 0.14,
      }),
      waterBuilding: new THREE.MeshStandardMaterial({
        color: 0x06b6d4,
        emissive: 0x22d3ee,
        emissiveIntensity: 0.26,
        roughness: 0.56,
        metalness: 0.08,
      }),
      waterPipeRoad: new THREE.MeshStandardMaterial({
        color: 0x22d3ee,
        emissive: 0x06b6d4,
        emissiveIntensity: 0.24,
        roughness: 0.62,
        metalness: 0.06,
      }),
      waterMissing: new THREE.MeshStandardMaterial({
        color: 0xf97316,
        emissive: 0xea580c,
        emissiveIntensity: 0.34,
        roughness: 0.52,
        metalness: 0.06,
        transparent: true,
        opacity: 0.62,
        depthWrite: false,
      }),
      trafficSteps: trafficPalette.map(
        (hex, idx) =>
          new THREE.MeshStandardMaterial({
            color: hex,
            emissive: hex,
            emissiveIntensity: 0.18 + (idx / (trafficPalette.length - 1)) * 0.18,
            roughness: 0.58,
            metalness: 0.06,
          }),
      ),
      trafficTransit: new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0284c7,
        emissiveIntensity: 0.22,
        roughness: 0.52,
        metalness: 0.1,
      }),
      landValueSteps: landValuePalette.map(
        (hex, idx) =>
          new THREE.MeshStandardMaterial({
            color: hex,
            emissive: hex,
            emissiveIntensity: idx >= 3 ? 0.1 + (idx - 3) * 0.075 : 0.03,
            roughness: 0.58,
            metalness: 0.06,
          }),
      ),
      servicePolice: new THREE.MeshStandardMaterial({
        color: 0x2563eb,
        emissive: 0x3b82f6,
        emissiveIntensity: 0.52,
        roughness: 0.44,
        metalness: 0.14,
      }),
      serviceFire: new THREE.MeshStandardMaterial({
        color: 0xea580c,
        emissive: 0xf97316,
        emissiveIntensity: 0.52,
        roughness: 0.44,
        metalness: 0.14,
      }),
      serviceHospital: new THREE.MeshStandardMaterial({
        color: 0xe11d48,
        emissive: 0xf43f5e,
        emissiveIntensity: 0.52,
        roughness: 0.44,
        metalness: 0.14,
      }),
      serviceFull: new THREE.MeshStandardMaterial({
        color: 0x10b981,
        emissive: 0x34d399,
        emissiveIntensity: 0.28,
        roughness: 0.54,
        metalness: 0.08,
      }),
      servicePartial: new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        emissive: 0xfbbf24,
        emissiveIntensity: 0.22,
        roughness: 0.58,
        metalness: 0.06,
      }),
      serviceNone: new THREE.MeshStandardMaterial({
        color: 0xef4444,
        emissive: 0xdc2626,
        emissiveIntensity: 0.24,
        roughness: 0.58,
        metalness: 0.06,
      }),
      garbageSteps: garbagePalette.map(
        (hex, idx) =>
          new THREE.MeshStandardMaterial({
            color: hex,
            emissive: hex,
            emissiveIntensity: 0.16 + idx * 0.06,
            roughness: 0.56,
            metalness: 0.06,
          }),
      ),
      garbageFacility: new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        emissive: 0xd97706,
        emissiveIntensity: 0.45,
        roughness: 0.45,
        metalness: 0.12,
      }),
    };
  }

  private gridToWorldX(gx: number): number {
    return (gx + 0.5) * TILE_SIZE - HALF_WORLD;
  }

  private gridToWorldZ(gz: number): number {
    return (gz + 0.5) * TILE_SIZE - HALF_WORLD;
  }

  private worldToGrid(wx: number, wz: number): GridCoord | null {
    const gx = Math.floor((wx + HALF_WORLD) / TILE_SIZE);
    const gz = Math.floor((wz + HALF_WORLD) / TILE_SIZE);
    if (gx < 0 || gz < 0 || gx >= GRID_SIZE || gz >= GRID_SIZE) return null;
    return { x: gx, z: gz };
  }

  public markVisualsDirty(): void {
    this.dirtyVisuals = true;
    this.dirtyOverlay = true;
  }

  public rebuildCityVisuals(): void {
    this.dirtyVisuals = false;

    // Clear previous building meshes per spatial chunk cleanly (shared geometries/materials live in MaterialLibrary)
    for (let i = 0; i < this.buildingChunks.length; i++) {
      this.buildingChunks[i].group.clear();
    }
    this.hooks.craneJibs = [];
    this.hooks.turbineRotors = [];
    this.hooks.radarDishes = [];
    this.hooks.elevatorCores = [];
    this.hooks.smokePositions = [];
    this.hooks.landfillMounds = [];
    this.hooks.parkPalms = [];

    let treeIdx = 0;
    let lampIdx = 0;
    let tlIdx = 0;
    let signPoleIdx = 0;
    let signStopIdx = 0;
    let signSchoolIdx = 0;
    let signSpeedIdx = 0;
    let dirSignIdx = 0;
    let tcMarkerIdx = 0;
    this.signalHeads.length = 0;
    this.intersectionMap.clear();

    const pushRoadSign = (
      kind: 'stop' | 'school' | 'speed',
      sx: number,
      sy: number,
      sz: number,
      rotY: number,
    ) => {
      if (signPoleIdx >= MAX_ROAD_SIGNS) return;
      _pos.set(sx, sy, sz);
      _euler.set(0, rotY, 0);
      _quat.setFromEuler(_euler);
      _scale.set(1, 1, 1);
      _mat4.compose(_pos, _quat, _scale);
      this.signPoleMesh.setMatrixAt(signPoleIdx++, _mat4);
      if (kind === 'stop' && signStopIdx < MAX_ROAD_SIGNS) {
        this.signStopMesh.setMatrixAt(signStopIdx++, _mat4);
      } else if (kind === 'school' && signSchoolIdx < MAX_ROAD_SIGNS) {
        this.signSchoolMesh.setMatrixAt(signSchoolIdx++, _mat4);
      } else if (kind === 'speed' && signSpeedIdx < MAX_ROAD_SIGNS) {
        this.signSpeedMesh.setMatrixAt(signSpeedIdx++, _mat4);
      }
    };

    const pushDirectionSign = (sx: number, sy: number, sz: number, rotY: number) => {
      if (dirSignIdx >= MAX_DIR_SIGNS) return;
      _pos.set(sx, sy, sz);
      _euler.set(0, rotY, 0);
      _quat.setFromEuler(_euler);
      _scale.set(1, 1, 1);
      _mat4.compose(_pos, _quat, _scale);
      this.dirSignPoleMesh.setMatrixAt(dirSignIdx, _mat4);
      this.dirSignBoardMesh.setMatrixAt(dirSignIdx, _mat4);
      dirSignIdx++;
    };

    for (let z = 0; z < GRID_SIZE; z++) {
      for (let x = 0; x < GRID_SIZE; x++) {
        const tile = this.sim.grid[z][x];
        const wx = this.gridToWorldX(x);
        const wz = this.gridToWorldZ(z);
        const wy = tile.isRiverBed ? 0 : tile.elevation;

        // Place procedural trees on empty wooded tiles
        if (tile.type === 'empty' && tile.hasTree && treeIdx < MAX_TREES) {
          this.placeTreeInstance(treeIdx++, wx, wy, wz, x * 17 + z * 31);
          // Add a second companion tree on lush groves
          if ((x + z) % 3 === 0 && treeIdx < MAX_TREES) {
            this.placeTreeInstance(
              treeIdx++,
              wx + ((x % 2 === 0 ? 1 : -1) * 0.45),
              wy,
              wz + ((z % 2 === 0 ? -1 : 1) * 0.42),
              x * 43 + z * 19,
            );
          }
          continue;
        }

        if (tile.type === 'empty' || tile.type === 'river') continue;

        let mask = 0;
        let approachMask = 0;
        if (isDrivable(tile.type)) {
          const nb = this.sim.getRoadNeighbors(x, z);
          mask = (nb.n ? 1 : 0) | (nb.e ? 2 : 0) | (nb.s ? 4 : 0) | (nb.w ? 8 : 0);
          const nbCount = Number(nb.n) + Number(nb.e) + Number(nb.s) + Number(nb.w);
          const isStraightNS = nbCount === 2 && nb.n && nb.s;
          const isStraightEW = nbCount === 2 && nb.e && nb.w;

          if (tile.type === 'road' || tile.type === 'road_avenue') {
            approachMask = this.sim.getRoadApproachMask(x, z);
          }

          const roadDeckY = tile.type === 'bridge' ? 0.62 : wy + 0.08;
          const isInter = this.sim.isIntersectionTile(x, z);

          // Place streetlight on non-intersection road tiles (keeps intersection corners clean for APILL/signs!)
          if (!isInter && (x + z) % 2 === 0 && lampIdx < MAX_LAMPS) {
            _pos.set(wx + 0.84, roadDeckY, wz - 0.84);
            _quat.identity();
            _scale.set(1, 1, 1);
            _mat4.compose(_pos, _quat, _scale);
            this.lampPoleMesh.setMatrixAt(lampIdx, _mat4);
            this.lampBulbMesh.setMatrixAt(lampIdx, _mat4);
            lampIdx++;
          }

          // Intersection APILL Traffic Lights, STOP Signs & Directional Signboards
          if (isInter) {
            const ctrl = this.sim.getEffectiveIntersectionControl(x, z);
            if (ctrl) {
              this.intersectionMap.set(z * GRID_SIZE + x, {
                x,
                z,
                mode: ctrl,
                phaseOffset: ((x * 3 + z * 5) % 7) * 1.9,
              });

              // Interactive mode ring marker for "Atur Lalu Lintas" mode
              if (tcMarkerIdx < MAX_INTERSECTION_MARKERS) {
                _pos.set(wx, roadDeckY + 0.14, wz);
                _quat.identity();
                _scale.set(1, 1, 1);
                _mat4.compose(_pos, _quat, _scale);
                this.trafficControlMarkerMesh.setMatrixAt(tcMarkerIdx, _mat4);
                _color.setHex(
                  ctrl === 'traffic_light'
                    ? 0x22c55e
                    : ctrl === 'stop_sign'
                      ? 0xef4444
                      : 0x38bdf8,
                );
                this.trafficControlMarkerMesh.setColorAt(tcMarkerIdx, _color);
                tcMarkerIdx++;
              }

              const cornerOff = tile.type === 'road_avenue' ? 0.89 : 0.82;
              const approaches: Array<{
                present: boolean;
                cx: number;
                cz: number;
                rotY: number;
                axis: 'ns' | 'ew';
                nbType: TileData['type'] | undefined;
              }> = [
                {
                  present: nb.n,
                  cx: wx - cornerOff,
                  cz: wz - cornerOff,
                  rotY: Math.PI,
                  axis: 'ns',
                  nbType: this.sim.getTile(x, z - 1)?.type,
                },
                {
                  present: nb.s,
                  cx: wx + cornerOff,
                  cz: wz + cornerOff,
                  rotY: 0,
                  axis: 'ns',
                  nbType: this.sim.getTile(x, z + 1)?.type,
                },
                {
                  present: nb.w,
                  cx: wx - cornerOff,
                  cz: wz + cornerOff,
                  rotY: -Math.PI / 2,
                  axis: 'ew',
                  nbType: this.sim.getTile(x - 1, z)?.type,
                },
                {
                  present: nb.e,
                  cx: wx + cornerOff,
                  cz: wz - cornerOff,
                  rotY: Math.PI / 2,
                  axis: 'ew',
                  nbType: this.sim.getTile(x + 1, z)?.type,
                },
              ];

              if (ctrl === 'traffic_light') {
                for (let a = 0; a < approaches.length; a++) {
                  const ap = approaches[a];
                  if (!ap.present || tlIdx >= MAX_TRAFFIC_LIGHTS) continue;
                  _pos.set(ap.cx, roadDeckY, ap.cz);
                  _euler.set(0, ap.rotY, 0);
                  _quat.setFromEuler(_euler);
                  _scale.set(1, 1, 1);
                  _mat4.compose(_pos, _quat, _scale);
                  this.tlPoleMesh.setMatrixAt(tlIdx, _mat4);
                  this.tlHousingMesh.setMatrixAt(tlIdx, _mat4);
                  tlIdx++;
                  this.signalHeads.push({
                    x: ap.cx,
                    y: roadDeckY,
                    z: ap.cz,
                    rotY: ap.rotY,
                    tileX: x,
                    tileZ: z,
                    axis: ap.axis,
                  });
                }
              } else if (ctrl === 'stop_sign') {
                const hasMajorRoad =
                  tile.type === 'road_avenue' ||
                  approaches.some((ap) => ap.nbType === 'road_avenue' || ap.nbType === 'highway');
                for (let a = 0; a < approaches.length; a++) {
                  const ap = approaches[a];
                  if (!ap.present) continue;
                  // If minor road meets major avenue, place STOP signs on the minor road approaches; else all approaches
                  if (hasMajorRoad && ap.nbType === 'road_avenue') continue;
                  pushRoadSign('stop', ap.cx, roadDeckY, ap.cz, ap.rotY);
                }
              }

              // Green Indonesian Directional Signboard on major Avenue / Highway junctions
              const touchesHighway = approaches.some(
                (ap) => ap.nbType === 'highway' || ap.nbType === 'interchange',
              );
              if (tile.type === 'road_avenue' || touchesHighway) {
                const dirRot = !nb.n ? 0 : !nb.s ? Math.PI : !nb.w ? Math.PI / 2 : 0;
                const dxOff = !nb.w ? -0.92 : 0.92;
                const dzOff = !nb.n ? -0.92 : 0.92;
                pushDirectionSign(wx + dxOff, roadDeckY, wz + dzOff, dirRot);
              }
            }
          } else if (
            (tile.type === 'road' || tile.type === 'road_avenue') &&
            (isStraightNS || isStraightEW)
          ) {
            // Contextual Indonesian Roadside Signs along straight roads (School/Park Warning & Speed Limit)
            const adj = [
              this.sim.getTile(x + 1, z)?.type,
              this.sim.getTile(x - 1, z)?.type,
              this.sim.getTile(x, z + 1)?.type,
              this.sim.getTile(x, z - 1)?.type,
            ];
            const nearSchoolOrPark = adj.some(
              (tp) =>
                tp === 'school' ||
                tp === 'park' ||
                tp === 'plaza_fountain' ||
                tp === 'plaza_fountain_part' ||
                tp === 'aquatic_center' ||
                tp === 'library_museum',
            );
            const nearHighway = adj.some((tp) => tp === 'highway' || tp === 'interchange');

            const sideOff = tile.type === 'road_avenue' ? 0.9 : 0.82;
            const signX = isStraightNS ? wx - sideOff : wx;
            const signZ = isStraightNS ? wz : wz + sideOff;
            const signRot = isStraightNS ? Math.PI : -Math.PI / 2;

            if (nearSchoolOrPark && (x + z) % 2 === 1) {
              pushRoadSign('school', signX, roadDeckY, signZ, signRot);
            } else if (nearHighway) {
              pushDirectionSign(signX, roadDeckY, signZ, signRot);
            } else if (
              (tile.type === 'road_avenue' && (x + z) % 4 === 1) ||
              (tile.type === 'road' && (x + z) % 7 === 3)
            ) {
              pushRoadSign('speed', signX, roadDeckY, signZ, signRot);
            }
          }
        }

        const worldPos = new THREE.Vector3(wx, wy, wz);
        const model = buildTileModel(tile, mask, this.mats, this.hooks, worldPos, approachMask);
        if (model) {
          model.position.set(wx, wy, wz);
          model.userData.tileX = x;
          model.userData.tileZ = z;
          const cx = Math.min(CHUNKS_PER_SIDE - 1, Math.floor(x / CHUNK_TILES));
          const cz = Math.min(CHUNKS_PER_SIDE - 1, Math.floor(z / CHUNK_TILES));
          this.buildingChunks[cz * CHUNKS_PER_SIDE + cx].group.add(model);
        }
      }
    }

    // Populate natural outer perimeter forest groves far beyond the playable valley
    const ringTrees = 280;
    const highwayWorldZ = this.gridToWorldZ(HIGHWAY_Z);
    for (let i = 0; i < ringTrees && treeIdx < MAX_TREES; i++) {
      const angle = (i / ringTrees) * Math.PI * 2 + Math.sin(i * 13.7) * 0.25;
      const dist = HALF_WORLD + 12 + ((i * 67.3) % 140);
      const wx = Math.cos(angle) * dist;
      const wz = Math.sin(angle) * dist;
      const gx = (wx + HALF_WORLD) / TILE_SIZE - 0.5;
      const gz = (wz + HALF_WORLD) / TILE_SIZE - 0.5;
      // Keep out of river and West/East intercity highway corridors
      if (Math.abs(gx - getRiverCenterX(gz)) < 2.6) continue;
      if (Math.abs(wx) > HALF_WORLD && Math.abs(wz - highwayWorldZ) < 4.5) continue;

      const outX = Math.max(0, Math.abs(wx) - HALF_WORLD - 28);
      const outZ = Math.max(0, Math.abs(wz) - HALF_WORLD - 28);
      const outDist = Math.hypot(outX, outZ);
      const wy =
        outDist > 0
          ? Math.min(26, outDist * 0.085) *
            (0.72 +
              0.36 * Math.sin(wx * 0.028) * Math.cos(wz * 0.024) +
              0.2 * Math.sin((wx - wz) * 0.04))
          : 0.1;

      this.placeTreeInstance(treeIdx++, wx, Math.max(0.1, wy), wz, i * 29 + 7);
    }

    this.treeTrunkMesh.count = treeIdx;
    this.treeCanopyLowMesh.count = treeIdx;
    this.treeCanopyHighMesh.count = treeIdx;
    this.treeTrunkMesh.instanceMatrix.needsUpdate = true;
    this.treeCanopyLowMesh.instanceMatrix.needsUpdate = true;
    this.treeCanopyHighMesh.instanceMatrix.needsUpdate = true;
    if (this.treeCanopyLowMesh.instanceColor) this.treeCanopyLowMesh.instanceColor.needsUpdate = true;
    if (this.treeCanopyHighMesh.instanceColor) this.treeCanopyHighMesh.instanceColor.needsUpdate = true;

    this.lampPoleMesh.count = lampIdx;
    this.lampBulbMesh.count = lampIdx;
    this.lampPoleMesh.instanceMatrix.needsUpdate = true;
    this.lampBulbMesh.instanceMatrix.needsUpdate = true;

    this.tlPoleMesh.count = tlIdx;
    this.tlHousingMesh.count = tlIdx;
    this.tlPoleMesh.instanceMatrix.needsUpdate = true;
    this.tlHousingMesh.instanceMatrix.needsUpdate = true;

    this.signPoleMesh.count = signPoleIdx;
    this.signStopMesh.count = signStopIdx;
    this.signSchoolMesh.count = signSchoolIdx;
    this.signSpeedMesh.count = signSpeedIdx;
    this.dirSignPoleMesh.count = dirSignIdx;
    this.dirSignBoardMesh.count = dirSignIdx;
    this.signPoleMesh.instanceMatrix.needsUpdate = true;
    this.signStopMesh.instanceMatrix.needsUpdate = true;
    this.signSchoolMesh.instanceMatrix.needsUpdate = true;
    this.signSpeedMesh.instanceMatrix.needsUpdate = true;
    this.dirSignPoleMesh.instanceMatrix.needsUpdate = true;
    this.dirSignBoardMesh.instanceMatrix.needsUpdate = true;

    this.trafficControlMarkerMesh.count = tcMarkerIdx;
    this.trafficControlMarkerMesh.instanceMatrix.needsUpdate = true;
    if (this.trafficControlMarkerMesh.instanceColor) {
      this.trafficControlMarkerMesh.instanceColor.needsUpdate = true;
    }
    this.trafficControlMarkerMesh.visible = this.activeTool === 'traffic_control';
    this.updateTrafficSignalsAndLOD(0);

    // Populate instanced tropical palms for all Taman Kota Tropis tiles (zero per-tile palm draw calls!)
    const palmCount = Math.min(this.hooks.parkPalms.length, MAX_PARK_PALMS);
    for (let i = 0; i < palmCount; i++) {
      const p = this.hooks.parkPalms[i];
      _pos.set(p.x, p.y, p.z);
      _euler.set(0.06, p.rot, 0.04);
      _quat.setFromEuler(_euler);
      _scale.setScalar(p.scale);
      _mat4.compose(_pos, _quat, _scale);
      this.parkPalmTrunkMesh.setMatrixAt(i, _mat4);
      this.parkPalmCrownMesh.setMatrixAt(i, _mat4);
    }
    this.parkPalmTrunkMesh.count = palmCount;
    this.parkPalmCrownMesh.count = palmCount;
    this.parkPalmTrunkMesh.instanceMatrix.needsUpdate = true;
    this.parkPalmCrownMesh.instanceMatrix.needsUpdate = true;

    // Update bounding spheres on static InstancedMeshes so hardware frustum culling works accurately
    const staticInstanced: THREE.InstancedMesh[] = [
      this.treeTrunkMesh,
      this.treeCanopyLowMesh,
      this.treeCanopyHighMesh,
      this.parkPalmTrunkMesh,
      this.parkPalmCrownMesh,
      this.lampPoleMesh,
      this.lampBulbMesh,
      this.tlPoleMesh,
      this.tlHousingMesh,
      this.signPoleMesh,
      this.signStopMesh,
      this.signSchoolMesh,
      this.signSpeedMesh,
      this.dirSignPoleMesh,
      this.dirSignBoardMesh,
    ];
    for (let i = 0; i < staticInstanced.length; i++) {
      const im = staticInstanced[i];
      if (im.count > 0) {
        im.computeBoundingSphere();
        im.frustumCulled = true;
      } else {
        im.frustumCulled = false;
      }
    }

    this.syncRiverPollutionUniforms();
    this.updateOverlayMesh();
    this.updateSelectionRing();
    this.refreshTaxWarnings();
    this.updateServiceCoverageRings();
  }

  private syncRiverPollutionUniforms(): void {
    const drains = this.sim.sewageDrainCoords;
    const arr = this.waterMat.uniforms.uDrainPos.value as THREE.Vector2[];
    const count = Math.min(8, drains.length);
    for (let i = 0; i < count; i++) {
      arr[i].set(this.gridToWorldX(drains[i].x), this.gridToWorldZ(drains[i].z));
    }
    for (let i = count; i < 8; i++) {
      arr[i].set(99999, 99999);
    }
    this.waterMat.uniforms.uDrainCount.value = count;
  }

  private isUndergroundActive(): boolean {
    return (
      !this.isTitleScreen &&
      (this.undergroundMode ||
        this.activeTool === 'water_pipe' ||
        this.activeOverlay === 'water')
    );
  }

  private updateUndergroundPipesMesh(): void {
    const show = this.isUndergroundActive();
    this.pipeWaterMesh.visible = show;
    this.pipeSewageMesh.visible = show;
    this.pipeCoverageMesh.visible = show;
    if (!show) return;

    let wIdx = 0;
    let sIdx = 0;
    let cIdx = 0;
    const pipeY = -0.68;
    const pipeThick = 0.14;
    const halfTile = TILE_SIZE * 0.5;
    const offW = -0.2;
    const offS = 0.2;

    const pushSeg = (
      mesh: THREE.InstancedMesh,
      index: number,
      px: number,
      py: number,
      pz: number,
      sx: number,
      sy: number,
      sz: number,
    ): number => {
      if (index >= MAX_PIPE_SEGS) return index;
      _pos.set(px, py, pz);
      _quat.identity();
      _scale.set(sx, sy, sz);
      _mat4.compose(_pos, _quat, _scale);
      mesh.setMatrixAt(index, _mat4);
      return index + 1;
    };

    for (let z = 0; z < GRID_SIZE; z++) {
      for (let x = 0; x < GRID_SIZE; x++) {
        const tile = this.sim.grid[z][x];
        const wx = this.gridToWorldX(x);
        const wz = this.gridToWorldZ(z);

        // 2-tile translucent blue pipe coverage carpet
        if (tile.pipeCovered && cIdx < MAX_PIPE_COV) {
          _pos.set(wx, -0.05, wz);
          _quat.identity();
          _scale.set(1, 1, 1);
          _mat4.compose(_pos, _quat, _scale);
          this.pipeCoverageMesh.setMatrixAt(cIdx, _mat4);
          if (tile.watered && tile.sewageConnected) {
            _color.setHex(this.sim.stats.waterContaminated ? 0xd97706 : 0x38bdf8);
          } else {
            _color.setHex(0x94a3b8);
          }
          this.pipeCoverageMesh.setColorAt(cIdx, _color);
          cIdx++;
        }

        if (!tile.hasPipe) continue;
        const nb = this.sim.getPipeNeighbors(x, z);

        // Junction hubs for both clean water (blue) and sewage (brown)
        wIdx = pushSeg(this.pipeWaterMesh, wIdx, wx + offW, pipeY, wz + offW, pipeThick * 1.45, pipeThick * 1.35, pipeThick * 1.45);
        sIdx = pushSeg(this.pipeSewageMesh, sIdx, wx + offS, pipeY, wz + offS, pipeThick * 1.45, pipeThick * 1.35, pipeThick * 1.45);

        // Auto-connecting arms to N/S/E/W neighbors (cleanly meet at tile edges!)
        if (nb.e) {
          const lenW = halfTile - offW + 0.04;
          wIdx = pushSeg(this.pipeWaterMesh, wIdx, wx + offW + lenW * 0.5, pipeY, wz + offW, lenW, pipeThick, pipeThick);
          const lenS = halfTile - offS + 0.04;
          sIdx = pushSeg(this.pipeSewageMesh, sIdx, wx + offS + lenS * 0.5, pipeY, wz + offS, lenS, pipeThick, pipeThick);
        }
        if (nb.w) {
          const lenW = halfTile + offW + 0.04;
          wIdx = pushSeg(this.pipeWaterMesh, wIdx, wx + offW - lenW * 0.5, pipeY, wz + offW, lenW, pipeThick, pipeThick);
          const lenS = halfTile + offS + 0.04;
          sIdx = pushSeg(this.pipeSewageMesh, sIdx, wx + offS - lenS * 0.5, pipeY, wz + offS, lenS, pipeThick, pipeThick);
        }
        if (nb.s) {
          const lenW = halfTile - offW + 0.04;
          wIdx = pushSeg(this.pipeWaterMesh, wIdx, wx + offW, pipeY, wz + offW + lenW * 0.5, pipeThick, pipeThick, lenW);
          const lenS = halfTile - offS + 0.04;
          sIdx = pushSeg(this.pipeSewageMesh, sIdx, wx + offS, pipeY, wz + offS + lenS * 0.5, pipeThick, pipeThick, lenS);
        }
        if (nb.n) {
          const lenW = halfTile + offW + 0.04;
          wIdx = pushSeg(this.pipeWaterMesh, wIdx, wx + offW, pipeY, wz + offW - lenW * 0.5, pipeThick, pipeThick, lenW);
          const lenS = halfTile + offS + 0.04;
          sIdx = pushSeg(this.pipeSewageMesh, sIdx, wx + offS, pipeY, wz + offS - lenS * 0.5, pipeThick, pipeThick, lenS);
        }

        // If isolated single pipe tile, render short stub so player immediately sees both lines
        if (!nb.n && !nb.s && !nb.e && !nb.w) {
          wIdx = pushSeg(this.pipeWaterMesh, wIdx, wx + offW, pipeY, wz + offW, 0.72, pipeThick, pipeThick);
          sIdx = pushSeg(this.pipeSewageMesh, sIdx, wx + offS, pipeY, wz + offS, 0.72, pipeThick, pipeThick);
        }
      }
    }

    this.pipeWaterMesh.count = wIdx;
    this.pipeSewageMesh.count = sIdx;
    this.pipeCoverageMesh.count = cIdx;
    this.pipeWaterMesh.instanceMatrix.needsUpdate = true;
    this.pipeSewageMesh.instanceMatrix.needsUpdate = true;
    this.pipeCoverageMesh.instanceMatrix.needsUpdate = true;
    if (this.pipeCoverageMesh.instanceColor) this.pipeCoverageMesh.instanceColor.needsUpdate = true;
  }

  private placeTreeInstance(idx: number, wx: number, wy: number, wz: number, seed: number): void {
    const r1 = Math.abs(Math.sin(seed * 12.9898) * 43758.5453) % 1;
    const r2 = Math.abs(Math.sin(seed * 78.233) * 19283.123) % 1;
    const sc = 0.85 + r1 * 0.34; // ±15% scale variation
    const jx = (r1 - 0.5) * 0.42;
    const jz = (r2 - 0.5) * 0.42;

    _pos.set(wx + jx, wy, wz + jz);
    _euler.set(0, r2 * Math.PI * 2, 0);
    _quat.setFromEuler(_euler);
    _scale.set(sc, sc * (0.92 + r2 * 0.25), sc);
    _mat4.compose(_pos, _quat, _scale);

    this.treeTrunkMesh.setMatrixAt(idx, _mat4);
    this.treeCanopyLowMesh.setMatrixAt(idx, _mat4);
    this.treeCanopyHighMesh.setMatrixAt(idx, _mat4);

    // Rich botanical green tint variation
    _color.setHSL(0.31 + (r1 - 0.5) * 0.05, 0.44 + r2 * 0.14, 0.25 + r1 * 0.09);
    this.treeCanopyLowMesh.setColorAt(idx, _color);
    _color.offsetHSL(0.015, 0.05, 0.06);
    this.treeCanopyHighMesh.setColorAt(idx, _color);
  }

  private isTransitBuilding(type: TileData['type']): boolean {
    return (
      type === 'bus_depot' ||
      type === 'metro_entrance' ||
      type === 'train_station' ||
      type === 'cargo_center' ||
      type === 'harbor' ||
      type === 'cargo_harbor' ||
      type === 'airport' ||
      type === 'space_elevator'
    );
  }

  private getInfoViewMaterialForTile(tile: TileData): THREE.Material | null {
    const under = this.isUndergroundActive();

    if (under) {
      if (isWaterSource(tile.type)) return this.infoMats.waterSource;
      if (tile.type === 'sewage_drain') return this.infoMats.sewageSource;
      if (tile.type === 'sewage_treatment' || tile.type === 'sewage_treatment_part') {
        return this.infoMats.ipalSource;
      }
      if (this.activeOverlay === 'water' && tile.waterWarning) {
        return this.infoMats.waterMissing;
      }
      return this.infoMats.buildingUnderground;
    }

    if (this.activeOverlay === 'none') return null;

    const road = isDrivable(tile.type);

    if (this.activeOverlay === 'power') {
      if (isPowerSource(tile.type)) return this.infoMats.powerSource;
      if (road) return tile.powered ? this.infoMats.powerRoad : this.infoMats.neutralRoad;
      return tile.powered ? this.infoMats.powerBuilding : this.infoMats.powerMissing;
    }

    if (this.activeOverlay === 'traffic') {
      if (road) {
        const steps = this.infoMats.trafficSteps;
        const idx = Math.min(steps.length - 1, Math.max(0, Math.floor((tile.traffic / 100) * steps.length)));
        return steps[idx];
      }
      if (this.isTransitBuilding(tile.type)) {
        return this.infoMats.trafficTransit;
      }
      return this.infoMats.neutralBuilding;
    }

    if (this.activeOverlay === 'services') {
      if (tile.type === 'police') return this.infoMats.servicePolice;
      if (tile.type === 'fire') return this.infoMats.serviceFire;
      if (tile.type === 'hospital') return this.infoMats.serviceHospital;
      if (road) {
        const score =
          Number(tile.hasPoliceAccess) + Number(tile.hasFireAccess) + Number(tile.hasHospitalAccess);
        return score >= 3
          ? this.infoMats.serviceFull
          : score >= 1
            ? this.infoMats.servicePartial
            : this.infoMats.neutralRoad;
      }
      const score =
        Number(tile.hasPoliceAccess) + Number(tile.hasFireAccess) + Number(tile.hasHospitalAccess);
      return score >= 3
        ? this.infoMats.serviceFull
        : score >= 1
          ? this.infoMats.servicePartial
          : this.infoMats.serviceNone;
    }

    if (this.activeOverlay === 'garbage') {
      if (
        isGarbageFacility(tile.type) ||
        tile.type === 'landfill_part' ||
        tile.type === 'recycling_center_part' ||
        tile.type === 'waste_to_energy_part'
      ) {
        return this.infoMats.garbageFacility;
      }
      if (road) return this.infoMats.neutralRoad;
      if (isZoneTile(tile.type) && tile.constructionProgress >= 1) {
        const gSteps = this.infoMats.garbageSteps;
        const gIdx =
          tile.garbage > 80
            ? gSteps.length - 1
            : Math.min(gSteps.length - 1, Math.max(0, Math.floor((tile.garbage / 100) * gSteps.length)));
        return gSteps[gIdx];
      }
      return this.infoMats.neutralBuilding;
    }

    // landValue: bright green gradient across buildings, parks, and roads
    const lvSteps = this.infoMats.landValueSteps;
    const lvIdx = Math.min(lvSteps.length - 1, Math.max(0, Math.floor((tile.landValue / 100) * lvSteps.length)));
    return lvSteps[lvIdx];
  }

  private applyInfoViewMaterials(): void {
    const under = this.isUndergroundActive();
    const active = this.activeOverlay !== 'none' || under;

    // Cities: Skylines-style Underground View: semi-transparent glass terrain & buildings
    this.terrainMesh.material = under
      ? this.infoMats.terrainUnderground
      : active
        ? this.infoMats.terrainInfo
        : this.terrainNormalMat;

    // Hide trees cleanly during Underground Mode so pipes shine clearly underneath
    this.treeTrunkMesh.visible = !under;
    this.treeCanopyLowMesh.visible = !under;
    this.treeCanopyHighMesh.visible = !under;
    this.parkPalmTrunkMesh.visible = !under;
    this.parkPalmCrownMesh.visible = !under;
    this.treeCanopyLowMesh.material = active ? this.infoMats.treeMuted : this.treeNormalCanopyMat;
    this.treeCanopyHighMesh.material = active ? this.infoMats.treeMuted : this.treeNormalCanopyMat;

    const extRoadMat = under
      ? this.infoMats.buildingUnderground
      : !active
        ? this.mats.highwayMat
        : this.activeOverlay === 'traffic'
          ? this.infoMats.trafficSteps[0]
          : this.infoMats.neutralRoad;
    this.extHighwayWest.material = extRoadMat;
    this.extHighwayEast.material = extRoadMat;

    // Visually recolor every 3D building and road mesh across all spatial chunks
    for (let c = 0; c < this.buildingChunks.length; c++) {
      const children = this.buildingChunks[c].group.children;
      for (let i = 0; i < children.length; i++) {
        const group = children[i];
        const tx = group.userData.tileX as number | undefined;
        const tz = group.userData.tileZ as number | undefined;
        const tile = tx !== undefined && tz !== undefined ? this.sim.getTile(tx, tz) : null;
        const targetMat = active && tile ? this.getInfoViewMaterialForTile(tile) : null;

        group.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            const mesh = obj as THREE.Mesh;
            if (mesh.userData.origMat === undefined) {
              mesh.userData.origMat = mesh.material;
            }
            mesh.material = targetMat ?? (mesh.userData.origMat as THREE.Material | THREE.Material[]);
          }
        });
      }
    }
  }

  private updateOverlayMesh(): void {
    this.dirtyOverlay = false;
    this.applyInfoViewMaterials();
    this.updateUndergroundPipesMesh();

    // Water Info View uses 3D underground pipes + translucent 2-tile pipe coverage carpet instead of opaque tile heat
    if (this.activeOverlay === 'none' || this.activeOverlay === 'water') {
      this.overlayMesh.visible = false;
      this.updateServiceCoverageRings();
      return;
    }

    this.overlayMesh.visible = true;
    let idx = 0;

    for (let z = 0; z < GRID_SIZE; z++) {
      for (let x = 0; x < GRID_SIZE; x++) {
        const tile = this.sim.grid[z][x];
        if (tile.isRiverBed && tile.type !== 'bridge') continue;

        let show = true;
        if (this.activeOverlay === 'power') {
          if (tile.powered) {
            _color.setHex(isPowerSource(tile.type) ? 0x1d4ed8 : 0x3b82f6);
          } else if (tile.type !== 'empty') {
            _color.setHex(0xef4444);
          } else {
            show = false;
          }
        } else if (this.activeOverlay === 'traffic') {
          if (!isDrivable(tile.type)) {
            show = false;
          } else {
            const t = Math.min(1, tile.traffic / 100);
            if (t < 0.5) {
              _colorA.setHex(0x22c55e);
              _colorB.setHex(0xfacc15);
              _color.lerpColors(_colorA, _colorB, t * 2);
            } else {
              _colorA.setHex(0xfacc15);
              _colorB.setHex(0xdc2626);
              _color.lerpColors(_colorA, _colorB, (t - 0.5) * 2);
            }
          }
        } else if (this.activeOverlay === 'landValue') {
          const v = Math.min(1, Math.max(0, tile.landValue / 100));
          if (v < 0.5) {
            _colorA.setHex(0xd9e5dc);
            _colorB.setHex(0x4ade80);
            _color.lerpColors(_colorA, _colorB, v * 2);
          } else {
            _colorA.setHex(0x4ade80);
            _colorB.setHex(0x00e676);
            _color.lerpColors(_colorA, _colorB, (v - 0.5) * 2);
          }
        } else if (this.activeOverlay === 'services') {
          const score =
            Number(tile.hasPoliceAccess) +
            Number(tile.hasFireAccess) +
            Number(tile.hasHospitalAccess);
          if (tile.type === 'police') {
            _color.setHex(0x3b82f6);
          } else if (tile.type === 'fire') {
            _color.setHex(0xf97316);
          } else if (tile.type === 'hospital') {
            _color.setHex(0xf43f5e);
          } else if (score >= 3) {
            _color.setHex(0x10b981);
          } else if (score >= 1) {
            _color.setHex(0xf59e0b);
          } else if (tile.type !== 'empty') {
            _color.setHex(0xef4444);
          } else {
            show = false;
          }
        } else if (this.activeOverlay === 'garbage') {
          if (
            isGarbageFacility(tile.type) ||
            tile.type === 'landfill_part' ||
            tile.type === 'recycling_center_part' ||
            tile.type === 'waste_to_energy_part'
          ) {
            _color.setHex(0xf59e0b);
          } else if (isZoneTile(tile.type) && tile.constructionProgress >= 1) {
            const g = Math.min(1, Math.max(0, tile.garbage / 100));
            if (g < 0.5) {
              _colorA.setHex(0x22c55e);
              _colorB.setHex(0xfacc15);
              _color.lerpColors(_colorA, _colorB, g * 2);
            } else {
              _colorA.setHex(0xfacc15);
              _colorB.setHex(0xdc2626);
              _color.lerpColors(_colorA, _colorB, (g - 0.5) * 2);
            }
          } else {
            show = false;
          }
        }

        if (!show) continue;

        const wx = this.gridToWorldX(x);
        const wz = this.gridToWorldZ(z);
        const wy = tile.type === 'bridge' ? 0.68 : tile.elevation + 0.14;
        _pos.set(wx, wy, wz);
        _quat.identity();
        _scale.set(1, 1, 1);
        _mat4.compose(_pos, _quat, _scale);
        this.overlayMesh.setMatrixAt(idx, _mat4);
        this.overlayMesh.setColorAt(idx, _color);
        idx++;
      }
    }

    this.overlayMesh.count = idx;
    this.overlayMesh.instanceMatrix.needsUpdate = true;
    if (this.overlayMesh.instanceColor) this.overlayMesh.instanceColor.needsUpdate = true;
    this.updateServiceCoverageRings();
  }

  private initVehicles(): void {
    // Authentic Indonesian urban vehicle palette (MPVs, Angkot cyan, logistics yellow/orange/green trucks, Trans-Kota blue buses)
    const sedanPalette = [
      0xf8fafc, // pearl white MPV
      0xdbe2ea, // metallic silver MPV
      0x1e293b, // glossy black SUV
      0x0284c7, // Bluebird / Angkot blue
      0x06b6d4, // Angkot turquoise
      0xdc2626, // crimson hatchback
      0x475569, // dark grey MPV
    ];
    const truckPalette = [
      0xf59e0b, // iconic yellow Indonesian engkel truck
      0xf97316, // logistics orange truck
      0x16a34a, // green cargo truck
      0x0284c7, // blue freight truck
    ];
    this.vehicles = [];
    for (let i = 0; i < MAX_VEHICLES; i++) {
      const kind: VehicleAgent['kind'] =
        i % 9 === 0 ? 'donut' : i % 6 === 0 ? 'bus' : i % 4 === 0 ? 'truck' : 'sedan';
      const colorHex =
        kind === 'donut'
          ? 0xf8fafc // Crisp white Donut Van!
          : kind === 'bus'
            ? 0x1d4ed8 // Trans-Kota Blue Bus!
            : kind === 'truck'
              ? truckPalette[i % truckPalette.length]
              : sedanPalette[i % sedanPalette.length];
      this.vehicles.push({
        active: false,
        fromX: 0,
        fromZ: 15,
        toX: 1,
        toZ: 15,
        prevX: -1,
        prevZ: 15,
        t: Math.random(),
        speed: kind === 'bus' ? 1.42 : kind === 'truck' ? 1.32 + Math.random() * 0.42 : 1.55 + Math.random() * 0.9,
        curSpeedFactor: 1.0,
        kind,
        color: new THREE.Color(colorHex),
        commuter: false,
        path: [],
        pathIndex: 0,
        stopWait: 0,
      });
    }

    // Pre-seed initial Residential -> Commercial/Industrial commuter trips across the city
    const resTiles = this.sim.getBuiltResidentialTiles();
    for (let i = 0; i < resTiles.length; i++) {
      this.spawnResidentialCommuter(resTiles[i], true);
      if (resTiles[i].level >= 2) {
        this.spawnResidentialCommuter(resTiles[i], true);
      }
    }
  }

  private spawnResidentialCommuter(resTile: TileData, staggerAlongPath = false): boolean {
    let route: { path: GridCoord[]; destType: 'commercial' | 'industrial' } | null = null;
    // During Stadion Kota "Hari Pertandingan", ~42% of trips surge directly toward the Stadium!
    if (this.sim.stats.matchDayActive && Math.random() < 0.42) {
      const matchPath = this.sim.findStadiumMatchRoute(resTile.x, resTile.z);
      if (matchPath && matchPath.length >= 2) {
        route = { path: matchPath, destType: 'commercial' };
      }
    }
    if (!route) {
      route = this.sim.findCommuterRoute(resTile.x, resTile.z);
    }
    if (!route || route.path.length < 2) return false;

    // Find an inactive vehicle slot (prefer commuter slots 14..MAX_VEHICLES-1 so highway traffic stays alive)
    let slot: VehicleAgent | null = null;
    for (let i = 14; i < this.vehicles.length; i++) {
      if (!this.vehicles[i].active) {
        slot = this.vehicles[i];
        break;
      }
    }
    if (!slot) return false;

    const startIdx =
      staggerAlongPath && route.path.length > 2
        ? Math.floor(Math.random() * (route.path.length - 1))
        : 0;
    const from = route.path[startIdx];
    const to = route.path[startIdx + 1];

    slot.active = true;
    slot.commuter = true;
    slot.path = route.path;
    slot.pathIndex = startIdx;
    slot.fromX = from.x;
    slot.fromZ = from.z;
    slot.toX = to.x;
    slot.toZ = to.z;
    slot.prevX = startIdx > 0 ? route.path[startIdx - 1].x : -1;
    slot.prevZ = startIdx > 0 ? route.path[startIdx - 1].z : -1;
    slot.t = staggerAlongPath ? Math.random() : 0.05;
    slot.curSpeedFactor = 1.0;
    slot.stopWait = 0;

    // Match vehicle type subtly to destination (industrial has more logistics trucks, commercial has MPVs/angkot/donut)
    if (route.destType === 'industrial' && Math.random() < 0.45) {
      slot.kind = 'truck';
    } else if (route.destType === 'commercial' && Math.random() < 0.1) {
      slot.kind = 'donut';
    } else {
      slot.kind = Math.random() < 0.14 ? 'bus' : 'sedan';
    }
    return true;
  }

  private initCitizens(): void {
    const shirtPalette = [0x38bdf8, 0xf43f5e, 0xf59e0b, 0x22c55e, 0xa855f7, 0xe2e8f0];
    this.citizens = [];
    for (let i = 0; i < MAX_CITIZENS; i++) {
      this.citizens.push({
        active: false,
        fromX: 9,
        fromZ: 15,
        toX: 10,
        toZ: 15,
        prevX: -1,
        prevZ: -1,
        t: Math.random(),
        speed: 0.42 + Math.random() * 0.28,
        side: i % 2 === 0 ? 1 : -1,
        shirtColor: new THREE.Color(shirtPalette[i % shirtPalette.length]),
        phase: Math.random() * Math.PI * 2,
      });
    }
  }

  /** Build animated Commercial Jetliner, Passenger Ferry & Cargo Container Ship */
  private initAmbientTransitActors(): void {
    // 1. Sleek Full HD Commercial Jetliner (flies overhead when Airport is built)
    this.airplaneGroup = new THREE.Group();
    const fuselage = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.16, 2.2, 12),
      this.mats.hospitalWhite,
    );
    fuselage.rotation.x = Math.PI / 2;
    this.airplaneGroup.add(fuselage);
    const wings = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.06, 0.46), this.mats.brushedSteel);
    wings.position.set(0, -0.02, 0.08);
    this.airplaneGroup.add(wings);
    const tailFin = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.52, 0.36), this.mats.transitBlue);
    tailFin.position.set(0, 0.28, -0.92);
    this.airplaneGroup.add(tailFin);
    const tailPlane = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.04, 0.22), this.mats.brushedSteel);
    tailPlane.position.set(0, 0.08, -0.92);
    this.airplaneGroup.add(tailPlane);
    this.airplaneGroup.visible = false;
    this.scene.add(this.airplaneGroup);

    // 2. River Passenger Ferry (cruises Nusantara River when Harbor is built)
    this.ferryGroup = new THREE.Group();
    const fHull = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.22, 1.55), this.mats.transitBlue);
    fHull.position.y = 0.08;
    const fDeck = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.22, 1.1), this.mats.hospitalWhite);
    fDeck.position.set(0, 0.26, -0.04);
    const fBridge = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.16, 0.4), this.mats.glassCurvedTeal);
    fBridge.position.set(0, 0.42, 0.22);
    this.ferryGroup.add(fHull, fDeck, fBridge);
    this.ferryGroup.visible = false;
    this.scene.add(this.ferryGroup);

    // 3. River Container Cargo Ship (cruises river when Cargo Harbor is built)
    this.cargoShipGroup = new THREE.Group();
    const cHull = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.28, 2.3), this.mats.craneRed);
    cHull.position.y = 0.1;
    const cBridge = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.48, 0.44), this.mats.hospitalWhite);
    cBridge.position.set(0, 0.44, -0.78);
    this.cargoShipGroup.add(cHull, cBridge);
    const cPos = [
      [-0.18, 0.34, 0.56],
      [0.18, 0.34, 0.56],
      [-0.18, 0.34, 0.0],
      [0.18, 0.34, 0.0],
      [0.0, 0.54, 0.26],
    ];
    cPos.forEach(([cx, cy, cz], idx) => {
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.2, 0.5),
        this.mats.containerMats[idx % this.mats.containerMats.length],
      );
      box.position.set(cx, cy, cz);
      this.cargoShipGroup.add(box);
    });
    this.cargoShipGroup.visible = false;
    this.scene.add(this.cargoShipGroup);
  }

  private updateAmbientTransitActors(dt: number): void {
    const rate = this.simSpeed === 0 && !this.isTitleScreen ? 0 : Math.max(0.5, this.simSpeed);

    // Overhead Airplane when Airport exists
    const hasAirport = this.sim.countTileType('airport') > 0;
    this.airplaneGroup.visible = hasAirport;
    if (hasAirport) {
      this.airplaneAngle += dt * 0.2 * rate;
      const rad = 42;
      const ax = Math.cos(this.airplaneAngle) * rad;
      const az = Math.sin(this.airplaneAngle) * rad;
      this.airplaneGroup.position.set(ax, 15.5 + Math.sin(this.airplaneAngle * 2) * 0.8, az);
      this.airplaneGroup.rotation.set(0, -this.airplaneAngle, 0.18);
    }

    // River Ferry when Harbor exists
    const hasHarbor = this.sim.countTileType('harbor') > 0;
    this.ferryGroup.visible = hasHarbor;
    if (hasHarbor) {
      this.ferryZ += dt * 2.1 * rate;
      if (this.ferryZ > HALF_WORLD + 18) this.ferryZ = -HALF_WORLD - 18;
      const gz = (this.ferryZ + HALF_WORLD) / TILE_SIZE - 0.5;
      const wx = (getRiverCenterX(gz) + 0.5) * TILE_SIZE - HALF_WORLD - 0.55;
      const nextWx = (getRiverCenterX(gz + 0.5) + 0.5) * TILE_SIZE - HALF_WORLD - 0.55;
      this.ferryGroup.position.set(wx, -0.18, this.ferryZ);
      this.ferryGroup.rotation.y = Math.atan2(nextWx - wx, TILE_SIZE * 0.5);
    }

    // River Cargo Ship when Cargo Harbor exists
    const hasCargoHarbor = this.sim.countTileType('cargo_harbor') > 0;
    this.cargoShipGroup.visible = hasCargoHarbor;
    if (hasCargoHarbor) {
      this.cargoShipZ -= dt * 1.45 * rate;
      if (this.cargoShipZ < -HALF_WORLD - 18) this.cargoShipZ = HALF_WORLD + 18;
      const gz = (this.cargoShipZ + HALF_WORLD) / TILE_SIZE - 0.5;
      const wx = (getRiverCenterX(gz) + 0.5) * TILE_SIZE - HALF_WORLD + 0.65;
      const prevWx = (getRiverCenterX(gz - 0.5) + 0.5) * TILE_SIZE - HALF_WORLD + 0.65;
      this.cargoShipGroup.position.set(wx, -0.18, this.cargoShipZ);
      this.cargoShipGroup.rotation.y = Math.atan2(prevWx - wx, -TILE_SIZE * 0.5);
    }
  }

  private updateCitizens(dt: number): void {
    // Distance LOD: skip CPU sidewalk simulation & GPU matrix upload when zoomed far out
    if (!this.citizenHeadMesh.visible) return;
    const isWalkable = (t: TileData | null | undefined) =>
      t?.type === 'road' || t?.type === 'road_avenue';
    const roadTiles = this.sim.getDrivableTiles().filter((t) => isWalkable(t));
    const targetCount = Math.min(MAX_CITIZENS, Math.floor(roadTiles.length * 1.1));
    const stepDt = dt * (this.simSpeed === 0 && !this.isTitleScreen ? 0 : Math.max(0.6, this.simSpeed));
    let rendered = 0;

    for (let i = 0; i < MAX_CITIZENS; i++) {
      const c = this.citizens[i];
      if (i >= targetCount || roadTiles.length === 0) {
        c.active = false;
        continue;
      }

      const curTile = this.sim.getTile(c.fromX, c.fromZ);
      const nextTile = this.sim.getTile(c.toX, c.toZ);
      if (!c.active || !isWalkable(curTile) || !isWalkable(nextTile)) {
        const start = roadTiles[Math.floor(Math.random() * roadTiles.length)];
        const nb = this.pickNextRoadTile(start.x, start.z, -1, -1);
        if (!nb || !isWalkable(this.sim.getTile(nb.x, nb.z))) {
          c.active = false;
          continue;
        }
        c.active = true;
        c.fromX = start.x;
        c.fromZ = start.z;
        c.toX = nb.x;
        c.toZ = nb.z;
        c.prevX = -1;
        c.prevZ = -1;
        c.t = Math.random();
      }

      c.t += stepDt * c.speed;
      if (c.t >= 1) {
        c.t -= 1;
        c.prevX = c.fromX;
        c.prevZ = c.fromZ;
        c.fromX = c.toX;
        c.fromZ = c.toZ;
        const next = this.pickNextRoadTile(c.fromX, c.fromZ, c.prevX, c.prevZ);
        if (next && isWalkable(this.sim.getTile(next.x, next.z))) {
          c.toX = next.x;
          c.toZ = next.z;
        } else {
          c.toX = c.prevX;
          c.toZ = c.prevZ;
          c.prevX = -1;
          c.prevZ = -1;
        }
      }

      const fx = this.gridToWorldX(c.fromX);
      const fz = this.gridToWorldZ(c.fromZ);
      const tx = this.gridToWorldX(c.toX);
      const tz = this.gridToWorldZ(c.toZ);
      const dx = tx - fx;
      const dz = tz - fz;
      const len = Math.hypot(dx, dz) || 1;
      const rightX = -dz / len;
      const rightZ = dx / len;
      const tFrom = this.sim.getTile(c.fromX, c.fromZ);
      const tTo = this.sim.getTile(c.toX, c.toZ);
      const sidewalkOffset = (tFrom?.type === 'road_avenue' ? 0.87 : 0.78) * c.side;
      const baseY = THREE.MathUtils.lerp(
        (tFrom?.elevation ?? 0) + 0.09,
        (tTo?.elevation ?? 0) + 0.09,
        c.t,
      );
      const bob = Math.abs(Math.sin(this.elapsedTime * 7.5 + c.phase)) * 0.035;

      _pos.set(
        THREE.MathUtils.lerp(fx, tx, c.t) + rightX * sidewalkOffset,
        baseY + bob,
        THREE.MathUtils.lerp(fz, tz, c.t) + rightZ * sidewalkOffset,
      );
      _euler.set(0, Math.atan2(dx, dz), 0);
      _quat.setFromEuler(_euler);
      _scale.set(1, 1, 1);
      _mat4.compose(_pos, _quat, _scale);

      this.citizenHeadMesh.setMatrixAt(rendered, _mat4);
      this.citizenTorsoMesh.setMatrixAt(rendered, _mat4);
      this.citizenLegsMesh.setMatrixAt(rendered, _mat4);
      this.citizenTorsoMesh.setColorAt(rendered, c.shirtColor);
      rendered++;
    }

    this.citizenHeadMesh.count = rendered;
    this.citizenTorsoMesh.count = rendered;
    this.citizenLegsMesh.count = rendered;
    this.citizenHeadMesh.instanceMatrix.needsUpdate = true;
    this.citizenTorsoMesh.instanceMatrix.needsUpdate = true;
    this.citizenLegsMesh.instanceMatrix.needsUpdate = true;
    if (this.citizenTorsoMesh.instanceColor) this.citizenTorsoMesh.instanceColor.needsUpdate = true;
  }

  private getRoadCongestionFactor(tile: TileData | null, vehicleCount: number): number {
    if (!tile || vehicleCount <= 1) return 1.0;
    if (tile.type === 'highway' || tile.type === 'interchange' || (tile.type === 'bridge' && tile.level === 3)) {
      if (vehicleCount <= 2) return 0.92;
      if (vehicleCount === 3) return 0.72;
      if (vehicleCount === 4) return 0.48;
      return 0.25;
    }
    if (tile.type === 'road_avenue' || (tile.type === 'bridge' && tile.level === 2)) {
      if (vehicleCount === 2) return 0.76;
      if (vehicleCount === 3) return 0.48;
      if (vehicleCount === 4) return 0.26;
      return 0.16;
    }
    // Standard 2-lane road: noticeably slows down at 2 cars, crawls in a traffic jam at 3+ cars
    if (vehicleCount === 2) return 0.52;
    if (vehicleCount === 3) return 0.24;
    if (vehicleCount === 4) return 0.15;
    return 0.11;
  }

  /** Instant O(1) lookup for live APILL Red/Yellow/Green phase at intersection (tileX, tileZ) */
  private getIntersectionSignalColor(
    tileX: number,
    tileZ: number,
    axis: 'ns' | 'ew',
  ): 'green' | 'yellow' | 'red' {
    const meta = this.intersectionMap.get(tileZ * GRID_SIZE + tileX);
    if (!meta || meta.mode !== 'traffic_light') return 'green';
    const cycle = 14.0;
    const p = (this.trafficClock + meta.phaseOffset) % cycle;
    if (axis === 'ns') {
      if (p < 5.5) return 'green';
      if (p < 7.0) return 'yellow';
      return 'red';
    }
    if (p < 7.0) return 'red';
    if (p < 12.5) return 'green';
    return 'yellow';
  }

  /** Advance APILL Red/Yellow/Green light lenses and enforce Android Distance LOD for small roadside details */
  private updateTrafficSignalsAndLOD(stepDt: number): void {
    this.trafficClock += stepDt;

    const under = this.isUndergroundActive();
    const showCitizens = !under && this.camDistance <= 56;
    const showSmallSigns = !under && this.camDistance <= 64;
    const showStreetLamps = !under && this.camDistance <= 92;
    const showMajorSignals = !under && this.camDistance <= 105;
    const showSmoke = !under && this.camDistance <= 115;

    this.citizenHeadMesh.visible = showCitizens;
    this.citizenTorsoMesh.visible = showCitizens;
    this.citizenLegsMesh.visible = showCitizens;

    this.signPoleMesh.visible = showSmallSigns;
    this.signStopMesh.visible = showSmallSigns;
    this.signSchoolMesh.visible = showSmallSigns;
    this.signSpeedMesh.visible = showSmallSigns;

    this.lampPoleMesh.visible = showStreetLamps;
    this.lampBulbMesh.visible = showStreetLamps;
    this.smokeMesh.visible = showSmoke;

    this.dirSignPoleMesh.visible = showMajorSignals;
    this.dirSignBoardMesh.visible = showMajorSignals;
    this.tlPoleMesh.visible = showMajorSignals;
    this.tlHousingMesh.visible = showMajorSignals;
    this.tlRedMesh.visible = showMajorSignals;
    this.tlYellowMesh.visible = showMajorSignals;
    this.tlGreenMesh.visible = showMajorSignals;
    this.trafficControlMarkerMesh.visible = !under && this.activeTool === 'traffic_control';

    if (!showMajorSignals || this.signalHeads.length === 0) {
      return;
    }

    let rIdx = 0;
    let yIdx = 0;
    let gIdx = 0;
    for (let i = 0; i < this.signalHeads.length; i++) {
      const sh = this.signalHeads[i];
      const state = this.getIntersectionSignalColor(sh.tileX, sh.tileZ, sh.axis);
      _pos.set(sh.x, sh.y, sh.z);
      _euler.set(0, sh.rotY, 0);
      _quat.setFromEuler(_euler);
      _scale.set(1, 1, 1);
      _mat4.compose(_pos, _quat, _scale);
      if (state === 'red') {
        this.tlRedMesh.setMatrixAt(rIdx++, _mat4);
      } else if (state === 'yellow') {
        this.tlYellowMesh.setMatrixAt(yIdx++, _mat4);
      } else {
        this.tlGreenMesh.setMatrixAt(gIdx++, _mat4);
      }
    }

    this.tlRedMesh.count = rIdx;
    this.tlYellowMesh.count = yIdx;
    this.tlGreenMesh.count = gIdx;
    this.tlRedMesh.instanceMatrix.needsUpdate = true;
    this.tlYellowMesh.instanceMatrix.needsUpdate = true;
    this.tlGreenMesh.instanceMatrix.needsUpdate = true;
  }

  /**
   * Computes realistic stopping & queuing limit (0..1) when approaching an APILL traffic light
   * or STOP sign intersection, returning { mustStop, maxT } so cars & trucks halt cleanly behind the white stop line!
   */
  private evaluateIntersectionStop(
    fromX: number,
    fromZ: number,
    toX: number,
    toZ: number,
    t: number,
    curTile: TileData,
    nextTile: TileData,
    stopWait: number,
    stepDt: number,
  ): { hold: boolean; maxT: number; nextStopWait: number } {
    const meta = this.intersectionMap.get(toZ * GRID_SIZE + toX);
    if (!meta || meta.mode === 'priority') {
      return { hold: false, maxT: 1.0, nextStopWait: 0 };
    }

    const stopLineT = 0.43; // Right behind the white stop line before zebra crossing!
    // Already past the stop line -> clear intersection smoothly without freezing in Yellow Box Junction
    if (t >= 0.48) {
      return { hold: false, maxT: 1.0, nextStopWait: stopWait };
    }

    if (meta.mode === 'traffic_light') {
      const movingNS = Math.abs(toZ - fromZ) > Math.abs(toX - fromX);
      const signal = this.getIntersectionSignalColor(toX, toZ, movingNS ? 'ns' : 'ew');
      if (signal === 'red' || (signal === 'yellow' && t < 0.34)) {
        return { hold: t >= stopLineT - 0.02, maxT: stopLineT, nextStopWait: stopWait + stepDt };
      }
      return { hold: false, maxT: 1.0, nextStopWait: 0 };
    }

    // STOP Sign: minor road entering major Avenue stops, or equal-tier all-way STOP pauses briefly
    const curIsMinor = curTile.type === 'road' && nextTile.type === 'road_avenue';
    const equalTier = curTile.type === nextTile.type;
    if (!curIsMinor && !equalTier) {
      return { hold: false, maxT: 1.0, nextStopWait: 0 };
    }

    if (t >= stopLineT - 0.05) {
      if (stopWait < 0.65) {
        return { hold: true, maxT: stopLineT, nextStopWait: stopWait + stepDt };
      }
    }
    return { hold: false, maxT: 1.0, nextStopWait: stopWait };
  }

  private updateVehicles(dt: number): void {
    const roadTiles = this.sim.getDrivableTiles();
    const resTiles = this.sim.getBuiltResidentialTiles();
    const stepDt = dt * (this.simSpeed === 0 && !this.isTitleScreen ? 0 : Math.max(0.5, this.simSpeed));
    const hasBusDepot = this.sim.countTileType('bus_depot') > 0;

    // 1. Periodically spawn 3D commuter cars from every built Residential building toward nearest Commercial/Industrial
    if (stepDt > 0 && resTiles.length > 0) {
      this.resSpawnTimer += stepDt;
      const baseInterval = Math.max(0.14, 0.75 / Math.max(1, Math.sqrt(resTiles.length)));
      const spawnInterval = this.sim.stats.matchDayActive ? baseInterval * 0.65 : baseInterval;
      let spawnsThisFrame = 0;
      while (this.resSpawnTimer >= spawnInterval && spawnsThisFrame < 3) {
        this.resSpawnTimer -= spawnInterval;
        spawnsThisFrame++;
        const res = resTiles[this.resSpawnCursor % resTiles.length];
        this.resSpawnCursor = (this.resSpawnCursor + 1) % resTiles.length;
        this.spawnResidentialCommuter(res, false);
        // Level 2 & 3 dense apartments generate additional commuter trips
        if (res.level >= 2 && Math.random() < (res.level === 3 ? 0.65 : 0.3)) {
          this.spawnResidentialCommuter(res, false);
        }
      }
    }

    // 2. Keep a small ambient intercity traffic stream (slots 0..13) flowing across highways/roads
    const ambientLimit = Math.min(14, Math.floor(roadTiles.length * 0.2));
    for (let i = 0; i < ambientLimit; i++) {
      const v = this.vehicles[i];
      const curTile = this.sim.getTile(v.fromX, v.fromZ);
      const nextTile = this.sim.getTile(v.toX, v.toZ);
      if (!v.active || !curTile || !nextTile || !isDrivable(curTile.type) || !isDrivable(nextTile.type)) {
        const start = roadTiles[Math.floor(Math.random() * roadTiles.length)];
        const nb = start ? this.pickNextRoadTile(start.x, start.z, -1, -1) : null;
        if (start && nb) {
          v.active = true;
          v.commuter = false;
          v.path = [];
          v.pathIndex = 0;
          v.fromX = start.x;
          v.fromZ = start.z;
          v.toX = nb.x;
          v.toZ = nb.z;
          v.prevX = -1;
          v.prevZ = -1;
          v.t = Math.random();
          v.curSpeedFactor = 1.0;
          v.stopWait = 0;
        }
      }
    }

    // 3. Pass 1: Count real-time 3D vehicles occupying each road tile for jam detection & Info View
    this.tileVehicleCounts.fill(0);
    for (let i = 0; i < MAX_VEHICLES; i++) {
      const v = this.vehicles[i];
      if (!v.active) continue;
      const curIdx = v.fromZ * GRID_SIZE + v.fromX;
      if (curIdx >= 0 && curIdx < this.tileVehicleCounts.length && this.tileVehicleCounts[curIdx] < 255) {
        this.tileVehicleCounts[curIdx]++;
      }
      if (v.t > 0.62) {
        const nextIdx = v.toZ * GRID_SIZE + v.toX;
        if (nextIdx >= 0 && nextIdx < this.tileVehicleCounts.length && this.tileVehicleCounts[nextIdx] < 255) {
          this.tileVehicleCounts[nextIdx]++;
        }
      }
    }

    if (stepDt > 0) {
      this.sim.reportLiveRoadVehicles(this.tileVehicleCounts, stepDt);
    }

    // 4. Pass 2: Advance every vehicle along its road path with realistic congestion slowdown
    let rendered = 0;
    let donutCount = 0;

    for (let i = 0; i < MAX_VEHICLES; i++) {
      const v = this.vehicles[i];
      if (!v.active) continue;

      const curTile = this.sim.getTile(v.fromX, v.fromZ);
      const nextTile = this.sim.getTile(v.toX, v.toZ);
      if (!curTile || !nextTile || !isDrivable(curTile.type) || !isDrivable(nextTile.type)) {
        v.active = false;
        continue;
      }

      const curCount = this.tileVehicleCounts[v.fromZ * GRID_SIZE + v.fromX];
      const nextCount = this.tileVehicleCounts[v.toZ * GRID_SIZE + v.toX];
      const curFactor = this.getRoadCongestionFactor(curTile, curCount);
      const nextFactor = this.getRoadCongestionFactor(nextTile, nextCount);
      const targetSpeedFactor = Math.min(curFactor, v.t > 0.45 ? nextFactor : 1.0);
      v.curSpeedFactor = THREE.MathUtils.lerp(
        v.curSpeedFactor,
        targetSpeedFactor,
        Math.min(1, dt * 6.5),
      );

      const roadSpeedMult =
        curTile.type === 'highway'
          ? 1.28
          : curTile.type === 'road_avenue'
            ? 1.12
            : 1.0;
      const weatherSpeedMult = this.sim.getWeatherTrafficSpeedMultiplier();

      // Enforce APILL Traffic Lights & STOP Signs + neat same-lane queuing behind white stop line
      const sigCheck = this.evaluateIntersectionStop(
        v.fromX,
        v.fromZ,
        v.toX,
        v.toZ,
        v.t,
        curTile,
        nextTile,
        v.stopWait,
        stepDt,
      );
      v.stopWait = sigCheck.nextStopWait;

      // Prevent overlapping cars queued on the exact same approach lane
      let laneMaxT = sigCheck.maxT;
      for (let j = 0; j < MAX_VEHICLES; j++) {
        if (j === i) continue;
        const other = this.vehicles[j];
        if (
          other.active &&
          other.fromX === v.fromX &&
          other.fromZ === v.fromZ &&
          other.toX === v.toX &&
          other.toZ === v.toZ &&
          other.t > v.t &&
          other.t - v.t < 0.36
        ) {
          laneMaxT = Math.min(laneMaxT, Math.max(0.05, other.t - 0.28));
        }
      }

      if (!sigCheck.hold) {
        const deltaT = stepDt * v.speed * roadSpeedMult * v.curSpeedFactor * weatherSpeedMult;
        v.t = Math.min(v.t + deltaT, laneMaxT < 0.99 ? Math.max(v.t, laneMaxT) : v.t + deltaT);
      } else {
        v.t = Math.min(v.t, laneMaxT);
        v.curSpeedFactor = THREE.MathUtils.lerp(v.curSpeedFactor, 0.08, Math.min(1, dt * 10));
      }

      if (v.t >= 1) {
        v.t -= 1;
        v.stopWait = 0;
        v.prevX = v.fromX;
        v.prevZ = v.fromZ;
        v.fromX = v.toX;
        v.fromZ = v.toZ;

        if (v.commuter && v.path.length > 0) {
          v.pathIndex += 1;
          if (v.pathIndex + 1 >= v.path.length) {
            // Arrived at Commercial or Industrial destination!
            v.active = false;
            continue;
          }
          const nextPt = v.path[v.pathIndex + 1];
          const nextStepTile = this.sim.getTile(nextPt.x, nextPt.z);
          if (nextStepTile && isDrivable(nextStepTile.type)) {
            v.toX = nextPt.x;
            v.toZ = nextPt.z;
          } else {
            v.active = false;
            continue;
          }
        } else {
          const next = this.pickNextRoadTile(v.fromX, v.fromZ, v.prevX, v.prevZ);
          if (next) {
            v.toX = next.x;
            v.toZ = next.z;
          } else {
            v.toX = v.prevX;
            v.toZ = v.prevZ;
            v.prevX = -1;
            v.prevZ = -1;
          }
        }
      }

      const fx = this.gridToWorldX(v.fromX);
      const fz = this.gridToWorldZ(v.fromZ);
      const tx = this.gridToWorldX(v.toX);
      const tz = this.gridToWorldZ(v.toZ);

      const dx = tx - fx;
      const dz = tz - fz;
      const len = Math.hypot(dx, dz) || 1;
      const dirX = dx / len;
      const dirZ = dz / len;

      const tFrom = this.sim.getTile(v.fromX, v.fromZ);
      const tTo = this.sim.getTile(v.toX, v.toZ);
      const isWideRoad =
        tFrom?.type === 'road_avenue' ||
        tFrom?.type === 'highway' ||
        tTo?.type === 'road_avenue' ||
        tTo?.type === 'highway';
      // Offset smoothly into right-hand driving lane (clears 4-lane avenue 3D median!)
      const rightX = -dirZ;
      const rightZ = dirX;
      // Subtle dual-lane spread on wide roads or when queued in congestion
      const jamSpread = v.curSpeedFactor < 0.6 ? ((i % 3) - 1) * 0.055 : 0;
      const laneOffset = (isWideRoad ? 0.44 + (i % 2 === 0 ? 0.08 : -0.06) : 0.32) + jamSpread;

      const yFrom = tFrom?.type === 'bridge' ? 0.64 : (tFrom?.elevation ?? 0) + 0.1;
      const yTo = tTo?.type === 'bridge' ? 0.64 : (tTo?.elevation ?? 0) + 0.1;

      const px = THREE.MathUtils.lerp(fx, tx, v.t) + rightX * laneOffset;
      const pz = THREE.MathUtils.lerp(fz, tz, v.t) + rightZ * laneOffset;
      const py = THREE.MathUtils.lerp(yFrom, yTo, v.t);

      const yaw = Math.atan2(dirX, dirZ);
      _pos.set(px, py, pz);
      _euler.set(0, yaw, 0);
      _quat.setFromEuler(_euler);

      const isBus = v.kind === 'bus' && hasBusDepot;
      const isDonut = v.kind === 'donut';
      const isTruck = v.kind === 'truck';

      if (isBus) {
        _scale.set(1.16, 1.48, 1.72);
      } else if (isDonut) {
        _scale.set(1.06, 1.32, 1.12);
      } else if (isTruck) {
        _scale.set(1.12, 1.38, 1.35);
      } else {
        _scale.set(0.92, 0.92, 0.96);
      }
      _mat4.compose(_pos, _quat, _scale);

      this.carBodyMesh.setMatrixAt(rendered, _mat4);
      this.carCabMesh.setMatrixAt(rendered, _mat4);
      this.carHeadlightMesh.setMatrixAt(rendered, _mat4);
      this.carTaillightMesh.setMatrixAt(rendered, _mat4);
      this.carBodyMesh.setColorAt(rendered, v.color);
      rendered++;

      if (isDonut) {
        this.carDonutMesh.setMatrixAt(donutCount++, _mat4);
      }
    }

    this.carBodyMesh.count = rendered;
    this.carCabMesh.count = rendered;
    this.carHeadlightMesh.count = rendered;
    this.carTaillightMesh.count = rendered;
    this.carDonutMesh.count = donutCount;
    this.carBodyMesh.instanceMatrix.needsUpdate = true;
    this.carCabMesh.instanceMatrix.needsUpdate = true;
    this.carHeadlightMesh.instanceMatrix.needsUpdate = true;
    this.carTaillightMesh.instanceMatrix.needsUpdate = true;
    this.carDonutMesh.instanceMatrix.needsUpdate = true;
    if (this.carBodyMesh.instanceColor) this.carBodyMesh.instanceColor.needsUpdate = true;
  }

  private initGarbageTrucks(): void {
    const bodyColors = [0xf97316, 0xea580c, 0xf59e0b]; // bright orange & amber garbage compactors
    this.garbageTrucks = [];
    for (let i = 0; i < MAX_GARBAGE_TRUCKS; i++) {
      this.garbageTrucks.push({
        active: false,
        facilityX: 0,
        facilityZ: 0,
        fromX: 0,
        fromZ: 0,
        toX: 0,
        toZ: 0,
        t: 0,
        speed: 1.38 + (i % 4) * 0.08,
        curSpeedFactor: 1.0,
        path: [],
        pathIndex: 0,
        returning: false,
        bodyColor: new THREE.Color(bodyColors[i % bodyColors.length]),
        stopWait: 0,
      });
    }
  }

  private updateGarbageTrucks(dt: number): void {
    const stepDt = dt * (this.simSpeed === 0 && !this.isTitleScreen ? 0 : Math.max(0.5, this.simSpeed));
    const weatherSpeedMult = this.sim.getWeatherTrafficSpeedMultiplier();

    // 1. Periodically dispatch 2-3 garbage trucks per active road-connected facility
    if (stepDt > 0) {
      this.garbageDispatchTimer += stepDt;
      if (this.garbageDispatchTimer >= 0.75) {
        this.garbageDispatchTimer = 0;
        const facilities = this.sim.getActiveGarbageFacilities();
        for (let f = 0; f < facilities.length; f++) {
          const fac = facilities[f];
          let activeForFac = 0;
          for (let i = 0; i < this.garbageTrucks.length; i++) {
            const gt = this.garbageTrucks[i];
            if (gt.active && gt.facilityX === fac.x && gt.facilityZ === fac.z) {
              activeForFac++;
            }
          }
          while (activeForFac < fac.maxTrucks) {
            let slot: GarbageTruckAgent | null = null;
            for (let i = 0; i < this.garbageTrucks.length; i++) {
              if (!this.garbageTrucks[i].active) {
                slot = this.garbageTrucks[i];
                break;
              }
            }
            if (!slot) break;
            const route = this.sim.findGarbageTruckRoute(fac.x, fac.z);
            if (!route || route.path.length < 2) break;
            slot.active = true;
            slot.facilityX = fac.x;
            slot.facilityZ = fac.z;
            slot.path = route.path;
            slot.pathIndex = 0;
            slot.returning = false;
            slot.fromX = route.path[0].x;
            slot.fromZ = route.path[0].z;
            slot.toX = route.path[1].x;
            slot.toZ = route.path[1].z;
            slot.t = Math.random() * 0.25;
            slot.curSpeedFactor = 1.0;
            slot.stopWait = 0;
            activeForFac++;
          }
        }
      }
    }

    // 2. Advance every active garbage truck along its road route (slowed by traffic jams!)
    let rendered = 0;
    let collectedAny = false;

    for (let i = 0; i < this.garbageTrucks.length; i++) {
      const gt = this.garbageTrucks[i];
      if (!gt.active) continue;

      const curTile = this.sim.getTile(gt.fromX, gt.fromZ);
      const nextTile = this.sim.getTile(gt.toX, gt.toZ);
      if (!curTile || !nextTile || !isDrivable(curTile.type) || !isDrivable(nextTile.type)) {
        gt.active = false;
        continue;
      }

      // Traffic jams genuinely slow down garbage trucks & delay waste collection
      const curCount = this.tileVehicleCounts[gt.fromZ * GRID_SIZE + gt.fromX];
      const nextCount = this.tileVehicleCounts[gt.toZ * GRID_SIZE + gt.toX];
      const curFactor = this.getRoadCongestionFactor(curTile, curCount + 1);
      const nextFactor = this.getRoadCongestionFactor(nextTile, nextCount);
      const targetSpeedFactor = Math.min(curFactor, gt.t > 0.45 ? nextFactor : 1.0);
      gt.curSpeedFactor = THREE.MathUtils.lerp(
        gt.curSpeedFactor,
        targetSpeedFactor,
        Math.min(1, dt * 6.0),
      );

      const roadSpeedMult =
        curTile.type === 'highway'
          ? 1.24
          : curTile.type === 'road_avenue'
            ? 1.1
            : 1.0;

      const gtSig = this.evaluateIntersectionStop(
        gt.fromX,
        gt.fromZ,
        gt.toX,
        gt.toZ,
        gt.t,
        curTile,
        nextTile,
        gt.stopWait,
        stepDt,
      );
      gt.stopWait = gtSig.nextStopWait;
      if (!gtSig.hold) {
        const gtDelta = stepDt * gt.speed * roadSpeedMult * gt.curSpeedFactor * weatherSpeedMult;
        gt.t = gtSig.maxT < 0.99 ? Math.min(gt.t + gtDelta, Math.max(gt.t, gtSig.maxT)) : gt.t + gtDelta;
      } else {
        gt.t = Math.min(gt.t, gtSig.maxT);
        gt.curSpeedFactor = THREE.MathUtils.lerp(gt.curSpeedFactor, 0.08, Math.min(1, dt * 10));
      }

      if (gt.t >= 1) {
        gt.t -= 1;
        gt.stopWait = 0;
        gt.fromX = gt.toX;
        gt.fromZ = gt.toZ;

        // Collect garbage from adjacent zoned buildings along route
        if (!gt.returning) {
          if (this.sim.collectGarbageAlongRoad(gt.fromX, gt.fromZ, gt.facilityX, gt.facilityZ) > 0) {
            collectedAny = true;
          }
          gt.pathIndex += 1;
          if (gt.pathIndex + 1 >= gt.path.length) {
            // Reached highest-garbage target — reverse path back to origin waste facility!
            gt.returning = true;
            if (gt.pathIndex > 0) {
              gt.toX = gt.path[gt.pathIndex - 1].x;
              gt.toZ = gt.path[gt.pathIndex - 1].z;
            } else {
              gt.active = false;
              continue;
            }
          } else {
            gt.toX = gt.path[gt.pathIndex + 1].x;
            gt.toZ = gt.path[gt.pathIndex + 1].z;
          }
        } else {
          // Opportunistic pickup on the way back too
          if (this.sim.collectGarbageAlongRoad(gt.fromX, gt.fromZ, gt.facilityX, gt.facilityZ) > 0) {
            collectedAny = true;
          }
          gt.pathIndex -= 1;
          if (gt.pathIndex <= 0) {
            // Returned to origin waste facility!
            gt.active = false;
            continue;
          }
          gt.toX = gt.path[gt.pathIndex - 1].x;
          gt.toZ = gt.path[gt.pathIndex - 1].z;
        }
      }

      const fx = this.gridToWorldX(gt.fromX);
      const fz = this.gridToWorldZ(gt.fromZ);
      const tx = this.gridToWorldX(gt.toX);
      const tz = this.gridToWorldZ(gt.toZ);
      const dx = tx - fx;
      const dz = tz - fz;
      const len = Math.hypot(dx, dz) || 1;
      const dirX = dx / len;
      const dirZ = dz / len;
      const rightX = -dirZ;
      const rightZ = dirX;

      const tFrom = this.sim.getTile(gt.fromX, gt.fromZ);
      const tTo = this.sim.getTile(gt.toX, gt.toZ);
      const isWideRoad =
        tFrom?.type === 'road_avenue' ||
        tFrom?.type === 'highway' ||
        tTo?.type === 'road_avenue' ||
        tTo?.type === 'highway';
      const laneOffset = isWideRoad ? 0.44 : 0.32;
      const yFrom = tFrom?.type === 'bridge' ? 0.64 : (tFrom?.elevation ?? 0) + 0.1;
      const yTo = tTo?.type === 'bridge' ? 0.64 : (tTo?.elevation ?? 0) + 0.1;

      const px = THREE.MathUtils.lerp(fx, tx, gt.t) + rightX * laneOffset;
      const pz = THREE.MathUtils.lerp(fz, tz, gt.t) + rightZ * laneOffset;
      const py = THREE.MathUtils.lerp(yFrom, yTo, gt.t);

      _pos.set(px, py, pz);
      _euler.set(0, Math.atan2(dirX, dirZ), 0);
      _quat.setFromEuler(_euler);
      _scale.set(1.12, 1.14, 1.15);
      _mat4.compose(_pos, _quat, _scale);

      this.garbageTruckCabMesh.setMatrixAt(rendered, _mat4);
      this.garbageTruckBodyMesh.setMatrixAt(rendered, _mat4);
      this.garbageTruckTrimMesh.setMatrixAt(rendered, _mat4);
      this.garbageTruckBodyMesh.setColorAt(rendered, gt.bodyColor);
      rendered++;
    }

    if (collectedAny) {
      this.refreshTaxWarnings();
      if (this.activeOverlay === 'garbage') {
        this.dirtyOverlay = true;
      }
    }

    this.garbageTruckCabMesh.count = rendered;
    this.garbageTruckBodyMesh.count = rendered;
    this.garbageTruckTrimMesh.count = rendered;
    this.garbageTruckCabMesh.instanceMatrix.needsUpdate = true;
    this.garbageTruckBodyMesh.instanceMatrix.needsUpdate = true;
    this.garbageTruckTrimMesh.instanceMatrix.needsUpdate = true;
    if (this.garbageTruckBodyMesh.instanceColor) {
      this.garbageTruckBodyMesh.instanceColor.needsUpdate = true;
    }
  }

  /** Smoothly scale each 3D TPA waste mound according to live fill percentage (0-100%) */
  private updateLandfillMounds(dt: number): void {
    const mounds = this.hooks.landfillMounds;
    if (mounds.length === 0) return;
    const damp = 1 - Math.exp(-5.0 * dt);
    for (let i = 0; i < mounds.length; i++) {
      const entry = mounds[i];
      const tile = this.sim.getTile(entry.x, entry.z);
      if (!tile || tile.type !== 'landfill') continue;
      const fillFrac = Math.max(0, Math.min(1, tile.landfillFill / 100));
      const targetY = 0.12 + fillFrac * 1.48;
      const targetXZ = 0.74 + fillFrac * 0.34;
      entry.mesh.scale.y = THREE.MathUtils.lerp(entry.mesh.scale.y, targetY, damp);
      entry.mesh.scale.x = THREE.MathUtils.lerp(entry.mesh.scale.x, targetXZ, damp);
      entry.mesh.scale.z = THREE.MathUtils.lerp(entry.mesh.scale.z, targetXZ, damp);
    }
  }

  private pickNextRoadTile(x: number, z: number, prevX: number, prevZ: number): GridCoord | null {
    const dirs = [
      { x: x + 1, z },
      { x: x - 1, z },
      { x, z: z + 1 },
      { x, z: z - 1 },
    ];
    const forward: GridCoord[] = [];
    let back: GridCoord | null = null;
    for (const d of dirs) {
      const t = this.sim.getTile(d.x, d.z);
      if (t && isDrivable(t.type)) {
        if (d.x === prevX && d.z === prevZ) back = d;
        else forward.push(d);
      }
    }
    if (forward.length > 0) {
      return forward[Math.floor(Math.random() * forward.length)];
    }
    return back;
  }

  private updateSmokeParticles(dt: number): void {
    if (!this.smokeMesh.visible) return;
    const emitters = this.hooks.smokePositions;
    const activeSpeed = this.simSpeed === 0 ? 0.15 : this.simSpeed;

    this.smokeSpawnTimer += dt * activeSpeed;
    if (emitters.length > 0 && this.smokeSpawnTimer >= 0.24) {
      this.smokeSpawnTimer = 0;
      const emitter = emitters[Math.floor(Math.random() * emitters.length)];
      if (this.smokePuffs.length < MAX_SMOKE) {
        this.smokePuffs.push({
          x: emitter.x + (Math.random() - 0.5) * 0.12,
          y: emitter.y,
          z: emitter.z + (Math.random() - 0.5) * 0.12,
          age: 0,
          life: 2.6 + Math.random() * 1.1,
          vx: 0.26 + Math.random() * 0.16,
          vz: 0.08 + (Math.random() - 0.5) * 0.1,
          baseScale: 0.55 + Math.random() * 0.35,
        });
      }
    }

    let count = 0;
    for (let i = this.smokePuffs.length - 1; i >= 0; i--) {
      const p = this.smokePuffs[i];
      p.age += dt * activeSpeed;
      if (p.age >= p.life) {
        this.smokePuffs.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt * activeSpeed;
      p.y += 0.65 * dt * activeSpeed;
      p.z += p.vz * dt * activeSpeed;

      const prog = p.age / p.life;
      const sc = p.baseScale * (0.65 + prog * 1.9) * (1 - Math.max(0, prog - 0.72) / 0.28);
      _pos.set(p.x, p.y, p.z);
      _quat.identity();
      _scale.setScalar(Math.max(0.01, sc));
      _mat4.compose(_pos, _quat, _scale);
      this.smokeMesh.setMatrixAt(count++, _mat4);
    }

    this.smokeMesh.count = count;
    this.smokeMesh.instanceMatrix.needsUpdate = true;
  }

  private handleBulldozeEvent(ev: BulldozeEvent): void {
    const baseY = ev.isBridge ? 0.65 : ev.elevation + 0.16;
    this.spawnBulldozeDust(ev.x, ev.z, baseY);
    if (this.isBulldozing) {
      this.dragBulldozeCount += 1;
      this.dragBulldozeRefund += ev.refund;
    }
  }

  private spawnBulldozeDust(gx: number, gz: number, baseY: number): void {
    const wx = this.gridToWorldX(gx);
    const wz = this.gridToWorldZ(gz);
    const burstCount = 20;

    for (let i = 0; i < burstCount; i++) {
      if (this.dustPuffs.length >= MAX_DUST) {
        this.dustPuffs.shift();
      }
      const angle = (i / burstCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.45;
      const radialSpeed = 0.65 + Math.random() * 1.45;
      const isCloud = i % 3 !== 0;

      this.dustPuffs.push({
        x: wx + (Math.random() - 0.5) * (TILE_SIZE * 0.65),
        y: baseY + Math.random() * 0.32,
        z: wz + (Math.random() - 0.5) * (TILE_SIZE * 0.65),
        vx: Math.cos(angle) * radialSpeed,
        vy: isCloud ? 0.95 + Math.random() * 1.25 : 1.5 + Math.random() * 1.2,
        vz: Math.sin(angle) * radialSpeed,
        age: 0,
        life: isCloud ? 0.72 + Math.random() * 0.52 : 0.46 + Math.random() * 0.32,
        baseScale: isCloud ? 0.85 + Math.random() * 0.72 : 0.42 + Math.random() * 0.34,
        rotY: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 4.2,
        colorIndex: Math.floor(Math.random() * DUST_PALETTE.length),
      });
    }
  }

  private updateDustParticles(dt: number): void {
    let count = 0;
    for (let i = this.dustPuffs.length - 1; i >= 0; i--) {
      const p = this.dustPuffs[i];
      p.age += dt;
      if (p.age >= p.life) {
        this.dustPuffs.splice(i, 1);
        continue;
      }

      const drag = Math.exp(-2.8 * dt);
      p.vx *= drag;
      p.vz *= drag;
      // Billowing dust rises then slows; rubble arcs gently downward
      p.vy += (p.baseScale > 0.7 ? -0.85 : -3.6) * dt;

      p.x += p.vx * dt;
      p.y = Math.max(0.05, p.y + p.vy * dt);
      p.z += p.vz * dt;
      p.rotY += p.rotSpeed * dt;

      const prog = p.age / p.life;
      // Fast expansion burst, then smooth dissipate
      const expand = prog < 0.25 ? 0.45 + (prog / 0.25) * 1.15 : 1.6 + (prog - 0.25) * 0.65;
      const fade = prog > 0.45 ? 1 - (prog - 0.45) / 0.55 : 1;
      const sc = Math.max(0.01, p.baseScale * expand * fade);

      _pos.set(p.x, p.y, p.z);
      _euler.set(p.rotY * 0.5, p.rotY, p.rotY * 0.35);
      _quat.setFromEuler(_euler);
      _scale.setScalar(sc);
      _mat4.compose(_pos, _quat, _scale);

      this.dustMesh.setMatrixAt(count, _mat4);
      this.dustMesh.setColorAt(count, DUST_PALETTE[p.colorIndex]);
      count++;
    }

    this.dustMesh.count = count;
    if (count > 0 || this.dustMesh.instanceMatrix.needsUpdate) {
      this.dustMesh.instanceMatrix.needsUpdate = true;
      if (this.dustMesh.instanceColor) {
        this.dustMesh.instanceColor.needsUpdate = true;
      }
    }
  }

  private handleLevelUpEvent(ev: LevelUpEvent): void {
    const wx = this.gridToWorldX(ev.x);
    const wz = this.gridToWorldZ(ev.z);
    const burstCount = ev.phase === 'complete' ? (ev.level === 3 ? 24 : 18) : 10;
    const baseY = ev.elevation + (ev.phase === 'complete' ? 0.55 : 0.3);

    for (let i = 0; i < burstCount; i++) {
      if (this.levelUpSparks.length >= MAX_LEVELUP_SPARKS) {
        this.levelUpSparks.shift();
      }
      const angle = (i / burstCount) * Math.PI * 2 + Math.random() * 0.4;
      this.levelUpSparks.push({
        centerX: wx,
        centerZ: wz,
        y: baseY + Math.random() * (ev.level === 3 ? 2.4 : 1.3),
        radius: 0.62 + Math.random() * 0.55,
        angle,
        angularSpeed: (ev.phase === 'complete' ? 2.8 : 1.8) + Math.random() * 1.4,
        vy: (ev.phase === 'complete' ? 1.85 : 1.2) + Math.random() * 1.15,
        age: 0,
        life: 0.9 + Math.random() * 0.55,
        baseScale: ev.level === 3 ? 1.05 + Math.random() * 0.5 : 0.8 + Math.random() * 0.4,
        colorIndex: i % LEVELUP_PALETTE.length,
      });
    }
  }

  private updateLevelUpParticles(dt: number): void {
    let count = 0;
    for (let i = this.levelUpSparks.length - 1; i >= 0; i--) {
      const s = this.levelUpSparks[i];
      s.age += dt;
      if (s.age >= s.life) {
        this.levelUpSparks.splice(i, 1);
        continue;
      }

      s.angle += s.angularSpeed * dt;
      s.y += s.vy * dt;
      const prog = s.age / s.life;
      const rad = s.radius * (1 + prog * 0.35);
      const twinkle = prog < 0.2 ? prog / 0.2 : 1 - (prog - 0.2) / 0.8;
      const sc = Math.max(0.01, s.baseScale * twinkle);

      _pos.set(s.centerX + Math.cos(s.angle) * rad, s.y, s.centerZ + Math.sin(s.angle) * rad);
      _euler.set(s.angle * 1.4, s.angle * 2.1, s.angle);
      _quat.setFromEuler(_euler);
      _scale.setScalar(sc);
      _mat4.compose(_pos, _quat, _scale);

      this.levelUpMesh.setMatrixAt(count, _mat4);
      this.levelUpMesh.setColorAt(count, LEVELUP_PALETTE[s.colorIndex]);
      count++;
    }

    this.levelUpMesh.count = count;
    if (count > 0 || this.levelUpMesh.instanceMatrix.needsUpdate) {
      this.levelUpMesh.instanceMatrix.needsUpdate = true;
      if (this.levelUpMesh.instanceColor) {
        this.levelUpMesh.instanceColor.needsUpdate = true;
      }
    }
  }

  private initWeatherSystem(): void {
    // Crisp procedural vertical rain streak sprite (16x64) for single THREE.Points draw call
    const canvas = document.createElement('canvas');
    canvas.width = 16;
    canvas.height = 64;
    const ctx = canvas.getContext('2d')!;
    const grad = ctx.createLinearGradient(0, 0, 0, 64);
    grad.addColorStop(0.0, 'rgba(205, 232, 255, 0.0)');
    grad.addColorStop(0.2, 'rgba(215, 238, 255, 0.72)');
    grad.addColorStop(0.82, 'rgba(235, 246, 255, 0.95)');
    grad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(6, 2, 4, 60);

    this.rainTex = new THREE.CanvasTexture(canvas);
    this.rainTex.colorSpace = THREE.SRGBColorSpace;

    this.rainPositions = new Float32Array(MAX_RAIN_DROPS * 3);
    this.rainSpeeds = new Float32Array(MAX_RAIN_DROPS);

    const boxW = 64;
    const boxH = 28;
    for (let i = 0; i < MAX_RAIN_DROPS; i++) {
      this.rainPositions[i * 3] = (Math.random() - 0.5) * boxW;
      this.rainPositions[i * 3 + 1] = Math.random() * boxH;
      this.rainPositions[i * 3 + 2] = (Math.random() - 0.5) * boxW;
      this.rainSpeeds[i] = 22 + Math.random() * 12;
    }

    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(this.rainPositions, 3));

    this.rainMat = new THREE.PointsMaterial({
      map: this.rainTex,
      color: 0xdbeeff,
      size: 1.65,
      transparent: true,
      opacity: 0.56,
      depthWrite: false,
      sizeAttenuation: true,
      blending: THREE.AdditiveBlending,
    });

    this.rainPoints = new THREE.Points(rainGeo, this.rainMat);
    this.rainPoints.frustumCulled = false;
    this.rainPoints.renderOrder = 6;
    this.rainPoints.visible = false;
    this.scene.add(this.rainPoints);

    // Initialize current weather blend smoothly to match starting/loaded weather
    const initTargets = this.getWeatherVisualTargets();
    this.weatherCloudiness = initTargets.cloudiness;
    this.weatherRainIntensity = initTargets.rain;
    this.weatherStormFactor = initTargets.storm;
    this.weatherWetness = initTargets.rain > 0.1 ? 0.72 : 0;
    this.mats.updateRoadWetness(this.weatherWetness);
  }

  private getWeatherVisualTargets(): { cloudiness: number; rain: number; storm: number } {
    switch (this.sim.weather) {
      case 'partly_cloudy':
        return { cloudiness: 0.28, rain: 0, storm: 0 };
      case 'overcast':
        return { cloudiness: 0.78, rain: 0, storm: 0 };
      case 'rain_light':
        return { cloudiness: 0.86, rain: 0.52, storm: 0 };
      case 'rain_heavy':
        return { cloudiness: 0.95, rain: 0.88, storm: 0.12 };
      case 'storm':
        return { cloudiness: 1.0, rain: 1.0, storm: 1.0 };
      case 'sunny':
      default:
        return { cloudiness: 0, rain: 0, storm: 0 };
    }
  }

  private updateWeatherVisuals(dt: number): void {
    const targets = this.getWeatherVisualTargets();
    // Smooth gradual weather transition (never jarring/abrupt)
    const blend = 1 - Math.exp(-0.48 * dt);
    this.weatherCloudiness = THREE.MathUtils.lerp(this.weatherCloudiness, targets.cloudiness, blend);
    this.weatherRainIntensity = THREE.MathUtils.lerp(this.weatherRainIntensity, targets.rain, blend);
    this.weatherStormFactor = THREE.MathUtils.lerp(this.weatherStormFactor, targets.storm, blend);

    // Road wetness builds smoothly during rain and dries gradually after rain stops
    if (this.weatherRainIntensity > 0.08) {
      this.weatherWetness = Math.min(1, this.weatherWetness + dt * 0.28 * this.weatherRainIntensity);
    } else {
      this.weatherWetness = Math.max(0, this.weatherWetness - dt * 0.12);
    }
    this.mats.updateRoadWetness(this.weatherWetness);

    // Thunderstorm brief sky lightning flashes
    if (this.weatherStormFactor > 0.35 && (this.simSpeed > 0 || this.isTitleScreen)) {
      this.lightningTimer -= dt;
      if (this.lightningTimer <= 0) {
        this.lightningFlash = 0.85 + Math.random() * 0.35;
        this.lightningSecondFlash = Math.random() < 0.65 ? 0.14 : 0;
        this.lightningTimer = 4.2 + Math.random() * 6.5;
      }
      if (this.lightningSecondFlash > 0) {
        this.lightningSecondFlash -= dt;
        if (this.lightningSecondFlash <= 0) {
          this.lightningFlash = Math.max(this.lightningFlash, 0.72);
        }
      }
    }
    this.lightningFlash *= Math.exp(-10.5 * dt);
    if (this.lightningFlash < 0.005) this.lightningFlash = 0;

    // Single THREE.Points rain particle system (<= 800 drops) following camera volume
    if (this.weatherRainIntensity < 0.025) {
      this.rainPoints.visible = false;
      return;
    }

    this.rainPoints.visible = true;
    const activeDrops = Math.min(
      MAX_RAIN_DROPS,
      Math.max(90, Math.floor(MAX_RAIN_DROPS * this.weatherRainIntensity)),
    );
    const rainGeo = this.rainPoints.geometry;
    rainGeo.setDrawRange(0, activeDrops);
    this.rainMat.opacity = THREE.MathUtils.clamp(0.24 + this.weatherRainIntensity * 0.42, 0.15, 0.72);
    this.rainMat.size = THREE.MathUtils.lerp(1.35, 1.95, this.weatherRainIntensity);

    // Center rain volume near camera-to-target midpoint so rain always surrounds the view on mobile GPUs
    const centerX = THREE.MathUtils.lerp(this.targetPos.x, this.camera.position.x, 0.42);
    const centerZ = THREE.MathUtils.lerp(this.targetPos.z, this.camera.position.z, 0.42);
    const minY = 0.2;
    const maxY = Math.max(26, Math.min(52, this.camera.position.y + 10));
    const spanY = maxY - minY;
    const halfBox = Math.min(46, Math.max(28, this.camDistance * 0.72));
    const boxSize = halfBox * 2;
    const fallRate = this.simSpeed === 0 && !this.isTitleScreen ? 0.15 : 1.0;
    const windX = (2.4 + this.weatherStormFactor * 6.5) * dt * fallRate;
    const pos = this.rainPositions;

    for (let i = 0; i < activeDrops; i++) {
      const idx = i * 3;
      let px = pos[idx] + windX;
      let py = pos[idx + 1] - this.rainSpeeds[i] * (0.85 + this.weatherRainIntensity * 0.35) * dt * fallRate;
      let pz = pos[idx + 2];

      if (py < minY) {
        py = minY + ((py - minY) % spanY + spanY) % spanY;
        px = centerX + (Math.random() - 0.5) * boxSize;
        pz = centerZ + (Math.random() - 0.5) * boxSize;
      } else {
        // Wrap cleanly inside camera-following box
        const dx = px - centerX;
        if (dx > halfBox) px -= boxSize;
        else if (dx < -halfBox) px += boxSize;

        const dz = pz - centerZ;
        if (dz > halfBox) pz -= boxSize;
        else if (dz < -halfBox) pz += boxSize;
      }

      pos[idx] = px;
      pos[idx + 1] = py;
      pos[idx + 2] = pz;
    }

    (rainGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
  }

  private updateDayNightCycle(): void {
    const hour = this.sim.timeOfDay; // 0..24
    // Sun elevation angle: rises at 6:00, zenith at 12:00, sets at 18:00
    const sunAngle = ((hour - 6) / 24) * Math.PI * 2;
    const sunY = Math.sin(sunAngle);
    const sunX = Math.cos(sunAngle);
    const sunZ = 0.42;

    // Night factor: 0 during full day, 1 during full night
    const nightFactor = THREE.MathUtils.clamp((-sunY + 0.14) / 0.36, 0, 1);
    const sunsetFactor = THREE.MathUtils.clamp(1 - Math.abs(sunY - 0.06) / 0.28, 0, 1);
    const cloud = this.weatherCloudiness;
    const rain = this.weatherRainIntensity;
    const flash = this.lightningFlash;

    // Position light relative to camera target so crisp shadows follow anywhere on the vast map
    if (sunY >= -0.05) {
      this.sunLight.position.set(
        this.targetPos.x + sunX * 68,
        Math.max(10, sunY * 76),
        this.targetPos.z + sunZ * 54,
      );
    } else {
      // Moonlight from opposite arc
      this.sunLight.position.set(
        this.targetPos.x - sunX * 62,
        Math.max(16, -sunY * 66),
        this.targetPos.z - sunZ * 48,
      );
    }
    this.sunLight.target.position.copy(this.targetPos);
    this.sunLight.target.updateMatrixWorld();

    // Sky top & horizon palette transitions (Morning -> Noon -> Sunset -> Night + Weather Tint)
    _colorA.setHex(0x2872c8);
    _colorB.setHex(0x071024);
    _colorC.lerpColors(_colorA, _colorB, nightFactor); // topCol
    if (sunsetFactor > 0.05) {
      _colorE.setHex(0x3a3269);
      _colorC.lerp(_colorE, sunsetFactor * 0.45 * (1 - cloud * 0.7));
    }

    _colorA.setHex(0xb4dcf7);
    _colorB.setHex(0x13223d);
    _colorD.lerpColors(_colorA, _colorB, nightFactor); // horizCol
    if (sunsetFactor > 0.05) {
      _colorE.setHex(0xf28b52);
      _colorD.lerp(_colorE, sunsetFactor * 0.72 * (1 - cloud * 0.75));
    }

    // Overcast / Rainy bluish-slate sky & mist tint
    if (cloud > 0.01) {
      _colorA.setHex(nightFactor > 0.5 ? 0x0b1526 : 0x4b5f78); // overcast top
      _colorB.setHex(nightFactor > 0.5 ? 0x162438 : 0x7a90a8); // overcast horizon
      _colorC.lerp(_colorA, cloud * 0.82);
      _colorD.lerp(_colorB, cloud * 0.78);
    }
    if (rain > 0.01) {
      _colorA.setHex(nightFactor > 0.5 ? 0x070f1d : 0x324459); // storm top
      _colorB.setHex(nightFactor > 0.5 ? 0x111d2f : 0x5c7288); // storm horizon
      _colorC.lerp(_colorA, rain * 0.55);
      _colorD.lerp(_colorB, rain * 0.52);
    }
    if (flash > 0.01) {
      _colorE.setHex(0xdcecff);
      _colorC.lerp(_colorE, Math.min(0.85, flash * 0.72));
      _colorD.lerp(_colorE, Math.min(0.75, flash * 0.58));
    }

    this.skyMat.uniforms.uTopColor.value.copy(_colorC);
    this.skyMat.uniforms.uHorizonColor.value.copy(_colorD);
    this.skyMat.uniforms.uSunDir.value
      .set(sunX, Math.max(-0.25, sunY), sunZ)
      .normalize();
    _colorE.setHex(nightFactor > 0.6 ? 0xcbe0ff : sunsetFactor > 0.35 ? 0xffae52 : 0xfff3cc);
    // Dim sun disc behind thick overcast/rain clouds
    _colorE.multiplyScalar(1 - cloud * 0.78);
    this.skyMat.uniforms.uSunColor.value.copy(_colorE);
    this.skyMat.uniforms.uNightFactor.value = nightFactor * (1 - cloud * 0.85);

    // Horizon-matched FogExp2: minimal when clear, misty when overcast/rainy
    this.fog.color.copy(_colorD);
    this.fog.density = 0.0018 + cloud * 0.0028 + rain * 0.0017;

    // Directional & Hemisphere light color/intensity modulated by weather + lightning flash
    const sunWeatherMult = 1 - cloud * 0.48 - rain * 0.2;
    if (nightFactor < 0.55) {
      _color.setHex(0xfff4d6);
      _colorE.setHex(0xff9c54);
      _color.lerp(_colorE, sunsetFactor * 0.72 * (1 - cloud * 0.65));
      if (cloud > 0.05) {
        _colorE.setHex(0xa8c3e0);
        _color.lerp(_colorE, cloud * 0.62);
      }
      this.sunLight.color.copy(_color);
      this.sunLight.intensity =
        THREE.MathUtils.lerp(2.25, 0.7, nightFactor * 1.4) * sunWeatherMult + flash * 1.35;
    } else {
      this.sunLight.color.setHex(0x88b4f0);
      this.sunLight.intensity = 0.62 * (1 - cloud * 0.3) + flash * 1.6;
    }

    this.hemiLight.color.copy(_colorD);
    this.hemiLight.groundColor.setHex(nightFactor > 0.5 ? 0x162033 : rain > 0.3 ? 0x354442 : 0x4b5c41);
    this.hemiLight.intensity =
      THREE.MathUtils.lerp(0.88, 0.36, nightFactor) * (1 - rain * 0.16) + flash * 0.95;

    // Water shader atmospheric sync
    this.waterMat.uniforms.uSkyReflect.value.copy(_colorD);
    this.waterMat.uniforms.uDeepColor.value.setHex(
      nightFactor > 0.5 ? 0x09243b : rain > 0.35 ? 0x10415c : 0x0f5d85,
    );
    this.waterMat.uniforms.uShallowColor.value.setHex(
      nightFactor > 0.5 ? 0x123e5e : rain > 0.35 ? 0x246782 : 0x2a9bb8,
    );
    this.waterMat.uniforms.uSunDir.value.copy(this.skyMat.uniforms.uSunDir.value);
    this.waterMat.uniforms.uNightFactor.value = Math.max(nightFactor, cloud * 0.65);

    // Building glowing windows & streetlights automatically illuminate at night or dark storms
    const glowFactor = Math.max(nightFactor, rain * 0.38);
    this.mats.updateNightGlow(glowFactor, this.sim.stats.matchDayActive);
    this.carHeadlightMat.color.setHex(nightFactor > 0.35 || rain > 0.35 ? 0xfff8d6 : 0xcbd5e1);
  }

  private addRoadGhostTile(
    x: number,
    z: number,
    y: number,
    valid: boolean,
    roadTool: 'road' | 'road_avenue' | 'highway',
    horizontal: boolean,
    willIntersect: boolean,
  ): void {
    const wx = this.gridToWorldX(x);
    const wz = this.gridToWorldZ(z);
    const mat = valid ? this.previewValidMat : this.previewInvalidMat;
    const widthScale = roadTool === 'highway' ? 0.96 : roadTool === 'road_avenue' ? 0.9 : 0.78;
    const sx = horizontal ? TILE_SIZE * 0.98 : TILE_SIZE * widthScale;
    const sz = horizontal ? TILE_SIZE * widthScale : TILE_SIZE * 0.98;

    const base = new THREE.Mesh(this.mats.unitBox, mat);
    base.position.set(wx, y, wz);
    base.scale.set(willIntersect ? TILE_SIZE * 0.96 : sx, 0.16, willIntersect ? TILE_SIZE * 0.96 : sz);
    this.previewGroup.add(base);

    const wire = new THREE.Mesh(this.mats.unitBox, this.previewWireMat);
    wire.position.copy(base.position);
    wire.scale.copy(base.scale);
    this.previewGroup.add(wire);

    if (!valid) return;

    // Visual road-tier center divider preview (single dash, green/amber avenue median, or double toll line)
    if (!willIntersect) {
      if (roadTool === 'road_avenue' || roadTool === 'highway') {
        const div = new THREE.Mesh(this.mats.unitBox, this.previewDividerMat);
        div.position.set(wx, y + 0.095, wz);
        div.scale.set(horizontal ? TILE_SIZE * 0.84 : 0.16, 0.03, horizontal ? 0.16 : TILE_SIZE * 0.84);
        this.previewGroup.add(div);
      } else {
        const dash = new THREE.Mesh(this.mats.unitBox, this.previewDividerMat);
        dash.position.set(wx, y + 0.095, wz);
        dash.scale.set(horizontal ? 0.65 : 0.08, 0.03, horizontal ? 0.08 : 0.65);
        this.previewGroup.add(dash);
      }
    } else {
      // Crisp white zebra-cross preview bars signaling automatic intersection connection!
      for (const offset of [-0.46, -0.15, 0.15, 0.46]) {
        const zBar = new THREE.Mesh(this.mats.unitBox, this.previewZebraMat);
        zBar.position.set(
          wx + (horizontal ? 0 : offset),
          y + 0.1,
          wz + (horizontal ? offset : 0),
        );
        zBar.scale.set(horizontal ? 0.34 : 0.14, 0.03, horizontal ? 0.14 : 0.34);
        this.previewGroup.add(zBar);
      }
    }
  }

  private getBrushCoords(center: GridCoord, size: 1 | 2 | 3): GridCoord[] {
    const offsets = size === 1 ? [0] : size === 2 ? [0, 1] : [-1, 0, 1];
    const coords: GridCoord[] = [];
    for (const dz of offsets) {
      for (const dx of offsets) {
        const nx = center.x + dx;
        const nz = center.z + dz;
        if (nx >= 0 && nx < GRID_SIZE && nz >= 0 && nz < GRID_SIZE) {
          coords.push({ x: nx, z: nz });
        }
      }
    }
    return coords;
  }

  private getInterpolatedLine(a: GridCoord, b: GridCoord): GridCoord[] {
    const points: GridCoord[] = [];
    let x0 = a.x;
    let z0 = a.z;
    const x1 = b.x;
    const z1 = b.z;
    const dx = Math.abs(x1 - x0);
    const dz = Math.abs(z1 - z0);
    const sx = x0 < x1 ? 1 : -1;
    const sz = z0 < z1 ? 1 : -1;
    let err = dx - dz;

    while (true) {
      points.push({ x: x0, z: z0 });
      if (x0 === x1 && z0 === z1) break;
      const e2 = err * 2;
      if (e2 > -dz) {
        err -= dz;
        x0 += sx;
      }
      if (e2 < dx) {
        err += dx;
        z0 += sz;
      }
    }
    return points;
  }

  private updateGhostPreview(): void {
    while (this.previewGroup.children.length > 0) {
      this.previewGroup.remove(this.previewGroup.children[0]);
    }

    if (this.isTitleScreen || this.activeTool === 'inspect' || this.cameraPanOverride) {
      this.callbacks.onDragPreview(null);
      return;
    }

    // Underground Pipe drag preview (dual blue+brown lines + 2-tile blue coverage footprint)
    if (isPipeBuildTool(this.activeTool) && this.pipeDragStart && this.pipeDragEnd) {
      const res = this.sim.computeStraightPipePath(this.pipeDragStart, this.pipeDragEnd);
      const horizontal =
        Math.abs(this.pipeDragEnd.x - this.pipeDragStart.x) >=
        Math.abs(this.pipeDragEnd.z - this.pipeDragStart.z);
      const mat = res.allValid ? this.previewValidMat : this.previewInvalidMat;
      const seenCov = new Set<string>();

      for (const seg of res.tiles) {
        const wx = this.gridToWorldX(seg.x);
        const wz = this.gridToWorldZ(seg.z);
        const bar = new THREE.Mesh(this.mats.unitBox, mat);
        bar.position.set(wx, -0.62, wz);
        bar.scale.set(
          horizontal ? TILE_SIZE * 0.98 : 0.66,
          0.22,
          horizontal ? 0.66 : TILE_SIZE * 0.98,
        );
        this.previewGroup.add(bar);

        // Preview 2-tile coverage halo around dragged pipe
        for (let dz = -2; dz <= 2; dz++) {
          for (let dx = -2; dx <= 2; dx++) {
            if (dx * dx + dz * dz > 5) continue;
            const cx = seg.x + dx;
            const cz = seg.z + dz;
            if (cx < 0 || cz < 0 || cx >= GRID_SIZE || cz >= GRID_SIZE) continue;
            const key = `${cx},${cz}`;
            if (seenCov.has(key)) continue;
            seenCov.add(key);
            const pad = new THREE.Mesh(this.mats.unitBox, this.policeFillMat);
            pad.position.set(this.gridToWorldX(cx), -0.02, this.gridToWorldZ(cz));
            pad.scale.set(TILE_SIZE * 0.94, 0.04, TILE_SIZE * 0.94);
            this.previewGroup.add(pad);
          }
        }
      }

      this.callbacks.onDragPreview({
        visible: true,
        cost: res.totalCost,
        valid: res.allValid,
        count: res.tiles.length,
        isBridge: false,
        roadLabel: 'Pipa Air & Limbah (Radius 2)',
        hasIntersection: false,
      });
      return;
    }

    // Road drag preview (2-Lane, 4-Lane Avenue, or Toll Road straight line + bridge + auto-intersection)
    if (isRoadBuildTool(this.activeTool) && this.roadDragStart && this.roadDragEnd) {
      const res = this.sim.computeStraightRoadPath(
        this.roadDragStart,
        this.roadDragEnd,
        this.activeTool,
      );
      const horizontal =
        Math.abs(this.roadDragEnd.x - this.roadDragStart.x) >=
        Math.abs(this.roadDragEnd.z - this.roadDragStart.z);
      const affordable = res.totalCost <= this.sim.money;
      let hasBridge = false;
      let hasIntersection = false;

      for (const seg of res.tiles) {
        if (seg.isBridge) hasBridge = true;
        if (seg.willIntersect) hasIntersection = true;
        const tile = this.sim.getTile(seg.x, seg.z);
        const y = seg.isBridge ? 0.64 : (tile?.elevation ?? 0) + 0.14;
        const segOk = seg.valid && affordable;
        this.addRoadGhostTile(
          seg.x,
          seg.z,
          y,
          segOk,
          this.activeTool,
          horizontal,
          seg.willIntersect,
        );
      }

      const baseLabel = TOOL_SPECS[this.activeTool].label;
      this.callbacks.onDragPreview({
        visible: true,
        cost: res.totalCost,
        valid: res.allValid,
        count: res.tiles.length,
        isBridge: hasBridge,
        roadLabel: hasBridge ? `${baseLabel} & Jembatan` : baseLabel,
        hasIntersection,
      });
      return;
    }

    // Live Zone Brush drag feedback banner
    if (this.isPaintingZones && isZoneBuildTool(this.activeTool)) {
      const label = `${TOOL_SPECS[this.activeTool].label} ${this.zoneBrushSize}×${this.zoneBrushSize}`;
      this.callbacks.onDragPreview({
        visible: true,
        cost: this.brushTotalCost,
        valid: true,
        count: this.brushPaintedCount,
        isBridge: false,
        roadLabel: label,
        hasIntersection: false,
      });
    } else if (this.isBulldozing && this.activeTool === 'bulldoze' && this.dragBulldozeCount > 0) {
      this.callbacks.onDragPreview({
        visible: true,
        cost: this.dragBulldozeRefund,
        valid: true,
        count: this.dragBulldozeCount,
        isBridge: false,
        roadLabel: this.isUndergroundActive() ? 'Hapus Pipa Bawah Tanah (50%)' : 'Buldoser (Refund 50%)',
        hasIntersection: false,
        isRefund: true,
      });
    } else {
      this.callbacks.onDragPreview(null);
    }

    if (!this.hoverCoord) {
      this.updateServiceCoverageRings();
      return;
    }
    const { x, z } = this.hoverCoord;
    const tile = this.sim.getTile(x, z);
    if (!tile) return;

    // Hover preview for "Atur Lalu Lintas" Intersection Mode
    if (this.activeTool === 'traffic_control') {
      const isInter = this.sim.isIntersectionTile(x, z);
      const mat = isInter ? this.previewValidMat : this.previewInvalidMat;
      const ghost = new THREE.Mesh(this.mats.unitBox, mat);
      ghost.position.set(this.gridToWorldX(x), tile.elevation + 0.16, this.gridToWorldZ(z));
      ghost.scale.set(TILE_SIZE * 0.96, 0.12, TILE_SIZE * 0.96);
      this.previewGroup.add(ghost);
      return;
    }

    // Hover preview for Underground Pipe Tool
    if (isPipeBuildTool(this.activeTool)) {
      const check = this.sim.canPlaceToolAt('water_pipe', x, z);
      const mat = check.valid ? this.previewValidMat : this.previewInvalidMat;
      const ghost = new THREE.Mesh(this.mats.unitBox, mat);
      ghost.position.set(this.gridToWorldX(x), -0.62, this.gridToWorldZ(z));
      ghost.scale.set(0.95, 0.24, 0.95);
      this.previewGroup.add(ghost);
      return;
    }

    // Multi-tile Zone Brush footprint preview (1×1, 2×2, or 3×3 translucent Green/Red cells)
    if (isZoneBuildTool(this.activeTool)) {
      const brushCoords = this.getBrushCoords(this.hoverCoord, this.zoneBrushSize);
      const ghostH = 0.24;
      for (const c of brushCoords) {
        const bt = this.sim.getTile(c.x, c.z);
        if (!bt) continue;
        const cCheck = this.sim.canPlaceToolAt(this.activeTool, c.x, c.z);
        const mat = cCheck.valid ? this.previewValidMat : this.previewInvalidMat;
        const ghost = new THREE.Mesh(this.mats.unitBox, mat);
        ghost.position.set(
          this.gridToWorldX(c.x),
          bt.elevation + ghostH * 0.5 + 0.06,
          this.gridToWorldZ(c.z),
        );
        ghost.scale.set(TILE_SIZE * 0.94, ghostH, TILE_SIZE * 0.94);
        this.previewGroup.add(ghost);

        const wire = new THREE.Mesh(this.mats.unitBox, this.previewWireMat);
        wire.position.copy(ghost.position);
        wire.scale.copy(ghost.scale);
        this.previewGroup.add(wire);
      }
      return;
    }

    const check = this.sim.canPlaceToolAt(this.activeTool, x, z);

    // Live translucent Green/Red hover preview for Road Tools (even before dragging!)
    if (isRoadBuildTool(this.activeTool)) {
      const nb = this.sim.getRoadNeighbors(x, z);
      const nbCount = Number(nb.n) + Number(nb.s) + Number(nb.e) + Number(nb.w);
      const horizontal = nb.e || nb.w ? true : !(nb.n || nb.s);
      const willIntersect = isDrivable(tile.type) || nbCount >= 2;
      const y = tile.isRiverBed ? 0.64 : tile.elevation + 0.14;
      this.addRoadGhostTile(x, z, y, check.valid, this.activeTool, horizontal, willIntersect);
      return;
    }

    // Multi-tile Footprint Ghost Preview (2x2 & 3x3: IPAL, Waste, Alun-Alun, Kolam Renang, Museum, Stadion)
    const footprint = getToolFootprint(this.activeTool);
    if (footprint > 1) {
      const mat = check.valid ? this.previewValidMat : this.previewInvalidMat;
      const { h: ghostH } = getPreviewDimensions(this.activeTool as TileData['type']);
      const offset = (footprint - 1) * TILE_SIZE * 0.5;
      const ghost = new THREE.Mesh(this.mats.unitBox, mat);
      ghost.position.set(
        this.gridToWorldX(x) + offset,
        tile.elevation + ghostH * 0.5 + 0.06,
        this.gridToWorldZ(z) + offset,
      );
      ghost.scale.set(TILE_SIZE * (footprint - 0.06), ghostH, TILE_SIZE * (footprint - 0.06));
      this.previewGroup.add(ghost);

      const wire = new THREE.Mesh(this.mats.unitBox, this.previewWireMat);
      wire.position.copy(ghost.position);
      wire.scale.copy(ghost.scale);
      this.previewGroup.add(wire);
      this.updateServiceCoverageRings();
      return;
    }

    // Underground Bulldozer highlights underground pipes at pipe depth
    if (this.activeTool === 'bulldoze' && this.isUndergroundActive()) {
      const mat = tile.hasPipe ? this.previewValidMat : this.previewInvalidMat;
      const ghost = new THREE.Mesh(this.mats.unitBox, mat);
      ghost.position.set(this.gridToWorldX(x), -0.58, this.gridToWorldZ(z));
      ghost.scale.set(TILE_SIZE * 0.85, 0.36, TILE_SIZE * 0.85);
      this.previewGroup.add(ghost);
      return;
    }

    const mat = check.valid ? this.previewValidMat : this.previewInvalidMat;
    const targetType = this.activeTool === 'bulldoze' ? 'empty' : this.activeTool;

    const { h } = getPreviewDimensions(targetType as TileData['type']);
    const yBase = tile.elevation;
    const ghostH = this.activeTool === 'bulldoze' ? 0.45 : h;

    const ghost = new THREE.Mesh(this.mats.unitBox, mat);
    ghost.position.set(this.gridToWorldX(x), yBase + ghostH * 0.5 + 0.06, this.gridToWorldZ(z));
    ghost.scale.set(TILE_SIZE * 0.94, ghostH, TILE_SIZE * 0.94);
    this.previewGroup.add(ghost);

    const wire = new THREE.Mesh(this.mats.unitBox, this.previewWireMat);
    wire.position.copy(ghost.position);
    wire.scale.copy(ghost.scale);
    this.previewGroup.add(wire);

    this.updateServiceCoverageRings();
  }

  /** Refresh cached 3D roof anchor positions for Tax > 13%, Water/Sewage, and Garbage > 80% warnings */
  public refreshTaxWarnings(): void {
    this.warningAnchors.length = 0;
    this.waterWarningAnchors.length = 0;
    this.garbageWarningAnchors.length = 0;
    for (let z = 0; z < GRID_SIZE; z++) {
      for (let x = 0; x < GRID_SIZE; x++) {
        const t = this.sim.grid[z][x];
        if (t.constructionProgress < 1) continue;
        if (!t.highTaxWarning && !t.waterWarning && !t.garbageWarning) continue;
        const roofOffset =
          t.type === 'commercial'
            ? t.level === 3
              ? 6.1
              : t.level === 2
                ? 3.7
                : 2.1
            : t.type === 'residential'
              ? t.level === 3
                ? 5.3
                : t.level === 2
                  ? 3.1
                  : 1.9
              : t.level === 3
                ? 3.8
                : t.level === 2
                  ? 2.8
                  : 1.8;
        const wx = this.gridToWorldX(x);
        const wz = this.gridToWorldZ(z);
        const activeCount =
          Number(t.highTaxWarning) + Number(t.waterWarning) + Number(t.garbageWarning);
        let slotIdx = 0;
        const nextOffsetX = () => {
          const offset = (slotIdx - (activeCount - 1) * 0.5) * 0.78;
          slotIdx++;
          return offset;
        };
        if (t.highTaxWarning && this.warningAnchors.length < MAX_WARNINGS) {
          this.warningAnchors.push({
            x: wx + nextOffsetX(),
            y: t.elevation + roofOffset,
            z: wz,
            phase: x * 0.7 + z * 1.1,
          });
        }
        if (t.waterWarning && this.waterWarningAnchors.length < MAX_WARNINGS) {
          this.waterWarningAnchors.push({
            x: wx + nextOffsetX(),
            y: t.elevation + roofOffset,
            z: wz,
            phase: x * 0.9 + z * 0.6 + 1.5,
          });
        }
        if (t.garbageWarning && this.garbageWarningAnchors.length < MAX_WARNINGS) {
          this.garbageWarningAnchors.push({
            x: wx + nextOffsetX(),
            y: t.elevation + roofOffset,
            z: wz,
            phase: x * 0.8 + z * 0.9 + 2.8,
          });
        }
      }
    }
    this.updateTaxWarningIcons();
  }

  private updateTaxWarningIcons(): void {
    const camQuat = this.camera.quaternion;

    const taxCount = this.warningAnchors.length;
    if (taxCount === 0) {
      if (this.warningMesh.count !== 0) {
        this.warningMesh.count = 0;
        this.warningMesh.instanceMatrix.needsUpdate = true;
      }
    } else {
      for (let i = 0; i < taxCount; i++) {
        const a = this.warningAnchors[i];
        const bob = Math.sin(this.elapsedTime * 3.8 + a.phase) * 0.16;
        const pulse = 0.94 + Math.sin(this.elapsedTime * 5.2 + a.phase) * 0.08;
        _pos.set(a.x, a.y + bob, a.z);
        _scale.setScalar(pulse);
        _mat4.compose(_pos, camQuat, _scale);
        this.warningMesh.setMatrixAt(i, _mat4);
      }
      this.warningMesh.count = taxCount;
      this.warningMesh.instanceMatrix.needsUpdate = true;
    }

    const waterCount = this.waterWarningAnchors.length;
    if (waterCount === 0) {
      if (this.waterWarningMesh.count !== 0) {
        this.waterWarningMesh.count = 0;
        this.waterWarningMesh.instanceMatrix.needsUpdate = true;
      }
    } else {
      for (let i = 0; i < waterCount; i++) {
        const a = this.waterWarningAnchors[i];
        const bob = Math.sin(this.elapsedTime * 3.4 + a.phase) * 0.16;
        const pulse = 0.92 + Math.sin(this.elapsedTime * 4.6 + a.phase) * 0.08;
        _pos.set(a.x, a.y + bob, a.z);
        _scale.setScalar(pulse);
        _mat4.compose(_pos, camQuat, _scale);
        this.waterWarningMesh.setMatrixAt(i, _mat4);
      }
      this.waterWarningMesh.count = waterCount;
      this.waterWarningMesh.instanceMatrix.needsUpdate = true;
    }

    const garbageCount = this.garbageWarningAnchors.length;
    if (garbageCount === 0) {
      if (this.garbageWarningMesh.count !== 0) {
        this.garbageWarningMesh.count = 0;
        this.garbageWarningMesh.instanceMatrix.needsUpdate = true;
      }
    } else {
      for (let i = 0; i < garbageCount; i++) {
        const a = this.garbageWarningAnchors[i];
        const bob = Math.sin(this.elapsedTime * 3.6 + a.phase) * 0.16;
        const pulse = 0.93 + Math.sin(this.elapsedTime * 4.9 + a.phase) * 0.08;
        _pos.set(a.x, a.y + bob, a.z);
        _scale.setScalar(pulse);
        _mat4.compose(_pos, camQuat, _scale);
        this.garbageWarningMesh.setMatrixAt(i, _mat4);
      }
      this.garbageWarningMesh.count = garbageCount;
      this.garbageWarningMesh.instanceMatrix.needsUpdate = true;
    }
  }

  private addServiceRadiusDisc(
    gx: number,
    gz: number,
    elevation: number,
    radiusTiles: number,
    kind: 'police' | 'fire' | 'hospital' | 'recreation',
    footprint: 1 | 2 | 3 = 1,
  ): void {
    const worldRadius = radiusTiles * TILE_SIZE;
    const centerShift = (footprint - 1) * TILE_SIZE * 0.5;
    const wx = this.gridToWorldX(gx) + centerShift;
    const wz = this.gridToWorldZ(gz) + centerShift;
    const wy = elevation + 0.17;
    const fillMat =
      kind === 'police'
        ? this.policeFillMat
        : kind === 'fire'
          ? this.fireFillMat
          : kind === 'hospital'
            ? this.hospitalFillMat
            : this.recreationFillMat;
    const ringMat =
      kind === 'police'
        ? this.policeRingMat
        : kind === 'fire'
          ? this.fireRingMat
          : kind === 'hospital'
            ? this.hospitalRingMat
            : this.recreationRingMat;

    const disc = new THREE.Mesh(this.unitDiscGeo, fillMat);
    disc.position.set(wx, wy, wz);
    disc.scale.setScalar(worldRadius);
    this.serviceRadiusGroup.add(disc);

    const ring = new THREE.Mesh(this.unitRingGeo, ringMat);
    ring.position.set(wx, wy + 0.02, wz);
    ring.scale.setScalar(worldRadius);
    this.serviceRadiusGroup.add(ring);
  }

  private updateServiceCoverageRings(): void {
    while (this.serviceRadiusGroup.children.length > 0) {
      this.serviceRadiusGroup.remove(this.serviceRadiusGroup.children[0]);
    }

    const isServiceTool =
      this.activeTool === 'police' ||
      this.activeTool === 'fire' ||
      this.activeTool === 'hospital';
    const isRecTool = isRecreationFacility(this.activeTool as TileData['type']);

    const inspectedTile = this.selectedCoord
      ? this.sim.resolveAnchorTile(this.selectedCoord.x, this.selectedCoord.z)
      : null;
    const inspectedService =
      inspectedTile &&
      (inspectedTile.type === 'police' ||
        inspectedTile.type === 'fire' ||
        inspectedTile.type === 'hospital')
        ? inspectedTile
        : null;
    const inspectedRec =
      inspectedTile && isRecreationFacility(inspectedTile.type) ? inspectedTile : null;

    // 1. Show all Police, Fire, and Hospital coverage rings when Services Info View is active
    if (this.activeOverlay === 'services') {
      for (let z = 0; z < GRID_SIZE; z++) {
        for (let x = 0; x < GRID_SIZE; x++) {
          const t = this.sim.grid[z][x];
          if (t.type === 'police') {
            this.addServiceRadiusDisc(x, z, t.elevation, TOOL_SPECS.police.serviceRadius ?? 8, 'police');
          } else if (t.type === 'fire') {
            this.addServiceRadiusDisc(x, z, t.elevation, TOOL_SPECS.fire.serviceRadius ?? 8, 'fire');
          } else if (t.type === 'hospital') {
            this.addServiceRadiusDisc(x, z, t.elevation, TOOL_SPECS.hospital.serviceRadius ?? 9, 'hospital');
          }
        }
      }
      return;
    }

    // 2. When placing Police/Fire/Hospital, show existing stations of that type + live hover radius
    if (isServiceTool) {
      const kind = this.activeTool as 'police' | 'fire' | 'hospital';
      const radius = TOOL_SPECS[kind].serviceRadius ?? 8;
      for (let z = 0; z < GRID_SIZE; z++) {
        for (let x = 0; x < GRID_SIZE; x++) {
          const t = this.sim.grid[z][x];
          if (t.type === kind) {
            this.addServiceRadiusDisc(x, z, t.elevation, radius, kind);
          }
        }
      }
      if (this.hoverCoord) {
        const ht = this.sim.getTile(this.hoverCoord.x, this.hoverCoord.z);
        if (ht) {
          this.addServiceRadiusDisc(ht.x, ht.z, ht.elevation, radius, kind);
        }
      }
      return;
    }

    // 2b. When placing any of the 5 Taman & Rekreasi facilities, show translucent green radius preview!
    if (isRecTool) {
      const recType = this.activeTool as TileData['type'];
      const radius = TOOL_SPECS[this.activeTool]?.serviceRadius ?? 5;
      const fp = getToolFootprint(this.activeTool);
      for (let z = 0; z < GRID_SIZE; z++) {
        for (let x = 0; x < GRID_SIZE; x++) {
          const t = this.sim.grid[z][x];
          if (t.type === recType) {
            this.addServiceRadiusDisc(x, z, t.elevation, radius, 'recreation', fp);
          }
        }
      }
      if (this.hoverCoord) {
        const ht = this.sim.getTile(this.hoverCoord.x, this.hoverCoord.z);
        if (ht) {
          this.addServiceRadiusDisc(ht.x, ht.z, ht.elevation, radius, 'recreation', fp);
        }
      }
      return;
    }

    // 3. When inspecting an existing Police/Fire/Hospital or Recreation facility, display its coverage disc!
    if (inspectedService) {
      const kind = inspectedService.type as 'police' | 'fire' | 'hospital';
      const radius = TOOL_SPECS[kind].serviceRadius ?? 8;
      this.addServiceRadiusDisc(
        inspectedService.x,
        inspectedService.z,
        inspectedService.elevation,
        radius,
        kind,
      );
    } else if (inspectedRec) {
      const radius = TOOL_SPECS[inspectedRec.type as BuildTool]?.serviceRadius ?? 5;
      const fp = getBuildingFootprint(inspectedRec.type);
      this.addServiceRadiusDisc(
        inspectedRec.x,
        inspectedRec.z,
        inspectedRec.elevation,
        radius,
        'recreation',
        fp,
      );
    }
  }

  private updateSelectionRing(): void {
    if (!this.selectedCoord) {
      this.selectionRing.visible = false;
      this.updateServiceCoverageRings();
      return;
    }
    const tile = this.sim.resolveAnchorTile(this.selectedCoord.x, this.selectedCoord.z);
    if (!tile) {
      this.selectionRing.visible = false;
      this.updateServiceCoverageRings();
      return;
    }
    this.selectionRing.visible = true;
    const fp = getBuildingFootprint(tile.type);
    const offset = (fp - 1) * TILE_SIZE * 0.5;
    const wy = tile.type === 'bridge' ? 0.68 : tile.elevation + 0.14;
    this.selectionRing.position.set(
      this.gridToWorldX(tile.x) + offset,
      wy,
      this.gridToWorldZ(tile.z) + offset,
    );
    this.selectionRing.scale.setScalar(fp);
    this.updateServiceCoverageRings();
  }

  // ==================== PUBLIC CONTROLS API ====================

  public setTool(tool: BuildTool): void {
    const prevUnder = this.isUndergroundActive();
    this.activeTool = tool;
    this.roadDragStart = null;
    this.roadDragEnd = null;
    this.pipeDragStart = null;
    this.pipeDragEnd = null;
    this.isPaintingZones = false;
    this.lastBrushCoord = null;
    this.isBulldozing = false;
    this.lastBulldozeCoord = null;
    this.cameraPanOverride = false;
    if (tool !== 'inspect') {
      this.selectedCoord = null;
      this.updateSelectionRing();
      this.callbacks.onInspectTile(null);
    }
    if (prevUnder !== this.isUndergroundActive()) {
      this.dirtyOverlay = true;
    }
    this.trafficControlMarkerMesh.visible =
      !this.isUndergroundActive() && this.activeTool === 'traffic_control';
    this.updateGhostPreview();
    this.updateServiceCoverageRings();
  }

  public setUndergroundMode(enabled: boolean): void {
    if (this.undergroundMode === enabled) return;
    this.undergroundMode = enabled;
    this.dirtyOverlay = true;
    this.updateGhostPreview();
  }

  public setZoneBrushSize(size: 1 | 2 | 3): void {
    this.zoneBrushSize = size;
    this.updateGhostPreview();
  }

  public setCameraPanOverride(panOnly: boolean): void {
    this.cameraPanOverride = panOnly;
    this.roadDragStart = null;
    this.roadDragEnd = null;
    this.pipeDragStart = null;
    this.pipeDragEnd = null;
    this.isPaintingZones = false;
    this.lastBrushCoord = null;
    this.isBulldozing = false;
    this.lastBulldozeCoord = null;
    this.updateGhostPreview();
  }

  public setOverlay(overlay: InfoOverlay): void {
    this.activeOverlay = overlay;
    this.dirtyOverlay = true;
  }

  public setSpeed(speed: SimSpeed): void {
    this.simSpeed = speed;
  }

  public startGameplay(): void {
    this.isTitleScreen = false;
    this.desiredTarget.set(6, 0, 0);
    this.desiredDistance = 42;
    this.desiredPolar = 0.86;
    this.desiredAzimuth = 0.42;
  }

  public clearSelection(): void {
    this.selectedCoord = null;
    this.updateSelectionRing();
  }

  public zoomBy(delta: number): void {
    this.desiredDistance = THREE.MathUtils.clamp(this.desiredDistance + delta, 8, 210);
  }

  public rotateBy(deltaRad: number): void {
    this.desiredAzimuth += deltaRad;
  }

  public tiltBy(deltaRad: number): void {
    this.desiredPolar = THREE.MathUtils.clamp(this.desiredPolar + deltaRad, 0.36, 1.18);
  }

  public focusCityRegion(region: 'west' | 'bridge' | 'east' | 'overview'): void {
    if (region === 'west') {
      // Kota 1 (Kota Nusantara Barat)
      this.desiredTarget.set(-8, 0, -1);
      this.desiredDistance = 24;
      this.desiredPolar = 0.82;
      this.desiredAzimuth = 0.56;
    } else if (region === 'bridge') {
      // Jembatan Merah-Putih (Intercity Cable-Stayed Bridge)
      this.desiredTarget.set(14, 0, -1);
      this.desiredDistance = 22;
      this.desiredPolar = 0.92;
      this.desiredAzimuth = 0.68;
    } else if (region === 'east') {
      // Kota 2 (Kota Bahari Timur)
      this.desiredTarget.set(23, 0, 2);
      this.desiredDistance = 24;
      this.desiredPolar = 0.82;
      this.desiredAzimuth = -0.45;
    } else {
      // Full intercity corridor overview
      this.desiredTarget.set(6, 0, 0);
      this.desiredDistance = 42;
      this.desiredPolar = 0.86;
      this.desiredAzimuth = 0.42;
    }
  }

  public resetCamera(): void {
    this.focusCityRegion('overview');
  }

  // ==================== INPUT & MULTI-TOUCH HANDLERS ====================

  private raycastGrid(clientX: number, clientY: number): GridCoord | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.ndc, this.camera);
    const hit = this.raycaster.ray.intersectPlane(_groundPlane, _rayOrigin);
    if (!hit) return null;
    return this.worldToGrid(hit.x, hit.z);
  }

  /** Accurate 3D mesh hit-test for Inspect mode so tapping upper floors of tall buildings hits the exact building */
  private raycastInspectTile(clientX: number, clientY: number): GridCoord | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.ndc, this.camera);
    const targets =
      this.visibleChunkGroups.length > 0 ? this.visibleChunkGroups : this.buildingsGroup.children;
    const hits = this.raycaster.intersectObjects(targets, true);
    for (let i = 0; i < hits.length; i++) {
      let obj: THREE.Object3D | null = hits[i].object;
      while (obj && obj !== this.buildingsGroup) {
        if (typeof obj.userData.tileX === 'number' && typeof obj.userData.tileZ === 'number') {
          return { x: obj.userData.tileX, z: obj.userData.tileZ };
        }
        obj = obj.parent;
      }
    }

    const hit = this.raycaster.ray.intersectPlane(_groundPlane, _rayOrigin);
    if (!hit) return null;
    return this.worldToGrid(hit.x, hit.z);
  }

  private panCameraByPixels(dx: number, dy: number): void {
    const scale = this.camDistance * 0.0018;
    const sinA = Math.sin(this.camAzimuth);
    const cosA = Math.cos(this.camAzimuth);
    // Screen right = (cosA, 0, -sinA), Screen forward = (-sinA, 0, -cosA)
    this.desiredTarget.x -= (dx * cosA + dy * sinA) * scale;
    this.desiredTarget.z -= (-dx * sinA + dy * cosA) * scale;
    // Unrestricted open-world exploration across the entire 920-unit terrain
    const lim = 380;
    this.desiredTarget.x = THREE.MathUtils.clamp(this.desiredTarget.x, -lim, lim);
    this.desiredTarget.z = THREE.MathUtils.clamp(this.desiredTarget.z, -lim, lim);
  }

  private bindEvents(): void {
    const el = this.renderer.domElement;

    el.addEventListener('pointerdown', this.onPointerDown);
    el.addEventListener('pointermove', this.onPointerMove);
    el.addEventListener('pointerup', this.onPointerUp);
    el.addEventListener('pointercancel', this.onPointerUp);
    el.addEventListener('wheel', this.onWheel, { passive: false });
    el.addEventListener('contextmenu', this.onContextMenu);
    el.addEventListener('webglcontextlost', this.onContextLost);
    el.addEventListener('webglcontextrestored', this.onContextRestored);

    window.addEventListener('resize', this.onResize);
    window.addEventListener('orientationchange', this.onOrientationChange);
    window.visualViewport?.addEventListener('resize', this.onResize);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => {
        if (!this.disposed) this.onResize();
      });
      this.resizeObserver.observe(this.container);
    }
  }

  private onContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  private onContextLost = (e: Event): void => {
    e.preventDefault();
    this.contextLost = true;
  };

  private onContextRestored = (): void => {
    this.contextLost = false;
    this.dirtyVisuals = true;
  };

  private onPointerDown = (e: PointerEvent): void => {
    if (this.isTitleScreen) return;
    const el = this.renderer.domElement;
    try {
      el.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }

    this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    // Multi-touch (2 fingers -> pinch zoom + 2-finger rotate/tilt + pan)
    if (this.activePointers.size === 2) {
      this.roadDragStart = null;
      this.roadDragEnd = null;
      this.pipeDragStart = null;
      this.pipeDragEnd = null;
      this.isPaintingZones = false;
      this.lastBrushCoord = null;
      this.isBulldozing = false;
      this.lastBulldozeCoord = null;
      this.isDraggingCamera = false;
      this.updateGhostPreview();
      const pts = Array.from(this.activePointers.values());
      this.prevPinchDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      this.prevPinchAngle = Math.atan2(pts[1].y - pts[0].y, pts[1].x - pts[0].x);
      this.prevPinchMid = { x: (pts[0].x + pts[1].x) * 0.5, y: (pts[0].y + pts[1].y) * 0.5 };
      return;
    }

    if (this.activePointers.size > 2) return;

    this.primaryPointerId = e.pointerId;
    this.dragStartScreen = { x: e.clientX, y: e.clientY };
    this.lastScreen = { x: e.clientX, y: e.clientY };

    // Right or Middle mouse button -> Orbit / Pan camera
    if (e.button === 2) {
      this.isRightDragging = true;
      return;
    }
    if (e.button === 1) {
      this.isDraggingCamera = true;
      return;
    }

    const coord = this.raycastGrid(e.clientX, e.clientY);
    this.hoverCoord = coord;

    // Inspect mode, Traffic Control mode, or Camera Pan toggle -> 1-finger drag pans, short tap activates
    if (
      this.activeTool === 'inspect' ||
      this.activeTool === 'traffic_control' ||
      this.cameraPanOverride
    ) {
      this.isDraggingCamera = true;
      return;
    }

    if (!coord) return;

    if (isPipeBuildTool(this.activeTool)) {
      this.pipeDragStart = coord;
      this.pipeDragEnd = coord;
      this.updateGhostPreview();
    } else if (isRoadBuildTool(this.activeTool)) {
      this.roadDragStart = coord;
      this.roadDragEnd = coord;
      this.updateGhostPreview();
    } else if (isZoneBuildTool(this.activeTool)) {
      this.isPaintingZones = true;
      this.lastBrushCoord = coord;
      this.brushPaintedCount = 0;
      this.brushTotalCost = 0;
      const brushTiles = this.getBrushCoords(coord, this.zoneBrushSize);
      const res = this.sim.applyZoneBrush(this.activeTool, brushTiles, false);
      this.brushPaintedCount += res.painted;
      this.brushTotalCost += res.totalCost;
      this.updateGhostPreview();
    } else if (this.activeTool === 'bulldoze') {
      this.isBulldozing = true;
      this.lastBulldozeCoord = coord;
      this.dragBulldozeCount = 0;
      this.dragBulldozeRefund = 0;
      if (this.isUndergroundActive()) {
        this.sim.bulldozePipeAt(coord.x, coord.z, false);
      } else {
        this.sim.applyToolAt('bulldoze', coord.x, coord.z, false);
      }
      this.updateGhostPreview();
    } else {
      // Single-placement civic/utility/park: show ghost while holding, place on release
      this.updateGhostPreview();
    }
  };

  private onPointerMove = (e: PointerEvent): void => {
    if (this.isTitleScreen) return;

    if (this.activePointers.has(e.pointerId)) {
      this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }

    // 2-finger gesture: pinch to zoom + twist to rotate + vertical drag to tilt + midpoint pan
    if (this.activePointers.size === 2) {
      const pts = Array.from(this.activePointers.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const angle = Math.atan2(pts[1].y - pts[0].y, pts[1].x - pts[0].x);
      const mid = { x: (pts[0].x + pts[1].x) * 0.5, y: (pts[0].y + pts[1].y) * 0.5 };

      if (this.prevPinchDist > 1) {
        const zoomDelta = (this.prevPinchDist - dist) * Math.max(0.085, this.desiredDistance * 0.0022);
        this.desiredDistance = THREE.MathUtils.clamp(this.desiredDistance + zoomDelta, 8, 210);
      }

      let dAngle = angle - this.prevPinchAngle;
      if (dAngle > Math.PI) dAngle -= Math.PI * 2;
      if (dAngle < -Math.PI) dAngle += Math.PI * 2;
      if (Math.abs(dAngle) < 0.45) {
        this.desiredAzimuth -= dAngle * 1.1;
      }

      const mdx = mid.x - this.prevPinchMid.x;
      const mdy = mid.y - this.prevPinchMid.y;
      // Gentle pan + subtle tilt when sliding two fingers
      this.panCameraByPixels(mdx * 0.85, mdy * 0.55);
      this.desiredPolar = THREE.MathUtils.clamp(this.desiredPolar - mdy * 0.0022, 0.36, 1.18);

      this.prevPinchDist = dist;
      this.prevPinchAngle = angle;
      this.prevPinchMid = mid;
      return;
    }

    if (this.isRightDragging && e.pointerId === this.primaryPointerId) {
      const dx = e.clientX - this.lastScreen.x;
      const dy = e.clientY - this.lastScreen.y;
      this.desiredAzimuth -= dx * 0.0065;
      this.desiredPolar = THREE.MathUtils.clamp(this.desiredPolar - dy * 0.0055, 0.36, 1.18);
      this.lastScreen = { x: e.clientX, y: e.clientY };
      return;
    }

    if (this.isDraggingCamera && e.pointerId === this.primaryPointerId) {
      const dx = e.clientX - this.lastScreen.x;
      const dy = e.clientY - this.lastScreen.y;
      this.panCameraByPixels(dx, dy);
      this.lastScreen = { x: e.clientX, y: e.clientY };
      return;
    }

    // Active build drag or hover preview (throttled for 60fps smoothness)
    const now = performance.now();
    if (e.pointerId !== this.primaryPointerId && now - this.lastHoverRaycast < 35) return;
    this.lastHoverRaycast = now;

    const coord = this.raycastGrid(e.clientX, e.clientY);
    this.hoverCoord = coord;

    if (e.pointerId === this.primaryPointerId && coord) {
      if (isPipeBuildTool(this.activeTool) && this.pipeDragStart) {
        this.pipeDragEnd = coord;
      } else if (isRoadBuildTool(this.activeTool) && this.roadDragStart) {
        this.roadDragEnd = coord;
      } else if (this.isPaintingZones && isZoneBuildTool(this.activeTool)) {
        if (
          !this.lastBrushCoord ||
          this.lastBrushCoord.x !== coord.x ||
          this.lastBrushCoord.z !== coord.z
        ) {
          const line = this.lastBrushCoord
            ? this.getInterpolatedLine(this.lastBrushCoord, coord)
            : [coord];
          const batch: GridCoord[] = [];
          for (const pt of line) {
            const stamp = this.getBrushCoords(pt, this.zoneBrushSize);
            for (let i = 0; i < stamp.length; i++) {
              batch.push(stamp[i]);
            }
          }
          const res = this.sim.applyZoneBrush(this.activeTool, batch, true);
          this.brushPaintedCount += res.painted;
          this.brushTotalCost += res.totalCost;
          this.lastBrushCoord = coord;
        }
      } else if (this.isBulldozing && this.activeTool === 'bulldoze') {
        if (
          !this.lastBulldozeCoord ||
          this.lastBulldozeCoord.x !== coord.x ||
          this.lastBulldozeCoord.z !== coord.z
        ) {
          const line = this.lastBulldozeCoord
            ? this.getInterpolatedLine(this.lastBulldozeCoord, coord)
            : [coord];
          const under = this.isUndergroundActive();
          for (const pt of line) {
            if (under) {
              this.sim.bulldozePipeAt(pt.x, pt.z, true);
            } else {
              this.sim.applyToolAt('bulldoze', pt.x, pt.z, true);
            }
          }
          this.lastBulldozeCoord = coord;
        }
      }
    }

    this.updateGhostPreview();
  };

  private onPointerUp = (e: PointerEvent): void => {
    this.activePointers.delete(e.pointerId);
    if (this.activePointers.size < 2) {
      this.prevPinchDist = 0;
    }

    if (e.pointerId !== this.primaryPointerId) return;

    const moved = Math.hypot(
      e.clientX - this.dragStartScreen.x,
      e.clientY - this.dragStartScreen.y,
    );

    if (this.isRightDragging) {
      this.isRightDragging = false;
      this.primaryPointerId = null;
      return;
    }

    if (this.isDraggingCamera) {
      this.isDraggingCamera = false;
      // Short tap in Traffic Control mode -> Cycle intersection between APILL / STOP / Priority!
      if (moved < 12 && this.activeTool === 'traffic_control' && !this.cameraPanOverride) {
        const coord = this.raycastGrid(e.clientX, e.clientY);
        if (coord) {
          this.sim.cycleIntersectionControl(coord.x, coord.z);
          this.rebuildCityVisuals();
        }
      } else if (moved < 12 && this.activeTool === 'inspect' && !this.cameraPanOverride) {
        // Short tap in Inspect mode -> Inspect tapped building or road!
        const coord = this.raycastInspectTile(e.clientX, e.clientY);
        const tile = coord ? this.sim.resolveAnchorTile(coord.x, coord.z) : null;
        if (tile && tile.type !== 'empty' && tile.type !== 'river') {
          this.selectedCoord = { x: tile.x, z: tile.z };
          this.updateSelectionRing();
          this.callbacks.onInspectTile(tile);
        } else {
          this.selectedCoord = null;
          this.updateSelectionRing();
          this.callbacks.onInspectTile(null);
        }
      }
      this.primaryPointerId = null;
      return;
    }

    // Complete underground pipe drag
    if (isPipeBuildTool(this.activeTool) && this.pipeDragStart && this.pipeDragEnd) {
      this.sim.buildPipeLine(this.pipeDragStart, this.pipeDragEnd);
      this.pipeDragStart = null;
      this.pipeDragEnd = null;
      this.updateGhostPreview();
    } else if (isRoadBuildTool(this.activeTool) && this.roadDragStart && this.roadDragEnd) {
      this.sim.buildRoadLine(this.roadDragStart, this.roadDragEnd, this.activeTool);
      this.roadDragStart = null;
      this.roadDragEnd = null;
      this.updateGhostPreview();
    } else if (this.isPaintingZones) {
      if (this.brushPaintedCount > 0) {
        this.sim.saveToStorage();
      }
      this.isPaintingZones = false;
      this.lastBrushCoord = null;
      this.brushPaintedCount = 0;
      this.brushTotalCost = 0;
      this.updateGhostPreview();
    } else if (this.isBulldozing) {
      if (this.dragBulldozeCount > 1 && this.dragBulldozeRefund > 0) {
        this.sim.pushNotification(
          this.isUndergroundActive()
            ? `Hapus ${this.dragBulldozeCount} petak pipa: +$${this.dragBulldozeRefund} (refund 50%)`
            : `Buldoser ${this.dragBulldozeCount} petak: +$${this.dragBulldozeRefund} (pengembalian 50%)`,
          'success',
        );
      }
      this.isBulldozing = false;
      this.lastBulldozeCoord = null;
      this.dragBulldozeCount = 0;
      this.dragBulldozeRefund = 0;
      this.updateGhostPreview();
    } else if (
      this.activeTool !== 'inspect' &&
      !isZoneBuildTool(this.activeTool) &&
      !isPipeBuildTool(this.activeTool) &&
      this.activeTool !== 'bulldoze'
    ) {
      // Single-placement building
      const coord = this.raycastGrid(e.clientX, e.clientY);
      if (coord) {
        this.sim.applyToolAt(this.activeTool, coord.x, coord.z);
      }
      this.updateGhostPreview();
    }

    this.primaryPointerId = null;
  };

  private onWheel = (e: WheelEvent): void => {
    if (this.isTitleScreen) return;
    e.preventDefault();
    const step = Math.max(0.025, this.desiredDistance * 0.0011);
    this.desiredDistance = THREE.MathUtils.clamp(
      this.desiredDistance + e.deltaY * step,
      8,
      210,
    );
  };

  private onKeyDown = (e: KeyboardEvent): void => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    this.heldKeys.add(e.code);
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.heldKeys.delete(e.code);
  };

  private onBlur = (): void => {
    this.heldKeys.clear();
    this.activePointers.clear();
    this.isDraggingCamera = false;
    this.isRightDragging = false;
    this.pipeDragStart = null;
    this.pipeDragEnd = null;
    this.isPaintingZones = false;
    this.lastBrushCoord = null;
    this.isBulldozing = false;
    this.lastBulldozeCoord = null;
    this.primaryPointerId = null;
  };

  private onResize = (): void => {
    const { width, height } = this.getViewportSize();
    this.basePixelRatio = this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.5);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.applyEffectivePixelRatio();
    this.renderer.setSize(width, height, false);
  };

  private onOrientationChange = (): void => {
    this.onResize();
    if (this.orientationResizeTimer !== null) {
      window.clearTimeout(this.orientationResizeTimer);
    }
    // Android Chrome / Capacitor / TWA WebViews may finish updating dvh one beat after orientationchange
    this.orientationResizeTimer = window.setTimeout(() => {
      this.orientationResizeTimer = null;
      if (!this.disposed) this.onResize();
    }, 140);
  };

  /** Per-chunk O(36) Frustum Culling so dense full-map scenes skip off-screen buildings cleanly */
  private updateChunkFrustumCulling(): void {
    this.camera.updateMatrixWorld();
    _projScreenMat.multiplyMatrices(
      this.camera.projectionMatrix,
      this.camera.matrixWorldInverse,
    );
    _frustum.setFromProjectionMatrix(_projScreenMat);

    this.visibleChunkGroups.length = 0;
    for (let i = 0; i < this.buildingChunks.length; i++) {
      const chunk = this.buildingChunks[i];
      const isVisible = chunk.group.children.length > 0 && _frustum.intersectsBox(chunk.box);
      chunk.group.visible = isVisible;
      if (isVisible) {
        this.visibleChunkGroups.push(chunk.group);
      }
    }
  }

  /** Automatic Dynamic Resolution Scaling: steps pixelRatio down smoothly if FPS drops below 45 on dense maps */
  private updateDynamicResolution(rawDt: number): void {
    if (this.isSoftwareGl || this.contextLost || this.isTitleScreen || rawDt <= 0 || rawDt > 0.25) {
      return;
    }
    this.fpsAccumTime += rawDt;
    this.fpsAccumFrames++;
    if (this.fpsAccumTime < 0.75) return;

    const fps = this.fpsAccumFrames / this.fpsAccumTime;
    this.fpsAccumTime = 0;
    this.fpsAccumFrames = 0;

    if (fps < 45) {
      this.lowFpsStreak++;
      this.highFpsStreak = 0;
      if ((this.lowFpsStreak >= 2 || fps < 38) && this.dynamicResScale > 0.65) {
        this.lowFpsStreak = 0;
        this.dynamicResScale = Math.max(0.65, Number((this.dynamicResScale - 0.1).toFixed(2)));
        this.applyEffectivePixelRatio();
      }
    } else if (fps >= 54) {
      this.highFpsStreak++;
      this.lowFpsStreak = 0;
      if (this.highFpsStreak >= 3 && this.dynamicResScale < 1.0) {
        this.highFpsStreak = 0;
        this.dynamicResScale = Math.min(1.0, Number((this.dynamicResScale + 0.05).toFixed(2)));
        this.applyEffectivePixelRatio();
      }
    } else {
      this.lowFpsStreak = 0;
      this.highFpsStreak = 0;
    }
  }

  // ==================== MAIN 60FPS ANIMATION LOOP ====================

  private updateCamera(dt: number): void {
    if (this.isTitleScreen) {
      // Gentle scenic orbit showcasing Kota 1, Jembatan Merah-Putih & Kota 2 on Title Screen
      this.desiredTarget.set(6, 0, 0);
      this.desiredAzimuth += dt * 0.1;
      this.desiredPolar = 0.9;
      this.desiredDistance = 42;
    } else {
      // Keyboard camera controls for desktop players
      const panSpeed = this.camDistance * 0.72 * dt;
      const sinA = Math.sin(this.camAzimuth);
      const cosA = Math.cos(this.camAzimuth);
      if (this.heldKeys.has('KeyW') || this.heldKeys.has('ArrowUp')) {
        this.desiredTarget.x -= sinA * panSpeed;
        this.desiredTarget.z -= cosA * panSpeed;
      }
      if (this.heldKeys.has('KeyS') || this.heldKeys.has('ArrowDown')) {
        this.desiredTarget.x += sinA * panSpeed;
        this.desiredTarget.z += cosA * panSpeed;
      }
      if (this.heldKeys.has('KeyA') || this.heldKeys.has('ArrowLeft')) {
        this.desiredTarget.x -= cosA * panSpeed;
        this.desiredTarget.z += sinA * panSpeed;
      }
      if (this.heldKeys.has('KeyD') || this.heldKeys.has('ArrowRight')) {
        this.desiredTarget.x += cosA * panSpeed;
        this.desiredTarget.z -= sinA * panSpeed;
      }
      if (this.heldKeys.has('KeyQ')) this.desiredAzimuth -= dt * 1.4;
      if (this.heldKeys.has('KeyE')) this.desiredAzimuth += dt * 1.4;

      const lim = 380;
      this.desiredTarget.x = THREE.MathUtils.clamp(this.desiredTarget.x, -lim, lim);
      this.desiredTarget.z = THREE.MathUtils.clamp(this.desiredTarget.z, -lim, lim);
    }

    // Frame-rate independent exponential damping
    const damp = 1 - Math.exp(-9.5 * dt);
    this.targetPos.lerp(this.desiredTarget, damp);
    this.camAzimuth = THREE.MathUtils.lerp(this.camAzimuth, this.desiredAzimuth, damp);
    this.camPolar = THREE.MathUtils.lerp(this.camPolar, this.desiredPolar, damp);
    this.camDistance = THREE.MathUtils.lerp(this.camDistance, this.desiredDistance, damp);

    const sinP = Math.sin(this.camPolar);
    const cosP = Math.cos(this.camPolar);
    const cx = this.targetPos.x + this.camDistance * sinP * Math.sin(this.camAzimuth);
    const cy = Math.max(2.2, this.targetPos.y + this.camDistance * cosP);
    const cz = this.targetPos.z + this.camDistance * sinP * Math.cos(this.camAzimuth);

    this.camera.position.set(cx, cy, cz);
    this.camera.lookAt(this.targetPos.x, this.targetPos.y + 0.4, this.targetPos.z);
    // Keep sky dome centered on camera so exploring anywhere never hits a sky boundary
    this.skyMesh.position.copy(this.camera.position);
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = (): void => {
    if (this.disposed) return;

    const now = performance.now();
    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);
    this.elapsedTime += dt;

    // 1. Advance city simulation (gentler idle speed on Title Screen)
    const effectiveSpeed = this.isTitleScreen ? 0.5 : this.simSpeed;
    const gridChanged = this.sim.update(dt, effectiveSpeed);
    if (this.activeOverlay !== 'none') {
      this.overlayRefreshTimer += dt;
      const refreshInterval = this.activeOverlay === 'traffic' ? 0.35 : 0.7;
      if (this.overlayRefreshTimer >= refreshInterval) {
        this.overlayRefreshTimer = 0;
        this.dirtyOverlay = true;
      }
    }
    if (gridChanged || this.dirtyVisuals) {
      this.rebuildCityVisuals();
    } else if (this.dirtyOverlay) {
      this.updateOverlayMesh();
    }

    // 2. Animate procedural water, wind turbines, tower cranes, traffic, and smoke
    this.waterMat.uniforms.uTime.value = this.elapsedTime;
    const animRate = this.simSpeed === 0 && !this.isTitleScreen ? 0.12 : Math.max(1, effectiveSpeed);

    for (let i = 0; i < this.hooks.turbineRotors.length; i++) {
      this.hooks.turbineRotors[i].rotation.z -= dt * 2.1 * animRate;
    }
    for (let i = 0; i < this.hooks.craneJibs.length; i++) {
      this.hooks.craneJibs[i].rotation.y =
        Math.sin(this.elapsedTime * 0.55 + i * 1.7) * 0.85 + i * 1.1;
    }
    for (let i = 0; i < this.hooks.radarDishes.length; i++) {
      this.hooks.radarDishes[i].rotation.y += dt * 1.8;
    }
    for (let i = 0; i < this.hooks.elevatorCores.length; i++) {
      this.hooks.elevatorCores[i].rotation.y += dt * 0.65;
    }

    const trafficStepDt =
      dt * (this.simSpeed === 0 && !this.isTitleScreen ? 0 : Math.max(0.5, this.simSpeed));
    this.updateTrafficSignalsAndLOD(trafficStepDt);
    this.updateVehicles(dt);
    this.updateGarbageTrucks(dt);
    this.updateLandfillMounds(dt);
    this.updateCitizens(dt);
    this.updateAmbientTransitActors(dt);
    this.updateSmokeParticles(dt);
    this.updateDustParticles(dt);
    this.updateLevelUpParticles(dt);
    this.updateTaxWarningIcons();
    this.updateCamera(dt);
    this.updateChunkFrustumCulling();
    this.updateWeatherVisuals(dt);
    this.updateDayNightCycle();

    // 3. Throttled 3D warning icon refresh (pure Three.js InstancedMesh — zero React setState in rAF!)
    this.warningRefreshTimer += dt;
    if (this.warningRefreshTimer >= 0.35) {
      this.warningRefreshTimer = 0;
      this.refreshTaxWarnings();
    }

    // 4. Automatic Dynamic Resolution Scaling if dense full-map FPS dips below 45
    this.updateDynamicResolution(rawDt);

    // 5. Render frame
    if (!this.contextLost) {
      this.renderer.render(this.scene, this.camera);
    }

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  public dispose(): void {
    this.disposed = true;
    this.sim.setOnBulldozed(undefined);
    this.sim.setOnLevelUp(undefined);
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    if (this.hudSyncIntervalId !== null) {
      window.clearInterval(this.hudSyncIntervalId);
      this.hudSyncIntervalId = null;
    }
    if (this.orientationResizeTimer !== null) {
      window.clearTimeout(this.orientationResizeTimer);
      this.orientationResizeTimer = null;
    }
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = null;
    }

    const el = this.renderer.domElement;
    el.removeEventListener('pointerdown', this.onPointerDown);
    el.removeEventListener('pointermove', this.onPointerMove);
    el.removeEventListener('pointerup', this.onPointerUp);
    el.removeEventListener('pointercancel', this.onPointerUp);
    el.removeEventListener('wheel', this.onWheel);
    el.removeEventListener('contextmenu', this.onContextMenu);
    el.removeEventListener('webglcontextlost', this.onContextLost);
    el.removeEventListener('webglcontextrestored', this.onContextRestored);

    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('orientationchange', this.onOrientationChange);
    window.visualViewport?.removeEventListener('resize', this.onResize);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);

    this.mats.dispose();
    this.terrainNormalMat.dispose();
    this.treeNormalCanopyMat.dispose();
    this.infoMats.terrainInfo.dispose();
    this.infoMats.terrainUnderground.dispose();
    this.infoMats.buildingUnderground.dispose();
    this.infoMats.treeMuted.dispose();
    this.infoMats.neutralBuilding.dispose();
    this.infoMats.neutralRoad.dispose();
    this.infoMats.powerSource.dispose();
    this.infoMats.powerBuilding.dispose();
    this.infoMats.powerRoad.dispose();
    this.infoMats.powerMissing.dispose();
    this.infoMats.waterSource.dispose();
    this.infoMats.sewageSource.dispose();
    this.infoMats.ipalSource.dispose();
    this.infoMats.waterBuilding.dispose();
    this.infoMats.waterPipeRoad.dispose();
    this.infoMats.waterMissing.dispose();
    this.infoMats.trafficTransit.dispose();
    this.infoMats.trafficSteps.forEach((m) => m.dispose());
    this.infoMats.landValueSteps.forEach((m) => m.dispose());
    this.infoMats.servicePolice.dispose();
    this.infoMats.serviceFire.dispose();
    this.infoMats.serviceHospital.dispose();
    this.infoMats.serviceFull.dispose();
    this.infoMats.servicePartial.dispose();
    this.infoMats.serviceNone.dispose();
    this.infoMats.garbageSteps.forEach((m) => m.dispose());
    this.infoMats.garbageFacility.dispose();
    this.garbageTruckCabMesh.geometry.dispose();
    (this.garbageTruckCabMesh.material as THREE.Material).dispose();
    this.garbageTruckBodyMesh.geometry.dispose();
    (this.garbageTruckBodyMesh.material as THREE.Material).dispose();
    this.garbageTruckTrimMesh.geometry.dispose();
    (this.garbageTruckTrimMesh.material as THREE.Material).dispose();
    this.pipeWaterMesh.geometry.dispose();
    (this.pipeWaterMesh.material as THREE.Material).dispose();
    (this.pipeSewageMesh.material as THREE.Material).dispose();
    this.pipeCoverageMesh.geometry.dispose();
    (this.pipeCoverageMesh.material as THREE.Material).dispose();
    this.warningTex.dispose();
    this.waterWarningTex.dispose();
    this.garbageWarningTex.dispose();
    this.unitDiscGeo.dispose();
    this.unitRingGeo.dispose();
    this.policeFillMat.dispose();
    this.policeRingMat.dispose();
    this.fireFillMat.dispose();
    this.fireRingMat.dispose();
    this.hospitalFillMat.dispose();
    this.hospitalRingMat.dispose();
    this.recreationFillMat.dispose();
    this.recreationRingMat.dispose();
    this.parkPalmTrunkMesh.geometry.dispose();
    this.parkPalmCrownMesh.geometry.dispose();
    this.tlPoleMesh.geometry.dispose();
    this.tlHousingMesh.geometry.dispose();
    this.tlRedMesh.geometry.dispose();
    this.tlYellowMesh.geometry.dispose();
    this.tlGreenMesh.geometry.dispose();
    this.signPoleMesh.geometry.dispose();
    this.signStopMesh.geometry.dispose();
    this.dirSignPoleMesh.geometry.dispose();
    this.dirSignBoardMesh.geometry.dispose();
    this.trafficControlMarkerMesh.geometry.dispose();
    (this.trafficControlMarkerMesh.material as THREE.Material).dispose();
    this.skyMat.dispose();
    this.waterMat.dispose();
    this.rainPoints.geometry.dispose();
    this.rainMat.dispose();
    this.rainTex.dispose();
    this.previewValidMat.dispose();
    this.previewInvalidMat.dispose();
    this.previewWireMat.dispose();
    this.previewZebraMat.dispose();
    this.previewDividerMat.dispose();
    this.renderer.dispose();

    if (el.parentElement) {
      el.parentElement.removeChild(el);
    }
  }
}
