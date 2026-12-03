export type WeatherMode = 'clear' | 'cloudy' | 'rain' | 'storm' | 'snow';

export type WeatherSetting = 'auto' | WeatherMode;

export type SeasonId = 'winter' | 'spring' | 'summer' | 'autumn';

export type SeasonSetting = 'auto' | SeasonId;

export type TimePreset = 'auto' | 'dawn' | 'day' | 'sunset' | 'night';

export type BiomeId = 'coruscant' | 'earth' | 'kryos' | 'solaris' | 'verdant' | 'amethyst' | 'crimson';

export type PlanetId = string;

export type CabinThemeId = 'auto' | 'amber' | 'ice' | 'emerald' | 'rose' | 'violet';

export type InteriorMode = 'none' | 'cafe' | 'hotel' | 'observatory' | 'serbos' | 'aquapark';

export interface ElevatorOption {
  id: string;
  floorLabel: string;
  title: string;
  subtitle: string;
  target: 'street' | 'aquapark' | 'rooftop';
}

export type InteriorPose = 'stand' | 'sit' | 'lie';

export type VehicleFlightState =
  | 'road'
  | 'ascending'
  | 'flight'
  | 'descending'
  | 'launching_orbit'
  | 'orbit'
  | 'launching'
  | 'space'
  | 'entering';

export type SteeringMode = 'touch' | 'gyro';

export type AutopilotMode = 'off' | 'quest' | 'cruise';

export interface PlanetMarker {
  id: PlanetId;
  name: string;
  color: string;
  distanceKm: number;
  screenX: number; // -1..1 normalized screen X
  screenY: number; // -1..1 normalized screen Y
  inFront: boolean;
  isOrbiting: boolean;
}

export interface LandingSite {
  id: string;
  name: string;
  subtitle: string;
  x: number;
  z: number;
  approachX?: number;
  approachZ?: number;
  lookAtX?: number;
  lookAtZ?: number;
  accentHex: string;
  screenX: number;
  screenY: number;
  inFront: boolean;
}

export type VehicleTypeId = 'coupe';

export type VehiclePaintFinish = 'metallic' | 'gloss' | 'matte' | 'pearl';

export type VehicleWheelStyle = 'turbine' | 'sport' | 'aero' | 'offroad';

export interface VehicleCustomization {
  bodyColor: string;
  paintFinish: VehiclePaintFinish;
  wheelStyle: VehicleWheelStyle;
  wheelColor: string;
  glowColor: string | null;
  headlightColor: string;
  underglowOn: boolean;
  roofSpoiler: boolean;
  roofRack: boolean;
  sideStripe: boolean;
}

export const DEFAULT_VEHICLE_CUSTOMIZATION: VehicleCustomization = {
  bodyColor: '#161f2e',
  paintFinish: 'metallic',
  wheelStyle: 'turbine',
  wheelColor: '#475569',
  glowColor: null,
  headlightColor: '#e0f2fe',
  underglowOn: true,
  roofSpoiler: false,
  roofRack: false,
  sideStripe: false,
};

export type RvPose = 'stand' | 'lie';

export type RvStationKind =
  | 'bed'
  | 'tv'
  | 'coffee'
  | 'shower'
  | 'toilet'
  | 'fridge'
  | 'sunroof'
  | 'cab'
  | 'exit';

export type CompanionLocation = 'cab' | 'rv';

export type SpecialSpotKind = 'serbos_house' | 'red_square' | 'dome_edge' | 'reptiloid_city';

export interface SpecialSpotInfo {
  id: string;
  kind: SpecialSpotKind;
  name: string;
  actionLabel: string;
  x: number;
  z: number;
}

export type CitySpotKind =
  | 'city_kiosk'
  | 'conspiracy_terminal'
  | 'street_informant'
  | 'street_musician'
  | 'observation_deck';

export interface CitySpotInfo {
  id: string;
  kind: CitySpotKind;
  name: string;
  actionLabel: string;
  x: number;
  z: number;
}

export type QuestKind =
  | 'delivery'
  | 'cloud_glide'
  | 'planet_visit'
  | 'city_walk'
  | 'countryside'
  | 'cafe_visit'
  | 'hotel_visit'
  | 'serbos_visit'
  | 'earth_moscow'
  | 'earth_reptiloids'
  | 'orbit_landing'
  | 'road_rings'
  | 'couple_moments'
  | 'night_cruise'
  | 'observatory_scan'
  | 'rally_dispersal'
  | 'lightsaber_hunt'
  | 'bounty_hunt'
  | 'monster_hunt'
  | 'cafe_special'
  | 'serbos_mission'
  | 'rooftop_club'
  | 'aquapark_visit'
  | 'passenger_transport';

