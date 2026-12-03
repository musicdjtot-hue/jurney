import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { AmbientCabinAudio, type AudioFrameInput } from './ambientAudio';
import { CockpitRig } from './cockpit';
import { BlondeWalkerRig, type CompanionPose } from './companion';
import { PlayerWalkerRig } from './playerAvatar';
import { QuestManager } from './events';
import { InteriorScene, type InteriorSeatAnchor } from './interior';
import { VehiclePhysics, type BuildingFootprint } from './physics';
import { PostProcessingPipeline } from './postprocessing';
import {
  STARTER_PLANETS,
  SpaceSystem,
  getActiveSpacePlanets,
  getLandingSiteSpaceWorldPos,
  getPlanetConfig,
  getPlanetLandingSites,
  type PlanetConfig,
} from './planets';
import {
  clearGameSave,
  formatSaveTimeLabel,
  readAudioSettings,
  readGameSave,
  readGameplaySettings,
  readGraphicsQuality,
  writeAudioSettings,
  writeGameSave,
  writeGameplaySettings,
  writeGraphicsQuality,
  type GameSaveData,
} from './saveSystem';
import { SkyAtmosphere } from './sky';
import {
  CoruscantWorld,
  WATER_SURFACE_Y,
  getChunkRoadArms,
  type RooftopClubInfo,
  type WaterSample,
} from './world';
import { RpgCombatSystem } from './rpgCombat';
import {
  canEquipOnTarget,
  computeRpgStats,
  createEmptyEquipMap,
  createMythicOrangeLoot,
  createRpgItemFromTemplate,
  createStarterRpgData,
  createUniqueBossLoot,
  getLightsaberForPlanet,
  inferOwnerTarget,
  isSharedWearable,
  rollLootDrop,
} from './rpgCatalog';
import {
  DEFAULT_VEHICLE_CUSTOMIZATION,
  type AudioSettings,
  type AutopilotMode,
  type CabinThemeId,
  type CitySpotInfo,
  type CompanionLocation,
  type ControlInputs,
  type ElevatorOption,
  type GameplaySettings,
  type InteriorMode,
  type InteriorPose,
  type LandingSite,
  type LootAutoCollectSettings,
  type PassengerQuestState,
  type PlanetId,
  type PlanetMarker,
  type RoadsideChatState,
  type RpgEquipMap,
  type RpgItem,
  type RpgOwnerTarget,
  type RpgSlot,
  type RpgStateSnapshot,
  type RvPose,
  type RvStationKind,
  type SaveMetaSnapshot,
  type SeasonId,
  type SeasonSetting,
  type SimulationSnapshot,
  type SpecialSpotInfo,
  type TimePreset,
  type VehicleCustomization,
  type VehicleFlightState,
  type WeatherMode,
  type WeatherSetting,
  type WorldPoiInfo,
} from '../types/simulation';

const _velVec = new THREE.Vector3();
const _worldQuat = new THREE.Quaternion();
const _projVec = new THREE.Vector3();
const _camForward = new THREE.Vector3();
const _toTarget = new THREE.Vector3();
const _beaconWorldPos = new THREE.Vector3();
const _apSpaceVec = new THREE.Vector3();
const _muzzlePos = new THREE.Vector3();
const _camPos = new THREE.Vector3();
const _aimTarget = new THREE.Vector3();
const _boltDir = new THREE.Vector3();
const _previewTarget = new THREE.Vector3();
const _summonStartPos = new THREE.Vector3();
const _summonTargetPos = new THREE.Vector3();
const _summonObstacles: BuildingFootprint[] = [];
const _camProbeLocal = new THREE.Vector3();
const _camProbeWorld = new THREE.Vector3();

const SEASON_CYCLE: SeasonId[] = ['winter', 'spring', 'summer', 'autumn'];
const SEASON_LABELS: Record<SeasonId, string> = {
  winter: 'Зима',
  spring: 'Весна',
  summer: 'Лето',
  autumn: 'Осень',
};
const EMPTY_LANDING_SITES: LandingSite[] = [];
const RV_COMPANION_WAYPOINTS: {
  x: number;
  z: number;
  heading: number;
  pose: CompanionPose;
  label: string;
}[] = [
  { x: -0.18, z: 1.42, heading: Math.PI / 2, pose: 'walk', label: 'Готовит кофе в мини-доме' },
  { x: 0.34, z: 1.52, heading: -Math.PI / 2, pose: 'sit', label: 'Смотрит телевизор' },
  { x: 0.25, z: 2.55, heading: -Math.PI / 2, pose: 'walk', label: 'Любуется видом из окна' },
  { x: 0.42, z: 3.65, heading: 0, pose: 'sit', label: 'Отдыхает на кровати' },
];
const CRUISE_ROAD_DIRS = [
  { idx: 0, fx: 0, fz: -1, heading: 0 },
  { idx: 1, fx: 1, fz: 0, heading: -Math.PI / 2 },
  { idx: 2, fx: 0, fz: 1, heading: Math.PI },
  { idx: 3, fx: -1, fz: 0, heading: Math.PI / 2 },
] as const;

function getTimeLabel(t: number): string {
  const norm = ((t % 1) + 1) % 1;
  const totalMinutes = Math.floor(norm * 24 * 60);
  const hh = String(Math.floor(totalMinutes / 60)).padStart(2, '0');
  const mm = String(totalMinutes % 60).padStart(2, '0');
  if (norm >= 0.21 && norm < 0.34) return `${hh}:${mm} · Рассвет`;
  if (norm >= 0.34 && norm < 0.66) return `${hh}:${mm} · День`;
  if (norm >= 0.66 && norm < 0.82) return `${hh}:${mm} · Закат`;
  return `${hh}:${mm} · Ночь`;
}

