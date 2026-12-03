import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  createCloudTexture,
  createCoruscantFacadeTextures,
  createFieldGroundTexture,
  createFieldNormalTexture,
  createNeonSignTextures,
  createRoadTextures,
} from './textures';
import type { BuildingFootprint } from './physics';
import type { PlanetConfig } from './planets';
import type { WorldLandmark } from './events';
import type {
  BiomeId,
  CitySpotInfo,
  PlanetId,
  SeasonId,
  SpecialSpotInfo,
  WeatherMode,
  WorldPoiInfo,
} from '../types/simulation';

export const CHUNK_SIZE = 320;
export const WATER_SURFACE_Y = -0.42;
const RIVER_HALF_W = 20;
const LAKE_OUTER_R = 32;
const DEFAULT_GRID_RADIUS = 3; // 7x7 chunks = 2240x2240m continuous network

export interface RooftopClubInfo {
  id: string;
  name: string;
  x: number;
  y: number;
  z: number;
  halfW: number;
  halfD: number;
}

export interface ElevatorTowerInfo {
  id: string;
  name: string;
  aquaparkName: string;
  rooftopName: string;
  x: number;
  z: number;
  club: RooftopClubInfo;
}

export interface WaterSample {
  inWater: boolean;
  waterSurfaceY: number;
  bedY: number;
  depth: number;
  isBeach: boolean;
  waterKind: 'none' | 'beach' | 'ocean' | 'river' | 'lake';
}

interface ActiveLakeBasin {
  x: number;
  z: number;
}

const MAX_TOWER_INSTANCES = 480;
const MAX_ACCENT_INSTANCES = 340;
const MAX_DOME_INSTANCES = 80;
const MAX_LAMP_INSTANCES = 260;
const MAX_SIGN_PER_STYLE = 36;
const MAX_KIOSK_INSTANCES = 28;
const MAX_BENCH_INSTANCES = 140;
const MAX_ELEVATOR_KIOSK_INSTANCES = 8;
const MAX_STAGE_INSTANCES = 14;
const MAX_SCOPE_INSTANCES = 14;
const MAX_CITIZEN_INSTANCES = 64;
const MAX_ROAD_INSTANCES = 440;
const MAX_BRIDGE_INSTANCES = 96;
const MAX_BEACON_INSTANCES = 180;
const MAX_FIELD_INSTANCES = 280;
const MAX_PLAZA_INSTANCES = 280;
const MAX_HILL_INSTANCES = 80;
const MAX_TREE_INSTANCES = 960;
const MAX_POND_INSTANCES = 48;
const MAX_LAKE_BASIN_INSTANCES = 36;
const MAX_SEABED_INSTANCES = 180;
const MAX_WATER_INSTANCES = 220;
const MAX_SAND_INSTANCES = 24;
const MAX_BEACH_SLOPE_INSTANCES = 12;
const MAX_BRIDGE_DECK_INSTANCES = 32;
const MAX_PALM_INSTANCES = 140;
const MAX_UMBRELLA_INSTANCES = 48;
const MAX_LOUNGER_INSTANCES = 64;
const MAX_PIER_INSTANCES = 18;
const MAX_UNDERWATER_PROP_INSTANCES = 240;
const MAX_CAFE_INSTANCES = 24;
const MAX_HOTEL_INSTANCES = 18;
const MAX_CINEMA_INSTANCES = 14;
const MAX_OBS_INSTANCES = 14;
const MAX_HANGAR_INSTANCES = 12;
const MAX_SKYGATE_INSTANCES = 14;
const MAX_ROAD_GATE_INSTANCES = 18;

const FLYING_CAR_COUNT = 220;
const GROUND_CAR_COUNT = 90;
const PEDESTRIAN_COUNT = 150;
const CITY_DRONE_COUNT = 28;
const MAX_BEACH_VISITORS = 48;
const CLOUD_COUNT = 240;
const RAIN_COUNT = 750;
const BUBBLE_COUNT = 240;

const _dummy = new THREE.Object3D();
const _color = new THREE.Color();
const _camRight = new THREE.Vector3();
const _camUp = new THREE.Vector3();
const _camFwd = new THREE.Vector3();
const _sunDirDefault = new THREE.Vector3(0.4, 0.5, -0.7);

export type ChunkZoneType = 'city' | 'park' | 'fields' | 'viaduct' | 'beach' | 'ocean';

export function getRiverCenterX(z: number): number {
  return 232 + Math.sin(z * 0.0044) * 24 + Math.cos(z * 0.0021) * 12;
}

export function computeBeachSlopeY(worldX: number): number {
  if (worldX <= 608) return -0.12;
  if (worldX >= 784) return -22.0;
  const u = (worldX - 608) / (784 - 608);
  if (u < 0.22) {
    const k = u / 0.22;
    return -0.12 - k * k * 1.48;
  }
  const k2 = (u - 0.22) / 0.78;
  const s2 = k2 * k2 * (3 - 2 * k2);
  return -1.6 - s2 * 20.4;
}

export function computeLakeBedY(dx: number, dz: number): number {
  const r = Math.hypot(dx, dz / 0.85);
  if (r >= LAKE_OUTER_R) return -0.12;
  if (r <= 14) return -10.5;
  const u = (LAKE_OUTER_R - r) / (LAKE_OUTER_R - 14);
  const s = u * u * (3 - 2 * u);
  return -0.12 - s * 10.38;
}

interface BiomePreset {
  label: string;
  parkLabel: string;
  fieldsLabel: string;
  openLabel: string;
  facadeTints: [string, string, string];
  facadeEmissiveTint: string;
  trimColor: string;
  plazaColor: string;
  fieldColor: string;
  hillColor: string;
  pondColor: string;
  trunkColor: string;
  foliagePalette: [string, string, string, string];
  roadColor: string;
  roadEmissiveTint: string;
  lampColor: string;
  beaconColors: [string, string];
  openThreshold: number;
  heightScale: number;
  domeChance: number;
  showSigns: boolean;
  carCount: number;
  pedCount: number;
  precipColor: string;
  precipLength: number;
  precipSpeedScale: number;
  precipDrift: number;
  cloudTint: string;
  cloudDensity: number;
}

const BIOMES: Record<BiomeId, BiomePreset> = {
  coruscant: {
    label: 'Корускант · Центральные шпили',
    parkLabel: 'Корускант · Парковый проспект',
    fieldsLabel: 'Корускант · Зелёные поля и рощи',
    openLabel: 'Открытый горизонт · Небесный виадук',
    facadeTints: ['#ffffff', '#e2e8f0', '#cbd5e1'],
    facadeEmissiveTint: '#ffffff',
    trimColor: '#242c3a',
    plazaColor: '#10151f',
    fieldColor: '#6f9646',
    hillColor: '#4c6d33',
    pondColor: '#1d4d6b',
    trunkColor: '#5c4632',
    foliagePalette: ['#3f7a2a', '#5ea136', '#c98a2c', '#d4a638'],
    roadColor: '#ffffff',
    roadEmissiveTint: '#ffffff',
    lampColor: '#ffe4b5',
    beaconColors: ['#38bdf8', '#f59e0b'],
    openThreshold: 0.42,
    heightScale: 1.0,
    domeChance: 0.35,
    showSigns: true,
    carCount: 220,
    pedCount: 140,
    precipColor: '#bfe3ff',
    precipLength: 1.45,
    precipSpeedScale: 1.0,
    precipDrift: 0,
    cloudTint: '#ffffff',
    cloudDensity: 1.0,
  },
  earth: {
    label: 'Москва · Красная площадь и проспекты',
    parkLabel: 'Земля · Парковый район и дом Сербоса',
    fieldsLabel: 'Земля · Поля и край купола',
    openLabel: 'Земля · Загородное шоссе',
    facadeTints: ['#f1f5f9', '#e2e8f0', '#ede9fe'],
    facadeEmissiveTint: '#fde68a',
    trimColor: '#475569',
    plazaColor: '#334155',
    fieldColor: '#5d8a3e',
    hillColor: '#476e2e',
    pondColor: '#2563eb',
    trunkColor: '#5c4033',
    foliagePalette: ['#3b7d2c', '#529b38', '#65a30d', '#ca8a04'],
    roadColor: '#475569',
    roadEmissiveTint: '#fde68a',
    lampColor: '#fef3c7',
    beaconColors: ['#ef4444', '#fbbf24'],
    openThreshold: 0.34,
    heightScale: 0.85,
    domeChance: 0.25,
    showSigns: false,
    carCount: 0,
    pedCount: 150,
    precipColor: '#bae6fd',
    precipLength: 1.35,
    precipSpeedScale: 0.95,
    precipDrift: 0.5,
    cloudTint: '#ffffff',
    cloudDensity: 0.88,
  },
  kryos: {
    label: 'Неон-Криос · Ледяные шпили',
    parkLabel: 'Неон-Криос · Хвойная аллея',
    fieldsLabel: 'Неон-Криос · Заснеженные равнины',
    openLabel: 'Ледяной простор · Аврора-виадук',
    facadeTints: ['#bae6fd', '#e0f2fe', '#7dd3fc'],
    facadeEmissiveTint: '#7dd3fc',
    trimColor: '#64748b',
    plazaColor: '#1e3a5f',
    fieldColor: '#cfe8ff',
    hillColor: '#9bc4e8',
    pondColor: '#387ca8',
    trunkColor: '#475569',
    foliagePalette: ['#94d2f2', '#cfefff', '#5aa4cf', '#7dd3fc'],
    roadColor: '#cfe8ff',
    roadEmissiveTint: '#38bdf8',
    lampColor: '#bae6fd',
    beaconColors: ['#38bdf8', '#c084fc'],
    openThreshold: 0.15,
    heightScale: 1.15,
    domeChance: 0.65,
    showSigns: true,
    carCount: 110,
    pedCount: 70,
    precipColor: '#f0f9ff',
    precipLength: 0.28,
    precipSpeedScale: 0.24,
    precipDrift: 3.5,
    cloudTint: '#e0f2fe',
    cloudDensity: 1.0,
  },
  solaris: {
    label: 'Соларис-Дюн · Солнечные монолиты',
    parkLabel: 'Соларис-Дюн · Оазис-бульвар',
    fieldsLabel: 'Соларис-Дюн · Золотые дюны и саванна',
    openLabel: 'Песчаная долина · Солнечный мост',
    facadeTints: ['#d97706', '#b45309', '#9a3412'],
    facadeEmissiveTint: '#fde047',
    trimColor: '#78350f',
    plazaColor: '#451a03',
    fieldColor: '#d4944a',
    hillColor: '#b36b2c',
    pondColor: '#226f73',
    trunkColor: '#6b4226',
    foliagePalette: ['#859e33', '#b88c28', '#5f8a3e', '#d67e22'],
    roadColor: '#f6d5a8',
    roadEmissiveTint: '#fb923c',
    lampColor: '#fef08a',
    beaconColors: ['#fde047', '#fb923c'],
    openThreshold: -0.25,
    heightScale: 0.85,
    domeChance: 0.45,
    showSigns: false,
    carCount: 55,
    pedCount: 30,
    precipColor: '#fed7aa',
    precipLength: 0.22,
    precipSpeedScale: 0.16,
    precipDrift: 7.5,
    cloudTint: '#ffedd5',
    cloudDensity: 0.62,
  },
  verdant: {
    label: 'Вердана-IX · Изумрудные террасы',
    parkLabel: 'Вердана-IX · Био-бульвар',
    fieldsLabel: 'Вердана-IX · Цветущие луга и леса',
    openLabel: 'Био-долина · Парящие сады',
    facadeTints: ['#10b981', '#059669', '#047857'],
    facadeEmissiveTint: '#6ee7b7',
    trimColor: '#115e59',
    plazaColor: '#064e3b',
    fieldColor: '#4da866',
    hillColor: '#2d7a49',
    pondColor: '#1b8a78',
    trunkColor: '#42362a',
    foliagePalette: ['#10b981', '#34d399', '#6ee7b7', '#84cc16'],
    roadColor: '#bbf7d0',
    roadEmissiveTint: '#34d399',
    lampColor: '#a7f3d0',
    beaconColors: ['#34d399', '#fef08a'],
    openThreshold: -0.05,
    heightScale: 0.78,
    domeChance: 0.75,
    showSigns: false,
    carCount: 75,
    pedCount: 50,
    precipColor: '#a7f3d0',
    precipLength: 0.18,
    precipSpeedScale: 0.11,
    precipDrift: 4.5,
    cloudTint: '#d1fae5',
    cloudDensity: 0.85,
  },
  amethyst: {
    label: 'Аметист · Кварцевые кварталы',
    parkLabel: 'Аметист · Сиреневый сквер',
    fieldsLabel: 'Аметист · Лиловые долины',
    openLabel: 'Кристальный мост · Звёздный простор',
    facadeTints: ['#e9d5ff', '#d8b4fe', '#c084fc'],
    facadeEmissiveTint: '#f0abfc',
    trimColor: '#4c1d95',
    plazaColor: '#2e1065',
    fieldColor: '#7e5ba6',
    hillColor: '#5b3c88',
    pondColor: '#4338ca',
    trunkColor: '#3f2e4d',
    foliagePalette: ['#e879f9', '#c084fc', '#f472b6', '#a78bfa'],
    roadColor: '#f3e8ff',
    roadEmissiveTint: '#e879f9',
    lampColor: '#f5d0fe',
    beaconColors: ['#e879f9', '#38bdf8'],
    openThreshold: 0.08,
    heightScale: 0.95,
    domeChance: 0.6,
    showSigns: true,
    carCount: 95,
    pedCount: 65,
    precipColor: '#f5d0fe',
    precipLength: 0.22,
    precipSpeedScale: 0.14,
    precipDrift: 4.0,
    cloudTint: '#fae8ff',
    cloudDensity: 0.9,
  },
  crimson: {
    label: 'Кримсон · Закатные террасы',
    parkLabel: 'Кримсон · Янтарная набережная',
    fieldsLabel: 'Кримсон · Багровые луга и скалы',
    openLabel: 'Красная долина · Небесный тракт',
    facadeTints: ['#fecdd3', '#fda4af', '#fb7185'],
    facadeEmissiveTint: '#fdba74',
    trimColor: '#4c0519',
    plazaColor: '#2a0812',
    fieldColor: '#9c4c47',
    hillColor: '#75302d',
    pondColor: '#7c2d12',
    trunkColor: '#4a251d',
    foliagePalette: ['#fb7185', '#f97316', '#f59e0b', '#e11d48'],
    roadColor: '#ffe4e6',
    roadEmissiveTint: '#fb7185',
    lampColor: '#fed7aa',
    beaconColors: ['#fb7185', '#fbbf24'],
    openThreshold: -0.1,
    heightScale: 0.9,
    domeChance: 0.5,
    showSigns: false,
    carCount: 80,
    pedCount: 45,
    precipColor: '#fecdd3',
    precipLength: 0.2,
    precipSpeedScale: 0.16,
    precipDrift: 6.0,
    cloudTint: '#ffe4e6',
    cloudDensity: 0.78,
  },
};

function hash2(ix: number, iz: number, salt = 0): number {
  let n = ix * 374761393 + iz * 668265263 + salt * 1442695041;
  n = (n ^ (n >> 13)) * 1274126177;
  return ((n ^ (n >> 16)) >>> 0) / 4294967295;
}

export function getChunkRoadArms(
  cx: number,
  cz: number,
  worldSeed: number,
): { n: boolean; s: boolean; e: boolean; w: boolean } {
  const zone = getChunkZone(cx, cz, 0.42, worldSeed);
  if (zone === 'ocean') {
    return { n: false, s: false, e: false, w: false };
  }
  if (zone === 'beach') {
    return { n: false, s: false, e: false, w: cz === 0 };
  }

  // Trans-planetary continuous arterial highways along every even coordinate line
  const isHighwayX = (x: number) => Math.abs(x) % 2 === 0;
  const isHighwayZ = (z: number) => Math.abs(z) % 2 === 0;

  const hasEast = (x: number, z: number) => {
    // Do not route east into ocean except main highway onto beach boardwalk at cz=0
    if (x === 2 && Math.abs(z) <= 3) return false;
    if (x >= 3 && Math.abs(z) <= 3) return false;
    if (x === 1 && Math.abs(z) <= 1 && z !== 0) return false;
    // East-West trans-planetary highway along all even Z rows
    if (isHighwayZ(z)) return true;
    // Radial feeder connectors to nearby landmarks & hubs
    return (x === 0 && z === 0) || (x === -1 && z === 0) || hash2(x, z, worldSeed + 701) > 0.18;
  };

  const hasSouth = (x: number, z: number) => {
    if (x === 2 && Math.abs(z) <= 1) return false;
    if (x >= 3 && Math.abs(z) <= 3) return false;
    // North-South trans-planetary highway along all even X columns
    if (isHighwayX(x)) return true;
    // Radial feeder connectors
    return (x === 0 && z === 0) || (x === 0 && z === -1) || hash2(x, z, worldSeed + 702) > 0.18;
  };

  let e = hasEast(cx, cz);
  let w = hasEast(cx - 1, cz);
  let s = hasSouth(cx, cz);
  let n = hasSouth(cx, cz - 1);

  // Guarantee continuous ring-avenue bypasses around Moscow Red Square (0,0) and Reptiloid Plaza (0,-4)
  if ((cx === 0 && (cz === 1 || cz === -1 || cz === -3 || cz === -5))) {
    e = true;
    w = true;
  }
  if ((cx === 1 || cx === -1) && (cz === 0 || cz === -4)) {
    n = true;
    s = true;
  }

  // Guarantee that every road segment leads somewhere without dead-ends:
  // if a road enters a chunk, it continues through or connects to an artery
  const count = (n ? 1 : 0) + (s ? 1 : 0) + (e ? 1 : 0) + (w ? 1 : 0);
  if (count < 2 && cx < 2) {
    if (isHighwayX(cx)) {
      n = true;
      s = true;
    } else if (isHighwayZ(cz)) {
      e = true;
      w = true;
    } else {
      if (cx > 0) w = true; else e = true;
      if (cz > 0) n = true; else s = true;
    }
  }

  return { n, s, e, w };
}

export function getChunkZone(
  cx: number,
  cz: number,
  openThreshold = 0.42,
  worldSeed = 101,
): ChunkZoneType {
  // Coastal Beach & Open Ocean along the eastern coastline
  if (cx === 2 && Math.abs(cz) <= 1) return 'beach';
  if (cx >= 3 && Math.abs(cz) <= 3) return 'ocean';

  // Starting hub guarantees quick sightseeing across downtown, parkway, and countryside fields
  if (cx === 0 && cz === 0) return 'city';
  if (worldSeed === 777) {
    // Flat Earth: Moscow center + avenues, Dom Serbosa (-1, 1), Ice Dome Edge (0, -3), Reptiloid City (0, -4)
    if (cx === -1 && cz === 1) return 'park';
    if (cx === 0 && cz === -3) return 'fields';
    if (cx === 0 && cz === -4) return 'city';
    if (cx === 0 && cz === -1) return 'park';
    if ((cx === 1 && cz === -1) || (cx === -1 && cz === -1)) return 'fields';
    if (Math.abs(cx) <= 1 && Math.abs(cz) <= 1) return 'city';
  }
  if (Math.abs(cx) <= 1 && Math.abs(cz) <= 1 && worldSeed === 101) {
    if (cx === 0 && cz === -1) return 'park';
    if ((cx === 1 && cz === -1) || (cx === -1 && cz === -1)) return 'fields';
    if (cx === 1 && cz === 0) return 'park';
    if (cx === 1 && cz === 1) return 'viaduct';
    return 'city';
  }

  const pOff = (worldSeed % 97) * 0.17;
  const wave =
    Math.sin(cx * 0.34 + 0.4 + pOff) +
    Math.cos(cz * 0.32 - 0.25 - pOff * 0.7) +
    0.35 * Math.sin((cx + cz) * 0.22 + pOff * 0.5);

  if (wave > openThreshold + 0.55) {
    return hash2(cx, cz, worldSeed + 19) > 0.42 ? 'fields' : 'viaduct';
  }
  if (wave > openThreshold) {
    return 'fields';
  }
  if (wave > openThreshold - 0.48) {
    return 'park';
  }
  return 'city';
}

export function isOpenSpaceChunk(cx: number, cz: number, openThreshold = 0.42, worldSeed = 101): boolean {
  const z = getChunkZone(cx, cz, openThreshold, worldSeed);
  return z === 'fields' || z === 'viaduct' || z === 'beach' || z === 'ocean';
}

export function chunkHasFullPlaza(_cx: number, _cz: number, _openThreshold = 0.42, _worldSeed = 101): boolean {
  return true;
}

interface FlyingCar {
  x: number;
  y: number;
  z: number;
  dirX: number;
  dirZ: number;
  speed: number;
  bobPhase: number;
  laneMag?: number;
  avoidOffset?: number;
  lastInterX?: number;
  lastInterZ?: number;
}

interface CityCitizen {
  mode: 'sit' | 'musician' | 'stroll';
  x: number;
  y: number;
  z: number;
  yaw: number;
  phase: number;
  scale: number;
  color: string;
}

interface CityDrone {
  x: number;
  y: number;
  z: number;
  dirX: number;
  dirZ: number;
  speed: number;
  phase: number;
}

interface Pedestrian {
  x: number;
  y: number;
  z: number;
  dirX: number;
  dirZ: number;
  speed: number;
  phase: number;
  scale: number;
  knocked: boolean;
  vx: number;
  vy: number;
  vz: number;
  rotX: number;
  rotZ: number;
  spinX: number;
  spinZ: number;
  knockedTimer: number;
}

interface BeachVisitor {
  mode: 'lounger' | 'shore' | 'swim';
  baseX: number;
  baseY: number;
  baseZ: number;
  yaw: number;
  speed: number;
  phase: number;
  loopRx: number;
  loopRz: number;
  scale: number;
}

interface CloudPuff {
  ox: number;
  oy: number;
  oz: number;
  scaleX: number;
  scaleY: number;
  rot: number;
  cosRot: number;
  sinRot: number;
  layer: number;
}

function buildFlyingCarGeometry(): THREE.BufferGeometry {
  const hull = new THREE.BoxGeometry(2.1, 0.72, 5.2);
  hull.translate(0, 0, 0);

  const canopy = new THREE.BoxGeometry(1.45, 0.48, 2.3);
  canopy.translate(0, 0.52, 0.15);

  const leftWing = new THREE.BoxGeometry(0.85, 0.24, 3.1);
  leftWing.translate(-1.32, -0.05, 0.35);

  const rightWing = new THREE.BoxGeometry(0.85, 0.24, 3.1);
  rightWing.translate(1.32, -0.05, 0.35);

  const merged = mergeGeometries([hull, canopy, leftWing, rightWing]);
  hull.dispose();
  canopy.dispose();
  leftWing.dispose();
  rightWing.dispose();
  return merged;
}

function buildGroundCarGeometry(): THREE.BufferGeometry {
  const body = new THREE.BoxGeometry(1.9, 0.64, 4.3);
  body.translate(0, 0.55, 0);

  const cabin = new THREE.BoxGeometry(1.62, 0.52, 2.15);
  cabin.translate(0, 1.08, 0.1);

  const wheelGeo = new THREE.CylinderGeometry(0.34, 0.34, 0.26, 10);
  wheelGeo.rotateZ(Math.PI / 2);

  const w1 = wheelGeo.clone().translate(-0.92, 0.34, -1.32);
  const w2 = wheelGeo.clone().translate(0.92, 0.34, -1.32);
  const w3 = wheelGeo.clone().translate(-0.92, 0.34, 1.32);
  const w4 = wheelGeo.clone().translate(0.92, 0.34, 1.32);
  wheelGeo.dispose();

  const merged = mergeGeometries([body, cabin, w1, w2, w3, w4]);
  body.dispose();
  cabin.dispose();
  w1.dispose();
  w2.dispose();
  w3.dispose();
  w4.dispose();
  return merged;
}

function buildPedestrianGeometry(): THREE.BufferGeometry {
  const body = new THREE.CylinderGeometry(0.24, 0.32, 1.28, 6);
  body.translate(0, 0.64, 0);

  const head = new THREE.SphereGeometry(0.2, 6, 6);
  head.translate(0, 1.46, 0);

  const merged = mergeGeometries([body, head]);
  body.dispose();
  head.dispose();
  return merged;
}

function buildTreeCanopyGeometry(): THREE.BufferGeometry {
  const lower = new THREE.ConeGeometry(2.8, 4.4, 7);
  lower.translate(0, 5.2, 0);
  const mid = new THREE.ConeGeometry(2.2, 3.8, 7);
  mid.translate(0, 7.6, 0);
  const top = new THREE.ConeGeometry(1.45, 3.3, 7);
  top.translate(0, 9.8, 0);
  const merged = mergeGeometries([lower, mid, top]);
  lower.dispose();
  mid.dispose();
  top.dispose();
  return merged ?? new THREE.ConeGeometry(2.6, 6.5, 7);
}

function buildBeachSlopeGeometry(): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(192, CHUNK_SIZE, 36, 4);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const worldX = 704 + pos.getX(i);
    pos.setY(i, computeBeachSlopeY(worldX));
  }
  geo.computeVertexNormals();
  return geo;
}

function buildLakeBasinGeometry(): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(160, 160, 32, 32);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const grassC = new THREE.Color('#ffffff');
  const shoreC = new THREE.Color('#d6b984');
  const bedC = new THREE.Color('#8c7a56');
  const tmpC = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vz = pos.getZ(i);
    const y = computeLakeBedY(vx, vz);
    pos.setY(i, y);
    if (y >= -0.22) {
      tmpC.copy(grassC);
    } else if (y >= -2.5) {
      tmpC.copy(grassC).lerp(shoreC, THREE.MathUtils.clamp((-0.22 - y) / 1.4, 0, 1));
    } else {
      tmpC.copy(shoreC).lerp(bedC, THREE.MathUtils.clamp((-2.5 - y) / 6.0, 0, 1));
    }
    colors[i * 3] = tmpC.r;
    colors[i * 3 + 1] = tmpC.g;
    colors[i * 3 + 2] = tmpC.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

function buildPalmTrunkGeometry(): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.45, 2.2, 0.1),
    new THREE.Vector3(1.1, 4.6, 0.25),
    new THREE.Vector3(1.55, 6.8, 0.2),
  ]);
  const geo = new THREE.TubeGeometry(curve, 10, 0.26, 7, false);
  return geo;
}

function buildPalmFrondGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const frondCount = 7;
  for (let i = 0; i < frondCount; i++) {
    const ang = (i / frondCount) * Math.PI * 2;
    const frond = new THREE.BoxGeometry(0.58, 0.08, 3.2);
    frond.translate(0, 0, 1.55);
    frond.rotateX(0.38);
    frond.rotateY(ang);
    frond.translate(1.55, 6.8, 0.2);
    parts.push(frond);
  }
  const merged = mergeGeometries(parts);
  for (const p of parts) p.dispose();
  return merged ?? new THREE.SphereGeometry(2.2, 8, 6);
}

function buildBridgeDeckGeometry(): THREE.BufferGeometry {
  const deck = new THREE.BoxGeometry(50, 0.45, 36);
  deck.translate(0, -0.22, 0);
  const railN = new THREE.BoxGeometry(50, 0.9, 0.35);
  railN.translate(0, 0.45, -17.6);
  const railS = new THREE.BoxGeometry(50, 0.9, 0.35);
  railS.translate(0, 0.45, 17.6);
  const archLeft = new THREE.BoxGeometry(2.2, 8.8, 36.2);
  archLeft.translate(-23.8, -4.4, 0);
  const archRight = new THREE.BoxGeometry(2.2, 8.8, 36.2);
  archRight.translate(23.8, -4.4, 0);
  const merged = mergeGeometries([deck, railN, railS, archLeft, archRight]);
  deck.dispose();
  railN.dispose();
  railS.dispose();
  archLeft.dispose();
  archRight.dispose();
  return merged ?? new THREE.BoxGeometry(50, 0.5, 36);
}

function buildUnderwaterPropGeometry(): THREE.BufferGeometry {
  const rawRock = new THREE.DodecahedronGeometry(1.15, 0);
  rawRock.scale(1.15, 0.72, 0.95);
  rawRock.translate(0, 0.45, 0);
  const rawSpire1 = new THREE.ConeGeometry(0.32, 2.2, 6);
  rawSpire1.rotateZ(0.18);
  rawSpire1.translate(0.55, 1.1, 0.2);
  const rawSpire2 = new THREE.ConeGeometry(0.24, 1.7, 6);
  rawSpire2.rotateZ(-0.22);
  rawSpire2.translate(-0.5, 0.85, -0.25);

  const rock = rawRock.index ? rawRock.toNonIndexed() : rawRock;
  const spire1 = rawSpire1.index ? rawSpire1.toNonIndexed() : rawSpire1;
  const spire2 = rawSpire2.index ? rawSpire2.toNonIndexed() : rawSpire2;
  const merged = mergeGeometries([rock, spire1, spire2]);

  if (rock !== rawRock) rock.dispose();
  if (spire1 !== rawSpire1) spire1.dispose();
  if (spire2 !== rawSpire2) spire2.dispose();
  rawRock.dispose();
  rawSpire1.dispose();
  rawSpire2.dispose();
  return merged ?? new THREE.DodecahedronGeometry(1, 0);
}

interface HangarZone {
  id: string;
  name: string;
  x: number;
  z: number;
  halfW: number;
  halfD: number;
  roofY: number;
}

interface SkyGateAnchor {
  id: string;
  name: string;
  x: number;
  y: number;
  z: number;
  radius: number;
}

interface RoadGateAnchor {
  id: string;
  name: string;
  x: number;
  y: number;
  z: number;
  radius: number;
}

export class CoruscantWorld {
  public readonly group = new THREE.Group();

  private planetId: PlanetId = 'coruscant';
  private biomeId: BiomeId = 'coruscant';
  private season: SeasonId = 'summer';
  private planetName = 'Корускант';
  private worldSeed = 101;
  private facadeMaterials: THREE.MeshStandardMaterial[] = [];
  private trimMaterial: THREE.MeshStandardMaterial;
  private plazaMaterial: THREE.MeshStandardMaterial;
  private fieldMaterial: THREE.MeshStandardMaterial;
  private lakeBasinMaterial: THREE.MeshStandardMaterial;
  private hillMaterial: THREE.MeshStandardMaterial;
  private pondMaterial: THREE.MeshStandardMaterial;
  private waterMaterial: THREE.MeshStandardMaterial;
  private sandMaterial: THREE.MeshStandardMaterial;
  private seabedMaterial: THREE.MeshStandardMaterial;
  private trunkMaterial: THREE.MeshStandardMaterial;
  private canopyMaterial: THREE.MeshStandardMaterial;
  private roadMaterial: THREE.MeshStandardMaterial;
  private beaconMaterial: THREE.MeshBasicMaterial;
  private lampGlowMaterial: THREE.MeshBasicMaterial;
  private signMaterials: THREE.MeshBasicMaterial[] = [];
  private abyssFloor: THREE.Mesh;

  private towerMeshes: THREE.InstancedMesh[] = [];
  private trimMesh: THREE.InstancedMesh;
  private domeMesh: THREE.InstancedMesh;
  private plazaMesh: THREE.InstancedMesh;
  private fieldMesh: THREE.InstancedMesh;
  private lakeBasinMesh: THREE.InstancedMesh;
  private hillMesh: THREE.InstancedMesh;
  private pondMesh: THREE.InstancedMesh;
  private waterMesh: THREE.InstancedMesh;
  private sandMesh: THREE.InstancedMesh;
  private beachSlopeMesh: THREE.InstancedMesh;
  private seabedMesh: THREE.InstancedMesh;
  private bridgeDeckMesh: THREE.InstancedMesh;
  private palmTrunkMesh: THREE.InstancedMesh;
  private palmFrondMesh: THREE.InstancedMesh;
  private umbrellaPoleMesh: THREE.InstancedMesh;
  private umbrellaTopMesh: THREE.InstancedMesh;
  private loungerMesh: THREE.InstancedMesh;
  private pierMesh: THREE.InstancedMesh;
  private underwaterPropMesh: THREE.InstancedMesh;
  private treeTrunkMesh: THREE.InstancedMesh;
  private treeCanopyMesh: THREE.InstancedMesh;
  private roadMesh: THREE.InstancedMesh;
  private bridgeMesh: THREE.InstancedMesh;
  private beaconMesh: THREE.InstancedMesh;
  private lampPoleMesh: THREE.InstancedMesh;
  private lampGlowMesh: THREE.InstancedMesh;
  private cafeBodyMesh: THREE.InstancedMesh;
  private cafeAwningMesh: THREE.InstancedMesh;
  private cafeGlowMesh: THREE.InstancedMesh;
  private hotelBodyMesh: THREE.InstancedMesh;
  private hotelCanopyMesh: THREE.InstancedMesh;
  private hotelGlowMesh: THREE.InstancedMesh;
  private cinemaBodyMesh: THREE.InstancedMesh;
  private cinemaMarqueeMesh: THREE.InstancedMesh;
  private cinemaGlowMesh: THREE.InstancedMesh;
  private obsBaseMesh: THREE.InstancedMesh;
  private obsDomeMesh: THREE.InstancedMesh;
  private obsRingMesh: THREE.InstancedMesh;
  private hangarWallMesh: THREE.InstancedMesh;
  private hangarRoofMesh: THREE.InstancedMesh;
  private hangarGlowMesh: THREE.InstancedMesh;
  private skyGateMesh: THREE.InstancedMesh;
  private roadGateMesh: THREE.InstancedMesh;
  private signMeshes: THREE.InstancedMesh[] = [];
  private kioskBodyMesh!: THREE.InstancedMesh;
  private kioskAwningMesh!: THREE.InstancedMesh;
  private kioskScreenMesh!: THREE.InstancedMesh;
  private benchMesh!: THREE.InstancedMesh;
  private elevatorFrameMesh!: THREE.InstancedMesh;
  private elevatorGlowMesh!: THREE.InstancedMesh;
  private stageMesh!: THREE.InstancedMesh;
  private streetScopeMesh!: THREE.InstancedMesh;
  private citizenBodyMesh!: THREE.InstancedMesh;
  private citizenHeadMesh!: THREE.InstancedMesh;
  private cityCitizens: CityCitizen[] = [];
  private cityDroneMesh!: THREE.InstancedMesh;
  private cityDrones: CityDrone[] = [];

  private flyingCarMesh: THREE.InstancedMesh;
  private flyingCarGlowMesh: THREE.InstancedMesh;
  private flyingCars: FlyingCar[] = [];