export type RpgRarity = 'common' | 'epic' | 'legendary' | 'mythic';

export type RpgSlot =
  | 'head'
  | 'shoulders'
  | 'amulet'
  | 'earrings'
  | 'torso'
  | 'bracers'
  | 'gloves'
  | 'belt'
  | 'legs'
  | 'boots'
  | 'ring1'
  | 'ring2'
  | 'weapon'
  | 'gadget';

export type RpgWeaponKind = 'fists' | 'blaster' | 'lightsaber';

export type RpgOwnerTarget = 'player' | 'companion';

export type RpgItemTarget = 'player' | 'companion' | 'both';

export type RpgEffectStyle = 'ember' | 'solar' | 'nova';

export interface RpgItem {
  uid: string;
  templateId: string;
  name: string;
  slot: RpgSlot;
  rarity: RpgRarity;
  ownerTarget?: RpgItemTarget;
  effectStyle?: RpgEffectStyle;
  weaponKind?: RpgWeaponKind;
  colorHex: string;
  accentHex: string;
  hpBonus: number;
  armorBonus: number;
  damageBonus: number;
  healBonus?: number;
  isUnique?: boolean;
  desc: string;
}

export type RpgEquipMap = Record<RpgSlot, RpgItem | null>;

export interface RpgStatsSummary {
  maxHp: number;
  armorPct: number;
  attackDmg: number;
  weaponKind: RpgWeaponKind;
  weaponColor: string;
  healPower: number;
}

export interface RpgStateSnapshot {
  hp: number;
  maxHp: number;
  walkStreakSec: number;
  playerInventory: RpgItem[];
  companionInventory: RpgItem[];
  playerEquipped: RpgEquipMap;
  companionEquipped: RpgEquipMap;
  playerStats: RpgStatsSummary;
  companionStats: RpgStatsSummary;
  weaponHolstered: boolean;
  gopniksActive: number;
  rallyActiveCount: number;
  rallyTotalCount: number;
  policeWanted: boolean;
  policeOfficersAlive: number;
  policeEscapeProgress: number;
  policeDispatchSec: number;
  bountyBossActive: boolean;
  bountyBossHp: number;
  bountyBossMaxHp: number;
  planetMonsterActive: boolean;
  planetMonsterHp: number;
  planetMonsterMaxHp: number;
  planetMonsterAlert: string | null;
  activeThreatLabel: string | null;
  nearbySaberName: string | null;
}

export interface LootAutoCollectSettings {
  common: boolean;
  epic: boolean;
  legendary: boolean;
  mythic: boolean;
}

export interface GameplaySettings {
  bossSpawnIntervalMin: number;
  lookStickSensitivity: number;
  lootAutoCollect: LootAutoCollectSettings;
}

export interface RoadsideChatOption {
  id: string;
  label: string;
  reply: string;
  acceptRide?: {
    passengerName: string;
    dropoffName: string;
    dropoffX: number;
    dropoffZ: number;
    reward: number;
  };
}

export interface RoadsideChatState {
  npcName: string;
  prompt: string;
  options: RoadsideChatOption[];
  repliedText: string | null;
}

export interface PassengerQuestState {
  questId: string;
  passengerName: string;
  phase: 'to_pickup' | 'in_rv';
  dropoffName: string;
  distanceM: number;
  canInteract: boolean;
}

export interface ActiveQuestSnapshot {
  id: string;
  kind: QuestKind;
  title: string;
  subtitle: string;
  reward: number;
  progressPct: number;
  distanceM: number | null;
  hasMarker: boolean;
  markerX: number;
  markerY: number;
  markerInFront: boolean;
}

export interface CafeMenuItem {
  id: string;
  name: string;
  desc: string;
  cost: number;
  moodReply: string;
}

export interface CabinThemeOption {
  id: CabinThemeId;
  name: string;
  hex: string;
  cost: number;
  unlocked: boolean;
}

export interface ControlInputs {
  throttle: boolean;
  brake: boolean;
  steerLeft: boolean;
  steerRight: boolean;
  steerAxis: number;
  pitchAxis?: number;
  climb: boolean;
  descend: boolean;
  boost: boolean;
  jump?: boolean;
}

export interface SaveMetaSnapshot {
  hasSave: boolean;
  savedAtLabel: string | null;
  planetName: string | null;
}

export interface AudioSettings {
  muted: boolean;
  masterVolume: number;
  engineVolume: number;
  radioVolume: number;
  worldVolume: number;
  sfxVolume: number;
}