export class CoruscantEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private postFx: PostProcessingPipeline;
  private postFxDisabledByPerf = false;
  private isSoftwareGl: boolean;
  private isLowTierGpu: boolean;
  private isTouchDevice: boolean;
  private baseMaxDpr: number;
  private minAdaptiveDpr: number;
  private currentDpr: number;
  private lastPerfSampleMs = 0;
  private perfFrameCount = 0;
  private perfAccumMs = 0;
  private fastFramesStreak = 0;
  private readonly nearbyVehicleObstacles: BuildingFootprint[] = [];
  private readonly canWalkWorld = (wx: number, wz: number) => this.world.canWalkAt(wx, wz);
  private readonly clampInteriorBounds = (pos: THREE.Vector3) => {
    this.interior.clampPlayerPosition(this.interiorMode, pos);
    if (this.interiorMode === 'aquapark' && this.aquaparkWasDeepSubmerged) {
      if (pos.x <= 3.85) {
        pos.x = THREE.MathUtils.clamp(pos.x, -9.35, 2.75);
        pos.z = THREE.MathUtils.clamp(pos.z, -7.35, 3.95);
      } else {
        pos.x = THREE.MathUtils.clamp(pos.x, 4.85, 10.8);
        pos.z = THREE.MathUtils.clamp(pos.z, -3.15, 3.45);
      }
    }
  };
  private readonly _camWorldPos = new THREE.Vector3();
  private readonly _probeWater: WaterSample = {
    inWater: false,
    waterSurfaceY: WATER_SURFACE_Y,
    bedY: 0,
    depth: 0,
    isBeach: false,
    waterKind: 'none',
  };
  private readonly waterSampleWorld = (wx: number, wz: number, out: WaterSample) =>
    this.world.fillWaterInfoAt(wx, wz, out);
  private readonly aquaparkWaterSample = (wx: number, wz: number, out: WaterSample) =>
    this.interior.fillAquaparkWaterInfo(wx, wz, out);
  private readonly isBridgeWorld = (wx: number, wz: number) =>
    this.world.isOverRiverBridge(wx, wz);
  private readonly outdoorPhysicsOpts = {
    holdHands: false,
    engineRunning: true,
    offRoad: false,
    winterSnow: false,
    autopilotActive: false,
    waterSampleFn: this.waterSampleWorld,
    isBridgeFn: this.isBridgeWorld,
  };
  private readonly interiorPhysicsOpts: {
    holdHands: boolean;
    freezeWalking: boolean;
    skipCarCollision: boolean;
    clampWalkBounds: (pos: THREE.Vector3) => void;
    engineRunning: boolean;
    waterSampleFn?: (x: number, z: number, out: WaterSample) => WaterSample;
  } = {
    holdHands: false,
    freezeWalking: false,
    skipCarCollision: true,
    clampWalkBounds: this.clampInteriorBounds,
    engineRunning: true,
    waterSampleFn: undefined,
  };

  private vehicleGroup = new THREE.Group();
  private walkerGroup = new THREE.Group();
  private cockpit: CockpitRig;
  private walkerCompanion: BlondeWalkerRig;
  private playerAvatar: PlayerWalkerRig;
  private interior: InteriorScene;
  private sky: SkyAtmosphere;
  private world: CoruscantWorld;
  private space: SpaceSystem;
  private physics = new VehiclePhysics();
  private quests = new QuestManager();
  private rpgCombat: RpgCombatSystem;
  private starterRpg = createStarterRpgData();
  private rpgHp = this.starterRpg.hp;
  private playerInventory: RpgItem[] = this.starterRpg.playerInventory;
  private companionInventory: RpgItem[] = this.starterRpg.companionInventory;
  private playerEquipped = this.starterRpg.playerEquipped;
  private companionEquipped = this.starterRpg.companionEquipped;
  private weaponHolstered = false;
  private gameplaySettings: GameplaySettings = readGameplaySettings();
  private planetMonsterCooldown = this.gameplaySettings.bossSpawnIntervalMin * 60;
  private planetMonsterCoord: { planetId: PlanetId; key: string; x: number; z: number } | null = null;
  private walkStreakSec = 0;
  private gopnikCooldown = 35;
  private healCooldown = 0;
  private policeCooldown = 0;
  private policeDispatchTimer = 0;
  private companionAttackCooldown = 0;
  private roadsideChat: RoadsideChatState | null = null;
  private roadsideCooldown = 9;
  private passengerFarewellTimer = 0;
  private passengerFarewellX = 0;
  private passengerFarewellZ = 0;
  private passengerFarewellName = '';
  private graphicsQuality = readGraphicsQuality();
  private audioSettings: AudioSettings = readAudioSettings();
  private audio = new AmbientCabinAudio(this.audioSettings);
  private readonly audioInput: AudioFrameInput = {
    mode: 'road',
    flightState: 'road',
    speedKmh: 0,
    altitudeM: 0,
    zoneType: 'city',
    weather: 'clear',
    weatherBlend: 1,
    isWalking: false,
    interiorMode: 'none',
    inRvCabin: false,
    windowOpen: false,
    engineRunning: true,
    boostActive: false,
    insideHangar: false,
    planetBiome: 'coruscant',
    delta: 0.016,
    elapsed: 0,
  };
  private headlightLeft: THREE.SpotLight;
  private headlightRight: THREE.SpotLight;

  private clock = new THREE.Clock();
  private rafId = 0;
  private timerId = 0;
  private disposed = false;
  private contextLost = false;

  public inputs: ControlInputs = {
    throttle: false,
    brake: false,
    steerLeft: false,
    steerRight: false,
    steerAxis: 0,
    pitchAxis: 0,
    climb: false,
    descend: false,
    boost: false,
  };

  private hasCompanion = true;
  private timePreset: TimePreset = 'auto';
  private timeOfDay = 0.69;
  private timeSpeed = 1;
  private weatherSetting: WeatherSetting = 'auto';
  private activeWeather: WeatherMode = 'clear';
  private weatherTimer = 0;
  private weatherIndex = 0;
  private weatherBlend = 1;

  private seasonSetting: SeasonSetting = 'auto';
  private activeSeason: SeasonId = 'summer';
  private seasonTimer = 0;
  private inBeachMicroclimate = false;
  private preBeachWeather: WeatherMode = 'clear';
  private preBeachSeason: SeasonId = 'summer';
  private lastHangarId: string | null = null;
  private lastSkyGateId: string | null = null;
  private lastRoadGateId: string | null = null;

  private lookPointerId: number | null = null;
  private lookYaw = 0;
  private lookPitch = 0;
  private targetLookYaw = 0;
  private targetLookPitch = 0;
  private lookStickX = 0;
  private lookStickY = 0;
  private stickMovedCamera = false;
  private lastPointerX = 0;
  private lastPointerY = 0;

  private interiorMode: InteriorMode = 'none';
  private interiorPose: InteriorPose = 'stand';
  private interiorLabel: string | null = null;
  private activeSeat: InteriorSeatAnchor | null = null;
  private enteredFromCar = false;
  private savedOutdoorWalkPos = new THREE.Vector3();
  private savedOutdoorWalkHeading = 0;
  private savedOutdoorCompanionPos = new THREE.Vector3();
  private savedOutdoorCompanionHeading = 0;
  private sleepAnimTimer = 0;
  private sleepFade = 0;
  private sleepMidpointApplied = false;

  private onSnapshot: (snap: SimulationSnapshot) => void;
  private onContextError: (lost: boolean) => void;
  private lastUiEmit = 0;
  private autoSaveTimer = 0;
  private lastSavedAt: number | null = null;
  private lastSavedPlanetName: string | null = null;
  private prevFlightState: VehicleFlightState = 'road';
  private activeSpacePlanets: PlanetConfig[] = STARTER_PLANETS;
  private nearestPlanet: PlanetConfig = STARTER_PLANETS[0];
  private nearestPlanetDist = 0;
  private prevForwardSpeed = 0;
  private prevThrottleOrBoost = false;
  private prevBoostInput = false;

  private autopilotActive = false;
  private autopilotMode: AutopilotMode = 'off';
  private cruiseCityPhase = 0;
  private autopilotQuestId: string | null = null;
  private autopilotArrivingStop = false;
  private autopilotStatusText: string | null = null;
  private autopilotStuckTimer = 0;
  private autopilotLastPosX = 0;
  private autopilotLastPosZ = 0;
  private autopilotAvoidDir = 0;
  private autopilotAvoidTimer = 0;
  private autopilotDirIndex = 0;
  private autopilotLastIntersectionKey = '';
  private autopilotInputs: ControlInputs = {
    throttle: false,
    brake: false,
    steerLeft: false,
    steerRight: false,
    steerAxis: 0,
    pitchAxis: 0,
    climb: false,
    descend: false,
    boost: false,
  };
  private readonly rvIdleInputs: ControlInputs = {
    throttle: false,
    brake: false,
    steerLeft: false,
    steerRight: false,
    steerAxis: 0,
    pitchAxis: 0,
    climb: false,
    descend: false,
    boost: false,
  };
  private cabinTintDark = false;
  private cabinRoofLight = false;
  private cabinHeadlightsOn = false;
  private turnSignalSide: -1 | 0 | 1 = 0;
  private turnSignalHoldTimer = 0;
  private prevTurnBlinkLit = false;
  private cabinSeatsReclined = false;
  private cabinMonitorOpen = false;
  private cabinWipersOn = false;
  private cameraZoom = 1.0;
  private thirdPersonView = false;
  private thirdPersonCamDist = 3.05;
  private customAutopilotTarget: { x: number; z: number; label: string } | null = null;
  private readonly cachedWorldPois: WorldPoiInfo[] = [];
  private cinemaCooldown = 0;
  private attackAnimTimer = 0;
  private vehicleSummon: {
    active: boolean;
    startHeading: number;
    targetHeading: number;
    progress: number;
    duration: number;
    floorY: number;
    toWater: boolean;
    arcHeight: number;
  } | null = null;
  private citySpotActionCooldown = 0;
  private aquaparkWasDeepSubmerged = false;
  private isRidingAquaparkSlide = false;
  private aquaparkSlideProgress = 0;
  private elevatorModalOpen = false;
  private activeElevatorTowerId: string | null = null;
  private rooftopBinocularsActive = false;
  private engineRunning = true;
  private engineHintCooldown = 0;
  private leftWindowOpen = false;
  private rightWindowOpen = false;
  private serbosCoffeeServed = false;
  private serbosDialogLine: string | null = null;
  private serbosDialogTimer = 0;

  // RV Mini-Home state & Companion RV autonomy
  private isInRvCabin = false;
  private rvPose: RvPose = 'stand';
  private rvPlayerLocalPos = new THREE.Vector3(0, 0.195, 1.15);
  private rvLookYaw = Math.PI;
  private rvLookPitch = 0;
  private rvWalkBob = 0;
  private rvLightsOn = true;
  private rvTvOn = false;
  private rvShowerOn = false;
  private rvCoffeeBrewed = false;
  private rvWindowTinted = false;
  private rvFridgeOpen = false;
  private rvSunroofOpen = false;
  private rvCustomizing = false;
  private rvCustomPanelOpen = true;
  private rvPreviewYaw = 0.85;
  private rvPreviewPitch = 0.2;
  private rvPreviewLookY = -0.32;
  private vehicleCustom: VehicleCustomization = { ...DEFAULT_VEHICLE_CUSTOMIZATION };
  private readonly baseEnvIntensity = 0.48;
  private currentTintAttenuation = 0;
  private companionLocation: CompanionLocation = 'cab';
  private rvCompLocalPos = new THREE.Vector3(0.22, 0.195, 1.85);
  private rvCompHeading = 0;
  private rvCompTargetIdx = 0;
  private rvCompPauseTimer = 1.5;
  private rvCompActivity: string | null = null;

  constructor(
    container: HTMLElement,
    onSnapshot: (snap: SimulationSnapshot) => void,
    onContextError: (lost: boolean) => void,
  ) {
    this.container = container;
    this.onSnapshot = onSnapshot;
    this.onContextError = onContextError;

    const gpuProbe = (() => {
      const probe = document.createElement('canvas').getContext('webgl2');
      if (!probe) return { software: true, lowTier: true };
      const ext = probe.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
      const gpu = String(probe.getParameter(param));
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      const software = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      const lowTier =
        software ||
        /Adreno.*(610|612|616|618|619|50[0-9]|51[0-9]|530|4[0-9]{2})\b|Mali-G5[127]|Mali-G31|Mali-T|PowerVR/i.test(
          gpu,
        );
      return { software, lowTier };
    })();
    this.isSoftwareGl = gpuProbe.software;
    this.isTouchDevice =
      typeof window !== 'undefined' &&
      ('ontouchstart' in window || navigator.maxTouchPoints > 0);
    const hwCores = typeof navigator !== 'undefined' ? navigator.hardwareConcurrency || 8 : 8;
    const devMem =
      typeof navigator !== 'undefined'
        ? ((navigator as { deviceMemory?: number }).deviceMemory ?? 8)
        : 8;
    this.isLowTierGpu =
      gpuProbe.lowTier || (this.isTouchDevice && (devMem <= 4 || hwCores <= 6));

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl && !this.isLowTierGpu,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.96;
    this.baseMaxDpr = this.isSoftwareGl
      ? 1
      : this.isLowTierGpu
        ? 1.0
        : this.isTouchDevice
          ? 1.25
          : 1.75;
    this.minAdaptiveDpr = this.isSoftwareGl
      ? 1
      : this.isLowTierGpu
        ? 0.72
        : this.isTouchDevice
          ? 0.9
          : 1.1;
    this.currentDpr = Math.min(window.devicePixelRatio || 1, this.baseMaxDpr);
    this.renderer.setPixelRatio(this.currentDpr);
    this.renderer.setSize(
      container.clientWidth || window.innerWidth,
      container.clientHeight || window.innerHeight,
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && !this.isLowTierGpu;
    this.renderer.shadowMap.type =
      this.isTouchDevice || this.isLowTierGpu ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;

    const canvas = this.renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    container.appendChild(canvas);

    this.scene = new THREE.Scene();
    const aspect =
      (container.clientWidth || window.innerWidth) /
      Math.max(1, container.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(64, aspect, 0.1, 2800);

    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    const roomEnv = new RoomEnvironment();
    this.scene.environment = pmremGenerator.fromScene(roomEnv, 0.04).texture;
    this.scene.environmentIntensity = this.baseEnvIntensity;
    roomEnv.dispose();
    pmremGenerator.dispose();

    const rawMaxAniso = this.renderer.capabilities.getMaxAnisotropy();
    const maxAnisotropy = this.isLowTierGpu
      ? 1
      : this.isTouchDevice
        ? Math.min(2, rawMaxAniso)
        : Math.min(4, rawMaxAniso);

    this.sky = new SkyAtmosphere(this.scene, this.isSoftwareGl, this.isLowTierGpu);
    this.world = new CoruscantWorld(
      this.scene,
      maxAnisotropy,
      this.isLowTierGpu || this.isSoftwareGl,
      this.isTouchDevice,
    );
    this.space = new SpaceSystem(this.scene, maxAnisotropy);
    this.interior = new InteriorScene(this.scene);
    this.cockpit = new CockpitRig(maxAnisotropy, this.isSoftwareGl || this.isLowTierGpu);
    this.walkerCompanion = new BlondeWalkerRig(maxAnisotropy);
    this.walkerCompanion.group.visible = false;
    this.playerAvatar = new PlayerWalkerRig(maxAnisotropy);
    this.playerAvatar.group.visible = false;
    this.rpgCombat = new RpgCombatSystem(this.scene);
    this.camera.add(this.rpgCombat.heldWeaponGroup);
    this.postFx = new PostProcessingPipeline(
      this.renderer,
      this.scene,
      this.camera,
      container.clientWidth || window.innerWidth,
      Math.max(1, container.clientHeight || window.innerHeight),
      this.currentDpr,
    );
    this.applyGraphicsQuality(this.graphicsQuality, false);

    this.physics.setOnPlanetSwitch((planetId: PlanetId, centerX = 0, centerZ = 0) => {
      const cfg = getPlanetConfig(planetId);
      this.sky.setPlanetId(cfg.biome);
      this.world.setPlanetBiome(cfg, centerX, centerZ);
      const nextAutoSeason: SeasonId =
        cfg.biome === 'kryos'
          ? 'winter'
          : cfg.biome === 'verdant'
            ? 'spring'
            : cfg.biome === 'crimson' || cfg.biome === 'amethyst'
              ? 'autumn'
              : SEASON_CYCLE[Math.abs(cfg.seed) % SEASON_CYCLE.length];
      const baseSeason: SeasonId =
        this.seasonSetting === 'auto' ? nextAutoSeason : this.seasonSetting;
      const pool = this.getSeasonalWeatherPool(cfg.biome, baseSeason);
      const baseWeather: WeatherMode =
        this.weatherSetting === 'auto' ? pool[0] : this.weatherSetting;
      this.preBeachSeason = baseSeason;
      this.preBeachWeather = baseWeather;

      if (this.world.isAtBeach(centerX, centerZ)) {
        this.inBeachMicroclimate = true;
        this.activeSeason = 'summer';
        this.seasonTimer = 0;
        this.world.setSeason('summer');
        this.activeWeather = 'clear';
        this.weatherTimer = 0;
        this.weatherBlend = 1;
      } else {
        this.inBeachMicroclimate = false;
        if (this.seasonSetting === 'auto') {
          this.activeSeason = nextAutoSeason;
          this.seasonTimer = 0;
          this.world.setSeason(nextAutoSeason);
        }
        if (this.weatherSetting === 'auto') {
          this.weatherIndex = 0;
          this.activeWeather = pool[0];
          this.weatherTimer = 0;
          this.weatherBlend = 0.25;
        }
      }
      this.policeDispatchTimer = 0;
      this.roadsideChat = null;
      this.rpgCombat.setRoadsideNpc(false);
      this.quests.onPlanetEntered(planetId);
    });

    this.vehicleGroup.add(this.cockpit.group);
    this.camera.position.set(-0.42, 1.13, 0.08);
    this.vehicleGroup.add(this.camera);

    this.headlightLeft = new THREE.SpotLight(0xe0f2fe, 0, 135, Math.PI / 5, 0.52, 0.85);
    this.headlightLeft.position.set(-0.62, 0.54, -2.48);
    this.headlightLeft.target.position.set(-0.62, -1.5, -40);
    this.vehicleGroup.add(this.headlightLeft);
    this.vehicleGroup.add(this.headlightLeft.target);

    this.headlightRight = new THREE.SpotLight(0xe0f2fe, 0, 135, Math.PI / 5, 0.52, 0.85);
    this.headlightRight.position.set(0.62, 0.54, -2.48);
    this.headlightRight.target.position.set(0.62, -1.5, -40);
    this.vehicleGroup.add(this.headlightRight);
    this.vehicleGroup.add(this.headlightRight.target);

    this.scene.add(this.vehicleGroup);
    this.scene.add(this.walkerGroup);
    this.scene.add(this.walkerCompanion.group);
    this.scene.add(this.playerAvatar.group);

    this.physics.forwardSpeed = 14;

    const existingSave = readGameSave();
    if (existingSave) {
      this.applySaveData(existingSave, false);
    } else {
      this.syncRpgAppearance();
      this.cockpit.applyCustomization(this.vehicleCustom);
      this.headlightLeft.color.set(this.vehicleCustom.headlightColor);
      this.headlightRight.color.set(this.vehicleCustom.headlightColor);
    }

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    window.addEventListener('resize', this.handleResize);
    canvas.addEventListener('webglcontextlost', this.handleContextLost);
    canvas.addEventListener('webglcontextrestored', this.handleContextRestored);
    canvas.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
    window.addEventListener('pointercancel', this.handlePointerUp);

    this.tick();
  }

  public toggleFlight(): void {
    if (this.interiorMode !== 'none' || this.isInRvCabin) return;
    if (this.physics.flightState === 'road' && !this.engineRunning) {
      this.quests.showToast('Двигатель заглушён — запустите во вкладке «Салон»', 2.6);
      return;
    }
    this.autopilotActive = false;
    this.physics.toggleFlight();
  }

  public enterOrbitFromFlight(): void {
    if (this.interiorMode !== 'none' || this.isInRvCabin) return;
    if (!this.engineRunning) {
      this.quests.showToast('Двигатель заглушён — запустите во вкладке «Салон»', 2.6);
      return;
    }
    this.autopilotActive = false;
    this.physics.launchToOrbit();
  }

  public launchToSpace(): void {
    if (this.interiorMode !== 'none' || this.isInRvCabin) return;
    if (!this.engineRunning) {
      this.quests.showToast('Двигатель заглушён — запустите во вкладке «Салон»', 2.6);
      return;
    }
    this.autopilotActive = false;
    if (this.physics.flightState === 'orbit') {
      this.physics.launchFromOrbitToSpace();
    } else {
      this.physics.launchToSpace();
    }
  }

  private syncRpgAppearance(): void {
    const stats = computeRpgStats(this.playerEquipped, this.companionEquipped);
    this.rpgCombat.syncPlayerWeapon(stats.weaponKind, stats.weaponColor);
    this.rpgCombat.setWeaponHolstered(this.weaponHolstered);
    this.walkerCompanion.applyRpgOutfit(
      this.companionEquipped.torso?.colorHex ?? '#ebe4d7',
      this.companionEquipped.torso?.accentHex ?? '#d7cebe',
      this.companionEquipped.legs?.colorHex ?? '#1e293b',
      this.companionEquipped.head?.colorHex ?? '#334155',
      this.companionEquipped,
    );
    this.cockpit.applyCompanionOutfit(
      this.companionEquipped.torso?.colorHex ?? '#ebe4d7',
      this.companionEquipped.torso?.accentHex ?? '#d7cebe',
      this.companionEquipped.legs?.colorHex ?? '#1e293b',
      this.companionEquipped.head?.colorHex ?? '#334155',
      this.companionEquipped,
    );
    this.playerAvatar.applyRpgOutfit(this.playerEquipped);
  }

  public toggleWeaponHolstered(): void {
    this.weaponHolstered = !this.weaponHolstered;
    this.rpgCombat.setWeaponHolstered(this.weaponHolstered);
    this.audio.playDoorLatch(!this.weaponHolstered);
    this.quests.showToast(
      this.weaponHolstered ? 'Оружие убрано · Режим свободных рук' : 'Активное оружие в руках',
      2.2,
    );
  }

  private addLootItemToBag(item: RpgItem): RpgOwnerTarget {
    if (item.slot === 'earrings' || item.weaponKind === 'lightsaber') {
      this.companionInventory.push(item);
      return 'companion';
    }
    if (item.weaponKind === 'blaster') {
      this.playerInventory.push(item);
      return 'player';
    }
    if (isSharedWearable(item)) {
      const preferCompanion =
        this.companionInventory.length < this.playerInventory.length ||
        (this.companionInventory.length === this.playerInventory.length &&
          inferOwnerTarget(item) === 'companion');
      if (preferCompanion) {
        this.companionInventory.push(item);
        return 'companion';
      }
      this.playerInventory.push(item);
      return 'player';
    }
    const target = inferOwnerTarget(item);
    if (target === 'companion') {
      this.companionInventory.push(item);
    } else {
      this.playerInventory.push(item);
    }
    return target;
  }

  public setLookStick(x: number, y: number): void {
    this.lookStickX = THREE.MathUtils.clamp(x, -1, 1);
    this.lookStickY = THREE.MathUtils.clamp(y, -1, 1);
  }

  public updateGameplaySettings(
    partial: Partial<GameplaySettings> & { lootAutoCollect?: Partial<LootAutoCollectSettings> },
  ): void {
    const nextMin =
      typeof partial.bossSpawnIntervalMin === 'number' && Number.isFinite(partial.bossSpawnIntervalMin)
        ? Math.max(5, Math.min(60, Math.round(partial.bossSpawnIntervalMin)))
        : this.gameplaySettings.bossSpawnIntervalMin;
    const nextSens =
      typeof partial.lookStickSensitivity === 'number' && Number.isFinite(partial.lookStickSensitivity)
        ? Number(THREE.MathUtils.clamp(partial.lookStickSensitivity, 0.4, 2.2).toFixed(2))
        : this.gameplaySettings.lookStickSensitivity;
    this.gameplaySettings = {
      bossSpawnIntervalMin: nextMin,
      lookStickSensitivity: nextSens,
      lootAutoCollect: {
        ...this.gameplaySettings.lootAutoCollect,
        ...(partial.lootAutoCollect ?? {}),
      },
    };
    writeGameplaySettings(this.gameplaySettings);
    this.planetMonsterCooldown = Math.min(this.planetMonsterCooldown, nextMin * 60);
  }

  private handleEnemyDefeated = (
    kind: 'gopnik' | 'rally' | 'police' | 'boss' | 'monster',
    x: number,
    y: number,
    z: number,
  ): void => {
    const coinGain =
      kind === 'monster'
        ? 260
        : kind === 'boss'
          ? Math.round(90 + Math.random() * 50)
          : kind === 'police'
            ? Math.round(30 + Math.random() * 15)
            : kind === 'gopnik'
              ? Math.round(15 + Math.random() * 12)
              : 10;
    const dropped =
      kind === 'monster'
        ? createMythicOrangeLoot()
        : kind === 'boss'
          ? (Math.random() < 0.65 ? createMythicOrangeLoot() : createUniqueBossLoot())
          : rollLootDrop(kind);
    this.rpgCombat.spawnLootPouch(x, z, dropped, coinGain, y);
    this.audio.playLootDrop(
      kind === 'monster' ||
        kind === 'boss' ||
        dropped?.rarity === 'mythic' ||
        dropped?.rarity === 'legendary' ||
        dropped?.rarity === 'epic',
    );

    if (kind === 'monster') {
      this.quests.onPlanetMonsterDefeated();
      this.planetMonsterCoord = null;
      this.planetMonsterCooldown = this.gameplaySettings.bossSpawnIntervalMin * 60;
      this.quests.showToast(
        'Гигантский монстр повержен! На земле редкий оранжевый лут с эффектами!',
        4.6,
      );
    } else if (kind === 'boss') {
      this.quests.onBountyBossDefeated();
      this.quests.showToast(
        dropped?.rarity === 'mythic'
          ? 'Босс повержен! На земле редкий оранжевый мешочек с эффектами!'
          : 'Босс повержен! На земле светится уникальный фиолетовый мешочек!',
        4.0,
      );
    } else {
      this.quests.showToast('Враг повержен · На земле выпал мешочек с лутом и монетами', 2.8);
    }
    if (kind === 'rally') {
      this.quests.onRallyProtesterDispersed(
        this.rpgCombat.getRallyActiveCount(),
        this.rpgCombat.rallyTotalCount,
      );
    }
  };

  private schedulePoliceDispatch(): void {
    if (
      this.inBeachMicroclimate ||
      this.rpgCombat.policeWanted ||
      this.policeDispatchTimer > 0 ||
      this.policeCooldown > 0
    ) {
      return;
    }
    this.policeDispatchTimer = 30.0;
    this.audio.playPoliceBeep();
    this.quests.showToast('Тревога! Патруль полиции прибудет через 30 сек.', 3.6);
  }

  public performPlayerAttack(): void {
    if (
      this.interiorMode !== 'none' ||
      this.isInRvCabin ||
      !this.physics.isWalking ||
      this.physics.spaceFactor > 0.1
    ) {
      return;
    }
    const stats = computeRpgStats(this.playerEquipped, this.companionEquipped);
    const activeWeaponKind = this.weaponHolstered ? 'fists' : stats.weaponKind;
    const activeAttackDmg = this.weaponHolstered ? 12 : stats.attackDmg;

    if (activeWeaponKind === 'lightsaber') {
      this.audio.playSaberSwing(stats.weaponColor === '#a855f7' || stats.weaponColor === '#f97316');
    } else if (activeWeaponKind === 'blaster') {
      this.audio.playBlasterShot();
    } else {
      this.audio.playPunchHit();
    }

    this.attackAnimTimer = 0.28;

    this.camera.getWorldPosition(_camPos);
    this.camera.getWorldDirection(_camForward);

    let originX = this.physics.walkerPos.x;
    let originY = this.physics.walkerPos.y + 1.4;
    let originZ = this.physics.walkerPos.z;
    let dirX = _camForward.x;
    let dirY = _camForward.y;
    let dirZ = _camForward.z;
    let exactOrigin = false;

    if (activeWeaponKind === 'blaster') {
      _aimTarget.copy(_camPos).addScaledVector(_camForward, 46);
      if (this.thirdPersonView && this.playerAvatar.getBlasterMuzzleWorldPos(_muzzlePos)) {
        originX = _muzzlePos.x;
        originY = _muzzlePos.y;
        originZ = _muzzlePos.z;
        _boltDir.copy(_aimTarget).sub(_muzzlePos).normalize();
        dirX = _boltDir.x;
        dirY = _boltDir.y;
        dirZ = _boltDir.z;
        exactOrigin = true;
      } else if (this.rpgCombat.getBlasterMuzzleWorldPos(_muzzlePos)) {
        originX = _muzzlePos.x;
        originY = _muzzlePos.y;
        originZ = _muzzlePos.z;
        _boltDir.copy(_aimTarget).sub(_muzzlePos).normalize();
        dirX = _boltDir.x;
        dirY = _boltDir.y;
        dirZ = _boltDir.z;
        exactOrigin = true;
      } else {
        originX = _camPos.x;
        originY = _camPos.y - 0.12;
        originZ = _camPos.z;
        exactOrigin = true;
      }
    }

    const atkRes = this.rpgCombat.performPlayerAttack(
      originX,
      originY,
      originZ,
      dirX,
      dirY,
      dirZ,
      activeAttackDmg,
      activeWeaponKind,
      {
        onPlayerDamaged: (_rawDmg: number, _attackerLabel: string) => {},
        onEnemyDefeated: this.handleEnemyDefeated,
        onPoliceCleared: (_reason: 'defeated' | 'escaped' | 'hidden') => {},
        onSaberPickupClaimed: () => {},
        onGopnikTaunt: (_line: string) => {},
      },
      exactOrigin,
    );

    if (atkRes.hitEnemy && activeWeaponKind !== 'blaster') {
      this.audio.playPunchHit();
    }

    if (!this.inBeachMicroclimate && this.physics.activeFloorY < 1) {
      const horizLen = Math.hypot(dirX, dirZ) || 1;
      const pedDirX = dirX / horizLen;
      const pedDirZ = dirZ / horizLen;
      const hitRes = this.world.hitPedestrianAt(
        this.physics.walkerPos.x,
        this.physics.walkerPos.z,
        pedDirX,
        pedDirZ,
        activeWeaponKind === 'blaster' ? 26 : 3.8,
        1.85,
      );
      if (hitRes.count > 0) {
        this.quests.onPedestrianHit(hitRes.count);
        const coinGain = Math.round(10 + Math.random() * 15);
        const dropped = rollLootDrop('pedestrian');
        this.rpgCombat.spawnLootPouch(hitRes.hitX, hitRes.hitZ, dropped, coinGain, 0);
        this.audio.playLootDrop(dropped?.rarity === 'epic' || dropped?.rarity === 'legendary');
        this.quests.showToast('Удар по прохожему · На земле остался мешочек', 2.8);
        this.schedulePoliceDispatch();
      }
    }
  }

  public attackCombat(): void {
    this.performPlayerAttack();
  }

  public equipRpgItem(uid: string, target: RpgOwnerTarget, slotOverride?: RpgSlot): void {
    const preferredBag = target === 'player' ? this.playerInventory : this.companionInventory;
    const secondaryBag = target === 'player' ? this.companionInventory : this.playerInventory;
    let sourceBag = preferredBag;
    let idx = sourceBag.findIndex((i) => i.uid === uid);
    if (idx < 0) {
      sourceBag = secondaryBag;
      idx = sourceBag.findIndex((i) => i.uid === uid);
    }
    if (idx < 0) return;

    const item = sourceBag[idx];
    if (!canEquipOnTarget(item, target)) {
      this.quests.showToast(
        target === 'player'
          ? 'Серьги и световые мечи может надевать только спутница'
          : 'Бластеры может использовать только игрок',
        2.8,
      );
      return;
    }

    const targetEquipped = target === 'player' ? this.playerEquipped : this.companionEquipped;
    let equipSlot: RpgSlot = item.slot;
    if (equipSlot === 'ring1' || equipSlot === 'ring2') {
      if (slotOverride === 'ring1' || slotOverride === 'ring2') {
        equipSlot = slotOverride;
      } else if (!targetEquipped.ring1) {
        equipSlot = 'ring1';
      } else if (!targetEquipped.ring2) {
        equipSlot = 'ring2';
      }
    }
    const prev = targetEquipped[equipSlot];
    targetEquipped[equipSlot] = item;
    sourceBag.splice(idx, 1);
    if (prev && prev.uid !== item.uid) {
      preferredBag.push(prev);
    }
    if (target === 'player' && equipSlot === 'weapon' && this.weaponHolstered) {
      this.weaponHolstered = false;
    }
    this.syncRpgAppearance();
    this.quests.showToast(
      `Экипировано: ${item.name} (${target === 'player' ? 'Игрок' : 'Спутница'})`,
      2.6,
    );
    this.saveGame(false);
  }

  public transferRpgItem(uid: string, toTarget: RpgOwnerTarget): void {
    const fromBag = toTarget === 'companion' ? this.playerInventory : this.companionInventory;
    const toBag = toTarget === 'companion' ? this.companionInventory : this.playerInventory;
    const idx = fromBag.findIndex((i) => i.uid === uid);
    if (idx < 0) return;
    const item = fromBag[idx];
    if (!isSharedWearable(item) && !canEquipOnTarget(item, toTarget)) {
      this.quests.showToast('Эту вещь нельзя передать другому владельцу', 2.4);
      return;
    }
    fromBag.splice(idx, 1);
    toBag.push(item);
    this.quests.showToast(
      `Передано (${toTarget === 'companion' ? 'Спутнице' : 'Игроку'}): ${item.name}`,
      2.4,
    );
    this.saveGame(false);
  }

  public unequipRpgSlot(target: RpgOwnerTarget, slot: RpgSlot): void {
    const targetEquipped = target === 'player' ? this.playerEquipped : this.companionEquipped;
    const item = targetEquipped[slot];
    if (!item) return;
    targetEquipped[slot] = null;
    if (target === 'companion') {
      this.companionInventory.push(item);
    } else {
      this.playerInventory.push(item);
    }
    this.syncRpgAppearance();
    this.quests.showToast(`Снято: ${item.name}`, 2.2);
    this.saveGame(false);
  }

  public deleteRpgItem(uid: string): void {
    let idx = this.playerInventory.findIndex((i) => i.uid === uid);
    if (idx >= 0) {
      const removed = this.playerInventory.splice(idx, 1)[0];
      this.quests.showToast(`Удалено: ${removed.name}`, 2.0);
      this.saveGame(false);
      return;
    }
    idx = this.companionInventory.findIndex((i) => i.uid === uid);
    if (idx >= 0) {
      const removed = this.companionInventory.splice(idx, 1)[0];
      this.quests.showToast(`Удалено: ${removed.name}`, 2.0);
      this.saveGame(false);
    }
  }

  public startQuestAutopilot(questId?: string): void {
    if (questId) {
      this.selectQuest(questId);
    }
    this.customAutopilotTarget = null;
    if (this.autopilotMode !== 'quest') {
      this.toggleAutopilot();
      return;
    }
    this.autopilotArrivingStop = false;
    this.autopilotQuestId = this.quests.getActiveQuestId();
    this.autopilotStuckTimer = 0;
    this.autopilotAvoidTimer = 0;
    const g = this.quests.getActiveQuestGuidance(
      this.physics.activePlanetId,
      this.physics.position,
      this.world.getLandmarks(),
    );
    this.quests.showToast(
      g ? `Автопилот перенаправлен: ${g.targetName}` : 'Автопилот обновлён',
      3.0,
    );
  }

  public navigateAutopilotToPoi(name: string, x: number, z: number): void {
    if (this.interiorMode !== 'none') {
      this.quests.showToast('Выйдите на улицу, чтобы включить автопилот к месту', 2.8);
      return;
    }
    if (this.isInRvCabin) {
      this.returnToDriverSeat();
    }
    if (this.physics.isWalking) {
      const distCar = this.physics.walkerPos.distanceTo(this.physics.position);
      if (distCar > 16 || this.physics.activeFloorY > 5) {
        const wx = this.physics.walkerPos.x;
        const wz = this.physics.walkerPos.z;
        const wh = this.physics.walkerHeading;
        const candX = wx - Math.sin(wh + 0.5) * 5.2;
        const candZ = wz - Math.cos(wh + 0.5) * 5.2;
        this.world.fillBuildingsNear(candX, candZ, 34, _summonObstacles);
        const safe = getSafeSpawnCoords(candX, candZ, _summonObstacles);
        this.physics.position.set(safe.x, 0, safe.z);
        this.physics.heading = wh;
        this.physics.forwardSpeed = 0;
        this.physics.verticalSpeed = 0;
        this.physics.flightState = 'road';
      }
      this.enterVehicle();
      if (this.physics.isWalking) {
        this.quests.showToast('Сначала вернитесь в машину для автопилота', 2.6);
        return;
      }
    }
    if (!this.engineRunning) {
      this.engineRunning = true;
      this.audio.playEngineIgnition(true);
    }
    this.alignAutopilotRoadDir();
    this.customAutopilotTarget = { x, z, label: name };
    this.autopilotMode = 'quest';
    this.autopilotActive = true;
    this.autopilotArrivingStop = false;
    this.autopilotQuestId = null;
    this.autopilotStuckTimer = 0;
    this.autopilotAvoidTimer = 0;
    this.quests.showToast(`Автопилот · курс на «${name}»`, 3.2);
  }

  private alignAutopilotRoadDir(): void {
    const pos = this.physics.position;
    const cx = Math.round(pos.x / 320);
    const cz = Math.round(pos.z / 320);
    const arms = getChunkRoadArms(cx, cz, this.world.getWorldSeed());
    const fwdX = -Math.sin(this.physics.heading);
    const fwdZ = -Math.cos(this.physics.heading);
    const dirs = [
      { idx: 0, ok: arms.n, fx: 0, fz: -1 },
      { idx: 1, ok: arms.e, fx: 1, fz: 0 },
      { idx: 2, ok: arms.s, fx: 0, fz: 1 },
      { idx: 3, ok: arms.w, fx: -1, fz: 0 },
    ];
    let bestIdx = 0;
    let bestScore = -Infinity;
    for (const d of dirs) {
      if (!d.ok) continue;
      const dot = fwdX * d.fx + fwdZ * d.fz;
      if (dot > bestScore) {
        bestScore = dot;
        bestIdx = d.idx;
      }
    }
    this.autopilotDirIndex = bestIdx;
    this.autopilotLastIntersectionKey = '';
    this.autopilotStuckTimer = 0;
    this.autopilotAvoidTimer = 0;
    this.autopilotLastPosX = pos.x;
    this.autopilotLastPosZ = pos.z;
  }

  public toggleCruiseAutopilot(): void {
    this.customAutopilotTarget = null;
    if (this.interiorMode !== 'none' || this.physics.isWalking) {
      this.autopilotMode = 'off';
      this.autopilotActive = false;
      this.autopilotArrivingStop = false;
      this.autopilotStatusText = null;
      return;
    }
    if (this.autopilotMode === 'cruise') {
      this.autopilotMode = 'off';
      this.autopilotActive = false;
      this.autopilotArrivingStop = false;
      this.autopilotStatusText = null;
      this.quests.showToast('Круиз-автопилот отключён', 2.2);
      return;
    }
    if (!this.engineRunning) {
      this.engineRunning = true;
      this.audio.playEngineIgnition(true);
    }
    this.alignAutopilotRoadDir();
    this.autopilotMode = 'cruise';
    this.autopilotActive = true;
    this.autopilotArrivingStop = false;
    this.autopilotQuestId = null;

    const fs = this.physics.flightState;
    if (fs === 'space' || fs === 'orbit') {
      this.quests.showToast('Круиз · Медитативный полёт в космосе', 3.2);
    } else if (fs === 'flight' || fs === 'ascending') {
      this.quests.showToast('Круиз · Медитативное парение над дорогами и городом', 3.4);
    } else {
      this.quests.showToast('Круиз · Медитативная поездка по дорогам', 3.2);
    }
  }

  public toggleAutopilot(): void {
    this.customAutopilotTarget = null;
    if (this.interiorMode !== 'none' || this.physics.isWalking) {
      this.autopilotMode = 'off';
      this.autopilotActive = false;
      this.autopilotArrivingStop = false;
      this.autopilotStatusText = null;
      return;
    }
    if (this.autopilotMode === 'quest') {
      this.autopilotMode = 'off';
      this.autopilotActive = false;
      this.autopilotArrivingStop = false;
      this.autopilotStatusText = null;
      this.quests.showToast('Автопилот отключён', 2.2);
      return;
    }
    if (!this.engineRunning) {
      this.engineRunning = true;
      this.audio.playEngineIgnition(true);
    }
    this.alignAutopilotRoadDir();
    this.autopilotMode = 'quest';
    this.autopilotActive = true;
    this.autopilotArrivingStop = false;
    this.autopilotQuestId = this.quests.getActiveQuestId();

    const pos = this.physics.position;
    const guidance = this.quests.getActiveQuestGuidance(
      this.physics.activePlanetId,
      pos,
      this.world.getLandmarks(),
    );
    this.quests.showToast(
      guidance
        ? `Автопилот: ведём к метке «${guidance.targetName}»`
        : 'Автопилот включён · Смотрите по сторонам',
      3.4,
    );
  }

  public toggleCabinTint(): void {
    this.cabinTintDark = !this.cabinTintDark;
    if (this.cabinTintDark) {
      this.roadsideChat = null;
      this.rpgCombat.setRoadsideNpc(false);
    }
    this.quests.showToast(
      this.cabinTintDark ? 'Полная тонировка для сна включена' : 'Стёкла салона снова прозрачные',
      2.4,
    );
    this.saveGame(false);
  }

  public toggleCabinRoofLight(): void {
    this.cabinRoofLight = !this.cabinRoofLight;
    this.quests.showToast(
      this.cabinRoofLight ? 'Свет на крыше в салоне включён' : 'Свет на крыше выключен',
      2.2,
    );
    this.saveGame(false);
  }

  public toggleCabinHeadlights(): void {
    this.cabinHeadlightsOn = !this.cabinHeadlightsOn;
    this.quests.showToast(
      this.cabinHeadlightsOn ? 'Передние фары включены' : 'Передние фары выключены',
      2.2,
    );
    this.saveGame(false);
  }

  public toggleCabinSeatsRecline(): void {
    this.cabinSeatsReclined = !this.cabinSeatsReclined;
    this.quests.showToast(
      this.cabinSeatsReclined
        ? 'Сиденья разложены для сна и отдыха'
        : 'Сиденья возвращены в обычное положение',
      2.6,
    );
    if (this.cabinSeatsReclined && this.cabinMonitorOpen && this.hasCompanion) {
      this.quests.setCompanionNote(
        '«Как уютно лежать вдвоём… И фильм, и тёплый салон!»',
        4.8,
      );
    }
    this.saveGame(false);
  }

  public toggleCabinMonitor(): void {
    this.cabinMonitorOpen = !this.cabinMonitorOpen;
    this.quests.showToast(
      this.cabinMonitorOpen
        ? 'Выдвижной монитор: фильм «Звёздный горизонт»'
        : 'Выдвижной монитор убран',
      2.6,
    );
    if (this.cabinMonitorOpen && this.hasCompanion) {
      this.quests.setCompanionNote(
        '«Включил фильм на потолочном экране! Давай посмотрим вместе».',
        4.6,
      );
    }
    this.saveGame(false);
  }

  public toggleCabinWipers(): void {
    this.cabinWipersOn = !this.cabinWipersOn;
    this.quests.showToast(
      this.cabinWipersOn ? 'Дворники на лобовом стекле включены' : 'Дворники выключены',
      2.2,
    );
    this.saveGame(false);
  }

  public setCameraZoom(zoom: number): void {
    this.cameraZoom = THREE.MathUtils.clamp(zoom, 1.0, 12.0);
  }

  public toggleThirdPersonView(): void {
    this.thirdPersonView = !this.thirdPersonView;
    this.audio.playDoorLatch(this.thirdPersonView);
    this.quests.showToast(
      this.thirdPersonView
        ? 'Вид от 3-го лица включён (когда вы пешком)'
        : 'Вид от 1-го лица включён',
      2.6,
    );
  }

  public interactNearbyCinema(): boolean {
    if (
      this.cinemaCooldown > 0 ||
      this.interiorMode !== 'none' ||
      this.physics.flightState === 'space' ||
      this.physics.flightState === 'orbit' ||
      this.physics.position.y >= 8
    ) {
      return false;
    }
    const refPos = this.physics.isWalking ? this.physics.walkerPos : this.physics.position;
    const hit = this.world.getNearestCinema(refPos.x, refPos.z);
    const speedKmh = Math.abs(this.physics.forwardSpeed) * 3.6;
    if (!hit || hit.distance > 34 || (!this.physics.isWalking && speedKmh >= 34)) {
      return false;
    }
    this.cinemaCooldown = 10.0;
    const stats = computeRpgStats(this.playerEquipped, this.companionEquipped);
    this.rpgHp = Math.min(stats.maxHp, this.rpgHp + 35);
    this.quests.credits += 45;
    this.audio.playChime('coffee');
    this.quests.showToast(
      `Кинотеатр «${hit.landmark.name}»: посмотрели 3D-сеанс с попкорном! (+45 ✦, +35 HP)`,
      4.2,
    );
    if (this.hasCompanion) {
      this.quests.setCompanionNote(
        '«Какой классный фильм в 3D! А солёный попкорн просто супер — давай ещё куда-нибудь заедем!»',
        5.0,
      );
    }
    this.saveGame(false);
    return true;
  }

  public captureCameraPhoto(): string | null {
    if (this.disposed || this.contextLost) return null;
    try {
      this.postFx.render();
      return this.renderer.domElement.toDataURL('image/jpeg', 0.85);
    } catch {
      return null;
    }
  }

  public summonVehicleToPlayer(): void {
    if (this.interiorMode !== 'none') {
      this.quests.showToast('Выйдите на улицу, чтобы вызвать машину', 2.6);
      return;
    }
    if (!this.physics.isWalking) {
      this.quests.showToast('Вы уже находитесь в машине', 2.4);
      return;
    }
    if (this.vehicleSummon?.active) {
      this.quests.showToast('Автодом уже подлетает к вам!', 2.0);
      return;
    }

    const wx = this.physics.walkerPos.x;
    const wz = this.physics.walkerPos.z;
    const floorY = this.physics.activeFloorY;
    const wh = this.physics.walkerHeading;
    // Pick a clean landing spot ~6.2m ahead/to the side of the player
    const candX = wx - Math.sin(wh + 0.55) * 6.2;
    const candZ = wz - Math.cos(wh + 0.55) * 6.2;
    this.world.fillBuildingsNear(candX, candZ, 36, _summonObstacles);
    const safe =
      floorY > 5
        ? { x: candX, z: candZ }
        : getSafeSpawnCoords(candX, candZ, _summonObstacles);
    if (this.physics.walkClampRect) {
      const r = this.physics.walkClampRect;
      safe.x = THREE.MathUtils.clamp(safe.x, r.x - r.halfW + 1.5, r.x + r.halfW - 1.5);
      safe.z = THREE.MathUtils.clamp(safe.z, r.z - r.halfD + 1.5, r.z + r.halfD - 1.5);
    }

    const water = this.world.fillWaterInfoAt(safe.x, safe.z, this._probeWater);
    const onBridge = this.world.isOverRiverBridge(safe.x, safe.z);
    const toWater = Boolean(water.inWater && !onBridge && floorY <= 2);
    const targetY = toWater ? WATER_SURFACE_Y + 0.48 : water.isBeach && floorY <= 2 ? water.bedY : floorY;

    _summonStartPos.copy(this.physics.position);
    _summonTargetPos.set(safe.x, targetY, safe.z);
    const dist = _summonStartPos.distanceTo(_summonTargetPos);
    if (dist < 4.0) {
      this.quests.showToast('Автодом уже припаркован рядом с вами', 2.2);
      return;
    }

    const targetHeading = wh + Math.PI * 0.5;
    this.physics.forwardSpeed = 0;
    this.physics.verticalSpeed = 0;
    this.physics.flightState = 'flight';
    this.physics.targetFlightAltitude = Math.max(targetY + 3, _summonStartPos.y + 4);
    this.vehicleSummon = {
      active: true,
      startHeading: this.physics.heading,
      targetHeading,
      progress: 0,
      duration: THREE.MathUtils.clamp(1.6 + dist / 46, 1.8, 4.2),
      floorY,
      toWater,
      arcHeight: Math.min(28, 6 + dist * 0.14),
    };
    this.audio.playBoostWhoosh();
    this.quests.showToast('Автодом «Горизонт» летит к вашей позиции!', 3.0);
  }

  private getLookingAtDoorSide(): 'left' | 'right' | null {
    if (this.interiorMode !== 'none' || this.physics.isWalking || this.isInRvCabin) return null;
    if (this.lookYaw > 0.46) return 'left';
    if (this.lookYaw < -0.58) return 'right';
    return null;
  }

  public enterRvCabin(): boolean {
    const allowedState =
      this.physics.flightState === 'road' ||
      this.physics.flightState === 'ascending' ||
      this.physics.flightState === 'flight' ||
      this.physics.flightState === 'orbit' ||
      this.physics.flightState === 'space';
    if (
      this.interiorMode !== 'none' ||
      this.physics.isWalking ||
      this.isInRvCabin ||
      !allowedState
    ) {
      if (
        this.physics.flightState === 'entering' ||
        this.physics.flightState === 'descending' ||
        this.physics.flightState === 'launching' ||
        this.physics.flightState === 'launching_orbit'
      ) {
        this.quests.showToast('Дождитесь завершения манёвра, чтобы пройти в мини-дом', 2.4);
      }
      return false;
    }
    if (this.physics.flightState === 'ascending') {
      this.physics.targetFlightAltitude = Math.max(76, this.physics.position.y);
    }
    this.roadsideChat = null;
    this.rpgCombat.setRoadsideNpc(false);
    this.isInRvCabin = true;
    this.rvCustomizing = false;
    this.rvPose = 'stand';
    this.rvPlayerLocalPos.set(0, 0.195, 1.05);
    this.rvLookYaw = Math.PI;
    this.rvLookPitch = 0;
    this.lookStickX = 0;
    this.lookStickY = 0;
    this.rvWalkBob = 0;
    this.camera.position.set(0, 1.66, 1.05);
    this.camera.rotation.set(0, Math.PI, 0);
    this.vehicleGroup.add(this.camera);

    const enterToast = this.autopilotActive
      ? 'Мини-дом · Автопилот ведёт автодом к цели'
      : this.physics.flightState === 'orbit'
        ? 'Мини-дом на орбите планеты'
        : this.physics.flightState === 'space'
          ? 'Мини-дом в открытом космосе'
          : this.physics.flightState === 'flight' || this.physics.flightState === 'ascending'
            ? 'Мини-дом · Автодом парит над облаками'
            : 'Вы вошли в мини-дом в задней части авто';
    this.quests.showToast(enterToast, 3.0);
    return true;
  }

  public setRvCustomizing(active: boolean, panelOpen = true): void {
    const next = Boolean(active && this.isInRvCabin);
    this.rvCustomPanelOpen = panelOpen;
    if (this.rvCustomizing === next) return;
    this.rvCustomizing = next;
    this.lookStickX = 0;
    this.lookStickY = 0;
    if (next) {
      this.rvPreviewYaw = 0.85;
      this.rvPreviewPitch = 0.2;
      const aspect = this.camera.aspect || 1;
      this.rvPreviewLookY = panelOpen ? (aspect < 1 ? -0.58 : -0.32) : 0.92;
    } else if (this.isInRvCabin) {
      if (this.rvPose === 'lie') {
        const anchor = this.cockpit.getRvBedCameraAnchor();
        this.camera.position.copy(anchor.pos);
      } else {
        this.camera.position.set(this.rvPlayerLocalPos.x, 1.66, this.rvPlayerLocalPos.z);
      }
      this.camera.rotation.order = 'YXZ';
      this.camera.rotation.set(this.rvLookPitch, this.rvLookYaw, 0);
    }
  }

  public updateVehicleCustomization(partial: Partial<VehicleCustomization>): void {
    this.vehicleCustom = {
      ...this.vehicleCustom,
      ...partial,
    };
    this.cockpit.applyCustomization(this.vehicleCustom);
    this.headlightLeft.color.set(this.vehicleCustom.headlightColor);
    this.headlightRight.color.set(this.vehicleCustom.headlightColor);
    this.saveGame(false);
  }

  public resetVehicleCustomization(): void {
    this.vehicleCustom = { ...DEFAULT_VEHICLE_CUSTOMIZATION };
    this.cockpit.applyCustomization(this.vehicleCustom);
    this.headlightLeft.color.set(this.vehicleCustom.headlightColor);
    this.headlightRight.color.set(this.vehicleCustom.headlightColor);
    this.quests.showToast('Внешний вид авто сброшен к стандартному', 2.4);
    this.saveGame(false);
  }

  public returnToDriverSeat(): void {
    if (!this.isInRvCabin) return;
    this.isInRvCabin = false;
    this.rvCustomizing = false;
    this.rvPose = 'stand';
    this.lookYaw = 0;
    this.lookPitch = 0;
    this.targetLookYaw = 0;
    this.targetLookPitch = 0;
    this.lookStickX = 0;
    this.lookStickY = 0;
    this.camera.position.set(
      -0.42,
      this.cabinSeatsReclined ? 0.87 : 1.13,
      this.cabinSeatsReclined ? 0.28 : 0.08,
    );
    this.camera.rotation.set(0, 0, 0);
    this.vehicleGroup.add(this.camera);
    this.quests.showToast('Вы вернулись за руль кабины', 2.2);
  }

  public toggleRvLights(): void {
    this.rvLightsOn = !this.rvLightsOn;
    this.quests.showToast(
      this.rvLightsOn ? 'Освещение мини-дома включено' : 'Освещение мини-дома выключено',
      2.2,
    );
    this.saveGame(false);
  }

  public toggleRvTv(): void {
    this.rvTvOn = !this.rvTvOn;
    this.quests.showToast(
      this.rvTvOn ? 'Телевизор в мини-доме включён' : 'Телевизор выключен',
      2.4,
    );
    this.saveGame(false);
  }

  public brewRvCoffee(): void {
    this.rvCoffeeBrewed = !this.rvCoffeeBrewed;
    if (this.rvCoffeeBrewed) {
      this.quests.showToast('Кофеварка: свежесваренный кофе готов!', 2.8);
      if (this.hasCompanion) {
        this.quests.setCompanionNote(
          '«Ммм, какой аромат кофе по всему мини-дому! Идеальный перерыв в пути».',
          4.6,
        );
      }
    } else {
      this.quests.showToast('Чашки убраны со стойки', 2.0);
    }
    this.saveGame(false);
  }

  public toggleRvShower(): void {
    this.rvShowerOn = !this.rvShowerOn;
    this.quests.showToast(
      this.rvShowerOn ? 'Тёплый душ включён' : 'Душ выключен',
      2.4,
    );
    this.saveGame(false);
  }

  public useRvToilet(): void {
    this.cockpit.triggerToiletFlush();
    this.quests.showToast('Санузел: вода смыта · Полный комфорт', 2.4);
  }

  public toggleRvBedPose(): void {
    if (!this.isInRvCabin) return;
    if (this.rvPose === 'lie') {
      this.rvPose = 'stand';
      this.rvPlayerLocalPos.set(-0.18, 0.195, 3.65);
      this.rvLookYaw = Math.PI * 0.5;
      this.rvLookPitch = 0;
      this.quests.showToast('Вы встали с кровати', 2.0);
    } else {
      this.rvPose = 'lie';
      this.rvLookYaw = 0.22;
      this.rvLookPitch = 0.08;
      this.quests.showToast('Вы легли на кровать в мини-доме', 2.6);
    }
  }

  public toggleRvWindowTint(): void {
    this.rvWindowTinted = !this.rvWindowTinted;
    if (this.rvWindowTinted) {
      this.roadsideChat = null;
      this.rpgCombat.setRoadsideNpc(false);
    }
    this.quests.showToast(
      this.rvWindowTinted ? 'Окна мини-дома затонированы' : 'Окна мини-дома снова прозрачные',
      2.4,
    );
    this.saveGame(false);
  }

  public toggleRvSunroof(): void {
    this.rvSunroofOpen = !this.rvSunroofOpen;
    this.audio.playChime('hatch');
    this.quests.showToast(
      this.rvSunroofOpen
        ? 'Панорамный люк открыт · Посмотрите вверх на небо'
        : 'Шторка панорамного люка закрыта',
      2.6,
    );
    this.saveGame(false);
  }

  public useRvFridge(): void {
    this.rvFridgeOpen = !this.rvFridgeOpen;
    this.audio.playChime('fridge');
    if (this.rvFridgeOpen) {
      this.quests.showToast('Мини-бар открыт · Прохладный галактический нектар', 2.8);
      if (this.hasCompanion) {
        this.quests.setCompanionNote(
          '«О, там как раз охлаждённые напитки! Идеально освежиться в полёте».',
          4.5,
        );
      }
    } else {
      this.quests.showToast('Дверца мини-холодильника закрыта', 2.0);
    }
  }

  public serveRvCoffeeToCompanion(): void {
    if (!this.hasCompanion) return;
    if (!this.rvCoffeeBrewed) {
      this.rvCoffeeBrewed = true;
    }
    this.audio.playChime('coffee');
    this.quests.credits += 10;
    this.quests.setCompanionNote(
      '«Спасибо за горячий кофе! С тобой даже среди далёких звёзд чувствуешь себя дома».',
      5.2,
    );
    this.quests.showToast('Угостили спутницу горячим кофе (+10 ✦)', 3.0);
    this.quests.advanceCoupleMoments();
    this.saveGame(false);
  }

  public setGraphicsQuality(quality: number): void {
    this.applyGraphicsQuality(quality, true);
  }

  private applyGraphicsQuality(quality: number, persist: boolean): void {
    const q = THREE.MathUtils.clamp(quality, 0, 1);
    this.graphicsQuality = q;

    const defaultMaxDpr = this.isSoftwareGl
      ? 1
      : this.isLowTierGpu
        ? 1.0
        : this.isTouchDevice
          ? 1.25
          : 1.75;
    const defaultMinDpr = this.isSoftwareGl
      ? 1
      : this.isLowTierGpu
        ? 0.72
        : this.isTouchDevice
          ? 0.9
          : 1.1;

    if (q <= 0.5) {
      const t = q / 0.5;
      this.baseMaxDpr = this.isSoftwareGl ? 1 : THREE.MathUtils.lerp(0.65, defaultMaxDpr, t);
      this.minAdaptiveDpr = this.isSoftwareGl ? 1 : THREE.MathUtils.lerp(0.55, defaultMinDpr, t);
    } else {
      const t = (q - 0.5) / 0.5;
      const hiMax = this.isSoftwareGl ? 1 : this.isTouchDevice ? 1.85 : 2.0;
      const hiMin = this.isSoftwareGl ? 1 : this.isTouchDevice ? 1.1 : 1.35;
      this.baseMaxDpr = THREE.MathUtils.lerp(defaultMaxDpr, hiMax, t);
      this.minAdaptiveDpr = THREE.MathUtils.lerp(defaultMinDpr, hiMin, t);
    }

    this.currentDpr = Math.min(window.devicePixelRatio || 1, this.baseMaxDpr);
    this.renderer.setPixelRatio(this.currentDpr);
    this.postFxDisabledByPerf = false;
    this.postFx.setSize(
      this.container.clientWidth || window.innerWidth,
      Math.max(1, this.container.clientHeight || window.innerHeight),
      this.currentDpr,
    );
    this.postFx.setEnabled(!this.isSoftwareGl && !this.isLowTierGpu && q >= 0.48);

    const allowShadows = !this.isSoftwareGl && (this.isLowTierGpu ? q >= 0.72 : q >= 0.35);
    this.renderer.shadowMap.enabled = allowShadows;
    this.sky.sunLight.castShadow = allowShadows;

    this.sky.setQualityScale(q, this.isTouchDevice);
    this.world.setQualityProfile(q, this.isLowTierGpu || this.isSoftwareGl, this.isTouchDevice);
    this.cockpit.setWeatherDetail(q < 0.3 ? 0 : 1);

    if (persist) {
      writeGraphicsQuality(q);
    }
  }

  public toggleCabinAudio(): void {
    const on = this.audio.toggle();
    this.quests.showToast(
      on ? 'Радио салона: космическая медитативная волна' : 'Радио салона выключено',
      2.6,
    );
  }

  public toggleEngineIgnition(): void {
    this.audio.unlockFromGesture();
    this.engineRunning = !this.engineRunning;
    if (!this.engineRunning) {
      this.autopilotMode = 'off';
      this.autopilotActive = false;
      this.autopilotArrivingStop = false;
      this.autopilotStatusText = null;
      if (this.physics.flightState === 'flight' || this.physics.flightState === 'ascending') {
        this.physics.flightState = 'descending';
      }
      this.audio.playEngineIgnition(false);
      this.quests.showToast('Двигатель заглушён · Можно запустить во вкладке «Салон»', 2.8);
    } else {
      this.audio.playEngineIgnition(true);
      this.quests.showToast('Двигатель запущен · Приятного пути', 2.4);
    }
    this.saveGame(false);
  }

  public updateAudioSettings(partial: Partial<AudioSettings>): void {
    this.audio.unlockFromGesture();
    this.audioSettings = {
      ...this.audioSettings,
      ...partial,
    };
    this.audio.setSettings(this.audioSettings);
    writeAudioSettings(this.audioSettings);
  }

  public toggleAudioMute(): void {
    this.updateAudioSettings({ muted: !this.audioSettings.muted });
  }

  public unlockAudioFromUi(): void {
    this.audio.unlockFromGesture();
  }

  public callCompanionToCab(): void {
    if (!this.hasCompanion || this.companionLocation === 'cab') return;
    this.companionLocation = 'cab';
    this.rvCompActivity = null;
    this.quests.setCompanionNote('«Уже иду обратно в кабину! Люблю сидеть рядом с тобой в дороге».', 4.8);
    this.quests.showToast('Спутница вернулась в кабину', 2.6);
    this.saveGame(false);
  }

  public sendCompanionToRv(): void {
    if (!this.hasCompanion || this.companionLocation === 'rv') return;
    this.companionLocation = 'rv';
    this.rvCompLocalPos.set(0.18, 0.195, 1.35);
    this.rvCompHeading = Math.PI;
    this.rvCompTargetIdx = 0;
    this.rvCompPauseTimer = 0.6;
    this.rvCompActivity = 'Готовит кофе на кухне';
    this.quests.setCompanionNote('«Пойду пройдусь в мини-дом — заглядывай ко мне на автопилоте!»', 4.8);
    this.quests.showToast('Спутница ушла в мини-дом', 2.6);
    this.saveGame(false);
  }

  public toggleDoorWindow(): void {
    const inSpaceLike =
      this.physics.flightState === 'space' ||
      this.physics.flightState === 'orbit' ||
      this.physics.spaceFactor > 0.25;
    if (inSpaceLike) {
      this.quests.showToast('В космосе окна заблокированы — салон герметичен (+22°C)', 3.2);
      return;
    }
    const side = this.getLookingAtDoorSide();
    if (!side) return;
    if (side === 'left') {
      this.leftWindowOpen = !this.leftWindowOpen;
      this.audio.playWindowSlide(this.leftWindowOpen);
      if (this.leftWindowOpen) {
        this.roadsideCooldown = Math.min(this.roadsideCooldown, 1.4);
      }
      this.quests.showToast(
        this.leftWindowOpen
          ? 'Левое окно открыто · Прохожие могут подойти к вам'
          : 'Левое окно закрыто · Тишина в салоне',
        2.6,
      );
    } else {
      this.rightWindowOpen = !this.rightWindowOpen;
      this.audio.playWindowSlide(this.rightWindowOpen);
      if (this.rightWindowOpen) {
        this.roadsideCooldown = Math.min(this.roadsideCooldown, 1.4);
      }
      this.quests.showToast(
        this.rightWindowOpen
          ? 'Правое окно открыто · Прохожие могут подойти к вам'
          : 'Правое окно закрыто · Тишина в салоне',
        2.6,
      );
    }
  }

  public enterNearestPlanet(): void {
    if (this.physics.flightState !== 'space') return;
    if (this.nearestPlanetDist <= this.nearestPlanet.orbitRange * 1.35) {
      const sites = getPlanetLandingSites(this.nearestPlanet.id);
      this.physics.enterPlanetOrbit(this.nearestPlanet, sites[0]?.id ?? null);
      this.quests.onOrbitEntered();
      this.quests.showToast(`Орбита · ${this.nearestPlanet.name} — выберите точку посадки`, 3.6);
      this.saveGame(false);
    }
  }

  public selectLandingSite(siteId: string): void {
    if (this.physics.flightState !== 'orbit') return;
    this.physics.selectedLandingSiteId = siteId;
    const planet = getPlanetConfig(this.physics.activePlanetId);
    const site = getPlanetLandingSites(planet.id).find((s) => s.id === siteId);
    if (site) {
      getLandingSiteSpaceWorldPos(planet, site, _beaconWorldPos);
      const dx = _beaconWorldPos.x - planet.spacePos.x;
      const dz = _beaconWorldPos.z - planet.spacePos.z;
      if (Math.hypot(dx, dz) > 8) {
        this.physics.orbitTheta = Math.atan2(dx, dz);
      }
      this.quests.showToast(`Выбрана посадка: ${site.name}`, 2.4);
    }
  }

  public descendToSelectedSite(siteId?: string): void {
    if (this.physics.flightState !== 'orbit') return;
    const sites = getPlanetLandingSites(this.physics.activePlanetId);
    const targetId = siteId ?? this.physics.selectedLandingSiteId ?? sites[0]?.id;
    const site = sites.find((s) => s.id === targetId) ?? sites[0];
    if (!site) return;

    const spawnX = site.approachX ?? site.x;
    const spawnZ = site.approachZ ?? site.z;
    const lookX = site.lookAtX ?? site.x;
    const lookZ = site.lookAtZ ?? site.z;

    this.physics.selectedLandingSiteId = site.id;
    this.physics.descendToSite(spawnX, spawnZ, lookX, lookZ);
    this.quests.onOrbitLandingCompleted(this.physics.activePlanetId, site.name);
    this.quests.showToast(`Вход в атмосферу · ${site.name}`, 3.5);
    this.saveGame(false);
  }

  public interactNearbySpecialSpot(): boolean {
    if (
      this.interiorMode !== 'none' ||
      this.physics.flightState === 'space' ||
      this.physics.flightState === 'orbit' ||
      this.physics.position.y >= 8
    ) {
      return false;
    }
    const refPos = this.physics.isWalking ? this.physics.walkerPos : this.physics.position;
    const hit = this.world.getNearestSpecialSpot(refPos.x, refPos.z);
    const speedKmh = Math.abs(this.physics.forwardSpeed) * 3.6;
    if (!hit || hit.distance > 34 || (!this.physics.isWalking && speedKmh >= 34)) {
      return false;
    }
    this.quests.onSpecialSpotInteracted(hit.spot);
    this.saveGame(false);
    return true;
  }

  public openElevatorMenu(): boolean {
    if (this.physics.flightState === 'space' || this.physics.flightState === 'orbit') {
      return false;
    }
    if (this.interiorMode === 'aquapark') {
      if (!this.interior.isNearAquaparkElevator(this.physics.walkerPos.x, this.physics.walkerPos.z)) {
        this.quests.showToast('Подойдите к лифту у выхода аквапарка', 2.4);
        return false;
      }
      this.elevatorModalOpen = true;
      return true;
    }
    if (this.interiorMode !== 'none') return false;
    if (this.physics.isWalking && this.physics.activeFloorY > 5) {
      const walkClub = this.world.getRooftopClubUnder(
        this.physics.walkerPos.x,
        this.physics.walkerPos.z,
        this.physics.walkerPos.y,
        6,
      );
      if (!walkClub) return false;
      const elPos = this.world.getRooftopElevatorWorldPos(walkClub);
      if (Math.hypot(this.physics.walkerPos.x - elPos.x, this.physics.walkerPos.z - elPos.z) > 4.6) {
        this.quests.showToast('Подойдите к кабине лифта на крыше', 2.4);
        return false;
      }
      const nearestTower = this.world.getNearestElevatorTower(walkClub.x, walkClub.z);
      if (nearestTower) {
        this.activeElevatorTowerId = nearestTower.tower.id;
      }
      this.rooftopBinocularsActive = false;
      this.elevatorModalOpen = true;
      return true;
    }

    const refPos = this.physics.isWalking ? this.physics.walkerPos : this.physics.position;
    if (refPos.y >= 8) return false;
    const hit = this.world.getNearestElevatorTower(refPos.x, refPos.z);
    const speedKmh = Math.abs(this.physics.forwardSpeed) * 3.6;
    if (!hit || hit.distance > 16 || (!this.physics.isWalking && speedKmh >= 18)) {
      return false;
    }
    this.activeElevatorTowerId = hit.tower.id;
    this.elevatorModalOpen = true;
    return true;
  }

  public closeElevatorMenu(): void {
    this.elevatorModalOpen = false;
  }

  public selectElevatorFloor(target: 'street' | 'aquapark' | 'rooftop'): void {
    this.elevatorModalOpen = false;
    this.rooftopBinocularsActive = false;
    this.isRidingAquaparkSlide = false;
    const refPos =
      this.interiorMode !== 'none'
        ? this.savedOutdoorWalkPos
        : this.physics.isWalking
          ? this.physics.walkerPos
          : this.physics.position;
    const tower =
      (this.activeElevatorTowerId ? this.world.getElevatorTowerById(this.activeElevatorTowerId) : null) ??
      this.world.getNearestElevatorTower(refPos.x, refPos.z)?.tower ??
      null;
    if (!tower) return;
    this.activeElevatorTowerId = tower.id;

    if (target === 'street') {
      if (this.interiorMode === 'aquapark') {
        this.savedOutdoorWalkPos.set(tower.x, 0, tower.z);
        this.savedOutdoorCompanionPos.set(tower.x + 1.1, 0, tower.z + 0.5);
        this.exitInterior();
        return;
      }
      if (this.physics.isWalking && this.physics.activeFloorY > 5) {
        this.physics.walkClampRect = null;
        this.physics.activeFloorY = 0;
        this.physics.isSwimming = false;
        this.physics.isUnderwater = false;
        this.physics.companionIsSwimming = false;
        this.physics.walkerPos.set(tower.x, 0, tower.z);
        this.physics.walkerPitch = 0;
        this.physics.companionPos.set(tower.x + 1.0, 0, tower.z + 0.5);
        this.physics.companionMoveSpeed = 0;
        this.walkerGroup.position.copy(this.physics.walkerPos);
        this.walkerGroup.rotation.set(0, this.physics.walkerHeading, 0);
        this.camera.position.set(0, 1.66, 0);
        this.camera.rotation.set(0, 0, 0);
        this.walkerGroup.add(this.camera);
        this.lookYaw = 0;
        this.lookPitch = 0;
        this.targetLookYaw = 0;
        this.targetLookPitch = 0;
        this.audio.playDoorLatch(false);
        this.quests.showToast('Лифт · 1 этаж (Улица)', 2.4);
      }
      return;
    }

    if (target === 'aquapark') {
      if (this.interiorMode === 'aquapark') {
        this.quests.showToast('Вы уже на 12 этаже · Крытый аквапарк', 2.2);
        return;
      }
      if (this.interiorMode !== 'none') {
        this.interior.setMode('none');
        this.interiorMode = 'none';
      }
      if (this.physics.isWalking && this.physics.activeFloorY > 5) {
        this.physics.walkClampRect = null;
        this.physics.activeFloorY = 0;
        this.physics.walkerPos.set(tower.x, 0, tower.z);
        this.physics.companionPos.set(tower.x + 1.1, 0, tower.z + 0.5);
      }
      this.enterInterior('aquapark', tower.aquaparkName);
      this.audio.playDoorLatch(false);
      this.quests.onAquaparkVisited(tower.aquaparkName);
      this.saveGame(false);
      return;
    }

    if (target === 'rooftop') {
      if (this.interiorMode !== 'none') {
        this.interior.setMode('none');
        this.interiorMode = 'none';
        this.interiorPose = 'stand';
        this.interiorLabel = null;
        this.activeSeat = null;
        this.enteredFromCar = false;
        this.interiorPhysicsOpts.waterSampleFn = undefined;
      }
      if (!this.physics.isWalking) {
        if (!this.physics.exitVehicle({ floorY: 0 })) return;
      }
      this.autopilotMode = 'off';
      this.autopilotActive = false;
      this.isInRvCabin = false;
      this.rvCustomizing = false;
      this.roadsideChat = null;
      this.rpgCombat.setRoadsideNpc(false);
      this.physics.isSwimming = false;
      this.physics.isUnderwater = false;
      this.physics.companionIsSwimming = false;

      const elPos = this.world.getRooftopElevatorWorldPos(tower.club);
      this.physics.activeFloorY = tower.club.y;
      this.physics.walkClampRect = {
        x: tower.club.x,
        z: tower.club.z,
        halfW: tower.club.halfW,
        halfD: tower.club.halfD,
      };
      this.physics.walkerPos.set(elPos.x, elPos.y, elPos.z);
      this.physics.walkerHeading = Math.PI * 0.25;
      this.physics.walkerPitch = 0;
      this.physics.companionPos.set(elPos.x - 1.2, elPos.y, elPos.z + 1.0);
      this.physics.companionHeading = Math.PI * 0.25;
      this.physics.companionMoveSpeed = 0;
      this.walkerGroup.position.copy(this.physics.walkerPos);
      this.walkerGroup.rotation.set(0, this.physics.walkerHeading, 0);
      this.camera.position.set(0, 1.66, 0);
      this.camera.rotation.set(0, 0, 0);
      this.walkerGroup.add(this.camera);
      this.lookYaw = 0;
      this.lookPitch = 0;
      this.targetLookYaw = 0;
      this.targetLookPitch = 0;
      this.lookStickX = 0;
      this.lookStickY = 0;
      this.audio.playDoorLatch(false);
      this.quests.onRooftopClubVisited(tower.rooftopName);
      this.quests.showToast(`Лифт · 35 этаж: ${tower.rooftopName}`, 3.2);
      this.saveGame(false);
    }
  }

  public rideAquaparkSlide(): boolean {
    if (
      this.interiorMode !== 'aquapark' ||
      this.interiorPose !== 'stand' ||
      this.isRidingAquaparkSlide ||
      !this.interior.isNearAquaparkSlide(this.physics.walkerPos.x, this.physics.walkerPos.z)
    ) {
      return false;
    }
    this.isRidingAquaparkSlide = true;
    this.aquaparkSlideProgress = 0;
    this.audio.playBoostWhoosh();
    this.quests.showToast('Поехали с водной горки!', 2.5);
    return true;
  }

  public toggleRooftopBinoculars(): void {
    if (this.interiorMode !== 'none' || !this.physics.isWalking || this.physics.activeFloorY <= 5) {
      this.rooftopBinocularsActive = false;
      return;
    }
    const walkClub = this.world.getRooftopClubUnder(
      this.physics.walkerPos.x,
      this.physics.walkerPos.z,
      this.physics.walkerPos.y,
      6,
    );
    if (!walkClub) {
      this.rooftopBinocularsActive = false;
      return;
    }
    const bPos = this.world.getRooftopBinocularsWorldPos(walkClub);
    if (Math.hypot(this.physics.walkerPos.x - bPos.x, this.physics.walkerPos.z - bPos.z) > 4.2) {
      this.rooftopBinocularsActive = false;
      this.quests.showToast('Подойдите ближе к панорамному биноклю на краю крыши', 2.4);
      return;
    }
    this.rooftopBinocularsActive = !this.rooftopBinocularsActive;
    if (this.rooftopBinocularsActive) {
      this.quests.showToast('Бинокль 3.2× · Осмотрите панораму города!', 2.6);
    }
  }

  public interactNearbyCitySpot(): boolean {
    if (
      this.citySpotActionCooldown > 0 ||
      this.interiorMode !== 'none' ||
      this.physics.flightState === 'space' ||
      this.physics.flightState === 'orbit' ||
      this.physics.position.y >= 8
    ) {
      return false;
    }
    const refPos = this.physics.isWalking ? this.physics.walkerPos : this.physics.position;
    const hit = this.world.getNearestCitySpot(refPos.x, refPos.z);
    const speedKmh = Math.abs(this.physics.forwardSpeed) * 3.6;
    if (!hit || hit.distance > 16 || (!this.physics.isWalking && speedKmh >= 18)) {
      return false;
    }
    this.citySpotActionCooldown = 1.8;
    const { spot } = hit;
    const playerStats = computeRpgStats(this.playerEquipped, this.companionEquipped);
    if (spot.kind === 'city_kiosk') {
      const cost = this.quests.credits >= 15 ? 15 : 0;
      this.quests.credits -= cost;
      this.rpgHp = Math.min(playerStats.maxHp, this.rpgHp + 40);
      this.physics.triggerBoost();
      this.audio.playChime('coffee');
      this.quests.showToast(
        cost > 0
          ? `${spot.name}: взяли горячий кофе и снэк (+40 HP, бодрость · -15 ✦)`
          : `${spot.name}: угостили тёплым кофе бесплатно (+40 HP, бодрость)!`,
        3.4,
      );
      if (this.hasCompanion) {
        this.quests.setCompanionNote('«Какой ароматный кофе из уличного киоска! То что нужно для прогулки».', 4.4);
      }
    } else if (spot.kind === 'conspiracy_terminal') {
      const dossiers = [
        'Файл #042: Земля плоская — океаны удерживает гигантский ледяной барьер за краем карты!',
        'Файл #108: Луна — проекция старого орбитального модуля, включаемая по вечерам.',
        'Файл #219: Все голуби в парках подзаряжаются ночью на проводах — это дроны наблюдения!',
        'Файл #304: Официальные карты скрывают секретный материк за туманом горизонта.',
        'Файл #404: Не верь официалам — погоду в мегаполисе переключает пульт в башне Сектора 7!',
      ];
      const msg = dossiers[Math.floor(Math.random() * dossiers.length)];
      this.quests.credits += 15;
      this.audio.playHealChime();
      this.quests.showToast(`Секретный архив: ${msg} (+15 ✦)`, 5.0);
      if (this.hasCompanion) {
        this.quests.setCompanionNote('«Ого, вот это теории заговора в уличном терминале… Весело тут у них!»', 4.8);
      }
    } else if (spot.kind === 'street_musician') {
      this.quests.credits += 12;
      this.physics.triggerBoost();
      this.audio.playChime('coffee');
      this.quests.showToast(`${spot.name}: живая музыка заряжает квартал! (+12 ✦)`, 4.2);
      if (this.hasCompanion) {
        this.quests.setCompanionNote('«Какая атмосферная уличная музыка! Хочется танцевать прямо на площади».', 4.6);
      }
    } else if (spot.kind === 'observation_deck') {
      this.quests.credits += 10;
      this.audio.playHealChime();
      this.quests.showToast(`${spot.name}: панорама города и кварталов как на ладони! (+10 ✦)`, 4.2);
      if (this.hasCompanion) {
        this.quests.setCompanionNote('«Какой потрясающий вид на улицы! А давай ещё поднимемся на лифте в небоскрёб?»', 4.6);
      }
    } else {
      const rumors = [
        '«Тсс! Слыхал? Птицы на набережной — сплошные камеры, не смотри им в глаза!»',
        '«Не верь официалам! Вчера сам видел, как облака в небе вручную подкрутили».',
        '«Люблю этот город: то световые мечи находят, то кофейня работает круглосуточно!»',
        '«Если устанешь от суеты — езжай на пляж или поднимись на лифте в крытый аквапарк!»',
      ];
      const line = rumors[Math.floor(Math.random() * rumors.length)];
      this.quests.credits += 10;
      this.audio.playChime('fridge');
      this.quests.showToast(`${spot.name}: ${line} (+10 ✦)`, 4.6);
    }
    this.saveGame(false);
    return true;
  }

  public saveGame(manual = true): boolean {
    const cfg = getPlanetConfig(this.physics.activePlanetId);
    const pState = this.physics.exportSaveState();
    const qState = this.quests.exportSaveState();
    const now = Date.now();
    const data: GameSaveData = {
      version: 1,
      savedAt: now,
      planetId: pState.planetId,
      planetName: cfg.name,
      flightState: pState.flightState,
      vehicleId: pState.vehicleId,
      pedestriansHitCount: qState.pedestriansHitCount,
      position: pState.position,
      heading: pState.heading,
      forwardSpeed: pState.forwardSpeed,
      targetFlightAltitude: pState.targetFlightAltitude,
      spacePos: pState.spacePos,
      spacePitch: pState.spacePitch,
      spaceSpeed: pState.spaceSpeed,
      orbitTheta: pState.orbitTheta,
      orbitElev: pState.orbitElev,
      orbitDistFactor: pState.orbitDistFactor,
      selectedLandingSiteId: pState.selectedLandingSiteId,
      isWalking: pState.isWalking,
      walkerPos: pState.walkerPos,
      walkerHeading: pState.walkerHeading,
      companionPos: pState.companionPos,
      companionHeading: pState.companionHeading,
      hasCompanion: this.hasCompanion,
      holdHands: qState.holdHands,
      timePreset: this.timePreset,
      timeOfDay: this.timeOfDay,
      timeSpeed: this.timeSpeed,
      weatherSetting: this.weatherSetting,
      activeWeather: this.activeWeather,
      seasonSetting: this.seasonSetting,
      activeSeason: this.activeSeason,
      credits: qState.credits,
      cabinTheme: qState.cabinTheme,
      unlockedThemes: qState.unlockedThemes,
      visitedPlanets: qState.visitedPlanets,
      visitedSpecialSpots: qState.visitedSpecialSpots,
      discoveredCloudLayer: qState.discoveredCloudLayer,
      discoveredCountryside: qState.discoveredCountryside,
      questSeq: qState.questSeq,
      activeQuest: qState.activeQuest,
      questPool: qState.questPool,
      cabinTintDark: this.cabinTintDark,
      cabinRoofLight: this.cabinRoofLight,
      cabinHeadlightsOn: this.cabinHeadlightsOn,
      cabinSeatsReclined: this.cabinSeatsReclined,
      cabinMonitorOpen: this.cabinMonitorOpen,
      cabinWipersOn: this.cabinWipersOn,
      engineRunning: this.engineRunning,
      rvLightsOn: this.rvLightsOn,
      rvTvOn: this.rvTvOn,
      rvShowerOn: this.rvShowerOn,
      rvCoffeeBrewed: this.rvCoffeeBrewed,
      rvWindowTinted: this.rvWindowTinted,
      rvSunroofOpen: this.rvSunroofOpen,
      companionLocation: this.companionLocation,
      vehicleCustom: { ...this.vehicleCustom },
      rpgState: {
        hp: this.rpgHp,
        playerInventory: this.playerInventory,
        companionInventory: this.companionInventory,
        playerEquipped: this.playerEquipped,
        companionEquipped: this.companionEquipped,
        weaponHolstered: this.weaponHolstered,
      },
    };
    const ok = writeGameSave(data);
    if (ok) {
      this.lastSavedAt = now;
      this.lastSavedPlanetName = cfg.name;
      if (manual) {
        this.quests.showToast(`Игра сохранена · ${cfg.name}`, 3.0);
      }
    } else if (manual) {
      this.quests.showToast('Не удалось сохранить в память браузера', 3.0);
    }
    return ok;
  }

  public loadLastSave(): boolean {
    const save = readGameSave();
    if (!save) {
      this.quests.showToast('Сохранённая игра пока не найдена', 2.8);
      return false;
    }
    this.applySaveData(save, true);
    return true;
  }

  public resetProgress(): void {
    clearGameSave();
    this.lastSavedAt = null;
    this.lastSavedPlanetName = null;
    if (this.interiorMode !== 'none') {
      this.interior.setMode('none');
      this.interiorMode = 'none';
      this.interiorPose = 'stand';
      this.interiorLabel = null;
    }
    this.quests = new QuestManager();
    const defRpg = createStarterRpgData();
    this.rpgHp = defRpg.hp;
    this.playerInventory = [...defRpg.playerInventory];
    this.companionInventory = [...defRpg.companionInventory];
    this.playerEquipped = { ...createEmptyEquipMap(), ...defRpg.playerEquipped };
    this.companionEquipped = { ...createEmptyEquipMap(), ...defRpg.companionEquipped };
    this.weaponHolstered = false;
    this.lookStickX = 0;
    this.lookStickY = 0;
    this.planetMonsterCoord = null;
    this.planetMonsterCooldown = this.gameplaySettings.bossSpawnIntervalMin * 60;
    this.syncRpgAppearance();
    this.rpgCombat.clearAllEncounters(true);
    this.rpgCombat.clearPlanetMonster();
    this.policeDispatchTimer = 0;
    this.policeCooldown = 0;
    this.companionAttackCooldown = 0;
    this.roadsideChat = null;
    this.roadsideCooldown = 9;
    this.passengerFarewellTimer = 0;
    this.hasCompanion = true;
    this.autopilotMode = 'off';
    this.autopilotActive = false;
    this.autopilotArrivingStop = false;
    this.autopilotStatusText = null;
    this.customAutopilotTarget = null;
    this.thirdPersonView = false;
    this.isInRvCabin = false;
    this.rvCustomizing = false;
    this.rvPose = 'stand';
    this.rvLightsOn = true;
    this.rvTvOn = false;
    this.rvShowerOn = false;
    this.rvCoffeeBrewed = false;
    this.rvWindowTinted = false;
    this.rvFridgeOpen = false;
    this.rvSunroofOpen = false;
    this.vehicleCustom = { ...DEFAULT_VEHICLE_CUSTOMIZATION };
    this.cockpit.applyCustomization(this.vehicleCustom);
    this.headlightLeft.color.set(this.vehicleCustom.headlightColor);
    this.headlightRight.color.set(this.vehicleCustom.headlightColor);
    this.companionLocation = 'cab';
    this.rvCompActivity = null;
    this.cabinTintDark = false;
    this.cabinRoofLight = false;
    this.cabinHeadlightsOn = false;
    this.turnSignalSide = 0;
    this.turnSignalHoldTimer = 0;
    this.prevTurnBlinkLit = false;
    this.cabinSeatsReclined = false;
    this.cabinMonitorOpen = false;
    this.cabinWipersOn = false;
    this.cameraZoom = 1.0;
    this.vehicleSummon = null;
    this.isRidingAquaparkSlide = false;
    this.aquaparkSlideProgress = 0;
    this.elevatorModalOpen = false;
    this.activeElevatorTowerId = null;
    this.rooftopBinocularsActive = false;
    this.interiorPhysicsOpts.waterSampleFn = undefined;
    this.engineRunning = true;
    this.leftWindowOpen = false;
    this.rightWindowOpen = false;
    this.serbosCoffeeServed = false;
    this.serbosDialogLine = null;
    this.serbosDialogTimer = 0;
    this.timePreset = 'auto';
    this.timeOfDay = 0.69;
    this.timeSpeed = 1;
    this.weatherSetting = 'auto';
    this.activeWeather = 'clear';
    this.seasonSetting = 'auto';
    this.activeSeason = 'summer';
    const cor = getPlanetConfig('coruscant');
    this.sky.setPlanetId(cor.biome);
    this.world.setSeason('summer');
    this.world.setPlanetBiome(cor, 0, 0);
    this.physics.applySaveState({
      planetId: 'coruscant',
      flightState: 'road',
      vehicleId: 'coupe',
      position: { x: 0, y: 0, z: 0 },
      heading: 0,
      forwardSpeed: 14,
      targetFlightAltitude: 104,
      spacePos: { x: 0, y: 260, z: 0 },
      spacePitch: 0,
      spaceSpeed: 0,
      orbitTheta: 0.55,
      orbitElev: 0.62,
      orbitDistFactor: 2.0,
      selectedLandingSiteId: null,
      isWalking: false,
      walkerPos: { x: 0, y: 0, z: 0 },
      walkerHeading: 0,
      companionPos: { x: 0, y: 0, z: 0 },
      companionHeading: 0,
    });
    this.cockpit.setVehicleModel('coupe');
    this.camera.position.set(-0.42, 1.13, 0.08);
    this.camera.rotation.set(0, 0, 0);
    this.vehicleGroup.add(this.camera);
    this.lookYaw = 0;
    this.lookPitch = 0;
    this.targetLookYaw = 0;
    this.targetLookPitch = 0;
    this.quests.showToast('Начата новая поездка · Корускант', 3.0);
  }

  private applySaveData(save: GameSaveData, showToast: boolean): void {
    if (this.interiorMode !== 'none') {
      this.interior.setMode('none');
      this.interiorMode = 'none';
      this.interiorPose = 'stand';
      this.interiorLabel = null;
      this.activeSeat = null;
    }
    this.autopilotMode = 'off';
    this.autopilotActive = false;
    this.autopilotArrivingStop = false;
    this.autopilotStatusText = null;
    this.customAutopilotTarget = null;
    this.isInRvCabin = false;
    this.rvCustomizing = false;
    this.rvPose = 'stand';
    this.leftWindowOpen = false;
    this.rightWindowOpen = false;
    this.serbosCoffeeServed = false;
    this.serbosDialogLine = null;
    this.serbosDialogTimer = 0;
    this.rpgCombat.clearAllEncounters(true);
    this.policeDispatchTimer = 0;
    this.policeCooldown = 0;
    this.companionAttackCooldown = 0;
    this.roadsideChat = null;
    this.roadsideCooldown = 9;
    this.passengerFarewellTimer = 0;
    this.cabinTintDark = Boolean(save.cabinTintDark);
    this.cabinRoofLight = Boolean(save.cabinRoofLight);
    this.cabinHeadlightsOn = Boolean(save.cabinHeadlightsOn);
    this.turnSignalSide = 0;
    this.turnSignalHoldTimer = 0;
    this.prevTurnBlinkLit = false;
    this.cabinSeatsReclined = Boolean(save.cabinSeatsReclined);
    this.cabinMonitorOpen = Boolean(save.cabinMonitorOpen);
    this.cabinWipersOn = Boolean(save.cabinWipersOn);
    this.vehicleSummon = null;
    this.isRidingAquaparkSlide = false;
    this.aquaparkSlideProgress = 0;
    this.elevatorModalOpen = false;
    this.activeElevatorTowerId = null;
    this.rooftopBinocularsActive = false;
    this.interiorPhysicsOpts.waterSampleFn = undefined;
    this.engineRunning = save.engineRunning ?? true;
    this.rvLightsOn = save.rvLightsOn ?? true;
    this.rvTvOn = Boolean(save.rvTvOn);
    this.rvShowerOn = Boolean(save.rvShowerOn);
    this.rvCoffeeBrewed = Boolean(save.rvCoffeeBrewed);
    this.rvWindowTinted = Boolean(save.rvWindowTinted);
    this.rvFridgeOpen = false;
    this.rvSunroofOpen = Boolean(save.rvSunroofOpen);
    this.vehicleCustom = {
      ...DEFAULT_VEHICLE_CUSTOMIZATION,
      ...(save.vehicleCustom ?? {}),
    };
    this.cockpit.applyCustomization(this.vehicleCustom);
    this.headlightLeft.color.set(this.vehicleCustom.headlightColor);
    this.headlightRight.color.set(this.vehicleCustom.headlightColor);
    this.companionLocation = save.companionLocation ?? 'cab';
    this.hasCompanion = save.hasCompanion ?? true;
    this.timePreset = save.timePreset ?? 'auto';
    this.timeOfDay = typeof save.timeOfDay === 'number' ? save.timeOfDay : 0.69;
    this.timeSpeed =
      typeof save.timeSpeed === 'number' && Number.isFinite(save.timeSpeed)
        ? THREE.MathUtils.clamp(Math.round(save.timeSpeed), 1, 10)
        : 1;
    this.weatherSetting = save.weatherSetting ?? 'auto';
    this.activeWeather = save.activeWeather ?? 'clear';
    this.seasonSetting = save.seasonSetting ?? 'auto';
    this.activeSeason = save.activeSeason ?? 'summer';
    this.inBeachMicroclimate = false;
    this.preBeachWeather = this.activeWeather;
    this.preBeachSeason = this.activeSeason;
    this.quests.importSaveState(save);
    this.physics.applySaveState(save);
    this.rpgCombat.clearPlanetMonster();
    this.planetMonsterCoord = null;
    this.planetMonsterCooldown = this.gameplaySettings.bossSpawnIntervalMin * 60;
    const initRpg = createStarterRpgData();
    const rpgData = save.rpgState;
    if (rpgData) {
      this.rpgHp = rpgData.hp ?? initRpg.hp;
      if (rpgData.playerInventory || rpgData.companionInventory) {
        this.playerInventory = [...(rpgData.playerInventory ?? initRpg.playerInventory)];
        this.companionInventory = [...(rpgData.companionInventory ?? initRpg.companionInventory)];
      } else if (rpgData.inventory) {
        this.playerInventory = [];
        this.companionInventory = [];
        for (const it of rpgData.inventory) {
          this.addLootItemToBag(it);
        }
      } else {
        this.playerInventory = [...initRpg.playerInventory];
        this.companionInventory = [...initRpg.companionInventory];
      }
      this.playerEquipped = {
        ...createEmptyEquipMap(),
        ...rpgData.playerEquipped,
      };
      this.companionEquipped = {
        ...createEmptyEquipMap(),
        ...rpgData.companionEquipped,
      };
      // Migrate legacy equipped role-locked gear to proper bags
      if (this.playerEquipped.weapon && !canEquipOnTarget(this.playerEquipped.weapon, 'player')) {
        this.companionInventory.push(this.playerEquipped.weapon);
        this.playerEquipped.weapon = null;
      }
      if (this.playerEquipped.earrings) {
        this.companionInventory.push(this.playerEquipped.earrings);
        this.playerEquipped.earrings = null;
      }
      if (this.companionEquipped.weapon && !canEquipOnTarget(this.companionEquipped.weapon, 'companion')) {
        this.playerInventory.push(this.companionEquipped.weapon);
        this.companionEquipped.weapon = null;
      }
      this.weaponHolstered = Boolean(rpgData.weaponHolstered);
    } else {
      this.rpgHp = initRpg.hp;
      this.playerInventory = [...initRpg.playerInventory];
      this.companionInventory = [...initRpg.companionInventory];
      this.playerEquipped = { ...createEmptyEquipMap(), ...initRpg.playerEquipped };
      this.companionEquipped = { ...createEmptyEquipMap(), ...initRpg.companionEquipped };
      this.weaponHolstered = false;
    }
    const eqUidSet = new Set<string>();
    for (const eq of Object.values(this.playerEquipped)) {
      if (eq) eqUidSet.add(eq.uid);
    }
    for (const eq of Object.values(this.companionEquipped)) {
      if (eq) eqUidSet.add(eq.uid);
    }
    if (eqUidSet.size > 0) {
      this.playerInventory = this.playerInventory.filter((it) => !eqUidSet.has(it.uid));
      this.companionInventory = this.companionInventory.filter((it) => !eqUidSet.has(it.uid));
    }
    this.lookStickX = 0;
    this.lookStickY = 0;
    this.stickMovedCamera = false;
    this.syncRpgAppearance();
    this.cockpit.setVehicleModel('coupe');
    this.prevFlightState = this.physics.flightState;

    const cfg = getPlanetConfig(this.physics.activePlanetId);
    this.sky.setPlanetId(cfg.biome);
    this.world.setSeason(this.activeSeason);
    this.world.setPlanetBiome(cfg, save.position.x, save.position.z);

    if (this.physics.isWalking) {
      this.walkerGroup.position.copy(this.physics.walkerPos);
      this.walkerGroup.rotation.set(0, this.physics.walkerHeading, 0);
      this.camera.position.set(0, 1.66, 0);
      this.camera.rotation.set(0, 0, 0);
      this.walkerGroup.add(this.camera);
    } else {
      this.camera.position.set(
        -0.42,
        this.cabinSeatsReclined ? 0.87 : 1.13,
        this.cabinSeatsReclined ? 0.28 : 0.08,
      );
      this.camera.rotation.set(0, 0, 0);
      this.vehicleGroup.add(this.camera);
    }
    this.lookYaw = 0;
    this.lookPitch = 0;
    this.targetLookYaw = 0;
    this.targetLookPitch = 0;

    this.lastSavedAt = save.savedAt;
    this.lastSavedPlanetName = cfg.name;
    if (showToast) {
      this.quests.showToast(`Загружено сохранение · ${cfg.name}`, 3.4);
    }
  }

  public toggleCompanion(): void {
    this.hasCompanion = !this.hasCompanion;
    if (!this.hasCompanion && this.quests.holdHands) {
      this.quests.holdHands = false;
    }
  }

  public toggleHoldHands(): void {
    if (!this.hasCompanion || !this.physics.isWalking) return;
    this.quests.toggleHoldHands();
  }

  public talkWithCompanion(): void {
    if (!this.hasCompanion) return;
    const cfg = getPlanetConfig(this.physics.activePlanetId);
    const inSpace = this.physics.flightState === 'space';
    const inOrbitMode = this.physics.flightState === 'orbit';
    const isFlying =
      this.physics.flightState === 'ascending' ||
      this.physics.flightState === 'flight' ||
      this.physics.flightState === 'launching_orbit' ||
      this.physics.flightState === 'launching' ||
      this.physics.flightState === 'entering';

    this.quests.talkTogether(
      cfg.biome,
      cfg.name,
      inSpace,
      inOrbitMode,
      isFlying,
      this.interiorMode,
      this.interiorPose,
      this.activeWeather,
      this.timeOfDay,
      this.activeSeason,
    );
  }

  public kissGirl(): { reply: string } {
    if (!this.hasCompanion) return { reply: '' };
    return this.quests.kissGirl();
  }

  public celebrateCoupleMoment(): void {
    if (!this.hasCompanion) return;
    const cfg = getPlanetConfig(this.physics.activePlanetId);
    const inSpace =
      this.physics.flightState === 'space' || this.physics.flightState === 'orbit';
    this.audio.playChime('coffee');
    this.quests.celebrateCoupleMoment(
      cfg.name,
      this.activeWeather,
      inSpace,
      this.isInRvCabin,
    );
    this.saveGame(false);
  }

  public cuddleWithCompanion(): void {
    if (!this.hasCompanion) return;
    this.audio.playChime('coffee');
    this.quests.cuddleWithCompanion(this.isInRvCabin, this.rvPose === 'lie');
    this.saveGame(false);
  }

  public replyRoadsideChat(optionId: string): void {
    if (!this.roadsideChat) return;
    const opt = this.roadsideChat.options.find((o) => o.id === optionId);
    if (!opt) return;
    if (opt.acceptRide) {
      this.quests.startRoadsidePassengerRide(
        this.physics.activePlanetId,
        opt.acceptRide.passengerName,
        opt.acceptRide.dropoffName,
        opt.acceptRide.dropoffX,
        opt.acceptRide.dropoffZ,
        opt.acceptRide.reward,
      );
      this.audio.playDoorLatch(false);
      this.rpgCombat.setRoadsideNpc(false);
      this.roadsideChat = {
        ...this.roadsideChat,
        repliedText: opt.reply,
      };
      this.saveGame(false);
      return;
    }
    this.roadsideChat = {
      ...this.roadsideChat,
      repliedText: opt.reply,
    };
    this.quests.credits += 10;
    this.quests.showToast('Приятная беседа у дороги · +10 ✦', 2.6);
  }

  public dismissRoadsideChat(): void {
    this.roadsideChat = null;
    this.rpgCombat.setRoadsideNpc(false);
  }

  public interactPassengerQuest(): void {
    const pq = this.quests.getPassengerQuestState();
    if (!pq) return;
    if (pq.phase === 'to_pickup') {
      if (this.quests.advancePassengerToRv()) {
        this.audio.playDoorLatch(false);
        this.rpgCombat.setPassengerNpc(false);
        this.saveGame(false);
      }
    } else if (pq.phase === 'in_rv') {
      const pName = pq.passengerName;
      const dX = pq.dropoffX;
      const dZ = pq.dropoffZ;
      if (this.quests.completePassengerTransport()) {
        this.audio.playDoorLatch(true);
        this.passengerFarewellTimer = 4.6;
        this.passengerFarewellX = this.physics.position.x + 2.2;
        this.passengerFarewellZ = this.physics.position.z + 1.2;
        this.passengerFarewellName = pName;
        this.quests.setCompanionNote(
          `«${pName} поблагодарил нас и пошёл по своим делам! Отличный рейс к ${Math.round(Math.hypot(dX, dZ)) > 0 ? pq.dropoffName : 'цели'}!»`,
          5.0,
        );
        this.saveGame(false);
      }
    }
  }

  public exitVehicle(): void {
    if (this.interiorMode !== 'none') return;
    const speedKmh = Math.abs(this.physics.forwardSpeed) * 3.6;
    if (this.isInRvCabin && (this.autopilotActive || speedKmh >= 18)) {
      this.quests.showToast('Остановите автодом перед выходом на улицу', 2.8);
      return;
    }

    let rooftopClub: RooftopClubInfo | null = null;
    let lowHoverExit = false;
    if (this.physics.flightState === 'flight') {
      rooftopClub = this.world.getRooftopClubUnder(
        this.physics.position.x,
        this.physics.position.z,
        this.physics.position.y,
        4.5,
      );
      if (rooftopClub) {
        if (speedKmh >= 16) {
          this.quests.showToast('Притормозите автодом над крышей перед выходом', 2.6);
          return;
        }
      } else if (this.physics.position.y <= 14) {
        if (speedKmh >= 18) {
          this.quests.showToast('Притормозите парящий автодом перед выходом', 2.6);
          return;
        }
        lowHoverExit = true;
      } else {
        this.quests.showToast('Спуститесь ниже (до 14 м) или зависните над крышей клуба, чтобы выйти', 3.0);
        return;
      }
    }

    this.roadsideChat = null;
    this.rpgCombat.setRoadsideNpc(false);
    this.autopilotActive = false;
    this.isInRvCabin = false;
    this.rvCustomizing = false;
    this.rvPose = 'stand';
    const exitW = this.world.fillWaterInfoAt(
      this.physics.position.x,
      this.physics.position.z,
      this._probeWater,
    );
    const onExitBridge = this.world.isOverRiverBridge(
      this.physics.position.x,
      this.physics.position.z,
    );
    const surfaceFloorY =
      !onExitBridge && exitW.inWater
        ? exitW.depth >= 1.08
          ? WATER_SURFACE_Y - 1.08
          : exitW.bedY
        : !onExitBridge && exitW.isBeach
          ? exitW.bedY
          : 0;

    const exited = rooftopClub
      ? this.physics.exitVehicle({
          allowHoverExit: true,
          floorY: rooftopClub.y,
          clampRect: {
            x: rooftopClub.x,
            z: rooftopClub.z,
            halfW: rooftopClub.halfW,
            halfD: rooftopClub.halfD,
          },
        })
      : lowHoverExit
        ? this.physics.exitVehicle({ allowHoverExit: true, floorY: surfaceFloorY })
        : this.physics.exitVehicle({ floorY: surfaceFloorY });
    if (!exited) return;

    this.audio.playDoorLatch(true);
    this.walkerGroup.position.copy(this.physics.walkerPos);
    this.walkerGroup.rotation.set(0, this.physics.walkerHeading, 0);
    this.camera.position.set(0, 1.66, 0);
    this.camera.rotation.set(0, 0, 0);
    this.walkerGroup.add(this.camera);
    this.lookYaw = 0;
    this.lookPitch = 0;
    this.targetLookYaw = 0;
    this.targetLookPitch = 0;
    this.lookStickX = 0;
    this.lookStickY = 0;
    if (rooftopClub) {
      this.quests.showToast(
        `Вы на крыше: ${rooftopClub.name} · Автодом парит рядом`,
        3.4,
      );
    } else if (!onExitBridge && exitW.inWater && exitW.depth >= 1.08) {
      this.quests.showToast('Вы вошли в воду · Можно плавать с компаньоншей!', 3.2);
    } else if (lowHoverExit) {
      this.quests.showToast('Вы вышли из парящего автодома · Он ждёт рядом в воздухе', 3.2);
    }
  }

  public enterVehicle(): void {
    if (this.interiorMode !== 'none') return;
    if (!this.physics.enterVehicle()) return;
    this.audio.playDoorLatch(false);
    this.isInRvCabin = false;
    this.rvPose = 'stand';
    this.quests.holdHands = false;
    this.camera.position.set(
      -0.42,
      this.cabinSeatsReclined ? 0.87 : 1.13,
      this.cabinSeatsReclined ? 0.28 : 0.08,
    );
    this.camera.rotation.set(0, 0, 0);
    this.vehicleGroup.add(this.camera);
    this.lookYaw = 0;
    this.lookPitch = 0;
    this.targetLookYaw = 0;
    this.targetLookPitch = 0;
    this.lookStickX = 0;
    this.lookStickY = 0;
  }

  public toggleWalkVehicle(): void {
    if (this.interiorMode !== 'none') {
      this.exitInterior();
      return;
    }
    if (this.physics.isWalking) {
      this.enterVehicle();
    } else {
      this.exitVehicle();
    }
  }

  public enterNearbyCafe(): boolean {
    if (this.interiorMode !== 'none' || this.physics.flightState === 'space' || this.physics.position.y >= 8) {
      return false;
    }
    const refPos = this.physics.isWalking ? this.physics.walkerPos : this.physics.position;
    const nearest = this.world.getNearestCafe(refPos.x, refPos.z);
    const speedKmh = Math.abs(this.physics.forwardSpeed) * 3.6;
    if (!nearest || nearest.distance > 32 || (!this.physics.isWalking && speedKmh >= 32)) {
      return false;
    }
    this.enterInterior('cafe', nearest.landmark.name);
    this.quests.onCafeVisited();
    return true;
  }

  public enterNearbyHotel(): boolean {
    if (this.interiorMode !== 'none' || this.physics.flightState === 'space' || this.physics.position.y >= 8) {
      return false;
    }
    const refPos = this.physics.isWalking ? this.physics.walkerPos : this.physics.position;
    const nearest = this.world.getNearestHotel(refPos.x, refPos.z);
    const speedKmh = Math.abs(this.physics.forwardSpeed) * 3.6;
    if (!nearest || nearest.distance > 36 || (!this.physics.isWalking && speedKmh >= 32)) {
      return false;
    }
    this.enterInterior('hotel', nearest.landmark.name);
    this.quests.onHotelVisited();
    return true;
  }

  public enterNearbyObservatory(): boolean {
    if (this.interiorMode !== 'none' || this.physics.flightState === 'space' || this.physics.position.y >= 8) {
      return false;
    }
    const refPos = this.physics.isWalking ? this.physics.walkerPos : this.physics.position;
    const nearest = this.world.getNearestObservatory(refPos.x, refPos.z);
    const speedKmh = Math.abs(this.physics.forwardSpeed) * 3.6;
    if (!nearest || nearest.distance > 32 || (!this.physics.isWalking && speedKmh >= 32)) {
      return false;
    }
    this.enterInterior('observatory', nearest.landmark.name);
    this.quests.onObservatoryVisit(nearest.landmark.id, nearest.landmark.name);
    return true;
  }

  public scanObservatorySky(): void {
    if (this.interiorMode !== 'observatory') return;
    const cfg = getPlanetConfig(this.physics.activePlanetId);
    this.audio.playChime('coffee');
    this.quests.onObservatoryGalaxyScanned(cfg.name);
    this.saveGame(false);
  }

  public enterNearbySerbos(): boolean {
    if (
      this.interiorMode !== 'none' ||
      this.physics.flightState === 'space' ||
      this.physics.flightState === 'orbit' ||
      this.physics.position.y >= 8
    ) {
      return false;
    }
    const refPos = this.physics.isWalking ? this.physics.walkerPos : this.physics.position;
    const nearest = this.world.getNearestSerbosHouse(refPos.x, refPos.z);
    const speedKmh = Math.abs(this.physics.forwardSpeed) * 3.6;
    if (!nearest || nearest.distance > 34 || (!this.physics.isWalking && speedKmh >= 34)) {
      return false;
    }
    this.enterInterior('serbos', nearest.name);
    this.quests.onSerbosEntered();
    this.serbosCoffeeServed = false;
    this.serbosDialogLine =
      'Сербос: «Добро пожаловать! Я люблю всех вас, а это мой любимый сынок Адамчик ИИ!»';
    this.serbosDialogTimer = 7.0;
    return true;
  }

  public talkToSerbos(): void {
    if (this.interiorMode !== 'serbos') return;
    this.serbosDialogLine = this.quests.talkToSerbos();
    this.serbosDialogTimer = 7.0;
  }

  public lookAtAdamchik(): void {
    if (this.interiorMode !== 'serbos') return;
    this.serbosDialogLine = this.quests.lookAtAdamchik();
    this.serbosDialogTimer = 7.0;
  }

  public drinkCoffeeWithSerbos(): void {
    if (this.interiorMode !== 'serbos') return;
    if (this.interiorPose === 'stand') {
      this.sitAtNearbySeat();
    }
    this.serbosCoffeeServed = true;
    this.interior.setSerbosCoffeeServed(true);
    this.serbosDialogLine = this.quests.drinkCoffeeWithSerbos();
    this.serbosDialogTimer = 7.0;
  }

  public startCafeSideQuest(): void {
    const basePos = this.interiorMode !== 'none' || this.physics.isWalking
      ? this.savedOutdoorWalkPos
      : this.physics.position;
    this.quests.startCafeSpecialQuest(this.physics.activePlanetId, basePos);
    this.saveGame(false);
  }

  public startSerbosMission(): void {
    const basePos = this.interiorMode !== 'none' || this.physics.isWalking
      ? this.savedOutdoorWalkPos
      : this.physics.position;
    this.quests.startSerbosMission(this.physics.activePlanetId, basePos);
    this.serbosDialogLine =
      'Сербос: «Доставьте это ядро на маяк — от нас с Адамчиком ИИ ждёт редкая оранжевая награда!»';
    this.serbosDialogTimer = 7.0;
    this.saveGame(false);
  }

  public startMonsterHuntAutopilot(): void {
    if (this.interiorMode !== 'none') {
      this.exitInterior();
    }
    if (this.physics.isWalking) {
      this.enterVehicle();
    }
    if (this.physics.isWalking) {
      this.quests.showToast('Сядьте в автодом для автопилота к монстру', 2.8);
      return;
    }
    const pId = this.physics.activePlanetId;
    if (!this.planetMonsterCoord || this.planetMonsterCoord.planetId !== pId) {
      let mx = Math.round(this.physics.position.x / 320) * 320 + 225;
      const mz = Math.round(this.physics.position.z / 320) * 320 - 215;
      if (mx >= 440 && mx <= 900 && Math.abs(mz) <= 530) mx = 345;
      const key = `monster_${pId}_${Date.now()}`;
      this.planetMonsterCoord = { planetId: pId, key, x: mx, z: mz };
      this.rpgCombat.ensurePlanetMonsterAt(key, mx, mz);
    }
    this.quests.activateMonsterHuntQuest(
      pId,
      this.planetMonsterCoord.x,
      this.planetMonsterCoord.z,
    );
    this.startQuestAutopilot();
  }

  private enterInterior(mode: Exclude<InteriorMode, 'none'>, label: string): void {
    this.autopilotMode = 'off';
    this.autopilotActive = false;
    this.isInRvCabin = false;
    this.rvCustomizing = false;
    this.rooftopBinocularsActive = false;
    this.elevatorModalOpen = false;
    this.isRidingAquaparkSlide = false;
    if (!this.physics.isWalking) {
      if (!this.physics.exitVehicle()) return;
      this.enteredFromCar = true;
    } else {
      this.enteredFromCar = false;
    }

    this.savedOutdoorWalkPos.copy(this.physics.walkerPos);
    this.savedOutdoorWalkHeading = this.physics.walkerHeading;
    this.savedOutdoorCompanionPos.copy(this.physics.companionPos);
    this.savedOutdoorCompanionHeading = this.physics.companionHeading;

    const spawn = this.interior.getEntrySpawn(mode);
    this.interiorMode = mode;
    this.interiorPose = 'stand';
    this.interiorLabel = label;
    this.activeSeat = null;
    this.interiorPhysicsOpts.waterSampleFn =
      mode === 'aquapark' ? this.aquaparkWaterSample : undefined;
    this.interior.setMode(mode);

    this.physics.isSwimming = false;
    this.physics.isUnderwater = false;
    this.physics.companionIsSwimming = false;
    this.physics.walkerPos.copy(spawn.playerPos);
    this.physics.walkerHeading = spawn.heading;
    this.physics.walkerPitch = 0;
    this.physics.companionPos.copy(spawn.companionPos);
    this.physics.companionHeading = spawn.heading;
    this.physics.companionMoveSpeed = 0;

    this.walkerGroup.position.copy(spawn.playerPos);
    this.walkerGroup.rotation.set(0, spawn.heading, 0);
    this.camera.position.set(0, 1.66, 0);
    this.camera.rotation.set(0, 0, 0);
    this.walkerGroup.add(this.camera);

    this.lookYaw = 0;
    this.lookPitch = 0;
    this.targetLookYaw = 0;
    this.targetLookPitch = 0;
    this.lookStickX = 0;
    this.lookStickY = 0;

    if (mode === 'cafe') {
      this.quests.showToast(`Вы зашли в ${label}`, 2.8);
      if (this.hasCompanion) {
        this.quests.setCompanionNote('«Как тут уютно! Пойдём займём столик у окна?»', 4.5);
      }
    } else if (mode === 'serbos') {
      this.quests.showToast('Дом Сербоса у озера', 3.0);
    } else if (mode === 'observatory') {
      this.quests.showToast(`Обсерватория · ${label}`, 3.0);
      if (this.hasCompanion) {
        this.quests.setCompanionNote('«Какой красивый купол и живая голограмма галактики! Посидим на скамье?»', 4.8);
      }
    } else if (mode === 'aquapark') {
      this.quests.showToast(`Крытый аквапарк · ${label}`, 3.2);
      if (this.hasCompanion) {
        this.quests.setCompanionNote(
          '«Ух ты, какой огромный аквапарк! Пойдём нырять в глубокий бассейн или скатимся с горки!»',
          5.2,
        );
      }
    } else {
      this.quests.showToast(`Номер отеля · ${label}`, 3.0);
      if (this.hasCompanion) {
        this.quests.setCompanionNote('«Какой просторный номер… Посмотри на вид из окна и на эту кровать!»', 4.8);
      }
    }
  }

  public exitInterior(): void {
    if (this.interiorMode === 'none') return;
    this.interior.setMode('none');
    this.interiorMode = 'none';
    this.interiorPose = 'stand';
    this.interiorLabel = null;
    this.activeSeat = null;
    this.isRidingAquaparkSlide = false;
    this.aquaparkSlideProgress = 0;
    this.elevatorModalOpen = false;
    this.interiorPhysicsOpts.waterSampleFn = undefined;
    this.physics.isSwimming = false;
    this.physics.isUnderwater = false;
    this.physics.companionIsSwimming = false;
    this.serbosCoffeeServed = false;
    this.serbosDialogLine = null;
    this.serbosDialogTimer = 0;
    this.sleepAnimTimer = 0;
    this.sleepFade = 0;
    this.sleepMidpointApplied = false;

    this.physics.walkerPos.copy(this.savedOutdoorWalkPos);
    this.physics.walkerHeading = this.savedOutdoorWalkHeading;
    this.physics.walkerPitch = 0;
    this.physics.companionPos.copy(this.savedOutdoorCompanionPos);
    this.physics.companionHeading = this.savedOutdoorCompanionHeading;
    this.physics.companionMoveSpeed = 0;

    this.walkerGroup.position.copy(this.physics.walkerPos);
    this.walkerGroup.rotation.set(0, this.physics.walkerHeading, 0);
    this.camera.position.set(0, 1.66, 0);
    this.camera.rotation.set(0, 0, 0);
    this.walkerGroup.add(this.camera);

    this.lookYaw = 0;
    this.lookPitch = 0;
    this.targetLookYaw = 0;
    this.targetLookPitch = 0;
    this.lookStickX = 0;
    this.lookStickY = 0;

    if (this.enteredFromCar) {
      this.enteredFromCar = false;
      this.enterVehicle();
    }
    this.quests.showToast('Вы вышли на улицу', 2.2);
  }

  public sitAtNearbySeat(): boolean {
    if (this.interiorMode === 'none') return false;
    const seat = this.interior.getNearestSeat(
      this.interiorMode,
      this.physics.walkerPos.x,
      this.physics.walkerPos.z,
    );
    if (!seat) return false;

    this.activeSeat = seat;
    this.interiorPose = 'sit';
    this.physics.walkerPos.set(seat.playerPos.x, 0, seat.playerPos.z);
    this.physics.walkerHeading = seat.playerLookYaw;
    this.physics.walkerPitch = 0;
    this.physics.companionPos.copy(seat.companionPos);
    this.physics.companionHeading = seat.companionYaw;
    this.physics.companionMoveSpeed = 0;

    this.lookYaw = 0;
    this.lookPitch = 0;
    this.targetLookYaw = 0;
    this.targetLookPitch = 0;

    if (this.hasCompanion) {
      this.quests.setCompanionNote(
        this.interiorMode === 'cafe'
          ? '«Я напротив! Выбирай кофе, а я пока посмотрю в окно».'
          : this.interiorMode === 'serbos'
            ? '«Как хорошо сидеть у Сербоса за одним столом у озера! Попьём кофе вместе?»'
            : this.interiorMode === 'observatory'
              ? '«Как здорово смотреть на звёзды и голограмму галактики вместе с тобой».'
              : '«Удобный диван… Люблю просто сидеть так рядом с тобой».',
        4.6,
      );
    }
    return true;
  }

  public lieOnBed(): boolean {
    if (this.interiorMode !== 'hotel') return false;
    if (!this.interior.isNearBed('hotel', this.physics.walkerPos.x, this.physics.walkerPos.z)) {
      return false;
    }
    const bed = this.interior.getBedAnchor();
    this.activeSeat = null;
    this.interiorPose = 'lie';
    this.physics.walkerPos.set(bed.playerPos.x, 0, bed.playerPos.z);
    this.physics.walkerHeading = bed.playerLookYaw;
    this.physics.walkerPitch = bed.playerLookPitch;
    this.physics.companionPos.copy(bed.companionPos);
    this.physics.companionHeading = bed.companionYaw;
    this.physics.companionMoveSpeed = 0;

    this.lookYaw = 0;
    this.lookPitch = bed.playerLookPitch;
    this.targetLookYaw = 0;
    this.targetLookPitch = bed.playerLookPitch;

    if (this.hasCompanion) {
      this.quests.setCompanionNote(
        '«Кровать такая мягкая… Можно просто полежать вдвоём и посмотреть на небо».',
        5.0,
      );
    }
    return true;
  }

  public standUpFromPose(): void {
    if (this.interiorMode === 'none' || this.interiorPose === 'stand') return;
    if (this.interiorPose === 'lie') {
      // Step onto the open rug beside the bed so we don't overlap the bed collider
      this.physics.walkerPos.set(0.1, 0, 1.45);
      this.physics.walkerHeading = -Math.PI / 2;
      this.physics.companionPos.set(0.35, 0, 2.25);
      this.physics.companionHeading = -Math.PI / 2;
    } else if (this.activeSeat) {
      if (this.interiorMode === 'observatory') {
        this.physics.walkerPos.set(0, 0, 3.25);
        this.physics.companionPos.set(0.85, 0, 3.3);
      } else if (this.interiorMode === 'serbos') {
        this.physics.walkerPos.set(-0.6, 0, 0.9);
        this.physics.companionPos.set(0.55, 0, 0.95);
      } else if (this.activeSeat.tableIndex >= 0) {
        // Café table: step back behind the chair clear of table collider
        this.physics.walkerPos.set(
          this.activeSeat.playerPos.x,
          0,
          Math.min(4.5, this.activeSeat.playerPos.z + 0.92),
        );
        this.physics.companionPos.set(this.activeSeat.playerPos.x + 0.9, 0, this.activeSeat.playerPos.z + 0.92);
      } else {
        // Hotel sofa: step forward/side onto rug
        this.physics.walkerPos.set(-0.9, 0, -0.4);
        this.physics.companionPos.set(-0.8, 0, 0.5);
      }
    }
    this.activeSeat = null;
    this.interiorPose = 'stand';
    this.physics.walkerPitch = 0;
    this.lookYaw = 0;
    this.lookPitch = 0;
    this.targetLookYaw = 0;
    this.targetLookPitch = 0;
    this.camera.position.set(0, 1.66, 0);
  }

  public sleepInHotelBed(): void {
    if (this.interiorMode !== 'hotel' || this.sleepAnimTimer > 0) return;
    if (this.interiorPose !== 'lie') {
      const bed = this.interior.getBedAnchor();
      this.activeSeat = null;
      this.interiorPose = 'lie';
      this.physics.walkerPos.set(bed.playerPos.x, 0, bed.playerPos.z);
      this.physics.walkerHeading = bed.playerLookYaw;
      this.physics.walkerPitch = bed.playerLookPitch;
      this.physics.companionPos.copy(bed.companionPos);
      this.physics.companionHeading = bed.companionYaw;
      this.physics.companionMoveSpeed = 0;
      this.lookYaw = 0;
      this.lookPitch = bed.playerLookPitch;
      this.targetLookYaw = 0;
      this.targetLookPitch = bed.playerLookPitch;
    }
    this.sleepAnimTimer = 2.8;
    this.sleepMidpointApplied = false;
  }

  public triggerBoost(): void {
    if (this.interiorMode !== 'none') return;
    if (!this.physics.isWalking && !this.engineRunning) {
      this.quests.showToast('Двигатель заглушён — запустите во вкладке «Салон»', 2.8);
      return;
    }
    this.physics.triggerBoost();
    if (!this.physics.isWalking) {
      this.audio.playBoostWhoosh();
    }
  }

  public selectQuest(id: string): void {
    const pos = this.physics.isWalking ? this.physics.walkerPos : this.physics.position;
    this.quests.selectQuest(
      id,
      this.physics.activePlanetId,
      pos,
      this.physics.spacePos,
      this.world.getLandmarks(),
    );
  }

  public skipQuest(): void {
    const pos = this.physics.isWalking ? this.physics.walkerPos : this.physics.position;
    this.quests.skipActiveQuest(
      this.physics.activePlanetId,
      pos,
      this.physics.spacePos,
      this.world.getLandmarks(),
    );
  }

  public orderInCafe(itemId: string): { ok: boolean; reply: string } {
    const cfg = getPlanetConfig(this.physics.activePlanetId);
    const res = this.quests.orderInCafe(cfg.biome, itemId);
    if (res.ok && this.interiorMode === 'cafe') {
      const tableIdx = this.activeSeat && this.activeSeat.tableIndex >= 0 ? this.activeSeat.tableIndex : 0;
      this.interior.setCoffeeServed(tableIdx, true);
    }
    return res;
  }

  public selectCabinTheme(id: CabinThemeId): boolean {
    return this.quests.selectOrBuyTheme(id);
  }

  public setTimePreset(preset: TimePreset): void {
    this.timePreset = preset;
    if (preset === 'dawn') this.timeOfDay = 0.27;
    else if (preset === 'day') this.timeOfDay = 0.5;
    else if (preset === 'sunset') this.timeOfDay = 0.72;
    else if (preset === 'night') this.timeOfDay = 0.96;
  }

  public setTimeOfDayManual(val: number): void {
    this.timePreset = 'auto';
    this.timeOfDay = ((val % 1) + 1) % 1;
  }

  public setTimeSpeed(speed: number): void {
    this.timeSpeed = THREE.MathUtils.clamp(Math.round(speed), 1, 10);
    this.timePreset = 'auto';
  }

  public setWeatherSetting(setting: WeatherSetting): void {
    this.weatherSetting = setting;
    if (setting !== 'auto') {
      if (this.inBeachMicroclimate) {
        this.preBeachWeather = setting;
      } else {
        this.activeWeather = setting;
        this.weatherBlend = 0.35;
      }
    }
  }

  public setSeasonSetting(setting: SeasonSetting): void {
    this.seasonSetting = setting;
    if (setting !== 'auto') {
      if (this.inBeachMicroclimate) {
        this.preBeachSeason = setting;
        if (this.weatherSetting === 'auto') {
          if (setting === 'winter' && (this.preBeachWeather === 'rain' || this.preBeachWeather === 'storm')) {
            this.preBeachWeather = 'snow';
          } else if (setting === 'summer' && this.preBeachWeather === 'snow') {
            this.preBeachWeather = 'clear';
          }
        }
        return;
      }
      this.activeSeason = setting;
      this.world.setSeason(setting);
      if (this.weatherSetting === 'auto') {
        if (setting === 'winter' && (this.activeWeather === 'rain' || this.activeWeather === 'storm')) {
          this.activeWeather = 'snow';
          this.weatherBlend = 0.25;
        } else if (setting === 'summer' && this.activeWeather === 'snow') {
          this.activeWeather = 'clear';
          this.weatherBlend = 0.25;
        }
      }
    }
  }

  private getSeasonalWeatherPool(biome: string, season: SeasonId): WeatherMode[] {
    if (biome === 'kryos' || season === 'winter') {
      return ['clear', 'cloudy', 'snow', 'snow'];
    }
    if (season === 'autumn') {
      return ['clear', 'cloudy', 'rain', 'storm'];
    }
    if (season === 'spring') {
      return ['clear', 'cloudy', 'rain', 'clear'];
    }
    return ['clear', 'cloudy', 'rain', 'storm'];
  }

  private handleResize = (): void => {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.postFx.setSize(w, h, this.currentDpr);
  };

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
    this.contextLost = true;
    this.onContextError(true);
  };

  private handleContextRestored = (): void => {
    this.contextLost = false;
    this.onContextError(false);
    this.tick();
  };

  private handlePointerDown = (e: PointerEvent): void => {
    this.audio.unlockFromGesture();
    if (this.lookPointerId !== null) return;
    this.lookPointerId = e.pointerId;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
  };

  private handlePointerMove = (e: PointerEvent): void => {
    if (this.lookPointerId !== e.pointerId) return;
    const zoomScale = 1 / Math.sqrt(Math.max(1, this.cameraZoom));
    const dx = (e.clientX - this.lastPointerX) * zoomScale;
    const dy = (e.clientY - this.lastPointerY) * zoomScale;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;

    if (this.physics.isWalking) {
      if (this.interiorMode !== 'none' && this.interiorPose !== 'stand') {
        this.targetLookYaw = THREE.MathUtils.clamp(this.targetLookYaw - dx * 0.0042, -1.65, 1.65);
        this.targetLookPitch = THREE.MathUtils.clamp(this.targetLookPitch - dy * 0.0036, -0.55, 0.85);
        return;
      }
      this.physics.walkerHeading -= dx * 0.0042;
      this.physics.walkerPitch = THREE.MathUtils.clamp(
        this.physics.walkerPitch - dy * 0.0036,
        -1.05,
        1.05,
      );
      return;
    }

    if (this.isInRvCabin) {
      if (this.rvCustomizing) {
        this.rvPreviewYaw -= dx * 0.0065;
        this.rvPreviewPitch = THREE.MathUtils.clamp(this.rvPreviewPitch + dy * 0.0045, 0.04, 0.82);
        return;
      }
      this.rvLookYaw -= dx * 0.0042;
      this.rvLookPitch = THREE.MathUtils.clamp(this.rvLookPitch - dy * 0.0036, -0.95, 0.95);
      return;
    }

    const isAirOrSpace = this.physics.flightState !== 'road';
    const maxYaw = isAirOrSpace ? 1.85 : 1.35;
    const minPitch = isAirOrSpace ? -0.42 : -0.35;
    const maxPitch = isAirOrSpace ? 0.72 : 0.52;
    this.targetLookYaw = THREE.MathUtils.clamp(this.targetLookYaw - dx * 0.0042, -1.85, maxYaw);
    this.targetLookPitch = THREE.MathUtils.clamp(
      this.targetLookPitch - dy * 0.0034,
      minPitch,
      maxPitch,
    );
  };

  private handlePointerUp = (e: PointerEvent): void => {
    if (this.lookPointerId !== e.pointerId) return;
    this.lookPointerId = null;
  };

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.timerId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.timerId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.timerId = window.setTimeout(cb, 80);
      }
    };
    this.timerId = window.setTimeout(poll, 5);
  }

  private computeNearestPlanet(): void {
    let best = this.activeSpacePlanets[0] ?? STARTER_PLANETS[0];
    let bestDist = Infinity;
    for (let i = 0; i < this.activeSpacePlanets.length; i++) {
      const p = this.activeSpacePlanets[i];
      const d = this.physics.spacePos.distanceTo(p.spacePos);
      if (d < bestDist) {
        bestDist = d;
        best = p;
      }
    }
    this.nearestPlanet = best;
    this.nearestPlanetDist = bestDist;
  }

  private computePlanetMarkers(): PlanetMarker[] {
    if (this.physics.flightState !== 'space') return [];

    this.camera.getWorldDirection(_camForward);
    const markers: PlanetMarker[] = [];

    // Show closest 9 planets so HUD stays uncluttered while flying endlessly in any direction
    const maxMarkers = Math.min(9, this.activeSpacePlanets.length);
    for (let i = 0; i < maxMarkers; i++) {
      const p = this.activeSpacePlanets[i];
      _toTarget.subVectors(p.spacePos, this.physics.spacePos);
      const distUnits = _toTarget.length();
      const inFront = _toTarget.dot(_camForward) > 0;

      _projVec.copy(p.spacePos).project(this.camera);
      let sx = _projVec.x;
      let sy = _projVec.y;
      if (!inFront) {
        sx = -sx;
        sy = -sy;
      }

      markers.push({
        id: p.id,
        name: p.name,
        color: p.accentHex,
        distanceKm: Math.max(0, Math.round((distUnits - p.radius) * 0.12)),
        screenX: THREE.MathUtils.clamp(sx, -0.92, 0.92),
        screenY: THREE.MathUtils.clamp(sy, -0.82, 0.82),
        inFront,
        isOrbiting: distUnits <= p.orbitRange,
      });
    }

    return markers;
  }

  private tick = (): void => {
    if (this.disposed || this.contextLost) return;

    const nowMs = performance.now();
    if (this.lastPerfSampleMs > 0 && !this.isSoftwareGl) {
      const frameMs = nowMs - this.lastPerfSampleMs;
      if (frameMs < 250) {
        this.perfAccumMs += frameMs;
        this.perfFrameCount++;
        if (this.perfFrameCount >= 45) {
          const avgMs = this.perfAccumMs / this.perfFrameCount;
          this.perfAccumMs = 0;
          this.perfFrameCount = 0;

          if (avgMs > 36) {
            this.fastFramesStreak = 0;
            if (this.postFx.isEnabled() && avgMs > 38) {
              this.postFx.setEnabled(false);
              this.postFxDisabledByPerf = true;
            } else if (this.currentDpr > this.minAdaptiveDpr + 0.02) {
              this.currentDpr = Math.max(this.minAdaptiveDpr, Number((this.currentDpr - 0.12).toFixed(2)));
              this.renderer.setPixelRatio(this.currentDpr);
              this.postFx.setSize(
                this.container.clientWidth || window.innerWidth,
                Math.max(1, this.container.clientHeight || window.innerHeight),
                this.currentDpr,
              );
            } else if (avgMs > 46 && this.renderer.shadowMap.enabled) {
              this.renderer.shadowMap.enabled = false;
              this.sky.sunLight.castShadow = false;
            }
          } else if (avgMs < 21) {
            this.fastFramesStreak++;
            const targetMax = Math.min(window.devicePixelRatio || 1, this.baseMaxDpr);
            if (this.fastFramesStreak >= 3 && this.currentDpr < targetMax - 0.02) {
              this.fastFramesStreak = 0;
              this.currentDpr = Math.min(targetMax, Number((this.currentDpr + 0.08).toFixed(2)));
              this.renderer.setPixelRatio(this.currentDpr);
              this.postFx.setSize(
                this.container.clientWidth || window.innerWidth,
                Math.max(1, this.container.clientHeight || window.innerHeight),
                this.currentDpr,
              );
            } else if (
              avgMs < 17 &&
              this.fastFramesStreak >= 4 &&
              this.postFxDisabledByPerf &&
              !this.isSoftwareGl &&
              !this.isLowTierGpu &&
              this.graphicsQuality >= 0.48
            ) {
              this.fastFramesStreak = 0;
              this.postFxDisabledByPerf = false;
              this.postFx.setEnabled(true);
            }
          } else {
            this.fastFramesStreak = 0;
          }
        }
      }
    }
    this.lastPerfSampleMs = nowMs;

    const delta = Math.min(this.clock.getDelta(), 0.05);
    const elapsed = this.clock.getElapsedTime();

    if (this.timePreset === 'auto') {
      this.timeOfDay = (this.timeOfDay + (delta * this.timeSpeed) / 86400) % 1;
    }

    if (this.sleepAnimTimer > 0) {
      this.sleepAnimTimer = Math.max(0, this.sleepAnimTimer - delta);
      const p = 1 - this.sleepAnimTimer / 2.8;
      if (p < 0.42) {
        this.sleepFade = p / 0.42;
      } else if (p < 0.58) {
        this.sleepFade = 1;
        if (!this.sleepMidpointApplied) {
          this.sleepMidpointApplied = true;
          this.timePreset = 'auto';
          const norm = ((this.timeOfDay % 1) + 1) % 1;
          this.timeOfDay = norm >= 0.34 && norm < 0.68 ? 0.71 : 0.28;
          this.quests.onHotelSleep();
        }
      } else {
        this.sleepFade = Math.max(0, 1 - (p - 0.58) / 0.42);
      }
      if (this.sleepAnimTimer === 0) {
        this.sleepFade = 0;
        this.sleepMidpointApplied = false;
      }
    }

    const insideInterior = this.interiorMode !== 'none';
    const isWalking = this.physics.isWalking;
    const inSpace = this.physics.flightState === 'space';
    const inOrbitMode = this.physics.flightState === 'orbit';
    const inSpaceView = inSpace || inOrbitMode;

    const activeCfg = getPlanetConfig(this.physics.activePlanetId);
    const refBeachPos = insideInterior
      ? this.savedOutdoorWalkPos
      : isWalking
        ? this.physics.walkerPos
        : this.physics.position;
    const atBeachNow =
      !insideInterior &&
      !inSpaceView &&
      this.physics.position.y < 140 &&
      this.world.isAtBeach(refBeachPos.x, refBeachPos.z);

    if (atBeachNow && !this.inBeachMicroclimate) {
      this.preBeachWeather = this.activeWeather;
      this.preBeachSeason = this.activeSeason;
      this.inBeachMicroclimate = true;
      this.activeSeason = 'summer';
      this.activeWeather = 'clear';
      this.weatherBlend = 1;
      this.world.setSeason('summer');
      this.policeDispatchTimer = 0;
      this.walkStreakSec = 0;
      this.rpgCombat.clearAllEncounters(true);
      this.quests.showToast('Пляжный курорт · Всегда лето, без трафика и боёв', 3.2);
    } else if (!atBeachNow && this.inBeachMicroclimate) {
      this.inBeachMicroclimate = false;
      const restoredSeason: SeasonId =
        this.seasonSetting === 'auto' ? this.preBeachSeason : this.seasonSetting;
      this.activeSeason = restoredSeason;
      this.world.setSeason(restoredSeason);
      let restoredWeather: WeatherMode =
        this.weatherSetting === 'auto' ? this.preBeachWeather : this.weatherSetting;
      if (this.weatherSetting === 'auto') {
        if (
          (restoredSeason === 'winter' || activeCfg.biome === 'kryos') &&
          (restoredWeather === 'rain' || restoredWeather === 'storm')
        ) {
          restoredWeather = 'snow';
        } else if (restoredSeason === 'summer' && restoredWeather === 'snow') {
          restoredWeather = 'clear';
        }
      }
      this.activeWeather = restoredWeather;
      this.weatherBlend = 0.25;
      this.quests.showToast('Вы выехали за пределы пляжа · Погода и сезон восстановлены', 3.0);
    }

    if (this.inBeachMicroclimate) {
      if (this.activeSeason !== 'summer') {
        this.activeSeason = 'summer';
        this.world.setSeason('summer');
      }
      this.activeWeather = 'clear';
      this.weatherBlend = 1;
    } else {
      if (this.seasonSetting === 'auto' && this.physics.flightState !== 'space') {
        this.seasonTimer += delta;
        if (this.seasonTimer > 58) {
          this.seasonTimer = 0;
          const idx = (SEASON_CYCLE.indexOf(this.activeSeason) + 1) % SEASON_CYCLE.length;
          this.activeSeason = SEASON_CYCLE[idx];
          this.world.setSeason(this.activeSeason);
          this.quests.showToast(`Смена сезона: ${SEASON_LABELS[this.activeSeason]}`, 3.2);
        }
      }

      if (this.weatherSetting === 'auto') {
        this.weatherTimer += delta;
        if (this.weatherTimer > 32) {
          this.weatherTimer = 0;
          const pool = this.getSeasonalWeatherPool(activeCfg.biome, this.activeSeason);
          this.weatherIndex = (this.weatherIndex + 1) % pool.length;
          this.activeWeather = pool[this.weatherIndex];
          this.weatherBlend = 0;
        }
      }
      this.weatherBlend = Math.min(1, this.weatherBlend + delta * 0.35);
    }

    if (this.serbosDialogTimer > 0) {
      this.serbosDialogTimer = Math.max(0, this.serbosDialogTimer - delta);
      if (this.serbosDialogTimer === 0) {
        this.serbosDialogLine = null;
      }
    }

    const walkWaterNow =
      isWalking && !insideInterior && !this.isInRvCabin && !inSpaceView
        ? this.world.fillWaterInfoAt(this.physics.walkerPos.x, this.physics.walkerPos.z, this._probeWater).inWater
        : false;
    const inWaterNow =
      !insideInterior &&
      !this.isInRvCabin &&
      !inSpaceView &&
      (this.physics.isSwimming || this.physics.isUnderwater || this.physics.isOverWater || walkWaterNow);

    if (
      isWalking &&
      !insideInterior &&
      !this.isInRvCabin &&
      !inSpaceView &&
      !this.inBeachMicroclimate &&
      !inWaterNow
    ) {
      this.walkStreakSec += delta;
    } else {
      this.walkStreakSec = 0;
    }

    if (this.citySpotActionCooldown > 0) this.citySpotActionCooldown = Math.max(0, this.citySpotActionCooldown - delta);
    if (this.cinemaCooldown > 0) this.cinemaCooldown = Math.max(0, this.cinemaCooldown - delta);
    if (this.attackAnimTimer > 0) this.attackAnimTimer = Math.max(0, this.attackAnimTimer - delta);
    if (this.gopnikCooldown > 0) this.gopnikCooldown = Math.max(0, this.gopnikCooldown - delta);
    if (this.healCooldown > 0) this.healCooldown = Math.max(0, this.healCooldown - delta);
    if (this.policeCooldown > 0) this.policeCooldown = Math.max(0, this.policeCooldown - delta);
    if (this.companionAttackCooldown > 0) {
      this.companionAttackCooldown = Math.max(0, this.companionAttackCooldown - delta);
    }

    const playerStats = computeRpgStats(this.playerEquipped, this.companionEquipped);
    const maxHp = playerStats.maxHp;
    if (this.rpgHp > maxHp) this.rpgHp = maxHp;

    if (
      this.hasCompanion &&
      !insideInterior &&
      !inSpaceView &&
      this.rpgHp > 0 &&
      this.rpgHp < maxHp * 0.5 &&
      this.healCooldown <= 0
    ) {
      this.healCooldown = 6.5;
      const healAmt = Math.max(32, playerStats.healPower);
      this.rpgHp = Math.min(maxHp, this.rpgHp + healAmt);
      this.audio.playHealChime();
      this.quests.setCompanionNote(
        '«Я подлечила тебя, держись! Не позволяй им портить наше путешествие».',
        5.0,
      );
      this.quests.showToast(`Спутница подлечила вас (+${healAmt} HP)`, 3.0);
    }

    if (this.rpgHp < maxHp && this.rpgCombat.getGopniksActiveCount() === 0 && !this.rpgCombat.policeWanted && !this.rpgCombat.isBountyBossAlive()) {
      this.rpgHp = Math.min(maxHp, this.rpgHp + delta * 2.2);
    }

    let activePos = insideInterior
      ? this.savedOutdoorWalkPos
      : isWalking
        ? this.physics.walkerPos
        : (inSpaceView ? this.physics.spacePos : this.physics.position);

    if (this.policeDispatchTimer > 0) {
      if (inSpaceView || insideInterior || this.inBeachMicroclimate) {
        if (inSpaceView || this.inBeachMicroclimate) this.policeDispatchTimer = 0;
      } else {
        this.policeDispatchTimer = Math.max(0, this.policeDispatchTimer - delta);
        if (this.policeDispatchTimer === 0) {
          this.rpgCombat.triggerPoliceAlert(activePos.x, activePos.z);
          this.audio.playPoliceBeep();
          this.quests.showToast('Прибыл патруль полиции (2–3 офицера)! Открыт огонь!', 3.8);
        }
      }
    }

    if (
      this.walkStreakSec >= 60 &&
      this.gopnikCooldown <= 0 &&
      this.rpgCombat.getGopniksActiveCount() === 0 &&
      !this.rpgCombat.policeWanted &&
      !this.inBeachMicroclimate &&
      !inWaterNow &&
      isWalking &&
      !insideInterior &&
      !this.isInRvCabin &&
      !inSpaceView &&
      this.physics.activeFloorY < 1
    ) {
      this.rpgCombat.spawnGopnikTrio(activePos.x, activePos.z, this.physics.walkerHeading);
      this.gopnikCooldown = 110;
      this.quests.showToast('На улице подошли 3 гопника! Требуется бой или уход', 3.6);
    }

    const activeQKind = this.quests.getActiveQuestKind();
    const guidanceForTick = this.quests.getActiveQuestGuidance(
      this.physics.activePlanetId,
      activePos,
      this.world.getLandmarks(),
    );

    if (activeQKind === 'rally_dispersal' && !inSpaceView) {
      const park = this.world.findNearestParkCenter(activePos.x, activePos.z);
      if (park) {
        this.rpgCombat.ensureRallyAt(park.x, park.z);
      }
    } else {
      this.rpgCombat.resetRallyForNewQuest();
    }

    const walkObstaclesForSpawn = insideInterior
      ? this.interior.getObstacles(this.interiorMode)
      : this.world.getNearbyBuildings();

    if (
      activeQKind === 'bounty_hunt' &&
      !inSpaceView &&
      !this.inBeachMicroclimate &&
      guidanceForTick &&
      guidanceForTick.targetPlanet === this.physics.activePlanetId
    ) {
      let rawBx = guidanceForTick.targetX ?? activePos.x + 190;
      const rawBz = guidanceForTick.targetZ ?? activePos.z - 170;
      if (rawBx >= 440 && rawBx <= 900 && Math.abs(rawBz) <= 530) rawBx = 345;
      const safeB = getSafeSpawnCoords(rawBx, rawBz, walkObstaclesForSpawn);
      this.rpgCombat.ensureBountyBossAt(
        guidanceForTick.questId,
        safeB.x,
        safeB.z,
      );
    } else if (activeQKind !== 'bounty_hunt' || inSpaceView) {
      this.rpgCombat.clearBountyBoss();
    }

    if (activeQKind === 'lightsaber_hunt' && !inSpaceView) {
      const saberCfg = getLightsaberForPlanet(this.physics.activePlanetId);
      this.rpgCombat.setSaberBeacon(true, 96, -124, saberCfg.colorHex);
    } else {
      this.rpgCombat.setSaberBeacon(false);
    }

    // Giant Planet Monster periodic alert & quest tracking
    if (
      inSpaceView ||
      (this.planetMonsterCoord && this.planetMonsterCoord.planetId !== this.physics.activePlanetId)
    ) {
      this.rpgCombat.clearPlanetMonster();
      this.planetMonsterCoord = null;
    } else if (!insideInterior && !inSpaceView && !this.inBeachMicroclimate) {
      if (
        activeQKind === 'monster_hunt' &&
        guidanceForTick &&
        guidanceForTick.targetPlanet === this.physics.activePlanetId
      ) {
        if (!this.planetMonsterCoord) {
          let rawMx = guidanceForTick.targetX ?? Math.round(activePos.x / 320) * 320 + 225;
          const rawMz = guidanceForTick.targetZ ?? Math.round(activePos.z / 320) * 320 - 215;
          if (rawMx >= 440 && rawMx <= 900 && Math.abs(rawMz) <= 530) rawMx = 345;
          const safeM = getSafeSpawnCoords(rawMx, rawMz, walkObstaclesForSpawn);
          this.planetMonsterCoord = {
            planetId: this.physics.activePlanetId,
            key: guidanceForTick.questId,
            x: safeM.x,
            z: safeM.z,
          };
          this.rpgCombat.ensurePlanetMonsterAt(guidanceForTick.questId, safeM.x, safeM.z);
        }
      } else if (!this.planetMonsterCoord) {
        this.planetMonsterCooldown -= delta;
        if (this.planetMonsterCooldown <= 0) {
          this.planetMonsterCooldown = this.gameplaySettings.bossSpawnIntervalMin * 60;
          let rawMx = Math.round(activePos.x / 320) * 320 + 225;
          const rawMz = Math.round(activePos.z / 320) * 320 - 215;
          if (rawMx >= 440 && rawMx <= 900 && Math.abs(rawMz) <= 530) rawMx = 345;
          const safeM = getSafeSpawnCoords(rawMx, rawMz, walkObstaclesForSpawn);
          const key = `monster_${this.physics.activePlanetId}_${Math.round(elapsed)}`;
          this.planetMonsterCoord = {
            planetId: this.physics.activePlanetId,
            key,
            x: safeM.x,
            z: safeM.z,
          };
          this.rpgCombat.ensurePlanetMonsterAt(key, safeM.x, safeM.z);
          this.quests.activateMonsterHuntQuest(this.physics.activePlanetId, safeM.x, safeM.z);
          this.audio.playPoliceBeep();
          this.quests.showToast('⚠️ ТРЕВОГА НА ПЛАНЕТЕ: Появился гигантский монстр!', 5.0);
        }
      }
      if (this.planetMonsterCoord && this.rpgCombat.isPlanetMonsterAlive()) {
        const mHp = this.rpgCombat.getPlanetMonsterHp();
        this.quests.ensureMonsterHuntInPool(
          this.physics.activePlanetId,
          this.planetMonsterCoord.x,
          this.planetMonsterCoord.z,
          mHp.hp,
          mHp.maxHp,
        );
      }
    }

    // Passenger NPC visual marker at pickup or farewell walk after dropoff
    const pQuest = this.quests.getPassengerQuestState();
    if (this.passengerFarewellTimer > 0) {
      this.passengerFarewellTimer = Math.max(0, this.passengerFarewellTimer - delta);
      this.passengerFarewellX += delta * 1.45;
      this.passengerFarewellZ += delta * 0.85;
      if (this.passengerFarewellTimer > 0 && !inSpaceView && !insideInterior) {
        this.rpgCombat.setPassengerNpc(
          true,
          this.passengerFarewellX,
          0,
          this.passengerFarewellZ,
          Math.atan2(1.45, 0.85),
          1.65,
          elapsed,
        );
      } else {
        this.rpgCombat.setPassengerNpc(false);
      }
    } else if (
      pQuest &&
      pQuest.phase === 'to_pickup' &&
      pQuest.pickupPlanet === this.physics.activePlanetId &&
      !inSpaceView &&
      !insideInterior
    ) {
      const dxP = this.physics.position.x - pQuest.pickupX;
      const dzP = this.physics.position.z - pQuest.pickupZ;
      this.rpgCombat.setPassengerNpc(
        true,
        pQuest.pickupX,
        0,
        pQuest.pickupZ,
        Math.atan2(dxP, dzP),
        0,
        elapsed,
      );
    } else {
      this.rpgCombat.setPassengerNpc(false);
    }

    const walkObstacles = insideInterior
      ? this.interior.getObstacles(this.interiorMode)
      : this.world.getNearbyBuildings();

    this.rpgCombat.setCameraFraming(this.camera.aspect, this.camera.fov);
    this.rpgCombat.update(
      delta,
      elapsed,
      isWalking,
      isWalking ? Math.abs(this.physics.forwardSpeed) : 0,
      insideInterior || this.isInRvCabin,
      inSpaceView,
      activePos.x,
      activePos.y,
      activePos.z,
      this.physics.position.x,
      this.physics.position.z,
      playerStats.armorPct,
      walkObstacles,
      {
        onPlayerDamaged: (rawDmg: number, attackerLabel: string) => {
          const reduced = Math.max(1, Math.round(rawDmg * (1 - playerStats.armorPct / 140)));
          this.rpgHp = Math.max(0, this.rpgHp - reduced);
          this.audio.playPunchHit();

          if (
            this.hasCompanion &&
            this.rpgHp < maxHp * 0.5 &&
            this.healCooldown <= 0 &&
            this.rpgHp > 0
          ) {
            this.healCooldown = 6.5;
            const healAmt = Math.max(32, playerStats.healPower);
            this.rpgHp = Math.min(maxHp, this.rpgHp + healAmt);
            this.audio.playHealChime();
            this.quests.setCompanionNote(
              '«Я подлечила тебя, держись! Не позволяй им портить наше путешествие».',
              5.2,
            );
            this.quests.showToast('Спутница применила мед-набор и подлечила вас!', 3.4);
          }

          if (this.rpgHp <= 0) {
            this.rpgHp = Math.round(maxHp * 0.7);
            this.rpgCombat.clearAllEncounters(true);
            this.policeDispatchTimer = 0;
            this.audio.playHealChime();
            this.quests.setCompanionNote(
              '«Ой! Я вовремя успела увести тебя в укрытие. Отдохни немного».',
              5.5,
            );
            this.quests.showToast('Спутница оказала первую помощь и спасла вас!', 4.0);
          } else {
            this.quests.showToast(`Урон от ${attackerLabel}: -${reduced} HP`, 2.2);
          }
        },
        onEnemyDefeated: this.handleEnemyDefeated,
        onPoliceCleared: (reason: 'defeated' | 'escaped' | 'hidden') => {
          this.policeCooldown = 18;
          this.policeDispatchTimer = 0;
          const msg =
            reason === 'defeated'
              ? 'Полиция побеждена · Подберите ценный лут на земле!'
              : reason === 'escaped'
                ? 'Вы успешно оторвались от погони полиции!'
                : 'Полиция потеряла вас из виду в укрытии.';
          this.quests.showToast(msg, 3.8);
        },
        onSaberPickupClaimed: () => {
          const saberItem = createRpgItemFromTemplate(getLightsaberForPlanet(this.physics.activePlanetId).templateId);
          const bagOwner = this.addLootItemToBag(saberItem);
          this.audio.playLootDrop(true);
          this.quests.onLightsaberClaimed(this.physics.activePlanetId);
          this.quests.setCompanionNote(
            `«Световой меч (${saberItem.name}) у нас! Настоящая легенда!»`,
            5.2,
          );
          this.quests.showToast(
            `Найден легендарный меч: ${saberItem.name} (${bagOwner === 'companion' ? 'Спутнице' : 'Игроку'})!`,
            4.2,
          );
          this.saveGame(false);
        },
        onGopnikTaunt: (line: string) => {
          this.quests.showToast(line, 3.0);
        },
        onRallyShout: (line: string) => {
          this.quests.showToast(line, 2.8);
        },
        onLootCollected: (item: RpgItem | null, coins: number) => {
          this.quests.credits += coins;
          let bagLabel = '';
          if (item) {
            const bagOwner = this.addLootItemToBag(item);
            bagLabel = bagOwner === 'companion' ? ' · В сумку спутницы' : ' · В ваш инвентарь';
          }
          this.audio.playLootDrop(
            Boolean(
              item &&
                (item.rarity === 'mythic' ||
                  item.rarity === 'legendary' ||
                  item.rarity === 'epic'),
            ),
          );
          this.quests.showToast(
            item
              ? `Подобрано: ${item.name}${item.isUnique ? ' [Уникальный]' : ''}${bagLabel} · +${coins} ✦`
              : `Подобран мешочек: +${coins} ✦`,
            3.2,
          );
          this.saveGame(false);
        },
      },
      this.gameplaySettings.lootAutoCollect,
      this.inBeachMicroclimate,
      inWaterNow,
    );

    const stickSens = this.gameplaySettings.lookStickSensitivity || 1.0;
    const stickActive = Math.hypot(this.lookStickX, this.lookStickY) > 0.04;

    if (isWalking) {
      this.stickMovedCamera = false;
      if (stickActive) {
        if (insideInterior && this.interiorPose !== 'stand') {
          this.targetLookYaw = THREE.MathUtils.clamp(
            this.targetLookYaw - this.lookStickX * 2.0 * stickSens * delta,
            -1.65,
            1.65,
          );
          this.targetLookPitch = THREE.MathUtils.clamp(
            this.targetLookPitch - this.lookStickY * 1.6 * stickSens * delta,
            -0.55,
            0.85,
          );
        } else {
          this.physics.walkerHeading -= this.lookStickX * 2.2 * stickSens * delta;
          this.physics.walkerPitch = THREE.MathUtils.clamp(
            this.physics.walkerPitch - this.lookStickY * 1.8 * stickSens * delta,
            -1.05,
            1.05,
          );
        }
      }
    } else if (this.isInRvCabin) {
      this.stickMovedCamera = false;
      if (stickActive) {
        if (this.rvCustomizing) {
          this.rvPreviewYaw -= this.lookStickX * 2.2 * stickSens * delta;
          this.rvPreviewPitch = THREE.MathUtils.clamp(
            this.rvPreviewPitch - this.lookStickY * 1.4 * stickSens * delta,
            0.04,
            0.82,
          );
        } else {
          this.rvLookYaw -= this.lookStickX * 2.1 * stickSens * delta;
          this.rvLookPitch = THREE.MathUtils.clamp(
            this.rvLookPitch - this.lookStickY * 1.7 * stickSens * delta,
            -0.95,
            0.95,
          );
        }
      }
    } else if (this.autopilotActive) {
      this.stickMovedCamera = false;
      if (stickActive) {
        const isAirOrSpace = this.physics.flightState !== 'road';
        const maxYaw = isAirOrSpace ? 1.85 : 1.35;
        const minPitch = isAirOrSpace ? -0.45 : -0.35;
        const maxPitch = isAirOrSpace ? 0.72 : 0.52;
        this.targetLookYaw = THREE.MathUtils.clamp(
          this.targetLookYaw - this.lookStickX * 0.95 * stickSens * delta,
          -maxYaw,
          maxYaw,
        );
        this.targetLookPitch = THREE.MathUtils.clamp(
          this.targetLookPitch - this.lookStickY * 0.8 * stickSens * delta,
          minPitch,
          maxPitch,
        );
      }
    } else if (stickActive && this.lookPointerId === null) {
      this.stickMovedCamera = true;
      const isAirOrSpace = this.physics.flightState !== 'road';
      const sensScale = Math.min(1.4, stickSens);
      if (!isAirOrSpace) {
        this.targetLookYaw = THREE.MathUtils.clamp(
          -this.lookStickX * 0.24 * sensScale,
          -0.34,
          0.34,
        );
        this.targetLookPitch = THREE.MathUtils.clamp(
          -this.lookStickY * 0.14 * sensScale,
          -0.18,
          0.22,
        );
      } else {
        this.targetLookYaw = THREE.MathUtils.clamp(
          -this.lookStickX * 0.28 * sensScale,
          -0.4,
          0.4,
        );
        this.targetLookPitch = THREE.MathUtils.clamp(
          -this.lookStickY * 0.22 * sensScale,
          -0.28,
          0.32,
        );
      }
    } else if (!stickActive && this.stickMovedCamera && this.lookPointerId === null) {
      this.stickMovedCamera = false;
      this.targetLookYaw = 0;
      this.targetLookPitch = 0;
    }

    // Cancel autopilot ONLY on manual driving controls, walking outside, or entering interior
    // NOTE: Looking around with stick, altitude adjust, flight toggle, and RV mini-home NEVER cancel autopilot!
    if (this.autopilotActive) {
      const manualDriverInput =
        !this.isInRvCabin &&
        (this.inputs.throttle ||
          this.inputs.brake ||
          this.inputs.steerLeft ||
          this.inputs.steerRight ||
          Math.abs(this.inputs.steerAxis) > 0.16);
      if (manualDriverInput || insideInterior || this.physics.isWalking) {
        const wasCruise = this.autopilotMode === 'cruise';
        this.autopilotMode = 'off';
        this.autopilotActive = false;
        this.autopilotArrivingStop = false;
        this.autopilotStatusText = null;
        this.customAutopilotTarget = null;
        if (manualDriverInput) {
          this.quests.showToast(
            wasCruise ? 'Круиз передал управление вам' : 'Автопилот передал управление вам',
            2.0,
          );
        }
      }
    }

    if (this.engineHintCooldown > 0) {
      this.engineHintCooldown = Math.max(0, this.engineHintCooldown - delta);
    }
    if (
      !this.engineRunning &&
      !insideInterior &&
      !this.physics.isWalking &&
      !this.isInRvCabin &&
      (this.inputs.throttle || this.inputs.boost) &&
      this.engineHintCooldown <= 0
    ) {
      this.engineHintCooldown = 3.5;
      this.quests.showToast('Двигатель заглушён — запустите его во вкладке «Салон»', 2.8);
    }

    let driveInputs: ControlInputs;
    if (this.autopilotActive) {
      this.updateAutopilot(delta, activeCfg, walkObstacles);
      driveInputs = {
        ...this.autopilotInputs,
        climb: this.autopilotInputs.climb || (!this.isInRvCabin && this.inputs.climb),
        descend: this.autopilotInputs.descend || (!this.isInRvCabin && this.inputs.descend),
      };
    } else if (this.isInRvCabin) {
      this.autopilotStatusText = null;
      driveInputs = this.rvIdleInputs;
    } else if (isWalking) {
      this.autopilotStatusText = null;
      // Walking uses lookStick directly for yaw/pitch above; avoid double-turning via physics steerAxis
      driveInputs = {
        ...this.inputs,
        steerAxis: 0,
        pitchAxis: 0,
      };
    } else {
      this.autopilotStatusText = null;
      const steerGain = THREE.MathUtils.clamp(0.65 + stickSens * 0.35, 0.7, 1.35);
      const stickSteer = stickActive ? -this.lookStickX * steerGain : 0;
      const stickPitch = stickActive ? -this.lookStickY * steerGain : 0;
      driveInputs = {
        ...this.inputs,
        steerAxis: THREE.MathUtils.clamp(this.inputs.steerAxis + stickSteer, -1, 1),
        pitchAxis: THREE.MathUtils.clamp((this.inputs.pitchAxis ?? 0) + stickPitch, -1.4, 1.4),
      };
    }

    const physicsObstacles = insideInterior
      ? walkObstacles
      : this.world.fillBuildingsNear(
          isWalking ? this.physics.walkerPos.x : this.physics.position.x,
          isWalking ? this.physics.walkerPos.z : this.physics.position.z,
          44,
          this.nearbyVehicleObstacles,
        );

    if (insideInterior) {
      this.aquaparkWasDeepSubmerged =
        this.interiorMode === 'aquapark' && this.physics.walkerPos.y < -0.55;
      this.interiorPhysicsOpts.waterSampleFn =
        this.interiorMode === 'aquapark' ? this.aquaparkWaterSample : undefined;
      this.interiorPhysicsOpts.holdHands = this.quests.holdHands && this.hasCompanion;
      this.interiorPhysicsOpts.freezeWalking =
        this.interiorPose !== 'stand' || this.isRidingAquaparkSlide;
      this.interiorPhysicsOpts.engineRunning = this.engineRunning;
      this.physics.update(
        delta,
        driveInputs,
        this.activeWeather,
        elapsed,
        physicsObstacles,
        undefined,
        this.interiorPhysicsOpts,
      );
      if (this.isRidingAquaparkSlide && this.interiorMode === 'aquapark') {
        const slideCurve = this.interior.getAquaparkWaterSlideCurve();
        if (slideCurve) {
          this.aquaparkSlideProgress += delta / 3.1;
          const t = Math.min(1, this.aquaparkSlideProgress);
          const pt = slideCurve.getPointAt(t);
          const tan = slideCurve.getTangentAt(t);
          this.physics.walkerPos.set(pt.x, pt.y - 0.88, pt.z);
          this.physics.walkerHeading = Math.atan2(-tan.x, -tan.z);
          this.physics.walkerPitch = THREE.MathUtils.clamp(
            Math.asin(THREE.MathUtils.clamp(tan.y, -0.7, 0.7)) * 0.55,
            -0.42,
            0.35,
          );
          const ct = Math.max(0, t - 0.14);
          const cpt = slideCurve.getPointAt(ct);
          const ctan = slideCurve.getTangentAt(ct);
          this.physics.companionPos.set(cpt.x, cpt.y - 0.98, cpt.z);
          this.physics.companionHeading = Math.atan2(-ctan.x, -ctan.z);
          this.physics.companionMoveSpeed = 3.6;
          this.physics.companionIsSwimming = t > 0.85;
          if (this.aquaparkSlideProgress >= 1) {
            this.isRidingAquaparkSlide = false;
            this.aquaparkSlideProgress = 0;
            this.physics.walkerPos.set(7.4, -1.18, 1.8);
            this.physics.walkerPitch = 0;
            this.physics.isSwimming = true;
            this.physics.companionPos.set(8.6, -1.18, 2.0);
            this.physics.companionIsSwimming = true;
            this.audio.playChime('coffee');
            this.quests.onAquaparkSlideRode();
          }
        } else {
          this.isRidingAquaparkSlide = false;
        }
      }
    } else {
      this.aquaparkWasDeepSubmerged = false;
      this.isRidingAquaparkSlide = false;
      this.interiorPhysicsOpts.waterSampleFn = undefined;
      this.outdoorPhysicsOpts.holdHands = this.quests.holdHands && this.hasCompanion;
      this.outdoorPhysicsOpts.engineRunning = this.engineRunning;
      this.outdoorPhysicsOpts.offRoad =
        !isWalking &&
        this.physics.flightState === 'road' &&
        this.world.isOffRoadAt(this.physics.position.x, this.physics.position.z);
      this.outdoorPhysicsOpts.winterSnow = this.activeSeason === 'winter';
      this.outdoorPhysicsOpts.autopilotActive = this.autopilotActive;
      this.physics.update(
        delta,
        driveInputs,
        this.activeWeather,
        elapsed,
        physicsObstacles,
        this.canWalkWorld,
        this.outdoorPhysicsOpts,
      );
    }

    if ((inSpaceView || this.physics.spaceFactor > 0.25) && (this.leftWindowOpen || this.rightWindowOpen)) {
      this.leftWindowOpen = false;
      this.rightWindowOpen = false;
      this.quests.showToast('Окна автоматически закрыты — герметизация (+22°C)', 3.0);
    }

    if (this.prevFlightState !== 'orbit' && inOrbitMode) {
      const sites = getPlanetLandingSites(this.physics.activePlanetId);
      if (!this.physics.selectedLandingSiteId && sites[0]) {
        this.physics.selectedLandingSiteId = sites[0].id;
      }
      this.quests.onOrbitEntered();
      this.quests.showToast(
        `Орбита · ${getPlanetConfig(this.physics.activePlanetId).name} — выберите точку посадки`,
        3.6,
      );
      this.saveGame(false);
    }
    this.prevFlightState = this.physics.flightState;

    if (!insideInterior) {
      this.autoSaveTimer += delta;
      if (this.autoSaveTimer >= 15) {
        this.autoSaveTimer = 0;
        this.saveGame(false);
      }
    }

    if (
      !insideInterior &&
      !isWalking &&
      !inSpaceView &&
      this.physics.flightState === 'road' &&
      this.world.isViaductOnlyAt(this.physics.position.x, this.physics.position.z)
    ) {
      const cx = Math.round(this.physics.position.x / 320);
      const cz = Math.round(this.physics.position.z / 320);
      const lx = this.physics.position.x - cx * 320;
      const lz = this.physics.position.z - cz * 320;
      const curb = 14.5;
      if (Math.abs(lx) > curb && Math.abs(lz) > curb) {
        if (Math.abs(lx) < Math.abs(lz)) {
          this.physics.position.x = cx * 320 + Math.sign(lx) * curb;
        } else {
          this.physics.position.z = cz * 320 + Math.sign(lz) * curb;
        }
      }
    }

    if (this.vehicleSummon?.active) {
      if (!isWalking || insideInterior || inSpaceView) {
        this.vehicleSummon = null;
      } else {
        const s = this.vehicleSummon;
        s.progress = Math.min(1, s.progress + delta / s.duration);
        const t = s.progress;
        const smooth = t * t * (3 - 2 * t);
        this.physics.position.x = THREE.MathUtils.lerp(_summonStartPos.x, _summonTargetPos.x, smooth);
        this.physics.position.z = THREE.MathUtils.lerp(_summonStartPos.z, _summonTargetPos.z, smooth);
        const baseY = THREE.MathUtils.lerp(_summonStartPos.y, _summonTargetPos.y, smooth);
        const arc = Math.sin(t * Math.PI) * s.arcHeight;
        this.physics.position.y = baseY + arc;
        let hDiff = ((s.targetHeading - s.startHeading + Math.PI) % (Math.PI * 2)) - Math.PI;
        if (hDiff < -Math.PI) hDiff += Math.PI * 2;
        this.physics.heading = s.startHeading + hDiff * smooth;
        this.physics.pitch = Math.cos(t * Math.PI) * 0.14 * Math.min(1, s.arcHeight * 0.08);
        this.physics.roll = Math.sin(t * Math.PI * 2) * 0.08;
        this.physics.flightState = t < 0.96 ? 'flight' : (s.floorY > 5 || s.toWater ? 'flight' : 'road');
        this.physics.targetFlightAltitude = _summonTargetPos.y;
        this.physics.forwardSpeed = 0;

        if (s.progress >= 1) {
          this.physics.position.copy(_summonTargetPos);
          this.physics.pitch = 0;
          this.physics.roll = 0;
          this.physics.verticalSpeed = 0;
          this.physics.suspensionHeave = -0.06;
          this.physics.flightState = s.floorY > 5 || s.toWater ? 'flight' : 'road';
          this.vehicleSummon = null;
          this.audio.playDoorLatch(false);
          this.quests.showToast('Автодом прибыл и припаркован рядом!', 2.6);
        }
      }
    }

    const refPos = inSpaceView ? this.physics.spacePos : this.physics.position;

    // Hide exterior car when inside café or hotel room (both sit at world origin)
    this.vehicleGroup.visible = !insideInterior;
    this.vehicleGroup.position.set(
      refPos.x,
      refPos.y + this.physics.suspensionHeave,
      refPos.z,
    );
    this.vehicleGroup.rotation.order = 'YXZ';
    this.vehicleGroup.rotation.y = this.physics.heading;
    this.vehicleGroup.rotation.x = this.physics.pitch;
    this.vehicleGroup.rotation.z = this.physics.roll;

    if (this.inputs.boost && !this.prevBoostInput && !insideInterior && !this.isInRvCabin) {
      this.physics.triggerBoost();
    }
    this.prevBoostInput = this.inputs.boost;

    const speedDelta = Math.abs(this.physics.forwardSpeed) - Math.abs(this.prevForwardSpeed);
    this.prevForwardSpeed = this.physics.forwardSpeed;
    const boostActive = !insideInterior && (this.physics.boostTimer > 0 || (this.inputs.boost && !this.isInRvCabin));
    const throttleOrBoost = (!this.isInRvCabin && this.inputs.throttle) || boostActive;
    const throttleJustPressed = throttleOrBoost && !this.prevThrottleOrBoost;
    this.prevThrottleOrBoost = throttleOrBoost;

    if (isWalking) {
      if (insideInterior && this.interiorPose === 'sit' && this.activeSeat) {
        this.lookYaw = THREE.MathUtils.damp(this.lookYaw, this.targetLookYaw, 10, delta);
        this.lookPitch = THREE.MathUtils.damp(this.lookPitch, this.targetLookPitch, 10, delta);
        this.walkerGroup.position.copy(this.activeSeat.playerPos);
        this.walkerGroup.rotation.set(0, this.activeSeat.playerLookYaw, 0);
        this.camera.position.set(0, 0, 0);
        this.camera.rotation.order = 'YXZ';
        this.camera.rotation.y = this.lookYaw;
        this.camera.rotation.x = this.lookPitch;
      } else if (insideInterior && this.interiorPose === 'lie') {
        const bed = this.interior.getBedAnchor();
        this.lookYaw = THREE.MathUtils.damp(this.lookYaw, this.targetLookYaw, 10, delta);
        this.lookPitch = THREE.MathUtils.damp(this.lookPitch, this.targetLookPitch, 10, delta);
        this.walkerGroup.position.copy(bed.playerPos);
        this.walkerGroup.rotation.set(0, bed.playerLookYaw, 0);
        this.camera.position.set(0, 0, 0);
        this.camera.rotation.order = 'YXZ';
        this.camera.rotation.y = this.lookYaw;
        this.camera.rotation.x = this.lookPitch;
      } else if (this.thirdPersonView && !this.rooftopBinocularsActive) {
        this.walkerGroup.position.copy(this.physics.walkerPos);
        this.walkerGroup.rotation.order = 'YXZ';
        this.walkerGroup.rotation.y = this.physics.walkerHeading;
        this.walkerGroup.rotation.x = 0;
        this.walkerGroup.rotation.z = 0;
        this.walkerGroup.updateMatrixWorld(true);

        const baseBoom = insideInterior ? 2.15 : 3.05;
        const p = THREE.MathUtils.clamp(this.physics.walkerPitch, -0.78, 0.88);
        const shoulderX = 0.34;
        const rawLocalY = 1.48 - Math.sin(p) * baseBoom;
        const rawLocalZ = Math.cos(p) * baseBoom;

        let safeFraction = 1.0;
        for (let step = 1.0; step >= 0.35; step -= 0.13) {
          _camProbeLocal.set(shoulderX * step, Math.max(0.36, 1.48 - Math.sin(p) * baseBoom * step), rawLocalZ * step);
          _camProbeWorld.copy(_camProbeLocal).applyMatrix4(this.walkerGroup.matrixWorld);
          let blocked = false;
          if (!insideInterior && this.physics.activeFloorY <= 5) {
            for (let oi = 0; oi < physicsObstacles.length; oi++) {
              const b = physicsObstacles[oi];
              if (
                Math.abs(_camProbeWorld.x - b.x) < b.halfW + 0.55 &&
                Math.abs(_camProbeWorld.z - b.z) < b.halfD + 0.55 &&
                _camProbeWorld.y < b.height + 0.4
              ) {
                blocked = true;
                break;
              }
            }
          }
          if (!blocked && this.physics.walkClampRect) {
            const r = this.physics.walkClampRect;
            if (
              Math.abs(_camProbeWorld.x - r.x) > r.halfW - 0.35 ||
              Math.abs(_camProbeWorld.z - r.z) > r.halfD - 0.35
            ) {
              blocked = true;
            }
          }
          if (!blocked && insideInterior) {
            const beforeX = _camProbeWorld.x;
            const beforeZ = _camProbeWorld.z;
            this.interior.clampPlayerPosition(this.interiorMode, _camProbeWorld);
            if (Math.hypot(_camProbeWorld.x - beforeX, _camProbeWorld.z - beforeZ) > 0.08) {
              blocked = true;
            }
          }
          if (!blocked) {
            safeFraction = step;
            break;
          }
          safeFraction = step;
        }

        const targetDist = baseBoom * safeFraction;
        this.thirdPersonCamDist = THREE.MathUtils.damp(this.thirdPersonCamDist, targetDist, 14, delta);
        const effScale = this.thirdPersonCamDist / baseBoom;
        const finalLocalX = shoulderX * effScale;
        const finalLocalY = Math.max(0.38, rawLocalY * effScale + 1.48 * (1 - effScale));
        const finalLocalZ = rawLocalZ * effScale;

        this.camera.position.set(finalLocalX, finalLocalY, finalLocalZ);
        this.camera.rotation.order = 'YXZ';
        this.camera.rotation.y = 0.025;
        this.camera.rotation.x = p * 0.92;
      } else {
        this.walkerGroup.position.copy(this.physics.walkerPos);
        this.walkerGroup.rotation.order = 'YXZ';
        this.walkerGroup.rotation.y = this.physics.walkerHeading;
        this.walkerGroup.rotation.x = 0;
        this.walkerGroup.rotation.z = 0;
        this.camera.position.set(0, 1.66 + this.physics.walkBob, 0);
        this.camera.rotation.order = 'YXZ';
        this.camera.rotation.y = 0;
        this.camera.rotation.x = this.physics.walkerPitch;
      }
    } else if (this.isInRvCabin) {
      if (this.rvCustomizing) {
        const aspect = this.camera.aspect || 1;
        const previewDist =
          aspect < 1 ? THREE.MathUtils.clamp(6.8 / Math.max(0.4, aspect), 9.4, 13.8) : 8.5;
        const targetLookY = this.rvCustomPanelOpen ? (aspect < 1 ? -0.58 : -0.32) : 0.92;
        this.rvPreviewLookY = THREE.MathUtils.damp(this.rvPreviewLookY, targetLookY, 9, delta);
        const horiz = Math.cos(this.rvPreviewPitch) * previewDist;
        const targetX = Math.sin(this.rvPreviewYaw) * horiz;
        const targetY = 0.95 + Math.sin(this.rvPreviewPitch) * previewDist;
        const targetZ = 1.2 + Math.cos(this.rvPreviewYaw) * horiz;
        this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, targetX, 10, delta);
        this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, targetY, 10, delta);
        this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, targetZ, 10, delta);
        this.vehicleGroup.updateMatrixWorld(true);
        _previewTarget.set(0, this.rvPreviewLookY, 1.2);
        this.vehicleGroup.localToWorld(_previewTarget);
        this.camera.lookAt(_previewTarget);
      } else if (this.rvPose === 'lie') {
        const anchor = this.cockpit.getRvBedCameraAnchor();
        this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, anchor.pos.x, 8, delta);
        this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, anchor.pos.y, 8, delta);
        this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, anchor.pos.z, 8, delta);
        this.camera.rotation.order = 'YXZ';
        this.camera.rotation.y = this.rvLookYaw;
        this.camera.rotation.x = this.rvLookPitch;
      } else {
        const digitalTurn = (this.inputs.steerLeft ? 1 : 0) - (this.inputs.steerRight ? 1 : 0);
        const turnInput = THREE.MathUtils.clamp(digitalTurn + this.inputs.steerAxis, -1, 1);
        this.rvLookYaw += turnInput * 2.0 * delta;

        const moveInput = (this.inputs.throttle ? 1 : 0) - (this.inputs.brake ? 0.72 : 0);
        const stepSpeed = moveInput * 2.15;
        if (Math.abs(stepSpeed) > 0.01) {
          this.rvPlayerLocalPos.x -= Math.sin(this.rvLookYaw) * stepSpeed * delta;
          this.rvPlayerLocalPos.z -= Math.cos(this.rvLookYaw) * stepSpeed * delta;
          this.cockpit.clampRvPlayerPos(this.rvPlayerLocalPos);
          this.rvWalkBob = THREE.MathUtils.damp(
            this.rvWalkBob,
            Math.sin(elapsed * 8.6) * 0.025,
            14,
            delta,
          );
        } else {
          this.rvWalkBob = THREE.MathUtils.damp(this.rvWalkBob, 0, 10, delta);
        }

        this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, this.rvPlayerLocalPos.x, 12, delta);
        this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, 1.66 + this.rvWalkBob, 12, delta);
        this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, this.rvPlayerLocalPos.z, 12, delta);
        this.camera.rotation.order = 'YXZ';
        this.camera.rotation.y = this.rvLookYaw;
        this.camera.rotation.x = this.rvLookPitch;
      }
    } else {
      const shouldAutoCenter =
        !this.autopilotActive &&
        !stickActive &&
        (throttleJustPressed ||
          (this.lookPointerId === null &&
            (throttleOrBoost || (speedDelta > 0.05 && Math.abs(this.physics.forwardSpeed) > 6))));

      if (shouldAutoCenter) {
        this.targetLookYaw = 0;
        this.targetLookPitch = 0;
      }

      const lookSpeed =
        throttleOrBoost && this.lookPointerId === null && !stickActive
          ? 8.2
          : this.lookPointerId !== null
            ? 14
            : stickActive
              ? !this.autopilotActive
                ? 7.5
                : 10
              : 5.5;
      this.lookYaw = THREE.MathUtils.damp(this.lookYaw, this.targetLookYaw, lookSpeed, delta);
      this.lookPitch = THREE.MathUtils.damp(this.lookPitch, this.targetLookPitch, lookSpeed, delta);

      const camTargetY = this.cabinSeatsReclined ? 0.87 : 1.13;
      const camTargetZ = this.cabinSeatsReclined ? 0.28 : 0.08;
      this.camera.position.x = -0.42;
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, camTargetY, 6, delta);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, camTargetZ, 6, delta);

      const basePitch = this.cabinSeatsReclined ? 0.14 : -0.025;
      const turnLook = this.physics.steerAngle * 0.075;
      this.camera.rotation.order = 'YXZ';
      this.camera.rotation.y = this.lookYaw + turnLook;
      this.camera.rotation.x = this.lookPitch + basePitch;
    }

    const companionPose: CompanionPose =
      insideInterior && this.interiorPose === 'lie'
        ? 'lie'
        : insideInterior && this.interiorPose === 'sit'
          ? 'sit'
          : (!insideInterior || this.interiorMode === 'aquapark') && this.physics.companionIsSwimming
            ? 'swim'
            : 'walk';

    let companionDefending = false;
    if (
      this.hasCompanion &&
      isWalking &&
      !insideInterior &&
      !this.isInRvCabin &&
      !inSpaceView &&
      !this.inBeachMicroclimate &&
      !this.physics.isSwimming
    ) {
      const threat = this.rpgCombat.getNearestHostileThreat(
        this.physics.companionPos.x,
        this.physics.companionPos.z,
      );
      if (threat && threat.dist < 26) {
        companionDefending = true;
        const dxT = threat.x - this.physics.companionPos.x;
        const dzT = threat.z - this.physics.companionPos.z;
        const dT = Math.max(0.001, Math.hypot(dxT, dzT));
        const desiredH = Math.atan2(-dxT, -dzT);
        let hDiff = ((desiredH - this.physics.companionHeading + Math.PI) % (Math.PI * 2)) - Math.PI;
        if (hDiff < -Math.PI) hDiff += Math.PI * 2;
        this.physics.companionHeading += hDiff * Math.min(1, delta * 10);

        if (dT > 1.75) {
          const rush = Math.min(dT - 1.65, 5.8 * delta);
          this.physics.companionPos.x += (dxT / dT) * rush;
          this.physics.companionPos.z += (dzT / dT) * rush;
          this.physics.companionMoveSpeed = 5.6;
        } else {
          this.physics.companionMoveSpeed = 0;
        }
        this.physics.companionPos.y = this.physics.activeFloorY;
        if (this.physics.walkClampRect) {
          const r = this.physics.walkClampRect;
          this.physics.companionPos.x = THREE.MathUtils.clamp(this.physics.companionPos.x, r.x - r.halfW, r.x + r.halfW);
          this.physics.companionPos.z = THREE.MathUtils.clamp(this.physics.companionPos.z, r.z - r.halfD, r.z + r.halfD);
        }

        if (dT <= 2.45 && this.companionAttackCooldown <= 0) {
          this.companionAttackCooldown = 0.72;
          const compStats = computeRpgStats(this.companionEquipped);
          const compDmg = Math.max(20, compStats.attackDmg);
          if (this.companionEquipped.weapon) {
            this.audio.playSaberSwing(
              this.companionEquipped.weapon.rarity === 'legendary' ||
                this.companionEquipped.weapon.rarity === 'mythic',
            );
          } else {
            this.audio.playPunchHit();
          }
          this.rpgCombat.damageThreatAt(threat.x, threat.z, 2.6, compDmg, {
            onPlayerDamaged: () => {},
            onEnemyDefeated: this.handleEnemyDefeated,
            onPoliceCleared: () => {},
            onSaberPickupClaimed: () => {},
            onGopnikTaunt: () => {},
          });
        }
      }
    }

    const companionUnderwater =
      companionPose === 'swim' &&
      (this.physics.isUnderwater ||
        this.physics.companionPos.y < (this.interiorMode === 'aquapark' ? -1.45 : WATER_SURFACE_Y - 1.45));

    this.walkerCompanion.setLightsaberColor(
      this.companionEquipped.weapon?.colorHex ?? '#38bdf8',
    );
    this.walkerCompanion.group.position.copy(this.physics.companionPos);
    this.walkerCompanion.group.rotation.y = this.physics.companionHeading;
    this.walkerCompanion.update(
      elapsed,
      delta,
      this.physics.companionMoveSpeed,
      isWalking && this.hasCompanion,
      companionPose,
      companionDefending,
      companionUnderwater,
    );

    const showPlayerAvatar =
      isWalking &&
      !inSpaceView &&
      this.thirdPersonView &&
      !this.rooftopBinocularsActive &&
      (!insideInterior || this.interiorPose === 'stand');
    if (showPlayerAvatar) {
      this.rpgCombat.heldWeaponGroup.visible = false;
    }
    this.playerAvatar.group.position.copy(this.physics.walkerPos);
    this.playerAvatar.group.rotation.y = this.physics.walkerHeading;
    this.playerAvatar.update(
      elapsed,
      delta,
      Math.abs(this.physics.forwardSpeed),
      showPlayerAvatar,
      this.physics.isSwimming ? 'swim' : 'walk',
      this.physics.isUnderwater,
      this.attackAnimTimer / 0.28,
      playerStats.weaponKind,
      this.weaponHolstered,
      this.physics.walkerPitch,
    );

    const walkClubPre =
      !insideInterior && !inSpaceView && isWalking && this.physics.activeFloorY > 5
        ? this.world.getRooftopClubUnder(
            this.physics.walkerPos.x,
            this.physics.walkerPos.z,
            this.physics.walkerPos.y,
            6,
          )
        : null;
    if (this.rooftopBinocularsActive) {
      if (!walkClubPre) {
        this.rooftopBinocularsActive = false;
      } else {
        const bPos = this.world.getRooftopBinocularsWorldPos(walkClubPre);
        if (Math.hypot(this.physics.walkerPos.x - bPos.x, this.physics.walkerPos.z - bPos.z) > 4.2) {
          this.rooftopBinocularsActive = false;
        }
      }
    }

    const speedKmh = insideInterior ? 0 : Math.abs(this.physics.forwardSpeed) * 3.6;
    const baseFov = isWalking
      ? 68
      : inSpaceView
        ? 68 + THREE.MathUtils.clamp(speedKmh / 900, 0, 1) * 14
        : 63 + THREE.MathUtils.clamp(speedKmh / 280, 0, 1) * 12;
    const effectiveZoom = this.rooftopBinocularsActive
      ? Math.max(this.cameraZoom, 3.2)
      : this.cameraZoom;
    const targetFov = THREE.MathUtils.clamp(baseFov / THREE.MathUtils.clamp(effectiveZoom, 1.0, 12.0), 5.5, 90);
    const targetFar = inSpaceView || this.physics.spaceFactor > 0.05 ? 8000 : 2800;
    const fovDiff = Math.abs(this.camera.fov - targetFov);
    const farDiff = Math.abs(this.camera.far - targetFar);
    if (fovDiff > 0.05 || farDiff > 10) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, effectiveZoom > 1.02 ? 12 : 4, delta);
      this.camera.far = targetFar;
      this.camera.updateProjectionMatrix();
    }

    activePos = insideInterior
      ? this.savedOutdoorWalkPos
      : isWalking
        ? this.physics.walkerPos
        : refPos;

    this.camera.getWorldPosition(this._camWorldPos);
    const camWater =
      !inSpaceView && this.interiorMode === 'aquapark'
        ? this.interior.fillAquaparkWaterInfo(this._camWorldPos.x, this._camWorldPos.z, this._probeWater)
        : !insideInterior && !inSpaceView
          ? this.world.fillWaterInfoAt(this._camWorldPos.x, this._camWorldPos.z, this._probeWater)
          : null;
    const camSurfaceY = camWater ? camWater.waterSurfaceY : WATER_SURFACE_Y;
    const camSubmersion =
      camWater?.inWater &&
      (this.interiorMode === 'aquapark' ||
        !this.world.isOverRiverBridge(this._camWorldPos.x, this._camWorldPos.z)) &&
      this._camWorldPos.y < camSurfaceY
        ? THREE.MathUtils.clamp((camSurfaceY - this._camWorldPos.y) / 1.2, 0, 1)
        : 0;

    const { nightFactor, lightning } = this.sky.update(
      this.timeOfDay,
      this.activeWeather,
      this.weatherBlend,
      activePos,
      inSpaceView ? 500 : activePos.y,
      this.physics.spaceFactor,
      delta,
      this.activeSeason,
      camSubmersion,
    );

    let targetTintBlock = 0;
    if (!insideInterior && !isWalking) {
      if (!this.isInRvCabin && this.cabinTintDark) {
        const openLeak = (this.leftWindowOpen ? 0.34 : 0) + (this.rightWindowOpen ? 0.34 : 0);
        targetTintBlock = Math.max(0, 0.97 - openLeak);
      } else if (this.isInRvCabin && !this.rvCustomizing && this.rvWindowTinted) {
        const roofLeak = this.rvSunroofOpen ? 0.28 : 0;
        targetTintBlock = Math.max(0, 0.97 - roofLeak);
      }
    }
    this.currentTintAttenuation = THREE.MathUtils.damp(
      this.currentTintAttenuation,
      targetTintBlock,
      7,
      delta,
    );
    const extLightScale = 1 - this.currentTintAttenuation;
    const atmoDayFactor = (1 - nightFactor * 0.72) * (1 - this.physics.spaceFactor * 0.9);
    this.sky.sunLight.intensity *= extLightScale;
    this.sky.hemiLight.intensity *= Math.max(0.03, extLightScale);
    this.scene.environmentIntensity =
      this.baseEnvIntensity * atmoDayFactor * Math.max(0.03, extLightScale);

    const hangarHit =
      !insideInterior && !inSpaceView
        ? this.world.getHangarAt(activePos.x, activePos.y, activePos.z)
        : null;
    if (hangarHit) {
      if (this.lastHangarId !== hangarHit.id) {
        this.lastHangarId = hangarHit.id;
        this.quests.onHangarEntered(hangarHit.id, hangarHit.name);
      }
    } else {
      this.lastHangarId = null;
    }

    const gateHit =
      !insideInterior && !inSpaceView && !isWalking && this.physics.position.y > 45
        ? this.world.getSkyGateAt(activePos.x, activePos.y, activePos.z)
        : null;
    if (gateHit) {
      if (this.lastSkyGateId !== gateHit.id) {
        this.lastSkyGateId = gateHit.id;
        this.quests.onSkyGatePassed(gateHit.id, gateHit.name);
      }
    } else {
      this.lastSkyGateId = null;
    }

    const roadGateHit =
      !insideInterior && !inSpaceView && !isWalking && this.physics.position.y < 8
        ? this.world.getRoadGateAt(activePos.x, activePos.y, activePos.z)
        : null;
    if (roadGateHit) {
      if (this.lastRoadGateId !== roadGateHit.id) {
        this.lastRoadGateId = roadGateHit.id;
        this.physics.triggerBoost();
        this.quests.onRoadGatePassed(roadGateHit.id);
      }
    } else {
      this.lastRoadGateId = null;
    }

    const underwaterGlow = this.physics.isUnderwater || camSubmersion > 0.1;
    const beamMask = inSpaceView || insideInterior ? 0 : 1;
    const headlightTargetIntensity =
      beamMask === 0
        ? 0
        : this.cabinHeadlightsOn
          ? 92
          : underwaterGlow
            ? 26
            : 0;
    this.headlightLeft.intensity = headlightTargetIntensity;
    this.headlightRight.intensity = headlightTargetIntensity;
    this.headlightLeft.visible = headlightTargetIntensity > 0.05;
    this.headlightRight.visible = headlightTargetIntensity > 0.05;

    const steeringActive = !insideInterior && !isWalking && !inSpaceView;
    const rawSteerAngle = steeringActive ? this.physics.steerAngle : 0;
    if (!steeringActive) {
      this.turnSignalSide = 0;
      this.turnSignalHoldTimer = 0;
    } else if (rawSteerAngle > 0.095) {
      this.turnSignalSide = -1;
      this.turnSignalHoldTimer = 0.3;
    } else if (rawSteerAngle < -0.095) {
      this.turnSignalSide = 1;
      this.turnSignalHoldTimer = 0.3;
    } else if (this.turnSignalHoldTimer > 0) {
      this.turnSignalHoldTimer = Math.max(0, this.turnSignalHoldTimer - delta);
      if (this.turnSignalHoldTimer === 0) {
        this.turnSignalSide = 0;
      }
    } else {
      this.turnSignalSide = 0;
    }
    const turnBlinkPulse = this.turnSignalSide !== 0 && Math.floor(elapsed * 2.75) % 2 === 0;
    const turnSignalLeftLit = this.turnSignalSide === -1 && turnBlinkPulse;
    const turnSignalRightLit = this.turnSignalSide === 1 && turnBlinkPulse;
    const anyTurnLit = turnSignalLeftLit || turnSignalRightLit;
    if (anyTurnLit !== this.prevTurnBlinkLit) {
      this.prevTurnBlinkLit = anyTurnLit;
      if (steeringActive && !this.isInRvCabin) {
        this.audio.playTurnSignalTick(anyTurnLit);
      }
    }

    const sinH = Math.sin(this.physics.heading);
    const cosH = Math.cos(this.physics.heading);
    if (isWalking) {
      _velVec.set(0, 0, 0);
    } else {
      _velVec.set(
        -sinH * this.physics.forwardSpeed,
        this.physics.verticalSpeed,
        -cosH * this.physics.forwardSpeed,
      );
    }
    this.camera.getWorldQuaternion(_worldQuat);

    const knockedPeds = this.world.update(
      insideInterior ? this.savedOutdoorWalkPos : isWalking ? this.physics.walkerPos : this.physics.position,
      isWalking ? this.physics.walkerHeading : this.physics.heading,
      _velVec,
      _worldQuat,
      nightFactor,
      this.sky.cloudTint,
      this.sky.horizonColor,
      this.activeWeather,
      this.physics.spaceFactor,
      delta,
      elapsed,
      insideInterior,
      isWalking,
      Boolean(hangarHit),
      this.physics.position,
      this.physics.heading,
      this.sky.sunDir,
      this.physics.isUnderwater || camSubmersion > 0.25,
    );
    if (knockedPeds > 0) {
      this.quests.onPedestrianHit(knockedPeds);
      this.physics.suspensionHeave = -0.09;
      this.rpgCombat.spawnLootPouch(
        this.physics.position.x + 2.4,
        this.physics.position.z + 1.8,
        rollLootDrop('pedestrian'),
        Math.round(10 + Math.random() * 14),
        0,
      );
      this.schedulePoliceDispatch();
    }

    if (insideInterior) {
      this.interior.animate(elapsed);
      const themeOpts = this.quests.getCabinThemeOptions();
      let themeHex = '#f59e0b';
      for (let i = 0; i < themeOpts.length; i++) {
        if (themeOpts[i].id === this.quests.cabinTheme) {
          themeHex = themeOpts[i].hex;
          break;
        }
      }
      this.interior.updateAtmosphere(
        this.interiorMode,
        this.sky.horizonColor,
        nightFactor,
        themeHex,
        this.sleepFade,
      );
    }

    const activePlanetCfg = getPlanetConfig(this.physics.activePlanetId);
    const orbitLandingSites: LandingSite[] = inOrbitMode
      ? getPlanetLandingSites(activePlanetCfg.id)
      : EMPTY_LANDING_SITES;

    this.activeSpacePlanets = getActiveSpacePlanets(this.physics.spacePos, 24);
    this.space.update(
      this.physics.spaceFactor,
      activePos,
      this.activeSpacePlanets,
      delta,
      inOrbitMode,
      activePlanetCfg,
      orbitLandingSites,
      this.physics.selectedLandingSiteId,
      this.timeOfDay,
    );

    if (inSpace) {
      this.computeNearestPlanet();
    } else {
      this.nearestPlanet = activePlanetCfg;
      this.nearestPlanetDist = 0;
    }

    const inOrbit = inOrbitMode || (inSpace && this.nearestPlanetDist <= this.nearestPlanet.orbitRange);
    const canEnterPlanet = inSpace && this.nearestPlanetDist <= this.nearestPlanet.orbitRange * 1.35;
    const canLaunchToOrbit =
      !insideInterior &&
      !isWalking &&
      (this.physics.flightState === 'flight' || this.physics.flightState === 'ascending');
    const canLaunchToSpace = !insideInterior && !isWalking && inOrbitMode;
    const speedKmhHover = insideInterior ? 0 : Math.abs(this.physics.forwardSpeed) * 3.6;
    const hoverClubUnder =
      !insideInterior && !isWalking && !inSpaceView && this.physics.flightState === 'flight'
        ? this.world.getRooftopClubUnder(
            this.physics.position.x,
            this.physics.position.z,
            this.physics.position.y,
            4.5,
          )
        : null;
    const canHoverExitOnRooftop = Boolean(hoverClubUnder && speedKmhHover < 16);
    const canHoverExitLow =
      !insideInterior &&
      !isWalking &&
      !inSpaceView &&
      this.physics.flightState === 'flight' &&
      this.physics.position.y <= 14 &&
      speedKmhHover < 18;
    const canExitVehicle =
      !insideInterior &&
      !isWalking &&
      !inSpaceView &&
      (this.physics.flightState === 'road' || canHoverExitOnRooftop || canHoverExitLow);

    // Roadside car window conversation (ONLY on road when stationary, in front cab, window OPEN, and NOT tinted)
    const anyWindowOpen = this.leftWindowOpen || this.rightWindowOpen;
    const canRoadsideTalk =
      !insideInterior &&
      !isWalking &&
      !this.isInRvCabin &&
      !inSpaceView &&
      this.physics.flightState === 'road' &&
      !this.physics.isOverWater &&
      !this.physics.isUnderwater &&
      speedKmhHover < 3.0 &&
      anyWindowOpen &&
      !this.cabinTintDark &&
      !this.rvWindowTinted &&
      !this.rpgCombat.policeWanted &&
      this.world.isInCityAt(this.physics.position.x, this.physics.position.z);

    if (!canRoadsideTalk) {
      this.roadsideChat = null;
      this.rpgCombat.setRoadsideNpc(false);
    } else {
      const cosC = Math.cos(this.physics.heading);
      const sinC = Math.sin(this.physics.heading);
      const npcSideSign = this.leftWindowOpen ? -1 : 1;
      const winX = this.physics.position.x + cosC * 1.65 * npcSideSign;
      const winZ = this.physics.position.z - sinC * 1.65 * npcSideSign;
      if (!this.roadsideChat) {
        this.roadsideCooldown -= delta;
        if (this.roadsideCooldown <= 0) {
          this.roadsideCooldown = 26 + Math.random() * 14;
          const lms = this.world.getLandmarks();
          const dropLm = lms[Math.floor(Math.random() * Math.max(1, lms.length))];
          const dropName = dropLm ? dropLm.name : 'Аэро-квартал';
          const dropX = dropLm ? dropLm.x : Math.round(this.physics.position.x / 320) * 320 + 320;
          const dropZ = dropLm ? dropLm.z : Math.round(this.physics.position.z / 320) * 320 - 320;
          const hasPassQuest = Boolean(this.quests.getPassengerQuestState());

          const prompts: Omit<RoadsideChatState, 'repliedText'>[] = [
            {
              npcName: 'Прохожий Артём',
              prompt: hasPassQuest
                ? '«Привет! Ого, какой крутой автодом! Подскажите, вы далеко направляетесь?»'
                : `«Привет! Ого, какой мини-дом на колёсах! Не подбросите до «${dropName}»? Заплачу 140 ✦!»`,
              options: hasPassQuest
                ? [
                    { id: 'space', label: 'На орбиту и другие планеты!', reply: '«Круто! Передавайте привет звёздам и удачной дороги!»' },
                    { id: 'coffee', label: 'Просто катаемся по городу', reply: '«Правильный настрой! Загляните на крышу клуба с бассейном!»' },
                  ]
                : [
                    {
                      id: 'ride_artem',
                      label: `Подвезти до «${dropName}» (+140 ✦)`,
                      reply: '«Ух ты, внутри так уютно! Устраиваюсь в мини-доме, погнали!»',
                      acceptRide: {
                        passengerName: 'Артём',
                        dropoffName: dropName,
                        dropoffX: dropX,
                        dropoffZ: dropZ,
                        reward: 140,
                      },
                    },
                    { id: 'space', label: 'Мы держим путь в сторону орбиты', reply: '«Понял, удачного полёта вам!»' },
                  ],
            },
            {
              npcName: 'Горожанка Лера',
              prompt: hasPassQuest
                ? '«Извините, а внутри сзади правда полноценный мини-дом с душем и кроватью?»'
                : `«Ой, а у вас сзади правда уютный мини-дом? Подвезёте меня к «${dropName}»? С меня 160 ✦!»`,
              options: hasPassQuest
                ? [
                    { id: 'yes', label: 'Да, и даже панорамный люк!', reply: '«Фантастика! Настоящая квартира с крыльями!»' },
                    { id: 'wave', label: 'Хотите пожелать хорошего пути?', reply: '«Счастливого пути вам обоим! Берегите друг друга!»' },
                  ]
                : [
                    {
                      id: 'ride_lera',
                      label: `Садись в мини-дом! (+160 ✦)`,
                      reply: '«Спасибо огромное! Можно я пока посмотрю телевизор сзади?»',
                      acceptRide: {
                        passengerName: 'Лера',
                        dropoffName: dropName,
                        dropoffX: dropX,
                        dropoffZ: dropZ,
                        reward: 160,
                      },
                    },
                    { id: 'yes', label: 'Да, и даже панорамный люк!', reply: '«Фантастика! Настоящая квартира с крыльями!»' },
                  ],
            },
            {
              npcName: 'Механик Кирилл',
              prompt: hasPassQuest
                ? `«На ${activePlanetCfg.name} сегодня атмосферно! Проверить давление репульсоров?»`
                : `«На ${activePlanetCfg.name} сегодня ветрено! Подкинете до «${dropName}»? Дам 150 ✦ и почищу контакты!»`,
              options: hasPassQuest
                ? [
                    { id: 'ok', label: 'Всё в норме, спасибо!', reply: '«Тогда счастливого полёта, кэп!»' },
                    { id: 'club', label: 'Где тут можно отдохнуть?', reply: '«Зависни над плоской крышей высотки — там клубы с бассейнами!»' },
                  ]
                : [
                    {
                      id: 'ride_kirill',
                      label: `Запрыгивай в салон! (+150 ✦)`,
                      reply: '«Отличный аппарат! Располагаюсь в мини-доме, едем!»',
                      acceptRide: {
                        passengerName: 'Механик Кирилл',
                        dropoffName: dropName,
                        dropoffX: dropX,
                        dropoffZ: dropZ,
                        reward: 150,
                      },
                    },
                    { id: 'ok', label: 'Всё в норме, спасибо!', reply: '«Тогда счастливого полёта, кэп!»' },
                  ],
            },
            {
              npcName: 'Уфолог Денис',
              prompt: '«Тсс! Не верь официалам — видел, что пишут на билбордах? Земля плоская, а голуби в парке заряжаются на проводах!»',
              options: [
                { id: 'truth', label: 'А мы уже взлетали на орбиту!', reply: '«Воот! Наверняка сам видел край купола и секретную стену льда!»' },
                { id: 'laugh', label: 'Смелая теория, удачи!', reply: '«Запиши мой сигнал, потом сам убедишься!»' },
              ],
            },
          ];
          const picked = prompts[Math.floor(Math.random() * prompts.length)];
          this.roadsideChat = { ...picked, repliedText: null };
        }
      }
      if (this.roadsideChat) {
        const npcSideYaw = this.leftWindowOpen ? Math.PI / 2 : -Math.PI / 2;
        this.rpgCombat.setRoadsideNpc(true, winX, 0, winZ, this.physics.heading + npcSideYaw, 0, elapsed);
      } else {
        this.rpgCombat.setRoadsideNpc(false);
      }
    }

    const zoneType = this.world.getZoneTypeAt(activePos.x, activePos.z);
    this.quests.update(
      delta,
      this.physics.activePlanetId,
      activePos,
      this.physics.spacePos,
      this.physics.flightState,
      isWalking && !insideInterior,
      isWalking && !insideInterior ? this.physics.forwardSpeed : 0,
      zoneType,
      this.world.getLandmarks(),
      this.timeOfDay,
    );

    if (!insideInterior && !inSpaceView && isWalking && this.physics.activeFloorY > 5) {
      const clubNow = this.world.getRooftopClubUnder(
        this.physics.walkerPos.x,
        this.physics.walkerPos.z,
        this.physics.walkerPos.y,
        6,
      );
      if (clubNow) {
        this.quests.onRooftopClubVisited(clubNow.name);
      }
    }

    const completedSpecial = this.quests.consumeLastCompletedSpecialQuest();
    if (completedSpecial) {
      const rewardItem = createMythicOrangeLoot();
      const dest = this.addLootItemToBag(rewardItem);
      this.audio.playLootDrop(true);
      this.quests.showToast(
        `Особая награда (${dest === 'companion' ? 'спутнице' : 'вам'}): ${rewardItem.name} [Редкий оранжевый]!`,
        4.6,
      );
      this.saveGame(false);
    }

    const driverLookingAtCompanion = !isWalking && !this.isInRvCabin && this.lookYaw < -0.36;

    // Companion inside RV mini-home autonomy
    const showRvCompanion = this.hasCompanion && !isWalking && !insideInterior && this.companionLocation === 'rv';
    if (showRvCompanion) {
      const wp = RV_COMPANION_WAYPOINTS[this.rvCompTargetIdx % RV_COMPANION_WAYPOINTS.length];
      const dx = wp.x - this.rvCompLocalPos.x;
      const dz = wp.z - this.rvCompLocalPos.z;
      const dist = Math.hypot(dx, dz);
      let rvCompSpeed = 0;
      let rvCompPose: CompanionPose = 'walk';
      if (dist > 0.08) {
        const moveDist = Math.min(dist, 0.85 * delta);
        this.rvCompLocalPos.x += (dx / dist) * moveDist;
        this.rvCompLocalPos.z += (dz / dist) * moveDist;
        const desiredH = Math.atan2(-dx, -dz);
        let diff = ((desiredH - this.rvCompHeading + Math.PI) % (Math.PI * 2)) - Math.PI;
        if (diff < -Math.PI) diff += Math.PI * 2;
        this.rvCompHeading += diff * Math.min(1, delta * 6);
        rvCompSpeed = 1.6;
        this.rvCompActivity = 'Идёт по мини-дому';
      } else {
        let diff = ((wp.heading - this.rvCompHeading + Math.PI) % (Math.PI * 2)) - Math.PI;
        if (diff < -Math.PI) diff += Math.PI * 2;
        this.rvCompHeading += diff * Math.min(1, delta * 4.5);
        rvCompPose = wp.pose;
        this.rvCompActivity = wp.label;
        this.rvCompPauseTimer -= delta;
        if (this.rvCompPauseTimer <= 0) {
          this.rvCompTargetIdx = (this.rvCompTargetIdx + 1) % RV_COMPANION_WAYPOINTS.length;
          this.rvCompPauseTimer = 4.5 + (this.rvCompTargetIdx % 3) * 1.6;
        }
      }
      this.cockpit.rvCompanion.group.position.copy(this.rvCompLocalPos);
      this.cockpit.rvCompanion.group.rotation.y = this.rvCompHeading;
      this.cockpit.rvCompanion.update(elapsed, delta, rvCompSpeed, true, rvCompPose);
    } else {
      this.cockpit.rvCompanion.update(elapsed, delta, 0, false, 'walk');
    }

    if (!insideInterior) {
      this.cockpit.update(
        this.physics.steerAngle,
        isWalking ? 0 : speedKmh,
        this.physics.position.y,
        this.physics.flightState,
        this.physics.roll,
        this.physics.pitch,
        this.activeWeather,
        elapsed,
        delta,
        inSpaceView,
        inOrbit,
        inSpace ? this.nearestPlanet.name : activePlanetCfg.name,
        this.physics.spaceFactor,
        this.sky.horizonColor,
        this.hasCompanion && !isWalking && this.companionLocation === 'cab',
        driverLookingAtCompanion,
        this.quests.cabinTheme,
        boostActive,
        Boolean(hangarHit),
        {
          cabinTintDark: this.cabinTintDark,
          cabinRoofLight: this.cabinRoofLight,
          cabinHeadlightsOn: this.cabinHeadlightsOn,
          turnSignalLeftLit,
          turnSignalRightLit,
          cabinSeatsReclined: this.cabinSeatsReclined,
          cabinMonitorOpen: this.cabinMonitorOpen,
          cabinWipersOn: this.cabinWipersOn,
          leftWindowOpen: this.leftWindowOpen,
          rightWindowOpen: this.rightWindowOpen,
          rvLightsOn: this.rvLightsOn,
          rvTvOn: this.rvTvOn,
          rvShowerOn: this.rvShowerOn,
          rvCoffeeBrewed: this.rvCoffeeBrewed,
          rvWindowTinted: this.rvWindowTinted,
          rvFridgeOpen: this.rvFridgeOpen,
          rvSunroofOpen: this.rvSunroofOpen,
          isInRvCabin: this.isInRvCabin,
          rvCustomizing: this.rvCustomizing,
          insideVehicle: !insideInterior && !isWalking && !this.rvCustomizing,
          nightFactor,
          rvPassengerActive: Boolean(pQuest && pQuest.phase === 'in_rv'),
          customGlowHex: this.vehicleCustom.glowColor,
        },
      );
    }

    const activeWater =
      !inSpaceView && this.interiorMode === 'aquapark'
        ? this.interior.fillAquaparkWaterInfo(this.physics.walkerPos.x, this.physics.walkerPos.z, this._probeWater)
        : !insideInterior && !inSpaceView
          ? this.world.fillWaterInfoAt(activePos.x, activePos.z, this._probeWater)
          : null;

    this.audioInput.mode = this.isInRvCabin
      ? 'rv'
      : inSpace
        ? 'space'
        : inOrbitMode
          ? 'orbit'
          : this.physics.flightState !== 'road'
            ? 'flight'
            : 'road';
    this.audioInput.flightState = this.physics.flightState;
    this.audioInput.speedKmh = speedKmh;
    this.audioInput.altitudeM = inSpaceView
      ? 12000
      : this.physics.isUnderwater
        ? -this.physics.underwaterDepthM
        : Math.max(0, this.physics.position.y);
    this.audioInput.zoneType = zoneType;
    this.audioInput.weather = this.activeWeather;
    this.audioInput.weatherBlend = this.weatherBlend;
    this.audioInput.isWalking = isWalking;
    this.audioInput.interiorMode = this.interiorMode;
    this.audioInput.inRvCabin = this.isInRvCabin;
    this.audioInput.windowOpen = this.leftWindowOpen || this.rightWindowOpen;
    this.audioInput.engineRunning = this.engineRunning;
    this.audioInput.boostActive = boostActive;
    this.audioInput.insideHangar = Boolean(hangarHit);
    this.audioInput.planetBiome = activePlanetCfg.biome;
    const allowAquaparkOrOutdoorWater = !inSpaceView && (!insideInterior || this.interiorMode === 'aquapark');
    this.audioInput.inWaterZone =
      allowAquaparkOrOutdoorWater &&
      Boolean(
        this.physics.isOverWater ||
          this.physics.isUnderwater ||
          this.physics.isSwimming ||
          activeWater?.inWater ||
          activeWater?.isBeach,
      );
    this.audioInput.isUnderwater =
      allowAquaparkOrOutdoorWater && (this.physics.isUnderwater || camSubmersion > 0.25);
    this.audioInput.underwaterDepthM = this.physics.isUnderwater
      ? this.physics.underwaterDepthM
      : camSubmersion > 0.25
        ? Number(Math.max(0.1, camSurfaceY - this._camWorldPos.y).toFixed(1))
        : 0;
    this.audioInput.isSwimming =
      allowAquaparkOrOutdoorWater && isWalking && this.physics.isSwimming;
    this.audioInput.delta = delta;
    this.audioInput.elapsed = elapsed;
    this.audio.update(this.audioInput);

    const normSpeed = insideInterior || isWalking ? 0 : THREE.MathUtils.clamp(speedKmh / 240, 0, 1);
    const boostFx = !insideInterior && !isWalking && boostActive ? 1 : 0;
    this.postFx.update(normSpeed, boostFx, nightFactor, lightning, this.physics.spaceFactor);
    this.postFx.render();

    if (elapsed - this.lastUiEmit >= 0.065) {
      this.lastUiEmit = elapsed;
      const activeHeading = isWalking ? this.physics.walkerHeading : this.physics.heading;
      const deg = (((-activeHeading * 180) / Math.PI) % 360 + 360) % 360;
      const distToCarM =
        isWalking && !insideInterior
          ? Math.round(this.physics.walkerPos.distanceTo(this.physics.position))
          : 0;

      const nearestCafe =
        !insideInterior && !inSpaceView && this.physics.position.y < 8
          ? this.world.getNearestCafe(activePos.x, activePos.z)
          : null;
      const nearbyCafeName =
        nearestCafe && nearestCafe.distance <= 32 && (isWalking || speedKmh < 32)
          ? nearestCafe.landmark.name
          : null;

      const nearestCinema =
        !insideInterior && !inSpaceView && this.physics.position.y < 8
          ? this.world.getNearestCinema(activePos.x, activePos.z)
          : null;
      const nearbyCinemaName =
        nearestCinema && nearestCinema.distance <= 34 && (isWalking || speedKmh < 34)
          ? nearestCinema.landmark.name
          : null;

      const nearestHotel =
        !insideInterior && !inSpaceView && this.physics.position.y < 8
          ? this.world.getNearestHotel(activePos.x, activePos.z)
          : null;
      const nearbyHotelName =
        nearestHotel && nearestHotel.distance <= 36 && (isWalking || speedKmh < 32)
          ? nearestHotel.landmark.name
          : null;

      const nearestObs =
        !insideInterior && !inSpaceView && this.physics.position.y < 8
          ? this.world.getNearestObservatory(activePos.x, activePos.z)
          : null;
      const nearbyObservatoryName =
        nearestObs && nearestObs.distance <= 32 && (isWalking || speedKmh < 32)
          ? nearestObs.landmark.name
          : null;

      const nearestSpecial =
        !insideInterior && !inSpaceView && this.physics.position.y < 8
          ? this.world.getNearestSpecialSpot(activePos.x, activePos.z)
          : null;
      const nearbySpecialSpot: SpecialSpotInfo | null =
        nearestSpecial && nearestSpecial.distance <= 34 && (isWalking || speedKmh < 34)
          ? nearestSpecial.spot
          : null;

      const nearestSerbos =
        !insideInterior && !inSpaceView && this.physics.position.y < 8
          ? this.world.getNearestSerbosHouse(activePos.x, activePos.z)
          : null;
      const nearbySerbosName =
        nearestSerbos && nearestSerbos.distance <= 34 && (isWalking || speedKmh < 34)
          ? nearestSerbos.name
          : null;

      const nearestCity =
        !insideInterior && !inSpaceView && this.physics.position.y < 8
          ? this.world.getNearestCitySpot(activePos.x, activePos.z)
          : null;
      const nearbyCitySpot: CitySpotInfo | null =
        nearestCity && nearestCity.distance <= 16 && (isWalking || speedKmh < 18)
          ? nearestCity.spot
          : null;

      const lookingAtDoorSide = this.getLookingAtDoorSide();
      const canEnterRvCabin =
        !insideInterior &&
        !isWalking &&
        !this.isInRvCabin &&
        (this.physics.flightState === 'road' ||
          this.physics.flightState === 'ascending' ||
          this.physics.flightState === 'flight' ||
          this.physics.flightState === 'orbit' ||
          this.physics.flightState === 'space');
      const canToggleAutopilot = !insideInterior && !isWalking;
      const canOpenWindow =
        !insideInterior &&
        !isWalking &&
        !this.isInRvCabin &&
        !inSpaceView &&
        this.physics.spaceFactor <= 0.25 &&
        lookingAtDoorSide !== null;

      const rvNearbyStation: RvStationKind | null =
        this.isInRvCabin && !insideInterior && !isWalking
          ? this.cockpit.getNearestRvStation(this.rvPlayerLocalPos)
          : null;

      const canSitNearby =
        insideInterior &&
        this.interiorPose === 'stand' &&
        Boolean(
          this.interior.getNearestSeat(
            this.interiorMode,
            this.physics.walkerPos.x,
            this.physics.walkerPos.z,
          ),
        );

      const canLieNearby =
        this.interiorMode === 'hotel' &&
        this.interiorPose === 'stand' &&
        this.interior.isNearBed('hotel', this.physics.walkerPos.x, this.physics.walkerPos.z);

      const canExitInterior =
        insideInterior &&
        this.interiorPose === 'stand' &&
        this.interior.isNearExitDoor(
          this.interiorMode,
          this.physics.walkerPos.x,
          this.physics.walkerPos.z,
        );

      this.camera.getWorldDirection(_camForward);
      const questSnaps = this.quests.getSnapshots(
        activePos,
        this.camera,
        _camForward,
        _projVec,
        _toTarget,
        inSpaceView || insideInterior,
      );

      // Project orbital landing sites to screen space for the orbital HUD overlay
      const projectedLandingSites: LandingSite[] = inOrbitMode
        ? orbitLandingSites.map((s) => {
            getLandingSiteSpaceWorldPos(activePlanetCfg, s, _beaconWorldPos);
            _toTarget.subVectors(_beaconWorldPos, this.physics.spacePos);
            const inFront = _toTarget.dot(_camForward) > 0;
            _projVec.copy(_beaconWorldPos).project(this.camera);
            const sx = THREE.MathUtils.clamp(inFront ? _projVec.x : -_projVec.x, -0.88, 0.88);
            const sy = THREE.MathUtils.clamp(inFront ? _projVec.y : -_projVec.y, -0.78, 0.78);
            return {
              ...s,
              screenX: sx,
              screenY: sy,
              inFront,
            };
          })
        : [];

      const saveMeta: SaveMetaSnapshot = {
        hasSave: this.lastSavedAt !== null,
        savedAtLabel: this.lastSavedAt !== null ? formatSaveTimeLabel(this.lastSavedAt) : null,
        planetName: this.lastSavedPlanetName,
      };

      const walkClub =
        !insideInterior && !inSpaceView && isWalking && this.physics.activeFloorY > 5
          ? this.world.getRooftopClubUnder(
              this.physics.walkerPos.x,
              this.physics.walkerPos.z,
              this.physics.walkerPos.y,
              6,
            )
          : null;
      const nearbyRooftopClubName = walkClub?.name ?? hoverClubUnder?.name ?? null;
      const isOnRooftopClub = Boolean(walkClub);

      const nearestElevatorStreet =
        !insideInterior && !inSpaceView && this.physics.position.y < 8 && !(isWalking && this.physics.activeFloorY > 5)
          ? this.world.getNearestElevatorTower(activePos.x, activePos.z)
          : null;
      const nearStreetElevator =
        nearestElevatorStreet && nearestElevatorStreet.distance <= 16 && (isWalking || speedKmh < 18)
          ? nearestElevatorStreet.tower
          : null;
      const rooftopElPos = walkClub ? this.world.getRooftopElevatorWorldPos(walkClub) : null;
      const canExitFromRooftopElevator = Boolean(
        walkClub &&
          rooftopElPos &&
          Math.hypot(this.physics.walkerPos.x - rooftopElPos.x, this.physics.walkerPos.z - rooftopElPos.z) <= 4.5,
      );
      const nearAquaparkElevator =
        this.interiorMode === 'aquapark' &&
        this.interiorPose === 'stand' &&
        this.interior.isNearAquaparkElevator(this.physics.walkerPos.x, this.physics.walkerPos.z);

      const activeTower =
        nearStreetElevator ??
        (this.activeElevatorTowerId ? this.world.getElevatorTowerById(this.activeElevatorTowerId) : null) ??
        (walkClub ? this.world.getNearestElevatorTower(walkClub.x, walkClub.z)?.tower ?? null : null);

      const nearbyElevatorName = nearStreetElevator
        ? nearStreetElevator.name
        : canExitFromRooftopElevator && walkClub
          ? `Лифт · ${walkClub.name}`
          : nearAquaparkElevator
            ? `Лифт · ${this.interiorLabel ?? 'Аквапарк'}`
            : null;

      const elevatorOptions: ElevatorOption[] = activeTower
        ? [
            {
              id: 'street',
              floorLabel: '1 эт.',
              title: 'Улица и вестибюль',
              subtitle: 'Выйти к дороге и припаркованному автодому',
              target: 'street',
            },
            {
              id: 'aquapark',
              floorLabel: '12 эт.',
              title: activeTower.aquaparkName,
              subtitle: 'Глубокий бассейн для ныряния, водная горка и шезлонги',
              target: 'aquapark',
            },
            {
              id: 'rooftop',
              floorLabel: '35 эт.',
              title: activeTower.rooftopName,
              subtitle: 'Крыша небоскрёба, бассейн и панорамный бинокль 3.2×',
              target: 'rooftop',
            },
          ]
        : [];

      const canRideAquaparkSlide =
        this.interiorMode === 'aquapark' &&
        this.interiorPose === 'stand' &&
        !this.isRidingAquaparkSlide &&
        this.interior.isNearAquaparkSlide(this.physics.walkerPos.x, this.physics.walkerPos.z);

      const rooftopBinoPos = walkClub ? this.world.getRooftopBinocularsWorldPos(walkClub) : null;
      const canUseRooftopBinoculars = Boolean(
        walkClub &&
          rooftopBinoPos &&
          Math.hypot(this.physics.walkerPos.x - rooftopBinoPos.x, this.physics.walkerPos.z - rooftopBinoPos.z) <= 4.0,
      );

      let passengerQuestSnap: PassengerQuestState | null = null;
      if (pQuest && !insideInterior && !inSpaceView) {
        const refP = isWalking ? this.physics.walkerPos : this.physics.position;
        if (pQuest.phase === 'to_pickup') {
          const distM =
            pQuest.pickupPlanet === this.physics.activePlanetId
              ? Math.round(Math.hypot(refP.x - pQuest.pickupX, refP.z - pQuest.pickupZ))
              : 9999;
          passengerQuestSnap = {
            questId: pQuest.questId,
            passengerName: pQuest.passengerName,
            phase: 'to_pickup',
            dropoffName: pQuest.dropoffName,
            distanceM: distM,
            canInteract:
              pQuest.pickupPlanet === this.physics.activePlanetId &&
              distM <= 16 &&
              speedKmh < 15,
          };
        } else {
          const distM =
            pQuest.dropoffPlanet === this.physics.activePlanetId
              ? Math.round(Math.hypot(refP.x - pQuest.dropoffX, refP.z - pQuest.dropoffZ))
              : 9999;
          passengerQuestSnap = {
            questId: pQuest.questId,
            passengerName: pQuest.passengerName,
            phase: 'in_rv',
            dropoffName: pQuest.dropoffName,
            distanceM: distM,
            canInteract:
              pQuest.dropoffPlanet === this.physics.activePlanetId &&
              distM <= 20 &&
              speedKmh < 15,
          };
        }
      }

      this.onSnapshot({
        speedKmh: Math.round(speedKmh),
        altitudeM: inSpaceView
          ? 12000
          : this.physics.isUnderwater
            ? -Math.max(1, Math.round(this.physics.underwaterDepthM))
            : Math.max(0, Math.round(this.physics.position.y)),
        inWaterZone:
          allowAquaparkOrOutdoorWater &&
          Boolean(
            this.physics.isOverWater ||
              this.physics.isUnderwater ||
              this.physics.isSwimming ||
              activeWater?.inWater,
          ),
        isUnderwater: allowAquaparkOrOutdoorWater && this.physics.isUnderwater,
        underwaterDepthM:
          allowAquaparkOrOutdoorWater && this.physics.isUnderwater
            ? Math.round(this.physics.underwaterDepthM)
            : 0,
        isSwimming: allowAquaparkOrOutdoorWater && isWalking && this.physics.isSwimming,
        isAtBeach: this.inBeachMicroclimate,
        flightState: this.physics.flightState,
        isFlying:
          this.physics.flightState === 'ascending' ||
          this.physics.flightState === 'flight' ||
          this.physics.flightState === 'launching_orbit' ||
          this.physics.flightState === 'launching' ||
          this.physics.flightState === 'entering',
        inSpace,
        inOrbit,
        inOrbitMode,
        canLaunchToOrbit,
        canLaunchToSpace,
        canEnterPlanet,
        planetId: activePlanetCfg.id,
        biomeId: activePlanetCfg.biome,
        planetName: activePlanetCfg.name,
        nearestPlanetId: this.nearestPlanet.id,
        nearestPlanetName: this.nearestPlanet.name,
        nearestPlanetDistKm: Math.max(
          0,
          Math.round((this.nearestPlanetDist - this.nearestPlanet.radius) * 0.12),
        ),
        planetMarkers: this.computePlanetMarkers(),
        landingSites: projectedLandingSites,
        selectedLandingSiteId: this.physics.selectedLandingSiteId,
        timeOfDay: this.timeOfDay,
        timeSpeed: this.timeSpeed,
        timeLabel: getTimeLabel(this.timeOfDay),
        activeWeather: this.activeWeather,
        season: this.activeSeason,
        seasonLabel: SEASON_LABELS[this.activeSeason],
        zoneName: inOrbitMode
          ? `Орбита · ${activePlanetCfg.name}`
          : inSpace
            ? inOrbit
              ? `Сближение · ${this.nearestPlanet.name}`
              : 'Бесконечный космос'
            : insideInterior
              ? `${activePlanetCfg.name} · ${this.interiorLabel ?? 'Интерьер'}`
              : isOnRooftopClub && walkClub
                ? `${activePlanetCfg.name} · ${walkClub.name}`
                : this.isInRvCabin
                  ? `${activePlanetCfg.name} · Мини-дом на колёсах`
                  : isWalking
                    ? this.physics.isSwimming
                      ? `${activePlanetCfg.name} · Плавание`
                      : this.inBeachMicroclimate
                        ? `${activePlanetCfg.name} · Солнечный пляж`
                        : `${activePlanetCfg.name} · Пешая прогулка`
                    : this.world.getZoneLabel(this.physics.position),
        headingDeg: Math.round(deg),
        isWalking,
        canExitVehicle,
        distanceToCarM: distToCarM,
        hasCompanion: this.hasCompanion,
        boostRemainingSec: Number(this.physics.boostTimer.toFixed(1)),
        credits: this.quests.credits,
        activeQuest: questSnaps.active,
        availableQuests: questSnaps.available,
        nearbyCafeName,
        nearbyCinemaName,
        nearbyHotelName,
        nearbyObservatoryName,
        nearbySerbosName,
        nearbySpecialSpot,
        nearbyCitySpot,
        nearbyRooftopClubName,
        thirdPersonView: this.thirdPersonView,
        worldPois: !inSpaceView
          ? this.world.fillWorldPois(activePos.x, activePos.z, this.cachedWorldPois).slice(0, 28)
          : [],
        isOnRooftopClub,
        canHoverExitOnRooftop,
        nearbyElevatorName,
        elevatorOptions,
        elevatorModalOpen: this.elevatorModalOpen,
        canExitFromRooftopElevator,
        canRideAquaparkSlide,
        isRidingAquaparkSlide: this.isRidingAquaparkSlide,
        rooftopBinocularsActive: this.rooftopBinocularsActive,
        canUseRooftopBinoculars,
        insideHangarName: hangarHit ? hangarHit.name : null,
        interiorMode: this.interiorMode,
        interiorPose: this.interiorPose,
        interiorLabel: this.interiorLabel,
        canSitNearby,
        canLieNearby,
        canExitInterior,
        serbosCoffeeServed: this.serbosCoffeeServed,
        serbosDialogLine: this.serbosDialogLine,
        holdHands: this.quests.holdHands && this.hasCompanion,
        sleepFade: this.sleepFade,
        companionNote: this.quests.getCompanionNote(),
        cabinTheme: this.quests.cabinTheme,
        cabinThemes: this.quests.getCabinThemeOptions(),
        vehicleId: this.physics.vehicleId,
        vehicleName: this.quests.getCurrentVehicleName(),
        canEnterRvCabin,
        isInRvCabin: this.isInRvCabin,
        rvPose: this.rvPose,
        rvNearbyStation,
        rvLightsOn: this.rvLightsOn,
        rvTvOn: this.rvTvOn,
        rvShowerOn: this.rvShowerOn,
        rvCoffeeBrewed: this.rvCoffeeBrewed,
        rvWindowTinted: this.rvWindowTinted,
        rvFridgeOpen: this.rvFridgeOpen,
        rvSunroofOpen: this.rvSunroofOpen,
        rvCustomizing: this.rvCustomizing,
        vehicleCustom: { ...this.vehicleCustom },
        companionLocation: this.companionLocation,
        companionRvActivity: this.companionLocation === 'rv' ? this.rvCompActivity : null,
        pedestriansHitCount: this.quests.pedestriansHitCount,
        autopilotActive: this.autopilotActive,
        autopilotMode: this.autopilotMode,
        canToggleAutopilot,
        autopilotStatusText: this.autopilotStatusText,
        cabinTempC: 22,
        cabinTintDark: this.cabinTintDark,
        cabinRoofLight: this.cabinRoofLight,
        cabinHeadlightsOn: this.cabinHeadlightsOn,
        turnSignalLeft: turnSignalLeftLit,
        turnSignalRight: turnSignalRightLit,
        cabinSeatsReclined: this.cabinSeatsReclined,
        cabinMonitorOpen: this.cabinMonitorOpen,
        cabinWipersOn: this.cabinWipersOn,
        cabinAudioOn: this.audio.isEnabled(),
        engineRunning: this.engineRunning,
        audioSettings: this.audioSettings,
        graphicsQuality: this.graphicsQuality,
        gameplaySettings: this.gameplaySettings,
        lookingAtDoorSide,
        leftWindowOpen: this.leftWindowOpen,
        rightWindowOpen: this.rightWindowOpen,
        canOpenWindow,
        roadsideChat: this.roadsideChat,
        passengerQuest: passengerQuestSnap,
        toastMessage: this.quests.getToast(),
        saveMeta,
        rpg: {
          hp: Math.round(this.rpgHp),
          maxHp: playerStats.maxHp,
          walkStreakSec: Math.round(this.walkStreakSec),
          playerInventory: [...this.playerInventory],
          companionInventory: [...this.companionInventory],
          playerEquipped: { ...this.playerEquipped },
          companionEquipped: { ...this.companionEquipped },
          playerStats,
          companionStats: computeRpgStats(this.companionEquipped),
          weaponHolstered: this.weaponHolstered,
          gopniksActive: this.rpgCombat.getGopniksActiveCount(),
          rallyActiveCount: this.rpgCombat.getRallyActiveCount(),
          rallyTotalCount: this.rpgCombat.rallyTotalCount,
          policeWanted: this.rpgCombat.policeWanted,
          policeOfficersAlive: this.rpgCombat.getPoliceAliveCount(),
          policeEscapeProgress: this.rpgCombat.getPoliceEscapeProgress(),
          policeDispatchSec: Math.ceil(this.policeDispatchTimer),
          bountyBossActive: !this.inBeachMicroclimate && this.rpgCombat.isBountyBossAlive(),
          bountyBossHp: this.rpgCombat.getBountyBossHp().hp,
          bountyBossMaxHp: this.rpgCombat.getBountyBossHp().maxHp,
          planetMonsterActive: !this.inBeachMicroclimate && this.rpgCombat.isPlanetMonsterAlive(),
          planetMonsterHp: this.rpgCombat.getPlanetMonsterHp().hp,
          planetMonsterMaxHp: this.rpgCombat.getPlanetMonsterHp().maxHp,
          planetMonsterAlert:
            !this.inBeachMicroclimate && this.rpgCombat.isPlanetMonsterAlive()
              ? '⚠️ На планете замечен гигантский монстр!'
              : null,
          activeThreatLabel: this.inBeachMicroclimate
            ? null
            : this.rpgCombat.getActiveThreatLabel(),
          nearbySaberName: this.rpgCombat.getNearbySaberName(),
        },
      });
    }

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.rafId = requestAnimationFrame(this.tick);
    }
  };

  private pickAutopilotSite(
    sites: LandingSite[],
    preferredSiteId?: string,
    tx?: number,
    tz?: number,
  ): LandingSite | null {
    if (sites.length === 0) return null;
    if (preferredSiteId) {
      const exact = sites.find((s) => s.id === preferredSiteId);
      if (exact) return exact;
    }
    if (tx !== undefined && tz !== undefined) {
      let best = sites[0];
      let bestDist = Infinity;
      for (let i = 0; i < sites.length; i++) {
        const s = sites[i];
        const sx = s.approachX ?? s.x;
        const sz = s.approachZ ?? s.z;
        const d = Math.hypot(sx - tx, sz - tz);
        if (d < bestDist) {
          bestDist = d;
          best = s;
        }
      }
      return best;
    }
    return sites[0];
  }

  private runRoadCruiseFallback(
    delta: number,
    walkObstacles: BuildingFootprint[],
    meditativePace = false,
  ): void {
    const pos = this.physics.position;
    const cx = Math.round(pos.x / 320);
    const cz = Math.round(pos.z / 320);
    const centerDist = Math.hypot(pos.x - cx * 320, pos.z - cz * 320);
    const arms = getChunkRoadArms(cx, cz, this.world.getWorldSeed());
    const interKey = `${cx},${cz}`;
    if (centerDist < 22 && this.autopilotLastIntersectionKey !== interKey) {
      this.autopilotLastIntersectionKey = interKey;
      const opposite = (this.autopilotDirIndex + 2) % 4;
      const armOk = (idx: number) =>
        idx === 0 ? arms.n : idx === 1 ? arms.e : idx === 2 ? arms.s : arms.w;
      const forwardOk = armOk(this.autopilotDirIndex);
      let turnCount = 0;
      let firstTurnIdx = -1;
      let fallbackOkIdx = 0;
      for (let i = 0; i < 4; i++) {
        if (!armOk(i)) continue;
        fallbackOkIdx = i;
        if (i !== opposite && i !== this.autopilotDirIndex) {
          if (turnCount === 0) firstTurnIdx = i;
          turnCount++;
        }
      }
      if (!forwardOk || (turnCount > 0 && Math.abs(cx * 7 + cz * 13) % 4 === 0)) {
        if (turnCount > 0) {
          const targetPick = Math.abs(cx + cz) % turnCount;
          let seen = 0;
          let chosen = firstTurnIdx;
          for (let i = 0; i < 4; i++) {
            if (armOk(i) && i !== opposite && i !== this.autopilotDirIndex) {
              if (seen === targetPick) {
                chosen = i;
                break;
              }
              seen++;
            }
          }
          this.autopilotDirIndex = chosen;
        } else {
          this.autopilotDirIndex = fallbackOkIdx;
        }
      }
    } else if (centerDist > 42) {
      this.autopilotLastIntersectionKey = '';
    }

    const activeDir = CRUISE_ROAD_DIRS[this.autopilotDirIndex];
    const rx = -activeDir.fz;
    const rz = activeDir.fx;
    const laneRefX = cx * 320 + rx * 8.5;
    const laneRefZ = cz * 320 + rz * 8.5;
    const crossTrackErr = (pos.x - laneRefX) * rx + (pos.z - laneRefZ) * rz;
    const desiredHeading =
      activeDir.heading + THREE.MathUtils.clamp(crossTrackErr * 0.085, -0.45, 0.45);
    let headingErr = desiredHeading - this.physics.heading;
    while (headingErr > Math.PI) headingErr -= Math.PI * 2;
    while (headingErr < -Math.PI) headingErr += Math.PI * 2;

    if (this.autopilotAvoidTimer > 0) {
      this.autopilotAvoidTimer = Math.max(0, this.autopilotAvoidTimer - delta);
    } else if (this.physics.flightState === 'road') {
      const fwdX = -Math.sin(this.physics.heading);
      const fwdZ = -Math.cos(this.physics.heading);
      const rightX = Math.cos(this.physics.heading);
      const rightZ = -Math.sin(this.physics.heading);
      for (let i = 0; i < walkObstacles.length; i++) {
        const b = walkObstacles[i];
        const bdx = b.x - pos.x;
        const bdz = b.z - pos.z;
        const ahead = bdx * fwdX + bdz * fwdZ;
        const lateral = bdx * rightX + bdz * rightZ;
        if (ahead > 0 && ahead < b.halfD + 17 && Math.abs(lateral) < b.halfW + 6.5) {
          this.autopilotAvoidDir = lateral >= 0 ? 1 : -1;
          this.autopilotAvoidTimer = 0.85;
          break;
        }
      }
    }

    const speedNowKmh = Math.abs(this.physics.forwardSpeed) * 3.6;
    const targetLow = meditativePace ? 46 : 62;
    const targetHigh = meditativePace ? 56 : 72;
    this.autopilotInputs.throttle = speedNowKmh < targetLow;
    this.autopilotInputs.brake = speedNowKmh > targetHigh;
    this.autopilotInputs.steerAxis =
      this.autopilotAvoidTimer > 0
        ? this.autopilotAvoidDir * 0.82
        : THREE.MathUtils.clamp(headingErr * 2.0, -1, 1);

    if (this.physics.flightState === 'road') {
      const movedSince = Math.hypot(pos.x - this.autopilotLastPosX, pos.z - this.autopilotLastPosZ);
      if (movedSince < 0.45 && speedNowKmh < 8) {
        this.autopilotStuckTimer += delta;
        if (this.autopilotStuckTimer > 1.5) {
          this.autopilotStuckTimer = 0;
          this.autopilotAvoidDir = this.autopilotAvoidDir >= 0 ? -1 : 1;
          this.autopilotAvoidTimer = 1.1;
          this.autopilotInputs.brake = true;
          this.autopilotInputs.throttle = false;
        }
      } else {
        this.autopilotStuckTimer = 0;
        this.autopilotLastPosX = pos.x;
        this.autopilotLastPosZ = pos.z;
      }
    }

    this.autopilotStatusText = meditativePace
      ? 'Круиз · Медитативная поездка по дорогам'
      : 'Автопилот · Круиз по проспекту';
  }

  private runCruiseAutopilot(
    delta: number,
    activeCfg: PlanetConfig,
    walkObstacles: BuildingFootprint[],
  ): void {
    const inp = this.autopilotInputs;
    const fs = this.physics.flightState;
    const pos = this.physics.position;

    if (fs === 'space') {
      this.cruiseCityPhase += delta * 0.14;
      _apSpaceVec.subVectors(this.nearestPlanet.spacePos, this.physics.spacePos);
      const dist = _apSpaceVec.length();
      if (dist > 4400) {
        const desiredHeading = Math.atan2(-_apSpaceVec.x, -_apSpaceVec.z);
        let headingErr = desiredHeading - this.physics.heading;
        while (headingErr > Math.PI) headingErr -= Math.PI * 2;
        while (headingErr < -Math.PI) headingErr += Math.PI * 2;
        inp.steerAxis = THREE.MathUtils.clamp(headingErr * 1.6, -0.7, 0.7);
      } else {
        inp.steerAxis = Math.sin(this.cruiseCityPhase) * 0.24;
      }
      inp.throttle = this.physics.spaceSpeed < 54;
      inp.brake = this.physics.spaceSpeed > 66;
      this.autopilotStatusText = 'Круиз · Медитативный полёт в космосе';
      return;
    }

    if (fs === 'orbit') {
      inp.throttle = this.physics.spaceSpeed < 28;
      inp.brake = this.physics.spaceSpeed > 36;
      inp.steerAxis = 0.08;
      this.autopilotStatusText = `Круиз · Орбита ${activeCfg.name}`;
      return;
    }

    if (fs === 'descending' || fs === 'entering') {
      this.runRoadCruiseFallback(delta, walkObstacles, true);
      this.autopilotStatusText = 'Круиз · Плавное снижение на дорогу';
      return;
    }

    if (fs === 'ascending' || fs === 'flight') {
      this.cruiseCityPhase += delta * 0.11;
      const speedKmh = Math.abs(this.physics.forwardSpeed) * 3.6;

      // Low hover (< 36m) tracks the planet's road avenues smoothly; higher altitude tours the city skyline
      const lowRoadHover = pos.y < 36;
      if (lowRoadHover) {
        this.runRoadCruiseFallback(delta, walkObstacles, true);
        if (pos.y < 12) {
          inp.climb = true;
        }
        // Climb cleanly over any tall obstruction directly ahead on the avenue
        const fwdX = -Math.sin(this.physics.heading);
        const fwdZ = -Math.cos(this.physics.heading);
        const rightX = Math.cos(this.physics.heading);
        const rightZ = -Math.sin(this.physics.heading);
        for (let i = 0; i < walkObstacles.length; i++) {
          const b = walkObstacles[i];
          const bdx = b.x - pos.x;
          const bdz = b.z - pos.z;
          const ahead = bdx * fwdX + bdz * fwdZ;
          const lateral = bdx * rightX + bdz * rightZ;
          if (ahead > 0 && ahead < b.halfD + 38 && Math.abs(lateral) < b.halfW + 9 && pos.y < b.height + 9) {
            inp.climb = true;
            break;
          }
        }
        inp.throttle = speedKmh < 52;
        inp.brake = speedKmh > 64;
        this.autopilotStatusText = 'Круиз · Парение над дорогами';
        return;
      }

      // City-wide scenic aerial glide over skyscrapers and districts
      const distFromCore = Math.hypot(pos.x, pos.z);
      let steerCmd = Math.sin(this.cruiseCityPhase) * 0.24;
      if (distFromCore > 1250) {
        const desiredHeading = Math.atan2(pos.x, pos.z);
        let headingErr = desiredHeading - this.physics.heading;
        while (headingErr > Math.PI) headingErr -= Math.PI * 2;
        while (headingErr < -Math.PI) headingErr += Math.PI * 2;
        steerCmd = THREE.MathUtils.clamp(headingErr * 1.4, -0.75, 0.75);
      }

      const fwdX = -Math.sin(this.physics.heading);
      const fwdZ = -Math.cos(this.physics.heading);
      const rightX = Math.cos(this.physics.heading);
      const rightZ = -Math.sin(this.physics.heading);
      for (let i = 0; i < walkObstacles.length; i++) {
        const b = walkObstacles[i];
        const bdx = b.x - pos.x;
        const bdz = b.z - pos.z;
        const ahead = bdx * fwdX + bdz * fwdZ;
        const lateral = bdx * rightX + bdz * rightZ;
        if (ahead > 0 && ahead < b.halfD + 52 && Math.abs(lateral) < b.halfW + 12 && pos.y < b.height + 10) {
          inp.climb = true;
          steerCmd = (lateral >= 0 ? 1 : -1) * 0.45;
          break;
        }
      }
      if (!inp.climb && pos.y > 112) {
        inp.descend = true;
      }

      inp.steerAxis = steerCmd;
      inp.throttle = speedKmh < 58;
      inp.brake = speedKmh > 70;
      this.autopilotStatusText = 'Круиз · Парение над городом';
      return;
    }

    // Surface road meditative cruise
    this.runRoadCruiseFallback(delta, walkObstacles, true);
  }

  private updateAutopilot(
    delta: number,
    activeCfg: PlanetConfig,
    walkObstacles: BuildingFootprint[],
  ): void {
    const inp = this.autopilotInputs;
    inp.throttle = false;
    inp.brake = false;
    inp.steerLeft = false;
    inp.steerRight = false;
    inp.steerAxis = 0;
    inp.climb = false;
    inp.descend = false;
    inp.boost = false;

    if (this.autopilotMode === 'cruise') {
      this.runCruiseAutopilot(delta, activeCfg, walkObstacles);
      return;
    }

    const fs = this.physics.flightState;
    const curQId = this.quests.getActiveQuestId();
    if (this.autopilotQuestId && curQId !== this.autopilotQuestId) {
      this.autopilotArrivingStop = true;
    }

    if (this.autopilotArrivingStop) {
      this.autopilotStatusText = 'Прибыли к метке · Остановка';
      if (fs === 'space') {
        if (Math.abs(this.physics.spaceSpeed) > 3) {
          inp.brake = this.physics.spaceSpeed > 0;
          inp.throttle = this.physics.spaceSpeed < 0;
        } else {
          this.physics.spaceSpeed = 0;
          this.physics.forwardSpeed = 0;
          this.autopilotMode = 'off';
          this.autopilotActive = false;
          this.autopilotArrivingStop = false;
          this.autopilotStatusText = null;
          this.customAutopilotTarget = null;
          this.audio.playChime('arrived');
          this.quests.showToast('Автопилот: прибыли к точке назначения', 3.2);
        }
        return;
      }
      if (fs === 'flight' || fs === 'ascending') {
        if (this.physics.forwardSpeed > 2.2) {
          inp.brake = true;
        } else {
          this.physics.forwardSpeed = 0;
          this.autopilotMode = 'off';
          this.autopilotActive = false;
          this.autopilotArrivingStop = false;
          this.autopilotStatusText = null;
          this.customAutopilotTarget = null;
          this.audio.playChime('arrived');
          this.quests.showToast('Автопилот: прибыли к точке и зависли', 3.4);
        }
        return;
      }
      if (fs === 'road') {
        if (this.physics.forwardSpeed > 0.45) {
          inp.brake = true;
        } else {
          const arrivedPoiLabel = this.customAutopilotTarget?.label;
          this.physics.forwardSpeed = 0;
          this.autopilotMode = 'off';
          this.autopilotActive = false;
          this.autopilotArrivingStop = false;
          this.autopilotStatusText = null;
          this.customAutopilotTarget = null;
          this.audio.playChime('arrived');
          this.quests.showToast(
            arrivedPoiLabel
              ? `Автопилот: прибыли к «${arrivedPoiLabel}»!`
              : 'Автопилот: прибыли к метке квеста и остановились',
            3.6,
          );
        }
      }
      return;
    }

    const pos = this.physics.position;
    const customPoi = this.customAutopilotTarget;
    const guidance = customPoi
      ? {
          kind: 'landmark' as const,
          targetPlanet: this.physics.activePlanetId,
          targetX: customPoi.x,
          targetZ: customPoi.z,
          targetName: customPoi.label,
          requiresWalk: true,
        }
      : this.quests.getActiveQuestGuidance(
          this.physics.activePlanetId,
          pos,
          this.world.getLandmarks(),
        );
    if (!guidance) {
      this.runCruiseAutopilot(delta, activeCfg, walkObstacles);
      return;
    }

    let tx = guidance.targetX;
    let tz = guidance.targetZ;
    let targetLabel = guidance.targetName;

    if (!customPoi && guidance.kind === 'road_rings') {
      const gates = this.world.getRoadGates();
      let bestDist = Infinity;
      for (let i = 0; i < gates.length; i++) {
        const g = gates[i];
        if (this.quests.hasPassedRoadGate(g.id)) continue;
        const d = Math.hypot(g.x - pos.x, g.z - pos.z);
        if (d < bestDist) {
          bestDist = d;
          tx = g.x;
          tz = g.z;
          targetLabel = 'Энерго-врата трассы';
        }
      }
    } else if (!customPoi && guidance.kind === 'countryside') {
      const fc = this.world.getNearestFieldCenter(pos.x, pos.z);
      if (fc) {
        tx = fc.x;
        tz = fc.z;
        targetLabel = 'Поля и луга';
      }
    } else if (!customPoi && guidance.kind === 'city_walk' && tx === undefined) {
      const cafe = this.world.getNearestCafe(pos.x, pos.z);
      if (cafe) {
        tx = cafe.landmark.x;
        tz = cafe.landmark.z;
        targetLabel = cafe.landmark.name;
      }
    }

    const needPlanetId = guidance.targetPlanet ?? this.physics.activePlanetId;
    const onTargetPlanet = this.physics.activePlanetId === needPlanetId;
    const targetPlanetCfg = getPlanetConfig(needPlanetId);

    // Phase 1: Interplanetary Transfer (need another planet or currently in deep space / orbit)
    if (!onTargetPlanet || fs === 'space' || fs === 'orbit' || fs === 'launching' || fs === 'launching_orbit') {
      if (!onTargetPlanet) {
        if (fs === 'road' || fs === 'descending') {
          this.autopilotStatusText = `Взлёт к ${targetPlanetCfg.name}`;
          if (this.physics.forwardSpeed < 18) {
            inp.throttle = true;
          } else {
            this.physics.toggleFlight();
          }
          return;
        }
        if (fs === 'ascending' || fs === 'flight') {
          this.autopilotStatusText = `Подъём в космос · курс ${targetPlanetCfg.name}`;
          inp.throttle = true;
          inp.boost = true;
          if (pos.y >= 72) {
            this.physics.launchToSpace();
          }
          return;
        }
        if (fs === 'orbit') {
          this.autopilotStatusText = `Отстыковка от ${activeCfg.name}…`;
          this.physics.launchFromOrbitToSpace();
          return;
        }
        if (fs === 'launching' || fs === 'launching_orbit' || fs === 'entering') {
          this.autopilotStatusText = `Выход на гипертрассу к ${targetPlanetCfg.name}…`;
          inp.throttle = true;
          inp.boost = true;
          return;
        }
      }

      if (fs === 'space') {
        _apSpaceVec.subVectors(targetPlanetCfg.spacePos, this.physics.spacePos);
        const distToPlanet = _apSpaceVec.length();
        const horiz = Math.max(0.001, Math.hypot(_apSpaceVec.x, _apSpaceVec.z));
        const desiredHeading = Math.atan2(-_apSpaceVec.x, -_apSpaceVec.z);
        const desiredPitch = THREE.MathUtils.clamp(
          Math.atan2(_apSpaceVec.y, horiz),
          -1.0,
          1.0,
        );
        let headingErr = desiredHeading - this.physics.heading;
        while (headingErr > Math.PI) headingErr -= Math.PI * 2;
        while (headingErr < -Math.PI) headingErr += Math.PI * 2;
        const pitchErr = desiredPitch - this.physics.spacePitch;

        inp.steerAxis = THREE.MathUtils.clamp(headingErr * 2.35, -1, 1);
        inp.climb = pitchErr > 0.04;
        inp.descend = pitchErr < -0.04;

        const aligned = Math.abs(headingErr) < 0.72 && Math.abs(pitchErr) < 0.72;
        if (aligned || this.physics.spaceSpeed < 10) {
          inp.throttle = true;
          inp.boost = aligned && distToPlanet > targetPlanetCfg.orbitRange * 2.1;
        }

        const kmLeft = Math.max(0, Math.round((distToPlanet - targetPlanetCfg.radius) * 0.12));
        this.autopilotStatusText = `Перелёт к ${targetPlanetCfg.name} · ${kmLeft} км`;

        if (distToPlanet <= targetPlanetCfg.orbitRange * 1.25) {
          const sites = getPlanetLandingSites(targetPlanetCfg.id);
          const prefSiteId =
            'preferredSiteId' in guidance ? guidance.preferredSiteId : undefined;
          const bestSite = this.pickAutopilotSite(sites, prefSiteId, tx, tz);
          this.physics.enterPlanetOrbit(targetPlanetCfg, bestSite?.id ?? null);
          this.quests.onOrbitEntered();
          this.quests.showToast(`Орбита · ${targetPlanetCfg.name} — автопосадка`, 3.0);
        }
        return;
      }

      if (fs === 'orbit') {
        const sites = getPlanetLandingSites(activeCfg.id);
        const prefSiteId =
          'preferredSiteId' in guidance ? guidance.preferredSiteId : undefined;
        const site = this.pickAutopilotSite(sites, prefSiteId, tx, tz);
        if (site) {
          const spawnX = site.approachX ?? site.x;
          const spawnZ = site.approachZ ?? site.z;
          const lookX = site.lookAtX ?? site.x;
          const lookZ = site.lookAtZ ?? site.z;
          this.physics.selectedLandingSiteId = site.id;
          this.physics.descendToSite(spawnX, spawnZ, lookX, lookZ);
          this.quests.onOrbitLandingCompleted(this.physics.activePlanetId, site.name);
          this.autopilotStatusText = `Посадка: ${site.name}`;
          this.quests.showToast(`Автопилот: вход в атмосферу · ${site.name}`, 3.2);
        }
        return;
      }
    }

    // Phase 2: Entering atmosphere from orbit
    if (fs === 'entering') {
      this.autopilotStatusText = `Спуск в атмосферу · ${targetLabel}`;
      if (tx !== undefined && tz !== undefined) {
        const dx = tx - pos.x;
        const dz = tz - pos.z;
        const desiredHeading = Math.atan2(-dx, -dz);
        let headingErr = desiredHeading - this.physics.heading;
        while (headingErr > Math.PI) headingErr -= Math.PI * 2;
        while (headingErr < -Math.PI) headingErr += Math.PI * 2;
        inp.steerAxis = THREE.MathUtils.clamp(headingErr * 1.6, -1, 1);
      }
      inp.throttle = this.physics.forwardSpeed < 28;
      return;
    }

    // Phase 3: Cloud Glide Quest
    if (guidance.kind === 'cloud_glide') {
      if (fs === 'road' || fs === 'descending') {
        if (this.physics.forwardSpeed < 16) {
          inp.throttle = true;
        } else {
          this.physics.toggleFlight();
        }
        this.autopilotStatusText = 'Взлёт в облачный слой…';
        return;
      }
      this.autopilotStatusText = 'Полёт над облаками (квест)';
      inp.throttle = this.physics.forwardSpeed < 44;
      inp.steerAxis = 0.24;
      return;
    }

    // Phase 4: Planet Visit (just land gently on the road and stop)
    if (tx === undefined || tz === undefined) {
      if (fs === 'flight' || fs === 'ascending') {
        this.autopilotStatusText = `Снижение на поверхность ${activeCfg.name}`;
        this.physics.toggleFlight();
        inp.throttle = this.physics.forwardSpeed < 18;
      } else if (fs === 'descending') {
        this.autopilotStatusText = `Мягкая посадка на ${activeCfg.name}`;
        inp.brake = this.physics.forwardSpeed > 18;
      } else {
        this.autopilotArrivingStop = true;
      }
      return;
    }

    // Phase 5: Surface / Low-Altitude Hop to Target (tx, tz)
    const dx = tx - pos.x;
    const dz = tz - pos.z;
    const dist = Math.hypot(dx, dz);
    const desiredHeading = Math.atan2(-dx, -dz);
    let headingErr = desiredHeading - this.physics.heading;
    while (headingErr > Math.PI) headingErr -= Math.PI * 2;
    while (headingErr < -Math.PI) headingErr += Math.PI * 2;

    if (fs === 'road' && dist > 380 && guidance.kind !== 'road_rings') {
      this.autopilotStatusText = `Перелёт по воздуху · ${Math.round(dist)} м`;
      if (this.physics.forwardSpeed < 16) {
        inp.throttle = true;
        inp.steerAxis = THREE.MathUtils.clamp(headingErr * 1.8, -1, 1);
      } else {
        this.physics.toggleFlight();
      }
      return;
    }

    if (fs === 'ascending' || fs === 'flight') {
      this.autopilotStatusText = `Курс в небе: ${targetLabel} · ${Math.round(dist)} м`;
      inp.steerAxis = THREE.MathUtils.clamp(headingErr * 2.0, -1, 1);
      const speedNow = this.physics.forwardSpeed;
      const wantSpeed = dist > 260 ? 78 : 34;
      inp.throttle = speedNow < wantSpeed;
      inp.brake = speedNow > wantSpeed + 12;
      inp.boost = dist > 480 && Math.abs(headingErr) < 0.35;
      if (dist < 165) {
        this.physics.toggleFlight();
      }
      return;
    }

    if (fs === 'descending') {
      this.autopilotStatusText = `Заход на посадку: ${targetLabel} · ${Math.round(dist)} м`;
      inp.steerAxis = THREE.MathUtils.clamp(headingErr * 1.8, -1, 1);
      const wantSpeed = THREE.MathUtils.clamp(dist * 0.3, 8, 28);
      inp.throttle = this.physics.forwardSpeed < wantSpeed;
      inp.brake = this.physics.forwardSpeed > wantSpeed + 6;
      return;
    }

    // On road: Drive toward (tx, tz) with obstacle lookahead & clean stop at marker
    this.autopilotStatusText = `К метке «${targetLabel}» · ${Math.round(dist)} м`;
    if (dist <= 11.5) {
      this.autopilotArrivingStop = true;
      if (guidance.requiresWalk) {
        this.quests.showToast(
          `Автопилот: прибыли к «${targetLabel}» — можно выйти из авто`,
          3.8,
        );
      }
      return;
    }

    // Obstacle avoidance lookahead
    if (this.autopilotAvoidTimer > 0) {
      this.autopilotAvoidTimer = Math.max(0, this.autopilotAvoidTimer - delta);
    } else {
      const fwdX = -Math.sin(this.physics.heading);
      const fwdZ = -Math.cos(this.physics.heading);
      const rightX = Math.cos(this.physics.heading);
      const rightZ = -Math.sin(this.physics.heading);
      for (let i = 0; i < walkObstacles.length; i++) {
        const b = walkObstacles[i];
        const bdx = b.x - pos.x;
        const bdz = b.z - pos.z;
        const ahead = bdx * fwdX + bdz * fwdZ;
        const lateral = bdx * rightX + bdz * rightZ;
        const clearW = b.halfW + 6.5;
        const clearL = b.halfD + 17.5;
        if (ahead > 0 && ahead < clearL && Math.abs(lateral) < clearW) {
          this.autopilotAvoidDir = lateral >= 0 ? 1 : -1;
          this.autopilotAvoidTimer = 0.85;
          break;
        }
      }
    }

    // Stuck recovery: hop cleanly over obstacle if blocked for >1.4s
    const movedSince = Math.hypot(pos.x - this.autopilotLastPosX, pos.z - this.autopilotLastPosZ);
    const speedKmh = Math.abs(this.physics.forwardSpeed) * 3.6;
    if (movedSince < 0.45 && speedKmh < 8 && dist > 20) {
      this.autopilotStuckTimer += delta;
      if (this.autopilotStuckTimer > 1.4) {
        this.autopilotStuckTimer = 0;
        this.physics.forwardSpeed = Math.max(this.physics.forwardSpeed, 17);
        this.physics.toggleFlight();
        return;
      }
    } else {
      this.autopilotStuckTimer = 0;
      this.autopilotLastPosX = pos.x;
      this.autopilotLastPosZ = pos.z;
    }

    let steerCmd = THREE.MathUtils.clamp(headingErr * 2.15, -1, 1);
    if (this.autopilotAvoidTimer > 0) {
      steerCmd = this.autopilotAvoidDir * 0.85;
    }
    inp.steerAxis = steerCmd;

    const targetKmh =
      dist > 140 ? 64 : dist > 60 ? 44 : dist > 26 ? 24 : 13;
    inp.throttle = speedKmh < targetKmh - 1.5;
    inp.brake = speedKmh > targetKmh + 5;
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    clearTimeout(this.timerId);
    this.audio.dispose();

    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    window.removeEventListener('pointercancel', this.handlePointerUp);

    const canvas = this.renderer.domElement;
    canvas.removeEventListener('webglcontextlost', this.handleContextLost);
    canvas.removeEventListener('webglcontextrestored', this.handleContextRestored);
    canvas.removeEventListener('pointerdown', this.handlePointerDown);

    this.postFx.dispose();
    this.cockpit.dispose();
    this.walkerCompanion.dispose();
    this.playerAvatar.dispose();
    this.interior.dispose();
    this.world.dispose();
    this.space.dispose();
    this.sky.dispose();
    if (this.scene.environment) this.scene.environment.dispose();
    this.renderer.dispose();
    if (canvas.parentElement === this.container) {
      this.container.removeChild(canvas);
    }
  }
}

function getSafeSpawnCoords(tx: number, tz: number, obstacles: BuildingFootprint[]): { x: number; z: number } {
  let cx = tx;
  let cz = tz;
  for (let iter = 0; iter < 6; iter++) {
    let collided = false;
    for (let i = 0; i < obstacles.length; i++) {
      const b = obstacles[i];
      if (Math.abs(cx - b.x) < b.halfW + 6.0 && Math.abs(cz - b.z) < b.halfD + 6.0) {
        collided = true;
        const dx = cx - b.x;
        const dz = cz - b.z;
        const len = Math.hypot(dx, dz) || 1;
        cx = b.x + (dx / len) * (b.halfW + 14.0);
        cz = b.z + (dz / len) * (b.halfD + 14.0);
        break;
      }
    }
    if (!collided) break;
  }
  return { x: cx, z: cz };
}