  private groundCarMesh: THREE.InstancedMesh;
  private groundCarGlowMesh: THREE.InstancedMesh;
  private groundCars: FlyingCar[] = [];

  private moscowGroup = new THREE.Group();
  private serbosGroup = new THREE.Group();
  private domeEdgeGroup = new THREE.Group();
  private reptiloidGroup = new THREE.Group();
  private reptiloidBeaconRing: THREE.Mesh | null = null;

  private pedestrianMesh: THREE.InstancedMesh;
  private pedestrians: Pedestrian[] = [];
  private beachVisitorBodyMesh: THREE.InstancedMesh;
  private beachVisitorHeadMesh: THREE.InstancedMesh;
  private beachVisitors: BeachVisitor[] = [];

  private cloudMesh: THREE.InstancedMesh;
  private cloudMaterial: THREE.ShaderMaterial;
  private cloudPuffs: CloudPuff[] = [];
  private readonly sharedWaterUniforms = {
    uTime: { value: 0 },
    uSkyHorizon: { value: new THREE.Color('#131b30') },
  };
  private readonly roadShaderUniforms = {
    uTime: { value: 0 },
    uWetness: { value: 0 },
  };
  private roadWetness = 0;

  private rainLines: THREE.LineSegments;
  private rainMaterial: THREE.LineBasicMaterial;
  private rainPositions: Float32Array;
  private rainOffsets: Float32Array;

  private bubblePoints: THREE.Points;
  private bubbleMaterial: THREE.PointsMaterial;
  private bubblePositions: Float32Array;
  private bubbleOffsets: Float32Array;

  private activeBuildings: BuildingFootprint[] = [];
  private activeLakes: ActiveLakeBasin[] = [];
  private landmarks: WorldLandmark[] = [];
  private specialSpots: SpecialSpotInfo[] = [];
  private citySpots: CitySpotInfo[] = [];
  private hangars: HangarZone[] = [];
  private skyGates: SkyGateAnchor[] = [];
  private roadGates: RoadGateAnchor[] = [];
  private rooftopClubs: RooftopClubInfo[] = [];
  private elevatorTowers: ElevatorTowerInfo[] = [];
  private rooftopPoolGroups: {
    group: THREE.Group;
    waterMat: THREE.MeshStandardMaterial;
  }[] = [];
  private gridRadius = DEFAULT_GRID_RADIUS;
  private trafficScale = 1;
  private fxScale = 1;
  private lastChunkX = Number.NaN;
  private lastChunkZ = Number.NaN;
  private disposables: { dispose: () => void }[] = [];