export interface SimulationSnapshot {
  speedKmh: number;
  altitudeM: number;
  flightState: VehicleFlightState;
  isFlying: boolean;
  inSpace: boolean;
  inOrbit: boolean;
  inOrbitMode: boolean;
  canLaunchToOrbit: boolean;
  canLaunchToSpace: boolean;
  canEnterPlanet: boolean;
  planetId: PlanetId;
  biomeId: BiomeId;
  planetName: string;
  nearestPlanetId: PlanetId;
  nearestPlanetName: string;
  nearestPlanetDistKm: number;
  planetMarkers: PlanetMarker[];
  landingSites: LandingSite[];
  selectedLandingSiteId: string | null;
  timeOfDay: number;
  timeLabel: string;
  timeSpeed: number;
  activeWeather: WeatherMode;
  season: SeasonId;
  seasonLabel: string;
  zoneName: string;
  headingDeg: number;
  isWalking: boolean;
  canExitVehicle: boolean;
  distanceToCarM: number;
  hasCompanion: boolean;
  boostRemainingSec: number;
  credits: number;
  activeQuest: ActiveQuestSnapshot | null;
  availableQuests: ActiveQuestSnapshot[];
  nearbyCafeName: string | null;
  nearbyHotelName: string | null;
  nearbyObservatoryName: string | null;
  nearbySerbosName: string | null;
  nearbySpecialSpot: SpecialSpotInfo | null;
  nearbyCitySpot: CitySpotInfo | null;
  insideHangarName: string | null;
  interiorMode: InteriorMode;
  interiorPose: InteriorPose;
  interiorLabel: string | null;
  canSitNearby: boolean;
  canLieNearby: boolean;
  canExitInterior: boolean;
  holdHands: boolean;
  sleepFade: number;
  companionNote: string | null;
  serbosCoffeeServed: boolean;
  serbosDialogLine: string | null;
  autopilotActive: boolean;
  autopilotMode: AutopilotMode;
  canToggleAutopilot: boolean;
  autopilotStatusText: string | null;
  cabinTempC: number;
  cabinTintDark: boolean;
  cabinRoofLight: boolean;
  cabinHeadlightsOn: boolean;
  turnSignalLeft: boolean;
  turnSignalRight: boolean;
  cabinSeatsReclined: boolean;
  cabinMonitorOpen: boolean;
  cabinWipersOn: boolean;
  cabinAudioOn: boolean;
  engineRunning: boolean;
  audioSettings: AudioSettings;
  lookingAtDoorSide: 'left' | 'right' | null;
  leftWindowOpen: boolean;
  rightWindowOpen: boolean;
  canOpenWindow: boolean;
  cabinTheme: CabinThemeId;
  cabinThemes: CabinThemeOption[];
  vehicleId: VehicleTypeId;
  vehicleName: string;
  canEnterRvCabin: boolean;
  isInRvCabin: boolean;
  rvPose: RvPose;
  rvNearbyStation: RvStationKind | null;
  rvLightsOn: boolean;
  rvTvOn: boolean;
  rvShowerOn: boolean;
  rvCoffeeBrewed: boolean;
  rvWindowTinted: boolean;
  rvFridgeOpen: boolean;
  rvSunroofOpen: boolean;
  rvCustomizing: boolean;
  vehicleCustom: VehicleCustomization;
  companionLocation: CompanionLocation;
  companionRvActivity: string | null;
  pedestriansHitCount: number;
  graphicsQuality: number;
  gameplaySettings: GameplaySettings;
  roadsideChat: RoadsideChatState | null;
  passengerQuest: PassengerQuestState | null;
  nearbyRooftopClubName: string | null;
  isOnRooftopClub: boolean;
  canHoverExitOnRooftop: boolean;
  nearbyElevatorName: string | null;
  elevatorOptions: ElevatorOption[];
  elevatorModalOpen: boolean;
  canExitFromRooftopElevator: boolean;
  canRideAquaparkSlide: boolean;
  isRidingAquaparkSlide: boolean;
  rooftopBinocularsActive: boolean;
  canUseRooftopBinoculars: boolean;
  inWaterZone?: boolean;
  isUnderwater?: boolean;
  underwaterDepthM?: number;
  isSwimming?: boolean;
  isAtBeach?: boolean;
  thirdPersonView?: boolean;
  nearbyCinemaName?: string | null;
  worldPois?: WorldPoiInfo[];
  rpg: RpgStateSnapshot;
  toastMessage: string | null;
  saveMeta: SaveMetaSnapshot;
}

export type PoiCategory = 'cinema' | 'aquapark' | 'monument' | 'landmark';

export interface WorldPoiInfo {
  id: string;
  category: PoiCategory;
  name: string;
  subtitle: string;
  x: number;
  z: number;
  distanceM: number;
}