  constructor(
    scene: THREE.Scene,
    maxAnisotropy: number,
    lowTierProfile = false,
    touchProfile = false,
  ) {
    this.gridRadius = lowTierProfile ? 2 : DEFAULT_GRID_RADIUS;
    this.trafficScale = lowTierProfile ? 0.5 : touchProfile ? 0.72 : 1.0;
    this.fxScale = lowTierProfile ? 0.55 : touchProfile ? 0.75 : 1.0;
    scene.add(this.group);

    // 1. Tower Facades (3 styles)
    const facadeSets = createCoruscantFacadeTextures(maxAnisotropy);
    const towerBoxGeo = new THREE.BoxGeometry(1, 1, 1);
    this.disposables.push(towerBoxGeo);

    for (let i = 0; i < facadeSets.length; i++) {
      const set = facadeSets[i];
      set.map.repeat.set(2, 5);
      set.emissiveMap.repeat.set(2, 5);
      set.normalMap.repeat.set(2, 5);
      const mat = new THREE.MeshStandardMaterial({
        map: set.map,
        emissiveMap: set.emissiveMap,
        normalMap: set.normalMap,
        normalScale: new THREE.Vector2(0.75, 0.75),
        emissive: new THREE.Color(0xffffff),
        emissiveIntensity: 0.9,
        roughness: 0.4 + i * 0.1,
        metalness: 0.56 - i * 0.08,
      });
      this.facadeMaterials.push(mat);

      const imesh = new THREE.InstancedMesh(towerBoxGeo, mat, MAX_TOWER_INSTANCES);
      imesh.castShadow = false;
      imesh.receiveShadow = false;
      imesh.frustumCulled = false;
      this.group.add(imesh);
      this.towerMeshes.push(imesh);

      this.disposables.push(set.map, set.emissiveMap, set.normalMap, mat);
    }

    // 2. Architectural Metallic Trims, Spires, Domes & Skybridges
    this.trimMaterial = new THREE.MeshStandardMaterial({
      color: 0x242c3a,
      roughness: 0.3,
      metalness: 0.84,
    });
    this.trimMesh = new THREE.InstancedMesh(towerBoxGeo, this.trimMaterial, MAX_ACCENT_INSTANCES);
    this.trimMesh.receiveShadow = false;
    this.trimMesh.frustumCulled = false;
    this.group.add(this.trimMesh);

    const domeGeo = new THREE.SphereGeometry(1, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55);
    this.domeMesh = new THREE.InstancedMesh(domeGeo, this.trimMaterial, MAX_DOME_INSTANCES);
    this.domeMesh.frustumCulled = false;
    this.group.add(this.domeMesh);

    this.bridgeMesh = new THREE.InstancedMesh(towerBoxGeo, this.trimMaterial, MAX_BRIDGE_INSTANCES);
    this.bridgeMesh.frustumCulled = false;
    this.group.add(this.bridgeMesh);

    this.plazaMaterial = new THREE.MeshStandardMaterial({
      color: 0x10151f,
      roughness: 0.65,
      metalness: 0.45,
    });
    this.plazaMesh = new THREE.InstancedMesh(towerBoxGeo, this.plazaMaterial, MAX_PLAZA_INSTANCES);
    this.plazaMesh.receiveShadow = !lowTierProfile;
    this.plazaMesh.frustumCulled = false;
    this.group.add(this.plazaMesh);
    this.disposables.push(this.trimMaterial, domeGeo, this.plazaMaterial);

    // 2b. Countryside Fields, Rolling Hills, Ponds & Trees
    const fieldTex = createFieldGroundTexture(maxAnisotropy);
    const fieldNormalTex = createFieldNormalTexture(maxAnisotropy);
    this.fieldMaterial = new THREE.MeshStandardMaterial({
      map: fieldTex,
      normalMap: fieldNormalTex,
      normalScale: new THREE.Vector2(0.75, 0.75),
      color: 0x678d42,
      roughness: 0.96,
      metalness: 0.02,
      envMapIntensity: 0.35,
    });
    this.fieldMesh = new THREE.InstancedMesh(towerBoxGeo, this.fieldMaterial, MAX_FIELD_INSTANCES);
    this.fieldMesh.receiveShadow = false;
    this.fieldMesh.frustumCulled = false;
    this.group.add(this.fieldMesh);

    const lakeBasinGeo = buildLakeBasinGeometry();
    this.lakeBasinMaterial = new THREE.MeshStandardMaterial({
      map: fieldTex,
      normalMap: fieldNormalTex,
      normalScale: new THREE.Vector2(0.75, 0.75),
      color: 0x678d42,
      vertexColors: true,
      roughness: 0.94,
      metalness: 0.02,
      envMapIntensity: 0.35,
    });
    this.lakeBasinMesh = new THREE.InstancedMesh(
      lakeBasinGeo,
      this.lakeBasinMaterial,
      MAX_LAKE_BASIN_INSTANCES,
    );
    this.lakeBasinMesh.frustumCulled = false;
    this.group.add(this.lakeBasinMesh);

    const hillGeo = new THREE.DodecahedronGeometry(1, 1);
    this.hillMaterial = new THREE.MeshStandardMaterial({
      color: 0x4c6d33,
      roughness: 0.9,
      metalness: 0.03,
      envMapIntensity: 0.35,
    });
    this.hillMesh = new THREE.InstancedMesh(hillGeo, this.hillMaterial, MAX_HILL_INSTANCES);
    this.hillMesh.receiveShadow = false;
    this.hillMesh.frustumCulled = false;
    this.group.add(this.hillMesh);

    const pondGeo = new THREE.CircleGeometry(1, 24);
    pondGeo.rotateX(-Math.PI / 2);
    this.pondMaterial = new THREE.MeshStandardMaterial({
      color: 0x0ea5e9,
      emissive: 0x0369a1,
      emissiveIntensity: 0.2,
      roughness: 0.1,
      metalness: 0.55,
      transparent: true,
      opacity: 0.74,
      side: THREE.DoubleSide,
      depthWrite: false,
      envMapIntensity: 1.0,
    });
    this.attachAnimatedWaterShader(this.pondMaterial, 'pond_water_v2');
    this.pondMesh = new THREE.InstancedMesh(pondGeo, this.pondMaterial, MAX_POND_INSTANCES);
    this.pondMesh.frustumCulled = false;
    this.pondMesh.renderOrder = 1;
    this.group.add(this.pondMesh);

    // 2c. Ocean, River, Beach Sand, Seabed, Bridges & Beach Resort Props
    const waterPlaneGeo = new THREE.PlaneGeometry(1, 1);
    waterPlaneGeo.rotateX(-Math.PI / 2);
    this.waterMaterial = new THREE.MeshStandardMaterial({
      color: 0x0ea5e9,
      emissive: 0x0284c7,
      emissiveIntensity: 0.24,
      roughness: 0.08,
      metalness: 0.48,
      transparent: true,
      opacity: 0.74,
      side: THREE.DoubleSide,
      depthWrite: false,
      envMapIntensity: 1.15,
    });
    this.attachAnimatedWaterShader(this.waterMaterial, 'world_water_v2');
    this.waterMesh = new THREE.InstancedMesh(waterPlaneGeo, this.waterMaterial, MAX_WATER_INSTANCES);
    this.waterMesh.frustumCulled = false;
    this.waterMesh.renderOrder = 1;
    this.group.add(this.waterMesh);

    this.sandMaterial = new THREE.MeshStandardMaterial({
      color: 0xe6cb8f,
      roughness: 0.92,
      metalness: 0.03,
      envMapIntensity: 0.4,
    });
    this.sandMesh = new THREE.InstancedMesh(towerBoxGeo, this.sandMaterial, MAX_SAND_INSTANCES);
    this.sandMesh.frustumCulled = false;
    this.group.add(this.sandMesh);

    const beachSlopeGeo = buildBeachSlopeGeometry();
    this.beachSlopeMesh = new THREE.InstancedMesh(
      beachSlopeGeo,
      this.sandMaterial,
      MAX_BEACH_SLOPE_INSTANCES,
    );
    this.beachSlopeMesh.frustumCulled = false;
    this.group.add(this.beachSlopeMesh);

    this.seabedMaterial = new THREE.MeshStandardMaterial({
      color: 0xb9a273,
      roughness: 0.95,
      metalness: 0.02,
      envMapIntensity: 0.28,
    });
    this.seabedMesh = new THREE.InstancedMesh(
      towerBoxGeo,
      this.seabedMaterial,
      MAX_SEABED_INSTANCES,
    );
    this.seabedMesh.frustumCulled = false;
    this.group.add(this.seabedMesh);

    const bridgeDeckGeo = buildBridgeDeckGeometry();
    this.bridgeDeckMesh = new THREE.InstancedMesh(
      bridgeDeckGeo,
      this.trimMaterial,
      MAX_BRIDGE_DECK_INSTANCES,
    );
    this.bridgeDeckMesh.frustumCulled = false;
    this.group.add(this.bridgeDeckMesh);

    this.trunkMaterial = new THREE.MeshStandardMaterial({
      color: 0x5c4632,
      roughness: 0.92,
      metalness: 0.04,
    });

    const palmTrunkGeo = buildPalmTrunkGeometry();
    this.palmTrunkMesh = new THREE.InstancedMesh(
      palmTrunkGeo,
      this.trunkMaterial,
      MAX_PALM_INSTANCES,
    );
    this.palmTrunkMesh.frustumCulled = false;
    this.group.add(this.palmTrunkMesh);

    const palmFrondGeo = buildPalmFrondGeometry();
    const palmFrondMat = new THREE.MeshStandardMaterial({
      color: 0x16a34a,
      roughness: 0.72,
      metalness: 0.05,
    });
    this.palmFrondMesh = new THREE.InstancedMesh(
      palmFrondGeo,
      palmFrondMat,
      MAX_PALM_INSTANCES,
    );
    this.palmFrondMesh.frustumCulled = false;
    this.group.add(this.palmFrondMesh);

    const umbPoleGeo = new THREE.CylinderGeometry(0.07, 0.09, 2.7, 6);
    umbPoleGeo.translate(0, 1.35, 0);
    const umbPoleMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.35, metalness: 0.5 });
    this.umbrellaPoleMesh = new THREE.InstancedMesh(umbPoleGeo, umbPoleMat, MAX_UMBRELLA_INSTANCES);
    this.umbrellaPoleMesh.frustumCulled = false;
    this.group.add(this.umbrellaPoleMesh);

    const umbTopGeo = new THREE.ConeGeometry(2.25, 0.9, 8);
    umbTopGeo.translate(0, 2.75, 0);
    const umbTopMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.65, metalness: 0.05 });
    this.umbrellaTopMesh = new THREE.InstancedMesh(umbTopGeo, umbTopMat, MAX_UMBRELLA_INSTANCES);
    this.umbrellaTopMesh.frustumCulled = false;
    this.group.add(this.umbrellaTopMesh);

    const loungerGeo = new THREE.BoxGeometry(1.05, 0.34, 2.35);
    const loungerMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.65, metalness: 0.08 });
    this.loungerMesh = new THREE.InstancedMesh(loungerGeo, loungerMat, MAX_LOUNGER_INSTANCES);
    this.loungerMesh.frustumCulled = false;
    this.group.add(this.loungerMesh);

    const pierGeo = new THREE.BoxGeometry(44, 0.45, 5.2);
    const pierMat = new THREE.MeshStandardMaterial({ color: 0x7c4a26, roughness: 0.85, metalness: 0.05 });
    this.pierMesh = new THREE.InstancedMesh(pierGeo, pierMat, MAX_PIER_INSTANCES);
    this.pierMesh.frustumCulled = false;
    this.group.add(this.pierMesh);

    const uwPropGeo = buildUnderwaterPropGeometry();
    const uwPropMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.78, metalness: 0.08 });
    this.underwaterPropMesh = new THREE.InstancedMesh(
      uwPropGeo,
      uwPropMat,
      MAX_UNDERWATER_PROP_INSTANCES,
    );
    this.underwaterPropMesh.frustumCulled = false;
    this.group.add(this.underwaterPropMesh);

    const trunkGeo = new THREE.CylinderGeometry(0.24, 0.44, 3.8, 6);
    trunkGeo.translate(0, 1.9, 0);
    this.treeTrunkMesh = new THREE.InstancedMesh(trunkGeo, this.trunkMaterial, MAX_TREE_INSTANCES);
    this.treeTrunkMesh.frustumCulled = false;
    this.group.add(this.treeTrunkMesh);

    const canopyGeo = buildTreeCanopyGeometry();
    this.canopyMaterial = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.84,
      metalness: 0.04,
    });
    this.treeCanopyMesh = new THREE.InstancedMesh(canopyGeo, this.canopyMaterial, MAX_TREE_INSTANCES);
    this.treeCanopyMesh.frustumCulled = false;
    this.group.add(this.treeCanopyMesh);

    this.disposables.push(
      fieldTex,
      fieldNormalTex,
      this.fieldMaterial,
      lakeBasinGeo,
      this.lakeBasinMaterial,
      hillGeo,
      this.hillMaterial,
      pondGeo,
      this.pondMaterial,
      waterPlaneGeo,
      this.waterMaterial,
      this.sandMaterial,
      beachSlopeGeo,
      this.seabedMaterial,
      bridgeDeckGeo,
      palmTrunkGeo,
      palmFrondGeo,
      palmFrondMat,
      umbPoleGeo,
      umbPoleMat,
      umbTopGeo,
      umbTopMat,
      loungerGeo,
      loungerMat,
      pierGeo,
      pierMat,
      uwPropGeo,
      uwPropMat,
      trunkGeo,
      this.trunkMaterial,
      canopyGeo,
      this.canopyMaterial,
    );

    // 3. Futuristic Skyway Boulevards
    const roadTex = createRoadTextures(maxAnisotropy);
    roadTex.map.repeat.set(1, 8);
    roadTex.emissiveMap.repeat.set(1, 8);
    roadTex.roughnessMap.repeat.set(1, 8);
    roadTex.normalMap.repeat.set(1, 8);

    this.roadMaterial = new THREE.MeshStandardMaterial({
      map: roadTex.map,
      emissiveMap: roadTex.emissiveMap,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 0.65,
      roughnessMap: roadTex.roughnessMap,
      normalMap: roadTex.normalMap,
      normalScale: new THREE.Vector2(0.7, 0.7),
      roughness: 0.65,
      metalness: 0.28,
      envMapIntensity: 0.95,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    this.attachWetRoadShader(this.roadMaterial);
    const roadGeo = new THREE.BoxGeometry(1, 1, 1);
    this.roadMesh = new THREE.InstancedMesh(roadGeo, this.roadMaterial, MAX_ROAD_INSTANCES);
    this.roadMesh.receiveShadow = true;
    this.roadMesh.frustumCulled = false;
    this.group.add(this.roadMesh);
    this.disposables.push(
      roadTex.map,
      roadTex.emissiveMap,
      roadTex.roughnessMap,
      roadTex.normalMap,
      this.roadMaterial,
      roadGeo,
    );

    // 4. Boulevard Streetlight Pylons & Lamps
    const poleGeo = new THREE.BoxGeometry(0.35, 6.2, 0.35);
    this.lampPoleMesh = new THREE.InstancedMesh(poleGeo, this.trimMaterial, MAX_LAMP_INSTANCES);
    this.lampPoleMesh.frustumCulled = false;
    this.group.add(this.lampPoleMesh);

    const lampGeo = new THREE.BoxGeometry(1.1, 0.24, 0.45);
    this.lampGlowMaterial = new THREE.MeshBasicMaterial({ color: 0xffe4b5, toneMapped: false });
    this.lampGlowMesh = new THREE.InstancedMesh(lampGeo, this.lampGlowMaterial, MAX_LAMP_INSTANCES);
    this.lampGlowMesh.frustumCulled = false;
    this.group.add(this.lampGlowMesh);
    this.disposables.push(poleGeo, lampGeo, this.lampGlowMaterial);

    // 5. Holographic Neon & Conspiracy Signs (8 styles, 1 draw call each)
    const signTextures = createNeonSignTextures(maxAnisotropy);
    const signGeo = new THREE.PlaneGeometry(16, 8);
    this.disposables.push(signGeo);

    for (let i = 0; i < signTextures.length; i++) {
      const mat = new THREE.MeshBasicMaterial({
        map: signTextures[i],
        side: THREE.DoubleSide,
        toneMapped: false,
      });
      this.signMaterials.push(mat);
      const imesh = new THREE.InstancedMesh(signGeo, mat, MAX_SIGN_PER_STYLE);
      imesh.frustumCulled = false;
      this.group.add(imesh);
      this.signMeshes.push(imesh);
      this.disposables.push(signTextures[i], mat);
    }

    // 5b. Street-Level City Life Props: Kiosks, Conspiracy Terminals, Sidewalk Benches & Drones
    const kioskBodyGeo = new THREE.BoxGeometry(2.6, 2.55, 2.1);
    const kioskBodyMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.45,
      metalness: 0.45,
    });
    this.kioskBodyMesh = new THREE.InstancedMesh(kioskBodyGeo, kioskBodyMat, MAX_KIOSK_INSTANCES);
    this.kioskBodyMesh.frustumCulled = false;
    this.group.add(this.kioskBodyMesh);

    const kioskAwningGeo = new THREE.BoxGeometry(3.15, 0.24, 2.55);
    const kioskAwningMat = new THREE.MeshStandardMaterial({
      color: 0x0ea5e9,
      emissive: 0x0284c7,
      emissiveIntensity: 0.35,
      roughness: 0.35,
    });
    this.kioskAwningMesh = new THREE.InstancedMesh(kioskAwningGeo, kioskAwningMat, MAX_KIOSK_INSTANCES);
    this.kioskAwningMesh.frustumCulled = false;
    this.group.add(this.kioskAwningMesh);

    const kioskScreenGeo = new THREE.BoxGeometry(0.14, 1.15, 1.55);
    const kioskScreenMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
    this.kioskScreenMesh = new THREE.InstancedMesh(kioskScreenGeo, kioskScreenMat, MAX_KIOSK_INSTANCES);
    this.kioskScreenMesh.frustumCulled = false;
    this.group.add(this.kioskScreenMesh);

    const benchGeo = new THREE.BoxGeometry(0.7, 0.48, 2.1);
    const benchMat = new THREE.MeshStandardMaterial({
      color: 0x78350f,
      roughness: 0.72,
      metalness: 0.15,
    });
    this.benchMesh = new THREE.InstancedMesh(benchGeo, benchMat, MAX_BENCH_INSTANCES);
    this.benchMesh.frustumCulled = false;
    this.group.add(this.benchMesh);

    const droneGeo = new THREE.OctahedronGeometry(0.36, 0);
    const droneMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 1.25,
      roughness: 0.25,
      metalness: 0.75,
    });
    this.cityDroneMesh = new THREE.InstancedMesh(droneGeo, droneMat, CITY_DRONE_COUNT);
    this.cityDroneMesh.frustumCulled = false;
    this.group.add(this.cityDroneMesh);

    for (let i = 0; i < CITY_DRONE_COUNT; i++) {
      const alongZ = i % 2 === 0;
      const side = i % 4 < 2 ? 1 : -1;
      const roadLine = ((Math.floor(i / 4) % 3) - 1) * CHUNK_SIZE;
      const sidewalkOffset = side * 20.5;
      const dir = i % 2 === 0 ? 1 : -1;
      this.cityDrones.push({
        x: alongZ ? roadLine + sidewalkOffset : ((i * 79) % 520) - 260,
        y: 3.6 + (i % 4) * 0.75,
        z: alongZ ? ((i * 83) % 520) - 260 : roadLine + sidewalkOffset,
        dirX: alongZ ? 0 : dir,
        dirZ: alongZ ? dir : 0,
        speed: 4.5 + (i % 5) * 0.8,
        phase: i * 0.9,
      });
    }

    // 5c. Elevator Lobbies (Ground-floor portals into Aquapark & Rooftop), Street Stages, Telescopes & Living Citizens
    const elevFrameGeo = new THREE.BoxGeometry(3.4, 3.8, 3.2);
    const elevFrameMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.3,
      metalness: 0.75,
    });
    this.elevatorFrameMesh = new THREE.InstancedMesh(elevFrameGeo, elevFrameMat, MAX_ELEVATOR_KIOSK_INSTANCES);
    this.elevatorFrameMesh.frustumCulled = false;
    this.group.add(this.elevatorFrameMesh);

    const elevGlowGeo = new THREE.BoxGeometry(0.35, 3.0, 2.2);
    const elevGlowMat = new THREE.MeshBasicMaterial({ color: 0x22d3ee, toneMapped: false });
    this.elevatorGlowMesh = new THREE.InstancedMesh(elevGlowGeo, elevGlowMat, MAX_ELEVATOR_KIOSK_INSTANCES);
    this.elevatorGlowMesh.frustumCulled = false;
    this.group.add(this.elevatorGlowMesh);

    const stageGeo = new THREE.CylinderGeometry(2.1, 2.35, 0.34, 16);
    const stageMat = new THREE.MeshStandardMaterial({
      color: 0x312e81,
      emissive: 0x6366f1,
      emissiveIntensity: 0.35,
      roughness: 0.4,
      metalness: 0.45,
    });
    this.stageMesh = new THREE.InstancedMesh(stageGeo, stageMat, MAX_STAGE_INSTANCES);
    this.stageMesh.frustumCulled = false;
    this.group.add(this.stageMesh);

    const scopeGeo = new THREE.CylinderGeometry(0.14, 0.22, 1.35, 8);
    const scopeMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.3,
      roughness: 0.28,
      metalness: 0.8,
    });
    this.streetScopeMesh = new THREE.InstancedMesh(scopeGeo, scopeMat, MAX_SCOPE_INSTANCES);
    this.streetScopeMesh.frustumCulled = false;
    this.group.add(this.streetScopeMesh);

    const citBodyGeo = new THREE.CapsuleGeometry(0.19, 0.78, 5, 8);
    const citBodyMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.72, metalness: 0.08 });
    this.citizenBodyMesh = new THREE.InstancedMesh(citBodyGeo, citBodyMat, MAX_CITIZEN_INSTANCES);
    this.citizenBodyMesh.frustumCulled = false;
    this.group.add(this.citizenBodyMesh);

    const citHeadGeo = new THREE.SphereGeometry(0.155, 8, 8);
    const citHeadMat = new THREE.MeshStandardMaterial({ color: 0xe8be9e, roughness: 0.58, metalness: 0.02 });
    this.citizenHeadMesh = new THREE.InstancedMesh(citHeadGeo, citHeadMat, MAX_CITIZEN_INSTANCES);
    this.citizenHeadMesh.frustumCulled = false;
    this.group.add(this.citizenHeadMesh);

    this.disposables.push(
      kioskBodyGeo,
      kioskBodyMat,
      kioskAwningGeo,
      kioskAwningMat,
      kioskScreenGeo,
      kioskScreenMat,
      benchGeo,
      benchMat,
      droneGeo,
      droneMat,
      elevFrameGeo,
      elevFrameMat,
      elevGlowGeo,
      elevGlowMat,
      stageGeo,
      stageMat,
      scopeGeo,
      scopeMat,
      citBodyGeo,
      citBodyMat,
      citHeadGeo,
      citHeadMat,
    );

    // 6. Rooftop Aviation Beacons
    const beaconGeo = new THREE.SphereGeometry(1, 8, 8);
    this.beaconMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.beaconMesh = new THREE.InstancedMesh(beaconGeo, this.beaconMaterial, MAX_BEACON_INSTANCES);
    this.beaconMesh.frustumCulled = false;
    this.group.add(this.beaconMesh);
    this.disposables.push(beaconGeo, this.beaconMaterial);

    // 6b. Cozy Roadside Aero-Café Pavilions (3 instanced draw calls)
    const cafeBodyGeo = new THREE.BoxGeometry(8.5, 4.2, 12.5);
    const cafeBodyMat = new THREE.MeshStandardMaterial({
      color: 0x182232,
      roughness: 0.48,
      metalness: 0.35,
    });
    this.cafeBodyMesh = new THREE.InstancedMesh(cafeBodyGeo, cafeBodyMat, MAX_CAFE_INSTANCES);
    this.cafeBodyMesh.frustumCulled = false;
    this.group.add(this.cafeBodyMesh);

    const cafeAwningGeo = new THREE.BoxGeometry(10.8, 0.35, 13.8);
    const cafeAwningMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xd97706,
      emissiveIntensity: 0.45,
      roughness: 0.35,
      metalness: 0.2,
    });
    this.cafeAwningMesh = new THREE.InstancedMesh(cafeAwningGeo, cafeAwningMat, MAX_CAFE_INSTANCES);
    this.cafeAwningMesh.frustumCulled = false;
    this.group.add(this.cafeAwningMesh);

    const cafeGlowGeo = new THREE.BoxGeometry(0.4, 2.8, 10.6);
    const cafeGlowMat = new THREE.MeshBasicMaterial({
      color: 0xfde68a,
      toneMapped: false,
    });
    this.cafeGlowMesh = new THREE.InstancedMesh(cafeGlowGeo, cafeGlowMat, MAX_CAFE_INSTANCES);
    this.cafeGlowMesh.frustumCulled = false;
    this.group.add(this.cafeGlowMesh);

    this.disposables.push(
      cafeBodyGeo,
      cafeBodyMat,
      cafeAwningGeo,
      cafeAwningMat,
      cafeGlowGeo,
      cafeGlowMat,
    );

    // 6c. Boutique Sky-Hotel Buildings with Glowing Canopy Entrance (3 instanced draw calls)
    const hotelBodyGeo = new THREE.BoxGeometry(14.5, 22.0, 16.0);
    const hotelBodyMat = new THREE.MeshStandardMaterial({
      color: 0x1a2030,
      roughness: 0.4,
      metalness: 0.45,
    });
    this.hotelBodyMesh = new THREE.InstancedMesh(hotelBodyGeo, hotelBodyMat, MAX_HOTEL_INSTANCES);
    this.hotelBodyMesh.frustumCulled = false;
    this.group.add(this.hotelBodyMesh);

    const hotelCanopyGeo = new THREE.BoxGeometry(4.6, 0.4, 9.2);
    const hotelCanopyMat = new THREE.MeshStandardMaterial({
      color: 0xc084fc,
      emissive: 0xa855f7,
      emissiveIntensity: 0.5,
      roughness: 0.3,
      metalness: 0.3,
    });
    this.hotelCanopyMesh = new THREE.InstancedMesh(hotelCanopyGeo, hotelCanopyMat, MAX_HOTEL_INSTANCES);
    this.hotelCanopyMesh.frustumCulled = false;
    this.group.add(this.hotelCanopyMesh);

    const hotelGlowGeo = new THREE.BoxGeometry(0.5, 16.5, 12.2);
    const hotelGlowMat = new THREE.MeshBasicMaterial({
      color: 0xe9d5ff,
      toneMapped: false,
    });
    this.hotelGlowMesh = new THREE.InstancedMesh(hotelGlowGeo, hotelGlowMat, MAX_HOTEL_INSTANCES);
    this.hotelGlowMesh.frustumCulled = false;
    this.group.add(this.hotelGlowMesh);

    this.disposables.push(
      hotelBodyGeo,
      hotelBodyMat,
      hotelCanopyGeo,
      hotelCanopyMat,
      hotelGlowGeo,
      hotelGlowMat,
    );

    // 6c-2. Neon 3D Cinema & IMAX Marquee Buildings (3 instanced draw calls)
    const cinemaBodyGeo = new THREE.BoxGeometry(17.5, 13.5, 19.0);
    const cinemaBodyMat = new THREE.MeshStandardMaterial({
      color: 0x1e132b,
      roughness: 0.42,
      metalness: 0.42,
    });
    this.cinemaBodyMesh = new THREE.InstancedMesh(cinemaBodyGeo, cinemaBodyMat, MAX_CINEMA_INSTANCES);
    this.cinemaBodyMesh.frustumCulled = false;
    this.group.add(this.cinemaBodyMesh);

    const cinemaMarqueeGeo = new THREE.BoxGeometry(5.6, 1.4, 14.2);
    const cinemaMarqueeMat = new THREE.MeshStandardMaterial({
      color: 0xdb2777,
      emissive: 0xbe185d,
      emissiveIntensity: 0.72,
      roughness: 0.28,
      metalness: 0.35,
    });
    this.cinemaMarqueeMesh = new THREE.InstancedMesh(cinemaMarqueeGeo, cinemaMarqueeMat, MAX_CINEMA_INSTANCES);
    this.cinemaMarqueeMesh.frustumCulled = false;
    this.group.add(this.cinemaMarqueeMesh);

    const cinemaGlowGeo = new THREE.BoxGeometry(0.45, 7.6, 14.8);
    const cinemaGlowMat = new THREE.MeshBasicMaterial({
      color: 0xf472b6,
      toneMapped: false,
    });
    this.cinemaGlowMesh = new THREE.InstancedMesh(cinemaGlowGeo, cinemaGlowMat, MAX_CINEMA_INSTANCES);
    this.cinemaGlowMesh.frustumCulled = false;
    this.group.add(this.cinemaGlowMesh);

    this.disposables.push(
      cinemaBodyGeo,
      cinemaBodyMat,
      cinemaMarqueeGeo,
      cinemaMarqueeMat,
      cinemaGlowGeo,
      cinemaGlowMat,
    );

    // 6d. Walk-In Observatory Planetarium Domes (3 instanced draw calls)
    const obsBaseGeo = new THREE.CylinderGeometry(7.2, 7.6, 3.2, 16);
    const obsBaseMat = new THREE.MeshStandardMaterial({
      color: 0x162033,
      roughness: 0.42,
      metalness: 0.48,
    });
    this.obsBaseMesh = new THREE.InstancedMesh(obsBaseGeo, obsBaseMat, MAX_OBS_INSTANCES);
    this.obsBaseMesh.frustumCulled = false;
    this.group.add(this.obsBaseMesh);

    const obsDomeGeo = new THREE.SphereGeometry(6.8, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.52);
    const obsDomeMat = new THREE.MeshStandardMaterial({
      color: 0x7dd3fc,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.35,
      roughness: 0.14,
      metalness: 0.65,
    });
    this.obsDomeMesh = new THREE.InstancedMesh(obsDomeGeo, obsDomeMat, MAX_OBS_INSTANCES);
    this.obsDomeMesh.frustumCulled = false;
    this.group.add(this.obsDomeMesh);

    const obsRingGeo = new THREE.TorusGeometry(7.5, 0.28, 6, 24);
    obsRingGeo.rotateX(Math.PI / 2);
    const obsRingMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, toneMapped: false });
    this.obsRingMesh = new THREE.InstancedMesh(obsRingGeo, obsRingMat, MAX_OBS_INSTANCES);
    this.obsRingMesh.frustumCulled = false;
    this.group.add(this.obsRingMesh);

    this.disposables.push(obsBaseGeo, obsBaseMat, obsDomeGeo, obsDomeMat, obsRingGeo, obsRingMat);

    // 6e. Open Hollow Drive-In & Fly-In Aero-Hangars (3 instanced draw calls)
    const hangarWallGeo = new THREE.BoxGeometry(2.8, 16.5, 48);
    const hangarMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.38,
      metalness: 0.65,
    });
    this.hangarWallMesh = new THREE.InstancedMesh(hangarWallGeo, hangarMat, MAX_HANGAR_INSTANCES * 2);
    this.hangarWallMesh.frustumCulled = false;
    this.group.add(this.hangarWallMesh);

    const hangarRoofGeo = new THREE.BoxGeometry(31.8, 1.8, 48);
    this.hangarRoofMesh = new THREE.InstancedMesh(hangarRoofGeo, hangarMat, MAX_HANGAR_INSTANCES);
    this.hangarRoofMesh.frustumCulled = false;
    this.group.add(this.hangarRoofMesh);

    const hangarGlowGeo = new THREE.BoxGeometry(0.45, 0.35, 46.0);
    const hangarGlowMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, toneMapped: false });
    this.hangarGlowMesh = new THREE.InstancedMesh(hangarGlowGeo, hangarGlowMat, MAX_HANGAR_INSTANCES * 4);
    this.hangarGlowMesh.frustumCulled = false;
    this.group.add(this.hangarGlowMesh);

    // 6f. Cloud-Layer Fly-Through Sky-Gates (1 draw call)
    const skyGateGeo = new THREE.TorusGeometry(18, 1.15, 8, 28);
    const skyGateMat = new THREE.MeshBasicMaterial({ color: 0xfde047, toneMapped: false });
    this.skyGateMesh = new THREE.InstancedMesh(skyGateGeo, skyGateMat, MAX_SKYGATE_INSTANCES);
    this.skyGateMesh.frustumCulled = false;
    this.group.add(this.skyGateMesh);

    // 6g. Street-Level Drive-Through Energy Gates (refill boost & award credits)
    const roadGateGeo = new THREE.TorusGeometry(4.4, 0.24, 8, 22);
    const roadGateMat = new THREE.MeshBasicMaterial({ color: 0x34d399, toneMapped: false });
    this.roadGateMesh = new THREE.InstancedMesh(roadGateGeo, roadGateMat, MAX_ROAD_GATE_INSTANCES);
    this.roadGateMesh.frustumCulled = false;
    this.group.add(this.roadGateMesh);

    this.disposables.push(
      hangarWallGeo,
      hangarMat,
      hangarRoofGeo,
      hangarGlowGeo,
      hangarGlowMat,
      skyGateGeo,
      skyGateMat,
      roadGateGeo,
      roadGateMat,
    );

    // 7. Planetary Horizon Surface (16km seamless planetary disc extending to the horizon)
    const abyssGeo = new THREE.CircleGeometry(16000, 32);
    abyssGeo.rotateX(-Math.PI / 2);
    const abyssMat = new THREE.MeshStandardMaterial({
      color: 0x10151f,
      roughness: 0.85,
      metalness: 0.15,
    });
    this.abyssFloor = new THREE.Mesh(abyssGeo, abyssMat);
    this.abyssFloor.position.y = -32.0;
    this.abyssFloor.receiveShadow = !lowTierProfile;
    this.group.add(this.abyssFloor);
    this.disposables.push(abyssGeo, abyssMat);

    // 8. Detailed 3D Flying Cars (Airspeeders + Glowing Engine Thrusters)
    const speederGeo = buildFlyingCarGeometry();
    const speederHullMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.28,
      metalness: 0.78,
    });
    this.flyingCarMesh = new THREE.InstancedMesh(speederGeo, speederHullMat, FLYING_CAR_COUNT);
    this.flyingCarMesh.frustumCulled = false;
    this.group.add(this.flyingCarMesh);

    const thrusterGeo = new THREE.BoxGeometry(1.5, 0.22, 0.35);
    const thrusterMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
    this.flyingCarGlowMesh = new THREE.InstancedMesh(thrusterGeo, thrusterMat, FLYING_CAR_COUNT);
    this.flyingCarGlowMesh.frustumCulled = false;
    this.group.add(this.flyingCarGlowMesh);
    this.disposables.push(speederGeo, speederHullMat, thrusterGeo, thrusterMat);

    const hullColors = ['#334155', '#475569', '#1e293b', '#7c2d12', '#1e3a5f', '#4c1d95'];
    const laneAltitudes = [22, 30, 42, 62, 88, 108, 124];
    const skyCorridors = [-640, -320, 0, -320];
    for (let i = 0; i < FLYING_CAR_COUNT; i++) {
      const axisZ = i % 2 === 0;
      const sign = i % 4 < 2 ? 1 : -1;
      const corridorBase = skyCorridors[Math.floor(i / 4) % skyCorridors.length];
      const laneSide = (sign > 0 ? 1 : -1) * (8 + (i % 3) * 6);
      const altitude = laneAltitudes[i % laneAltitudes.length] + (Math.random() - 0.5) * 4;
      let cxInit = axisZ ? corridorBase + laneSide : (Math.random() - 0.5) * 1200;
      const czInit = axisZ ? (Math.random() - 0.5) * 1200 : corridorBase + laneSide;
      if (this.isInBeachNoTrafficZone(cxInit, czInit)) {
        cxInit = -50 - ((i * 53) % 520);
      }

      this.flyingCars.push({
        x: cxInit,
        y: altitude,
        z: czInit,
        dirX: axisZ ? 0 : sign,
        dirZ: axisZ ? sign : 0,
        speed: 32 + Math.random() * 44,
        bobPhase: Math.random() * Math.PI * 2,
      });

      _color.set(hullColors[i % hullColors.length]);
      this.flyingCarMesh.setColorAt(i, _color);

      _color.set(i % 3 === 0 ? '#38bdf8' : i % 2 === 0 ? '#ff6b35' : '#fbbf24');
      this.flyingCarGlowMesh.setColorAt(i, _color);
    }
    if (this.flyingCarMesh.instanceColor) this.flyingCarMesh.instanceColor.needsUpdate = true;
    if (this.flyingCarGlowMesh.instanceColor) this.flyingCarGlowMesh.instanceColor.needsUpdate = true;

    // 8b. Ground Street Cars (Strictly road-locked traffic)
    const groundCarGeo = buildGroundCarGeometry();
    const groundCarMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.35,
      metalness: 0.55,
    });
    this.groundCarMesh = new THREE.InstancedMesh(groundCarGeo, groundCarMat, GROUND_CAR_COUNT);
    this.groundCarMesh.frustumCulled = false;
    this.groundCarMesh.visible = false;
    this.group.add(this.groundCarMesh);

    const headTailGeo = new THREE.BoxGeometry(1.45, 0.18, 0.25);
    const headTailMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
    this.groundCarGlowMesh = new THREE.InstancedMesh(headTailGeo, headTailMat, GROUND_CAR_COUNT);
    this.groundCarGlowMesh.frustumCulled = false;
    this.groundCarGlowMesh.visible = false;
    this.group.add(this.groundCarGlowMesh);
    this.disposables.push(groundCarGeo, groundCarMat, headTailGeo, headTailMat);

    const earthCarColors = ['#e2e8f0', '#1e293b', '#dc2626', '#2563eb', '#facc15', '#475569', '#059669'];
    // Ring avenues & outer grid lines so initial ground cars NEVER start pointed at Moscow Red Square or Reptiloid walls
    const roadHighwaysX = [-640, -320, 320];
    const roadHighwaysZ = [-640, -320, 320, 640];
    for (let i = 0; i < GROUND_CAR_COUNT; i++) {
      const axisZ = i % 2 === 0;
      const sign = i % 4 < 2 ? 1 : -1;
      const laneMag = 4.6 + (i % 2) * 5.2;
      // Right-hand traffic: +Z drives on -X side of center, -Z on +X; +X drives on +Z side, -X on -Z
      const signedLane = axisZ ? -sign * laneMag : sign * laneMag;
      let gxInit = axisZ
        ? roadHighwaysX[Math.floor(i / 4) % roadHighwaysX.length] + signedLane
        : -580 + ((i * 67) % 860);
      let gzInit = axisZ
        ? -580 + ((i * 73) % 1160)
        : roadHighwaysZ[Math.floor(i / 4) % roadHighwaysZ.length] + signedLane;
      if (Math.hypot(gxInit, gzInit) < 165) {
        gxInit = axisZ ? 320 + signedLane : -320;
        gzInit = axisZ ? 320 : 320 + signedLane;
      }
      this.groundCars.push({
        x: gxInit,
        y: 0.02,
        z: gzInit,
        dirX: axisZ ? 0 : sign,
        dirZ: axisZ ? sign : 0,
        speed: 11 + (i % 6) * 1.4,
        bobPhase: (i * 0.7) % (Math.PI * 2),
        laneMag,
        lastInterX: 99999,
        lastInterZ: 99999,
      });
      _color.set(earthCarColors[i % earthCarColors.length]);
      this.groundCarMesh.setColorAt(i, _color);
      _color.set('#fef08a');
      this.groundCarGlowMesh.setColorAt(i, _color);
    }
    if (this.groundCarMesh.instanceColor) this.groundCarMesh.instanceColor.needsUpdate = true;
    if (this.groundCarGlowMesh.instanceColor) this.groundCarGlowMesh.instanceColor.needsUpdate = true;

    // 8c. Special Landmarks: Moscow Red Square, Dom Serbosa, Flat Earth Ice Dome Edge & Reptiloid City
    this.buildSpecialLandmarks();

    // 9. Walking Pedestrians on Boulevard Sidewalks (1 draw call)
    const pedGeo = buildPedestrianGeometry();
    const pedMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.75,
      metalness: 0.1,
    });
    this.pedestrianMesh = new THREE.InstancedMesh(pedGeo, pedMat, PEDESTRIAN_COUNT);
    this.pedestrianMesh.frustumCulled = false;
    this.group.add(this.pedestrianMesh);
    this.disposables.push(pedGeo, pedMat);

    const outfitColors = ['#94a3b8', '#e2e8f0', '#38bdf8', '#f59e0b', '#fb7185', '#cbd5e1'];
    for (let i = 0; i < PEDESTRIAN_COUNT; i++) {
      const alongZ = i % 2 === 0;
      const side = i % 4 < 2 ? 1 : -1;
      const sidewalkOffset = side * (20.5 + (i % 3) * 1.4);
      const roadLine = ((Math.floor(i / 20) % 3) - 1) * CHUNK_SIZE;
      const dir = Math.random() > 0.5 ? 1 : -1;

      this.pedestrians.push({
        x: alongZ ? roadLine + sidewalkOffset : (Math.random() - 0.5) * 640,
        y: 0,
        z: alongZ ? (Math.random() - 0.5) * 640 : roadLine + sidewalkOffset,
        dirX: alongZ ? 0 : dir,
        dirZ: alongZ ? dir : 0,
        speed: 1.5 + Math.random() * 1.4,
        phase: Math.random() * Math.PI * 2,
        scale: 0.88 + Math.random() * 0.24,
        knocked: false,
        vx: 0,
        vy: 0,
        vz: 0,
        rotX: 0,
        rotZ: 0,
        spinX: 0,
        spinZ: 0,
        knockedTimer: 0,
      });

      _color.set(outfitColors[i % outfitColors.length]);
      this.pedestrianMesh.setColorAt(i, _color);
    }
    if (this.pedestrianMesh.instanceColor) this.pedestrianMesh.instanceColor.needsUpdate = true;

    // 9b. Peaceful Beach Visitors (Sunbathers on loungers, shoreline relaxers & swimmers in the sea)
    const beachBodyGeo = new THREE.CapsuleGeometry(0.21, 0.88, 6, 10);
    const beachBodyMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.65,
      metalness: 0.05,
    });
    this.beachVisitorBodyMesh = new THREE.InstancedMesh(
      beachBodyGeo,
      beachBodyMat,
      MAX_BEACH_VISITORS,
    );
    this.beachVisitorBodyMesh.frustumCulled = false;
    this.group.add(this.beachVisitorBodyMesh);

    const beachHeadGeo = new THREE.SphereGeometry(0.165, 10, 8);
    const beachHeadMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.56,
      metalness: 0.02,
    });
    this.beachVisitorHeadMesh = new THREE.InstancedMesh(
      beachHeadGeo,
      beachHeadMat,
      MAX_BEACH_VISITORS,
    );
    this.beachVisitorHeadMesh.frustumCulled = false;
    this.group.add(this.beachVisitorHeadMesh);
    this.disposables.push(beachBodyGeo, beachBodyMat, beachHeadGeo, beachHeadMat);

    const swimwearColors = [
      '#fb7185',
      '#38bdf8',
      '#fbbf24',
      '#10b981',
      '#f97316',
      '#a855f7',
      '#ec4899',
      '#06b6d4',
    ];
    const skinTones = ['#e7b593', '#d9a17a', '#c98e67', '#f0c6a8', '#b87d58'];

    // Sunbathers lying on coastal loungers
    for (const cz of [-1, 0, 1]) {
      const originZ = cz * CHUNK_SIZE;
      for (let u = 0; u < 6; u++) {
        if (this.beachVisitors.length >= 13) break;
        if ((u + Math.abs(cz)) % 4 === 0) continue;
        const ux = 592 + hash2(2, cz, 710 + u * 2) * 24;
        const uz = originZ + (u - 2.5) * 46 + (hash2(2, cz, 711 + u * 2) - 0.5) * 14;
        if (cz === 0 && Math.abs(uz) < 28) continue;
        const uy = computeBeachSlopeY(ux);
        this.beachVisitors.push({
          mode: 'lounger',
          baseX: ux + 1.5,
          baseY: uy + 0.36,
          baseZ: uz + 0.35,
          yaw: 0,
          speed: 0.7 + hash2(2, cz, 900 + u) * 0.4,
          phase: hash2(2, cz, 920 + u) * Math.PI * 2,
          loopRx: 0,
          loopRz: 0,
          scale: 0.94 + hash2(2, cz, 940 + u) * 0.14,
        });
      }
    }

    // Relaxers standing/strolling along the warm shoreline sand
    for (let s = 0; s < 13 && this.beachVisitors.length < MAX_BEACH_VISITORS; s++) {
      let sz = -375 + s * 62 + (hash2(2, s, 961) - 0.5) * 22;
      if (Math.abs(sz) < 26) sz += sz >= 0 ? 32 : -32;
      if (sz > -38 && sz < -18) sz = -44;
      const sx = 614 + hash2(2, s, 962) * 11;
      this.beachVisitors.push({
        mode: 'shore',
        baseX: sx,
        baseY: computeBeachSlopeY(sx),
        baseZ: sz,
        yaw: -Math.PI * 0.5 + (hash2(2, s, 963) - 0.5) * 0.8,
        speed: 0.8 + hash2(2, s, 964) * 0.5,
        phase: hash2(2, s, 965) * Math.PI * 2,
        loopRx: 1.4 + hash2(2, s, 966) * 1.4,
        loopRz: 2.2 + hash2(2, s, 967) * 2.5,
        scale: 0.92 + hash2(2, s, 968) * 0.16,
      });
    }

    // Swimmers actively swimming in shallow and mid coastal water
    let swimIdx = 0;
    while (this.beachVisitors.length < MAX_BEACH_VISITORS) {
      let sz = -380 + swimIdx * 36 + (hash2(2, swimIdx, 981) - 0.5) * 14;
      if (sz > -44 && sz < -12) sz += 36;
      const sx = 634 + hash2(2, swimIdx, 982) * 58;
      this.beachVisitors.push({
        mode: 'swim',
        baseX: sx,
        baseY: WATER_SURFACE_Y,
        baseZ: sz,
        yaw: 0,
        speed: 0.32 + hash2(2, swimIdx, 983) * 0.24,
        phase: hash2(2, swimIdx, 984) * Math.PI * 2,
        loopRx: 4.5 + hash2(2, swimIdx, 985) * 5.0,
        loopRz: 7.5 + hash2(2, swimIdx, 986) * 7.5,
        scale: 0.94 + hash2(2, swimIdx, 987) * 0.14,
      });
      swimIdx++;
    }

    for (let i = 0; i < this.beachVisitors.length; i++) {
      _color.set(swimwearColors[i % swimwearColors.length]);
      this.beachVisitorBodyMesh.setColorAt(i, _color);
      _color.set(skinTones[i % skinTones.length]);
      this.beachVisitorHeadMesh.setColorAt(i, _color);
    }
    this.beachVisitorBodyMesh.count = this.beachVisitors.length;
    this.beachVisitorHeadMesh.count = this.beachVisitors.length;
    if (this.beachVisitorBodyMesh.instanceColor) this.beachVisitorBodyMesh.instanceColor.needsUpdate = true;
    if (this.beachVisitorHeadMesh.instanceColor) this.beachVisitorHeadMesh.instanceColor.needsUpdate = true;

    // 10. Layered 3D Cloud Sea (Y = 74..152m) with 2x2 realistic morphology atlas & volumetric shading
    const cloudTex = createCloudTexture();
    const cloudGeo = new THREE.PlaneGeometry(1, 1);
    const cloudInfoArray = new Float32Array(CLOUD_COUNT * 4);
    const cloudInfoAttr = new THREE.InstancedBufferAttribute(cloudInfoArray, 4);
    cloudGeo.setAttribute('aCloudInfo', cloudInfoAttr);

    this.cloudMaterial = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uMap: { value: cloudTex },
        uCloudTint: { value: new THREE.Color('#ffffff') },
        uSunDir: { value: new THREE.Vector3(0.4, 0.5, -0.7) },
        uSunColor: { value: new THREE.Color('#fff5e0') },
        uNightFactor: { value: 0.5 },
        uOpacity: { value: 0.45 },
      },
      vertexShader: `
        attribute vec4 aCloudInfo;
        varying vec2 vLocalUv;
        varying vec4 vCloudInfo;
        varying vec3 vWorldPos;
        void main() {
          vLocalUv = uv;
          vCloudInfo = aCloudInfo;
          vec4 pos = vec4(position, 1.0);
          #ifdef USE_INSTANCING
            pos = instanceMatrix * pos;
          #endif
          vec4 wp = modelMatrix * pos;
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform sampler2D uMap;
        uniform vec3 uCloudTint;
        uniform vec3 uSunDir;
        uniform vec3 uSunColor;
        uniform float uNightFactor;
        uniform float uOpacity;
        varying vec2 vLocalUv;
        varying vec4 vCloudInfo;
        varying vec3 vWorldPos;

        void main() {
          // Select quadrant from 2x2 cloud atlas: 0=cumulus, 1=stratocumulus, 2=humilis, 3=cirrus
          float tileIdx = vCloudInfo.x;
          float colIdx = mod(tileIdx, 2.0);
          float rowIdx = 1.0 - floor(tileIdx * 0.5);
          vec2 tileOrigin = vec2(colIdx, rowIdx) * 0.5;

          float uMirrored = vCloudInfo.y < 0.0 ? (1.0 - vLocalUv.x) : vLocalUv.x;
          float seed = vCloudInfo.z * 6.2831;
          // Delicate organic fBM-style wispy edge distortion so shapes never look stamped
          vec2 wispShift = vec2(
            sin(vLocalUv.y * 13.0 + seed) * 0.018 + cos(vLocalUv.x * 19.0 - seed) * 0.009,
            cos(vLocalUv.x * 11.0 + seed * 1.3) * 0.016 + sin(vLocalUv.y * 17.0 + seed) * 0.008
          );
          vec2 localSample = clamp(vec2(uMirrored, vLocalUv.y) + wispShift, 0.018, 0.982);
          vec2 atlasUv = tileOrigin + localSample * 0.5;

          vec4 tex = texture2D(uMap, atlasUv);
          float densityVar = mix(0.84, 1.15, vCloudInfo.z);
          float alpha = tex.a * uOpacity * densityVar;
          if (alpha < 0.01) discard;

          // Smooth fade near camera & near horizon wrap boundary
          vec3 camDelta = vWorldPos - cameraPosition;
          float camDist = length(camDelta);
          float horizDist = length(camDelta.xz);
          alpha *= smoothstep(16.0, 62.0, camDist);
          alpha *= smoothstep(690.0, 460.0, horizDist);
          if (alpha < 0.01) discard;

          // Convective base shadow vs sunlit cauliflower crown + directional rim glow
          float topShade = smoothstep(0.20, 0.84, vLocalUv.y);
          float internalDepth = smoothstep(0.75, 1.0, tex.r);
          vec3 shadowTint = mix(uCloudTint * vec3(0.68, 0.72, 0.80), vec3(0.09, 0.13, 0.23), uNightFactor * 0.76);
          vec3 litTint = uCloudTint * (1.04 - uNightFactor * 0.28) * mix(0.95, 1.07, internalDepth);
          vec3 col = mix(shadowTint, litTint, clamp(topShade * 0.82 + 0.18, 0.0, 1.0));

          vec3 viewDir = normalize(camDelta);
          vec3 sunNorm = normalize(uSunDir);
          float forwardScatter = pow(max(dot(viewDir, sunNorm), 0.0), 3.6);
          float silverLining = (1.0 - smoothstep(0.12, 0.68, tex.a)) * (0.35 + 0.65 * topShade);
          col += uSunColor * (forwardScatter * 0.34 + silverLining * 0.14) * (1.0 - uNightFactor * 0.8);

          gl_FragColor = vec4(col, min(0.92, alpha));
        }
      `,
    });
    this.cloudMesh = new THREE.InstancedMesh(cloudGeo, this.cloudMaterial, CLOUD_COUNT);
    this.cloudMesh.frustumCulled = false;
    this.cloudMesh.renderOrder = 2;
    this.group.add(this.cloudMesh);
    this.disposables.push(cloudTex, cloudGeo, this.cloudMaterial);

    const cloudLayers = [76, 98, 128];
    const clusterCount = 48;
    const clusterCenters: Array<{ x: number; z: number; layer: number; baseTile: number }> = [];
    for (let c = 0; c < clusterCount; c++) {
      const layer = c % 3;
      const baseTile = layer === 2 ? (c % 2 === 0 ? 3 : 1) : (c % 3);
      clusterCenters.push({
        x: (Math.random() - 0.5) * 1320,
        z: (Math.random() - 0.5) * 1320,
        layer,
        baseTile,
      });
    }

    for (let i = 0; i < CLOUD_COUNT; i++) {
      const isClustered = i < clusterCount * 4;
      const cluster = clusterCenters[i % clusterCount];
      const layer = isClustered ? cluster.layer : (i % 3);
      const tile = isClustered
        ? (i % 7 === 0 ? (cluster.baseTile + 1) % 3 : cluster.baseTile)
        : (i % 4);
      const ox = isClustered
        ? cluster.x + (Math.random() - 0.5) * 145
        : (Math.random() - 0.5) * 1350;
      const oz = isClustered
        ? cluster.z + (Math.random() - 0.5) * 125
        : (Math.random() - 0.5) * 1350;
      const oy =
        cloudLayers[layer] +
        (tile === 3 ? 16 : 0) +
        (Math.random() - 0.5) * 14;
      // Keep clouds upright with only subtle gentle atmospheric tilt
      const rot = (Math.random() - 0.5) * 0.18;
      const scaleX =
        tile === 1
          ? 165 + Math.random() * 145
          : tile === 3
            ? 175 + Math.random() * 155
            : 105 + Math.random() * 125;
      const scaleY =
        tile === 0
          ? 64 + Math.random() * 52
          : tile === 1
            ? 46 + Math.random() * 34
            : tile === 3
              ? 40 + Math.random() * 32
              : 52 + Math.random() * 44;

      cloudInfoArray[i * 4] = tile;
      cloudInfoArray[i * 4 + 1] = Math.random() > 0.5 ? 1 : -1;
      cloudInfoArray[i * 4 + 2] = Math.random();
      cloudInfoArray[i * 4 + 3] = layer;

      this.cloudPuffs.push({
        ox,
        oy,
        oz,
        scaleX,
        scaleY,
        rot,
        cosRot: Math.cos(rot),
        sinRot: Math.sin(rot),
        layer,
      });
    }
    cloudInfoAttr.needsUpdate = true;

    // 11. Velocity-Reactive 3D Precipitation (strictly outside vehicle cabin!)
    this.rainPositions = new Float32Array(RAIN_COUNT * 6);
    this.rainOffsets = new Float32Array(RAIN_COUNT * 3);
    for (let i = 0; i < RAIN_COUNT; i++) {
      this.rainOffsets[i * 3] = (Math.random() - 0.5) * 58;
      this.rainOffsets[i * 3 + 1] = Math.random() * 38 - 10;
      this.rainOffsets[i * 3 + 2] = (Math.random() - 0.5) * 58;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(this.rainPositions, 3));
    this.rainMaterial = new THREE.LineBasicMaterial({
      color: 0xbfe3ff,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    this.rainLines = new THREE.LineSegments(rainGeo, this.rainMaterial);
    this.rainLines.frustumCulled = false;
    this.group.add(this.rainLines);
    this.disposables.push(rainGeo, this.rainMaterial);

    // 11b. Underwater Rising Bubbles (active only while submerged)
    this.bubblePositions = new Float32Array(BUBBLE_COUNT * 3);
    this.bubbleOffsets = new Float32Array(BUBBLE_COUNT * 3);
    for (let i = 0; i < BUBBLE_COUNT; i++) {
      this.bubbleOffsets[i * 3] = (Math.random() - 0.5) * 44;
      this.bubbleOffsets[i * 3 + 1] = Math.random() * 22 - 14;
      this.bubbleOffsets[i * 3 + 2] = (Math.random() - 0.5) * 44;
    }
    const bubbleGeo = new THREE.BufferGeometry();
    bubbleGeo.setAttribute('position', new THREE.BufferAttribute(this.bubblePositions, 3));
    this.bubbleMaterial = new THREE.PointsMaterial({
      color: 0xcffafe,
      size: 0.24,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
    });
    this.bubblePoints = new THREE.Points(bubbleGeo, this.bubbleMaterial);
    this.bubblePoints.frustumCulled = false;
    this.bubblePoints.visible = false;
    this.group.add(this.bubblePoints);
    this.disposables.push(bubbleGeo, this.bubbleMaterial);

    this.buildPooledRooftopClubs();

    this.setPlanetBiome({
      id: 'coruscant',
      biome: 'coruscant',
      seed: 101,
      name: 'Корускант',
    });
  }

  private buildPooledRooftopClubs(): void {
    const deckGeo = new THREE.BoxGeometry(36, 0.55, 36);
    const poolFrameGeo = new THREE.BoxGeometry(19.6, 0.45, 13.4);
    const poolWaterGeo = new THREE.PlaneGeometry(18.0, 11.8);
    poolWaterGeo.rotateX(-Math.PI / 2);
    const barGeo = new THREE.BoxGeometry(7.6, 1.15, 2.2);
    const neonStripGeo = new THREE.BoxGeometry(7.8, 0.14, 0.18);
    const umbrellaPoleGeo = new THREE.CylinderGeometry(0.08, 0.08, 2.5, 6);
    const umbrellaTopGeo = new THREE.ConeGeometry(2.1, 0.85, 8);
    const loungerGeo = new THREE.BoxGeometry(1.1, 0.38, 2.5);
    const railLongGeo = new THREE.BoxGeometry(35.6, 0.9, 0.22);
    const railSideGeo = new THREE.BoxGeometry(0.22, 0.9, 35.6);
    const beaconPoleGeo = new THREE.CylinderGeometry(0.32, 0.42, 14, 8);
    const beaconOrbGeo = new THREE.SphereGeometry(1.15, 10, 8);

    const deckMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.62,
      metalness: 0.22,
    });
    const frameMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.28,
      metalness: 0.18,
    });
    const barMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.4,
      metalness: 0.55,
    });
    const neonPinkMat = new THREE.MeshBasicMaterial({ color: 0xf472b6, toneMapped: false });
    const neonCyanMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, toneMapped: false });
    const umbrellaMat = new THREE.MeshStandardMaterial({
      color: 0xfb7185,
      roughness: 0.65,
      metalness: 0.05,
    });
    const loungerMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.6,
      metalness: 0.08,
    });
    const railMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.65,
      transparent: true,
      opacity: 0.72,
      roughness: 0.2,
    });

    this.disposables.push(
      deckGeo,
      poolFrameGeo,
      poolWaterGeo,
      barGeo,
      neonStripGeo,
      umbrellaPoleGeo,
      umbrellaTopGeo,
      loungerGeo,
      railLongGeo,
      railSideGeo,
      beaconPoleGeo,
      beaconOrbGeo,
      deckMat,
      frameMat,
      barMat,
      neonPinkMat,
      neonCyanMat,
      umbrellaMat,
      loungerMat,
      railMat,
    );

    for (let i = 0; i < 8; i++) {
      const g = new THREE.Group();
      g.visible = false;

      const deck = new THREE.Mesh(deckGeo, deckMat);
      deck.position.y = -0.25;
      g.add(deck);

      const poolFrame = new THREE.Mesh(poolFrameGeo, frameMat);
      poolFrame.position.set(0, 0.16, 2.2);
      g.add(poolFrame);

      const waterMat = new THREE.MeshStandardMaterial({
        color: 0x22d3ee,
        emissive: 0x0891b2,
        emissiveIntensity: 0.58,
        roughness: 0.08,
        metalness: 0.35,
      });
      this.attachAnimatedWaterShader(waterMat, 'pool_water');
      this.disposables.push(waterMat);
      const water = new THREE.Mesh(poolWaterGeo, waterMat);
      water.position.set(0, 0.41, 2.2);
      g.add(water);

      const bar = new THREE.Mesh(barGeo, barMat);
      bar.position.set(0, 0.58, -11.4);
      g.add(bar);

      const barNeon = new THREE.Mesh(neonStripGeo, neonPinkMat);
      barNeon.position.set(0, 1.12, -10.3);
      g.add(barNeon);

      for (const lx of [-12.5, -10.2, 10.2, 12.5]) {
        const lMesh = new THREE.Mesh(loungerGeo, loungerMat);
        lMesh.position.set(lx, 0.2, 2.4);
        g.add(lMesh);
      }

      for (const ux of [-11.3, 11.3]) {
        const pole = new THREE.Mesh(umbrellaPoleGeo, frameMat);
        pole.position.set(ux, 1.25, -2.5);
        g.add(pole);
        const top = new THREE.Mesh(umbrellaTopGeo, umbrellaMat);
        top.position.set(ux, 2.55, -2.5);
        g.add(top);
      }

      const rNorth = new THREE.Mesh(railLongGeo, railMat);
      rNorth.position.set(0, 0.45, -17.7);
      const rSouth = new THREE.Mesh(railLongGeo, railMat);
      rSouth.position.set(0, 0.45, 17.7);
      const rWest = new THREE.Mesh(railSideGeo, railMat);
      rWest.position.set(-17.7, 0.45, 0);
      const rEast = new THREE.Mesh(railSideGeo, railMat);
      rEast.position.set(17.7, 0.45, 0);
      g.add(rNorth, rSouth, rWest, rEast);

      const bPole = new THREE.Mesh(beaconPoleGeo, barMat);
      bPole.position.set(-14.5, 7.0, -14.5);
      const bOrb = new THREE.Mesh(beaconOrbGeo, i % 2 === 0 ? neonCyanMat : neonPinkMat);
      bOrb.position.set(-14.5, 14.3, -14.5);
      g.add(bPole, bOrb);

      // Rooftop Express Elevator Booth at (+13.8, 0, -13.8)
      const elevBooth = new THREE.Mesh(new THREE.BoxGeometry(3.2, 3.2, 2.8), barMat);
      elevBooth.position.set(13.8, 1.6, -13.8);
      const elevPortal = new THREE.Mesh(new THREE.BoxGeometry(1.7, 2.35, 0.25), neonCyanMat);
      elevPortal.position.set(13.8, 1.25, -12.35);
      const elevHeader = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.35, 0.3), neonPinkMat);
      elevHeader.position.set(13.8, 2.85, -12.35);
      g.add(elevBooth, elevPortal, elevHeader);
      this.disposables.push(elevBooth.geometry, elevPortal.geometry, elevHeader.geometry);

      // Panoramic Rooftop Binoculars Stand at (-14.5, 0, +14.5)
      const binoPost = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, 1.38, 8), frameMat);
      binoPost.position.set(-14.5, 0.69, 14.5);
      const binoHead = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.22, 0.56), neonCyanMat);
      binoHead.position.set(-14.5, 1.44, 14.5);
      binoHead.rotation.y = Math.PI * 0.25;
      g.add(binoPost, binoHead);
      this.disposables.push(binoPost.geometry, binoHead.geometry);

      this.group.add(g);
      this.rooftopPoolGroups.push({ group: g, waterMat });
    }
  }

  private buildSpecialLandmarks(): void {
    // 1) Moscow Red Square (centered around (0, 0, -18) on Earth, cleanly meeting trimmed road edges)
    this.moscowGroup.visible = false;
    const cobbleGeo = new THREE.BoxGeometry(112, 0.12, 108);
    const cobbleMat = new THREE.MeshStandardMaterial({
      color: 0x4b5563,
      roughness: 0.88,
      metalness: 0.08,
    });
    const cobble = new THREE.Mesh(cobbleGeo, cobbleMat);
    cobble.position.set(0, -0.07, -18);
    cobble.receiveShadow = true;
    this.moscowGroup.add(cobble);

    const brickMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.82 });
    const trimStoneMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.65 });
    const spireGreenMat = new THREE.MeshStandardMaterial({ color: 0x065f46, roughness: 0.55 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.3, metalness: 0.8 });
    const rubyMat = new THREE.MeshBasicMaterial({ color: 0xff2442, toneMapped: false });

    // Kremlin Wall on West side (x = -48)
    const wallGeo = new THREE.BoxGeometry(6, 11, 84);
    const kremlinWall = new THREE.Mesh(wallGeo, brickMat);
    kremlinWall.position.set(-48, 5.5, -10);
    this.moscowGroup.add(kremlinWall);

    // Spasskaya Tower (-47, 0, -10)
    const towerBaseGeo = new THREE.BoxGeometry(10, 20, 10);
    const towerBase = new THREE.Mesh(towerBaseGeo, brickMat);
    towerBase.position.set(-47, 10, -10);
    this.moscowGroup.add(towerBase);

    const belfryGeo = new THREE.BoxGeometry(7.2, 8, 7.2);
    const belfry = new THREE.Mesh(belfryGeo, trimStoneMat);
    belfry.position.set(-47, 24, -10);
    this.moscowGroup.add(belfry);

    const clockGeo = new THREE.CylinderGeometry(2.1, 2.1, 0.4, 16);
    clockGeo.rotateZ(Math.PI / 2);
    const clockFaceMat = new THREE.MeshBasicMaterial({ color: 0xfef3c7, toneMapped: false });
    const clockFace = new THREE.Mesh(clockGeo, clockFaceMat);
    clockFace.position.set(-41.9, 17, -10);
    this.moscowGroup.add(clockFace);

    const spireGeo = new THREE.ConeGeometry(5.6, 15, 4);
    spireGeo.rotateY(Math.PI / 4);
    const spire = new THREE.Mesh(spireGeo, spireGreenMat);
    spire.position.set(-47, 35.5, -10);
    this.moscowGroup.add(spire);

    const starGeo = new THREE.OctahedronGeometry(1.5, 0);
    const star = new THREE.Mesh(starGeo, rubyMat);
    star.position.set(-47, 44.5, -10);
    this.moscowGroup.add(star);

    // St. Basil's Cathedral cluster on North side (0, 0, -58)
    const basilBaseGeo = new THREE.BoxGeometry(22, 10, 16);
    const basilBase = new THREE.Mesh(basilBaseGeo, brickMat);
    basilBase.position.set(0, 5, -58);
    this.moscowGroup.add(basilBase);

    const centerTowerGeo = new THREE.CylinderGeometry(2.6, 3.4, 13, 10);
    const centerTower = new THREE.Mesh(centerTowerGeo, trimStoneMat);
    centerTower.position.set(0, 16.5, -58);
    this.moscowGroup.add(centerTower);

    const centerConeGeo = new THREE.ConeGeometry(3.2, 11, 8);
    const centerCone = new THREE.Mesh(centerConeGeo, goldMat);
    centerCone.position.set(0, 28, -58);
    this.moscowGroup.add(centerCone);

    const domeColors = [0xdc2626, 0x2563eb, 0x16a34a, 0xeab308];
    const domeOffsets: [number, number][] = [
      [-6.5, -54],
      [6.5, -54],
      [-6.5, -62],
      [6.5, -62],
    ];
    const onionBaseGeo = new THREE.CylinderGeometry(1.8, 2.0, 9, 8);
    const onionDomeGeo = new THREE.SphereGeometry(2.7, 12, 10);
    const onionTipGeo = new THREE.ConeGeometry(1.1, 3.2, 8);
    for (let i = 0; i < domeOffsets.length; i++) {
      const [dx, dz] = domeOffsets[i];
      const drum = new THREE.Mesh(onionBaseGeo, trimStoneMat);
      drum.position.set(dx, 13.5, dz);
      this.moscowGroup.add(drum);

      const dMat = new THREE.MeshStandardMaterial({
        color: domeColors[i],
        roughness: 0.35,
        metalness: 0.25,
      });
      const onion = new THREE.Mesh(onionDomeGeo, dMat);
      onion.scale.set(1, 1.25, 1);
      onion.position.set(dx, 19.8, dz);
      this.moscowGroup.add(onion);

      const tip = new THREE.Mesh(onionTipGeo, goldMat);
      tip.position.set(dx, 24.2, dz);
      this.moscowGroup.add(tip);
      this.disposables.push(dMat);
    }

    // GUM Facade on East side (+49, 0, -10)
    const gumGeo = new THREE.BoxGeometry(9, 14, 74);
    const gumMat = new THREE.MeshStandardMaterial({ color: 0xe7dcc8, roughness: 0.72 });
    const gum = new THREE.Mesh(gumGeo, gumMat);
    gum.position.set(49, 7, -10);
    this.moscowGroup.add(gum);

    const gumGlowGeo = new THREE.BoxGeometry(0.4, 8, 66);
    const gumGlowMat = new THREE.MeshBasicMaterial({ color: 0xfde68a, toneMapped: false });
    const gumGlow = new THREE.Mesh(gumGlowGeo, gumGlowMat);
    gumGlow.position.set(44.3, 6.2, -10);
    this.moscowGroup.add(gumGlow);

    this.group.add(this.moscowGroup);
    this.disposables.push(
      cobbleGeo,
      cobbleMat,
      brickMat,
      trimStoneMat,
      spireGreenMat,
      goldMat,
      rubyMat,
      wallGeo,
      towerBaseGeo,
      belfryGeo,
      clockGeo,
      clockFaceMat,
      spireGeo,
      starGeo,
      basilBaseGeo,
      centerTowerGeo,
      centerConeGeo,
      onionBaseGeo,
      onionDomeGeo,
      onionTipGeo,
      gumGeo,
      gumMat,
      gumGlowGeo,
      gumGlowMat,
    );

    // 2) Dom Serbosa at (-282, 0, 280) — ALWAYS off the road, beside the avenue and a scenic lake
    this.serbosGroup.position.set(-282, 0, 280);
    this.serbosGroup.visible = false;

    const yardGeo = new THREE.BoxGeometry(28, 0.10, 26);
    const yardMat = new THREE.MeshStandardMaterial({ color: 0x3f6b34, roughness: 0.92 });
    const yard = new THREE.Mesh(yardGeo, yardMat);
    yard.position.set(0, -0.09, 2);
    this.serbosGroup.add(yard);

    // Scenic lakeside shore & reflective lake right next to Serbos's house
    const lakeRimGeo = new THREE.CylinderGeometry(17.4, 18.2, 0.06, 28);
    const lakeRimMat = new THREE.MeshStandardMaterial({ color: 0x6b7280, roughness: 0.9 });
    const lakeRim = new THREE.Mesh(lakeRimGeo, lakeRimMat);
    lakeRim.position.set(25, -0.02, -2);
    this.serbosGroup.add(lakeRim);

    const lakeWaterGeo = new THREE.CylinderGeometry(16.2, 16.2, 0.05, 28);
    const lakeWaterMat = new THREE.MeshStandardMaterial({
      color: 0x1d4ed8,
      emissive: 0x0c4a6e,
      emissiveIntensity: 0.22,
      roughness: 0.08,
      metalness: 0.78,
      envMapIntensity: 1.5,
    });
    this.attachAnimatedWaterShader(lakeWaterMat, 'lake_water');
    const lakeWater = new THREE.Mesh(lakeWaterGeo, lakeWaterMat);
    lakeWater.position.set(25, 0.015, -2);
    this.serbosGroup.add(lakeWater);

    // Wooden dock jutting into the lake + warm pier lantern
    const dockGeo = new THREE.BoxGeometry(6.8, 0.18, 2.4);
    const dockMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.78 });
    const dock = new THREE.Mesh(dockGeo, dockMat);
    dock.position.set(11.6, 0.24, -1.5);
    this.serbosGroup.add(dock);

    // Stone path leading directly from roadside (-15, 11) to front porch (0, 0)
    const pathMainGeo = new THREE.BoxGeometry(3.8, 0.05, 14);
    const pathMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.8 });
    const pathMain = new THREE.Mesh(pathMainGeo, pathMat);
    pathMain.position.set(-2, 0.005, 6);
    this.serbosGroup.add(pathMain);

    const pathSideGeo = new THREE.BoxGeometry(13, 0.05, 3.6);
    const pathSide = new THREE.Mesh(pathSideGeo, pathMat);
    pathSide.position.set(-8.5, 0.005, 10.5);
    this.serbosGroup.add(pathSide);

    const houseGeo = new THREE.BoxGeometry(14, 7.6, 11);
    const houseMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.72 });
    const house = new THREE.Mesh(houseGeo, houseMat);
    house.position.set(0, 3.8, -6);
    this.serbosGroup.add(house);

    const roofGeo = new THREE.ConeGeometry(10.8, 5.2, 4);
    roofGeo.rotateY(Math.PI / 4);
    const roofMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.65 });
    const roof = new THREE.Mesh(roofGeo, roofMat);
    roof.position.set(0, 10.2, -6);
    this.serbosGroup.add(roof);

    const doorGeo = new THREE.BoxGeometry(2.2, 3.4, 0.35);
    const doorMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.6 });
    const door = new THREE.Mesh(doorGeo, doorMat);
    door.position.set(0, 1.7, -0.4);
    this.serbosGroup.add(door);

    const winGeo = new THREE.BoxGeometry(11.4, 2.0, 0.3);
    const winMat = new THREE.MeshBasicMaterial({ color: 0xfde047, toneMapped: false });
    const win1 = new THREE.Mesh(winGeo, winMat);
    win1.position.set(0, 5.2, -0.4);
    this.serbosGroup.add(win1);

    const sideWinGeo = new THREE.BoxGeometry(0.3, 2.2, 6.4);
    const sideWin = new THREE.Mesh(sideWinGeo, winMat);
    sideWin.position.set(7.05, 3.2, -6);
    this.serbosGroup.add(sideWin);

    const lanternGeo = new THREE.SphereGeometry(0.45, 8, 8);
    const lantern = new THREE.Mesh(lanternGeo, winMat);
    lantern.position.set(1.8, 3.6, 0.1);
    this.serbosGroup.add(lantern);

    const pierLantern = new THREE.Mesh(lanternGeo, winMat);
    pierLantern.position.set(14.5, 1.35, -2.4);
    this.serbosGroup.add(pierLantern);

    this.group.add(this.serbosGroup);
    this.disposables.push(
      yardGeo,
      yardMat,
      lakeRimGeo,
      lakeRimMat,
      lakeWaterGeo,
      lakeWaterMat,
      dockGeo,
      dockMat,
      pathMainGeo,
      pathSideGeo,
      pathMat,
      houseGeo,
      houseMat,
      roofGeo,
      roofMat,
      doorGeo,
      doorMat,
      winGeo,
      sideWinGeo,
      winMat,
      lanternGeo,
    );

    // 3) Flat Earth Edge & Great Ice Wall + Breach Gate to Reptiloid City at (0, 0, -960)
    this.domeEdgeGroup.position.set(0, 0, -960);
    this.domeEdgeGroup.visible = false;

    const iceWallGeo = new THREE.BoxGeometry(205, 26, 12);
    const iceWallMat = new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.28,
      roughness: 0.25,
      metalness: 0.15,
    });
    const iceWallLeft = new THREE.Mesh(iceWallGeo, iceWallMat);
    iceWallLeft.position.set(-128, 13, -38);
    this.domeEdgeGroup.add(iceWallLeft);

    const iceWallRight = new THREE.Mesh(iceWallGeo, iceWallMat);
    iceWallRight.position.set(128, 13, -38);
    this.domeEdgeGroup.add(iceWallRight);

    const iceGateLintelGeo = new THREE.BoxGeometry(56, 3.2, 12);
    const iceGateGlowMat = new THREE.MeshBasicMaterial({ color: 0x10b981, toneMapped: false });
    const iceGateLintel = new THREE.Mesh(iceGateLintelGeo, iceWallMat);
    iceGateLintel.position.set(0, 24, -38);
    this.domeEdgeGroup.add(iceGateLintel);

    const iceGatePillarGeo = new THREE.BoxGeometry(2.6, 24, 13);
    for (const side of [-25.5, 25.5]) {
      const p = new THREE.Mesh(iceGatePillarGeo, iceGateGlowMat);
      p.position.set(side, 12, -38);
      this.domeEdgeGroup.add(p);
    }

    const domeBeamGeo = new THREE.TorusGeometry(230, 1.4, 8, 48, Math.PI);
    const domeBeamMat = new THREE.MeshBasicMaterial({
      color: 0x7dd3fc,
      transparent: true,
      opacity: 0.45,
      fog: false,
    });
    const domeBeam1 = new THREE.Mesh(domeBeamGeo, domeBeamMat);
    domeBeam1.position.set(0, 12, -38);
    domeBeam1.visible = false;
    this.domeEdgeGroup.add(domeBeam1);

    const beaconPillarGeo = new THREE.CylinderGeometry(0.8, 1.1, 14, 8);
    const beaconPillar = new THREE.Mesh(beaconPillarGeo, iceWallMat);
    beaconPillar.position.set(-28, 7, -14);
    this.domeEdgeGroup.add(beaconPillar);

    this.group.add(this.domeEdgeGroup);
    this.disposables.push(
      iceWallGeo,
      iceWallMat,
      iceGateLintelGeo,
      iceGateGlowMat,
      iceGatePillarGeo,
      domeBeamGeo,
      domeBeamMat,
      beaconPillarGeo,
    );

    // 4) Secret Reptiloid City behind the Ice Barrier at (0, 0, -1280)
    this.reptiloidGroup.position.set(0, 0, -1280);
    this.reptiloidGroup.visible = false;

    const repPlazaGeo = new THREE.BoxGeometry(116, 0.12, 116);
    const repPlazaMat = new THREE.MeshStandardMaterial({
      color: 0x052e2b,
      roughness: 0.42,
      metalness: 0.52,
    });
    const repPlaza = new THREE.Mesh(repPlazaGeo, repPlazaMat);
    repPlaza.position.set(0, -0.08, 0);
    this.reptiloidGroup.add(repPlaza);

    const repObsidianMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.25,
      metalness: 0.78,
    });
    const repNeonMat = new THREE.MeshBasicMaterial({ color: 0x10b981, toneMapped: false });
    const repGoldMat = new THREE.MeshBasicMaterial({ color: 0xa3e635, toneMapped: false });

    const repRing1Geo = new THREE.TorusGeometry(28, 0.35, 8, 36);
    repRing1Geo.rotateX(Math.PI / 2);
    const repRing1 = new THREE.Mesh(repRing1Geo, repNeonMat);
    repRing1.position.set(0, 0.12, 0);
    this.reptiloidGroup.add(repRing1);

    const repRing2Geo = new THREE.TorusGeometry(44, 0.28, 8, 48);
    repRing2Geo.rotateX(Math.PI / 2);
    const repRing2 = new THREE.Mesh(repRing2Geo, repGoldMat);
    repRing2.position.set(0, 0.12, 0);
    this.reptiloidGroup.add(repRing2);

    const zigBaseGeo = new THREE.BoxGeometry(24, 10, 24);
    const zigMidGeo = new THREE.BoxGeometry(16, 12, 16);
    const zigTopGeo = new THREE.ConeGeometry(7.2, 16, 4);
    zigTopGeo.rotateY(Math.PI / 4);
    const zigStripGeo = new THREE.BoxGeometry(16.6, 0.55, 16.6);
    const zigPositions: [number, number][] = [
      [-40, -38],
      [40, -38],
      [-40, 38],
      [40, 38],
    ];
    for (const [zx, zz] of zigPositions) {
      const zb = new THREE.Mesh(zigBaseGeo, repObsidianMat);
      zb.position.set(zx, 5, zz);
      this.reptiloidGroup.add(zb);

      const zm = new THREE.Mesh(zigMidGeo, repObsidianMat);
      zm.position.set(zx, 16, zz);
      this.reptiloidGroup.add(zm);

      const zStrip = new THREE.Mesh(zigStripGeo, repNeonMat);
      zStrip.position.set(zx, 10.2, zz);
      this.reptiloidGroup.add(zStrip);

      const zt = new THREE.Mesh(zigTopGeo, repNeonMat);
      zt.position.set(zx, 29, zz);
      this.reptiloidGroup.add(zt);
    }

    const repArchGeo = new THREE.TorusGeometry(19, 0.75, 10, 32, Math.PI);
    const repArch = new THREE.Mesh(repArchGeo, repNeonMat);
    repArch.position.set(0, 0.5, 42);
    this.reptiloidGroup.add(repArch);

    const repObeliskGeo = new THREE.OctahedronGeometry(2.6, 0);
    const repObelisk = new THREE.Mesh(repObeliskGeo, repGoldMat);
    repObelisk.position.set(0, 12, -26);
    this.reptiloidGroup.add(repObelisk);

    const repBeaconRingGeo = new THREE.TorusGeometry(5.5, 0.3, 8, 28);
    this.reptiloidBeaconRing = new THREE.Mesh(repBeaconRingGeo, repNeonMat);
    this.reptiloidBeaconRing.position.set(0, 12, -26);
    this.reptiloidGroup.add(this.reptiloidBeaconRing);

    this.group.add(this.reptiloidGroup);
    this.disposables.push(
      repPlazaGeo,
      repPlazaMat,
      repObsidianMat,
      repNeonMat,
      repGoldMat,
      repRing1Geo,
      repRing2Geo,
      zigBaseGeo,
      zigMidGeo,
      zigTopGeo,
      zigStripGeo,
      repArchGeo,
      repObeliskGeo,
      repBeaconRingGeo,
    );
  }

  public setPlanetBiome(
    planet: Pick<PlanetConfig, 'id' | 'biome' | 'seed' | 'name'>,
    centerX = 0,
    centerZ = 0,
  ): void {
    this.planetId = planet.id;
    this.biomeId = planet.biome;
    this.worldSeed = planet.seed;
    this.planetName = planet.name;
    this.applyBiomeAndSeasonPalette();

    const cx = Math.round(centerX / CHUNK_SIZE);
    const cz = Math.round(centerZ / CHUNK_SIZE);
    this.rebuildChunks(cx, cz);
  }

  public setSeason(season: SeasonId): void {
    if (this.season === season) return;
    this.season = season;
    this.applyBiomeAndSeasonPalette();
    if (!Number.isNaN(this.lastChunkX) && !Number.isNaN(this.lastChunkZ)) {
      this.rebuildChunks(this.lastChunkX, this.lastChunkZ);
    }
  }

  private getSeasonalFoliagePalette(biome: BiomePreset): [string, string, string, string] {
    if (this.season === 'winter') {
      return ['#e2e8f0', '#bae6fd', '#cbd5e1', '#94a3b8'];
    }
    if (this.season === 'autumn') {
      if (this.biomeId === 'amethyst') {
        return ['#e879f9', '#f59e0b', '#fb7185', '#c084fc'];
      }
      return ['#d97706', '#ea580c', '#eab308', '#b45309'];
    }
    if (this.season === 'spring') {
      if (this.biomeId === 'coruscant' || this.biomeId === 'verdant') {
        return ['#4ade80', '#86efac', '#f9a8d4', '#fbcfe8'];
      }
    }
    return biome.foliagePalette;
  }

  private applyBiomeAndSeasonPalette(): void {
    const biome = BIOMES[this.biomeId];

    for (let i = 0; i < this.facadeMaterials.length; i++) {
      this.facadeMaterials[i].color.set(biome.facadeTints[i]);
      this.facadeMaterials[i].emissive.set(biome.facadeEmissiveTint);
    }
    this.trimMaterial.color.set(biome.trimColor);
    this.plazaMaterial.color.set(biome.plazaColor);
    this.fieldMaterial.color.set(biome.fieldColor);
    this.lakeBasinMaterial.color.set(biome.fieldColor);
    this.hillMaterial.color.set(biome.hillColor);
    this.pondMaterial.color.set(biome.pondColor).lerp(_color.set('#0ea5e9'), 0.45);
    this.waterMaterial.color.set(biome.pondColor).lerp(_color.set('#0ea5e9'), 0.58);
    this.seabedMaterial.color.set(this.biomeId === 'kryos' ? '#94a3b8' : '#b9a273');
    this.trunkMaterial.color.set(biome.trunkColor);
    this.roadMaterial.color.set(biome.roadColor);
    this.roadMaterial.emissive.set(biome.roadEmissiveTint);
    this.lampGlowMaterial.color.set(biome.lampColor);
    this.rainMaterial.color.set(biome.precipColor);

    if (this.season === 'winter') {
      this.fieldMaterial.color.lerp(_color.set('#e2effa'), 0.72);
      this.lakeBasinMaterial.color.lerp(_color.set('#e2effa'), 0.72);
      this.hillMaterial.color.lerp(_color.set('#cbdcf0'), 0.68);
      this.plazaMaterial.color.lerp(_color.set('#334155'), 0.35);
      this.roadMaterial.color.lerp(_color.set('#e0f2fe'), 0.32);
    } else if (this.season === 'autumn') {
      this.fieldMaterial.color.lerp(_color.set('#b8833e'), 0.5);
      this.lakeBasinMaterial.color.lerp(_color.set('#b8833e'), 0.5);
      this.hillMaterial.color.lerp(_color.set('#965e28'), 0.45);
    } else if (this.season === 'spring') {
      this.fieldMaterial.color.lerp(_color.set('#7ec868'), 0.25);
      this.lakeBasinMaterial.color.lerp(_color.set('#7ec868'), 0.25);
    }
  }

  private attachWetRoadShader(mat: THREE.MeshStandardMaterial): void {
    const uniforms = this.roadShaderUniforms;
    mat.customProgramCacheKey = () => 'wet_road_puddle_v1';
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = uniforms.uTime;
      shader.uniforms.uWetness = uniforms.uWetness;

      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
varying vec3 vCustomWorldPos;`,
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
vec4 rwPos = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
  rwPos = instanceMatrix * rwPos;
#endif
rwPos = modelMatrix * rwPos;
vCustomWorldPos = rwPos.xyz;`,
        );

      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
uniform float uTime;
uniform float uWetness;
varying vec3 vCustomWorldPos;

float roadHash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float roadNoise2(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(roadHash21(i), roadHash21(i + vec2(1.0, 0.0)), u.x),
    mix(roadHash21(i + vec2(0.0, 1.0)), roadHash21(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

vec2 roadRippleGrad(vec2 p, float t) {
  vec2 cell = floor(p);
  vec2 f = fract(p) - 0.5;
  float h = roadHash21(cell);
  float phase = fract(t * 1.45 + h * 7.0);
  vec2 center = vec2(roadHash21(cell + 13.7) - 0.5, roadHash21(cell + 29.1) - 0.5) * 0.4;
  vec2 d = f - center;
  float dist = length(d);
  float ring = sin((dist - phase * 0.55) * 32.0) * exp(-dist * 7.5) * (1.0 - phase);
  return (d / max(dist, 0.001)) * ring;
}`,
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
float puddleNoise = roadNoise2(vCustomWorldPos.xz * 0.085) * 0.72 + roadNoise2(vCustomWorldPos.xz * 0.24) * 0.28;
float puddleMask = smoothstep(0.50, 0.74, puddleNoise) * uWetness;
diffuseColor.rgb *= mix(1.0, 0.54, uWetness * (0.42 + 0.58 * puddleMask));`,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `#include <roughnessmap_fragment>
roughnessFactor = mix(roughnessFactor * mix(1.0, 0.62, uWetness), 0.045, puddleMask);`,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `#include <normal_fragment_maps>
if (puddleMask > 0.06) {
  vec2 rGrad = roadRippleGrad(vCustomWorldPos.xz * 1.25, uTime);
  normal = normalize(normal + vec3(rGrad.x, rGrad.y, 0.0) * (puddleMask * 0.16));
}`,
        );
    };
  }

  private attachAnimatedWaterShader(mat: THREE.MeshStandardMaterial, cacheKey: string): void {
    const uniforms = this.sharedWaterUniforms;
    mat.customProgramCacheKey = () => cacheKey;
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = uniforms.uTime;
      shader.uniforms.uSkyHorizon = uniforms.uSkyHorizon;

      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
varying vec3 vWaterWorldPos;`,
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
vec4 wwPos = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
  wwPos = instanceMatrix * wwPos;
#endif
wwPos = modelMatrix * wwPos;
vWaterWorldPos = wwPos.xyz;`,
        );

      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
uniform float uTime;
uniform vec3 uSkyHorizon;
varying vec3 vWaterWorldPos;`,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `#include <normal_fragment_maps>
vec2 wp = vWaterWorldPos.xz;
float w1 = sin(wp.x * 1.9 + uTime * 2.3) * cos(wp.y * 1.7 - uTime * 1.8);
float w2 = sin((wp.x + wp.y) * 3.4 - uTime * 2.9);
normal = normalize(normal + vec3(w1 * 0.055 + w2 * 0.03, w2 * 0.055 - w1 * 0.03, 0.0));`,
        )
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
float waterFresnel = pow(1.0 - clamp(dot(normalize(vNormal), normalize(vViewPosition)), 0.0, 1.0), 3.0);
totalEmissiveRadiance += uSkyHorizon * waterFresnel * 0.34;`,
        );
    };
  }

  public getNearbyBuildings(): BuildingFootprint[] {
    return this.activeBuildings;
  }

  public fillBuildingsNear(
    x: number,
    z: number,
    radius: number,
    out: BuildingFootprint[],
  ): BuildingFootprint[] {
    out.length = 0;
    for (let i = 0; i < this.activeBuildings.length; i++) {
      const b = this.activeBuildings[i];
      if (Math.abs(b.x - x) <= radius + b.halfW && Math.abs(b.z - z) <= radius + b.halfD) {
        out.push(b);
      }
    }
    return out;
  }

  public isOffRoadAt(x: number, z: number): boolean {
    const cx = Math.round(x / CHUNK_SIZE);
    const cz = Math.round(z / CHUNK_SIZE);
    const lx = x - cx * CHUNK_SIZE;
    const lz = z - cz * CHUNK_SIZE;
    if (this.biomeId === 'earth' && x > -56 && x < 56 && z > -72 && z < 36) {
      return false;
    }
    if (this.biomeId === 'earth' && Math.abs(x) < 58 && Math.abs(z + 1280) < 58) {
      return false;
    }
    const zone = getChunkZone(cx, cz, BIOMES[this.biomeId].openThreshold, this.worldSeed);
    if (zone === 'ocean' || zone === 'beach') {
      return x > 608 || cz !== 0;
    }
    const arms = getChunkRoadArms(cx, cz, this.worldSeed);
    const halfRoad = 19.2;
    const onNS = Math.abs(lx) <= halfRoad && ((lz <= 0 && arms.n) || (lz >= 0 && arms.s) || Math.abs(lz) <= halfRoad);
    const onEW = Math.abs(lz) <= halfRoad && ((lx <= 0 && arms.w) || (lx >= 0 && arms.e) || Math.abs(lx) <= halfRoad);
    if (onNS || onEW) return false;
    return zone === 'fields' || zone === 'park';
  }

  public getLandmarks(): WorldLandmark[] {
    return this.landmarks;
  }

  public getSpecialSpots(): SpecialSpotInfo[] {
    return this.specialSpots;
  }

  public getNearestSpecialSpot(x: number, z: number): { spot: SpecialSpotInfo; distance: number } | null {
    let best: SpecialSpotInfo | null = null;
    let bestDist = Infinity;
    for (let i = 0; i < this.specialSpots.length; i++) {
      const s = this.specialSpots[i];
      const d = Math.hypot(s.x - x, s.z - z);
      if (d < bestDist) {
        bestDist = d;
        best = s;
      }
    }
    return best ? { spot: best, distance: bestDist } : null;
  }

  public getNearestCitySpot(x: number, z: number): { spot: CitySpotInfo; distance: number } | null {
    let best: CitySpotInfo | null = null;
    let bestDist = Infinity;
    for (let i = 0; i < this.citySpots.length; i++) {
      const s = this.citySpots[i];
      const d = Math.hypot(s.x - x, s.z - z);
      if (d < bestDist) {
        bestDist = d;
        best = s;
      }
    }
    return best ? { spot: best, distance: bestDist } : null;
  }

  public isPointOnDrivableRoad(x: number, z: number): boolean {
    if (this.isInBeachNoTrafficZone(x, z)) return false;
    // Moscow Red Square & Reptiloid Plaza have trimmed roads — traffic yields outside plazas
    if (this.biomeId === 'earth') {
      if (x > -57 && x < 57 && z > -73 && z < 37) return false;
      if (Math.abs(x) < 59 && Math.abs(z + 1280) < 59) return false;
    }
    const biome = BIOMES[this.biomeId];
    const cx = Math.round(x / CHUNK_SIZE);
    const cz = Math.round(z / CHUNK_SIZE);
    const zone = getChunkZone(cx, cz, biome.openThreshold, this.worldSeed);
    if (zone === 'beach' || zone === 'ocean') return false;
    const lx = x - cx * CHUNK_SIZE;
    const lz = z - cz * CHUNK_SIZE;
    const arms = getChunkRoadArms(cx, cz, this.worldSeed);
    const halfW = 16.5;
    const onHub = Math.abs(lx) <= halfW && Math.abs(lz) <= halfW;
    const onNS = Math.abs(lx) <= halfW && ((lz < 0 && arms.n) || (lz > 0 && arms.s));
    const onEW = Math.abs(lz) <= halfW && ((lx < 0 && arms.w) || (lx > 0 && arms.e));
    if (!onHub && !onNS && !onEW) return false;
    if (cx === 1 && Math.abs(cz) <= 3 && !arms.w && Math.abs(x - getRiverCenterX(z)) <= RIVER_HALF_W + 2) {
      return false;
    }
    return true;
  }

  private isBlockedForPedestrian(x: number, z: number): boolean {
    if (this.isInBeachNoTrafficZone(x, z)) return true;
    if (this.biomeId === 'earth') {
      // Moscow Kremlin Wall, St. Basil, GUM footprints
      if (x > -54 && x < -42 && z > -53 && z < 33) return true;
      if (Math.abs(x) < 13 && z > -68 && z < -48) return true;
      if (x > 43 && x < 55 && z > -48 && z < 28) return true;
      // Reptiloid 4 ziggurats around (0, -1280)
      if (Math.abs(Math.abs(x) - 40) < 13.5 && Math.abs(Math.abs(z + 1280) - 38) < 13.5) return true;
    }
    return false;
  }

  public getNearestElevatorTower(x: number, z: number): { tower: ElevatorTowerInfo; distance: number } | null {
    let best: ElevatorTowerInfo | null = null;
    let bestDist = Infinity;
    for (let i = 0; i < this.elevatorTowers.length; i++) {
      const t = this.elevatorTowers[i];
      const d = Math.hypot(t.x - x, t.z - z);
      if (d < bestDist) {
        bestDist = d;
        best = t;
      }
    }
    return best ? { tower: best, distance: bestDist } : null;
  }

  public getElevatorTowerById(id: string): ElevatorTowerInfo | null {
    for (let i = 0; i < this.elevatorTowers.length; i++) {
      if (this.elevatorTowers[i].id === id) return this.elevatorTowers[i];
    }
    return null;
  }

  public getRooftopElevatorWorldPos(club: RooftopClubInfo): { x: number; y: number; z: number } {
    return { x: club.x + 13.8, y: club.y, z: club.z - 13.8 };
  }

  public getRooftopBinocularsWorldPos(club: RooftopClubInfo): { x: number; y: number; z: number } {
    return { x: club.x - 14.5, y: club.y, z: club.z + 14.5 };
  }

  public getWorldSeed(): number {
    return this.worldSeed;
  }

  public getNearestSerbosHouse(x: number, z: number): { name: string; distance: number } | null {
    if (!this.serbosGroup.visible) return null;
    const dDoor = Math.hypot(-282 - x, 285 - z);
    const dRoad = Math.hypot(-296 - x, 290 - z);
    return {
      name: 'Дом Сербоса',
      distance: Math.min(dDoor, dRoad),
    };
  }

  public getNearestCafe(x: number, z: number): { landmark: WorldLandmark; distance: number } | null {
    return this.getNearestLandmarkOfType(x, z, 'cafe');
  }

  public getNearestHotel(x: number, z: number): { landmark: WorldLandmark; distance: number } | null {
    return this.getNearestLandmarkOfType(x, z, 'hotel');
  }

  public getNearestObservatory(x: number, z: number): { landmark: WorldLandmark; distance: number } | null {
    return this.getNearestLandmarkOfType(x, z, 'observatory');
  }

  public getNearestCinema(x: number, z: number): { landmark: WorldLandmark; distance: number } | null {
    return this.getNearestLandmarkOfType(x, z, 'cinema');
  }

  public fillWorldPois(refX: number, refZ: number, out: WorldPoiInfo[]): WorldPoiInfo[] {
    out.length = 0;
    const seenIds = new Set<string>();

    for (let i = 0; i < this.elevatorTowers.length; i++) {
      const t = this.elevatorTowers[i];
      seenIds.add(t.id);
      out.push({
        id: t.id,
        category: 'aquapark',
        name: t.aquaparkName,
        subtitle: `Небоскрёб-лифт · ${t.rooftopName} (12 / 35 эт.)`,
        x: t.x,
        z: t.z,
        distanceM: Math.round(Math.hypot(t.x - refX, t.z - refZ)),
      });
    }

    for (let i = 0; i < this.landmarks.length; i++) {
      const l = this.landmarks[i];
      if (l.type === 'aquapark' || seenIds.has(l.id)) continue;
      seenIds.add(l.id);
      const category = l.type === 'cinema' ? 'cinema' : 'landmark';
      const subtitle =
        l.type === 'cinema'
          ? 'Кинотеатр 3D · Премьеры и попкорн'
          : l.type === 'cafe'
            ? 'Уютное кафе на проспекте'
            : l.type === 'hotel'
              ? 'Отель · Номер и отдых вдвоём'
              : l.type === 'observatory'
                ? 'Планетарий и купол звёзд'
                : 'Городская локация';
      out.push({
        id: l.id,
        category,
        name: l.name,
        subtitle,
        x: l.x,
        z: l.z,
        distanceM: Math.round(Math.hypot(l.x - refX, l.z - refZ)),
      });
    }

    for (let i = 0; i < this.specialSpots.length; i++) {
      const s = this.specialSpots[i];
      if (seenIds.has(s.id)) continue;
      seenIds.add(s.id);
      out.push({
        id: s.id,
        category: 'monument',
        name: s.name,
        subtitle: 'Главная достопримечательность',
        x: s.x,
        z: s.z,
        distanceM: Math.round(Math.hypot(s.x - refX, s.z - refZ)),
      });
    }

    if (this.biomeId === 'earth') {
      const earthBuiltins: { id: string; name: string; subtitle: string; x: number; z: number }[] = [
        { id: 'red_square', name: 'Красная площадь · Москва', subtitle: 'Кремль, Собор Василия Блаженного и ГУМ', x: 0, z: -10 },
        { id: 'serbos_house', name: 'Дом Сербоса у озера', subtitle: 'Уютный дом у берега озера', x: -292, z: 288 },
        { id: 'dome_edge', name: 'Край Земли · Ледяная стена', subtitle: 'Граница купола и проход на север', x: 0, z: -974 },
        { id: 'reptiloid_city', name: 'Город рептилоидов', subtitle: 'Тайный мегаполис за ледяной стеной', x: 0, z: -1280 },
      ];
      for (const eb of earthBuiltins) {
        if (!seenIds.has(eb.id)) {
          seenIds.add(eb.id);
          out.push({
            id: eb.id,
            category: 'monument',
            name: eb.name,
            subtitle: eb.subtitle,
            x: eb.x,
            z: eb.z,
            distanceM: Math.round(Math.hypot(eb.x - refX, eb.z - refZ)),
          });
        }
      }
    }

    for (let i = 0; i < this.citySpots.length; i++) {
      const cs = this.citySpots[i];
      if (seenIds.has(cs.id)) continue;
      if (cs.kind !== 'street_musician' && cs.kind !== 'conspiracy_terminal' && cs.kind !== 'observation_deck') continue;
      seenIds.add(cs.id);
      out.push({
        id: cs.id,
        category: 'monument',
        name: cs.name,
        subtitle: cs.actionLabel,
        x: cs.x,
        z: cs.z,
        distanceM: Math.round(Math.hypot(cs.x - refX, cs.z - refZ)),
      });
    }

    out.sort((a, b) => a.distanceM - b.distanceM);
    return out;
  }

  public getRoadGates(): RoadGateAnchor[] {
    return this.roadGates;
  }

  public getNearestFieldCenter(x: number, z: number): { x: number; z: number } | null {
    const biome = BIOMES[this.biomeId];
    const baseCx = Math.round(x / CHUNK_SIZE);
    const baseCz = Math.round(z / CHUNK_SIZE);
    let bestX = 0;
    let bestZ = 0;
    let bestDistSq = Infinity;
    for (let dx = -6; dx <= 6; dx++) {
      for (let dz = -6; dz <= 6; dz++) {
        const cx = baseCx + dx;
        const cz = baseCz + dz;
        if (getChunkZone(cx, cz, biome.openThreshold, this.worldSeed) !== 'fields') continue;
        const px = cx * CHUNK_SIZE;
        const pz = cz * CHUNK_SIZE;
        const dSq = (px - x) * (px - x) + (pz - z) * (pz - z);
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          bestX = px;
          bestZ = pz;
        }
      }
    }
    return bestDistSq < Infinity ? { x: bestX, z: bestZ } : null;
  }

  public findNearestParkCenter(x: number, z: number): { x: number; z: number } | null {
    const biome = BIOMES[this.biomeId];
    const baseCx = Math.round(x / CHUNK_SIZE);
    const baseCz = Math.round(z / CHUNK_SIZE);
    let bestX = 64;
    let bestZ = -384;
    let bestDistSq = Infinity;
    for (let dx = -5; dx <= 5; dx++) {
      for (let dz = -5; dz <= 5; dz++) {
        const cx = baseCx + dx;
        const cz = baseCz + dz;
        if (getChunkZone(cx, cz, biome.openThreshold, this.worldSeed) !== 'park') continue;
        // Skip Serbos lake house chunk (-1, 1) so protest rally is placed in a clean park grove
        if ((this.biomeId === 'earth' || this.biomeId === 'coruscant') && cx === -1 && cz === 1) continue;
        // Park tree grove quadrant [+92, -92] offset near road edge at (+64, -64)
        const px = cx * CHUNK_SIZE + 64;
        const pz = cz * CHUNK_SIZE - 64;
        const dSq = (px - x) * (px - x) + (pz - z) * (pz - z);
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          bestX = px;
          bestZ = pz;
        }
      }
    }
    return bestDistSq < Infinity ? { x: bestX, z: bestZ } : { x: 64, z: -384 };
  }

  public hitPedestrianAt(
    originX: number,
    originZ: number,
    dirX: number,
    dirZ: number,
    maxRange: number,
    coneWidth: number,
  ): { count: number; hitX: number; hitZ: number } {
    let count = 0;
    let hitX = originX;
    let hitZ = originZ;
    const activePeds = Math.floor(BIOMES[this.biomeId].pedCount * this.trafficScale);
    for (let i = 0; i < activePeds; i++) {
      const p = this.pedestrians[i];
      if (!p || p.knocked || this.isInBeachNoTrafficZone(p.x, p.z)) continue;
      const dx = p.x - originX;
      const dz = p.z - originZ;
      const forwardDist = dx * dirX + dz * dirZ;
      if (forwardDist < -0.5 || forwardDist > maxRange) continue;
      const sideDist = Math.abs(dx * -dirZ + dz * dirX);
      if (sideDist > coneWidth) continue;

      p.knocked = true;
      p.knockedTimer = 3.5;
      p.vx = dirX * 9.5 + (Math.random() - 0.5) * 3;
      p.vz = dirZ * 9.5 + (Math.random() - 0.5) * 3;
      p.vy = 6.5;
      p.spinX = (Math.random() - 0.5) * 12;
      p.spinZ = (Math.random() > 0.5 ? 1 : -1) * 10;
      hitX = p.x;
      hitZ = p.z;
      count++;
      if (count >= 2) break;
    }
    return { count, hitX, hitZ };
  }

  public getHangarAt(x: number, y: number, z: number): { id: string; name: string } | null {
    for (let i = 0; i < this.hangars.length; i++) {
      const h = this.hangars[i];
      if (
        Math.abs(x - h.x) <= h.halfW &&
        Math.abs(z - h.z) <= h.halfD &&
        y >= -1 &&
        y <= h.roofY
      ) {
        return { id: h.id, name: h.name };
      }
    }
    return null;
  }

  public getSkyGateAt(x: number, y: number, z: number): { id: string; name: string } | null {
    for (let i = 0; i < this.skyGates.length; i++) {
      const g = this.skyGates[i];
      if (Math.hypot(x - g.x, y - g.y) <= g.radius && Math.abs(z - g.z) <= 5.5) {
        return { id: g.id, name: g.name };
      }
    }
    return null;
  }

  public getRoadGateAt(x: number, y: number, z: number): { id: string; name: string } | null {
    if (y < -0.5 || y > 7.5) return null;
    for (let i = 0; i < this.roadGates.length; i++) {
      const g = this.roadGates[i];
      if (Math.hypot(x - g.x, z - g.z) <= g.radius) {
        return { id: g.id, name: g.name };
      }
    }
    return null;
  }

  private getNearestLandmarkOfType(
    x: number,
    z: number,
    type: WorldLandmark['type'],
  ): { landmark: WorldLandmark; distance: number } | null {
    let best: WorldLandmark | null = null;
    let bestDist = Infinity;
    for (let i = 0; i < this.landmarks.length; i++) {
      const lm = this.landmarks[i];
      if (lm.type !== type) continue;
      const d = Math.hypot(lm.x - x, lm.z - z);
      if (d < bestDist) {
        bestDist = d;
        best = lm;
      }
    }
    return best ? { landmark: best, distance: bestDist } : null;
  }

  public getZoneTypeAt(x: number, z: number): ChunkZoneType {
    const biome = BIOMES[this.biomeId];
    const cx = Math.round(x / CHUNK_SIZE);
    const cz = Math.round(z / CHUNK_SIZE);
    return getChunkZone(cx, cz, biome.openThreshold, this.worldSeed);
  }

  public isAtBeach(x: number, z: number): boolean {
    return x >= 445 && x <= 885 && Math.abs(z) <= 520;
  }

  public isInBeachNoTrafficZone(x: number, z: number): boolean {
    return x >= 360 && x <= 1050 && Math.abs(z) <= 580;
  }

  public isOverRiverBridge(x: number, z: number): boolean {
    const cx = Math.round(x / CHUNK_SIZE);
    if (cx !== 1) return false;
    const cz = Math.round(z / CHUNK_SIZE);
    const lz = z - cz * CHUNK_SIZE;
    if (Math.abs(lz) > 19.5) return false;
    const arms = getChunkRoadArms(cx, cz, this.worldSeed);
    if (!arms.w) return false;
    return Math.abs(x - getRiverCenterX(z)) <= RIVER_HALF_W + 5;
  }

  public fillWaterInfoAt(x: number, z: number, out: WaterSample): WaterSample {
    const cx = Math.round(x / CHUNK_SIZE);
    const cz = Math.round(z / CHUNK_SIZE);
    const zone = getChunkZone(cx, cz, BIOMES[this.biomeId].openThreshold, this.worldSeed);

    if (zone === 'ocean') {
      out.inWater = true;
      out.waterSurfaceY = WATER_SURFACE_Y;
      out.bedY = -22.0;
      out.depth = WATER_SURFACE_Y - out.bedY;
      out.isBeach = false;
      out.waterKind = 'ocean';
      return out;
    }

    if (zone === 'beach') {
      const bedY = computeBeachSlopeY(x);
      out.isBeach = true;
      out.waterSurfaceY = WATER_SURFACE_Y;
      out.bedY = bedY;
      out.inWater = x > 625.5 && bedY < WATER_SURFACE_Y;
      out.depth = out.inWater ? WATER_SURFACE_Y - bedY : 0;
      out.waterKind = out.inWater ? 'beach' : 'none';
      return out;
    }

    if (cx === 1) {
      const rX = getRiverCenterX(z);
      const dRiver = Math.abs(x - rX);
      if (dRiver <= RIVER_HALF_W + 2) {
        const u = THREE.MathUtils.clamp((RIVER_HALF_W + 2 - dRiver) / 6, 0, 1);
        const bedY = -0.12 - u * u * (3 - 2 * u) * 8.38;
        out.isBeach = false;
        out.waterSurfaceY = WATER_SURFACE_Y;
        out.bedY = bedY;
        out.inWater = bedY < WATER_SURFACE_Y;
        out.depth = out.inWater ? WATER_SURFACE_Y - bedY : 0;
        out.waterKind = out.inWater ? 'river' : 'none';
        return out;
      }
    }

    for (let i = 0; i < this.activeLakes.length; i++) {
      const lake = this.activeLakes[i];
      const dx = x - lake.x;
      const dz = z - lake.z;
      if (Math.abs(dx) <= LAKE_OUTER_R && Math.abs(dz) <= LAKE_OUTER_R * 0.85) {
        const bedY = computeLakeBedY(dx, dz);
        if (bedY < WATER_SURFACE_Y) {
          out.inWater = true;
          out.waterSurfaceY = WATER_SURFACE_Y;
          out.bedY = bedY;
          out.depth = WATER_SURFACE_Y - bedY;
          out.isBeach = false;
          out.waterKind = 'lake';
          return out;
        }
      }
    }

    out.inWater = false;
    out.waterSurfaceY = WATER_SURFACE_Y;
    out.bedY = 0;
    out.depth = 0;
    out.isBeach = false;
    out.waterKind = 'none';
    return out;
  }

  public isViaductOnlyAt(_x: number, _z: number): boolean {
    return false;
  }

  public isInCityAt(x: number, z: number): boolean {
    const zone = this.getZoneTypeAt(x, z);
    return zone === 'city' || zone === 'park';
  }

  public canWalkAt(_x: number, _z: number): boolean {
    return true;
  }

  public getRooftopClubs(): RooftopClubInfo[] {
    return this.rooftopClubs;
  }

  public getRooftopClubUnder(
    x: number,
    z: number,
    y: number,
    margin = 4.5,
  ): RooftopClubInfo | null {
    for (let i = 0; i < this.rooftopClubs.length; i++) {
      const c = this.rooftopClubs[i];
      if (
        Math.abs(x - c.x) <= c.halfW + margin &&
        Math.abs(z - c.z) <= c.halfD + margin &&
        y >= c.y - 4 &&
        y <= c.y + 38
      ) {
        return c;
      }
    }
    return null;
  }

  private readonly _zoneWater: WaterSample = {
    inWater: false,
    waterSurfaceY: WATER_SURFACE_Y,
    bedY: 0,
    depth: 0,
    isBeach: false,
    waterKind: 'none',
  };

  public getZoneLabel(pos: THREE.Vector3): string {
    const biome = BIOMES[this.biomeId];
    const cx = Math.round(pos.x / CHUNK_SIZE);
    const cz = Math.round(pos.z / CHUNK_SIZE);
    if (pos.y > 55) return `${this.planetName} · Облачный слой`;
    const ws = this.fillWaterInfoAt(pos.x, pos.z, this._zoneWater);
    if (ws.inWater && pos.y < WATER_SURFACE_Y - 0.1) {
      const d = Math.max(1, Math.round(WATER_SURFACE_Y - pos.y));
      return `${this.planetName} · Под водой (-${d} м)`;
    }
    if (ws.waterKind === 'river') return `${this.planetName} · Живописная река`;
    if (ws.waterKind === 'lake') return `${this.planetName} · Глубокое озеро`;
    if (ws.waterKind === 'ocean') return `${this.planetName} · Открытый океан`;
    if (this.isAtBeach(pos.x, pos.z)) return `${this.planetName} · Солнечный пляж`;
    if (this.biomeId === 'earth' && cx === 0 && cz <= -4) {
      return 'Земля · Город рептилоидов';
    }
    if (this.biomeId === 'earth' && cx === 0 && cz === -3) {
      return 'Земля · Ледяная стена и проход';
    }
    const zone = getChunkZone(cx, cz, biome.openThreshold, this.worldSeed);
    const suffix =
      zone === 'ocean'
        ? 'Открытый океан'
        : zone === 'beach'
          ? 'Солнечный пляж'
          : zone === 'viaduct'
            ? biome.openLabel.split(' · ')[1] ?? 'Небесный виадук'
            : zone === 'fields'
              ? biome.fieldsLabel.split(' · ')[1] ?? 'Поля и рощи'
              : zone === 'park'
                ? biome.parkLabel.split(' · ')[1] ?? 'Парковый проспект'
                : biome.label.split(' · ')[1] ?? 'Центральный сектор';
    return `${this.planetName} · ${suffix}`;
  }

  private rebuildChunks(centerCx: number, centerCz: number): void {
    this.lastChunkX = centerCx;
    this.lastChunkZ = centerCz;
    this.activeBuildings.length = 0;
    this.activeLakes.length = 0;
    this.landmarks.length = 0;
    this.specialSpots.length = 0;
    this.citySpots.length = 0;
    this.hangars.length = 0;
    this.skyGates.length = 0;
    this.roadGates.length = 0;
    this.rooftopClubs.length = 0;
    this.elevatorTowers.length = 0;
    this.cityCitizens.length = 0;
    for (let i = 0; i < this.rooftopPoolGroups.length; i++) {
      this.rooftopPoolGroups[i].group.visible = false;
    }

    const isEarth = this.biomeId === 'earth';
    this.moscowGroup.visible = false;
    this.serbosGroup.visible = false;
    this.domeEdgeGroup.visible = false;
    this.reptiloidGroup.visible = false;

    const biome = BIOMES[this.biomeId];
    const foliagePalette = this.getSeasonalFoliagePalette(biome);
    const sOff = this.worldSeed;
    const towerCounts = [0, 0, 0];
    const signCounts = new Array<number>(this.signMeshes.length).fill(0);
    let trimCount = 0;
    let domeCount = 0;
    let plazaCount = 0;
    let fieldCount = 0;
    let lakeBasinCount = 0;
    let hillCount = 0;
    let pondCount = 0;
    let seabedCount = 0;
    let waterCount = 0;
    let sandCount = 0;
    let beachSlopeCount = 0;
    let bridgeDeckCount = 0;
    let palmCount = 0;
    let umbrellaCount = 0;
    let loungerCount = 0;
    let pierCount = 0;
    let uwPropCount = 0;
    let treeCount = 0;
    let roadCount = 0;
    let bridgeCount = 0;
    let beaconCount = 0;
    let lampCount = 0;
    let kioskCount = 0;
    let benchCount = 0;
    let elevatorCount = 0;
    let stageCount = 0;
    let scopeCount = 0;
    let cafeCount = 0;
    let hotelCount = 0;
    let cinemaCount = 0;
    let obsCount = 0;
    let hangarCount = 0;
    let skyGateCount = 0;
    let roadGateCount = 0;
    let clubCount = 0;

    for (let gx = -this.gridRadius; gx <= this.gridRadius; gx++) {
      for (let gz = -this.gridRadius; gz <= this.gridRadius; gz++) {
        const cx = centerCx + gx;
        const cz = centerCz + gz;
        const originX = cx * CHUNK_SIZE;
        const originZ = cz * CHUNK_SIZE;
        const zone = getChunkZone(cx, cz, biome.openThreshold, sOff);
        const isNature = zone === 'fields' || zone === 'park';
        const arms = getChunkRoadArms(cx, cz, sOff);

        // 1. Open Ocean Chunks (cx >= 3, |cz| <= 3)
        if (zone === 'ocean') {
          if (seabedCount < MAX_SEABED_INSTANCES) {
            _dummy.position.set(originX, -23.0, originZ);
            _dummy.rotation.set(0, 0, 0);
            _dummy.scale.set(CHUNK_SIZE, 2, CHUNK_SIZE);
            _dummy.updateMatrix();
            this.seabedMesh.setMatrixAt(seabedCount++, _dummy.matrix);
          }
          if (waterCount < MAX_WATER_INSTANCES) {
            _dummy.position.set(originX, WATER_SURFACE_Y, originZ);
            _dummy.rotation.set(0, 0, 0);
            _dummy.scale.set(CHUNK_SIZE, 1, CHUNK_SIZE);
            _dummy.updateMatrix();
            this.waterMesh.setMatrixAt(waterCount++, _dummy.matrix);
          }
          if (Math.abs(gx) <= 2 && Math.abs(gz) <= 2) {
            const propColors = ['#1e3a5f', '#0f766e', '#115e59', '#334155', '#0e7490'];
            for (let p = 0; p < 6; p++) {
              if (uwPropCount >= MAX_UNDERWATER_PROP_INSTANCES) break;
              const px = originX + (hash2(cx, cz, 400 + p * 3) - 0.5) * 260;
              const pz = originZ + (hash2(cx, cz, 401 + p * 3) - 0.5) * 260;
              const sc = 0.85 + hash2(cx, cz, 402 + p * 3) * 1.65;
              _dummy.position.set(px, -22.0, pz);
              _dummy.rotation.set(0, hash2(cx, cz, 450 + p) * Math.PI * 2, 0);
              _dummy.scale.set(sc, sc * (0.8 + (p % 3) * 0.35), sc);
              _dummy.updateMatrix();
              this.underwaterPropMesh.setMatrixAt(uwPropCount, _dummy.matrix);
              this.underwaterPropMesh.setColorAt(
                uwPropCount,
                _color.set(propColors[(p + Math.abs(cx + cz)) % propColors.length]),
              );
              uwPropCount++;
            }
          }
          continue;
        }

        // 2. Sunny Coastal Beach Chunks (cx === 2, |cz| <= 1)
        if (zone === 'beach') {
          if (sandCount < MAX_SAND_INSTANCES) {
            _dummy.position.set(originX - 96, -2.14, originZ);
            _dummy.rotation.set(0, 0, 0);
            _dummy.scale.set(128, 4, CHUNK_SIZE);
            _dummy.updateMatrix();
            this.sandMesh.setMatrixAt(sandCount++, _dummy.matrix);
          }
          if (beachSlopeCount < MAX_BEACH_SLOPE_INSTANCES) {
            _dummy.position.set(originX + 64, 0, originZ);
            _dummy.rotation.set(0, 0, 0);
            _dummy.scale.set(1, 1, 1);
            _dummy.updateMatrix();
            this.beachSlopeMesh.setMatrixAt(beachSlopeCount++, _dummy.matrix);
          }
          if (waterCount < MAX_WATER_INSTANCES) {
            _dummy.position.set(originX + 69, WATER_SURFACE_Y, originZ);
            _dummy.rotation.set(0, 0, 0);
            _dummy.scale.set(182, 1, CHUNK_SIZE);
            _dummy.updateMatrix();
            this.waterMesh.setMatrixAt(waterCount++, _dummy.matrix);
          }
          if (arms.w && roadCount < MAX_ROAD_INSTANCES) {
            _dummy.position.set(originX - 96, -1.5, originZ);
            _dummy.rotation.set(0, Math.PI / 2, 0);
            _dummy.scale.set(36, 3, 128);
            _dummy.updateMatrix();
            this.roadMesh.setMatrixAt(roadCount++, _dummy.matrix);
            if (plazaCount < MAX_PLAZA_INSTANCES) {
              _dummy.position.set(604, -1.53, 0);
              _dummy.rotation.set(0, 0, 0);
              _dummy.scale.set(28, 3, 44);
              _dummy.updateMatrix();
              this.plazaMesh.setMatrixAt(plazaCount++, _dummy.matrix);
            }
          }

          // Palms along the dry sandy shore
          for (let p = 0; p < 10; p++) {
            if (palmCount >= MAX_PALM_INSTANCES) break;
            const px = 502 + hash2(cx, cz, 610 + p * 3) * 104;
            const pz = originZ + (hash2(cx, cz, 611 + p * 3) - 0.5) * 280;
            if (cz === 0 && Math.abs(pz) < 28) continue;
            const pScale = 0.85 + hash2(cx, cz, 612 + p * 3) * 0.45;
            const pYaw = hash2(cx, cz, 650 + p) * Math.PI * 2;
            _dummy.position.set(px, -0.14, pz);
            _dummy.rotation.set(0, pYaw, 0);
            _dummy.scale.setScalar(pScale);
            _dummy.updateMatrix();
            this.palmTrunkMesh.setMatrixAt(palmCount, _dummy.matrix);
            this.palmFrondMesh.setMatrixAt(palmCount, _dummy.matrix);
            palmCount++;
          }

          // Beach umbrellas & loungers
          const umbColors = ['#fb7185', '#38bdf8', '#fbbf24', '#34d399', '#f97316'];
          for (let u = 0; u < 6; u++) {
            if (umbrellaCount >= MAX_UMBRELLA_INSTANCES) break;
            const ux = 592 + hash2(cx, cz, 710 + u * 2) * 24;
            const uz = originZ + (u - 2.5) * 46 + (hash2(cx, cz, 711 + u * 2) - 0.5) * 14;
            if (cz === 0 && Math.abs(uz) < 28) continue;
            const uy = computeBeachSlopeY(ux);
            _dummy.position.set(ux, uy, uz);
            _dummy.rotation.set(0, hash2(cx, cz, 730 + u) * Math.PI, 0);
            _dummy.scale.setScalar(1.0);
            _dummy.updateMatrix();
            this.umbrellaPoleMesh.setMatrixAt(umbrellaCount, _dummy.matrix);
            this.umbrellaTopMesh.setMatrixAt(umbrellaCount, _dummy.matrix);
            this.umbrellaTopMesh.setColorAt(
              umbrellaCount,
              _color.set(umbColors[(u + Math.abs(cz)) % umbColors.length]),
            );
            umbrellaCount++;

            if (loungerCount < MAX_LOUNGER_INSTANCES) {
              _dummy.position.set(ux + 1.5, uy + 0.17, uz + 0.35);
              _dummy.rotation.set(0, Math.PI / 2, 0);
              _dummy.scale.setScalar(1.0);
              _dummy.updateMatrix();
              this.loungerMesh.setMatrixAt(loungerCount++, _dummy.matrix);
            }
          }

          // Wooden pier extending into turquoise water at cz === 0
          if (cz === 0 && pierCount + 1 < MAX_PIER_INSTANCES) {
            _dummy.position.set(632, 0.24, -28);
            _dummy.rotation.set(0, 0, 0);
            _dummy.scale.setScalar(1.0);
            _dummy.updateMatrix();
            this.pierMesh.setMatrixAt(pierCount++, _dummy.matrix);

            _dummy.position.set(674, 0.24, -28);
            _dummy.updateMatrix();
            this.pierMesh.setMatrixAt(pierCount++, _dummy.matrix);
          }

          // Coastal underwater coral & rocks along sloped seabed
          const coralColors = ['#0f766e', '#0891b2', '#e11d48', '#d97706', '#334155'];
          for (let c = 0; c < 6; c++) {
            if (uwPropCount >= MAX_UNDERWATER_PROP_INSTANCES) break;
            const rx = 665 + hash2(cx, cz, 770 + c * 2) * 115;
            const rz = originZ + (hash2(cx, cz, 771 + c * 2) - 0.5) * 260;
            const ry = computeBeachSlopeY(rx);
            const rsc = 0.7 + hash2(cx, cz, 790 + c) * 1.1;
            _dummy.position.set(rx, ry, rz);
            _dummy.rotation.set(0, hash2(cx, cz, 800 + c) * Math.PI * 2, 0);
            _dummy.scale.set(rsc, rsc, rsc);
            _dummy.updateMatrix();
            this.underwaterPropMesh.setMatrixAt(uwPropCount, _dummy.matrix);
            this.underwaterPropMesh.setColorAt(
              uwPropCount,
              _color.set(coralColors[c % coralColors.length]),
            );
            uwPropCount++;
          }
          continue;
        }

        const isRiverCol = cx === 1;
        if (isRiverCol) {
          // East half (x = 296..480) stays continuous plaza/field ground
          const eastTargetMesh = zone === 'city' || zone === 'viaduct' ? this.plazaMesh : this.fieldMesh;
          const eastY = zone === 'city' || zone === 'viaduct' ? -2.18 : -2.14;
          if (zone === 'city' || zone === 'viaduct') {
            if (plazaCount < MAX_PLAZA_INSTANCES) {
              _dummy.position.set(originX + 68, eastY, originZ);
              _dummy.rotation.set(0, 0, 0);
              _dummy.scale.set(184, 4, CHUNK_SIZE);
              _dummy.updateMatrix();
              eastTargetMesh.setMatrixAt(plazaCount++, _dummy.matrix);
            }
          } else if (fieldCount < MAX_FIELD_INSTANCES) {
            _dummy.position.set(originX + 68, eastY, originZ);
            _dummy.rotation.set(0, 0, 0);
            _dummy.scale.set(184, 4, CHUNK_SIZE);
            _dummy.updateMatrix();
            eastTargetMesh.setMatrixAt(fieldCount++, _dummy.matrix);
          }

          // West strip (x = 160..296) subdivided into 8 Z-strips carving the winding river channel
          for (let lz = -140; lz <= 140; lz += 40) {
            const sz = originZ + lz;
            const rX = getRiverCenterX(sz);
            const westEdge = rX - RIVER_HALF_W;
            const eastEdge = rX + RIVER_HALF_W;
            const westW = Math.max(4, westEdge - 160);
            const eastW = Math.max(4, 296 - eastEdge);

            if (zone === 'city' || zone === 'viaduct') {
              if (plazaCount + 2 <= MAX_PLAZA_INSTANCES) {
                _dummy.position.set(160 + westW * 0.5, eastY, sz);
                _dummy.rotation.set(0, 0, 0);
                _dummy.scale.set(westW, 4, 40);
                _dummy.updateMatrix();
                this.plazaMesh.setMatrixAt(plazaCount++, _dummy.matrix);

                _dummy.position.set(296 - eastW * 0.5, eastY, sz);
                _dummy.scale.set(eastW, 4, 40);
                _dummy.updateMatrix();
                this.plazaMesh.setMatrixAt(plazaCount++, _dummy.matrix);
              }
            } else if (fieldCount + 2 <= MAX_FIELD_INSTANCES) {
              _dummy.position.set(160 + westW * 0.5, eastY, sz);
              _dummy.rotation.set(0, 0, 0);
              _dummy.scale.set(westW, 4, 40);
              _dummy.updateMatrix();
              this.fieldMesh.setMatrixAt(fieldCount++, _dummy.matrix);

              _dummy.position.set(296 - eastW * 0.5, eastY, sz);
              _dummy.scale.set(eastW, 4, 40);
              _dummy.updateMatrix();
              this.fieldMesh.setMatrixAt(fieldCount++, _dummy.matrix);
            }

            if (seabedCount < MAX_SEABED_INSTANCES) {
              _dummy.position.set(rX, -9.5, sz);
              _dummy.rotation.set(0, 0, 0);
              _dummy.scale.set(RIVER_HALF_W * 2 + 8, 2, 42);
              _dummy.updateMatrix();
              this.seabedMesh.setMatrixAt(seabedCount++, _dummy.matrix);
            }
            if (waterCount < MAX_WATER_INSTANCES) {
              _dummy.position.set(rX, WATER_SURFACE_Y, sz);
              _dummy.rotation.set(0, 0, 0);
              _dummy.scale.set(RIVER_HALF_W * 2 + 6, 1, 42);
              _dummy.updateMatrix();
              this.waterMesh.setMatrixAt(waterCount++, _dummy.matrix);
            }
            if (Math.abs(gx) <= 1 && Math.abs(gz) <= 1 && uwPropCount < MAX_UNDERWATER_PROP_INSTANCES && (lz === -100 || lz === 60)) {
              _dummy.position.set(rX + (lz < 0 ? -6 : 6), -8.5, sz);
              _dummy.rotation.set(0, lz * 0.1, 0);
              _dummy.scale.setScalar(0.95);
              _dummy.updateMatrix();
              this.underwaterPropMesh.setMatrixAt(uwPropCount, _dummy.matrix);
              this.underwaterPropMesh.setColorAt(uwPropCount, _color.set('#334155'));
              uwPropCount++;
            }
          }
        } else if (zone === 'fields') {
          // Fields chunks are split into 4x 160x160 quadrants in the fields handler below so lake basins carve cleanly
        } else if ((zone === 'city' || zone === 'viaduct') && plazaCount < MAX_PLAZA_INSTANCES) {
          _dummy.position.set(originX, -2.18, originZ);
          _dummy.rotation.set(0, 0, 0);
          _dummy.scale.set(CHUNK_SIZE, 4, CHUNK_SIZE);
          _dummy.updateMatrix();
          this.plazaMesh.setMatrixAt(plazaCount++, _dummy.matrix);
        } else if (isNature && fieldCount < MAX_FIELD_INSTANCES) {
          _dummy.position.set(originX, -2.14, originZ);
          _dummy.rotation.set(0, 0, 0);
          _dummy.scale.set(CHUNK_SIZE, 4, CHUNK_SIZE);
          _dummy.updateMatrix();
          this.fieldMesh.setMatrixAt(fieldCount++, _dummy.matrix);
        } else if (plazaCount < MAX_PLAZA_INSTANCES) {
          _dummy.position.set(originX, -2.18, originZ);
          _dummy.rotation.set(0, 0, 0);
          _dummy.scale.set(CHUNK_SIZE, 4, CHUNK_SIZE);
          _dummy.updateMatrix();
          this.plazaMesh.setMatrixAt(plazaCount++, _dummy.matrix);
        }

        // Seed-driven connected non-overlapping road arms + central intersection hub
        const isRedSqChunk = isEarth && cx === 0 && cz === 0;
        const isRepSqChunk = isEarth && cx === 0 && cz === -4;
        const armLen = CHUNK_SIZE * 0.5 - 18; // 142m clear from 36x36 hub edge (prevents Z-fighting!)
        const armOffset = 18 + armLen * 0.5; // 89m

        if (!isRedSqChunk && !isRepSqChunk) {
          if (roadCount < MAX_ROAD_INSTANCES) {
            _dummy.position.set(originX, -1.5, originZ);
            _dummy.rotation.set(0, 0, 0);
            _dummy.scale.set(36, 3, 36);
            _dummy.updateMatrix();
            this.roadMesh.setMatrixAt(roadCount++, _dummy.matrix);
          }
          if (arms.n && roadCount < MAX_ROAD_INSTANCES) {
            _dummy.position.set(originX, -1.5, originZ - armOffset);
            _dummy.rotation.set(0, 0, 0);
            _dummy.scale.set(36, 3, armLen);
            _dummy.updateMatrix();
            this.roadMesh.setMatrixAt(roadCount++, _dummy.matrix);
          }
          if (arms.s && roadCount < MAX_ROAD_INSTANCES) {
            _dummy.position.set(originX, -1.5, originZ + armOffset);
            _dummy.rotation.set(0, 0, 0);
            _dummy.scale.set(36, 3, armLen);
            _dummy.updateMatrix();
            this.roadMesh.setMatrixAt(roadCount++, _dummy.matrix);
          }
          if (arms.e && roadCount < MAX_ROAD_INSTANCES) {
            _dummy.position.set(originX + armOffset, -1.5, originZ);
            _dummy.rotation.set(0, Math.PI / 2, 0);
            _dummy.scale.set(36, 3, armLen);
            _dummy.updateMatrix();
            this.roadMesh.setMatrixAt(roadCount++, _dummy.matrix);
          }
          if (arms.w && roadCount < MAX_ROAD_INSTANCES) {
            if (isRiverCol) {
              const rX = getRiverCenterX(originZ);
              const westLen = Math.max(4, rX - 24 - 160);
              const eastLen = Math.max(4, 302 - (rX + 24));
              _dummy.position.set(160 + westLen * 0.5, -1.5, originZ);
              _dummy.rotation.set(0, Math.PI / 2, 0);
              _dummy.scale.set(36, 3, westLen);
              _dummy.updateMatrix();
              this.roadMesh.setMatrixAt(roadCount++, _dummy.matrix);

              if (roadCount < MAX_ROAD_INSTANCES) {
                _dummy.position.set(302 - eastLen * 0.5, -1.5, originZ);
                _dummy.rotation.set(0, Math.PI / 2, 0);
                _dummy.scale.set(36, 3, eastLen);
                _dummy.updateMatrix();
                this.roadMesh.setMatrixAt(roadCount++, _dummy.matrix);
              }

              if (bridgeDeckCount < MAX_BRIDGE_DECK_INSTANCES) {
                _dummy.position.set(rX, 0.015, originZ);
                _dummy.rotation.set(0, 0, 0);
                _dummy.scale.set(1, 1, 1);
                _dummy.updateMatrix();
                this.bridgeDeckMesh.setMatrixAt(bridgeDeckCount++, _dummy.matrix);
              }
            } else {
              _dummy.position.set(originX - armOffset, -1.5, originZ);
              _dummy.rotation.set(0, Math.PI / 2, 0);
              _dummy.scale.set(36, 3, armLen);
              _dummy.updateMatrix();
              this.roadMesh.setMatrixAt(roadCount++, _dummy.matrix);
            }
          }
        } else if (isRedSqChunk) {
          // Stop roads cleanly at Moscow Red Square cobble boundary (x ∈ [-56, 56], z ∈ [-72, 36])
          if (arms.n && roadCount < MAX_ROAD_INSTANCES) {
            _dummy.position.set(0, -1.5, -116);
            _dummy.rotation.set(0, 0, 0);
            _dummy.scale.set(36, 3, 88);
            _dummy.updateMatrix();
            this.roadMesh.setMatrixAt(roadCount++, _dummy.matrix);
          }
          if (arms.s && roadCount < MAX_ROAD_INSTANCES) {
            _dummy.position.set(0, -1.5, 98);
            _dummy.rotation.set(0, 0, 0);
            _dummy.scale.set(36, 3, 124);
            _dummy.updateMatrix();
            this.roadMesh.setMatrixAt(roadCount++, _dummy.matrix);
          }
          if (arms.w && roadCount < MAX_ROAD_INSTANCES) {
            _dummy.position.set(-108, -1.5, 0);
            _dummy.rotation.set(0, Math.PI / 2, 0);
            _dummy.scale.set(36, 3, 104);
            _dummy.updateMatrix();
            this.roadMesh.setMatrixAt(roadCount++, _dummy.matrix);
          }
          if (arms.e && roadCount < MAX_ROAD_INSTANCES) {
            _dummy.position.set(108, -1.5, 0);
            _dummy.rotation.set(0, Math.PI / 2, 0);
            _dummy.scale.set(36, 3, 104);
            _dummy.updateMatrix();
            this.roadMesh.setMatrixAt(roadCount++, _dummy.matrix);
          }
        } else {
          // Stop roads cleanly outside Reptiloid Plaza ([-58, 58] around (0, -1280))
          const repLen = 102;
          const repOff = 58 + repLen * 0.5;
          if (arms.n && roadCount < MAX_ROAD_INSTANCES) {
            _dummy.position.set(originX, -1.5, originZ - repOff);
            _dummy.rotation.set(0, 0, 0);
            _dummy.scale.set(36, 3, repLen);
            _dummy.updateMatrix();
            this.roadMesh.setMatrixAt(roadCount++, _dummy.matrix);
          }
          if (arms.s && roadCount < MAX_ROAD_INSTANCES) {
            _dummy.position.set(originX, -1.5, originZ + repOff);
            _dummy.rotation.set(0, 0, 0);
            _dummy.scale.set(36, 3, repLen);
            _dummy.updateMatrix();
            this.roadMesh.setMatrixAt(roadCount++, _dummy.matrix);
          }
          if (arms.w && roadCount < MAX_ROAD_INSTANCES) {
            _dummy.position.set(originX - repOff, -1.5, originZ);
            _dummy.rotation.set(0, Math.PI / 2, 0);
            _dummy.scale.set(36, 3, repLen);
            _dummy.updateMatrix();
            this.roadMesh.setMatrixAt(roadCount++, _dummy.matrix);
          }
          if (arms.e && roadCount < MAX_ROAD_INSTANCES) {
            _dummy.position.set(originX + repOff, -1.5, originZ);
            _dummy.rotation.set(0, Math.PI / 2, 0);
            _dummy.scale.set(36, 3, repLen);
            _dummy.updateMatrix();
            this.roadMesh.setMatrixAt(roadCount++, _dummy.matrix);
          }
        }

        if (Math.abs(gx) <= 1 && Math.abs(gz) <= 1 && zone !== 'fields') {
          for (let lz = -110; lz <= 110; lz += 55) {
            if (Math.abs(lz) < 24) continue;
            for (const side of [-19.2, 19.2]) {
              const lampX = originX + side;
              const lampZ = originZ + lz;
              if (isRiverCol && Math.abs(lampX - getRiverCenterX(lampZ)) < RIVER_HALF_W + 6) continue;
              if (lampCount < MAX_LAMP_INSTANCES) {
                _dummy.position.set(lampX, 3.1, lampZ);
                _dummy.rotation.set(0, 0, 0);
                _dummy.scale.set(1, 1, 1);
                _dummy.updateMatrix();
                this.lampPoleMesh.setMatrixAt(lampCount, _dummy.matrix);

                _dummy.position.set(originX + side * 0.96, 6.2, lampZ);
                _dummy.updateMatrix();
                this.lampGlowMesh.setMatrixAt(lampCount, _dummy.matrix);
                lampCount++;
              }
            }
          }
        }

        if (trimCount + 2 <= MAX_ACCENT_INSTANCES && (zone === 'city' || zone === 'viaduct')) {
          _dummy.position.set(originX - 18, -48, originZ - 18);
          _dummy.rotation.set(0, 0, 0);
          _dummy.scale.set(5, 92, 5);
          _dummy.updateMatrix();
          this.trimMesh.setMatrixAt(trimCount++, _dummy.matrix);

          _dummy.position.set(originX + 18, -48, originZ + 18);
          _dummy.scale.set(5, 92, 5);
          _dummy.updateMatrix();
          this.trimMesh.setMatrixAt(trimCount++, _dummy.matrix);
        }

        if (zone === 'viaduct') {
          if (hash2(cx, cz, 19) > 0.25 && bridgeCount < MAX_BRIDGE_INSTANCES) {
            _dummy.position.set(originX, 26, originZ);
            _dummy.rotation.set(0, 0, 0);
            _dummy.scale.set(54, 3.2, 6);
            _dummy.updateMatrix();
            this.bridgeMesh.setMatrixAt(bridgeCount++, _dummy.matrix);
          }
          continue;
        }

        if (zone === 'fields') {
          // Open countryside: rolling hills, deep swimmable lakes, and forest groves
          const quadOffsets = [
            [-80, -80],
            [80, -80],
            [-80, 80],
            [80, 80],
          ];
          for (let q = 0; q < quadOffsets.length; q++) {
            const [qx, qz] = quadOffsets[q];
            const bx = originX + qx;
            const bz = originZ + qz;
            const seedBase = q * 37;
            const rType = hash2(cx, cz, seedBase + 1);
            const nearRiverQuad = isRiverCol && qx < 0;

            let hillW = 0;
            let hillH = 0;
            let hasHill = false;
            let hasLake = false;

            if (!nearRiverQuad && rType < 0.2 && pondCount < MAX_POND_INSTANCES && lakeBasinCount < MAX_LAKE_BASIN_INSTANCES) {
              hasLake = true;
              _dummy.position.set(bx, 0, bz);
              _dummy.rotation.set(0, 0, 0);
              _dummy.scale.set(1, 1, 1);
              _dummy.updateMatrix();
              this.lakeBasinMesh.setMatrixAt(lakeBasinCount++, _dummy.matrix);
              this.activeLakes.push({ x: bx, z: bz });

              _dummy.position.set(bx, WATER_SURFACE_Y, bz);
              _dummy.rotation.set(0, 0, 0);
              _dummy.scale.set(31.2, 1, 31.2 * 0.85);
              _dummy.updateMatrix();
              this.pondMesh.setMatrixAt(pondCount++, _dummy.matrix);
            } else {
              if (!isRiverCol && fieldCount < MAX_FIELD_INSTANCES) {
                _dummy.position.set(bx, -2.14, bz);
                _dummy.rotation.set(0, 0, 0);
                _dummy.scale.set(160, 4, 160);
                _dummy.updateMatrix();
                this.fieldMesh.setMatrixAt(fieldCount++, _dummy.matrix);
              }
              if (rType > 0.62 && !nearRiverQuad && hillCount < MAX_HILL_INSTANCES) {
                hillW = 26 + hash2(cx, cz, seedBase + 2) * 28;
                hillH = 12 + hash2(cx, cz, seedBase + 3) * 22;
                hasHill = true;
                _dummy.position.set(bx, -2, bz);
                _dummy.rotation.set(0, hash2(cx, cz, seedBase + 4) * Math.PI, 0);
                _dummy.scale.set(hillW, hillH, hillW * 0.85);
                _dummy.updateMatrix();
                this.hillMesh.setMatrixAt(hillCount++, _dummy.matrix);

                if (Math.abs(gx) <= 1 && Math.abs(gz) <= 1) {
                  this.activeBuildings.push({
                    x: bx,
                    z: bz,
                    halfW: hillW * 0.65,
                    halfD: hillW * 0.55,
                    height: hillH,
                  });
                }
              }
            }

            // Dense groves in near 3x3 chunks, sparser landmark trees on outer horizon chunks
            const isNearChunk = Math.abs(gx) <= 1 && Math.abs(gz) <= 1;
            const treesInQuad = !isNearChunk ? 3 : hasLake ? 5 : 9;
            for (let t = 0; t < treesInQuad; t++) {
              if (treeCount >= MAX_TREE_INSTANCES) break;
              const ox = (hash2(cx, cz, seedBase + 20 + t * 2) - 0.5) * 104;
              const oz = (hash2(cx, cz, seedBase + 21 + t * 2) - 0.5) * 104;
              const tx = bx + ox;
              const tz = bz + oz;
              if (Math.abs(tx - originX) < 24 || Math.abs(tz - originZ) < 24) continue;
              if (hasLake && Math.hypot(ox, oz / 0.85) < 34) continue;
              if (isRiverCol && Math.abs(tx - getRiverCenterX(tz)) < RIVER_HALF_W + 8) continue;

              let treeY = -0.2;
              if (hasHill) {
                const rNormSq = (ox / hillW) * (ox / hillW) + (oz / (hillW * 0.85)) * (oz / (hillW * 0.85));
                if (rNormSq < 0.85) {
                  treeY = Math.sqrt(Math.max(0, 1 - rNormSq)) * hillH - 2.4;
                }
              }

              const ts = 0.72 + hash2(cx, cz, seedBase + 60 + t) * 0.85;
              const tyaw = hash2(cx, cz, seedBase + 80 + t) * Math.PI * 2;
              _dummy.position.set(tx, treeY, tz);
              _dummy.rotation.set(0, tyaw, 0);
              _dummy.scale.set(ts, ts * (0.9 + hash2(cx, cz, seedBase + 95 + t) * 0.35), ts);
              _dummy.updateMatrix();
              this.treeTrunkMesh.setMatrixAt(treeCount, _dummy.matrix);
              this.treeCanopyMesh.setMatrixAt(treeCount, _dummy.matrix);
              const fCol = foliagePalette[Math.floor(hash2(cx, cz, seedBase + 110 + t) * 4) % 4];
              this.treeCanopyMesh.setColorAt(treeCount, _color.set(fCol));
              treeCount++;
            }
          }
          continue;
        }

        // Special Landmark hooks per chunk
        const isRedSquareChunk = isEarth && cx === 0 && cz === 0;
        const isSerbosChunk = (isEarth || this.biomeId === 'coruscant') && cx === -1 && cz === 1;
        const isDomeEdgeChunk = isEarth && cx === 0 && cz === -3;
        const isReptiloidChunk = isEarth && cx === 0 && cz === -4;

        if (isRedSquareChunk) {
          this.moscowGroup.visible = true;
          this.specialSpots.push({
            id: 'red_square',
            kind: 'red_square',
            name: 'Красная площадь · Москва',
            actionLabel: 'Осмотреть Красную площадь',
            x: 0,
            z: -10,
          });
          if (Math.abs(gx) <= 1 && Math.abs(gz) <= 1) {
            // Kremlin wall, St. Basil's, GUM colliders (leave open square clear!)
            this.activeBuildings.push(
              { x: -48, z: -10, halfW: 5.5, halfD: 42, height: 22 },
              { x: 0, z: -58, halfW: 11.5, halfD: 8.5, height: 24 },
              { x: 49, z: -10, halfW: 5, halfD: 37, height: 15 },
            );
          }
        }

        if (isSerbosChunk) {
          this.serbosGroup.visible = true;
          this.specialSpots.push({
            id: 'serbos_house',
            kind: 'serbos_house',
            name: 'Дом Сербоса у озера',
            actionLabel: 'Зайти к Сербосу',
            x: -292,
            z: 288,
          });
          if (Math.abs(gx) <= 1 && Math.abs(gz) <= 1) {
            this.activeBuildings.push({
              x: -282,
              z: 274,
              halfW: 7.4,
              halfD: 6.0,
              height: 11,
            });
          }
        }

        if (isDomeEdgeChunk) {
          this.domeEdgeGroup.visible = true;
          this.specialSpots.push({
            id: 'dome_edge',
            kind: 'dome_edge',
            name: 'Край Земли · Проход за стену',
            actionLabel: 'Изучить Ледяной проход',
            x: 0,
            z: -974,
          });
          if (Math.abs(gx) <= 1 && Math.abs(gz) <= 1) {
            // Split wall into West & East wings so the central North-South highway drives cleanly through x=0!
            this.activeBuildings.push(
              { x: -128, z: -998, halfW: 102.5, halfD: 6.5, height: 26 },
              { x: 128, z: -998, halfW: 102.5, halfD: 6.5, height: 26 },
            );
          }
        }

        if (isReptiloidChunk) {
          this.reptiloidGroup.visible = true;
          this.specialSpots.push({
            id: 'reptiloid_city',
            kind: 'reptiloid_city',
            name: 'Город рептилоидов',
            actionLabel: 'Исследовать Город рептилоидов',
            x: 0,
            z: -1280,
          });
          if (Math.abs(gx) <= 1 && Math.abs(gz) <= 1) {
            this.activeBuildings.push(
              { x: -40, z: -1318, halfW: 12, halfD: 12, height: 34 },
              { x: 40, z: -1318, halfW: 12, halfD: 12, height: 34 },
              { x: -40, z: -1242, halfW: 12, halfD: 12, height: 34 },
              { x: 40, z: -1242, halfW: 12, halfD: 12, height: 34 },
            );
          }
        }

        // 'city' or 'park'
        const isPark = zone === 'park';
        if (isPark && !isSerbosChunk) {
          // Roadside park trees along the avenues
          for (let rz = -125; rz <= 125; rz += 32) {
            if (Math.abs(rz) < 26) continue;
            for (const side of [-23.5, 23.5]) {
              if (treeCount < MAX_TREE_INSTANCES) {
                const ts = 0.85 + hash2(cx, cz, rz + side) * 0.45;
                _dummy.position.set(originX + side, -0.1, originZ + rz);
                _dummy.rotation.set(0, hash2(cx, cz, rz * 3 + side) * Math.PI, 0);
                _dummy.scale.setScalar(ts);
                _dummy.updateMatrix();
                this.treeTrunkMesh.setMatrixAt(treeCount, _dummy.matrix);
                this.treeCanopyMesh.setMatrixAt(treeCount, _dummy.matrix);
                const fCol = foliagePalette[Math.floor(hash2(cx, cz, rz + 71) * 4) % 4];
                this.treeCanopyMesh.setColorAt(treeCount, _color.set(fCol));
                treeCount++;
              }
            }
          }
        }

        const quadOffsets: [number, number][] =
          isReptiloidChunk
            ? []
            : isRedSquareChunk
              ? [[92, 92]]
              : isSerbosChunk
                ? [
                    [-92, -92],
                    [-92, 92],
                    [92, 92],
                  ]
                : [
                    [-92, -92],
                    [92, -92],
                    [-92, 92],
                    [92, 92],
                  ];

        for (let q = 0; q < quadOffsets.length; q++) {
          const [qx, qz] = quadOffsets[q];
          const bx = originX + qx;
          const bz = originZ + qz;
          const seedBase = q * 31;

          // Keep the winding river channel clear in cx === 1
          if (isRiverCol && Math.abs(bx - getRiverCenterX(bz)) < RIVER_HALF_W + 42) {
            continue;
          }

          // In park districts, alternate low sleek villas with small park groves
          if (isPark && q % 2 === 1) {
            for (let t = 0; t < 6; t++) {
              if (treeCount >= MAX_TREE_INSTANCES) break;
              const tx = bx + (hash2(cx, cz, seedBase + 40 + t) - 0.5) * 84;
              const tz = bz + (hash2(cx, cz, seedBase + 50 + t) - 0.5) * 84;
              if (isRiverCol && Math.abs(tx - getRiverCenterX(tz)) < RIVER_HALF_W + 8) continue;
              const ts = 0.85 + hash2(cx, cz, seedBase + 70 + t) * 0.7;
              _dummy.position.set(tx, -0.1, tz);
              _dummy.rotation.set(0, t * 1.1, 0);
              _dummy.scale.setScalar(ts);
              _dummy.updateMatrix();
              this.treeTrunkMesh.setMatrixAt(treeCount, _dummy.matrix);
              this.treeCanopyMesh.setMatrixAt(treeCount, _dummy.matrix);
              const fCol = foliagePalette[(t + q) % 4];
              this.treeCanopyMesh.setColorAt(treeCount, _color.set(fCol));
              treeCount++;
            }
            continue;
          }

          const rStyle = Math.floor(hash2(cx, cz, seedBase + 1) * 3) % 3;
          const rHeight = hash2(cx, cz, seedBase + 2);
          const rWidth = hash2(cx, cz, seedBase + 3);
          const rSpire = hash2(cx, cz, seedBase + 4);

          const heightMult = isPark ? 0.36 : 1.0;
          const baseW = (isPark ? 48 : 74) + rWidth * (isPark ? 22 : 36);
          const baseD = (isPark ? 48 : 74) + hash2(cx, cz, seedBase + 5) * (isPark ? 22 : 36);
          let tier1H = (55 + rHeight * 90) * biome.heightScale * heightMult;
          let tier2H = (35 + rSpire * 75) * biome.heightScale * heightMult;

          const guaranteedHubChunk =
            (cx === 0 && cz === 0) ||
            (cx === 0 && cz === 1) ||
            (cx === 1 && cz === 0) ||
            (cx === -1 && cz === 0);
          const wantsClub =
            !isPark &&
            !isSerbosChunk &&
            !isReptiloidChunk &&
            q === 0 &&
            Math.abs(gx) <= 1 &&
            Math.abs(gz) <= 1 &&
            clubCount < this.rooftopPoolGroups.length &&
            (guaranteedHubChunk || hash2(cx, cz, sOff + 733) > 0.25);

          if (wantsClub) {
            const rawTotal = Math.max(1, tier1H + tier2H);
            const targetH = THREE.MathUtils.clamp(rawTotal, isEarth ? 92 : 96, isEarth ? 132 : 138);
            const s = targetH / rawTotal;
            tier1H *= s;
            tier2H *= s;
          }

          if (Math.abs(gx) <= 1 && Math.abs(gz) <= 1) {
            this.activeBuildings.push({
              x: bx,
              z: bz,
              halfW: baseW * 0.5,
              halfD: baseD * 0.5,
              height: tier1H + tier2H,
            });
          }

          const podiumFullH = tier1H + 95;
          if (towerCounts[rStyle] < MAX_TOWER_INSTANCES) {
            _dummy.position.set(bx, -95 + podiumFullH * 0.5, bz);
            _dummy.rotation.set(0, 0, 0);
            _dummy.scale.set(baseW, podiumFullH, baseD);
            _dummy.updateMatrix();
            this.towerMeshes[rStyle].setMatrixAt(towerCounts[rStyle]++, _dummy.matrix);
          }

          const upperStyle = (rStyle + 1) % 3;
          const w2 = baseW * 0.64;
          const d2 = baseD * 0.64;
          if (towerCounts[upperStyle] < MAX_TOWER_INSTANCES) {
            _dummy.position.set(bx, tier1H + tier2H * 0.5, bz);
            _dummy.rotation.set(0, 0, 0);
            _dummy.scale.set(w2, tier2H, d2);
            _dummy.updateMatrix();
            this.towerMeshes[upperStyle].setMatrixAt(towerCounts[upperStyle]++, _dummy.matrix);
          }

          const totalH = tier1H + tier2H;

          if (wantsClub) {
            const clubNames = [
              'Клуб на крыше «Горизонт»',
              'Скай-бассейн «Оазис»',
              'Неон-терраса «Мираж»',
              'Руфтоп-клуб «Зенит»',
            ];
            const clubName = clubNames[(Math.abs(cx * 5 + cz * 3) + clubCount) % clubNames.length];
            const poolObj = this.rooftopPoolGroups[clubCount];
            poolObj.group.position.set(bx, totalH, bz);
            poolObj.group.visible = true;
            const clubInfo: RooftopClubInfo = {
              id: `club_${cx}_${cz}`,
              name: clubName,
              x: bx,
              y: totalH,
              z: bz,
              halfW: Math.max(17, Math.min(w2 * 0.47, 22)),
              halfD: Math.max(17, Math.min(d2 * 0.47, 22)),
            };
            this.rooftopClubs.push(clubInfo);
            clubCount++;

            // Ground-floor Express Elevator Lobby facing the main road -> Street / Aquapark (12th fl) / Rooftop (35th fl)
            if (elevatorCount < MAX_ELEVATOR_KIOSK_INSTANCES) {
              const roadSide = bx > originX ? 1 : -1;
              const elevX = originX + roadSide * 22.8;
              const elevZ = bz;
              _dummy.position.set(elevX, 1.9, elevZ);
              _dummy.rotation.set(0, 0, 0);
              _dummy.scale.set(1, 1, 1);
              _dummy.updateMatrix();
              this.elevatorFrameMesh.setMatrixAt(elevatorCount, _dummy.matrix);

              _dummy.position.set(elevX - roadSide * 1.65, 1.65, elevZ);
              _dummy.updateMatrix();
              this.elevatorGlowMesh.setMatrixAt(elevatorCount, _dummy.matrix);
              elevatorCount++;

              // Bright Aquapark + Elevator billboard above lobby & high on skyscraper facade!
              const aqSignIdx = Math.min(8, this.signMeshes.length - 1);
              if (this.signMeshes[aqSignIdx] && signCounts[aqSignIdx] < MAX_SIGN_PER_STYLE) {
                _dummy.position.set(elevX - roadSide * 1.85, 5.8, elevZ);
                _dummy.rotation.set(0, roadSide > 0 ? -Math.PI / 2 : Math.PI / 2, 0);
                _dummy.scale.set(0.55, 0.55, 1);
                _dummy.updateMatrix();
                this.signMeshes[aqSignIdx].setMatrixAt(signCounts[aqSignIdx]++, _dummy.matrix);
              }
              if (this.signMeshes[aqSignIdx] && signCounts[aqSignIdx] < MAX_SIGN_PER_STYLE) {
                _dummy.position.set(bx - roadSide * (baseW * 0.5 + 0.7), 30, elevZ);
                _dummy.rotation.set(0, roadSide > 0 ? -Math.PI / 2 : Math.PI / 2, 0);
                _dummy.scale.set(1.25, 1.25, 1);
                _dummy.updateMatrix();
                this.signMeshes[aqSignIdx].setMatrixAt(signCounts[aqSignIdx]++, _dummy.matrix);
              }

              const aquaparkNames = [
                'Крытый аквапарк «Акватория»',
                'Аквапарк «Неон-Волна»',
                'Скай-Аквапарк «Лагуна»',
                'Аквапарк «Кристалл-Спа»',
              ];
              const aqName = aquaparkNames[(Math.abs(cx * 3 + cz * 7) + elevatorCount) % aquaparkNames.length];
              const towerId = `tower_${cx}_${cz}`;
              this.elevatorTowers.push({
                id: towerId,
                name: `Лифт · ${clubName}`,
                aquaparkName: aqName,
                rooftopName: clubName,
                x: elevX - roadSide * 3.4,
                z: elevZ,
                club: clubInfo,
              });
              this.landmarks.push({
                id: towerId,
                type: 'aquapark',
                name: `${aqName} (Лифт)`,
                x: elevX - roadSide * 3.4,
                z: elevZ,
              });
            }
          } else {
            if (rSpire <= biome.domeChance && domeCount < MAX_DOME_INSTANCES) {
              const domeR = baseW * 0.27;
              _dummy.position.set(bx, totalH - 1, bz);
              _dummy.rotation.set(0, 0, 0);
              _dummy.scale.set(domeR, domeR * 0.72, domeR);
              _dummy.updateMatrix();
              this.domeMesh.setMatrixAt(domeCount++, _dummy.matrix);
            }

            if (!isPark && rSpire > biome.domeChance && trimCount < MAX_ACCENT_INSTANCES) {
              const needleH = 18 + rSpire * 34;
              _dummy.position.set(bx, totalH + needleH * 0.5, bz);
              _dummy.rotation.set(0, 0, 0);
              _dummy.scale.set(4.5, needleH, 4.5);
              _dummy.updateMatrix();
              this.trimMesh.setMatrixAt(trimCount++, _dummy.matrix);

              if (beaconCount < MAX_BEACON_INSTANCES) {
                _dummy.position.set(bx, totalH + needleH + 1.2, bz);
                _dummy.scale.setScalar(1.3);
                _dummy.updateMatrix();
                _color.set(rSpire > 0.7 ? biome.beaconColors[0] : biome.beaconColors[1]);
                this.beaconMesh.setMatrixAt(beaconCount, _dummy.matrix);
                this.beaconMesh.setColorAt(beaconCount, _color);
                beaconCount++;
              }
            }
          }

          if (biome.showSigns && !isPark && Math.abs(gx) <= 1 && Math.abs(gz) <= 1 && this.signMeshes.length > 0) {
            const sIdx = Math.floor(hash2(cx, cz, seedBase + 11) * this.signMeshes.length) % this.signMeshes.length;
            if (signCounts[sIdx] < MAX_SIGN_PER_STYLE) {
              const faceTowardX = q % 2 === 0 ? 1 : -1;
              const signX = bx + faceTowardX * (baseW * 0.5 + 0.6);
              const signY = 12 + hash2(cx, cz, seedBase + 12) * 18;
              _dummy.position.set(signX, signY, bz);
              _dummy.rotation.set(0, faceTowardX > 0 ? Math.PI / 2 : -Math.PI / 2, 0);
              _dummy.scale.set(1.1, 1.1, 1);
              _dummy.updateMatrix();
              this.signMeshes[sIdx].setMatrixAt(signCounts[sIdx]++, _dummy.matrix);
            }
          }
        }

        // Street-level City Life: Roadside Conspiracy Monitors, Sidewalk Benches + Sitters, Musicians, Telescopes, Kiosks & Terminals
        if ((zone === 'city' || isPark) && Math.abs(gx) <= 1 && Math.abs(gz) <= 1 && !isSerbosChunk && !isReptiloidChunk) {
          // 1. Eye-level Conspiracy Digital Monitors facing the boulevard (weighted toward first 6 conspiracy signs)
          const totemCount = isRedSquareChunk ? 1 : zone === 'city' ? 2 : 1;
          for (let tm = 0; tm < totemCount; tm++) {
            const side = tm % 2 === 0 ? 1 : -1;
            const tz = originZ + (isRedSquareChunk ? 64 : tm === 0 ? -42 : 46);
            const tx = originX + side * 21.6;
            if (isRiverCol && Math.abs(tx - getRiverCenterX(tz)) < RIVER_HALF_W + 8) continue;
            const sIdx = Math.floor(hash2(cx, cz, sOff + 820 + tm) * Math.min(6, this.signMeshes.length));
            if (signCounts[sIdx] < MAX_SIGN_PER_STYLE) {
              if (trimCount < MAX_ACCENT_INSTANCES) {
                _dummy.position.set(tx + side * 0.15, 2.2, tz);
                _dummy.rotation.set(0, 0, 0);
                _dummy.scale.set(0.32, 4.4, 0.32);
                _dummy.updateMatrix();
                this.trimMesh.setMatrixAt(trimCount++, _dummy.matrix);
              }
              _dummy.position.set(tx, 3.85, tz);
              _dummy.rotation.set(0, side > 0 ? -Math.PI / 2 : Math.PI / 2, 0);
              _dummy.scale.set(0.42, 0.42, 1);
              _dummy.updateMatrix();
              this.signMeshes[sIdx].setMatrixAt(signCounts[sIdx]++, _dummy.matrix);
            }
          }

          // 2. Sidewalk Benches + Ambient Seated Citizens along road edge
          const citizenColors = ['#f472b6', '#38bdf8', '#fbbf24', '#34d399', '#a78bfa', '#f97316'];
          for (let b = 0; b < 3 && benchCount < MAX_BENCH_INSTANCES; b++) {
            const side = b % 2 === 0 ? -1 : 1;
            const bxS = originX + side * 20.6;
            const bzS = isRedSquareChunk ? originZ + 48 + b * 36 : originZ - 72 + b * 68;
            if (isRiverCol && Math.abs(bxS - getRiverCenterX(bzS)) < RIVER_HALF_W + 8) continue;
            _dummy.position.set(bxS, 0.24, bzS);
            _dummy.rotation.set(0, 0, 0);
            _dummy.scale.set(1, 1, 1);
            _dummy.updateMatrix();
            this.benchMesh.setMatrixAt(benchCount++, _dummy.matrix);

            if (
              this.cityCitizens.length < MAX_CITIZEN_INSTANCES &&
              (b % 2 === 0 || (cx === 0 && cz === 0))
            ) {
              this.cityCitizens.push({
                mode: 'sit',
                x: bxS - side * 0.05,
                y: 0.48,
                z: bzS + (b === 0 ? -0.35 : 0.3),
                yaw: side > 0 ? -Math.PI / 2 : Math.PI / 2,
                phase: b * 1.9 + cx * 0.7 + cz * 1.1,
                scale: 0.94 + (b % 3) * 0.05,
                color: citizenColors[(Math.abs(cx + cz) + b) % citizenColors.length],
              });
            }
          }

          // 3. Interactive Street Kiosk / Conspiracy Terminal / Street Informant / Street Musician / Telescope Observation Point
          if (kioskCount < MAX_KIOSK_INSTANCES && !isRedSquareChunk) {
            const kSide = (cx + cz) % 2 === 0 ? 1 : -1;
            const kx = originX + kSide * 22.8;
            const kz = originZ + 28;
            if (!(isRiverCol && Math.abs(kx - getRiverCenterX(kz)) < RIVER_HALF_W + 8)) {
              const kindPick = Math.abs(cx * 3 + cz * 5 + sOff) % 5;
              if (kindPick === 3 && stageCount < MAX_STAGE_INSTANCES) {
                // Street Musician Corner Stage
                _dummy.position.set(kx, 0.17, kz);
                _dummy.rotation.set(0, 0, 0);
                _dummy.scale.set(1, 1, 1);
                _dummy.updateMatrix();
                this.stageMesh.setMatrixAt(stageCount++, _dummy.matrix);
                if (this.cityCitizens.length < MAX_CITIZEN_INSTANCES) {
                  this.cityCitizens.push({
                    mode: 'musician',
                    x: kx,
                    y: 0.34,
                    z: kz,
                    yaw: kSide > 0 ? -Math.PI / 2 : Math.PI / 2,
                    phase: cx * 1.3 + cz * 0.8,
                    scale: 1.0,
                    color: '#a855f7',
                  });
                }
                this.citySpots.push({
                  id: `cityspot_${cx}_${cz}`,
                  kind: 'street_musician',
                  name: 'Уличный музыкант «Неон-Синт»',
                  actionLabel: 'Послушать музыку',
                  x: kx - kSide * 3.4,
                  z: kz,
                });
              } else if (kindPick === 4 && scopeCount < MAX_SCOPE_INSTANCES) {
                // Street Scenic Observation Deck / Telescope Stand
                _dummy.position.set(kx, 0.68, kz);
                _dummy.rotation.set(0, 0, 0);
                _dummy.scale.set(1, 1, 1);
                _dummy.updateMatrix();
                this.streetScopeMesh.setMatrixAt(scopeCount++, _dummy.matrix);
                this.citySpots.push({
                  id: `cityspot_${cx}_${cz}`,
                  kind: 'observation_deck',
                  name: 'Уличный бинокль и обзорная точка',
                  actionLabel: 'Полюбоваться городом',
                  x: kx - kSide * 3.0,
                  z: kz,
                });
              } else {
                const spotKind =
                  kindPick === 0
                    ? 'city_kiosk'
                    : kindPick === 1
                      ? 'conspiracy_terminal'
                      : 'street_informant';

                _dummy.position.set(kx, 1.28, kz);
                _dummy.rotation.set(0, 0, 0);
                _dummy.scale.set(1, 1, 1);
                _dummy.updateMatrix();
                this.kioskBodyMesh.setMatrixAt(kioskCount, _dummy.matrix);

                _dummy.position.set(kx - kSide * 0.28, 2.58, kz);
                _dummy.updateMatrix();
                this.kioskAwningMesh.setMatrixAt(kioskCount, _dummy.matrix);

                _dummy.position.set(kx - kSide * 1.32, 1.45, kz);
                _dummy.updateMatrix();
                this.kioskScreenMesh.setMatrixAt(kioskCount, _dummy.matrix);
                _color.set(
                  spotKind === 'city_kiosk'
                    ? '#fbbf24'
                    : spotKind === 'conspiracy_terminal'
                      ? '#ef4444'
                      : '#38bdf8',
                );
                this.kioskScreenMesh.setColorAt(kioskCount, _color);
                kioskCount++;

                this.citySpots.push({
                  id: `cityspot_${cx}_${cz}`,
                  kind: spotKind,
                  name:
                    spotKind === 'city_kiosk'
                      ? 'Уличный киоск «Эспрессо и хот-дог»'
                      : spotKind === 'conspiracy_terminal'
                        ? 'Терминал «Секреты Купола»'
                        : 'Уличный хроникёр и инсайдер',
                  actionLabel:
                    spotKind === 'city_kiosk'
                      ? 'Киоск: кофе/снек'
                      : spotKind === 'conspiracy_terminal'
                        ? 'Читать досье'
                        : 'Поболтать у киоска',
                  x: kx - kSide * 3.2,
                  z: kz,
                });
              }
            }
          }

          // Guarantee a lively Street Musician corner near Earth/Coruscant starting avenue (z = +62)
          if (cx === 0 && cz === 0 && stageCount < MAX_STAGE_INSTANCES) {
            const mx = -22.2;
            const mz = 62;
            _dummy.position.set(mx, 0.17, mz);
            _dummy.rotation.set(0, 0, 0);
            _dummy.scale.set(1, 1, 1);
            _dummy.updateMatrix();
            this.stageMesh.setMatrixAt(stageCount++, _dummy.matrix);
            if (this.cityCitizens.length < MAX_CITIZEN_INSTANCES) {
              this.cityCitizens.push({
                mode: 'musician',
                x: mx,
                y: 0.34,
                z: mz,
                yaw: Math.PI / 2,
                phase: 0.6,
                scale: 1.0,
                color: '#f472b6',
              });
            }
            this.citySpots.push({
              id: 'cityspot_start_musician',
              kind: 'street_musician',
              name: 'Уличный музыкант «Горизонт»',
              actionLabel: 'Послушать живую музыку',
              x: -19.2,
              z: 62,
            });
          }
        }

        if (!isPark && hash2(cx, cz, 99) > 0.35 && bridgeCount < MAX_BRIDGE_INSTANCES) {
          const bh = 38 + hash2(cx, cz, 100) * 52;
          _dummy.position.set(originX, bh, originZ + 72);
          _dummy.rotation.set(0, 0, 0);
          _dummy.scale.set(165, 6.5, 11);
          _dummy.updateMatrix();
          this.bridgeMesh.setMatrixAt(bridgeCount++, _dummy.matrix);
        }

        // Cozy roadside Aero-Café pavilion in city & park blocks
        if ((zone === 'city' || isPark) && !isRedSquareChunk && !isSerbosChunk && cafeCount < MAX_CAFE_INSTANCES) {
          const spawnCafe = (cx === 0 && cz === 0) || (isEarth && cx === 1 && cz === 0) || hash2(cx, cz, sOff + 513) > 0.36;
          if (spawnCafe) {
            const side = cx === 0 && cz === 0 ? 1 : hash2(cx, cz, sOff + 514) > 0.5 ? 1 : -1;
            const cafeX = originX + side * 27.5;
            const cafeZ = originZ - 48;
            _dummy.position.set(cafeX, 2.1, cafeZ);
            _dummy.rotation.set(0, 0, 0);
            _dummy.scale.set(1, 1, 1);
            _dummy.updateMatrix();
            this.cafeBodyMesh.setMatrixAt(cafeCount, _dummy.matrix);

            _dummy.position.set(cafeX - side * 1.1, 4.3, cafeZ);
            _dummy.updateMatrix();
            this.cafeAwningMesh.setMatrixAt(cafeCount, _dummy.matrix);

            _dummy.position.set(cafeX - side * 4.35, 2.0, cafeZ);
            _dummy.updateMatrix();
            this.cafeGlowMesh.setMatrixAt(cafeCount, _dummy.matrix);

            if (Math.abs(gx) <= 1 && Math.abs(gz) <= 1) {
              this.activeBuildings.push({
                x: cafeX,
                z: cafeZ,
                halfW: 4.3,
                halfD: 6.3,
                height: 4.5,
              });
            }

            const cafeNames = isEarth
              ? ['Кофейня на Тверской', 'Московская кофейня', 'Булочная «У Кремля»']
              : ['Аэро-кафе «Горизонт»', 'Кафе «Неон 1313»', 'Терраса «Туманность»', 'Кофейня «Звёздный путь»'];
            const cName = cafeNames[Math.abs(cx * 3 + cz * 7 + sOff) % cafeNames.length];
            this.landmarks.push({
              id: `cafe_${cx}_${cz}`,
              type: 'cafe',
              name: cName,
              x: cafeX - side * 7.5,
              z: cafeZ,
            });
            cafeCount++;
          }
        }

        // Boutique Sky-Hotel along city & park avenues (enterable suite!)
        if ((zone === 'city' || isPark) && !isRedSquareChunk && !isSerbosChunk && hotelCount < MAX_HOTEL_INSTANCES) {
          const spawnHotel = (cx === 0 && cz === 0) || (isEarth && cx === 1 && cz === 0) || hash2(cx, cz, sOff + 613) > 0.45;
          if (spawnHotel) {
            const side = cx === 0 && cz === 0 ? -1 : hash2(cx, cz, sOff + 614) > 0.5 ? 1 : -1;
            const hotelX = originX + side * 30.5;
            const hotelZ = originZ - 82;
            _dummy.position.set(hotelX, 11.0, hotelZ);
            _dummy.rotation.set(0, 0, 0);
            _dummy.scale.set(1, 1, 1);
            _dummy.updateMatrix();
            this.hotelBodyMesh.setMatrixAt(hotelCount, _dummy.matrix);

            _dummy.position.set(hotelX - side * 7.8, 3.6, hotelZ);
            _dummy.updateMatrix();
            this.hotelCanopyMesh.setMatrixAt(hotelCount, _dummy.matrix);

            _dummy.position.set(hotelX - side * 7.35, 11.2, hotelZ);
            _dummy.updateMatrix();
            this.hotelGlowMesh.setMatrixAt(hotelCount, _dummy.matrix);

            if (Math.abs(gx) <= 1 && Math.abs(gz) <= 1) {
              this.activeBuildings.push({
                x: hotelX,
                z: hotelZ,
                halfW: 7.3,
                halfD: 8.1,
                height: 22.0,
              });
            }

            const hotelNames = isEarth
              ? ['Отель «Метрополь»', 'Гранд-Отель «Москва»', 'Отель «Националь»']
              : ['Отель «Звёздное небо»', 'Гранд-Отель «Люмен»', 'Апарт-отель «Аврора»', 'Бутик-отель «Селена»'];
            const hName = hotelNames[Math.abs(cx * 5 + cz * 11 + sOff) % hotelNames.length];
            this.landmarks.push({
              id: `hotel_${cx}_${cz}`,
              type: 'hotel',
              name: hName,
              x: hotelX - side * 10.5,
              z: hotelZ,
            });
            hotelCount++;
          }
        }

        // Neon 3D Cinema & IMAX Marquee Hall along city avenues
        if ((zone === 'city' || isPark) && !isSerbosChunk && !isReptiloidChunk && cinemaCount < MAX_CINEMA_INSTANCES) {
          const spawnCinema =
            (cx === 0 && cz === 0) ||
            (cx === 0 && cz === 1) ||
            (cx === 1 && cz === 0) ||
            (cx === -1 && cz === 0) ||
            hash2(cx, cz, sOff + 677) > 0.42;
          if (spawnCinema) {
            const side = cx === 0 && cz === 0 ? -1 : hash2(cx, cz, sOff + 678) > 0.5 ? 1 : -1;
            const cinX = originX + side * 31.2;
            const cinZ = cx === 0 && cz === 0 ? originZ + 78 : originZ + 18;
            if (!(isRiverCol && Math.abs(cinX - getRiverCenterX(cinZ)) < RIVER_HALF_W + 10)) {
              _dummy.position.set(cinX, 6.75, cinZ);
              _dummy.rotation.set(0, 0, 0);
              _dummy.scale.set(1, 1, 1);
              _dummy.updateMatrix();
              this.cinemaBodyMesh.setMatrixAt(cinemaCount, _dummy.matrix);

              _dummy.position.set(cinX - side * 9.0, 4.4, cinZ);
              _dummy.updateMatrix();
              this.cinemaMarqueeMesh.setMatrixAt(cinemaCount, _dummy.matrix);

              _dummy.position.set(cinX - side * 8.85, 8.6, cinZ);
              _dummy.updateMatrix();
              this.cinemaGlowMesh.setMatrixAt(cinemaCount, _dummy.matrix);

              const cinSignIdx = Math.min(9, this.signMeshes.length - 1);
              if (this.signMeshes[cinSignIdx] && signCounts[cinSignIdx] < MAX_SIGN_PER_STYLE) {
                _dummy.position.set(cinX - side * 9.3, 9.8, cinZ);
                _dummy.rotation.set(0, side > 0 ? -Math.PI / 2 : Math.PI / 2, 0);
                _dummy.scale.set(0.75, 0.75, 1);
                _dummy.updateMatrix();
                this.signMeshes[cinSignIdx].setMatrixAt(signCounts[cinSignIdx]++, _dummy.matrix);
              }

              if (Math.abs(gx) <= 1 && Math.abs(gz) <= 1) {
                this.activeBuildings.push({
                  x: cinX,
                  z: cinZ,
                  halfW: 8.9,
                  halfD: 9.6,
                  height: 13.6,
                });
              }

              const cinNames = isEarth
                ? ['Кинотеатр «Октябрь» IMAX', 'Кинотеатр «Иллюзион»', 'Синема-Парк «Москва»']
                : ['Кинотеатр «Горизонт 3D»', 'Звёздный IMAX «Космос»', 'Голо-Кино «Орион»'];
              const cName = cinNames[Math.abs(cx * 7 + cz * 5 + sOff) % cinNames.length];
              this.landmarks.push({
                id: `cinema_${cx}_${cz}`,
                type: 'cinema',
                name: cName,
                x: cinX - side * 12.2,
                z: cinZ,
              });
              cinemaCount++;
            }
          }
        }

        // Walk-in Star Observatory Dome in park & city districts
        if ((isPark || zone === 'city') && !isRedSquareChunk && !isSerbosChunk && obsCount < MAX_OBS_INSTANCES) {
          const spawnObs = (cx === 0 && cz === -1) || hash2(cx, cz, sOff + 733) > 0.62;
          if (spawnObs) {
            const side = cx === 0 && cz === -1 ? 1 : hash2(cx, cz, sOff + 734) > 0.5 ? 1 : -1;
            const obsX = originX + side * 29.5;
            const obsZ = originZ + 54;
            _dummy.position.set(obsX, 1.6, obsZ);
            _dummy.rotation.set(0, 0, 0);
            _dummy.scale.set(1, 1, 1);
            _dummy.updateMatrix();
            this.obsBaseMesh.setMatrixAt(obsCount, _dummy.matrix);

            _dummy.position.set(obsX, 3.0, obsZ);
            _dummy.updateMatrix();
            this.obsDomeMesh.setMatrixAt(obsCount, _dummy.matrix);

            _dummy.position.set(obsX, 3.25, obsZ);
            _dummy.updateMatrix();
            this.obsRingMesh.setMatrixAt(obsCount, _dummy.matrix);

            if (Math.abs(gx) <= 1 && Math.abs(gz) <= 1) {
              this.activeBuildings.push({
                x: obsX,
                z: obsZ,
                halfW: 7.4,
                halfD: 7.4,
                height: 9.8,
              });
            }

            const obsNames = isEarth
              ? ['Московский планетарий', 'Купол наблюдений «Земля»']
              : ['Обсерватория «Зеркало неба»', 'Планетарий «Космос»', 'Звёздный купол «Вега»'];
            const oName = obsNames[Math.abs(cx * 7 + cz * 3 + sOff) % obsNames.length];
            this.landmarks.push({
              id: `obs_${cx}_${cz}`,
              type: 'observatory',
              name: oName,
              x: obsX - side * 10.0,
              z: obsZ,
            });
            obsCount++;
          }
        }

        // Hollow Drive-In & Fly-In Aero-Hangar straddling the avenue (open 26m x 15m interior!)
        if (hangarCount < MAX_HANGAR_INSTANCES && (zone === 'city' || isPark) && !isRedSquareChunk && !isSerbosChunk) {
          const spawnHangar = (cx === 0 && cz === 0) || hash2(cx, cz, sOff + 811) > 0.68;
          if (spawnHangar && arms.s) {
            const hx = originX;
            const hz = originZ + 96;
            const wallXOffset = 14.5;

            for (const side of [-1, 1]) {
              _dummy.position.set(hx + side * wallXOffset, 8.25, hz);
              _dummy.rotation.set(0, 0, 0);
              _dummy.scale.set(1, 1, 1);
              _dummy.updateMatrix();
              this.hangarWallMesh.setMatrixAt(hangarCount * 2 + (side === -1 ? 0 : 1), _dummy.matrix);

              if (Math.abs(gx) <= 1 && Math.abs(gz) <= 1) {
                this.activeBuildings.push({
                  x: hx + side * wallXOffset,
                  z: hz,
                  halfW: 1.5,
                  halfD: 24.0,
                  height: 17.0,
                });
              }
            }

            _dummy.position.set(hx, 16.5, hz);
            _dummy.rotation.set(0, 0, 0);
            _dummy.scale.set(1, 1, 1);
            _dummy.updateMatrix();
            this.hangarRoofMesh.setMatrixAt(hangarCount, _dummy.matrix);

            // 4 glowing interior guide strips along deck & upper corners
            const stripOffsets: [number, number][] = [
              [-11.8, 0.2],
              [11.8, 0.2],
              [-12.2, 14.8],
              [12.2, 14.8],
            ];
            for (let si = 0; si < stripOffsets.length; si++) {
              _dummy.position.set(hx + stripOffsets[si][0], stripOffsets[si][1], hz);
              _dummy.rotation.set(0, 0, 0);
              _dummy.scale.set(1, 1, 1);
              _dummy.updateMatrix();
              this.hangarGlowMesh.setMatrixAt(hangarCount * 4 + si, _dummy.matrix);
            }

            const hNames = ['Аэро-Ангар №1', 'Небесный Док «Северный»', 'Терминал-Укрытие'];
            this.hangars.push({
              id: `hangar_${cx}_${cz}`,
              name: hNames[Math.abs(cx * 3 + cz * 5 + sOff) % hNames.length],
              x: hx,
              z: hz,
              halfW: 12.6,
              halfD: 23.5,
              roofY: 16.0,
            });
            hangarCount++;
          }
        }

        // Cloud-layer fly-through Sky-Gate rings
        if (skyGateCount < MAX_SKYGATE_INSTANCES && (hash2(cx, cz, sOff + 911) > 0.6 || (cx === 0 && cz === -1))) {
          const gy = 96 + (hash2(cx, cz, sOff + 912) - 0.5) * 18;
          const gz = originZ - 40;
          _dummy.position.set(originX, gy, gz);
          _dummy.rotation.set(0, 0, 0);
          _dummy.scale.set(1, 1, 1);
          _dummy.updateMatrix();
          this.skyGateMesh.setMatrixAt(skyGateCount, _dummy.matrix);
          this.skyGates.push({
            id: `gate_${cx}_${cz}`,
            name: 'Небесные Врата',
            x: originX,
            y: gy,
            z: gz,
            radius: 16.0,
          });
          skyGateCount++;
        }

        // Street-level drive-through Energy Rings along boulevards (boost + credits!)
        if (
          roadGateCount < MAX_ROAD_GATE_INSTANCES &&
          !isRedSquareChunk &&
          !isReptiloidChunk &&
          !isSerbosChunk &&
          (hash2(cx, cz, sOff + 951) > 0.52 || (cx === 0 && cz === -1) || (cx === 1 && cz === 0))
        ) {
          const onEast = arms.e && (hash2(cx, cz, sOff + 952) > 0.5 || !arms.n);
          const rgx = onEast ? originX + 78 : originX;
          const rgz = onEast ? originZ : originZ - 78;
          _dummy.position.set(rgx, 2.2, rgz);
          _dummy.rotation.set(0, onEast ? Math.PI / 2 : 0, 0);
          _dummy.scale.set(1, 1, 1);
          _dummy.updateMatrix();
          this.roadGateMesh.setMatrixAt(roadGateCount, _dummy.matrix);
          this.roadGates.push({
            id: `rgate_${cx}_${cz}`,
            name: 'Энерго-врата трассы',
            x: rgx,
            y: 2.2,
            z: rgz,
            radius: 5.2,
          });
          roadGateCount++;
        }
      }
    }

    for (let i = 0; i < this.towerMeshes.length; i++) {
      this.towerMeshes[i].count = towerCounts[i];
      this.towerMeshes[i].instanceMatrix.needsUpdate = true;
    }
    for (let i = 0; i < this.signMeshes.length; i++) {
      this.signMeshes[i].count = signCounts[i];
      this.signMeshes[i].instanceMatrix.needsUpdate = true;
    }
    this.trimMesh.count = trimCount;
    this.trimMesh.instanceMatrix.needsUpdate = true;
    this.domeMesh.count = domeCount;
    this.domeMesh.instanceMatrix.needsUpdate = true;
    this.plazaMesh.count = plazaCount;
    this.plazaMesh.instanceMatrix.needsUpdate = true;
    this.fieldMesh.count = fieldCount;
    this.fieldMesh.instanceMatrix.needsUpdate = true;
    this.lakeBasinMesh.count = lakeBasinCount;
    this.lakeBasinMesh.instanceMatrix.needsUpdate = true;
    this.hillMesh.count = hillCount;
    this.hillMesh.instanceMatrix.needsUpdate = true;
    this.pondMesh.count = pondCount;
    this.pondMesh.instanceMatrix.needsUpdate = true;
    this.seabedMesh.count = seabedCount;
    this.seabedMesh.instanceMatrix.needsUpdate = true;
    this.waterMesh.count = waterCount;
    this.waterMesh.instanceMatrix.needsUpdate = true;
    this.sandMesh.count = sandCount;
    this.sandMesh.instanceMatrix.needsUpdate = true;
    this.beachSlopeMesh.count = beachSlopeCount;
    this.beachSlopeMesh.instanceMatrix.needsUpdate = true;
    this.bridgeDeckMesh.count = bridgeDeckCount;
    this.bridgeDeckMesh.instanceMatrix.needsUpdate = true;
    this.palmTrunkMesh.count = palmCount;
    this.palmTrunkMesh.instanceMatrix.needsUpdate = true;
    this.palmFrondMesh.count = palmCount;
    this.palmFrondMesh.instanceMatrix.needsUpdate = true;
    this.umbrellaPoleMesh.count = umbrellaCount;
    this.umbrellaPoleMesh.instanceMatrix.needsUpdate = true;
    this.umbrellaTopMesh.count = umbrellaCount;
    this.umbrellaTopMesh.instanceMatrix.needsUpdate = true;
    if (this.umbrellaTopMesh.instanceColor) this.umbrellaTopMesh.instanceColor.needsUpdate = true;
    this.loungerMesh.count = loungerCount;
    this.loungerMesh.instanceMatrix.needsUpdate = true;
    this.pierMesh.count = pierCount;
    this.pierMesh.instanceMatrix.needsUpdate = true;
    this.underwaterPropMesh.count = uwPropCount;
    this.underwaterPropMesh.instanceMatrix.needsUpdate = true;
    if (this.underwaterPropMesh.instanceColor) this.underwaterPropMesh.instanceColor.needsUpdate = true;
    this.treeTrunkMesh.count = treeCount;
    this.treeTrunkMesh.instanceMatrix.needsUpdate = true;
    this.treeCanopyMesh.count = treeCount;
    this.treeCanopyMesh.instanceMatrix.needsUpdate = true;
    if (this.treeCanopyMesh.instanceColor) this.treeCanopyMesh.instanceColor.needsUpdate = true;
    this.roadMesh.count = roadCount;
    this.roadMesh.instanceMatrix.needsUpdate = true;
    this.bridgeMesh.count = bridgeCount;
    this.bridgeMesh.instanceMatrix.needsUpdate = true;
    this.lampPoleMesh.count = lampCount;
    this.lampPoleMesh.instanceMatrix.needsUpdate = true;
    this.lampGlowMesh.count = lampCount;
    this.lampGlowMesh.instanceMatrix.needsUpdate = true;
    this.cafeBodyMesh.count = cafeCount;
    this.cafeBodyMesh.instanceMatrix.needsUpdate = true;
    this.cafeAwningMesh.count = cafeCount;
    this.cafeAwningMesh.instanceMatrix.needsUpdate = true;
    this.cafeGlowMesh.count = cafeCount;
    this.cafeGlowMesh.instanceMatrix.needsUpdate = true;
    this.hotelBodyMesh.count = hotelCount;
    this.hotelBodyMesh.instanceMatrix.needsUpdate = true;
    this.hotelCanopyMesh.count = hotelCount;
    this.hotelCanopyMesh.instanceMatrix.needsUpdate = true;
    this.hotelGlowMesh.count = hotelCount;
    this.hotelGlowMesh.instanceMatrix.needsUpdate = true;
    this.cinemaBodyMesh.count = cinemaCount;
    this.cinemaBodyMesh.instanceMatrix.needsUpdate = true;
    this.cinemaMarqueeMesh.count = cinemaCount;
    this.cinemaMarqueeMesh.instanceMatrix.needsUpdate = true;
    this.cinemaGlowMesh.count = cinemaCount;
    this.cinemaGlowMesh.instanceMatrix.needsUpdate = true;
    this.obsBaseMesh.count = obsCount;
    this.obsBaseMesh.instanceMatrix.needsUpdate = true;
    this.obsDomeMesh.count = obsCount;
    this.obsDomeMesh.instanceMatrix.needsUpdate = true;
    this.obsRingMesh.count = obsCount;
    this.obsRingMesh.instanceMatrix.needsUpdate = true;
    this.hangarWallMesh.count = hangarCount * 2;
    this.hangarWallMesh.instanceMatrix.needsUpdate = true;
    this.hangarRoofMesh.count = hangarCount;
    this.hangarRoofMesh.instanceMatrix.needsUpdate = true;
    this.hangarGlowMesh.count = hangarCount * 4;
    this.hangarGlowMesh.instanceMatrix.needsUpdate = true;
    this.skyGateMesh.count = skyGateCount;
    this.skyGateMesh.instanceMatrix.needsUpdate = true;
    this.roadGateMesh.count = roadGateCount;
    this.roadGateMesh.instanceMatrix.needsUpdate = true;
    this.kioskBodyMesh.count = kioskCount;
    this.kioskBodyMesh.instanceMatrix.needsUpdate = true;
    this.kioskAwningMesh.count = kioskCount;
    this.kioskAwningMesh.instanceMatrix.needsUpdate = true;
    this.kioskScreenMesh.count = kioskCount;
    this.kioskScreenMesh.instanceMatrix.needsUpdate = true;
    if (this.kioskScreenMesh.instanceColor) this.kioskScreenMesh.instanceColor.needsUpdate = true;
    this.benchMesh.count = benchCount;
    this.benchMesh.instanceMatrix.needsUpdate = true;
    this.elevatorFrameMesh.count = elevatorCount;
    this.elevatorFrameMesh.instanceMatrix.needsUpdate = true;
    this.elevatorGlowMesh.count = elevatorCount;
    this.elevatorGlowMesh.instanceMatrix.needsUpdate = true;
    this.stageMesh.count = stageCount;
    this.stageMesh.instanceMatrix.needsUpdate = true;
    this.streetScopeMesh.count = scopeCount;
    this.streetScopeMesh.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < this.cityCitizens.length; i++) {
      this.citizenBodyMesh.setColorAt(i, _color.set(this.cityCitizens[i].color));
    }
    this.citizenBodyMesh.count = this.cityCitizens.length;
    this.citizenHeadMesh.count = this.cityCitizens.length;
    if (this.citizenBodyMesh.instanceColor) this.citizenBodyMesh.instanceColor.needsUpdate = true;
    this.beaconMesh.count = beaconCount;
    this.beaconMesh.instanceMatrix.needsUpdate = true;
    if (this.beaconMesh.instanceColor) this.beaconMesh.instanceColor.needsUpdate = true;
  }

  public setQualityProfile(
    quality: number,
    lowTierProfile: boolean,
    touchProfile: boolean,
  ): void {
    const q = THREE.MathUtils.clamp(quality, 0, 1);
    const baseGrid = lowTierProfile ? 2 : DEFAULT_GRID_RADIUS;
    const targetGrid =
      q < 0.25 ? 1 : q < 0.48 ? 2 : q < 0.72 ? baseGrid : DEFAULT_GRID_RADIUS;
    if (targetGrid !== this.gridRadius) {
      this.gridRadius = targetGrid;
      this.lastChunkX = Number.NaN;
      this.lastChunkZ = Number.NaN;
    }

    const baseTraffic = lowTierProfile ? 0.5 : touchProfile ? 0.72 : 1.0;
    const baseFx = lowTierProfile ? 0.55 : touchProfile ? 0.75 : 1.0;
    if (q <= 0.5) {
      const t = q / 0.5;
      this.trafficScale = THREE.MathUtils.lerp(0.18, baseTraffic, t);
      this.fxScale = THREE.MathUtils.lerp(0.22, baseFx, t);
    } else {
      const t = (q - 0.5) / 0.5;
      this.trafficScale = THREE.MathUtils.lerp(baseTraffic, 1.0, t);
      this.fxScale = THREE.MathUtils.lerp(baseFx, 1.0, t);
    }
  }

  public update(
    vehiclePos: THREE.Vector3,
    vehicleHeading: number,
    vehicleVel: THREE.Vector3,
    cameraQuat: THREE.Quaternion,
    nightFactor: number,
    cloudTint: THREE.Color,
    horizonColor: THREE.Color,
    weather: WeatherMode,
    spaceFactor: number,
    delta: number,
    elapsed: number,
    insideInterior = false,
    isWalking = false,
    shelteredInHangar = false,
    carPos: THREE.Vector3 = vehiclePos,
    carHeading: number = vehicleHeading,
    sunDir: THREE.Vector3 = _sunDirDefault,
    isUnderwater = false,
  ): number {
    this.group.visible = !insideInterior && spaceFactor < 0.99;
    if (!this.group.visible) return 0;

    this.sharedWaterUniforms.uTime.value = elapsed;
    this.sharedWaterUniforms.uSkyHorizon.value.copy(horizonColor);

    if (this.reptiloidBeaconRing) {
      this.reptiloidBeaconRing.rotation.y = elapsed * 1.4;
      this.reptiloidBeaconRing.rotation.x = Math.sin(elapsed * 0.9) * 0.45;
    }

    for (let i = 0; i < this.rooftopPoolGroups.length; i++) {
      const rp = this.rooftopPoolGroups[i];
      if (rp.group.visible) {
        rp.waterMat.emissiveIntensity = 0.55 + Math.sin(elapsed * 2.2 + i) * 0.14;
      }
    }

    const biome = BIOMES[this.biomeId];
    const cx = Math.round(vehiclePos.x / CHUNK_SIZE);
    const cz = Math.round(vehiclePos.z / CHUNK_SIZE);
    if (cx !== this.lastChunkX || cz !== this.lastChunkZ) {
      this.rebuildChunks(cx, cz);
    }

    this.abyssFloor.position.x = vehiclePos.x;
    this.abyssFloor.position.z = vehiclePos.z;
    const groundMat = this.abyssFloor.material as THREE.MeshStandardMaterial;
    const currentZone = this.getZoneTypeAt(vehiclePos.x, vehiclePos.z);
    if (currentZone === 'ocean' || currentZone === 'beach') {
      groundMat.color.set('#072b3d');
    } else {
      const baseFloorColor = currentZone === 'fields' || currentZone === 'park' ? biome.fieldColor : biome.plazaColor;
      groundMat.color.set(baseFloorColor);
      if (weather === 'snow' || this.season === 'winter') {
        groundMat.color.lerp(_color.set('#e2effa'), 0.72);
      } else if (this.season === 'autumn') {
        groundMat.color.lerp(_color.set('#965e28'), 0.35);
      }
    }

    const cityGlow = 0.25 + nightFactor * 1.15;
    for (const mat of this.facadeMaterials) {
      mat.emissiveIntensity = cityGlow;
    }

    const isWet = weather === 'rain' || weather === 'storm';
    const isSnow = weather === 'snow' || this.season === 'winter';
    const targetWetness = weather === 'storm' ? 1.0 : weather === 'rain' ? 0.78 : 0.0;
    this.roadWetness = THREE.MathUtils.damp(this.roadWetness, targetWetness, isWet ? 0.85 : 0.32, delta);
    this.roadShaderUniforms.uWetness.value = this.roadWetness;
    this.roadShaderUniforms.uTime.value = elapsed;

    const targetRoughness = isWet ? 0.09 : isSnow ? 0.52 : 0.35;
    const targetMetalness = isWet ? 0.82 : isSnow ? 0.12 : 0.32;
    this.roadMaterial.roughness = THREE.MathUtils.damp(
      this.roadMaterial.roughness,
      targetRoughness,
      2.5,
      delta,
    );
    this.roadMaterial.metalness = THREE.MathUtils.damp(
      this.roadMaterial.metalness,
      targetMetalness,
      2.5,
      delta,
    );
    if (isWet) {
      this.roadMaterial.color.set('#273549');
    } else if (isSnow) {
      this.roadMaterial.color.set('#e2e8f0');
    } else {
      this.roadMaterial.color.set(biome.roadColor);
    }
    this.roadMaterial.emissiveIntensity = 0.28 + nightFactor * 0.75;
    this.roadMaterial.envMapIntensity = 0.95 - nightFactor * 0.35;
    this.pondMaterial.envMapIntensity = 1.05 - nightFactor * 0.4;
    this.waterMaterial.envMapIntensity = 1.15 - nightFactor * 0.4;

    // 1. Animate 3D Flying Cars + Thrusters (avoid airborne player motorhome!)
    const activeCars = spaceFactor > 0.72 ? 0 : Math.floor(biome.carCount * this.trafficScale);
    const isEarth = this.biomeId === 'earth';
    const avoidFlyingPlayer = !insideInterior && carPos.y > 10 && spaceFactor < 0.7;
    this.flyingCarMesh.visible = activeCars > 0;
    this.flyingCarGlowMesh.visible = activeCars > 0;
    if (activeCars > 0) {
      this.flyingCarMesh.count = activeCars;
      this.flyingCarGlowMesh.count = activeCars;
      const flyArr = this.flyingCarMesh.instanceMatrix.array as Float32Array;
      const flyGlowArr = this.flyingCarGlowMesh.instanceMatrix.array as Float32Array;
      const carWrap = 650;
      for (let i = 0; i < activeCars; i++) {
        const c = this.flyingCars[i];
        let flySpeed = c.speed;
        let latShift = 0;
        let vertShift = 0;
        if (avoidFlyingPlayer) {
          const dxP = carPos.x - c.x;
          const dzP = carPos.z - c.z;
          const dyP = carPos.y - c.y;
          if (Math.abs(dyP) < 7.5 && Math.abs(dxP) < 38 && Math.abs(dzP) < 38) {
            const ahead = dxP * c.dirX + dzP * c.dirZ;
            const lateral = dxP * -c.dirZ + dzP * c.dirX;
            if (ahead > -5 && ahead < 32 && Math.abs(lateral) < 6.5) {
              flySpeed = ahead < 10 ? 2.5 : c.speed * 0.35;
              const latSign = lateral >= 0 ? -1 : 1;
              latShift = latSign * 14 * delta;
              vertShift = (dyP >= 0 ? -1 : 1) * 5 * delta;
            }
          }
        }
        c.x += c.dirX * flySpeed * delta + -c.dirZ * latShift;
        c.z += c.dirZ * flySpeed * delta + c.dirX * latShift;
        c.y += vertShift;

        if (c.x - vehiclePos.x > carWrap) c.x -= carWrap * 2;
        else if (c.x - vehiclePos.x < -carWrap) c.x += carWrap * 2;

        if (c.z - vehiclePos.z > carWrap) c.z -= carWrap * 2;
        else if (c.z - vehiclePos.z < -carWrap) c.z += carWrap * 2;

        if (this.isInBeachNoTrafficZone(c.x, c.z)) {
          c.x = -50 - ((i * 53) % 520);
        }
        const flyHidden = this.isInBeachNoTrafficZone(c.x, c.z);

        const hoverY = flyHidden ? -9999 : c.y + Math.sin(elapsed * 1.8 + c.bobPhase) * 0.35;
        const cy = flyHidden ? 0 : c.dirZ;
        const sy = flyHidden ? 0 : c.dirX;
        const flyScale = flyHidden ? 0 : 1;
        const o = i * 16;

        flyArr[o] = cy;
        flyArr[o + 1] = 0;
        flyArr[o + 2] = -sy;
        flyArr[o + 3] = 0;
        flyArr[o + 4] = 0;
        flyArr[o + 5] = flyScale;
        flyArr[o + 6] = 0;
        flyArr[o + 7] = 0;
        flyArr[o + 8] = sy;
        flyArr[o + 9] = 0;
        flyArr[o + 10] = cy;
        flyArr[o + 11] = 0;
        flyArr[o + 12] = c.x;
        flyArr[o + 13] = hoverY;
        flyArr[o + 14] = c.z;
        flyArr[o + 15] = 1;

        flyGlowArr[o] = cy;
        flyGlowArr[o + 1] = 0;
        flyGlowArr[o + 2] = -sy;
        flyGlowArr[o + 3] = 0;
        flyGlowArr[o + 4] = 0;
        flyGlowArr[o + 5] = flyScale;
        flyGlowArr[o + 6] = 0;
        flyGlowArr[o + 7] = 0;
        flyGlowArr[o + 8] = sy;
        flyGlowArr[o + 9] = 0;
        flyGlowArr[o + 10] = cy;
        flyGlowArr[o + 11] = 0;
        flyGlowArr[o + 12] = c.x - c.dirX * 2.65;
        flyGlowArr[o + 13] = hoverY - 0.05;
        flyGlowArr[o + 14] = c.z - c.dirZ * 2.65;
        flyGlowArr[o + 15] = 1;
      }
      this.flyingCarMesh.instanceMatrix.needsUpdate = true;
      this.flyingCarGlowMesh.instanceMatrix.needsUpdate = true;
    }

    const groundTargetBase = isEarth ? GROUND_CAR_COUNT : Math.floor(GROUND_CAR_COUNT * 0.45);
    const activeGroundCars =
      vehiclePos.y < 140 ? Math.max(12, Math.floor(groundTargetBase * this.trafficScale)) : 0;
    this.groundCarMesh.visible = activeGroundCars > 0;
    this.groundCarGlowMesh.visible = activeGroundCars > 0;
    const carSinG = Math.sin(carHeading);
    const carCosG = Math.cos(carHeading);
    const avoidPlayerCarGround = !insideInterior && carPos.y < 3.0;

    if (activeGroundCars > 0) {
      this.groundCarMesh.count = activeGroundCars;
      this.groundCarGlowMesh.count = activeGroundCars;
      const gArr = this.groundCarMesh.instanceMatrix.array as Float32Array;
      const gGlowArr = this.groundCarGlowMesh.instanceMatrix.array as Float32Array;
      const gWrapHalf = CHUNK_SIZE * 2;
      const gWrapSpan = CHUNK_SIZE * 4;
      const earthOpen = BIOMES[this.biomeId].openThreshold;
      for (let i = 0; i < activeGroundCars; i++) {
        const c = this.groundCars[i];
        const laneMag = c.laneMag ?? 5.2;
        let targetAvoid = 0;
        let effSpeed = c.speed;

        if (isWalking && vehiclePos.y < 2.2) {
          const dxW = vehiclePos.x - c.x;
          const dzW = vehiclePos.z - c.z;
          const aheadW = dxW * c.dirX + dzW * c.dirZ;
          const latW = Math.abs(dxW * -c.dirZ + dzW * c.dirX);
          if (aheadW > -1 && aheadW < 10.5 && latW < 3.4) {
            effSpeed = 0;
          }
        }

        if (avoidPlayerCarGround) {
          const dxM = carPos.x - c.x;
          const dzM = carPos.z - c.z;
          if (Math.abs(dxM) < 26 && Math.abs(dzM) < 26) {
            const aheadM = dxM * c.dirX + dzM * c.dirZ;
            const latSigned = dxM * -c.dirZ + dzM * c.dirX;
            if (aheadM > -3.5 && aheadM < 19.5 && Math.abs(latSigned) < 4.4) {
              // Steer around player motorhome toward open adjacent lane while staying on 36m asphalt
              const avoidSign = latSigned >= 0 ? -1 : 1;
              targetAvoid = avoidSign * 4.8;
              effSpeed = aheadM < 8.8 ? 0 : c.speed * 0.42;
            }
          }
        }

        c.avoidOffset = THREE.MathUtils.damp(c.avoidOffset ?? 0, targetAvoid, 4.5, delta);
        c.x += c.dirX * effSpeed * delta;
        c.z += c.dirZ * effSpeed * delta;

        if (c.x - vehiclePos.x > gWrapHalf) c.x -= gWrapSpan;
        else if (c.x - vehiclePos.x < -gWrapHalf) c.x += gWrapSpan;

        if (c.z - vehiclePos.z > gWrapHalf) c.z -= gWrapSpan;
        else if (c.z - vehiclePos.z < -gWrapHalf) c.z += gWrapSpan;

        // Check chunk intersection & follow valid road arms strictly
        const cx = Math.round(c.x / CHUNK_SIZE);
        const cz = Math.round(c.z / CHUNK_SIZE);
        const hubX = cx * CHUNK_SIZE;
        const hubZ = cz * CHUNK_SIZE;
        const dxHub = c.x - hubX;
        const dzHub = c.z - hubZ;

        if (
          Math.abs(dxHub) < 11.5 &&
          Math.abs(dzHub) < 11.5 &&
          (c.lastInterX !== cx || c.lastInterZ !== cz)
        ) {
          c.lastInterX = cx;
          c.lastInterZ = cz;
          const arms = getChunkRoadArms(cx, cz, this.worldSeed);
          const isValidNeighbor = (nx: number, nz: number): boolean => {
            if (this.isInBeachNoTrafficZone(nx * CHUNK_SIZE, nz * CHUNK_SIZE)) return false;
            if (isEarth && nx === 0 && (nz === 0 || nz === -4)) return false;
            const zType = getChunkZone(nx, nz, earthOpen, this.worldSeed);
            return zType !== 'beach' && zType !== 'ocean';
          };

          const opts: { dx: number; dz: number; score: number }[] = [];
          const canN = arms.n && isValidNeighbor(cx, cz - 1);
          const canS = arms.s && isValidNeighbor(cx, cz + 1);
          const canE = arms.e && isValidNeighbor(cx + 1, cz);
          const canW =
            arms.w &&
            isValidNeighbor(cx - 1, cz) &&
            !(cx === 1 && Math.abs(cz) <= 3 && !arms.w);

          if (canN) opts.push({ dx: 0, dz: -1, score: c.dirZ === -1 ? 3 : c.dirZ === 1 ? 0 : 2 });
          if (canS) opts.push({ dx: 0, dz: 1, score: c.dirZ === 1 ? 3 : c.dirZ === -1 ? 0 : 2 });
          if (canE) opts.push({ dx: 1, dz: 0, score: c.dirX === 1 ? 3 : c.dirX === -1 ? 0 : 2 });
          if (canW) opts.push({ dx: -1, dz: 0, score: c.dirX === -1 ? 3 : c.dirX === 1 ? 0 : 2 });

          if (opts.length > 0) {
            const straight = opts.find((o) => o.score === 3);
            const turns = opts.filter((o) => o.score === 2);
            let chosen = opts[0];
            if (straight && (turns.length === 0 || Math.sin(elapsed * 3.1 + i * 1.7) > -0.45)) {
              chosen = straight;
            } else if (turns.length > 0) {
              chosen = turns[(i + Math.abs(cx + cz)) % turns.length];
            }
            if (chosen.dx !== c.dirX || chosen.dz !== c.dirZ) {
              c.dirX = chosen.dx;
              c.dirZ = chosen.dz;
              c.avoidOffset = 0;
              if (c.dirZ !== 0) {
                c.x = hubX - c.dirZ * laneMag;
              } else {
                c.z = hubZ + c.dirX * laneMag;
              }
            }
          } else {
            c.dirX = -c.dirX;
            c.dirZ = -c.dirZ;
            c.avoidOffset = 0;
            if (c.dirZ !== 0) {
              c.x = hubX - c.dirZ * laneMag;
            } else {
              c.z = hubZ + c.dirX * laneMag;
            }
          }
        } else {
          // Keep lateral lane alignment locked on road + smooth avoidance shift (clamped inside asphalt!)
          const effLane = THREE.MathUtils.clamp(
            (c.dirZ !== 0 ? -c.dirZ * laneMag : c.dirX * laneMag) + (c.avoidOffset ?? 0),
            -13.5,
            13.5,
          );
          if (c.dirZ !== 0) {
            c.x = hubX + effLane;
          } else {
            c.z = hubZ + effLane;
          }
        }

        // Hard OBB push-out fallback so an AI car can NEVER overlap the player's motorhome!
        if (avoidPlayerCarGround) {
          const dxC = c.x - carPos.x;
          const dzC = c.z - carPos.z;
          if (Math.abs(dxC) < 8.5 && Math.abs(dzC) < 8.5) {
            let localX = dxC * carCosG - dzC * carSinG;
            let localZ = dxC * carSinG + dzC * carCosG;
            const halfW = 2.65;
            const minZ = -3.95;
            const maxZ = 6.35;
            if (Math.abs(localX) < halfW && localZ > minZ && localZ < maxZ) {
              const penX = halfW - Math.abs(localX);
              const penFront = localZ - minZ;
              const penRear = maxZ - localZ;
              const minPenZ = Math.min(penFront, penRear);
              if (penX <= minPenZ) {
                localX = (localX >= 0 ? 1 : -1) * halfW;
              } else if (penFront < penRear) {
                localZ = minZ;
              } else {
                localZ = maxZ;
              }
              c.x = carPos.x + localX * carCosG + localZ * carSinG;
              c.z = carPos.z - localX * carSinG + localZ * carCosG;
            }
          }
        }

        // Prevent AI ground traffic from heading into Moscow Red Square (0,0) or Reptiloid Plaza (0,-4) dead-end stubs
        const inEarthRedSqApproach =
          isEarth &&
          ((Math.abs(c.x) < 22 && c.z > 34 && c.z < 168 && c.dirZ < 0) ||
            (Math.abs(c.x) < 22 && c.z < -70 && c.z > -168 && c.dirZ > 0) ||
            (Math.abs(c.z) < 22 && c.x > 54 && c.x < 168 && c.dirX < 0) ||
            (Math.abs(c.z) < 22 && c.x < -54 && c.x > -168 && c.dirX > 0));
        const inEarthRepApproach =
          isEarth &&
          ((Math.abs(c.x) < 22 && c.z > -1224 && c.z < -1112 && c.dirZ < 0) ||
            (Math.abs(c.x) < 22 && c.z < -1336 && c.z > -1448 && c.dirZ > 0) ||
            (Math.abs(c.z + 1280) < 22 && c.x > 56 && c.x < 168 && c.dirX < 0) ||
            (Math.abs(c.z + 1280) < 22 && c.x < -56 && c.x > -168 && c.dirX > 0));

        let groundHidden =
          inEarthRedSqApproach || inEarthRepApproach || !this.isPointOnDrivableRoad(c.x, c.z);
        if (groundHidden) {
          // Always spawn/relocate off-road or blocked cars onto open ring highways FAR from the player (160m..520m)
          const baseCx = Math.round(vehiclePos.x / CHUNK_SIZE);
          const baseCz = Math.round(vehiclePos.z / CHUNK_SIZE);
          let placed = false;
          for (let attempt = 0; attempt < 10 && !placed; attempt++) {
            const ringOffsets = [-2, -1, 1, 2, 0];
            const ox = ringOffsets[(i + attempt * 3) % ringOffsets.length];
            const oz = ringOffsets[(i * 2 + attempt * 5 + 1) % ringOffsets.length];
            const tCx = baseCx + ox;
            const tCz = baseCz + oz;
            if (isEarth && tCx === 0 && (tCz === 0 || tCz === -4)) continue;
            if (isEarth && tCx === -1 && tCz === 1) continue;
            const zType = getChunkZone(tCx, tCz, earthOpen, this.worldSeed);
            if (zType === 'beach' || zType === 'ocean') continue;
            const armsT = getChunkRoadArms(tCx, tCz, this.worldSeed);
            const useNS = (i + attempt) % 2 === 0 && (armsT.n || armsT.s);
            let tx = tCx * CHUNK_SIZE;
            let tz = tCz * CHUNK_SIZE;
            let ndx = 0;
            let ndz = 0;
            if (useNS) {
              ndz = armsT.s && !armsT.n ? 1 : armsT.n && !armsT.s ? -1 : (i + attempt) % 4 < 2 ? 1 : -1;
              tx -= ndz * laneMag;
              tz += (((i * 43 + attempt * 71) % 180) - 90);
            } else if (armsT.e || armsT.w) {
              ndx = armsT.e && !armsT.w ? 1 : armsT.w && !armsT.e ? -1 : (i + attempt) % 4 < 2 ? 1 : -1;
              tz += ndx * laneMag;
              tx += (((i * 37 + attempt * 61) % 180) - 90);
            } else {
              continue;
            }
            const distToPlayer = Math.hypot(tx - vehiclePos.x, tz - vehiclePos.z);
            if (distToPlayer >= 155 && this.isPointOnDrivableRoad(tx, tz)) {
              c.x = tx;
              c.z = tz;
              c.dirX = ndx;
              c.dirZ = ndz;
              c.avoidOffset = 0;
              c.lastInterX = 99999;
              c.lastInterZ = 99999;
              placed = true;
              groundHidden = false;
            }
          }
        }

        const cy = groundHidden ? 0 : c.dirZ;
        const sy = groundHidden ? 0 : c.dirX;
        const gScale = groundHidden ? 0 : 1;
        const gY = groundHidden ? -9999 : 0;
        const o = i * 16;

        gArr[o] = cy;
        gArr[o + 1] = 0;
        gArr[o + 2] = -sy;
        gArr[o + 3] = 0;
        gArr[o + 4] = 0;
        gArr[o + 5] = gScale;
        gArr[o + 6] = 0;
        gArr[o + 7] = 0;
        gArr[o + 8] = sy;
        gArr[o + 9] = 0;
        gArr[o + 10] = cy;
        gArr[o + 11] = 0;
        gArr[o + 12] = c.x;
        gArr[o + 13] = gY;
        gArr[o + 14] = c.z;
        gArr[o + 15] = 1;

        gGlowArr[o] = cy;
        gGlowArr[o + 1] = 0;
        gGlowArr[o + 2] = -sy;
        gGlowArr[o + 3] = 0;
        gGlowArr[o + 4] = 0;
        gGlowArr[o + 5] = gScale;
        gGlowArr[o + 6] = 0;
        gGlowArr[o + 7] = 0;
        gGlowArr[o + 8] = sy;
        gGlowArr[o + 9] = 0;
        gGlowArr[o + 10] = cy;
        gGlowArr[o + 11] = 0;
        gGlowArr[o + 12] = c.x + c.dirX * 2.15;
        gGlowArr[o + 13] = groundHidden ? -9999 : 0.56;
        gGlowArr[o + 14] = c.z + c.dirZ * 2.15;
        gGlowArr[o + 15] = 1;
      }
      this.groundCarMesh.instanceMatrix.needsUpdate = true;
      this.groundCarGlowMesh.instanceMatrix.needsUpdate = true;
    }

    // 1c. Animate Hovering City Sidewalk Drones (city life detail)
    const showDrones = spaceFactor < 0.65 && vehiclePos.y < 140 && (currentZone === 'city' || currentZone === 'park');
    this.cityDroneMesh.visible = showDrones;
    if (showDrones) {
      const droneArr = this.cityDroneMesh.instanceMatrix.array as Float32Array;
      const dWrap = CHUNK_SIZE;
      for (let i = 0; i < this.cityDrones.length; i++) {
        const d = this.cityDrones[i];
        d.x += d.dirX * d.speed * delta;
        d.z += d.dirZ * d.speed * delta;
        if (d.x - vehiclePos.x > dWrap) d.x -= dWrap * 2;
        else if (d.x - vehiclePos.x < -dWrap) d.x += dWrap * 2;
        if (d.z - vehiclePos.z > dWrap) d.z -= dWrap * 2;
        else if (d.z - vehiclePos.z < -dWrap) d.z += dWrap * 2;

        const hidden = this.isInBeachNoTrafficZone(d.x, d.z);
        const sc = hidden ? 0 : 1;
        const bob = hidden ? -9999 : d.y + Math.sin(elapsed * 2.6 + d.phase) * 0.35;
        const rot = elapsed * 1.8 + d.phase;
        const cR = Math.cos(rot) * sc;
        const sR = Math.sin(rot) * sc;
        const o = i * 16;
        droneArr[o] = cR;
        droneArr[o + 1] = 0;
        droneArr[o + 2] = -sR;
        droneArr[o + 3] = 0;
        droneArr[o + 4] = 0;
        droneArr[o + 5] = sc;
        droneArr[o + 6] = 0;
        droneArr[o + 7] = 0;
        droneArr[o + 8] = sR;
        droneArr[o + 9] = 0;
        droneArr[o + 10] = cR;
        droneArr[o + 11] = 0;
        droneArr[o + 12] = d.x;
        droneArr[o + 13] = bob;
        droneArr[o + 14] = d.z;
        droneArr[o + 15] = 1;
      }
      this.cityDroneMesh.instanceMatrix.needsUpdate = true;
    }

    // 2. Animate Street Pedestrians + Knockdown Physics on Impact + Steer Cleanly Around Player Motorhome
    let newlyKnocked = 0;
    const activePeds = Math.floor(biome.pedCount * this.trafficScale);
    const canHitPeds = !insideInterior && !isWalking && vehiclePos.y < 2.2;
    const carSpeed = canHitPeds ? Math.hypot(vehicleVel.x, vehicleVel.z) : 0;
    const avoidPlayerCarPed = !insideInterior && carPos.y < 2.2 && (carSpeed <= 11.5 || isWalking);
    const carSin = avoidPlayerCarPed ? Math.sin(carHeading) : 0;
    const carCos = avoidPlayerCarPed ? Math.cos(carHeading) : 1;

    if (vehiclePos.y < 45 && activePeds > 0) {
      this.pedestrianMesh.visible = true;
      this.pedestrianMesh.count = activePeds;
      const pedArr = this.pedestrianMesh.instanceMatrix.array as Float32Array;
      const pedWrap = 320;
      for (let i = 0; i < activePeds; i++) {
        const p = this.pedestrians[i];

        if (!p.knocked && canHitPeds && carSpeed > 11.5 && !this.isBlockedForPedestrian(p.x, p.z)) {
          const dx = p.x - vehiclePos.x;
          const dz = p.z - vehiclePos.z;
          if (dx * dx + dz * dz < 5.76) {
            p.knocked = true;
            p.knockedTimer = 3.2;
            const dLen = Math.max(0.4, Math.hypot(dx, dz));
            p.vx = vehicleVel.x * 1.15 + (dx / dLen) * 5.5;
            p.vz = vehicleVel.z * 1.15 + (dz / dLen) * 5.5;
            p.vy = 7.2 + Math.min(7.5, carSpeed * 0.25);
            p.spinX = (Math.random() - 0.5) * 14;
            p.spinZ = (Math.random() > 0.5 ? 1 : -1) * (8 + Math.random() * 6);
            newlyKnocked++;
          }
        }

        if (p.knocked) {
          p.knockedTimer -= delta;
          p.x += p.vx * delta;
          p.z += p.vz * delta;
          p.vy -= 19.6 * delta;
          p.y += p.vy * delta;
          if (p.y < 0) {
            p.y = 0;
            p.vy = Math.abs(p.vy) * 0.25;
            p.vx *= 0.62;
            p.vz *= 0.62;
            p.spinX *= 0.5;
            p.spinZ *= 0.5;
          }
          p.rotX += p.spinX * delta;
          p.rotZ += p.spinZ * delta;
          if (p.knockedTimer <= 0) {
            p.knocked = false;
            p.y = 0;
            p.rotX = 0;
            p.rotZ = 0;
            p.x = vehiclePos.x + (Math.random() > 0.5 ? 1 : -1) * (150 + Math.random() * 80);
            p.z = vehiclePos.z + (Math.random() > 0.5 ? 1 : -1) * (150 + Math.random() * 80);
          }
          _dummy.position.set(p.x, p.y, p.z);
          _dummy.rotation.set(p.rotX, 0, p.rotZ);
          _dummy.scale.setScalar(this.isBlockedForPedestrian(p.x, p.z) ? 0 : p.scale);
          _dummy.updateMatrix();
          this.pedestrianMesh.setMatrixAt(i, _dummy.matrix);
          continue;
        }

        const prevX = p.x;
        const prevZ = p.z;
        p.x += p.dirX * p.speed * delta;
        p.z += p.dirZ * p.speed * delta;

        if (p.x - vehiclePos.x > pedWrap) p.x -= pedWrap * 2;
        else if (p.x - vehiclePos.x < -pedWrap) p.x += pedWrap * 2;

        if (p.z - vehiclePos.z > pedWrap) p.z -= pedWrap * 2;
        else if (p.z - vehiclePos.z < -pedWrap) p.z += pedWrap * 2;

        if (this.isInBeachNoTrafficZone(p.x, p.z)) {
          p.x = -40 - ((i * 23) % 340);
        }

        if (avoidPlayerCarPed) {
          const dxC = p.x - carPos.x;
          const dzC = p.z - carPos.z;
          if (Math.abs(dxC) < 9.5 && Math.abs(dzC) < 9.5) {
            let localX = dxC * carCos - dzC * carSin;
            let localZ = dxC * carSin + dzC * carCos;
            const halfW = 1.95;
            const minZ = -3.35;
            const maxZ = 5.75;
            if (Math.abs(localX) < halfW + 1.4 && localZ > minZ - 1.5 && localZ < maxZ + 1.5) {
              const sideSign = localX >= 0 ? 1 : -1;
              if (Math.abs(localX) < halfW && localZ > minZ && localZ < maxZ) {
                const sidePen = halfW - Math.abs(localX);
                const frontPen = localZ - minZ;
                const rearPen = maxZ - localZ;
                if (frontPen < 1.0 && frontPen <= sidePen + 0.35) {
                  localZ = minZ;
                  localX += sideSign * p.speed * delta * 2.1;
                } else if (rearPen < 1.0 && rearPen <= sidePen + 0.35) {
                  localZ = maxZ;
                  localX += sideSign * p.speed * delta * 2.1;
                } else {
                  localX = sideSign * halfW;
                  localZ += (localZ < 1.2 ? -1 : 1) * p.speed * delta * 1.45;
                }
              } else {
                localX += sideSign * p.speed * delta * 1.65;
              }
              p.x = carPos.x + localX * carCos + localZ * carSin;
              p.z = carPos.z - localX * carSin + localZ * carCos;
            }
          }
        }

        const stepX = p.x - prevX;
        const stepZ = p.z - prevZ;
        let cy = p.dirZ;
        let sy = p.dirX;
        const stepSum = Math.abs(stepX) + Math.abs(stepZ);
        if (stepSum > 0.0001 && stepSum < 5) {
          const invLen = 1 / Math.hypot(stepX, stepZ);
          sy = stepX * invLen;
          cy = stepZ * invLen;
        }

        const strideBob = Math.abs(Math.sin(elapsed * 6.2 + p.phase)) * 0.09;
        const sc = this.isBlockedForPedestrian(p.x, p.z) ? 0 : p.scale;
        const o = i * 16;
        pedArr[o] = cy * sc;
        pedArr[o + 1] = 0;
        pedArr[o + 2] = -sy * sc;
        pedArr[o + 3] = 0;
        pedArr[o + 4] = 0;
        pedArr[o + 5] = sc;
        pedArr[o + 6] = 0;
        pedArr[o + 7] = 0;
        pedArr[o + 8] = sy * sc;
        pedArr[o + 9] = 0;
        pedArr[o + 10] = cy * sc;
        pedArr[o + 11] = 0;
        pedArr[o + 12] = p.x;
        pedArr[o + 13] = strideBob;
        pedArr[o + 14] = p.z;
        pedArr[o + 15] = 1;
      }
      this.pedestrianMesh.instanceMatrix.needsUpdate = true;
    } else {
      this.pedestrianMesh.visible = false;
    }

    // 2a. Animate Living City Citizens (Bench Sitters & Street Musicians)
    const showCitizens = spaceFactor < 0.65 && vehiclePos.y < 140 && this.cityCitizens.length > 0;
    this.citizenBodyMesh.visible = showCitizens;
    this.citizenHeadMesh.visible = showCitizens;
    if (showCitizens) {
      for (let i = 0; i < this.cityCitizens.length; i++) {
        const ct = this.cityCitizens[i];
        const sc = ct.scale;
        if (ct.mode === 'sit') {
          const nod = Math.sin(elapsed * 1.8 + ct.phase) * 0.08;
          _dummy.rotation.order = 'YXZ';
          _dummy.position.set(ct.x, ct.y + 0.38 * sc, ct.z);
          _dummy.rotation.set(0.18, ct.yaw, 0);
          _dummy.scale.set(sc, sc * 0.85, sc);
          _dummy.updateMatrix();
          this.citizenBodyMesh.setMatrixAt(i, _dummy.matrix);

          _dummy.position.set(ct.x, ct.y + 0.94 * sc, ct.z);
          _dummy.rotation.set(nod, ct.yaw + Math.sin(elapsed * 0.9 + ct.phase) * 0.25, 0);
          _dummy.scale.setScalar(sc);
          _dummy.updateMatrix();
          this.citizenHeadMesh.setMatrixAt(i, _dummy.matrix);
        } else {
          const groove = Math.sin(elapsed * 4.2 + ct.phase) * 0.09;
          _dummy.rotation.order = 'YXZ';
          _dummy.position.set(ct.x, ct.y + 0.68 * sc + Math.abs(groove) * 0.35, ct.z);
          _dummy.rotation.set(groove * 0.5, ct.yaw + groove * 0.9, groove);
          _dummy.scale.setScalar(sc);
          _dummy.updateMatrix();
          this.citizenBodyMesh.setMatrixAt(i, _dummy.matrix);

          _dummy.position.set(ct.x, ct.y + 1.44 * sc + Math.abs(groove) * 0.35, ct.z);
          _dummy.rotation.set(groove * 0.8, ct.yaw, 0);
          _dummy.scale.setScalar(sc);
          _dummy.updateMatrix();
          this.citizenHeadMesh.setMatrixAt(i, _dummy.matrix);
        }
      }
      _dummy.rotation.order = 'XYZ';
      this.citizenBodyMesh.instanceMatrix.needsUpdate = true;
      this.citizenHeadMesh.instanceMatrix.needsUpdate = true;
    }

    // 2b. Animate Peaceful Beach Visitors (Sunbathers, Shoreline Relaxers, Swimmers)
    const showBeachVisitors =
      spaceFactor < 0.55 && vehiclePos.y < 140 && Math.abs(vehiclePos.x - 635) < 680;
    this.beachVisitorBodyMesh.visible = showBeachVisitors;
    this.beachVisitorHeadMesh.visible = showBeachVisitors;
    if (showBeachVisitors) {
      for (let i = 0; i < this.beachVisitors.length; i++) {
        const v = this.beachVisitors[i];
        const sc = v.scale;
        if (v.mode === 'lounger') {
          const breathe = Math.sin(elapsed * 1.6 + v.phase) * 0.015;
          _dummy.rotation.order = 'XYZ';
          _dummy.position.set(v.baseX, v.baseY + breathe, v.baseZ);
          _dummy.rotation.set(0, 0, 1.32);
          _dummy.scale.setScalar(sc);
          _dummy.updateMatrix();
          this.beachVisitorBodyMesh.setMatrixAt(i, _dummy.matrix);

          _dummy.position.set(v.baseX - 0.74 * sc, v.baseY + 0.21 * sc + breathe, v.baseZ);
          _dummy.rotation.set(0, Math.sin(elapsed * 0.65 + v.phase) * 0.25, 0);
          _dummy.scale.setScalar(sc);
          _dummy.updateMatrix();
          this.beachVisitorHeadMesh.setMatrixAt(i, _dummy.matrix);
        } else if (v.mode === 'shore') {
          const t = elapsed * v.speed + v.phase;
          const sx = v.baseX + Math.sin(t * 0.55) * v.loopRx;
          const sz = v.baseZ + Math.cos(t * 0.42) * v.loopRz;
          const sy = computeBeachSlopeY(sx);
          const sway = Math.sin(elapsed * 2.1 + v.phase) * 0.04;
          const lookYaw = v.yaw + Math.sin(t * 0.5) * 0.45;
          _dummy.rotation.order = 'XYZ';
          _dummy.position.set(sx, sy + 0.68 * sc + Math.abs(sway), sz);
          _dummy.rotation.set(0, lookYaw, sway * 0.35);
          _dummy.scale.setScalar(sc);
          _dummy.updateMatrix();
          this.beachVisitorBodyMesh.setMatrixAt(i, _dummy.matrix);

          _dummy.position.set(sx, sy + 1.52 * sc + Math.abs(sway), sz);
          _dummy.rotation.set(0, lookYaw, 0);
          _dummy.scale.setScalar(sc);
          _dummy.updateMatrix();
          this.beachVisitorHeadMesh.setMatrixAt(i, _dummy.matrix);
        } else {
          const t = elapsed * v.speed + v.phase;
          const sx = v.baseX + Math.sin(t) * v.loopRx;
          const sz = v.baseZ + Math.cos(t) * v.loopRz;
          const vxDt = Math.cos(t) * v.loopRx * v.speed;
          const vzDt = -Math.sin(t) * v.loopRz * v.speed;
          const swimYaw = Math.atan2(vxDt, vzDt);
          const bob = Math.sin(elapsed * 2.8 + v.phase) * 0.055;
          const roll = Math.sin(elapsed * 4.4 + v.phase) * 0.22;

          _dummy.rotation.order = 'YXZ';
          _dummy.position.set(sx, WATER_SURFACE_Y - 0.22 + bob, sz);
          _dummy.rotation.set(1.42, swimYaw, roll);
          _dummy.scale.setScalar(sc);
          _dummy.updateMatrix();
          this.beachVisitorBodyMesh.setMatrixAt(i, _dummy.matrix);

          const fwdX = Math.sin(swimYaw);
          const fwdZ = Math.cos(swimYaw);
          _dummy.rotation.order = 'XYZ';
          _dummy.position.set(
            sx + fwdX * 0.74 * sc,
            WATER_SURFACE_Y - 0.04 + bob,
            sz + fwdZ * 0.74 * sc,
          );
          _dummy.rotation.set(0, swimYaw, 0);
          _dummy.scale.setScalar(sc);
          _dummy.updateMatrix();
          this.beachVisitorHeadMesh.setMatrixAt(i, _dummy.matrix);
        }
      }
      _dummy.rotation.order = 'XYZ';
      this.beachVisitorBodyMesh.instanceMatrix.needsUpdate = true;
      this.beachVisitorHeadMesh.instanceMatrix.needsUpdate = true;
    }

    // 3. Animate 3D Cloud Sea (direct Float32Array billboard matrix writes + sun-lit shader)
    const cloudWrap = 680;
    const atmoMask = THREE.MathUtils.clamp(1 - spaceFactor * 1.35, 0, 1);
    const targetCloudOpacity =
      (weather === 'clear' ? 0.28 : weather === 'cloudy' ? 0.58 : weather === 'rain' ? 0.65 : 0.76) *
      atmoMask;
    const cUniforms = this.cloudMaterial.uniforms;
    cUniforms.uOpacity.value = THREE.MathUtils.damp(
      cUniforms.uOpacity.value,
      targetCloudOpacity,
      1.5,
      delta,
    );
    cUniforms.uCloudTint.value.copy(cloudTint).lerp(_color.set(biome.cloudTint), 0.35);
    cUniforms.uSunDir.value.copy(sunDir);
    cUniforms.uNightFactor.value = nightFactor;

    const visibleCloudRatio =
      (weather === 'clear' ? 0.42 : weather === 'cloudy' ? 0.9 : 1.0) * biome.cloudDensity * this.fxScale;
    const activeClouds = Math.min(CLOUD_COUNT, Math.floor(CLOUD_COUNT * visibleCloudRatio));
    this.cloudMesh.count = activeClouds;
    this.cloudMesh.visible = cUniforms.uOpacity.value > 0.01;

    if (this.cloudMesh.visible) {
      _camRight.set(1, 0, 0).applyQuaternion(cameraQuat);
      _camUp.set(0, 1, 0).applyQuaternion(cameraQuat);
      _camFwd.set(0, 0, 1).applyQuaternion(cameraQuat);
      const cArr = this.cloudMesh.instanceMatrix.array as Float32Array;
      for (let i = 0; i < activeClouds; i++) {
        const p = this.cloudPuffs[i];
        p.ox += delta * (1.5 + p.layer * 0.75);
        p.oz += delta * (0.35 + p.layer * 0.2);
        const wx =
          vehiclePos.x +
          ((((p.ox - vehiclePos.x + cloudWrap) % (cloudWrap * 2)) + cloudWrap * 2) % (cloudWrap * 2) -
            cloudWrap);
        const wz =
          vehiclePos.z +
          ((((p.oz - vehiclePos.z + cloudWrap) % (cloudWrap * 2)) + cloudWrap * 2) % (cloudWrap * 2) -
            cloudWrap);
        const wy = p.oy + Math.sin(elapsed * 0.22 + i) * 1.1;

        const cR = p.cosRot;
        const sR = p.sinRot;
        const sx = p.scaleX;
        const sy = p.scaleY;
        const o = i * 16;

        cArr[o] = (_camRight.x * cR + _camUp.x * sR) * sx;
        cArr[o + 1] = (_camRight.y * cR + _camUp.y * sR) * sx;
        cArr[o + 2] = (_camRight.z * cR + _camUp.z * sR) * sx;
        cArr[o + 3] = 0;
        cArr[o + 4] = (-_camRight.x * sR + _camUp.x * cR) * sy;
        cArr[o + 5] = (-_camRight.y * sR + _camUp.y * cR) * sy;
        cArr[o + 6] = (-_camRight.z * sR + _camUp.z * cR) * sy;
        cArr[o + 7] = 0;
        cArr[o + 8] = _camFwd.x;
        cArr[o + 9] = _camFwd.y;
        cArr[o + 10] = _camFwd.z;
        cArr[o + 11] = 0;
        cArr[o + 12] = wx;
        cArr[o + 13] = wy;
        cArr[o + 14] = wz;
        cArr[o + 15] = 1;
      }
      this.cloudMesh.instanceMatrix.needsUpdate = true;
    }

    // 4. Velocity-Reactive 3D Precipitation (Rain & Snow — NEVER in clear/cloudy weather or inside cockpit/hangar!)
    const isSnowWeather = weather === 'snow';
    const precipBase = isSnowWeather
      ? 0.72
      : weather === 'storm'
        ? 0.58
        : weather === 'rain'
          ? this.biomeId === 'coruscant'
            ? 0.38
            : 0.48
          : 0;
    const targetRainOpacity =
      (shelteredInHangar ? 0 : precipBase) * THREE.MathUtils.clamp(1 - spaceFactor * 1.5, 0, 1);
    this.rainMaterial.opacity = THREE.MathUtils.damp(
      this.rainMaterial.opacity,
      targetRainOpacity,
      2.2,
      delta,
    );
    this.rainMaterial.color.set(isSnowWeather ? '#f8fafc' : biome.precipColor);

    const activeRainCount = Math.floor(RAIN_COUNT * this.fxScale);
    if (!isUnderwater && this.rainMaterial.opacity > 0.01 && activeRainCount > 0) {
      this.rainLines.visible = true;
      this.rainLines.geometry.setDrawRange(0, activeRainCount * 2);
      const fallSpeed = isSnowWeather
        ? 4.8
        : (weather === 'storm' ? 42 : 30) * biome.precipSpeedScale;
      const precipLen = isSnowWeather ? 0.24 : biome.precipLength;
      const precipDrift = isSnowWeather ? 4.4 : biome.precipDrift;
      const halfBox = 29;
      const boxSpan = halfBox * 2;
      const boxH = 38;
      const cosH = Math.cos(vehicleHeading);
      const sinH = Math.sin(vehicleHeading);

      const hasDrift = precipDrift > 0.001;
      for (let i = 0; i < activeRainCount; i++) {
        const idx = i * 3;
        const driftX = hasDrift ? Math.sin(elapsed * 0.6 + i) * precipDrift : 0;
        const driftZ = hasDrift ? Math.cos(elapsed * 0.5 + i) * precipDrift : 0;
        this.rainOffsets[idx] -= (vehicleVel.x - driftX) * delta * 0.85;
        this.rainOffsets[idx + 1] -= fallSpeed * delta;
        this.rainOffsets[idx + 2] -= (vehicleVel.z - driftZ) * delta * 0.85;

        if (this.rainOffsets[idx] > halfBox) this.rainOffsets[idx] -= boxSpan;
        else if (this.rainOffsets[idx] < -halfBox) this.rainOffsets[idx] += boxSpan;

        if (this.rainOffsets[idx + 1] < -12) this.rainOffsets[idx + 1] += boxH;

        if (this.rainOffsets[idx + 2] > halfBox) this.rainOffsets[idx + 2] -= boxSpan;
        else if (this.rainOffsets[idx + 2] < -halfBox) this.rainOffsets[idx + 2] += boxSpan;

        let ox = this.rainOffsets[idx];
        const oy = this.rainOffsets[idx + 1] + 4;
        let oz = this.rainOffsets[idx + 2];

        let streakDx = isSnowWeather ? driftX * 0.04 : vehicleVel.x * 0.04;
        let streakDz = isSnowWeather ? driftZ * 0.04 : vehicleVel.z * 0.04;

        // Strictly exclude the entire vehicle cabin + hull envelope (including wide UFO disc & long Truck) so NO water or snow ever enters inside!
        if (!isWalking) {
          let lx = ox * cosH - oz * sinH;
          const lz = ox * sinH + oz * cosH;
          const endOx = ox + streakDx;
          const endOz = oz + streakDz;
          const endLx = endOx * cosH - endOz * sinH;
          const endLz = endOx * sinH + endOz * cosH;

          const startInside = Math.abs(lx) < 2.25 && lz > -3.4 && lz < 5.35 && oy > -1.4 && oy < 3.5;
          const endInside = Math.abs(endLx) < 2.25 && endLz > -3.4 && endLz < 5.35 && oy + precipLen > -1.4 && oy < 3.5;

          if (startInside || endInside) {
            lx = lx >= 0 ? 4.0 : -4.0;
            ox = lx * cosH + lz * sinH;
            oz = -lx * sinH + lz * cosH;
            streakDx = 0;
            streakDz = 0;
          }
        }

        const rx = vehiclePos.x + ox;
        const ry = vehiclePos.y + oy;
        const rz = vehiclePos.z + oz;

        const pIdx = i * 6;
        this.rainPositions[pIdx] = rx;
        this.rainPositions[pIdx + 1] = ry;
        this.rainPositions[pIdx + 2] = rz;

        this.rainPositions[pIdx + 3] = rx + streakDx;
        this.rainPositions[pIdx + 4] = ry + precipLen;
        this.rainPositions[pIdx + 5] = rz + streakDz;
      }
      this.rainLines.geometry.attributes.position.needsUpdate = true;
    } else {
      this.rainLines.visible = false;
    }

    // 5. Underwater Rising Bubbles
    if (isUnderwater && !insideInterior && spaceFactor < 0.5) {
      this.bubblePoints.visible = true;
      for (let i = 0; i < BUBBLE_COUNT; i++) {
        const idx = i * 3;
        this.bubbleOffsets[idx + 1] += (1.25 + (i % 5) * 0.36) * delta;
        if (this.bubbleOffsets[idx + 1] > 8.5) {
          this.bubbleOffsets[idx + 1] = -13.5;
        }
        const bx = vehiclePos.x + this.bubbleOffsets[idx] + Math.sin(elapsed * 1.4 + i) * 0.25;
        const by = Math.min(WATER_SURFACE_Y - 0.12, vehiclePos.y + this.bubbleOffsets[idx + 1]);
        const bz = vehiclePos.z + this.bubbleOffsets[idx + 2] + Math.cos(elapsed * 1.2 + i) * 0.25;
        this.bubblePositions[idx] = bx;
        this.bubblePositions[idx + 1] = by;
        this.bubblePositions[idx + 2] = bz;
      }
      this.bubblePoints.geometry.attributes.position.needsUpdate = true;
    } else {
      this.bubblePoints.visible = false;
    }

    return newlyKnocked;
  }

  public dispose(): void {
    for (const d of this.disposables) {
      d.dispose();
    }
  }
}
