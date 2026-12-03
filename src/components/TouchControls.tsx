import React, { useEffect, useRef, useState } from 'react';
import {
  Armchair,
  ArrowDown,
  ArrowUp,
  BedDouble,
  Bot,
  Building2,
  Camera,
  Car,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  CircleDot,
  Cloud,
  CloudLightning,
  CloudRain,
  Code2,
  Coffee,
  Compass,
  Copy,
  DoorOpen,
  Download,
  Droplets,
  Eye,
  EyeOff,
  Film,
  FolderOpen,
  Footprints,
  Heart,
  Home,
  Image as ImageIcon,
  Lightbulb,
  MapPin,
  Maximize2,
  MessageCircle,
  Minimize2,
  Moon,
  Music,
  Navigation,
  Orbit,
  Package,
  Paintbrush,
  Palette,
  PlaneLanding,
  PlaneTakeoff,
  Power,
  RefreshCw,
  Rocket,
  RotateCcw,
  Save,
  SlidersHorizontal,
  Smartphone,
  Snowflake,
  Sparkles,
  Sun,
  Telescope,
  Thermometer,
  Trash2,
  Tv,
  UserCheck,
  Users,
  UserX,
  Volume2,
  VolumeX,
  WifiOff,
  Wind,
  Wrench,
  X,
  Zap,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  generateAndroid17ApkProjectZip,
  GITHUB_WORKFLOW_YML,
} from '../engine/androidApkProject';
import { getCafeMenu, getCafeSceneIntro } from '../engine/events';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { usePWAInstall } from '../hooks/usePWAInstall';
import type {
  AudioSettings,
  CabinThemeId,
  GameplaySettings,
  LootAutoCollectSettings,
  PoiCategory,
  RpgOwnerTarget,
  RpgSlot,
  SeasonSetting,
  SimulationSnapshot,
  SteeringMode,
  TimePreset,
  VehicleCustomization,
  VehiclePaintFinish,
  VehicleWheelStyle,
  WeatherMode,
  WeatherSetting,
} from '../types/simulation';

interface TouchControlsProps {
  snapshot: SimulationSnapshot;
  hudHidden: boolean;
  onToggleHud: () => void;
  settingsOpen: boolean;
  onToggleSettings: () => void;
  journalOpen: boolean;
  onToggleJournal: () => void;
  cafeOpen: boolean;
  cafeReply: string | null;
  onOpenCafe: () => void;
  onCloseCafe: () => void;
  onOrderInCafe: (itemId: string) => void;
  onEnterCafe: () => void;
  onEnterHotel: () => void;
  onEnterObservatory: () => void;
  onEnterSerbos: () => void;
  onTalkSerbos: () => void;
  onLookAdamchik: () => void;
  onDrinkSerbosCoffee: () => void;
  onExitInterior: () => void;
  onSitInterior: () => void;
  onLieBed: () => void;
  onStandUp: () => void;
  onSleepHotel: () => void;
  onTalkCompanion: () => void;
  onKissCompanion: () => void;
  onCouplePhoto: () => void;
  onCuddleCompanion: () => void;
  onScanObservatory: () => void;
  onSetGraphicsQuality: (quality: number) => void;
  onUpdateGameplaySettings: (
    partial: Partial<GameplaySettings> & { lootAutoCollect?: Partial<LootAutoCollectSettings> },
  ) => void;
  onToggleHoldHands: () => void;
  onSelectQuest: (id: string) => void;
  onSkipQuest: () => void;
  onSelectCabinTheme: (id: CabinThemeId) => void;
  onToggleAutopilot: () => void;
  onToggleCruiseAutopilot: () => void;
  onStartQuestAutopilot: (questId?: string) => void;
  onToggleCabinTint: () => void;
  onToggleCabinRoofLight: () => void;
  onToggleCabinHeadlights: () => void;
  onToggleCabinSeatsRecline: () => void;
  onToggleCabinMonitor: () => void;
  onToggleCabinWipers: () => void;
  onToggleCabinAudio: () => void;
  onSetCameraZoom: (zoom: number) => void;
  onCaptureCameraPhoto: () => string | null;
  onSummonVehicle: () => void;
  onInteractCinema: () => void;
  onToggleThirdPersonView: () => void;
  onNavigateToPoi: (name: string, x: number, z: number) => void;
  onInteractCitySpot: () => void;
  onOpenElevator: () => void;
  onCloseElevator: () => void;
  onSelectElevatorFloor: (target: 'street' | 'aquapark' | 'rooftop') => void;
  onRideAquaparkSlide: () => void;
  onToggleRooftopBinoculars: () => void;
  onToggleEngineIgnition: () => void;
  onUpdateAudioSettings: (partial: Partial<AudioSettings>) => void;
  onToggleAudioMute: () => void;
  onToggleDoorWindow: () => void;
  onTriggerBoost: () => void;
  onToggleFlight: () => void;
  onEnterOrbit: () => void;
  onLaunchToSpace: () => void;
  onEnterPlanet: () => void;
  onSelectLandingSite: (siteId: string) => void;
  onDescendToSite: (siteId?: string) => void;
  onInteractSpecialSpot: () => void;
  onEnterRvCabin: () => void;
  onReturnToDriverSeat: () => void;
  onToggleRvLights: () => void;
  onToggleRvTv: () => void;
  onBrewRvCoffee: () => void;
  onToggleRvShower: () => void;
  onUseRvToilet: () => void;
  onToggleRvBedPose: () => void;
  onToggleRvWindowTint: () => void;
  onToggleRvSunroof: () => void;
  onUseRvFridge: () => void;
  onServeRvCoffee: () => void;
  onSetRvCustomizing: (active: boolean, panelOpen?: boolean) => void;
  onUpdateVehicleCustom: (partial: Partial<VehicleCustomization>) => void;
  onResetVehicleCustom: () => void;
  onCallCompanionToCab: () => void;
  onSendCompanionToRv: () => void;
  onSaveGame: () => void;
  onLoadSave: () => void;
  onResetProgress: () => void;
  onExitVehicle: () => void;
  onEnterVehicle: () => void;
  onToggleCompanion: () => void;
  inventoryOpen: boolean;
  onToggleInventory: () => void;
  onEquipItem: (uid: string, target: RpgOwnerTarget) => void;
  onUnequipSlot: (target: RpgOwnerTarget, slot: RpgSlot) => void;
  onDeleteItem: (uid: string) => void;
  onPerformAttack: () => void;
  onToggleWeaponHolstered: () => void;
  onStartCafeQuest: () => void;
  onStartSerbosMission: () => void;
  onStartMonsterAutopilot: () => void;
  onReplyRoadsideChat: (optionId: string) => void;
  onDismissRoadsideChat: () => void;
  onInteractPassenger: () => void;
  timePreset: TimePreset;
  onSelectTimePreset: (preset: TimePreset) => void;
  onScrubTime: (value: number) => void;
  onChangeTimeSpeed: (speed: number) => void;
  weatherSetting: WeatherSetting;
  onSelectWeather: (setting: WeatherSetting) => void;
  seasonSetting: SeasonSetting;
  onSelectSeason: (setting: SeasonSetting) => void;
  steeringMode: SteeringMode;
  onSelectSteeringMode: (mode: SteeringMode) => void;
  onCalibrateGyro: () => void;
  gyroSupported: boolean;
  gyroError: string | null;
  steerVisual: number;
  onSteerAxisChange: (axis: number) => void;
  onLookStickChange: (x: number, y: number) => void;
  onControlPress: (
    key: 'throttle' | 'brake' | 'boost' | 'climb' | 'descend' | 'jump',
    active: boolean,
  ) => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
}

const TIME_OPTIONS: { id: TimePreset; label: string }[] = [
  { id: 'auto', label: 'Авто' },
  { id: 'dawn', label: 'Рассвет' },
  { id: 'day', label: 'День' },
  { id: 'sunset', label: 'Закат' },
  { id: 'night', label: 'Ночь' },
];

const WEATHER_OPTIONS: { id: WeatherSetting; label: string }[] = [
  { id: 'auto', label: 'Авто' },
  { id: 'clear', label: 'Ясно' },
  { id: 'cloudy', label: 'Облачно' },
  { id: 'rain', label: 'Дождь' },
  { id: 'storm', label: 'Гроза' },
  { id: 'snow', label: 'Снег' },
];

const SEASON_OPTIONS: { id: SeasonSetting; label: string }[] = [
  { id: 'auto', label: 'Авто' },
  { id: 'winter', label: 'Зима' },
  { id: 'spring', label: 'Весна' },
  { id: 'summer', label: 'Лето' },
  { id: 'autumn', label: 'Осень' },
];

const WEATHER_LABELS: Record<WeatherMode, string> = {
  clear: 'Ясно',
  cloudy: 'Облачно',
  rain: 'Дождь',
  storm: 'Гроза',
  snow: 'Снег',
};

const BODY_COLOR_PRESETS: { hex: string; label: string }[] = [
  { hex: '#161f2e', label: 'Полуночный графит' },
  { hex: '#0b0f17', label: 'Обсидиан' },
  { hex: '#e2e8f0', label: 'Арктический белый' },
  { hex: '#64748b', label: 'Титан' },
  { hex: '#991b1b', label: 'Алый рубин' },
  { hex: '#b45309', label: 'Янтарная бронза' },
  { hex: '#1d4ed8', label: 'Королевский синий' },
  { hex: '#047857', label: 'Изумруд' },
  { hex: '#6d28d9', label: 'Ультрафиолет' },
  { hex: '#be185d', label: 'Кармин' },
];

const PAINT_FINISH_OPTIONS: { id: VehiclePaintFinish; label: string }[] = [
  { id: 'metallic', label: 'Металлик' },
  { id: 'gloss', label: 'Глянец' },
  { id: 'matte', label: 'Матовый' },
  { id: 'pearl', label: 'Перламутр' },
];

const WHEEL_STYLE_OPTIONS: { id: VehicleWheelStyle; label: string }[] = [
  { id: 'turbine', label: 'Турбина' },
  { id: 'sport', label: 'Спорт Y' },
  { id: 'aero', label: 'Аэро-диск' },
  { id: 'offroad', label: 'Внедорожье' },
];

const WHEEL_COLOR_PRESETS: { hex: string; label: string }[] = [
  { hex: '#475569', label: 'Графит' },
  { hex: '#0f172a', label: 'Чёрный хром' },
  { hex: '#e2e8f0', label: 'Серебро' },
  { hex: '#f59e0b', label: 'Золото' },
  { hex: '#ef4444', label: 'Спорт красный' },
  { hex: '#38bdf8', label: 'Ледяной хром' },
];

const GLOW_COLOR_PRESETS: { hex: string | null; label: string }[] = [
  { hex: null, label: 'Авто' },
  { hex: '#f59e0b', label: 'Янтарь' },
  { hex: '#38bdf8', label: 'Неон-голубой' },
  { hex: '#34d399', label: 'Изумруд' },
  { hex: '#fb7185', label: 'Розовый неон' },
  { hex: '#a78bfa', label: 'Фиолетовый' },
  { hex: '#ef4444', label: 'Алый' },
  { hex: '#fde047', label: 'Золотой' },
];

const HEADLIGHT_COLOR_PRESETS: { hex: string; label: string }[] = [
  { hex: '#e0f2fe', label: 'Ксенон' },
  { hex: '#fde047', label: 'Янтарный луч' },
  { hex: '#38bdf8', label: 'Голубой лёд' },
  { hex: '#f43f5e', label: 'Неон-розовый' },
  { hex: '#a78bfa', label: 'Ультрафиолет' },
];

function WeatherIcon({ mode }: { mode: WeatherMode }) {
  if (mode === 'clear') return <Sun className="w-3.5 h-3.5 text-amber-400 shrink-0" />;
  if (mode === 'cloudy') return <Cloud className="w-3.5 h-3.5 text-slate-300 shrink-0" />;
  if (mode === 'rain') return <CloudRain className="w-3.5 h-3.5 text-sky-400 shrink-0" />;
  if (mode === 'snow') return <Snowflake className="w-3.5 h-3.5 text-sky-200 shrink-0" />;
  return <CloudLightning className="w-3.5 h-3.5 text-indigo-300 shrink-0" />;
}

export const TouchControls: React.FC<TouchControlsProps> = ({
  snapshot,
  hudHidden,
  onToggleHud,
  settingsOpen,
  onToggleSettings,
  journalOpen,
  onToggleJournal,
  cafeOpen,
  cafeReply,
  onOpenCafe,
  onCloseCafe,
  onOrderInCafe,
  onEnterCafe,
  onEnterHotel,
  onEnterObservatory,
  onEnterSerbos,
  onTalkSerbos,
  onLookAdamchik,
  onDrinkSerbosCoffee,
  onExitInterior,
  onSitInterior,
  onLieBed,
  onStandUp,
  onSleepHotel,
  onTalkCompanion,
  onKissCompanion,
  onCouplePhoto,
  onCuddleCompanion,
  onScanObservatory,
  onSetGraphicsQuality,
  onUpdateGameplaySettings,
  onToggleHoldHands,
  onSelectQuest,
  onSkipQuest,
  onSelectCabinTheme,
  onToggleAutopilot,
  onToggleCruiseAutopilot,
  onStartQuestAutopilot,
  onToggleCabinTint,
  onToggleCabinRoofLight,
  onToggleCabinHeadlights,
  onToggleCabinSeatsRecline,
  onToggleCabinMonitor,
  onToggleCabinWipers,
  onToggleCabinAudio,
  onSetCameraZoom,
  onCaptureCameraPhoto,
  onSummonVehicle,
  onInteractCinema,
  onToggleThirdPersonView,
  onNavigateToPoi,
  onInteractCitySpot,
  onOpenElevator,
  onCloseElevator,
  onSelectElevatorFloor,
  onRideAquaparkSlide,
  onToggleRooftopBinoculars,
  onToggleEngineIgnition,
  onUpdateAudioSettings,
  onToggleAudioMute,
  onToggleDoorWindow,
  onTriggerBoost,
  onToggleFlight,
  onEnterOrbit,
  onLaunchToSpace,
  onEnterPlanet,
  onSelectLandingSite,
  onDescendToSite,
  onInteractSpecialSpot,
  onEnterRvCabin,
  onReturnToDriverSeat,
  onToggleRvLights,
  onToggleRvTv,
  onBrewRvCoffee,
  onToggleRvShower,
  onUseRvToilet,
  onToggleRvBedPose,
  onToggleRvWindowTint,
  onToggleRvSunroof,
  onUseRvFridge,
  onServeRvCoffee,
  onSetRvCustomizing,
  onUpdateVehicleCustom,
  onResetVehicleCustom,
  onCallCompanionToCab,
  onSendCompanionToRv,
  onSaveGame,
  onLoadSave,
  onResetProgress,
  onExitVehicle,
  onEnterVehicle,
  onToggleCompanion,
  inventoryOpen,
  onToggleInventory,
  onEquipItem: _onEquipItem,
  onUnequipSlot: _onUnequipSlot,
  onDeleteItem: _onDeleteItem,
  onPerformAttack,
  onToggleWeaponHolstered,
  onStartCafeQuest,
  onStartSerbosMission,
  onStartMonsterAutopilot,
  onReplyRoadsideChat,
  onDismissRoadsideChat,
  onInteractPassenger,
  timePreset,
  onSelectTimePreset,
  onScrubTime,
  onChangeTimeSpeed,
  weatherSetting,
  onSelectWeather,
  seasonSetting,
  onSelectSeason,
  steeringMode,
  onSelectSteeringMode,
  onCalibrateGyro,
  gyroSupported,
  gyroError,
  steerVisual,
  onSteerAxisChange,
  onLookStickChange,
  onControlPress,
  isFullscreen,
  onToggleFullscreen,
}) => {
  const insideInterior = snapshot.interiorMode !== 'none';
  const isWalking = snapshot.isWalking;
  const inRvCabin = snapshot.isInRvCabin && !insideInterior && !isWalking;
  const isSeatedOrLying =
    (insideInterior && snapshot.interiorPose !== 'stand') ||
    (inRvCabin && snapshot.rvPose === 'lie' && !snapshot.rvCustomizing);
  const isAir = snapshot.isFlying && !isWalking;
  const inOrbitMode = snapshot.inOrbitMode && !isWalking;
  const inDeepSpace = snapshot.inSpace && !isWalking;
  const inAnySpace = inDeepSpace || inOrbitMode;
  const showVerticalArrows =
    (isAir ||
      inAnySpace ||
      (!isWalking && (Boolean(snapshot.inWaterZone) || Boolean(snapshot.isUnderwater)))) &&
    !inRvCabin &&
    !insideInterior;
  const boostActive = snapshot.boostRemainingSec > 0;
  const boostPct = Math.min(100, Math.max(0, (snapshot.boostRemainingSec / 4) * 100));
  const cafeMenu = getCafeMenu(snapshot.biomeId);

  const [companionOpen, setCompanionOpen] = useState(false);
  const [cabinOpen, setCabinOpen] = useState(false);
  const [phoneScreen, setPhoneScreen] = useState<'closed' | 'home' | 'camera' | 'gallery' | 'interests'>('closed');
  const [poiFilter, setPoiFilter] = useState<'all' | PoiCategory>('all');
  const [photoSavedFeedback, setPhotoSavedFeedback] = useState<string | null>(null);
  const [cameraZoom, setCameraZoom] = useState(1.0);
  const [shutterFlash, setShutterFlash] = useState(false);
  const [phonePhotos, setPhonePhotos] = useState<
    { id: string; dataUrl: string; title: string; timestamp: string }[]
  >(() => {
    try {
      const raw = localStorage.getItem('coruscant_phone_photos_v1');
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
  const [selectedPhotoId, setSelectedPhotoId] = useState<string | null>(null);
  const [rvMenuOpen, setRvMenuOpen] = useState(false);
  const [rvTab, setRvTab] = useState<'home' | 'custom'>('home');
  const [htmlCopied, setHtmlCopied] = useState(false);
  const [ymlCopied, setYmlCopied] = useState(false);
  const [copyFeedback, setCopyFeedback] = useState<string | null>(null);
  const [apkFeedback, setApkFeedback] = useState<string | null>(null);
  const [showInstallGuide, setShowInstallGuide] = useState(false);
  const [showGithubGuide, setShowGithubGuide] = useState(false);
  const [exportBusy, setExportBusy] = useState<'apk' | 'html' | 'copy' | null>(null);
  const [bossBannerCollapsed, setBossBannerCollapsed] = useState(false);
  const [bossBannerDismissed, setBossBannerDismissed] = useState(false);
  const bossAlertActive = Boolean(
    snapshot.rpg?.planetMonsterActive || snapshot.rpg?.bountyBossActive,
  );

  useEffect(() => {
    if (!bossAlertActive) {
      setBossBannerDismissed(false);
      setBossBannerCollapsed(false);
    }
  }, [bossAlertActive]);

  useEffect(() => {
    if (phoneScreen !== 'camera' || hudHidden) {
      setCameraZoom(1.0);
      onSetCameraZoom(1.0);
    }
  }, [phoneScreen, hudHidden, onSetCameraZoom]);

  const persistPhonePhotos = (
    next: { id: string; dataUrl: string; title: string; timestamp: string }[],
  ) => {
    setPhonePhotos(next);
    try {
      localStorage.setItem('coruscant_phone_photos_v1', JSON.stringify(next));
    } catch {
      // If quota exceeded, keep newest half
      try {
        const trimmed = next.slice(0, Math.max(4, Math.floor(next.length / 2)));
        setPhonePhotos(trimmed);
        localStorage.setItem('coruscant_phone_photos_v1', JSON.stringify(trimmed));
      } catch {
        // Ignore storage restrictions
      }
    }
  };

  const handleUpdateCameraZoom = (nextZoom: number) => {
    const clamped = Math.min(12.0, Math.max(1.0, Number(nextZoom.toFixed(1))));
    setCameraZoom(clamped);
    onSetCameraZoom(clamped);
  };

  const handleTakePhonePhoto = () => {
    const dataUrl = onCaptureCameraPhoto();
    if (!dataUrl) return;
    setShutterFlash(true);
    window.setTimeout(() => setShutterFlash(false), 150);
    const timePart = snapshot.timeLabel.split(' · ')[0] || '';
    const stamp = new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
    const entry = {
      id: `photo_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      dataUrl,
      title: snapshot.zoneName || snapshot.planetName,
      timestamp: timePart ? `${timePart} (${stamp})` : stamp,
    };
    persistPhonePhotos([entry, ...phonePhotos].slice(0, 20));
  };

  const handleSavePhonePhotoToDevice = async (photo: {
    id: string;
    dataUrl: string;
    title: string;
    timestamp: string;
  }) => {
    try {
      const safeTitle = (photo.title || 'coruscant')
        .toLowerCase()
        .replace(/[^a-zа-яё0-9_-]+/gi, '_')
        .slice(0, 24);
      const filename = `coruscant_${safeTitle || 'photo'}_${Date.now()}.jpg`;
      let downloadUrl = photo.dataUrl;
      let objectUrl: string | null = null;
      try {
        const res = await fetch(photo.dataUrl);
        const blob = await res.blob();
        objectUrl = URL.createObjectURL(blob);
        downloadUrl = objectUrl;
      } catch {
        downloadUrl = photo.dataUrl;
      }
      const link = document.createElement('a');
      link.href = downloadUrl;
      link.download = filename;
      link.style.display = 'none';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      if (objectUrl) {
        window.setTimeout(() => URL.revokeObjectURL(objectUrl!), 4000);
      }
      setPhotoSavedFeedback('Фото сохранено на устройство');
      window.setTimeout(() => setPhotoSavedFeedback(null), 2600);
    } catch {
      setPhotoSavedFeedback('Не удалось сохранить снимок');
      window.setTimeout(() => setPhotoSavedFeedback(null), 2600);
    }
  };

  const handleDeletePhonePhoto = (id: string) => {
    const next = phonePhotos.filter((p) => p.id !== id);
    persistPhonePhotos(next);
    if (selectedPhotoId === id) {
      setSelectedPhotoId(null);
    }
  };

  const isBundledStandalone =
    typeof window !== 'undefined' &&
    (Boolean((window as unknown as { __CORUSCANT_STANDALONE__?: boolean }).__CORUSCANT_STANDALONE__) ||
      window.location.protocol === 'file:' ||
      window.location.hostname === 'appassets.androidplatform.net');

  const isOnline = useOnlineStatus();
  const { isInstallable, isInstalled, isIOS, isInIframe, install } = usePWAInstall();

  const fetchFullStandaloneHtml = async (): Promise<string> => {
    const res = await fetch('/downloads/cyber_horizon.html');
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    return await res.text();
  };

  const copyTextSafe = async (text: string): Promise<boolean> => {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch {
        // Fallback below
      }
    }
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.left = '-9999px';
    textarea.style.top = '0';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  };

  const handleInstallWebApk = async () => {
    if (isInstallable) {
      const ok = await install();
      if (ok) {
        setApkFeedback('Приложение установлено на устройство!');
        setShowInstallGuide(false);
        setTimeout(() => setApkFeedback(null), 4500);
        return;
      }
    }
    setShowInstallGuide((prev) => !prev);
  };

  const handleCopyAppUrl = async () => {
    try {
      await copyTextSafe(window.location.href);
      setApkFeedback('Ссылка скопирована! Откройте её в Chrome на Poco F6 и нажмите «Установить».');
      setTimeout(() => setApkFeedback(null), 5000);
    } catch {
      setApkFeedback('Скопируйте адрес из строки браузера и откройте в Chrome.');
      setTimeout(() => setApkFeedback(null), 5000);
    }
  };

  const handleCopyWorkflowYml = async () => {
    try {
      await copyTextSafe(GITHUB_WORKFLOW_YML);
      setYmlCopied(true);
      setApkFeedback('Содержимое build-apk.yml скопировано! Вставьте его в GitHub Actions.');
      setTimeout(() => {
        setYmlCopied(false);
        setApkFeedback(null);
      }, 4500);
    } catch {
      setApkFeedback('Не удалось скопировать workflow. Он также есть внутри архива в .github/workflows/build-apk.yml.');
      setTimeout(() => setApkFeedback(null), 5000);
    }
  };

  const handleDownloadAndroidApkProject = async () => {
    if (exportBusy) return;
    setExportBusy('apk');
    try {
      let zipBlob: Blob | null = null;
      try {
        const prebuiltRes = await fetch('/downloads/coruscant_horizon_android17_apk.zip');
        if (prebuiltRes.ok) {
          const contentType = prebuiltRes.headers.get('content-type') || '';
          if (!contentType.includes('text/html')) {
            zipBlob = await prebuiltRes.blob();
          }
        }
      } catch {
        // Fall back to generating ZIP in browser
      }
      if (!zipBlob) {
        const fullHtml = await fetchFullStandaloneHtml();
        zipBlob = generateAndroid17ApkProjectZip(fullHtml);
      }
      const url = URL.createObjectURL(zipBlob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'coruscant_horizon_android17_apk.zip';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setShowGithubGuide(true);
      setApkFeedback(
        'Архив coruscant_horizon_android17_apk.zip скачан! Внутри ПОЛНАЯ версия игры и проект для сборки APK на GitHub.',
      );
      setTimeout(() => setApkFeedback(null), 6000);
    } catch {
      setApkFeedback('Не удалось загрузить сборку игры для архива. Проверьте соединение.');
      setTimeout(() => setApkFeedback(null), 4500);
    } finally {
      setExportBusy(null);
    }
  };

  const handleCopyHtml = async () => {
    if (exportBusy) return;
    setExportBusy('copy');
    try {
      const code = await fetchFullStandaloneHtml();
      await copyTextSafe(code);
      setHtmlCopied(true);
      setCopyFeedback('Полный HTML-код игры скопирован! Сохраните как cyber_horizon.html и откройте в браузере.');
      setTimeout(() => {
        setHtmlCopied(false);
        setCopyFeedback(null);
      }, 4500);
    } catch {
      setCopyFeedback('Не удалось скопировать (файл слишком большой для буфера). Нажмите «Скачать cyber_horizon.html».');
      setTimeout(() => setCopyFeedback(null), 4500);
    } finally {
      setExportBusy(null);
    }
  };

  const handleDownloadHtml = async () => {
    if (exportBusy) return;
    setExportBusy('html');
    try {
      const code = await fetchFullStandaloneHtml();
      const blob = new Blob([code], { type: 'text/html;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'cyber_horizon.html';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setCopyFeedback('Полная версия cyber_horizon.html сохранена! Работает офлайн с полной 3D-графикой.');
      setTimeout(() => setCopyFeedback(null), 4500);
    } catch {
      setCopyFeedback('Не удалось скачать cyber_horizon.html. Проверьте соединение.');
      setTimeout(() => setCopyFeedback(null), 4000);
    } finally {
      setExportBusy(null);
    }
  };

  const steerPadRef = useRef<HTMLDivElement | null>(null);
  const steerPointerIdRef = useRef<number | null>(null);
  const [stickPos, setStickPos] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  const [pressedMap, setPressedMap] = useState<Record<string, boolean>>({});
  const activePointersRef = useRef<
    Map<number, 'throttle' | 'brake' | 'boost' | 'climb' | 'descend' | 'jump'>
  >(new Map());

  React.useEffect(() => {
    if (hudHidden || isSeatedOrLying) {
      activePointersRef.current.clear();
      setPressedMap({});
      steerPointerIdRef.current = null;
      setStickPos({ x: 0, y: 0 });
      onLookStickChange(0, 0);
      onSteerAxisChange(0);
      onControlPress('throttle', false);
      onControlPress('brake', false);
      onControlPress('boost', false);
      onControlPress('climb', false);
      onControlPress('descend', false);
      onControlPress('jump', false);
    }
  }, [hudHidden, isSeatedOrLying, onControlPress, onLookStickChange, onSteerAxisChange]);

  React.useEffect(() => {
    if (!showVerticalArrows) {
      for (const [pid, ctrl] of activePointersRef.current.entries()) {
        if (ctrl === 'climb' || ctrl === 'descend') {
          activePointersRef.current.delete(pid);
        }
      }
      setPressedMap((prev) =>
        prev.climb || prev.descend ? { ...prev, climb: false, descend: false } : prev,
      );
      onControlPress('climb', false);
      onControlPress('descend', false);
    }
  }, [showVerticalArrows, onControlPress]);

  React.useEffect(() => {
    if (steeringMode !== 'touch' && !isWalking && !inRvCabin) {
      steerPointerIdRef.current = null;
      setStickPos({ x: 0, y: 0 });
      onLookStickChange(0, 0);
      onSteerAxisChange(0);
    }
  }, [steeringMode, isWalking, inRvCabin, onLookStickChange, onSteerAxisChange]);

  React.useEffect(() => {
    if (settingsOpen || journalOpen || cafeOpen || inventoryOpen) {
      setCompanionOpen(false);
      setCabinOpen(false);
      setPhoneScreen('closed');
      setSelectedPhotoId(null);
      setRvMenuOpen(false);
      setRvTab('home');
      onSetRvCustomizing(false);
    }
  }, [settingsOpen, journalOpen, cafeOpen, inventoryOpen, onSetRvCustomizing]);

  React.useEffect(() => {
    if (insideInterior || isWalking || inRvCabin) {
      setCabinOpen(false);
    }
    if (!inRvCabin) {
      setRvMenuOpen(false);
      setRvTab('home');
      onSetRvCustomizing(false);
    }
  }, [insideInterior, isWalking, inRvCabin, onSetRvCustomizing]);

  const updateStickFromPoint = (clientX: number, clientY: number) => {
    const el = steerPadRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    const maxR = Math.max(12, rect.width * 0.36);
    let nx = (clientX - cx) / maxR;
    let ny = (clientY - cy) / maxR;
    const mag = Math.hypot(nx, ny);
    if (mag > 1) {
      nx /= mag;
      ny /= mag;
    }
    if (mag < 0.06) {
      nx = 0;
      ny = 0;
    }
    setStickPos({ x: nx, y: ny });
    onLookStickChange(nx, ny);
  };

  const handleSteerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (steerPointerIdRef.current !== null) return;
    steerPointerIdRef.current = e.pointerId;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer capture is unsupported
    }
    updateStickFromPoint(e.clientX, e.clientY);
  };

  const handleSteerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (steerPointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    updateStickFromPoint(e.clientX, e.clientY);
  };

  const handleSteerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (steerPointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    steerPointerIdRef.current = null;
    setStickPos({ x: 0, y: 0 });
    onLookStickChange(0, 0);
  };

  const handleHoldStart =
    (control: 'throttle' | 'brake' | 'boost' | 'climb' | 'descend' | 'jump') =>
    (e: React.PointerEvent<HTMLButtonElement>) => {
      e.stopPropagation();
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if pointer capture is unsupported
      }
      activePointersRef.current.set(e.pointerId, control);
      setPressedMap((prev) => ({ ...prev, [control]: true }));
      onControlPress(control, true);
    };

  const handleHoldEnd =
    (control: 'throttle' | 'brake' | 'boost' | 'climb' | 'descend' | 'jump') =>
    (e: React.PointerEvent<HTMLButtonElement>) => {
      if (activePointersRef.current.get(e.pointerId) !== control) return;
      e.stopPropagation();
      activePointersRef.current.delete(e.pointerId);
      setPressedMap((prev) => ({ ...prev, [control]: false }));
      onControlPress(control, false);
    };

  const knobPercent = 50 + -steerVisual * 38;

  const renderContextualButtons = (compact: boolean) => {
    const btnCls = compact
      ? 'min-h-[44px] px-2.5 rounded-xl border text-[11px] font-semibold inline-flex items-center justify-center gap-1 shadow-lg active:scale-95 transition-transform whitespace-nowrap shrink-0'
      : 'min-h-[50px] px-3.5 rounded-2xl border text-sm font-semibold inline-flex items-center justify-center gap-2 shadow-xl active:scale-95 transition-transform whitespace-nowrap shrink-0';
    const iconCls = compact ? 'w-3.5 h-3.5 shrink-0' : 'w-4 h-4 shrink-0';

    if (insideInterior) {
      return (
        <>
          <button
            type="button"
            onClick={onExitInterior}
            onPointerDown={(e) => e.stopPropagation()}
            className={`${btnCls} ${
              snapshot.canExitInterior
                ? 'bg-emerald-500/35 border-emerald-300 text-white'
                : 'bg-[#090d14]/88 border-white/20 text-slate-100'
            }`}
          >
            <DoorOpen className={`${iconCls} text-emerald-300`} />
            <span>На улицу</span>
          </button>

          {snapshot.canSitNearby && (
            <button
              type="button"
              onClick={onSitInterior}
              onPointerDown={(e) => e.stopPropagation()}
              className={`${btnCls} bg-amber-500/25 border-amber-400/55 text-amber-100`}
            >
              <Armchair className={`${iconCls} text-amber-300`} />
              <span>
                {snapshot.interiorMode === 'cafe'
                  ? 'Сесть за столик'
                  : snapshot.interiorMode === 'serbos'
                    ? 'За стол к Сербосу'
                    : snapshot.interiorMode === 'observatory'
                      ? 'На скамью'
                      : snapshot.interiorMode === 'aquapark'
                        ? 'На шезлонг'
                        : 'На диван'}
              </span>
            </button>
          )}

          {snapshot.canLieNearby && (
            <button
              type="button"
              onClick={onLieBed}
              onPointerDown={(e) => e.stopPropagation()}
              className={`${btnCls} bg-rose-500/25 border-rose-400/55 text-rose-100`}
            >
              <BedDouble className={`${iconCls} text-rose-300`} />
              <span>Прилечь вдвоём</span>
            </button>
          )}

          {snapshot.interiorPose !== 'stand' && (
            <button
              type="button"
              onClick={onStandUp}
              onPointerDown={(e) => e.stopPropagation()}
              className={`${btnCls} bg-sky-500/25 border-sky-400/55 text-sky-100`}
            >
              <Footprints className={`${iconCls} text-sky-300`} />
              <span>Встать</span>
            </button>
          )}

          {snapshot.interiorMode === 'cafe' && (
            <button
              type="button"
              onClick={onOpenCafe}
              onPointerDown={(e) => e.stopPropagation()}
              className={`${btnCls} bg-rose-500/25 border-rose-400/55 text-rose-100`}
            >
              <Coffee className={`${iconCls} text-rose-300`} />
              <span>{compact ? 'Кофе' : 'Меню кофе'}</span>
            </button>
          )}

          {snapshot.interiorMode === 'serbos' && (
            <>
              <button
                type="button"
                onClick={onDrinkSerbosCoffee}
                onPointerDown={(e) => e.stopPropagation()}
                className={`${btnCls} ${
                  snapshot.serbosCoffeeServed
                    ? 'bg-amber-500/35 border-amber-300 text-white'
                    : 'bg-amber-500/25 border-amber-400/55 text-amber-100'
                }`}
              >
                <Coffee className={`${iconCls} text-amber-300`} />
                <span>{snapshot.serbosCoffeeServed ? 'Кофе ✓' : compact ? 'Кофе с Сербосом' : 'Пить кофе с Сербосом'}</span>
              </button>

              <button
                type="button"
                onClick={onLookAdamchik}
                onPointerDown={(e) => e.stopPropagation()}
                className={`${btnCls} bg-cyan-500/25 border-cyan-400/55 text-cyan-100`}
              >
                <Sparkles className={`${iconCls} text-cyan-300`} />
                <span>{compact ? 'Адамчик ИИ' : 'Посмотреть на Адамчика ИИ'}</span>
              </button>

              <button
                type="button"
                onClick={onTalkSerbos}
                onPointerDown={(e) => e.stopPropagation()}
                className={`${btnCls} bg-emerald-500/25 border-emerald-400/55 text-emerald-100`}
              >
                <MessageCircle className={`${iconCls} text-emerald-300`} />
                <span>{compact ? 'Сербос' : 'Спросить Сербоса'}</span>
              </button>

              <button
                type="button"
                onClick={onStartSerbosMission}
                onPointerDown={(e) => e.stopPropagation()}
                className={`${btnCls} bg-orange-500/30 border-orange-400/65 text-orange-100`}
              >
                <Sparkles className={`${iconCls} text-orange-300`} />
                <span>{compact ? 'Задание' : 'Задание Сербоса'}</span>
              </button>
            </>
          )}

          {snapshot.interiorMode === 'hotel' && (
            <button
              type="button"
              onClick={onSleepHotel}
              onPointerDown={(e) => e.stopPropagation()}
              className={`${btnCls} bg-indigo-500/30 border-indigo-400/60 text-indigo-100`}
            >
              <Moon className={`${iconCls} text-indigo-300`} />
              <span>Поспать</span>
            </button>
          )}

          {snapshot.interiorMode === 'observatory' && (
            <button
              type="button"
              onClick={onScanObservatory}
              onPointerDown={(e) => e.stopPropagation()}
              className={`${btnCls} bg-cyan-500/30 border-cyan-400/60 text-cyan-100`}
            >
              <Telescope className={`${iconCls} text-cyan-300`} />
              <span>{compact ? 'Галактики' : 'Изучить галактики'}</span>
            </button>
          )}

          {snapshot.interiorMode === 'aquapark' && snapshot.canRideAquaparkSlide && (
            <button
              type="button"
              onClick={onRideAquaparkSlide}
              onPointerDown={(e) => e.stopPropagation()}
              className={`${btnCls} bg-cyan-500/35 border-cyan-300 text-white shadow-[0_0_16px_rgba(34,211,238,0.35)]`}
            >
              <Droplets className={`${iconCls} text-cyan-200`} />
              <span>{compact ? 'С горки!' : 'Скатиться с горки'}</span>
            </button>
          )}

          {snapshot.interiorMode === 'aquapark' && snapshot.nearbyElevatorName && (
            <button
              type="button"
              onClick={onOpenElevator}
              onPointerDown={(e) => e.stopPropagation()}
              className={`${btnCls} bg-indigo-500/35 border-indigo-300/75 text-white`}
            >
              <Building2 className={`${iconCls} text-indigo-200`} />
              <span>Лифт (этажи)</span>
            </button>
          )}

          {snapshot.hasCompanion && (
            <button
              type="button"
              onClick={onTalkCompanion}
              onPointerDown={(e) => e.stopPropagation()}
              className={`${btnCls} bg-rose-500/20 border-rose-300/45 text-rose-100`}
            >
              <MessageCircle className={`${iconCls} text-rose-300`} />
              <span>Поболтать</span>
            </button>
          )}
        </>
      );
    }

    if (inRvCabin) {
      const stationHint: Record<string, string> = {
        bed: 'Кровать',
        tv: 'ТВ',
        coffee: 'Кофе',
        shower: 'Душ',
        toilet: 'Туалет',
        fridge: 'Бар',
        sunroof: 'Люк',
        cab: 'За руль',
        exit: 'На улицу',
      };
      const nearLabel = snapshot.rvNearbyStation ? stationHint[snapshot.rvNearbyStation] : null;
      return (
        <>
          <button
            type="button"
            onClick={() => {
              setRvMenuOpen((prev) => {
                const next = !prev;
                if (rvTab === 'custom') {
                  onSetRvCustomizing(true, next);
                }
                return next;
              });
            }}
            onPointerDown={(e) => e.stopPropagation()}
            className={`${btnCls} ${
              rvMenuOpen
                ? 'bg-amber-500/40 border-amber-300 text-white shadow-[0_0_16px_rgba(245,158,11,0.35)]'
                : nearLabel || rvTab === 'custom'
                  ? 'bg-amber-500/30 border-amber-300 text-amber-50'
                  : 'bg-[#090d14]/88 border-white/25 text-amber-100'
            }`}
          >
            {rvTab === 'custom' ? (
              <Wrench className={`${iconCls} text-amber-200`} />
            ) : (
              <Home className={`${iconCls} text-amber-300`} />
            )}
            <span>
              {rvTab === 'custom'
                ? rvMenuOpen
                  ? compact
                    ? 'Свернуть окно'
                    : 'Мини-дом · Свернуть'
                  : compact
                    ? 'Тюнинг авто'
                    : 'Мини-дом · Тюнинг'
                : nearLabel
                  ? `Мини-дом · ${nearLabel}`
                  : 'Мини-дом'}
            </span>
            {rvMenuOpen ? (
              <ChevronDown className="w-3.5 h-3.5 text-amber-200" />
            ) : (
              <ChevronUp className="w-3.5 h-3.5 text-amber-200" />
            )}
          </button>

          {rvTab === 'custom' && !rvMenuOpen && (
            <button
              type="button"
              onClick={() => {
                setRvTab('home');
                setRvMenuOpen(false);
                onSetRvCustomizing(false, false);
              }}
              onPointerDown={(e) => e.stopPropagation()}
              className={`${btnCls} bg-[#090d14]/88 border-white/25 text-slate-100`}
            >
              <Home className={`${iconCls} text-amber-300`} />
              <span>В мини-дом</span>
            </button>
          )}
        </>
      );
    }

    return (
      <>
        {!inAnySpace && !isWalking && (
          <button
            type="button"
            onClick={onToggleFlight}
            onPointerDown={(e) => e.stopPropagation()}
            className={`${btnCls} ${
              isAir
                ? 'bg-sky-500/25 border-sky-400/55 text-sky-100'
                : 'bg-amber-500/25 border-amber-400/55 text-amber-100'
            }`}
          >
            {isAir ? (
              <>
                <PlaneLanding className={`${iconCls} text-sky-300`} />
                <span>На дорогу</span>
              </>
            ) : (
              <>
                <PlaneTakeoff className={`${iconCls} text-amber-300`} />
                <span>В облака</span>
              </>
            )}
          </button>
        )}

        {snapshot.canEnterRvCabin && (
          <button
            type="button"
            onClick={onEnterRvCabin}
            onPointerDown={(e) => e.stopPropagation()}
            className={`${btnCls} ${
              snapshot.autopilotActive
                ? 'bg-emerald-500/35 border-emerald-300 text-white shadow-[0_0_14px_rgba(16,185,129,0.3)]'
                : 'bg-amber-500/25 border-amber-400/55 text-amber-100'
            }`}
          >
            <Home className={`${iconCls} text-emerald-300`} />
            <span>{compact ? 'Мини-дом' : 'В мини-дом'}</span>
          </button>
        )}

        {snapshot.canExitVehicle && (
          <button
            type="button"
            onClick={onExitVehicle}
            onPointerDown={(e) => e.stopPropagation()}
            className={`${btnCls} ${
              snapshot.canHoverExitOnRooftop
                ? 'bg-cyan-500/30 border-cyan-300 text-cyan-50 shadow-[0_0_14px_rgba(34,211,238,0.35)]'
                : 'bg-emerald-500/25 border-emerald-400/55 text-emerald-100'
            }`}
          >
            <Footprints
              className={`${iconCls} ${
                snapshot.canHoverExitOnRooftop ? 'text-cyan-200' : 'text-emerald-300'
              }`}
            />
            <span>
              {snapshot.canHoverExitOnRooftop
                ? compact
                  ? 'На крышу'
                  : 'На крышу клуба'
                : snapshot.isFlying
                  ? 'Выйти (парение)'
                  : 'Выйти'}
            </span>
          </button>
        )}

        {isWalking && (
          <button
            type="button"
            onClick={onEnterVehicle}
            onPointerDown={(e) => e.stopPropagation()}
            className={`${btnCls} bg-amber-500/25 border-amber-400/55 text-amber-100`}
          >
            <Car className={`${iconCls} text-amber-300`} />
            <span>
              {snapshot.distanceToCarM > 6
                ? `В машину (${snapshot.distanceToCarM} м)`
                : 'В машину'}
            </span>
          </button>
        )}

        {isWalking && snapshot.hasCompanion && (
          <button
            type="button"
            onClick={onToggleHoldHands}
            onPointerDown={(e) => e.stopPropagation()}
            className={`${btnCls} ${
              snapshot.holdHands
                ? 'bg-rose-500/35 border-rose-300 text-white'
                : 'bg-[#090d14]/84 border-white/20 text-rose-100'
            }`}
          >
            <Heart className={`${iconCls} text-rose-300`} />
            <span>{snapshot.holdHands ? 'За руку ✓' : 'За руку'}</span>
          </button>
        )}

        {snapshot.canToggleAutopilot && (
          <>
            <button
              type="button"
              onClick={onToggleAutopilot}
              onPointerDown={(e) => e.stopPropagation()}
              className={`${btnCls} ${
                snapshot.autopilotMode === 'quest'
                  ? 'bg-cyan-500/35 border-cyan-300 text-white shadow-[0_0_14px_rgba(34,211,238,0.3)]'
                  : 'bg-[#090d14]/84 border-white/20 text-cyan-100'
              }`}
            >
              <Bot className={`${iconCls} text-cyan-300`} />
              <span>{snapshot.autopilotMode === 'quest' ? 'Автопилот ✓' : 'Автопилот'}</span>
            </button>

            <button
              type="button"
              onClick={onToggleCruiseAutopilot}
              onPointerDown={(e) => e.stopPropagation()}
              className={`${btnCls} ${
                snapshot.autopilotMode === 'cruise'
                  ? 'bg-emerald-500/35 border-emerald-300 text-white shadow-[0_0_14px_rgba(16,185,129,0.34)]'
                  : 'bg-[#090d14]/84 border-white/20 text-emerald-100'
              }`}
            >
              <Compass className={`${iconCls} text-emerald-300`} />
              <span>{snapshot.autopilotMode === 'cruise' ? 'Круиз ✓' : 'Круиз'}</span>
            </button>
          </>
        )}

        {snapshot.lookingAtDoorSide !== null && !isWalking && (
          <button
            type="button"
            onClick={onToggleDoorWindow}
            onPointerDown={(e) => e.stopPropagation()}
            className={`${btnCls} ${
              !snapshot.canOpenWindow
                ? 'bg-slate-800/85 border-slate-500/40 text-slate-300'
                : (snapshot.lookingAtDoorSide === 'left' ? snapshot.leftWindowOpen : snapshot.rightWindowOpen)
                  ? 'bg-sky-500/35 border-sky-300 text-white'
                  : 'bg-[#090d14]/88 border-sky-400/50 text-sky-100'
            }`}
          >
            <Wind className={`${iconCls} text-sky-300`} />
            <span>
              {!snapshot.canOpenWindow
                ? 'Окно 🔒'
                : (snapshot.lookingAtDoorSide === 'left' ? snapshot.leftWindowOpen : snapshot.rightWindowOpen)
                  ? 'Закрыть окно'
                  : 'Открыть окно'}
            </span>
          </button>
        )}

        {snapshot.nearbySerbosName && !inAnySpace && (
          <button
            type="button"
            onClick={onEnterSerbos}
            onPointerDown={(e) => e.stopPropagation()}
            className={`${btnCls} bg-amber-500/35 border-amber-300 text-amber-50`}
          >
            <Home className={`${iconCls} text-amber-200`} />
            <span>{compact ? 'К Сербосу' : 'Зайти к Сербосу'}</span>
          </button>
        )}

        {snapshot.nearbySpecialSpot &&
          !(snapshot.nearbySpecialSpot.kind === 'serbos_house' && snapshot.nearbySerbosName) &&
          !inAnySpace && (
          <button
            type="button"
            onClick={onInteractSpecialSpot}
            onPointerDown={(e) => e.stopPropagation()}
            className={`${btnCls} bg-amber-500/30 border-amber-300/65 text-amber-50`}
          >
            <MapPin className={`${iconCls} text-amber-300`} />
            <span>
              {compact && snapshot.nearbySpecialSpot.actionLabel.length > 18
                ? snapshot.nearbySpecialSpot.name.split(' · ')[0]
                : snapshot.nearbySpecialSpot.actionLabel}
            </span>
          </button>
        )}

        {snapshot.nearbyElevatorName && !inAnySpace && (
          <button
            type="button"
            onClick={onOpenElevator}
            onPointerDown={(e) => e.stopPropagation()}
            className={`${btnCls} bg-indigo-500/35 border-indigo-300/75 text-white shadow-[0_0_14px_rgba(99,102,241,0.32)]`}
          >
            <Building2 className={`${iconCls} text-indigo-200`} />
            <span>{compact ? 'Лифт' : 'Лифт (этажи)'}</span>
          </button>
        )}

        {(snapshot.canUseRooftopBinoculars || snapshot.rooftopBinocularsActive) && !inAnySpace && (
          <button
            type="button"
            onClick={onToggleRooftopBinoculars}
            onPointerDown={(e) => e.stopPropagation()}
            className={`${btnCls} ${
              snapshot.rooftopBinocularsActive
                ? 'bg-cyan-500/40 border-cyan-200 text-white shadow-[0_0_14px_rgba(34,211,238,0.4)]'
                : 'bg-cyan-500/25 border-cyan-400/60 text-cyan-100'
            }`}
          >
            <Telescope className={`${iconCls} text-cyan-200`} />
            <span>{snapshot.rooftopBinocularsActive ? 'Бинокль ✓' : 'Бинокль 3.2×'}</span>
          </button>
        )}

        {snapshot.nearbyCitySpot && !inAnySpace && (
          <button
            type="button"
            onClick={onInteractCitySpot}
            onPointerDown={(e) => e.stopPropagation()}
            className={`${btnCls} ${
              snapshot.nearbyCitySpot.kind === 'conspiracy_terminal'
                ? 'bg-emerald-500/30 border-emerald-300/70 text-emerald-50'
                : snapshot.nearbyCitySpot.kind === 'city_kiosk'
                  ? 'bg-amber-500/30 border-amber-300/70 text-amber-50'
                  : snapshot.nearbyCitySpot.kind === 'street_musician'
                    ? 'bg-fuchsia-500/30 border-fuchsia-300/70 text-fuchsia-50'
                    : snapshot.nearbyCitySpot.kind === 'observation_deck'
                      ? 'bg-cyan-500/30 border-cyan-300/70 text-cyan-50'
                      : 'bg-sky-500/30 border-sky-300/70 text-sky-50'
            }`}
          >
            {snapshot.nearbyCitySpot.kind === 'conspiracy_terminal' ? (
              <Sparkles className={`${iconCls} text-emerald-300`} />
            ) : snapshot.nearbyCitySpot.kind === 'city_kiosk' ? (
              <Coffee className={`${iconCls} text-amber-300`} />
            ) : snapshot.nearbyCitySpot.kind === 'street_musician' ? (
              <Music className={`${iconCls} text-fuchsia-300`} />
            ) : snapshot.nearbyCitySpot.kind === 'observation_deck' ? (
              <Telescope className={`${iconCls} text-cyan-300`} />
            ) : (
              <MessageCircle className={`${iconCls} text-sky-300`} />
            )}
            <span>
              {compact && snapshot.nearbyCitySpot.actionLabel.length > 16
                ? snapshot.nearbyCitySpot.name.split(' · ')[0]
                : snapshot.nearbyCitySpot.actionLabel}
            </span>
          </button>
        )}

        {snapshot.nearbyCafeName && !inAnySpace && (
          <button
            type="button"
            onClick={onEnterCafe}
            onPointerDown={(e) => e.stopPropagation()}
            className={`${btnCls} bg-rose-500/25 border-rose-400/55 text-rose-100`}
          >
            <Coffee className={`${iconCls} text-rose-300`} />
            <span>Кафе</span>
          </button>
        )}

        {snapshot.nearbyCinemaName && !inAnySpace && (
          <button
            type="button"
            onClick={onInteractCinema}
            onPointerDown={(e) => e.stopPropagation()}
            className={`${btnCls} bg-fuchsia-500/25 border-fuchsia-400/55 text-fuchsia-100`}
          >
            <Film className={`${iconCls} text-fuchsia-300`} />
            <span>Кино</span>
          </button>
        )}

        {snapshot.nearbyHotelName && !inAnySpace && (
          <button
            type="button"
            onClick={onEnterHotel}
            onPointerDown={(e) => e.stopPropagation()}
            className={`${btnCls} bg-indigo-500/25 border-indigo-400/55 text-indigo-100`}
          >
            <Building2 className={`${iconCls} text-indigo-300`} />
            <span>Отель</span>
          </button>
        )}

        {snapshot.nearbyObservatoryName && !inAnySpace && (
          <button
            type="button"
            onClick={onEnterObservatory}
            onPointerDown={(e) => e.stopPropagation()}
            className={`${btnCls} bg-cyan-500/25 border-cyan-400/55 text-cyan-100`}
          >
            <Telescope className={`${iconCls} text-cyan-300`} />
            <span>{compact ? 'Купол' : 'Обсерватория'}</span>
          </button>
        )}

        {snapshot.canLaunchToOrbit && !inAnySpace && (
          <button
            type="button"
            onClick={onEnterOrbit}
            onPointerDown={(e) => e.stopPropagation()}
            className={`${btnCls} bg-cyan-500/30 border-cyan-400/60 text-cyan-100`}
          >
            <Orbit className={`${iconCls} text-cyan-300`} />
            <span>На орбиту</span>
          </button>
        )}

        {inOrbitMode && (
          <button
            type="button"
            onClick={() => onDescendToSite()}
            onPointerDown={(e) => e.stopPropagation()}
            className={`${btnCls} bg-emerald-500/35 border-emerald-300/75 text-white`}
          >
            <PlaneLanding className={`${iconCls} text-emerald-200`} />
            <span>{compact ? 'Посадка' : 'Приземлиться'}</span>
          </button>
        )}

        {snapshot.canLaunchToSpace && (
          <button
            type="button"
            onClick={onLaunchToSpace}
            onPointerDown={(e) => e.stopPropagation()}
            className={`${btnCls} bg-violet-500/30 border-violet-400/60 text-violet-100`}
          >
            <Rocket className={`${iconCls} text-violet-300`} />
            <span>В космос</span>
          </button>
        )}

        {snapshot.canEnterPlanet && (
          <button
            type="button"
            onClick={onEnterPlanet}
            onPointerDown={(e) => e.stopPropagation()}
            className={`${btnCls} bg-emerald-500/30 border-emerald-400/60 text-emerald-100`}
          >
            <Orbit className={`${iconCls} text-emerald-300`} />
            <span>{compact ? 'На орбиту' : `Орбита · ${snapshot.nearestPlanetName}`}</span>
          </button>
        )}
      </>
    );
  };

  return (
    <div className="fixed inset-0 z-20 pointer-events-none safe-area-hud box-border flex flex-col justify-between overflow-hidden">
      {/* Subtle Space Planet Markers */}
      {inDeepSpace && !inRvCabin && !hudHidden && (
        <div className="absolute inset-0 pointer-events-none overflow-hidden">
          {snapshot.planetMarkers.map((m) => {
            const leftPct = 50 + m.screenX * 44;
            const topPct = 50 - m.screenY * 38;
            return (
              <div
                key={m.id}
                className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center gap-0.5 transition-opacity"
                style={{
                  left: `${leftPct}%`,
                  top: `${topPct}%`,
                  opacity: m.inFront ? 0.9 : 0.42,
                }}
              >
                <div
                  className="w-2.5 h-2.5 rounded-full border border-white/70 shadow-sm"
                  style={{ backgroundColor: m.color }}
                />
                <span className="px-1.5 py-0.5 rounded bg-[#090d14]/75 border border-white/15 text-[10px] font-medium text-white whitespace-nowrap">
                  {m.name} · {m.distanceKm} км
                </span>
              </div>
            );
          })}
        </div>
      )}

      {/* Orbital 3D Landing Site Pins */}
      {inOrbitMode && !inRvCabin && !hudHidden && !settingsOpen && !journalOpen && (
        <div className="absolute inset-0 pointer-events-none overflow-hidden">
          {snapshot.landingSites.map((site) => {
            if (!site.inFront) return null;
            const leftPct = 50 + site.screenX * 44;
            const topPct = 50 - site.screenY * 38;
            const isSelected = snapshot.selectedLandingSiteId === site.id;
            return (
              <button
                key={site.id}
                type="button"
                onClick={() => onSelectLandingSite(site.id)}
                onPointerDown={(e) => e.stopPropagation()}
                className="pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center gap-0.5 transition-transform active:scale-95"
                style={{
                  left: `${leftPct}%`,
                  top: `${topPct}%`,
                }}
              >
                <div
                  className={`w-4 h-4 rounded-full border-2 shadow-lg transition-transform ${
                    isSelected ? 'scale-125 border-white ring-2 ring-emerald-300/80' : 'border-white/80'
                  }`}
                  style={{ backgroundColor: site.accentHex }}
                />
                <span
                  className={`px-2 py-0.5 rounded-lg border text-[10px] font-semibold whitespace-nowrap shadow-md ${
                    isSelected
                      ? 'bg-emerald-500/90 border-emerald-200 text-slate-950'
                      : 'bg-[#090d14]/82 border-white/20 text-white'
                  }`}
                >
                  {site.name}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Center Blaster Aim Crosshair (on foot with blaster equipped & unholstered) */}
      {!hudHidden &&
        isWalking &&
        !insideInterior &&
        !inRvCabin &&
        !snapshot.rpg?.weaponHolstered &&
        snapshot.rpg?.playerStats?.weaponKind === 'blaster' && (
          <div className="pointer-events-none fixed inset-0 z-10 flex items-center justify-center">
            <div className="relative w-7 h-7 flex items-center justify-center">
              <div className="absolute inset-0 rounded-full border border-cyan-300/75 shadow-[0_0_8px_rgba(34,211,238,0.45)]" />
              <div className="absolute left-1/2 -top-1.5 -translate-x-1/2 w-[1.5px] h-2 bg-cyan-300/90" />
              <div className="absolute left-1/2 -bottom-1.5 -translate-x-1/2 w-[1.5px] h-2 bg-cyan-300/90" />
              <div className="absolute top-1/2 -left-1.5 -translate-y-1/2 h-[1.5px] w-2 bg-cyan-300/90" />
              <div className="absolute top-1/2 -right-1.5 -translate-y-1/2 h-[1.5px] w-2 bg-cyan-300/90" />
              <div className="w-1.5 h-1.5 rounded-full bg-cyan-200 shadow-[0_0_6px_rgba(165,243,252,0.95)]" />
            </div>
          </div>
        )}

      {/* Subtle Quest Waypoint Marker */}
      {!inAnySpace && !inRvCabin && !insideInterior && !hudHidden && snapshot.activeQuest?.hasMarker && (
        <div className="absolute inset-0 pointer-events-none overflow-hidden">
          <div
            className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center gap-0.5 transition-opacity"
            style={{
              left: `${50 + snapshot.activeQuest.markerX * 42}%`,
              top: `${50 - snapshot.activeQuest.markerY * 36}%`,
              opacity: snapshot.activeQuest.markerInFront ? 0.92 : 0.45,
            }}
          >
            <div className="w-6 h-6 rounded-full bg-amber-500/25 border border-amber-300/80 flex items-center justify-center shadow">
              <MapPin className="w-3.5 h-3.5 text-amber-200" />
            </div>
            {snapshot.activeQuest.distanceM !== null && (
              <span className="px-1.5 py-0.5 rounded bg-[#090d14]/85 border border-amber-400/35 text-[10px] font-mono-tabular text-amber-100 whitespace-nowrap">
                {snapshot.activeQuest.distanceM} м
              </span>
            )}
          </div>
        </div>
      )}

      {/* Passenger Transport Quest & Roadside Car Window Chat Stack */}
      {!hudHidden && !settingsOpen && !journalOpen && (snapshot.passengerQuest || (snapshot.roadsideChat && !cabinOpen)) && (
        <div className="pointer-events-none fixed bottom-28 sm:bottom-24 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-2 max-w-[92vw]">
          {snapshot.passengerQuest && (
            <div
              className="pointer-events-auto w-fit max-w-full px-3.5 py-2 rounded-2xl bg-[#090d14]/92 border border-emerald-400/45 shadow-2xl flex items-center gap-3"
              onPointerDown={(e) => e.stopPropagation()}
            >
              <div className="min-w-0">
                <div className="text-[11px] font-semibold text-emerald-200 truncate">
                  {snapshot.passengerQuest.phase === 'to_pickup'
                    ? `Пассажир ждёт: ${snapshot.passengerQuest.passengerName}`
                    : `В салоне: ${snapshot.passengerQuest.passengerName} → ${snapshot.passengerQuest.dropoffName}`}
                </div>
                <div className="text-[10px] text-slate-300">
                  {snapshot.passengerQuest.phase === 'to_pickup'
                    ? `До посадки: ${snapshot.passengerQuest.distanceM} м`
                    : `До высадки: ${snapshot.passengerQuest.distanceM} м`}
                </div>
              </div>
              {snapshot.passengerQuest.canInteract && (
                <button
                  type="button"
                  onClick={onInteractPassenger}
                  className="min-h-[34px] px-3 rounded-xl bg-emerald-500/35 hover:bg-emerald-500/45 border border-emerald-300/75 text-xs font-semibold text-white whitespace-nowrap shrink-0 active:scale-95 transition-transform"
                >
                  {snapshot.passengerQuest.phase === 'to_pickup'
                    ? 'Посадить в автодом'
                    : 'Высадить пассажира'}
                </button>
              )}
            </div>
          )}

          {snapshot.roadsideChat && !cabinOpen && (
            <div
              className="pointer-events-auto w-[min(410px,92vw)] rounded-2xl bg-[#090d14]/95 border border-sky-400/45 shadow-2xl p-3 flex flex-col gap-2"
              onPointerDown={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <MessageCircle className="w-4 h-4 text-sky-300 shrink-0" />
                  <span className="text-xs font-semibold text-sky-200 truncate">
                    Разговор у окна · {snapshot.roadsideChat.npcName}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={onDismissRoadsideChat}
                  className="w-7 h-7 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 inline-flex items-center justify-center shrink-0"
                  aria-label="Закрыть диалог у окна"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <p className="text-xs text-slate-100 leading-snug">
                {snapshot.roadsideChat.repliedText ?? snapshot.roadsideChat.prompt}
              </p>
              {!snapshot.roadsideChat.repliedText && (
                <div className="flex flex-wrap gap-1.5">
                  {snapshot.roadsideChat.options.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onReplyRoadsideChat(opt.id)}
                      className="min-h-[34px] px-2.5 py-1 rounded-xl bg-sky-500/20 hover:bg-sky-500/35 border border-sky-400/45 text-[11px] font-medium text-sky-100 text-left active:scale-95 transition-transform"
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Top Boss / Planet Monster Alert (Collapsible & Dismissible) + Live HP + Autopilot & Toast */}
      {!hudHidden &&
        ((bossAlertActive && !bossBannerDismissed) || snapshot.toastMessage) && (
          <div className="pointer-events-none fixed top-16 sm:top-14 left-1/2 -translate-x-1/2 z-20 max-w-[92vw] flex flex-col items-center gap-1.5">
            {bossAlertActive &&
              !bossBannerDismissed &&
              (() => {
                const isPlanetMonster = Boolean(snapshot.rpg?.planetMonsterActive);
                const curHp = isPlanetMonster
                  ? snapshot.rpg.planetMonsterHp
                  : snapshot.rpg.bountyBossHp;
                const maxHp = Math.max(
                  1,
                  isPlanetMonster
                    ? snapshot.rpg.planetMonsterMaxHp
                    : snapshot.rpg.bountyBossMaxHp,
                );
                const pct = Math.max(0, Math.min(100, Math.round((curHp / maxHp) * 100)));
                const title = isPlanetMonster
                  ? 'Гигантский монстр на планете!'
                  : 'Босс-цель контракта';

                if (bossBannerCollapsed) {
                  return (
                    <div
                      className="pointer-events-auto rounded-xl bg-[#1a0d05]/92 border border-orange-400/65 shadow-lg pl-3 pr-1.5 py-1 flex items-center gap-2 text-[11px] font-semibold text-orange-100"
                      onPointerDown={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() => setBossBannerCollapsed(false)}
                        className="flex items-center gap-2 hover:text-white active:scale-95 transition-transform"
                      >
                        <span className="w-2 h-2 rounded-full bg-orange-400 shrink-0" />
                        <span>{isPlanetMonster ? 'Монстр' : 'Босс'}</span>
                        <span className="font-mono-tabular text-orange-200">{pct}%</span>
                        <div className="w-12 h-1.5 rounded-full bg-white/10 overflow-hidden">
                          <div
                            className="h-full bg-gradient-to-r from-orange-500 to-amber-300"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <ChevronDown className="w-3.5 h-3.5 text-orange-300 shrink-0" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setBossBannerDismissed(true)}
                        aria-label="Закрыть уведомление (останется в списке заданий)"
                        title="Закрыть (задание останется в списке)"
                        className="p-1 rounded-lg hover:bg-red-500/25 text-orange-200 hover:text-red-100 inline-flex items-center justify-center shrink-0"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                }

                return (
                  <div
                    className="pointer-events-auto w-[min(470px,92vw)] rounded-2xl bg-[#1a0d05]/94 border border-orange-400/70 shadow-[0_0_24px_rgba(249,115,22,0.35)] px-3 py-2 flex items-center justify-between gap-2"
                    onPointerDown={(e) => e.stopPropagation()}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-orange-200">
                        <span className="truncate flex items-center gap-1.5">
                          <span className="w-2 h-2 rounded-full bg-orange-400 shrink-0" />
                          <span>{title}</span>
                        </span>
                        <span className="font-mono-tabular text-orange-100 shrink-0">
                          {Math.round(curHp)}/{Math.round(maxHp)}
                        </span>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-white/10 overflow-hidden mt-1">
                        <div
                          className="h-full bg-gradient-to-r from-orange-500 to-amber-300 transition-all duration-200"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>

                    {isPlanetMonster && (
                      <button
                        type="button"
                        onClick={onStartMonsterAutopilot}
                        className="min-h-[34px] px-2.5 py-1 rounded-xl bg-orange-500/35 hover:bg-orange-500/45 border border-orange-300/75 text-[11px] font-semibold text-white whitespace-nowrap shrink-0 active:scale-95 transition-transform inline-flex items-center gap-1"
                      >
                        <Bot className="w-3.5 h-3.5 text-orange-200" />
                        <span>Автопилот</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setBossBannerCollapsed(true)}
                      aria-label="Свернуть уведомление о боссе"
                      title="Свернуть"
                      className="min-h-[34px] px-2 rounded-xl bg-white/5 hover:bg-white/15 border border-white/15 text-orange-200 inline-flex items-center justify-center shrink-0 active:scale-95 transition-transform"
                    >
                      <ChevronUp className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      onClick={() => setBossBannerDismissed(true)}
                      aria-label="Закрыть уведомление о монстре"
                      title="Закрыть (останется в списке заданий)"
                      className="min-h-[34px] px-2 rounded-xl bg-white/5 hover:bg-red-500/25 border border-white/15 hover:border-red-400/50 text-orange-200 hover:text-red-100 inline-flex items-center justify-center shrink-0 active:scale-95 transition-transform"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                );
              })()}

            {snapshot.toastMessage && (
              <div className="px-3.5 py-1.5 rounded-xl bg-[#090d14]/92 border border-amber-400/35 text-xs font-medium text-amber-100 shadow-lg text-center truncate max-w-full">
                {snapshot.toastMessage}
              </div>
            )}
          </div>
        )}

      {/* Swimming & Diving Control Hint */}
      {!hudHidden && isWalking && (snapshot.isSwimming || snapshot.isUnderwater) && !snapshot.toastMessage && (
        <div className="pointer-events-none fixed top-20 sm:top-16 left-1/2 -translate-x-1/2 z-20 max-w-[92vw] w-fit">
          <div className="px-3.5 py-1.5 rounded-xl bg-[#090d14]/88 border border-cyan-400/40 text-[11px] sm:text-xs font-medium text-cyan-100 shadow-lg text-center">
            {snapshot.isUnderwater
              ? 'Под водой · Смотрите вверх + Идти, чтобы всплыть'
              : 'Плавание · Смотрите вниз на воду + Идти, чтобы нырнуть'}
          </div>
        </div>
      )}

      {/* Rooftop Binoculars Scope Overlay */}
      {!hudHidden && snapshot.rooftopBinocularsActive && (
        <div className="pointer-events-none fixed inset-0 z-10 flex items-center justify-center">
          <div className="w-[min(76vw,440px)] h-[min(56vh,280px)] rounded-3xl border-2 border-cyan-300/45 shadow-[0_0_0_9999px_rgba(3,7,14,0.42)] flex items-end justify-center pb-3">
            <span className="px-2.5 py-0.5 rounded-lg bg-[#090d14]/85 border border-cyan-300/45 text-[11px] font-mono-tabular text-cyan-200">
              Панорамный бинокль · 3.2×
            </span>
          </div>
        </div>
      )}

      {/* Serbos House Dialog Banner */}
      {!hudHidden && snapshot.interiorMode === 'serbos' && snapshot.serbosDialogLine && (
        <div className="pointer-events-none fixed top-20 sm:top-16 left-1/2 -translate-x-1/2 z-20 max-w-[92vw] w-fit">
          <div className="px-4 py-2 rounded-2xl bg-[#18120b]/94 border border-amber-400/45 text-xs sm:text-sm text-amber-100 shadow-2xl text-center leading-snug">
            {snapshot.serbosDialogLine}
          </div>
        </div>
      )}

      {/* RV Mini-Home Live Status Banner */}
      {!hudHidden && inRvCabin && !snapshot.toastMessage && (
        <div className="pointer-events-none fixed top-20 sm:top-16 left-1/2 -translate-x-1/2 z-20 max-w-[92vw] w-fit">
          <div className="px-3.5 py-1.5 rounded-2xl bg-[#090d14]/88 border border-emerald-400/35 text-xs text-slate-100 shadow-xl flex flex-wrap items-center justify-center gap-x-2.5 gap-y-0.5">
            <span className="font-semibold text-emerald-200">Мини-дом · +{snapshot.cabinTempC}°C</span>
            {inDeepSpace ? (
              <span className="text-violet-200 font-mono-tabular">В космосе</span>
            ) : inOrbitMode ? (
              <span className="text-cyan-200 font-mono-tabular">На орбите</span>
            ) : isAir ? (
              <span className="text-sky-200 font-mono-tabular">В небе · {snapshot.altitudeM} м</span>
            ) : null}
            {snapshot.autopilotActive && (
              <span className="text-cyan-200 font-mono-tabular">
                {snapshot.autopilotStatusText ?? `Автопилот · ${snapshot.speedKmh} км/ч`}
              </span>
            )}
            {snapshot.hasCompanion && snapshot.companionLocation === 'rv' && snapshot.companionRvActivity && (
              <span className="text-rose-200">· {snapshot.companionRvActivity}</span>
            )}
          </div>
        </div>
      )}

      {/* Cockpit Autopilot Live Guidance Banner */}
      {!hudHidden &&
        !inRvCabin &&
        !insideInterior &&
        snapshot.autopilotActive &&
        snapshot.autopilotStatusText &&
        !snapshot.toastMessage && (
          <div className="pointer-events-none fixed top-20 sm:top-16 left-1/2 -translate-x-1/2 z-20 max-w-[90vw] w-fit">
            <div
              className={`px-3 py-1 rounded-xl bg-[#090d14]/88 border text-[11px] sm:text-xs font-medium shadow-lg flex items-center gap-1.5 truncate ${
                snapshot.autopilotMode === 'cruise'
                  ? 'border-emerald-400/45 text-emerald-100'
                  : 'border-cyan-400/40 text-cyan-100'
              }`}
            >
              {snapshot.autopilotMode === 'cruise' ? (
                <Compass className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
              ) : (
                <Bot className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
              )}
              <span className="truncate">{snapshot.autopilotStatusText}</span>
            </div>
          </div>
        )}

      {/* Cozy Companion Note Speech Bubble */}
      {!hudHidden && snapshot.companionNote && snapshot.hasCompanion && (
        <div
          className={`pointer-events-none fixed ${
            (snapshot.interiorMode === 'serbos' && snapshot.serbosDialogLine) ||
            (inRvCabin && !snapshot.toastMessage)
              ? 'top-36 sm:top-32'
              : 'top-28 sm:top-24'
          } left-1/2 -translate-x-1/2 z-20 max-w-[90vw] w-fit`}
        >
          <div className="px-3.5 py-2 rounded-2xl bg-[#130d16]/92 border border-rose-300/35 text-xs text-rose-100 shadow-xl text-center leading-snug">
            {snapshot.companionNote}
          </div>
        </div>
      )}

      {/* Top Row: Minimal Title + Telemetry + Credits/Quest Pill + Utility Buttons */}
      <div className="relative z-10 flex items-start justify-between gap-2 w-full min-w-0">
        <header className="pointer-events-none min-w-0 flex-1">
          <h1 className="font-display text-base sm:text-xl font-semibold tracking-wide text-white drop-shadow-[0_2px_8px_rgba(0,0,0,0.85)] truncate">
            {inDeepSpace
              ? 'Космос · Горизонт'
              : inOrbitMode
                ? `Орбита · ${snapshot.planetName}`
                : `${snapshot.planetName} · Горизонт`}
          </h1>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] sm:text-xs text-slate-200/90 drop-shadow-[0_1px_6px_rgba(0,0,0,0.9)]">
            <span className="truncate max-w-[190px] sm:max-w-none">{snapshot.zoneName}</span>
            {!inAnySpace && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono-tabular whitespace-nowrap">{snapshot.timeLabel}</span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 whitespace-nowrap">
                  <WeatherIcon mode={snapshot.activeWeather} />
                  <span>{WEATHER_LABELS[snapshot.activeWeather]}</span>
                </span>
                <span aria-hidden="true">·</span>
                <span className="text-slate-200 whitespace-nowrap">{snapshot.seasonLabel}</span>
              </>
            )}
          </div>
          {!insideInterior && (
            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs sm:text-sm text-white drop-shadow-[0_1px_6px_rgba(0,0,0,0.9)]">
              <span className="font-mono-tabular font-semibold">{snapshot.speedKmh} км/ч</span>
              <span className="text-slate-400" aria-hidden="true">
                ·
              </span>
              {inDeepSpace ? (
                <span className="font-mono-tabular font-semibold text-violet-200">
                  {snapshot.nearestPlanetName}: {snapshot.nearestPlanetDistKm} км
                </span>
              ) : inOrbitMode ? (
                <span className="font-mono-tabular font-semibold text-cyan-200">
                  Орбита · {snapshot.altitudeM} м
                </span>
              ) : snapshot.isUnderwater ? (
                <span className="font-mono-tabular font-semibold text-cyan-200">
                  Глубина {snapshot.underwaterDepthM ?? Math.abs(snapshot.altitudeM)} м
                </span>
              ) : (
                <span className="font-mono-tabular font-semibold">{snapshot.altitudeM} м</span>
              )}
              {!isWalking && (
                <span className="px-2 py-0.5 rounded-md bg-white/10 border border-white/15 text-[11px] font-medium text-slate-200 truncate max-w-[140px]">
                  {snapshot.vehicleName}
                </span>
              )}
              {!isWalking && (
                <span className="px-1.5 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-400/30 text-[11px] font-mono-tabular text-emerald-200">
                  +{snapshot.cabinTempC}°C
                </span>
              )}
              {!isWalking && !inAnySpace && (snapshot.turnSignalLeft || snapshot.turnSignalRight) && (
                <span className="px-1.5 py-0.5 rounded-md bg-amber-500/25 border border-amber-400/65 text-[11px] font-semibold text-amber-200 inline-flex items-center gap-0.5">
                  {snapshot.turnSignalLeft && <ChevronLeft className="w-3.5 h-3.5 text-amber-300" />}
                  {snapshot.turnSignalRight && <ChevronRight className="w-3.5 h-3.5 text-amber-300" />}
                </span>
              )}
              {snapshot.isAtBeach && (
                <span className="px-2 py-0.5 rounded-md bg-amber-500/20 border border-amber-400/45 text-[11px] font-medium text-amber-200">
                  Пляж · Вечное лето
                </span>
              )}
              {snapshot.isUnderwater ? (
                <span className="px-2 py-0.5 rounded-md bg-cyan-500/25 border border-cyan-400/50 text-[11px] font-medium text-cyan-100">
                  Под водой
                </span>
              ) : snapshot.isSwimming ? (
                <span className="px-2 py-0.5 rounded-md bg-cyan-500/20 border border-cyan-400/45 text-[11px] font-medium text-cyan-200">
                  Плавание
                </span>
              ) : snapshot.inWaterZone && !isWalking && !isAir ? (
                <span className="px-2 py-0.5 rounded-md bg-sky-500/20 border border-sky-400/45 text-[11px] font-medium text-sky-200">
                  Над водой
                </span>
              ) : null}
              {snapshot.insideHangarName && (
                <span className="px-2 py-0.5 rounded-md bg-sky-500/20 border border-sky-400/40 text-[11px] font-medium text-sky-200">
                  Под крышей · {snapshot.insideHangarName}
                </span>
              )}
              {snapshot.isOnRooftopClub && snapshot.nearbyRooftopClubName && (
                <span className="px-2 py-0.5 rounded-md bg-cyan-500/20 border border-cyan-400/45 text-[11px] font-medium text-cyan-200">
                  {snapshot.nearbyRooftopClubName}
                </span>
              )}
            </div>
          )}

          {!hudHidden && (
            <div className="mt-1.5 pointer-events-auto flex items-center gap-1.5 flex-wrap max-w-full" onPointerDown={(e) => e.stopPropagation()}>
              <button
                type="button"
                onClick={onToggleJournal}
                className={`min-h-[34px] max-w-[210px] sm:max-w-[320px] px-2.5 py-1 rounded-xl border text-[11px] font-medium inline-flex items-center gap-1.5 transition-colors ${
                  journalOpen
                    ? 'bg-amber-500/25 border-amber-400/55 text-amber-100'
                    : 'bg-[#090d14]/84 border-white/15 text-slate-200 hover:bg-[#111824]'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                <span className="font-mono-tabular text-amber-200 shrink-0">{snapshot.credits} ✦</span>
                {snapshot.activeQuest && (
                  <>
                    <span className="text-slate-500 shrink-0">·</span>
                    <span className="truncate">{snapshot.activeQuest.title}</span>
                    {snapshot.activeQuest.distanceM !== null ? (
                      <span className="font-mono-tabular text-slate-400 shrink-0">
                        {snapshot.activeQuest.distanceM}м
                      </span>
                    ) : snapshot.activeQuest.progressPct > 0 ? (
                      <span className="font-mono-tabular text-emerald-300 shrink-0">
                        {snapshot.activeQuest.progressPct}%
                      </span>
                    ) : null}
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={onToggleInventory}
                className={`min-h-[34px] px-2.5 py-1 rounded-xl border text-[11px] font-medium inline-flex items-center gap-1.5 transition-colors ${
                  inventoryOpen
                    ? 'bg-purple-500/30 border-purple-400/60 text-purple-100 shadow-[0_0_12px_rgba(168,85,247,0.35)]'
                    : 'bg-[#090d14]/84 border-white/15 text-slate-200 hover:bg-[#111824]'
                }`}
                title="Инвентарь и снаряжение"
              >
                <Package className="w-3.5 h-3.5 text-purple-300 shrink-0" />
                <span className="font-mono-tabular text-purple-200 shrink-0">
                  Инвентарь{' '}
                  {((snapshot.rpg?.playerInventory?.length ?? 0) +
                    (snapshot.rpg?.companionInventory?.length ?? 0)) > 0
                    ? `(${
                        (snapshot.rpg?.playerInventory?.length ?? 0) +
                        (snapshot.rpg?.companionInventory?.length ?? 0)
                      })`
                    : ''}
                </span>
              </button>

              {snapshot.rpg && (
                <div className="min-h-[34px] px-2.5 py-1 rounded-xl bg-[#090d14]/84 border border-white/15 inline-flex items-center gap-1.5 text-[11px]">
                  <Heart
                    className={`w-3.5 h-3.5 shrink-0 ${
                      snapshot.rpg.hp < snapshot.rpg.maxHp * 0.5
                        ? 'text-rose-400 animate-pulse'
                        : 'text-emerald-400'
                    }`}
                  />
                  <div className="w-14 sm:w-20 h-1.5 bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className={`h-full transition-all duration-300 ${
                        snapshot.rpg.hp > snapshot.rpg.maxHp * 0.5
                          ? 'bg-emerald-400'
                          : snapshot.rpg.hp > snapshot.rpg.maxHp * 0.25
                          ? 'bg-amber-400'
                          : 'bg-rose-500'
                      }`}
                      style={{
                        width: `${Math.round(
                          (snapshot.rpg.hp / (snapshot.rpg.maxHp || 100)) * 100,
                        )}%`,
                      }}
                    />
                  </div>
                  <span className="font-mono-tabular text-[10px] text-slate-300">
                    {Math.round(snapshot.rpg.hp)}/{snapshot.rpg.maxHp}
                  </span>
                </div>
              )}
            </div>
          )}

          {!hudHidden && snapshot.rpg?.activeThreatLabel && (
            <div className="mt-1 pointer-events-auto inline-flex items-center gap-2 px-3 py-1 rounded-xl bg-rose-950/85 border border-rose-500/60 text-xs font-semibold text-rose-200 shadow-lg animate-pulse">
              <span>⚔️</span>
              <span>{snapshot.rpg.activeThreatLabel}</span>
            </div>
          )}

          {!hudHidden && (snapshot.rpg?.policeDispatchSec ?? 0) > 0 && (
            <div className="mt-1 ml-1 pointer-events-auto inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-amber-950/90 border border-amber-400/65 text-xs font-semibold text-amber-200 shadow-lg">
              <span>🚨</span>
              <span>Полиция прибудет через {snapshot.rpg.policeDispatchSec} с</span>
            </div>
          )}

          {!hudHidden && snapshot.rpg?.nearbySaberName && (
            <div className="mt-1 pointer-events-auto inline-flex items-center gap-2 px-3 py-1 rounded-xl bg-purple-950/85 border border-purple-500/60 text-xs font-semibold text-purple-200 shadow-lg">
              <Sparkles className="w-3.5 h-3.5 text-purple-300" />
              <span>Рядом световой меч: {snapshot.rpg.nearbySaberName}!</span>
            </div>
          )}
        </header>

        {/* Top-Right Compact Action Cluster */}
        <div
          className="pointer-events-auto flex items-center gap-1.5 sm:gap-2 shrink-0"
          onPointerDown={(e) => e.stopPropagation()}
        >
          {!hudHidden && (
            <button
              type="button"
              onClick={() => {
                if (settingsOpen) onToggleSettings();
                if (journalOpen) onToggleJournal();
                if (cafeOpen) onCloseCafe();
                setCompanionOpen(false);
                setCabinOpen(false);
                setSelectedPhotoId(null);
                setPhoneScreen((prev) => (prev === 'closed' ? 'home' : 'closed'));
              }}
              className={`min-h-[44px] min-w-[44px] px-2.5 sm:px-3 rounded-xl border text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                phoneScreen !== 'closed'
                  ? 'bg-emerald-500/28 border-emerald-400/70 text-emerald-100 shadow-[0_0_14px_rgba(16,185,129,0.28)]'
                  : 'bg-[#090d14]/88 border-white/15 text-slate-100 hover:bg-[#111824]'
              }`}
              aria-label="Открыть телефон"
              aria-expanded={phoneScreen !== 'closed'}
            >
              <Smartphone className="w-4 h-4 text-emerald-300 shrink-0" />
              <span className="hidden sm:inline">Телефон</span>
            </button>
          )}

          {!hudHidden && !insideInterior && !isWalking && !inRvCabin && (
            <button
              type="button"
              onClick={() => {
                if (settingsOpen) onToggleSettings();
                if (journalOpen) onToggleJournal();
                if (cafeOpen) onCloseCafe();
                setCompanionOpen(false);
                setPhoneScreen('closed');
                setCabinOpen((prev) => !prev);
              }}
              className={`min-h-[44px] min-w-[44px] px-2.5 sm:px-3 rounded-xl border text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                !snapshot.engineRunning
                  ? 'bg-amber-500/20 border-amber-400/55 text-amber-100'
                  : cabinOpen ||
                    snapshot.cabinTintDark ||
                    snapshot.cabinRoofLight ||
                    snapshot.cabinHeadlightsOn ||
                    snapshot.cabinSeatsReclined ||
                    snapshot.cabinMonitorOpen ||
                    snapshot.cabinWipersOn ||
                    snapshot.cabinAudioOn
                  ? 'bg-sky-500/25 border-sky-400/55 text-sky-100'
                  : 'bg-[#090d14]/88 border-white/15 text-slate-100 hover:bg-[#111824]'
              }`}
              aria-label="Управление салоном"
              aria-expanded={cabinOpen}
            >
              <Thermometer className="w-4 h-4 text-sky-300 shrink-0" />
              <span className="hidden sm:inline">Салон</span>
            </button>
          )}

          {!hudHidden && (
            <button
              type="button"
              onClick={() => {
                if (settingsOpen) onToggleSettings();
                if (journalOpen) onToggleJournal();
                if (cafeOpen) onCloseCafe();
                setCabinOpen(false);
                setPhoneScreen('closed');
                setCompanionOpen((prev) => !prev);
              }}
              className={`min-h-[44px] min-w-[44px] px-2.5 sm:px-3 rounded-xl border text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                companionOpen || snapshot.hasCompanion
                  ? 'bg-rose-500/25 border-rose-400/50 text-rose-100'
                  : 'bg-[#090d14]/88 border-white/15 text-slate-300 hover:bg-[#111824]'
              }`}
              aria-label="Действия вдвоём со спутницей"
              aria-expanded={companionOpen}
            >
              {snapshot.hasCompanion ? (
                <UserCheck className="w-4 h-4 text-rose-300 shrink-0" />
              ) : (
                <UserX className="w-4 h-4 text-slate-400 shrink-0" />
              )}
              <span className="hidden sm:inline">Вдвоём</span>
            </button>
          )}

          {!hudHidden && (
            <button
              type="button"
              onClick={onToggleSettings}
              className={`min-h-[44px] min-w-[44px] px-2.5 sm:px-3 rounded-xl border text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                settingsOpen
                  ? 'bg-amber-500/25 border-amber-400/50 text-amber-100'
                  : 'bg-[#090d14]/88 border-white/15 text-slate-100 hover:bg-[#111824]'
              }`}
              aria-label="Атмосфера и настройки"
              aria-expanded={settingsOpen}
            >
              <SlidersHorizontal className="w-4 h-4" />
              <span className="hidden sm:inline">Атмосфера</span>
            </button>
          )}

          <button
            type="button"
            onClick={onToggleFullscreen}
            className="min-h-[44px] min-w-[44px] rounded-xl bg-[#090d14]/88 border border-white/15 text-slate-100 hover:bg-[#111824] inline-flex items-center justify-center transition-colors shrink-0"
            aria-label={isFullscreen ? 'Выйти из полного экрана' : 'Полный экран'}
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={onToggleHud}
            className="min-h-[44px] min-w-[44px] rounded-xl bg-[#090d14]/88 border border-white/15 text-slate-100 hover:bg-[#111824] inline-flex items-center justify-center transition-colors shrink-0"
            aria-label={hudHidden ? 'Показать управление' : 'Скрыть управление'}
          >
            {hudHidden ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Hermetic Vehicle Cabin Controls Drawer */}
      {cabinOpen && !hudHidden && !insideInterior && !isWalking && (
        <div
          className="relative z-10 pointer-events-auto self-center w-[min(440px,92vw)] max-h-[70dvh] overflow-y-auto touch-pan-y rounded-2xl bg-[#090d14]/95 border border-sky-400/30 shadow-2xl p-3.5 sm:p-4 flex flex-col gap-3 my-auto"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Thermometer className="w-4 h-4 text-emerald-300 shrink-0" />
              <div className="min-w-0">
                <h2 className="font-display text-sm font-semibold text-white truncate">
                  Салон · +{snapshot.cabinTempC}°C
                </h2>
                <p className="text-[11px] text-emerald-300/90">
                  Герметичный климат · Осадки не проникают внутрь
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setCabinOpen(false)}
              className="min-h-[40px] min-w-[40px] rounded-lg text-slate-300 hover:text-white hover:bg-white/10 inline-flex items-center justify-center shrink-0"
              aria-label="Закрыть управление салоном"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onToggleCabinTint}
              className={`min-h-[52px] px-3 py-2 rounded-xl border text-left flex items-center gap-2.5 transition-colors ${
                snapshot.cabinTintDark
                  ? 'bg-indigo-500/30 border-indigo-300 text-white'
                  : 'bg-black/45 border-white/12 text-slate-200 hover:bg-white/5'
              }`}
            >
              <Moon className="w-4 h-4 text-indigo-300 shrink-0" />
              <div className="min-w-0">
                <div className="text-xs font-semibold">Полная тонировка</div>
                <div className="text-[10px] text-slate-400">
                  {snapshot.cabinTintDark ? 'Включена для сна' : 'Стёкла прозрачные'}
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={onToggleCabinRoofLight}
              className={`min-h-[52px] px-3 py-2 rounded-xl border text-left flex items-center gap-2.5 transition-colors ${
                snapshot.cabinRoofLight
                  ? 'bg-amber-500/30 border-amber-300 text-white'
                  : 'bg-black/45 border-white/12 text-slate-200 hover:bg-white/5'
              }`}
            >
              <Lightbulb className="w-4 h-4 text-amber-300 shrink-0" />
              <div className="min-w-0">
                <div className="text-xs font-semibold">Свет на крыше</div>
                <div className="text-[10px] text-slate-400">
                  {snapshot.cabinRoofLight ? 'Включён в салоне' : 'Выключен'}
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={onToggleCabinHeadlights}
              className={`min-h-[52px] px-3 py-2 rounded-xl border text-left flex items-center gap-2.5 transition-colors ${
                snapshot.cabinHeadlightsOn
                  ? 'bg-sky-500/30 border-sky-300 text-white shadow-[0_0_12px_rgba(56,189,248,0.28)]'
                  : 'bg-black/45 border-white/12 text-slate-200 hover:bg-white/5'
              }`}
            >
              <Sun className={`w-4 h-4 shrink-0 ${snapshot.cabinHeadlightsOn ? 'text-sky-200' : 'text-slate-400'}`} />
              <div className="min-w-0">
                <div className="text-xs font-semibold">Передние фары</div>
                <div className="text-[10px] text-slate-400">
                  {snapshot.cabinHeadlightsOn ? 'Дальний свет включён' : 'Выключены'}
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={onToggleCabinSeatsRecline}
              className={`min-h-[52px] px-3 py-2 rounded-xl border text-left flex items-center gap-2.5 transition-colors ${
                snapshot.cabinSeatsReclined
                  ? 'bg-rose-500/30 border-rose-300 text-white'
                  : 'bg-black/45 border-white/12 text-slate-200 hover:bg-white/5'
              }`}
            >
              <BedDouble className="w-4 h-4 text-rose-300 shrink-0" />
              <div className="min-w-0">
                <div className="text-xs font-semibold">Разложить сиденья</div>
                <div className="text-[10px] text-slate-400">
                  {snapshot.cabinSeatsReclined ? 'Положение лёжа' : 'Обычная посадка'}
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={onToggleCabinMonitor}
              className={`min-h-[52px] px-3 py-2 rounded-xl border text-left flex items-center gap-2.5 transition-colors ${
                snapshot.cabinMonitorOpen
                  ? 'bg-sky-500/30 border-sky-300 text-white'
                  : 'bg-black/45 border-white/12 text-slate-200 hover:bg-white/5'
              }`}
            >
              <Tv className="w-4 h-4 text-sky-300 shrink-0" />
              <div className="min-w-0">
                <div className="text-xs font-semibold">Выдвижной монитор</div>
                <div className="text-[10px] text-slate-400">
                  {snapshot.cabinMonitorOpen ? 'Фильм запущен' : 'Убран в крышу'}
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={onToggleCabinWipers}
              className={`min-h-[52px] px-3 py-2 rounded-xl border text-left flex items-center gap-2.5 transition-colors ${
                snapshot.cabinWipersOn
                  ? 'bg-cyan-500/30 border-cyan-300 text-white shadow-[0_0_12px_rgba(34,211,238,0.28)]'
                  : 'bg-black/45 border-white/12 text-slate-200 hover:bg-white/5'
              }`}
            >
              <Droplets
                className={`w-4 h-4 shrink-0 ${
                  snapshot.cabinWipersOn ? 'text-cyan-200' : 'text-slate-400'
                }`}
              />
              <div className="min-w-0">
                <div className="text-xs font-semibold">Дворники</div>
                <div className="text-[10px] text-slate-400">
                  {snapshot.cabinWipersOn ? 'Сметают капли со стекла' : 'Выключены'}
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={onToggleEngineIgnition}
              className={`min-h-[52px] px-3 py-2 rounded-xl border text-left flex items-center gap-2.5 transition-colors ${
                snapshot.engineRunning
                  ? 'bg-emerald-500/25 border-emerald-400/70 text-white'
                  : 'bg-amber-500/15 border-amber-400/45 text-amber-100 hover:bg-amber-500/25'
              }`}
            >
              <Power
                className={`w-4 h-4 shrink-0 ${
                  snapshot.engineRunning ? 'text-emerald-300' : 'text-amber-300'
                }`}
              />
              <div className="min-w-0">
                <div className="text-xs font-semibold">Запуск двигателя</div>
                <div className="text-[10px] text-slate-300/90">
                  {snapshot.engineRunning ? 'Двигатель работает' : 'Заглушён · нажмите старт'}
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={onToggleCabinAudio}
              className={`min-h-[52px] px-3 py-2 rounded-xl border text-left flex items-center gap-2.5 transition-colors ${
                snapshot.cabinAudioOn
                  ? 'bg-sky-500/25 border-sky-300 text-white'
                  : 'bg-black/45 border-white/12 text-slate-200 hover:bg-white/5'
              }`}
            >
              <Music className="w-4 h-4 text-sky-300 shrink-0" />
              <div className="min-w-0">
                <div className="text-xs font-semibold">Космическое радио</div>
                <div className="text-[10px] text-slate-400">
                  {snapshot.cabinAudioOn ? 'Лёгкая медитация в салоне' : 'Только внутри машины'}
                </div>
              </div>
            </button>
          </div>

          <div className="rounded-xl bg-white/5 border border-white/10 px-3 py-2 text-[11px] text-slate-300 flex items-center justify-between gap-2">
            <span>Поверните камеру к двери, чтобы открыть окно</span>
            <span className="font-mono-tabular text-sky-200 shrink-0">
              Л:{snapshot.leftWindowOpen ? 'откр' : 'закр'} · П:{snapshot.rightWindowOpen ? 'откр' : 'закр'}
            </span>
          </div>

          {snapshot.canEnterRvCabin && (
            <button
              type="button"
              onClick={() => {
                setCabinOpen(false);
                onEnterRvCabin();
              }}
              className="w-full min-h-[44px] px-3 rounded-xl border border-emerald-400/45 bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-100 text-xs font-semibold flex items-center justify-center gap-2 transition-colors"
            >
              <Home className="w-4 h-4 text-emerald-300 shrink-0" />
              <span>Пройти назад в мини-дом</span>
            </button>
          )}
        </div>
      )}

      {/* Smartphone Home, Interests & Gallery Screens */}
      {!hudHidden &&
        (phoneScreen === 'home' || phoneScreen === 'gallery' || phoneScreen === 'interests') && (
          <div
            className={`relative z-20 pointer-events-auto self-center ${
              phoneScreen === 'gallery'
                ? 'w-[min(560px,94vw)] landscape:w-[min(640px,94vw)]'
                : phoneScreen === 'interests'
                  ? 'w-[min(460px,94vw)] landscape:w-[min(540px,92vw)]'
                  : 'w-[min(360px,92vw)] landscape:w-[min(460px,90vw)]'
            } max-h-[82dvh] landscape:max-h-[88dvh] overflow-y-auto touch-pan-y rounded-[24px] sm:rounded-[28px] bg-[#080d16]/96 border-2 border-slate-500/45 shadow-2xl p-3 sm:p-4 flex flex-col gap-2.5 sm:gap-3 my-auto`}
            onPointerDown={(e) => e.stopPropagation()}
          >
            {/* Phone Notch & Status */}
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/10">
              <div className="flex items-center gap-2 min-w-0">
                {phoneScreen === 'gallery' || phoneScreen === 'interests' ? (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedPhotoId(null);
                      setPhotoSavedFeedback(null);
                      setPhoneScreen('home');
                    }}
                    className="min-h-[34px] min-w-[34px] rounded-lg bg-white/10 hover:bg-white/15 text-slate-200 inline-flex items-center justify-center shrink-0"
                    aria-label="Назад в телефон"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                ) : (
                  <Smartphone className="w-4 h-4 text-emerald-300 shrink-0" />
                )}
                <div className="min-w-0">
                  <h2 className="font-display text-sm font-semibold text-white truncate">
                    {phoneScreen === 'gallery'
                      ? `Галерея (${phonePhotos.length})`
                      : phoneScreen === 'interests'
                        ? 'Интересы рядом'
                        : 'Смартфон'}
                  </h2>
                  <p className="text-[10px] text-slate-400 font-mono-tabular truncate">
                    {snapshot.timeLabel.split(' · ')[0]} · {snapshot.planetName}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedPhotoId(null);
                  setPhotoSavedFeedback(null);
                  setPhoneScreen('closed');
                }}
                className="min-h-[36px] min-w-[36px] rounded-lg text-slate-300 hover:text-white hover:bg-white/10 inline-flex items-center justify-center shrink-0"
                aria-label="Убрать телефон"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {phoneScreen === 'home' ? (
              <div className="grid grid-cols-1 landscape:grid-cols-2 sm:grid-cols-1 gap-2">
                <button
                  type="button"
                  onClick={() => setPhoneScreen('camera')}
                  className="min-h-[54px] px-3 py-2 rounded-2xl border border-sky-400/45 bg-sky-500/20 hover:bg-sky-500/30 text-left flex items-center gap-3 transition-colors"
                >
                  <div className="w-9 h-9 rounded-xl bg-sky-500/30 border border-sky-300/50 flex items-center justify-center shrink-0">
                    <Camera className="w-4 h-4 text-sky-200" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-white">Камера (до 12×)</div>
                    <div className="text-[11px] text-sky-200/85 truncate">
                      Обзор по сторонам, зум и фотоснимки
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setSelectedPhotoId(null);
                    setPhotoSavedFeedback(null);
                    setPhoneScreen('gallery');
                  }}
                  className="min-h-[54px] px-3 py-2 rounded-2xl border border-violet-400/45 bg-violet-500/20 hover:bg-violet-500/30 text-left flex items-center justify-between gap-2 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-violet-500/30 border border-violet-300/50 flex items-center justify-center shrink-0">
                      <ImageIcon className="w-4 h-4 text-violet-200" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-white">Галерея</div>
                      <div className="text-[11px] text-violet-200/85 truncate">
                        Просмотр, скачивание на телефон
                      </div>
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded-lg bg-white/10 text-xs font-mono-tabular text-violet-100 shrink-0">
                    {phonePhotos.length}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setPhoneScreen('interests')}
                  className="min-h-[54px] px-3 py-2 rounded-2xl border border-emerald-400/45 bg-emerald-500/20 hover:bg-emerald-500/30 text-left flex items-center justify-between gap-2 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-emerald-500/30 border border-emerald-300/50 flex items-center justify-center shrink-0">
                      <Compass className="w-4 h-4 text-emerald-200" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-white">Интересы рядом</div>
                      <div className="text-[11px] text-emerald-200/85 truncate">
                        Кино, аквапарки, памятники · автопилот
                      </div>
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded-lg bg-white/10 text-xs font-mono-tabular text-emerald-100 shrink-0">
                    {(snapshot.worldPois ?? []).length}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={onToggleThirdPersonView}
                  className={`min-h-[54px] px-3 py-2 rounded-2xl border text-left flex items-center justify-between gap-2 transition-colors ${
                    snapshot.thirdPersonView
                      ? 'border-cyan-400/60 bg-cyan-500/25 hover:bg-cyan-500/35'
                      : 'border-white/15 bg-white/6 hover:bg-white/12'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${
                        snapshot.thirdPersonView
                          ? 'bg-cyan-500/35 border-cyan-300/60'
                          : 'bg-white/10 border-white/20'
                      }`}
                    >
                      <Eye className="w-4 h-4 text-cyan-200" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-white">Вид от 3-го лица</div>
                      <div className="text-[11px] text-cyan-200/85 truncate">
                        {snapshot.thirdPersonView
                          ? 'Включён · вид со спины'
                          : 'Выключен · от 1-го лица'}
                      </div>
                    </div>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-lg text-[11px] font-semibold shrink-0 ${
                      snapshot.thirdPersonView
                        ? 'bg-cyan-400/30 text-cyan-100'
                        : 'bg-white/10 text-slate-300'
                    }`}
                  >
                    {snapshot.thirdPersonView ? 'ВКЛ' : 'ВЫКЛ'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onSummonVehicle();
                    if (snapshot.isWalking) {
                      setPhoneScreen('closed');
                    }
                  }}
                  className={`landscape:col-span-2 sm:col-span-1 min-h-[54px] px-3 py-2 rounded-2xl border text-left flex items-center gap-3 transition-colors ${
                    snapshot.isWalking
                      ? 'border-amber-400/55 bg-amber-500/22 hover:bg-amber-500/32'
                      : 'border-white/15 bg-white/5 hover:bg-white/10'
                  }`}
                >
                  <div className="w-9 h-9 rounded-xl bg-amber-500/30 border border-amber-300/50 flex items-center justify-center shrink-0">
                    <Car className="w-4 h-4 text-amber-200" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-white">Вызвать машину</div>
                    <div className="text-[11px] text-amber-200/85 truncate">
                      {snapshot.isWalking
                        ? 'Автодом прилетит к вашей позиции'
                        : 'Доступно, когда вы идёте пешком'}
                    </div>
                  </div>
                </button>
              </div>
            ) : phoneScreen === 'interests' ? (
              (() => {
                const allPois = snapshot.worldPois ?? [];
                const filteredPois =
                  poiFilter === 'all'
                    ? allPois
                    : allPois.filter((p) => p.category === poiFilter);
                const filterOptions: { id: 'all' | PoiCategory; label: string }[] = [
                  { id: 'all', label: 'Все' },
                  { id: 'cinema', label: 'Кино' },
                  { id: 'aquapark', label: 'Аквапарки' },
                  { id: 'monument', label: 'Памятники' },
                  { id: 'landmark', label: 'Места' },
                ];

                return (
                  <div className="flex flex-col gap-2.5 min-h-0">
                    <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                      {filterOptions.map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setPoiFilter(opt.id)}
                          className={`min-h-[32px] px-2.5 rounded-xl border text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
                            poiFilter === opt.id
                              ? 'bg-emerald-500/30 border-emerald-400/70 text-emerald-100'
                              : 'bg-white/6 border-white/15 text-slate-300 hover:text-white'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>

                    {inAnySpace ? (
                      <div className="py-5 px-3 text-center text-xs text-slate-300 rounded-2xl border border-white/10 bg-white/5">
                        Спуститесь на поверхность планеты, чтобы увидеть ближайшие кинотеатры, аквапарки и памятники.
                      </div>
                    ) : filteredPois.length === 0 ? (
                      <div className="py-5 px-3 text-center text-xs text-slate-300 rounded-2xl border border-white/10 bg-white/5">
                        В этой категории поблизости объектов не найдено.
                      </div>
                    ) : (
                      <div className="flex flex-col gap-2 max-h-[52dvh] landscape:max-h-[54dvh] overflow-y-auto pr-0.5">
                        {filteredPois.map((poi) => {
                          const distLabel =
                            poi.distanceM >= 1000
                              ? `${(poi.distanceM / 1000).toFixed(1)} км`
                              : `${poi.distanceM} м`;
                          return (
                            <div
                              key={poi.id}
                              className="p-2.5 rounded-2xl border border-white/12 bg-white/5 flex items-center justify-between gap-2.5"
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <div
                                  className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${
                                    poi.category === 'cinema'
                                      ? 'bg-fuchsia-500/25 border-fuchsia-400/45 text-fuchsia-200'
                                      : poi.category === 'aquapark'
                                        ? 'bg-cyan-500/25 border-cyan-400/45 text-cyan-200'
                                        : poi.category === 'monument'
                                          ? 'bg-amber-500/25 border-amber-400/45 text-amber-200'
                                          : 'bg-emerald-500/25 border-emerald-400/45 text-emerald-200'
                                  }`}
                                >
                                  {poi.category === 'cinema' ? (
                                    <Film className="w-4 h-4" />
                                  ) : poi.category === 'aquapark' ? (
                                    <Droplets className="w-4 h-4" />
                                  ) : poi.category === 'monument' ? (
                                    <Sparkles className="w-4 h-4" />
                                  ) : (
                                    <MapPin className="w-4 h-4" />
                                  )}
                                </div>
                                <div className="min-w-0">
                                  <div className="text-xs font-semibold text-white truncate">
                                    {poi.name}
                                  </div>
                                  <div className="text-[11px] text-slate-300 truncate">
                                    {poi.subtitle} ·{' '}
                                    <span className="font-mono-tabular text-emerald-300">
                                      {distLabel}
                                    </span>
                                  </div>
                                </div>
                              </div>

                              <button
                                type="button"
                                onClick={() => {
                                  onNavigateToPoi(poi.name, poi.x, poi.z);
                                  setPhoneScreen('closed');
                                }}
                                className="min-h-[36px] px-2.5 rounded-xl bg-emerald-500/30 hover:bg-emerald-500/45 border border-emerald-400/60 text-[11px] font-semibold text-emerald-100 inline-flex items-center gap-1 shrink-0"
                              >
                                <Navigation className="w-3.5 h-3.5" />
                                <span>Автопилот</span>
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })()
            ) : (() => {
              const activePhoto = selectedPhotoId
                ? phonePhotos.find((p) => p.id === selectedPhotoId) ?? null
                : null;

              if (activePhoto) {
                return (
                  <div className="flex flex-col landscape:flex-row sm:flex-row gap-3 items-stretch min-h-0">
                    <div className="flex-1 min-w-0 rounded-2xl overflow-hidden border border-white/15 bg-black flex items-center justify-center p-1">
                      <img
                        src={activePhoto.dataUrl}
                        alt={activePhoto.title}
                        className="w-full h-full max-h-[44dvh] landscape:max-h-[56dvh] sm:max-h-[50dvh] object-contain rounded-xl"
                      />
                    </div>
                    <div className="flex flex-col justify-between gap-2.5 landscape:w-48 sm:w-48 shrink-0">
                      <div className="flex flex-col gap-1">
                        <span className="text-xs font-semibold text-white break-words">
                          {activePhoto.title}
                        </span>
                        <span className="text-[11px] font-mono-tabular text-slate-400">
                          {activePhoto.timestamp}
                        </span>
                        {photoSavedFeedback && (
                          <div className="mt-1 px-2.5 py-1.5 rounded-xl bg-emerald-500/20 border border-emerald-400/50 text-[11px] font-medium text-emerald-200">
                            {photoSavedFeedback}
                          </div>
                        )}
                      </div>

                      <div className="flex flex-wrap landscape:flex-col sm:flex-col gap-2">
                        <button
                          type="button"
                          onClick={() => handleSavePhonePhotoToDevice(activePhoto)}
                          className="flex-1 min-h-[40px] px-3 rounded-xl border border-emerald-400/55 bg-emerald-500/25 hover:bg-emerald-500/38 text-xs font-semibold text-emerald-100 inline-flex items-center justify-center gap-1.5"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>Сохранить</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setPhotoSavedFeedback(null);
                            setSelectedPhotoId(null);
                          }}
                          className="flex-1 min-h-[40px] px-3 rounded-xl border border-white/15 bg-white/10 hover:bg-white/15 text-xs font-semibold text-white"
                        >
                          К списку
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeletePhonePhoto(activePhoto.id)}
                          className="min-h-[40px] px-3 rounded-xl border border-rose-400/55 bg-rose-500/25 hover:bg-rose-500/38 text-xs font-semibold text-rose-100 inline-flex items-center justify-center gap-1.5"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Удалить</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              }

              if (phonePhotos.length === 0) {
                return (
                  <div className="py-5 px-2 text-center flex flex-col items-center gap-3">
                    <ImageIcon className="w-9 h-9 text-slate-500" />
                    <p className="text-xs text-slate-300 leading-relaxed">
                      В галерее пока нет снимков. Откройте камеру, выберите масштаб до 12× и сделайте кадр!
                    </p>
                    <button
                      type="button"
                      onClick={() => setPhoneScreen('camera')}
                      className="min-h-[40px] px-4 rounded-xl bg-sky-500/30 border border-sky-400/60 text-xs font-semibold text-white inline-flex items-center gap-1.5"
                    >
                      <Camera className="w-3.5 h-3.5" />
                      <span>Открыть камеру</span>
                    </button>
                  </div>
                );
              }

              return (
                <div className="grid grid-cols-2 sm:grid-cols-3 landscape:grid-cols-3 gap-2 max-h-[54dvh] landscape:max-h-[58dvh] overflow-y-auto pr-0.5">
                  {phonePhotos.map((photo) => (
                    <div
                      key={photo.id}
                      className="group relative rounded-xl overflow-hidden border border-white/15 bg-black/75 flex flex-col"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setPhotoSavedFeedback(null);
                          setSelectedPhotoId(photo.id);
                        }}
                        className="w-full block text-left"
                      >
                        <div className="aspect-video w-full bg-black overflow-hidden">
                          <img
                            src={photo.dataUrl}
                            alt={photo.title}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="px-1.5 py-1 bg-black/85 text-[10px] text-slate-200 truncate">
                          {photo.timestamp}
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeletePhonePhoto(photo.id)}
                        aria-label="Удалить фото"
                        className="absolute top-1 right-1 w-7 h-7 rounded-lg bg-black/75 border border-white/20 text-rose-200 hover:bg-rose-600/80 inline-flex items-center justify-center"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              );
            })()}
          </div>
        )}

      {/* Live Phone Camera Viewfinder Overlay (Center remains open for drag-look) */}
      {!hudHidden && phoneScreen === 'camera' && (
        <>
          {shutterFlash && (
            <div className="fixed inset-0 z-30 pointer-events-none bg-white/80" />
          )}

          {/* Subtle Corner Brackets */}
          <div className="fixed inset-6 sm:inset-10 z-10 pointer-events-none">
            <div className="absolute top-0 left-0 w-7 h-7 border-t-2 border-l-2 border-white/65 rounded-tl-md" />
            <div className="absolute top-0 right-0 w-7 h-7 border-t-2 border-r-2 border-white/65 rounded-tr-md" />
            <div className="absolute bottom-0 left-0 w-7 h-7 border-b-2 border-l-2 border-white/65 rounded-bl-md" />
            <div className="absolute bottom-0 right-0 w-7 h-7 border-b-2 border-r-2 border-white/65 rounded-br-md" />
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-5 h-5 border border-white/40 rounded-full" />
          </div>

          {/* Camera Top Bar */}
          <div
            className="fixed top-14 sm:top-14 landscape:top-12 left-1/2 -translate-x-1/2 z-20 pointer-events-auto flex items-center gap-2 px-3 py-1.5 rounded-2xl bg-[#090d14]/88 border border-white/20 shadow-xl"
            onPointerDown={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setPhoneScreen('home')}
              className="min-h-[32px] px-2 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-medium text-slate-100 inline-flex items-center gap-1"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>Меню</span>
            </button>
            <span className="inline-flex items-center gap-1.5 text-xs font-mono-tabular font-semibold text-white px-1">
              <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
              <span>КАМЕРА · {cameraZoom.toFixed(1)}×</span>
            </span>
            <button
              type="button"
              onClick={() => setPhoneScreen('closed')}
              className="min-h-[32px] min-w-[32px] rounded-lg bg-white/10 hover:bg-white/15 text-slate-200 inline-flex items-center justify-center"
              aria-label="Закрыть камеру"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Camera Zoom + Shutter Bar */}
          <div
            className="fixed bottom-24 sm:bottom-28 landscape:bottom-3 left-1/2 -translate-x-1/2 z-20 pointer-events-auto flex flex-col items-center gap-2 w-[min(400px,92vw)] px-3 py-2 rounded-2xl bg-[#090d14]/90 border border-white/20 shadow-2xl"
            onPointerDown={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 w-full">
              <div className="flex items-center gap-1">
                {[1, 2, 5, 10, 12].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => handleUpdateCameraZoom(preset)}
                    className={`min-h-[30px] px-1.5 sm:px-2 rounded-lg text-[11px] font-mono-tabular font-semibold border transition-colors ${
                      Math.abs(cameraZoom - preset) < 0.3
                        ? 'bg-sky-500/35 border-sky-300 text-white'
                        : 'bg-white/8 border-white/15 text-slate-300 hover:text-white'
                    }`}
                  >
                    {preset}×
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-1.5 flex-1 max-w-[130px]">
                <ZoomOut className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <input
                  type="range"
                  min={1}
                  max={12}
                  step={0.2}
                  value={cameraZoom}
                  onChange={(e) => handleUpdateCameraZoom(Number(e.target.value))}
                  aria-label="Масштаб камеры"
                  className="w-full accent-sky-400 cursor-pointer"
                />
                <ZoomIn className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              </div>
            </div>

            <div className="flex items-center justify-between gap-4 w-full px-1">
              <button
                type="button"
                onClick={() => {
                  setSelectedPhotoId(null);
                  setPhotoSavedFeedback(null);
                  setPhoneScreen('gallery');
                }}
                className="min-h-[42px] min-w-[42px] rounded-xl border border-white/20 bg-white/10 overflow-hidden flex items-center justify-center shrink-0"
                aria-label="Открыть галерею"
              >
                {phonePhotos[0] ? (
                  <img
                    src={phonePhotos[0].dataUrl}
                    alt="Последний снимок"
                    className="w-11 h-11 object-cover"
                  />
                ) : (
                  <ImageIcon className="w-5 h-5 text-slate-300" />
                )}
              </button>

              <button
                type="button"
                onClick={handleTakePhonePhoto}
                className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-white border-4 border-slate-300 shadow-lg active:scale-90 transition-transform flex items-center justify-center shrink-0"
                aria-label="Сделать снимок"
              >
                <Camera className="w-6 h-6 text-slate-900" />
              </button>

              <span className="text-[10px] text-slate-300 text-right leading-tight max-w-[84px]">
                Свайп по экрану — обзор
              </span>
            </div>
          </div>
        </>
      )}

      {/* Companion Together Drawer */}
      {companionOpen && !hudHidden && (
        <div
          className="relative z-10 pointer-events-auto self-center w-[min(440px,92vw)] max-h-[70dvh] overflow-y-auto touch-pan-y rounded-2xl bg-[#090d14]/95 border border-rose-300/25 shadow-2xl p-3.5 sm:p-4 flex flex-col gap-3 my-auto"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Heart className="w-4 h-4 text-rose-300 shrink-0" />
              <h2 className="font-display text-sm font-semibold text-white">Путешествие вдвоём</h2>
            </div>
            <button
              type="button"
              onClick={() => setCompanionOpen(false)}
              className="min-h-[40px] min-w-[40px] rounded-lg text-slate-300 hover:text-white hover:bg-white/10 inline-flex items-center justify-center"
              aria-label="Закрыть меню спутницы"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex flex-col gap-2">
            {snapshot.hasCompanion && (
              <button
                type="button"
                onClick={() => {
                  onTalkCompanion();
                  setCompanionOpen(false);
                }}
                className="w-full min-h-[44px] px-3 py-2.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/40 text-left flex items-center gap-2.5 text-xs font-medium text-rose-100"
              >
                <MessageCircle className="w-4 h-4 text-rose-300 shrink-0" />
                <div>
                  <div className="font-semibold">Поговорить по душам</div>
                  <div className="text-[11px] text-rose-200/75">
                    Услышать её мысли о месте, погоде и поездке
                  </div>
                </div>
              </button>
            )}

            {snapshot.hasCompanion && (
              <button
                type="button"
                onClick={() => {
                  onKissCompanion();
                  setCompanionOpen(false);
                }}
                className="w-full min-h-[44px] px-3 py-2.5 rounded-xl bg-rose-500/30 hover:bg-rose-500/40 border border-rose-300/50 text-left flex items-center gap-2.5 text-xs font-medium text-rose-100"
              >
                <Heart className="w-4 h-4 text-rose-200 fill-rose-300 shrink-0" />
                <div>
                  <div className="font-semibold">Поцеловать спутницу</div>
                  <div className="text-[11px] text-rose-200/80">
                    Поделиться нежностью и услышать её добрые слова
                  </div>
                </div>
              </button>
            )}

            {snapshot.hasCompanion && (
              <button
                type="button"
                onClick={() => {
                  onCuddleCompanion();
                  setCompanionOpen(false);
                }}
                className="w-full min-h-[44px] px-3 py-2.5 rounded-xl bg-pink-500/20 hover:bg-pink-500/30 border border-pink-400/40 text-left flex items-center gap-2.5 text-xs font-medium text-pink-100"
              >
                <Heart className="w-4 h-4 text-pink-300 shrink-0" />
                <div>
                  <div className="font-semibold">Обняться вдвоём</div>
                  <div className="text-[11px] text-pink-200/75">
                    Тёплые объятия в поездке или на отдыхе (+15 ✦)
                  </div>
                </div>
              </button>
            )}

            {snapshot.hasCompanion && (
              <button
                type="button"
                onClick={() => {
                  onCouplePhoto();
                  setCompanionOpen(false);
                }}
                className="w-full min-h-[44px] px-3 py-2.5 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/40 text-left flex items-center gap-2.5 text-xs font-medium text-sky-100"
              >
                <Camera className="w-4 h-4 text-sky-300 shrink-0" />
                <div>
                  <div className="font-semibold">Сделать фото вдвоём</div>
                  <div className="text-[11px] text-sky-200/75">
                    Памятный снимок на фоне дороги, звёзд или мини-дома (+25 ✦)
                  </div>
                </div>
              </button>
            )}

            {snapshot.hasCompanion && isWalking && (
              <button
                type="button"
                onClick={() => {
                  onToggleHoldHands();
                  setCompanionOpen(false);
                }}
                className={`w-full min-h-[44px] px-3 py-2.5 rounded-xl border text-left flex items-center gap-2.5 text-xs font-medium ${
                  snapshot.holdHands
                    ? 'bg-rose-500/30 border-rose-300 text-white'
                    : 'bg-black/40 hover:bg-white/5 border-white/10 text-slate-200'
                }`}
              >
                <Heart className="w-4 h-4 text-rose-300 shrink-0" />
                <div>
                  <div className="font-semibold">
                    {snapshot.holdHands ? 'Отпустить руку' : 'Взяться за руки'}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    Идти совсем близко плечом к плечу
                  </div>
                </div>
              </button>
            )}

            {snapshot.hasCompanion && !isWalking && !insideInterior && (
              <button
                type="button"
                onClick={() => {
                  if (snapshot.companionLocation === 'rv') {
                    onCallCompanionToCab();
                  } else {
                    onSendCompanionToRv();
                  }
                  setCompanionOpen(false);
                }}
                className="w-full min-h-[44px] px-3 py-2.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-left flex items-center gap-2.5 text-xs font-medium text-amber-100"
              >
                <Users className="w-4 h-4 text-amber-300 shrink-0" />
                <div>
                  <div className="font-semibold">
                    {snapshot.companionLocation === 'rv'
                      ? 'Позвать спутницу в кабину'
                      : 'Отпустить спутницу в мини-дом'}
                  </div>
                  <div className="text-[11px] text-amber-200/75">
                    {snapshot.companionLocation === 'rv'
                      ? snapshot.companionRvActivity ?? 'Сейчас отдыхает в мини-доме'
                      : 'Она пойдёт назад: приготовит кофе, посмотрит ТВ или отдохнёт'}
                  </div>
                </div>
              </button>
            )}

            {snapshot.nearbyCafeName && !insideInterior && (
              <button
                type="button"
                onClick={() => {
                  setCompanionOpen(false);
                  onEnterCafe();
                }}
                className="w-full min-h-[44px] px-3 py-2.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-left flex items-center gap-2.5 text-xs font-medium text-amber-100"
              >
                <Coffee className="w-4 h-4 text-amber-300 shrink-0" />
                <div>
                  <div className="font-semibold">Зайти в {snapshot.nearbyCafeName}</div>
                  <div className="text-[11px] text-amber-200/75">
                    Присесть за столик на стулья и выпить кофе
                  </div>
                </div>
              </button>
            )}

            {snapshot.nearbyCinemaName && !insideInterior && (
              <button
                type="button"
                onClick={() => {
                  setCompanionOpen(false);
                  onInteractCinema();
                }}
                className="w-full min-h-[44px] px-3 py-2.5 rounded-xl bg-fuchsia-500/20 hover:bg-fuchsia-500/30 border border-fuchsia-400/40 text-left flex items-center gap-2.5 text-xs font-medium text-fuchsia-100"
              >
                <Film className="w-4 h-4 text-fuchsia-300 shrink-0" />
                <div>
                  <div className="font-semibold">Сходить в {snapshot.nearbyCinemaName}</div>
                  <div className="text-[11px] text-fuchsia-200/75">
                    Посмотреть космическую премьеру в 3D со спутницей
                  </div>
                </div>
              </button>
            )}

            {snapshot.nearbyHotelName && !insideInterior && (
              <button
                type="button"
                onClick={() => {
                  setCompanionOpen(false);
                  onEnterHotel();
                }}
                className="w-full min-h-[44px] px-3 py-2.5 rounded-xl bg-indigo-500/20 hover:bg-indigo-500/30 border border-indigo-400/40 text-left flex items-center gap-2.5 text-xs font-medium text-indigo-100"
              >
                <Building2 className="w-4 h-4 text-indigo-300 shrink-0" />
                <div>
                  <div className="font-semibold">Зайти в {snapshot.nearbyHotelName}</div>
                  <div className="text-[11px] text-indigo-200/75">
                    Панорамный номер, диван и большая кровать для отдыха
                  </div>
                </div>
              </button>
            )}

            {snapshot.nearbyObservatoryName && !insideInterior && (
              <button
                type="button"
                onClick={() => {
                  setCompanionOpen(false);
                  onEnterObservatory();
                }}
                className="w-full min-h-[44px] px-3 py-2.5 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/40 text-left flex items-center gap-2.5 text-xs font-medium text-cyan-100"
              >
                <Telescope className="w-4 h-4 text-cyan-300 shrink-0" />
                <div>
                  <div className="font-semibold">Зайти в {snapshot.nearbyObservatoryName}</div>
                  <div className="text-[11px] text-cyan-200/75">
                    Стеклянный купол, голограмма галактики и скамья для двоих
                  </div>
                </div>
              </button>
            )}

            {snapshot.nearbySerbosName && !insideInterior && (
              <button
                type="button"
                onClick={() => {
                  setCompanionOpen(false);
                  onEnterSerbos();
                }}
                className="w-full min-h-[44px] px-3 py-2.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-left flex items-center gap-2.5 text-xs font-medium text-amber-100"
              >
                <Home className="w-4 h-4 text-amber-300 shrink-0" />
                <div>
                  <div className="font-semibold">Зайти к Сербосу у озера</div>
                  <div className="text-[11px] text-amber-200/75">
                    Посмотреть на Адамчика ИИ и попить кофе за столом
                  </div>
                </div>
              </button>
            )}

            <div className="flex items-center justify-between gap-3 pt-2 border-t border-white/10">
              <div className="flex flex-col">
                <span className="text-xs font-medium text-slate-200">Спутница в поездке</span>
                <span className="text-[11px] text-slate-400">
                  Блондинка в кремовой куртке рядом с вами
                </span>
              </div>
              <button
                type="button"
                onClick={onToggleCompanion}
                className={`min-h-[40px] px-3 rounded-xl border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  snapshot.hasCompanion
                    ? 'bg-rose-500/25 border-rose-400/50 text-rose-100'
                    : 'bg-white/5 border-white/15 text-slate-300'
                }`}
              >
                {snapshot.hasCompanion ? 'С вами' : 'Взять'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Journal, Gentle Quests & Cabin Ambient Themes Drawer */}
      {journalOpen && !hudHidden && (
        <div
          className="relative z-10 pointer-events-auto self-center w-[min(520px,92vw)] max-h-[70dvh] overflow-y-auto touch-pan-y rounded-2xl bg-[#090d14]/95 border border-white/15 shadow-2xl p-3.5 sm:p-4 flex flex-col gap-3.5 my-auto"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-300 shrink-0" />
              <h2 className="font-display text-sm font-semibold text-white">Маршруты и салон</h2>
            </div>
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-400/35 text-xs font-mono-tabular font-semibold text-amber-200">
                {snapshot.credits} ✦
              </span>
              <button
                type="button"
                onClick={onToggleJournal}
                className="min-h-[40px] min-w-[40px] rounded-lg text-slate-300 hover:text-white hover:bg-white/10 inline-flex items-center justify-center"
                aria-label="Закрыть журнал"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {snapshot.activeQuest && (
            <div className="rounded-xl bg-white/5 border border-amber-400/30 p-3 flex flex-col gap-2">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <span className="text-[10px] uppercase tracking-wider text-amber-300/90 font-semibold">
                    Текущее настроение поездки
                  </span>
                  <h3 className="text-sm font-semibold text-white mt-0.5">
                    {snapshot.activeQuest.title}
                  </h3>
                  <p className="text-xs text-slate-300 mt-0.5">{snapshot.activeQuest.subtitle}</p>
                </div>
                <span className="px-2 py-0.5 rounded-md bg-amber-500/20 text-amber-200 text-xs font-mono-tabular font-semibold shrink-0">
                  +{snapshot.activeQuest.reward} ✦
                </span>
              </div>

              {(snapshot.activeQuest.progressPct > 0 || snapshot.activeQuest.distanceM !== null) && (
                <div className="flex items-center gap-2">
                  {snapshot.activeQuest.progressPct > 0 && (
                    <div className="flex-1 h-1.5 rounded-full bg-white/10 overflow-hidden">
                      <div
                        className="h-full bg-emerald-400 transition-all"
                        style={{ width: `${snapshot.activeQuest.progressPct}%` }}
                      />
                    </div>
                  )}
                  <span className="text-[11px] font-mono-tabular text-slate-300">
                    {snapshot.activeQuest.distanceM !== null
                      ? `Дистанция: ${snapshot.activeQuest.distanceM} м`
                      : `${snapshot.activeQuest.progressPct}%`}
                  </span>
                </div>
              )}

              <div className="flex items-center justify-between gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => onStartQuestAutopilot()}
                  className="min-h-[38px] px-3 rounded-lg bg-cyan-500/25 hover:bg-cyan-500/35 border border-cyan-400/50 text-xs font-semibold text-cyan-100 inline-flex items-center gap-1.5 transition-colors"
                >
                  <Navigation className="w-3.5 h-3.5 text-cyan-300" />
                  <span>Автопилот к цели</span>
                </button>
                <button
                  type="button"
                  onClick={onSkipQuest}
                  className="min-h-[36px] px-2.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] text-slate-300 inline-flex items-center gap-1.5"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>Другой маршрут</span>
                </button>
              </div>
            </div>
          )}

          {snapshot.availableQuests.length > 0 && (
            <div className="flex flex-col gap-1.5">
              <span className="text-xs text-slate-400">Другие маршруты без таймера</span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {snapshot.availableQuests.map((q) => (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => onSelectQuest(q.id)}
                    className="text-left p-2.5 rounded-xl bg-black/40 hover:bg-white/5 border border-white/10 transition-colors flex flex-col gap-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-white truncate">{q.title}</span>
                      <span className="text-[11px] font-mono-tabular text-amber-300 shrink-0">
                        +{q.reward} ✦
                      </span>
                    </div>
                    <span className="text-[11px] text-slate-400 line-clamp-2">{q.subtitle}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/10 text-xs text-slate-300">
            <div className="flex items-center gap-1.5 min-w-0">
              <Car className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
              <span className="truncate">{snapshot.vehicleName} · +22°C и жилой мини-дом</span>
            </div>
            {snapshot.pedestriansHitCount > 0 && (
              <span className="text-[11px] text-slate-400 font-mono-tabular shrink-0">
                Пешеходов: {snapshot.pedestriansHitCount}
              </span>
            )}
          </div>

          {snapshot.cabinThemes.length > 0 && (
            <div className="flex flex-col gap-2 pt-2 border-t border-white/10">
              <div className="flex items-center gap-1.5 text-xs text-slate-300">
                <Palette className="w-3.5 h-3.5 text-sky-300" />
                <span>Подсветка салона и номера</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                {snapshot.cabinThemes.map((t) => {
                  const isActive = snapshot.cabinTheme === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => onSelectCabinTheme(t.id)}
                      className={`min-h-[42px] px-2.5 py-1.5 rounded-xl border text-left flex items-center gap-2 transition-colors ${
                        isActive
                          ? 'bg-white/15 border-amber-400/60 text-white'
                          : 'bg-black/40 border-white/10 text-slate-300 hover:bg-white/5'
                      }`}
                    >
                      <span
                        className="w-3 h-3 rounded-full shrink-0 border border-white/30"
                        style={{ backgroundColor: t.hex }}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-[11px] font-medium truncate">{t.name}</div>
                        <div className="text-[10px] text-slate-400">
                          {isActive ? 'Активно' : t.unlocked ? 'Доступно' : `${t.cost} ✦`}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Cozy Roadside Aero-Cafe Order Menu */}
      {cafeOpen && (snapshot.interiorMode === 'cafe' || snapshot.nearbyCafeName) && !inAnySpace && !hudHidden && (
        <div
          className="relative z-10 pointer-events-auto self-center w-[min(500px,92vw)] max-h-[72dvh] overflow-y-auto touch-pan-y rounded-2xl bg-[#090d14]/95 border border-rose-300/25 shadow-2xl p-3.5 sm:p-4 flex flex-col gap-3 my-auto"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <Coffee className="w-4 h-4 text-rose-300 shrink-0" />
                <h2 className="font-display text-sm sm:text-base font-semibold text-white truncate">
                  {snapshot.interiorLabel ?? snapshot.nearbyCafeName ?? 'Аэро-кафе'}
                </h2>
              </div>
              <p className="text-[11px] text-rose-200/80 mt-0.5">
                {snapshot.hasCompanion
                  ? 'Закажите напиток — чашки появятся прямо на вашем столике'
                  : 'Тихая пауза с чашкой тёплого кофе'}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="px-2 py-0.5 rounded-lg bg-amber-500/15 border border-amber-400/35 text-xs font-mono-tabular text-amber-200">
                {snapshot.credits} ✦
              </span>
              <button
                type="button"
                onClick={onCloseCafe}
                className="min-h-[40px] min-w-[40px] rounded-lg text-slate-300 hover:text-white hover:bg-white/10 inline-flex items-center justify-center"
                aria-label="Закрыть меню кафе"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <p className="text-xs text-slate-200 leading-relaxed bg-white/5 rounded-xl p-2.5 border border-white/10">
            {getCafeSceneIntro(snapshot.biomeId, snapshot.timeOfDay, snapshot.activeWeather)}
          </p>

          {cafeReply && (
            <div className="rounded-xl bg-rose-500/15 border border-rose-400/35 p-2.5 text-xs text-rose-100 leading-relaxed">
              {snapshot.hasCompanion
                ? cafeReply
                : 'Тёплый напиток и спокойный вид из панорамного окна возвращают силы перед дорогой.'}
            </div>
          )}

          <div className="flex flex-col gap-1.5">
            {cafeMenu.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onOrderInCafe(item.id)}
                className="w-full text-left p-2.5 rounded-xl bg-black/45 hover:bg-white/10 border border-white/10 transition-colors flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-white">{item.name}</div>
                  <div className="text-[11px] text-slate-400 mt-0.5">{item.desc}</div>
                </div>
                <span
                  className={`px-2.5 py-1 rounded-lg text-xs font-mono-tabular font-semibold shrink-0 ${
                    item.cost === 0
                      ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/30'
                      : 'bg-amber-500/20 text-amber-200 border border-amber-400/30'
                  }`}
                >
                  {item.cost === 0 ? 'Пауза' : `${item.cost} ✦`}
                </span>
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => {
              onStartCafeQuest();
              onCloseCafe();
            }}
            className="w-full p-2.5 rounded-xl bg-orange-500/25 hover:bg-orange-500/35 border border-orange-400/55 transition-colors flex items-center justify-between gap-2 text-left"
          >
            <div>
              <div className="text-xs font-semibold text-orange-100">
                Взять особое задание кофейни
              </div>
              <div className="text-[11px] text-orange-200/80">
                VIP-доставка по городу · Награда: редкая оранжевая вещь с эффектами
              </div>
            </div>
            <Sparkles className="w-4 h-4 text-orange-300 shrink-0" />
          </button>
        </div>
      )}

      {/* Multi-floor Building Elevator Menu */}
      {snapshot.elevatorModalOpen && !hudHidden && snapshot.elevatorOptions.length > 0 && (
        <div
          className="relative z-10 pointer-events-auto self-center w-[min(430px,92vw)] max-h-[72dvh] overflow-y-auto touch-pan-y rounded-2xl bg-[#090d14]/95 border border-indigo-400/35 shadow-2xl p-3.5 sm:p-4 flex flex-col gap-2.5 my-auto"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <Building2 className="w-4 h-4 text-indigo-300 shrink-0" />
                <h2 className="font-display text-sm sm:text-base font-semibold text-white truncate">
                  {snapshot.nearbyElevatorName ?? 'Лифт небоскрёба'}
                </h2>
              </div>
              <p className="text-[11px] text-indigo-200/80 mt-0.5">
                Выберите нужный этаж комплекса
              </p>
            </div>
            <button
              type="button"
              onClick={onCloseElevator}
              className="min-h-[40px] min-w-[40px] rounded-lg text-slate-300 hover:text-white hover:bg-white/10 inline-flex items-center justify-center shrink-0"
              aria-label="Закрыть панель лифта"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex flex-col gap-2">
            {snapshot.elevatorOptions.map((opt) => {
              const isCurrent =
                (opt.target === 'aquapark' && snapshot.interiorMode === 'aquapark') ||
                (opt.target === 'rooftop' && snapshot.isOnRooftopClub) ||
                (opt.target === 'street' && !insideInterior && !snapshot.isOnRooftopClub);
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onSelectElevatorFloor(opt.target)}
                  className={`w-full text-left p-3 rounded-xl border transition-colors flex items-center justify-between gap-3 ${
                    isCurrent
                      ? 'bg-indigo-500/25 border-indigo-300/70 text-white'
                      : 'bg-black/45 hover:bg-white/10 border-white/15 text-slate-100'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`px-2 py-1 rounded-lg text-xs font-mono-tabular font-semibold shrink-0 ${
                        opt.target === 'aquapark'
                          ? 'bg-cyan-500/25 text-cyan-200 border border-cyan-400/40'
                          : opt.target === 'rooftop'
                            ? 'bg-amber-500/25 text-amber-200 border border-amber-400/40'
                            : 'bg-emerald-500/25 text-emerald-200 border border-emerald-400/40'
                      }`}
                    >
                      {opt.floorLabel}
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold truncate">{opt.title}</div>
                      <div className="text-[11px] text-slate-400 mt-0.5 leading-snug">
                        {opt.subtitle}
                      </div>
                    </div>
                  </div>
                  <span className="text-[11px] font-medium text-indigo-200 shrink-0">
                    {isCurrent ? 'Вы здесь' : 'Поехать →'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Compact Atmosphere & Gyro Settings Drawer */}
      {settingsOpen && !hudHidden && (
        <div
          className="relative z-10 pointer-events-auto self-center w-[min(520px,92vw)] max-h-[70dvh] overflow-y-auto touch-pan-y rounded-2xl bg-[#090d14]/95 border border-white/15 shadow-2xl p-3.5 sm:p-4 flex flex-col gap-3 my-auto"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between">
            <h2 className="font-display text-sm font-semibold text-white">Управление и атмосфера</h2>
            <button
              type="button"
              onClick={onToggleSettings}
              className="min-h-[40px] min-w-[40px] rounded-lg text-slate-300 hover:text-white hover:bg-white/10 inline-flex items-center justify-center"
              aria-label="Закрыть настройки"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-slate-400">Рулевое управление</span>
              {gyroError && <span className="text-[11px] text-rose-300">{gyroError}</span>}
            </div>
            <div className="flex items-center gap-2">
              <div className="flex-1 grid grid-cols-2 gap-1 p-1 rounded-xl bg-black/50 border border-white/10">
                <button
                  type="button"
                  onClick={() => onSelectSteeringMode('touch')}
                  className={`min-h-[40px] rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                    steeringMode === 'touch'
                      ? 'bg-amber-500/25 text-amber-100 border border-amber-400/40'
                      : 'text-slate-400 hover:text-white border border-transparent'
                  }`}
                >
                  Сенсорный стик
                </button>
                <button
                  type="button"
                  onClick={() => onSelectSteeringMode('gyro')}
                  disabled={!gyroSupported}
                  className={`min-h-[40px] rounded-lg text-xs font-medium transition-colors whitespace-nowrap disabled:opacity-40 ${
                    steeringMode === 'gyro'
                      ? 'bg-sky-500/25 text-sky-100 border border-sky-400/40'
                      : 'text-slate-400 hover:text-white border border-transparent'
                  }`}
                >
                  Гироскоп (наклон)
                </button>
              </div>
              {steeringMode === 'gyro' && (
                <button
                  type="button"
                  onClick={onCalibrateGyro}
                  className="min-h-[44px] px-3 rounded-xl bg-white/10 border border-white/15 text-xs font-medium text-white whitespace-nowrap shrink-0"
                >
                  Центр
                </button>
              )}
            </div>

            <div className="flex flex-col gap-1 pt-1">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-300">Чувствительность стика обзора</span>
                <span className="font-mono-tabular text-amber-200">
                  {Math.round(snapshot.gameplaySettings.lookStickSensitivity * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0.4}
                max={2.2}
                step={0.05}
                value={snapshot.gameplaySettings.lookStickSensitivity}
                onChange={(e) =>
                  onUpdateGameplaySettings({
                    lookStickSensitivity: parseFloat(e.target.value),
                  })
                }
                aria-label="Чувствительность стика обзора"
                className="horizon-slider w-full py-1"
              />
              <div className="flex items-center justify-between text-[10px] text-slate-400">
                <span>Плавно (40%)</span>
                <span>Норма (100%)</span>
                <span>Быстро (220%)</span>
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-slate-400">Время суток</span>
              <span className="text-xs font-mono-tabular text-slate-200">{snapshot.timeLabel}</span>
            </div>
            <div className="grid grid-cols-5 gap-1 p-1 rounded-xl bg-black/50 border border-white/10">
              {TIME_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onSelectTimePreset(opt.id)}
                  className={`min-h-[40px] rounded-lg text-[11px] sm:text-xs font-medium transition-colors whitespace-nowrap ${
                    timePreset === opt.id
                      ? 'bg-amber-500/25 text-amber-100 border border-amber-400/40'
                      : 'text-slate-400 hover:text-white border border-transparent'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.005}
              value={snapshot.timeOfDay}
              onChange={(e) => onScrubTime(parseFloat(e.target.value))}
              aria-label="Ползунок времени суток"
              className="horizon-slider w-full py-2"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-slate-400">Ход времени</span>
              <span className="text-xs text-slate-200 tabular-nums">
                {snapshot.timeSpeed <= 1
                  ? '1× · Как в жизни'
                  : `${snapshot.timeSpeed}× быстрее`}
              </span>
            </div>
            <div className="grid grid-cols-5 gap-1 p-1 rounded-xl bg-black/50 border border-white/10">
              {([1, 2, 4, 6, 10] as const).map((spd) => (
                <button
                  key={spd}
                  type="button"
                  onClick={() => onChangeTimeSpeed(spd)}
                  className={`min-h-[38px] rounded-lg text-[11px] sm:text-xs font-medium transition-colors whitespace-nowrap tabular-nums ${
                    snapshot.timeSpeed === spd
                      ? 'bg-amber-500/25 text-amber-100 border border-amber-400/40'
                      : 'text-slate-400 hover:text-white border border-transparent'
                  }`}
                >
                  {spd === 1 ? '1× Реал' : `${spd}×`}
                </button>
              ))}
            </div>
            <input
              type="range"
              min={1}
              max={10}
              step={1}
              value={snapshot.timeSpeed}
              onChange={(e) => onChangeTimeSpeed(parseInt(e.target.value, 10))}
              aria-label="Ползунок скорости хода времени"
              className="horizon-slider w-full py-2"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="text-xs text-slate-400">Погодные условия</span>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-1 p-1 rounded-xl bg-black/50 border border-white/10">
              {WEATHER_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onSelectWeather(opt.id)}
                  className={`min-h-[40px] rounded-lg text-[11px] sm:text-xs font-medium transition-colors whitespace-nowrap ${
                    weatherSetting === opt.id
                      ? 'bg-sky-500/25 text-sky-100 border border-sky-400/40'
                      : 'text-slate-400 hover:text-white border border-transparent'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-slate-400">Время года</span>
              <span className="text-xs text-slate-200">{snapshot.seasonLabel}</span>
            </div>
            <div className="grid grid-cols-5 gap-1 p-1 rounded-xl bg-black/50 border border-white/10">
              {SEASON_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onSelectSeason(opt.id)}
                  className={`min-h-[40px] rounded-lg text-[11px] sm:text-xs font-medium transition-colors whitespace-nowrap ${
                    seasonSetting === opt.id
                      ? 'bg-emerald-500/25 text-emerald-100 border border-emerald-400/40'
                      : 'text-slate-400 hover:text-white border border-transparent'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 pt-1 border-t border-white/10">
            <div className="flex flex-col">
              <span className="text-xs font-medium text-slate-200">Спутница в салоне</span>
              <span className="text-[11px] text-slate-400">
                Попутчица на пассажирском сиденье рядом
              </span>
            </div>
            <button
              type="button"
              onClick={onToggleCompanion}
              className={`min-h-[40px] px-3.5 rounded-xl border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                snapshot.hasCompanion
                  ? 'bg-rose-500/25 border-rose-400/50 text-rose-100'
                  : 'bg-white/5 border-white/15 text-slate-300'
              }`}
            >
              {snapshot.hasCompanion ? 'Едет с вами' : 'Ехать одному'}
            </button>
          </div>

          {/* Graphics Quality Slider */}
          <div className="flex flex-col gap-1.5 pt-2 border-t border-white/10">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <SlidersHorizontal className="w-4 h-4 text-cyan-300 shrink-0" />
                <span className="text-xs font-semibold text-white truncate">Качество графики</span>
              </div>
              <span className="text-[11px] font-mono-tabular text-cyan-200 shrink-0">
                {snapshot.graphicsQuality < 0.22
                  ? 'Минимум'
                  : snapshot.graphicsQuality < 0.44
                    ? 'Низкая'
                    : snapshot.graphicsQuality < 0.65
                      ? 'Средняя'
                      : snapshot.graphicsQuality < 0.86
                        ? 'Высокая'
                        : 'Ультра'}{' '}
                · {Math.round(snapshot.graphicsQuality * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={snapshot.graphicsQuality}
              onChange={(e) => onSetGraphicsQuality(parseFloat(e.target.value))}
              aria-label="Качество графики"
              className="horizon-slider w-full py-1.5"
            />
            <div className="flex items-center justify-between text-[10px] text-slate-400">
              <span>Экономия FPS</span>
              <span>Средняя (баланс)</span>
              <span>Максимум</span>
            </div>
          </div>

          {/* Boss Spawn Interval & Auto-Loot Rarity Filter */}
          <div className="flex flex-col gap-2.5 pt-2 border-t border-white/10">
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-white truncate">
                  Частота появления боссов
                </span>
                <span className="text-[11px] font-mono-tabular text-orange-200 shrink-0">
                  {snapshot.gameplaySettings.bossSpawnIntervalMin >= 60
                    ? '1 час (60 мин)'
                    : `${snapshot.gameplaySettings.bossSpawnIntervalMin} мин`}
                </span>
              </div>
              <input
                type="range"
                min={5}
                max={60}
                step={5}
                value={snapshot.gameplaySettings.bossSpawnIntervalMin}
                onChange={(e) =>
                  onUpdateGameplaySettings({
                    bossSpawnIntervalMin: parseInt(e.target.value, 10),
                  })
                }
                aria-label="Частота появления боссов"
                className="horizon-slider w-full py-1.5"
              />
              <div className="flex items-center justify-between text-[10px] text-slate-400">
                <span>5 мин</span>
                <span>30 мин</span>
                <span>60 мин (1 час)</span>
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-white">Автосбор лута по качеству</span>
                <span className="text-[10px] text-slate-400">Выкл — не подбирается</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                {(
                  [
                    {
                      key: 'common',
                      label: 'Белые',
                      activeCls: 'bg-slate-500/30 border-slate-300/65 text-slate-100',
                    },
                    {
                      key: 'epic',
                      label: 'Синие',
                      activeCls: 'bg-sky-500/30 border-sky-400/70 text-sky-100',
                    },
                    {
                      key: 'legendary',
                      label: 'Фиолетовые',
                      activeCls: 'bg-purple-500/30 border-purple-400/70 text-purple-100',
                    },
                    {
                      key: 'mythic',
                      label: 'Оранжевые',
                      activeCls: 'bg-orange-500/30 border-orange-400/75 text-orange-100',
                    },
                  ] as const
                ).map((item) => {
                  const enabled = snapshot.gameplaySettings.lootAutoCollect[item.key];
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() =>
                        onUpdateGameplaySettings({
                          lootAutoCollect: {
                            ...snapshot.gameplaySettings.lootAutoCollect,
                            [item.key]: !enabled,
                          },
                        })
                      }
                      className={`min-h-[38px] px-2 rounded-xl border text-[11px] font-semibold flex items-center justify-center gap-1 transition-colors ${
                        enabled
                          ? item.activeCls
                          : 'bg-black/45 border-white/10 text-slate-500'
                      }`}
                    >
                      <span>{item.label}</span>
                      <span>{enabled ? '✓' : '✕'}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Sound & Mixer Settings */}
          <div className="flex flex-col gap-2.5 pt-2 border-t border-white/10">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                {snapshot.audioSettings.muted ? (
                  <VolumeX className="w-4 h-4 text-rose-300 shrink-0" />
                ) : (
                  <Volume2 className="w-4 h-4 text-emerald-300 shrink-0" />
                )}
                <span className="text-xs font-semibold text-white truncate">Звук и громкость</span>
              </div>
              <button
                type="button"
                onClick={onToggleAudioMute}
                className={`min-h-[34px] px-2.5 rounded-lg border text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  snapshot.audioSettings.muted
                    ? 'bg-rose-500/20 border-rose-400/45 text-rose-100'
                    : 'bg-emerald-500/20 border-emerald-400/45 text-emerald-100'
                }`}
              >
                {snapshot.audioSettings.muted ? 'Без звука' : 'Звук включён'}
              </button>
            </div>

            <div className="flex flex-col gap-1">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-300">Общая громкость</span>
                <span className="font-mono-tabular text-slate-200">
                  {Math.round(snapshot.audioSettings.masterVolume * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.02}
                value={snapshot.audioSettings.masterVolume}
                onChange={(e) =>
                  onUpdateAudioSettings({ masterVolume: parseFloat(e.target.value), muted: false })
                }
                aria-label="Общая громкость"
                className="horizon-slider w-full py-1.5"
              />
            </div>

            <div className="grid grid-cols-2 gap-x-3 gap-y-2">
              <div className="flex flex-col gap-0.5">
                <div className="flex items-center justify-between text-[10px]">
                  <span className="text-slate-400">Двигатель</span>
                  <span className="font-mono-tabular text-slate-300">
                    {Math.round(snapshot.audioSettings.engineVolume * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.02}
                  value={snapshot.audioSettings.engineVolume}
                  onChange={(e) =>
                    onUpdateAudioSettings({ engineVolume: parseFloat(e.target.value) })
                  }
                  aria-label="Громкость двигателя"
                  className="horizon-slider w-full py-1"
                />
              </div>

              <div className="flex flex-col gap-0.5">
                <div className="flex items-center justify-between text-[10px]">
                  <span className="text-slate-400">Радио салона</span>
                  <span className="font-mono-tabular text-slate-300">
                    {Math.round(snapshot.audioSettings.radioVolume * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.02}
                  value={snapshot.audioSettings.radioVolume}
                  onChange={(e) =>
                    onUpdateAudioSettings({ radioVolume: parseFloat(e.target.value) })
                  }
                  aria-label="Громкость радио салона"
                  className="horizon-slider w-full py-1"
                />
              </div>

              <div className="flex flex-col gap-0.5">
                <div className="flex items-center justify-between text-[10px]">
                  <span className="text-slate-400">Мир и город</span>
                  <span className="font-mono-tabular text-slate-300">
                    {Math.round(snapshot.audioSettings.worldVolume * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.02}
                  value={snapshot.audioSettings.worldVolume}
                  onChange={(e) =>
                    onUpdateAudioSettings({ worldVolume: parseFloat(e.target.value) })
                  }
                  aria-label="Громкость города и погоды"
                  className="horizon-slider w-full py-1"
                />
              </div>

              <div className="flex flex-col gap-0.5">
                <div className="flex items-center justify-between text-[10px]">
                  <span className="text-slate-400">Эффекты</span>
                  <span className="font-mono-tabular text-slate-300">
                    {Math.round(snapshot.audioSettings.sfxVolume * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.02}
                  value={snapshot.audioSettings.sfxVolume}
                  onChange={(e) =>
                    onUpdateAudioSettings({ sfxVolume: parseFloat(e.target.value) })
                  }
                  aria-label="Громкость эффектов"
                  className="horizon-slider w-full py-1"
                />
              </div>
            </div>
          </div>

          {/* Save & Load Progress */}
          <div className="flex flex-col gap-2 pt-2 border-t border-white/10">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <Save className="w-4 h-4 text-sky-300 shrink-0" />
                <span className="text-xs font-semibold text-white truncate">Сохранение игры</span>
              </div>
              <span className="text-[11px] text-slate-400 truncate">
                {snapshot.saveMeta.hasSave
                  ? `${snapshot.saveMeta.savedAtLabel} · ${snapshot.saveMeta.planetName}`
                  : 'Автосохранение каждые 15 с'}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                onClick={onSaveGame}
                className="min-h-[42px] px-2 rounded-xl border border-sky-400/45 bg-sky-500/20 hover:bg-sky-500/30 text-sky-100 text-xs font-semibold flex items-center justify-center gap-1.5 transition-all active:scale-95"
              >
                <Save className="w-3.5 h-3.5 text-sky-300 shrink-0" />
                <span>Сохранить</span>
              </button>

              <button
                type="button"
                disabled={!snapshot.saveMeta.hasSave}
                onClick={onLoadSave}
                className="min-h-[42px] px-2 rounded-xl border border-emerald-400/45 bg-emerald-500/20 hover:bg-emerald-500/30 disabled:opacity-40 text-emerald-100 text-xs font-semibold flex items-center justify-center gap-1.5 transition-all active:scale-95"
              >
                <FolderOpen className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                <span>Загрузить</span>
              </button>

              <button
                type="button"
                onClick={onResetProgress}
                className="min-h-[42px] px-2 rounded-xl border border-rose-400/35 bg-rose-500/15 hover:bg-rose-500/25 text-rose-100 text-xs font-semibold flex items-center justify-center gap-1.5 transition-all active:scale-95"
              >
                <RotateCcw className="w-3.5 h-3.5 text-rose-300 shrink-0" />
                <span>Сброс</span>
              </button>
            </div>
          </div>

          {/* Android 17 (Poco F6) WebAPK Install & Native APK Project Download */}
          {isBundledStandalone ? (
            <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/10">
              <div className="flex items-center gap-2 min-w-0">
                <Smartphone className="w-4 h-4 text-emerald-400 shrink-0" />
                <span className="text-xs font-semibold text-white truncate">
                  Полная автономная версия · Офлайн
                </span>
              </div>
              <span className="text-[10px] uppercase font-mono px-1.5 py-0.5 rounded bg-emerald-400/15 text-emerald-300 border border-emerald-400/30 shrink-0">
                Full 3D
              </span>
            </div>
          ) : (
            <>
              <div className="flex flex-col gap-2 pt-2 border-t border-white/10">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <Smartphone className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span className="text-xs font-semibold text-white truncate">
                      Android 17 · Poco F6 (APK v1.5.0)
                    </span>
                  </div>
                  <span className="text-[10px] uppercase font-mono px-1.5 py-0.5 rounded bg-emerald-400/10 text-emerald-300 border border-emerald-400/25 shrink-0">
                    v1.5.0 · Full 3D
                  </span>
                </div>

                <p className="text-[11px] text-slate-300 leading-relaxed">
                  Установите полную игру как приложение на Poco F6 (WebAPK) или скачайте APK-архив с полной 3D-графикой внутри для сборки <code className="text-emerald-300 bg-black/40 px-1 py-0.5 rounded">.apk</code> через GitHub.
                </p>

                {apkFeedback && (
                  <div className="rounded-xl bg-emerald-500/15 border border-emerald-400/40 p-2 text-xs text-emerald-100 flex items-center gap-2">
                    <Check className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                    <span>{apkFeedback}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {!isInstalled ? (
                    <button
                      type="button"
                      onClick={handleInstallWebApk}
                      className="min-h-[44px] px-3 rounded-xl border border-emerald-400/50 bg-emerald-500/25 hover:bg-emerald-500/35 text-emerald-100 text-xs font-semibold flex items-center justify-center gap-2 transition-all active:scale-95"
                    >
                      <Smartphone className="w-4 h-4 text-emerald-300 shrink-0" />
                      <span>
                        {isInstallable
                          ? 'Установить на Android (WebAPK)'
                          : isIOS
                            ? 'Установить на iPhone/iPad'
                            : 'Установить на Poco F6'}
                      </span>
                    </button>
                  ) : (
                    <div className="min-h-[44px] px-3 rounded-xl border border-emerald-400/40 bg-emerald-500/15 text-emerald-200 text-xs font-semibold flex items-center justify-center gap-2">
                      <Check className="w-4 h-4 text-emerald-300 shrink-0" />
                      <span>Установлено на устройство</span>
                    </div>
                  )}

                  <button
                    type="button"
                    disabled={exportBusy !== null}
                    onClick={handleDownloadAndroidApkProject}
                    className="min-h-[44px] px-3 rounded-xl border border-violet-400/45 bg-violet-500/20 hover:bg-violet-500/30 disabled:opacity-50 text-violet-100 text-xs font-semibold flex items-center justify-center gap-2 transition-all active:scale-95"
                  >
                    <Package className="w-4 h-4 text-violet-300 shrink-0" />
                    <span>
                      {exportBusy === 'apk'
                        ? 'Упаковка полной игры…'
                        : 'Скачать APK-архив для GitHub (.zip)'}
                    </span>
                  </button>
                </div>

                {showInstallGuide && !isInstalled && (
                  <div className="rounded-xl bg-black/50 border border-white/10 p-2.5 text-[11px] text-slate-200 leading-relaxed flex flex-col gap-2">
                    {isIOS ? (
                      <p>
                        1. Нажмите кнопку <strong>Поделиться</strong> внизу Safari.<br />
                        2. Выберите <strong>«На экран «Домой»»</strong> — игра установится как отдельное приложение.
                      </p>
                    ) : isInIframe ? (
                      <>
                        <p>
                          Игра сейчас открыта внутри предпросмотра. Чтобы Chrome на Poco F6 собрал и установил системный WebAPK на рабочий стол:
                        </p>
                        <p className="text-slate-300">
                          1. Нажмите кнопку ниже и откройте ссылку в Chrome.<br />
                          2. Нажмите меню <strong>⋮</strong> → <strong>«Установить приложение»</strong>.
                        </p>
                        <button
                          type="button"
                          onClick={handleCopyAppUrl}
                          className="min-h-[38px] px-3 rounded-lg bg-emerald-500/20 border border-emerald-400/40 text-emerald-100 text-xs font-medium inline-flex items-center justify-center gap-1.5"
                        >
                          <Copy className="w-3.5 h-3.5" />
                          <span>Скопировать ссылку для Chrome</span>
                        </button>
                      </>
                    ) : (
                      <p>
                        Откройте меню браузера Chrome (<strong>⋮</strong> в правом верхнем углу) и выберите <strong>«Добавить на гл. экран»</strong> → <strong>«Установить»</strong>. Android 17 создаст иконку игры и кэширует её для запуска без интернета.
                      </p>
                    )}
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => setShowGithubGuide((prev) => !prev)}
                  className="w-full min-h-[38px] px-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] font-medium text-violet-200 flex items-center justify-between gap-2"
                >
                  <span>Подробная инструкция: как создать APK через GitHub</span>
                  <span className="text-slate-400">{showGithubGuide ? '▲' : '▼'}</span>
                </button>

                {showGithubGuide && (
                  <div className="rounded-xl bg-black/60 border border-violet-400/25 p-3 text-[11px] text-slate-200 leading-relaxed flex flex-col gap-2">
                    <div className="font-semibold text-violet-200">
                      Пошагово (можно прямо с телефона Poco F6, ПК не нужен):
                    </div>
                    <ol className="list-decimal list-inside space-y-1.5 text-slate-300">
                      <li>
                        Нажмите выше <strong>«Скачать APK-проект (.zip)»</strong> и <strong>распакуйте</strong> архив в Проводнике.{' '}
                        <span className="text-amber-200">
                          Важно: включите в Проводнике «Показывать скрытые файлы», чтобы видеть папку <code>.github</code>!
                        </span>
                      </li>
                      <li>
                        Откройте <strong>github.com</strong> в Chrome (удобнее включить в меню ⋮ галочку «Версия для ПК») и войдите или создайте бесплатный аккаунт.
                      </li>
                      <li>
                        Нажмите <strong>«+»</strong> вверху справа → <strong>New repository</strong>, введите имя (например <code>coruscant-apk</code>) и нажмите <strong>Create repository</strong>.
                      </li>
                      <li>
                        Нажмите синюю ссылку <strong>uploading an existing file</strong> и выберите <strong>всё содержимое</strong> изнутри распакованной папки (папки <code>app</code>, <code>.github</code> и файлы <code>build.gradle.kts</code>, <code>settings.gradle.kts</code>, <code>gradle.properties</code> — именно в корень, не сам .zip). Нажмите <strong>Commit changes</strong>.
                      </li>
                      <li>
                        Перейдите сверху на вкладку <strong>Actions</strong>. Если папка <code>.github</code> не загрузилась, нажмите <em>set up a workflow yourself</em>, назовите файл <code>build-apk.yml</code> и вставьте код по кнопке ниже.
                      </li>
                      <li>
                        В разделе <strong>Actions</strong> откройте <strong>Build Android 17 APK (Poco F6)</strong> → <strong>Run workflow</strong> (зелёная кнопка). Через 2–3 минуты нажмите на зелёный запуск ✅, прокрутите вниз до <strong>Artifacts</strong> и скачайте <strong>CoruscantHorizon-Android17-PocoF6-debug</strong> — внутри готовый <code>app-debug.apk</code>!
                      </li>
                    </ol>

                    <button
                      type="button"
                      onClick={handleCopyWorkflowYml}
                      className="min-h-[38px] px-3 rounded-lg bg-violet-500/20 hover:bg-violet-500/30 border border-violet-400/40 text-violet-100 text-xs font-medium inline-flex items-center justify-center gap-1.5"
                    >
                      {ymlCopied ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{ymlCopied ? 'build-apk.yml скопирован!' : 'Скопировать build-apk.yml (если не видна .github)'}</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Standalone Full HTML Game Export */}
              <div className="flex flex-col gap-2 pt-2 border-t border-white/10">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <Code2 className="w-4 h-4 text-amber-400 shrink-0" />
                    <span className="text-xs font-semibold text-white truncate">Полная игра в одном HTML</span>
                  </div>
                  <span className="text-[10px] uppercase font-mono px-1.5 py-0.5 rounded bg-amber-400/10 text-amber-300 border border-amber-400/25 shrink-0">
                    Full .html
                  </span>
                </div>

                <p className="text-[11px] text-slate-300 leading-relaxed">
                  Скачайте <code className="text-amber-300 bg-black/40 px-1 py-0.5 rounded">cyber_horizon.html</code> — это точная копия текущей игры с полной 3D-графикой, планетами, спутницей, кафе и отелями. Работает локально без интернета.
                </p>

                {copyFeedback && (
                  <div className="rounded-xl bg-amber-500/15 border border-amber-400/40 p-2 text-xs text-amber-100 flex items-center gap-2">
                    <Check className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                    <span>{copyFeedback}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={exportBusy !== null}
                    onClick={handleCopyHtml}
                    className={`min-h-[44px] px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-2 transition-all active:scale-95 disabled:opacity-50 ${
                      htmlCopied
                        ? 'bg-emerald-500/25 border-emerald-400/50 text-emerald-100'
                        : 'bg-amber-500/20 border-amber-400/40 text-amber-100 hover:bg-amber-500/30'
                    }`}
                  >
                    {htmlCopied ? (
                      <>
                        <Check className="w-4 h-4 text-emerald-300" />
                        <span>Скопировано в буфер!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-4 h-4 text-amber-300" />
                        <span>{exportBusy === 'copy' ? 'Подготовка…' : 'Скопировать код (HTML)'}</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    disabled={exportBusy !== null}
                    onClick={handleDownloadHtml}
                    className="min-h-[44px] px-3 rounded-xl border border-sky-400/40 bg-sky-500/20 hover:bg-sky-500/30 disabled:opacity-50 text-sky-100 text-xs font-semibold flex items-center justify-center gap-2 transition-all active:scale-95"
                  >
                    <Download className="w-4 h-4 text-sky-300" />
                    <span>{exportBusy === 'html' ? 'Сохранение…' : 'Скачать cyber_horizon.html'}</span>
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* Bottom Natural Thumb Reach Zone — Guaranteed zero horizontal overflow on Poco F6 */}
      {!hudHidden && (
        <div className="relative z-10 w-full flex flex-col gap-2 min-w-0">
          {/* Orbital City & Landing Site Selector Strip */}
          {inOrbitMode && !inRvCabin && snapshot.landingSites.length > 0 && !settingsOpen && !journalOpen && (
            <div
              className="pointer-events-auto self-center w-full max-w-[680px] rounded-2xl bg-[#090d14]/88 border border-cyan-400/35 shadow-2xl p-2 flex flex-col gap-2"
              onPointerDown={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-2 px-1">
                <div className="flex items-center gap-1.5 min-w-0">
                  <Orbit className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
                  <span className="text-[11px] sm:text-xs font-semibold text-white truncate">
                    Выберите точку посадки · {snapshot.planetName}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onDescendToSite()}
                  className="min-h-[34px] px-3 rounded-xl bg-emerald-500/35 hover:bg-emerald-500/45 border border-emerald-300/70 text-[11px] sm:text-xs font-semibold text-white inline-flex items-center gap-1.5 shrink-0 active:scale-95 transition-transform"
                >
                  <PlaneLanding className="w-3.5 h-3.5 text-emerald-200" />
                  <span>Приземлиться</span>
                </button>
              </div>
              <div className="flex items-stretch gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
                {snapshot.landingSites.map((site) => {
                  const selected = snapshot.selectedLandingSiteId === site.id;
                  return (
                    <button
                      key={site.id}
                      type="button"
                      onClick={() => onSelectLandingSite(site.id)}
                      className={`min-h-[46px] min-w-[142px] sm:min-w-[160px] px-2.5 py-1.5 rounded-xl border text-left flex flex-col justify-center gap-0.5 shrink-0 transition-all active:scale-95 ${
                        selected
                          ? 'bg-emerald-500/25 border-emerald-300/80 text-white shadow'
                          : 'bg-black/45 border-white/12 text-slate-200 hover:bg-white/10'
                      }`}
                    >
                      <div className="flex items-center gap-1.5">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0 border border-white/50"
                          style={{ backgroundColor: site.accentHex }}
                        />
                        <span className="text-[11px] font-semibold truncate">{site.name}</span>
                      </div>
                      <span className="text-[10px] text-slate-400 truncate">{site.subtitle}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Collapsible Mini-Home & Vehicle Customization Control Panel */}
          {inRvCabin && rvMenuOpen && !settingsOpen && !journalOpen && !cafeOpen && (
            <div
              className={`pointer-events-auto self-center w-[min(600px,94vw)] ${
                rvTab === 'custom' ? 'max-h-[34dvh] sm:max-h-[38dvh]' : 'max-h-[48dvh]'
              } overflow-y-auto touch-pan-y rounded-2xl bg-[#090d14]/94 border border-amber-300/35 shadow-2xl p-3 flex flex-col gap-2.5`}
              onPointerDown={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/10">
                <div className="flex items-center gap-1 p-1 rounded-xl bg-white/5 border border-white/10 min-w-0">
                  <button
                    type="button"
                    onClick={() => {
                      setRvTab('home');
                      onSetRvCustomizing(false, true);
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                      rvTab === 'home'
                        ? 'bg-amber-500/30 text-amber-50 border border-amber-300/50'
                        : 'text-slate-300 hover:text-white border border-transparent'
                    }`}
                  >
                    <Home className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                    <span>Мини-дом</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRvTab('custom');
                      onSetRvCustomizing(true, true);
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                      rvTab === 'custom'
                        ? 'bg-sky-500/30 text-sky-50 border border-sky-300/55'
                        : 'text-slate-300 hover:text-white border border-transparent'
                    }`}
                  >
                    <Wrench className="w-3.5 h-3.5 text-sky-300 shrink-0" />
                    <span>Тюнинг авто</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    if (rvTab === 'custom') {
                      setRvTab('home');
                      setRvMenuOpen(false);
                      onSetRvCustomizing(false, false);
                    } else {
                      setRvMenuOpen(false);
                    }
                  }}
                  className="w-8 h-8 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 inline-flex items-center justify-center shrink-0"
                  aria-label={rvTab === 'custom' ? 'Вернуться в мини-дом' : 'Свернуть панель мини-дома'}
                  title={rvTab === 'custom' ? 'Вернуться в мини-дом' : 'Свернуть панель мини-дома'}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {rvTab === 'home' ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setRvMenuOpen(false);
                      setRvTab('home');
                      onSetRvCustomizing(false);
                      onReturnToDriverSeat();
                    }}
                    className={`min-h-[40px] px-2.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 bg-amber-500/25 border-amber-300/70 text-amber-50 ${
                      snapshot.rvNearbyStation === 'cab' ? 'ring-2 ring-amber-300' : ''
                    }`}
                  >
                    <Car className="w-3.5 h-3.5 text-amber-200 shrink-0" />
                    <span className="truncate">За руль</span>
                  </button>

                  {snapshot.canExitVehicle && !snapshot.autopilotActive && (
                    <button
                      type="button"
                      onClick={() => {
                        setRvMenuOpen(false);
                        setRvTab('home');
                        onSetRvCustomizing(false);
                        onExitVehicle();
                      }}
                      className={`min-h-[40px] px-2.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 bg-emerald-500/25 border-emerald-300/70 text-emerald-50 ${
                        snapshot.rvNearbyStation === 'exit' ? 'ring-2 ring-amber-300' : ''
                      }`}
                    >
                    <DoorOpen className="w-3.5 h-3.5 text-emerald-200 shrink-0" />
                    <span className="truncate">На улицу</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={onToggleRvBedPose}
                  className={`min-h-[40px] px-2.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 ${
                    snapshot.rvPose === 'lie'
                      ? 'bg-rose-500/35 border-rose-300 text-white'
                      : 'bg-white/5 border-white/15 text-rose-100'
                  } ${snapshot.rvNearbyStation === 'bed' ? 'ring-2 ring-amber-300' : ''}`}
                >
                  <BedDouble className="w-3.5 h-3.5 text-rose-300 shrink-0" />
                  <span className="truncate">{snapshot.rvPose === 'lie' ? 'Встать' : 'Кровать'}</span>
                </button>

                {snapshot.hasCompanion && snapshot.rvPose === 'lie' && (
                  <button
                    type="button"
                    onClick={onCuddleCompanion}
                    className="min-h-[40px] px-2.5 rounded-xl border border-rose-300/70 bg-rose-500/30 text-xs font-semibold flex items-center gap-1.5 text-rose-50"
                  >
                    <Heart className="w-3.5 h-3.5 text-rose-200 fill-rose-300 shrink-0" />
                    <span className="truncate">Обняться</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={onToggleRvTv}
                  className={`min-h-[40px] px-2.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 ${
                    snapshot.rvTvOn
                      ? 'bg-sky-500/35 border-sky-300 text-white'
                      : 'bg-white/5 border-white/15 text-sky-100'
                  } ${snapshot.rvNearbyStation === 'tv' ? 'ring-2 ring-amber-300' : ''}`}
                >
                  <Tv className="w-3.5 h-3.5 text-sky-300 shrink-0" />
                  <span className="truncate">{snapshot.rvTvOn ? 'ТВ ✓' : 'Телевизор'}</span>
                </button>

                <button
                  type="button"
                  onClick={onToggleRvLights}
                  className={`min-h-[40px] px-2.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 ${
                    snapshot.rvLightsOn
                      ? 'bg-amber-500/30 border-amber-300 text-white'
                      : 'bg-white/5 border-white/15 text-slate-200'
                  }`}
                >
                  <Lightbulb className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                  <span className="truncate">{snapshot.rvLightsOn ? 'Свет ✓' : 'Свет'}</span>
                </button>

                <button
                  type="button"
                  onClick={onBrewRvCoffee}
                  className={`min-h-[40px] px-2.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 ${
                    snapshot.rvCoffeeBrewed
                      ? 'bg-amber-500/35 border-amber-300 text-white'
                      : 'bg-white/5 border-white/15 text-amber-100'
                  } ${snapshot.rvNearbyStation === 'coffee' ? 'ring-2 ring-amber-300' : ''}`}
                >
                  <Coffee className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                  <span className="truncate">{snapshot.rvCoffeeBrewed ? 'Кофе ✓' : 'Кофеварка'}</span>
                </button>

                {snapshot.hasCompanion && snapshot.rvCoffeeBrewed && (
                  <button
                    type="button"
                    onClick={onServeRvCoffee}
                    className="min-h-[40px] px-2.5 rounded-xl border border-rose-300/70 bg-rose-500/30 text-xs font-semibold flex items-center gap-1.5 text-rose-50"
                  >
                    <Heart className="w-3.5 h-3.5 text-rose-200 shrink-0" />
                    <span className="truncate">Угостить кофе</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={onUseRvFridge}
                  className={`min-h-[40px] px-2.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 ${
                    snapshot.rvFridgeOpen
                      ? 'bg-cyan-500/35 border-cyan-300 text-white'
                      : 'bg-white/5 border-white/15 text-cyan-100'
                  } ${snapshot.rvNearbyStation === 'fridge' ? 'ring-2 ring-amber-300' : ''}`}
                >
                  <Snowflake className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
                  <span className="truncate">{snapshot.rvFridgeOpen ? 'Бар ✓' : 'Мини-бар'}</span>
                </button>

                <button
                  type="button"
                  onClick={onToggleRvShower}
                  className={`min-h-[40px] px-2.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 ${
                    snapshot.rvShowerOn
                      ? 'bg-cyan-500/35 border-cyan-300 text-white'
                      : 'bg-white/5 border-white/15 text-cyan-100'
                  } ${snapshot.rvNearbyStation === 'shower' ? 'ring-2 ring-amber-300' : ''}`}
                >
                  <Droplets className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
                  <span className="truncate">{snapshot.rvShowerOn ? 'Душ ✓' : 'Душ'}</span>
                </button>

                <button
                  type="button"
                  onClick={onUseRvToilet}
                  className={`min-h-[40px] px-2.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 bg-white/5 border-white/15 text-slate-100 ${
                    snapshot.rvNearbyStation === 'toilet' ? 'ring-2 ring-amber-300' : ''
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5 text-sky-300 shrink-0" />
                  <span className="truncate">Туалет</span>
                </button>

                <button
                  type="button"
                  onClick={onToggleRvSunroof}
                  className={`min-h-[40px] px-2.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 ${
                    snapshot.rvSunroofOpen
                      ? 'bg-amber-500/30 border-amber-300 text-white'
                      : 'bg-white/5 border-white/15 text-amber-100'
                  } ${snapshot.rvNearbyStation === 'sunroof' ? 'ring-2 ring-amber-300' : ''}`}
                >
                  <Sun className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                  <span className="truncate">{snapshot.rvSunroofOpen ? 'Люк ✓' : 'Люк'}</span>
                </button>

                <button
                  type="button"
                  onClick={onToggleRvWindowTint}
                  className={`min-h-[40px] px-2.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 ${
                    snapshot.rvWindowTinted
                      ? 'bg-indigo-500/35 border-indigo-300 text-white'
                      : 'bg-white/5 border-white/15 text-indigo-100'
                  }`}
                >
                  <Moon className="w-3.5 h-3.5 text-indigo-300 shrink-0" />
                  <span className="truncate">{snapshot.rvWindowTinted ? 'Окна ✓' : 'Тонировка'}</span>
                </button>

                <button
                  type="button"
                  onClick={onToggleCabinAudio}
                  className={`min-h-[40px] px-2.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 ${
                    snapshot.cabinAudioOn
                      ? 'bg-emerald-500/30 border-emerald-300 text-white'
                      : 'bg-white/5 border-white/15 text-emerald-100'
                  }`}
                >
                  <Music className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                  <span className="truncate">{snapshot.cabinAudioOn ? 'Радио ✓' : 'Радио'}</span>
                </button>

                {snapshot.hasCompanion && (
                  <button
                    type="button"
                    onClick={snapshot.companionLocation === 'rv' ? onCallCompanionToCab : onSendCompanionToRv}
                    className="min-h-[40px] px-2.5 rounded-xl border border-rose-300/60 bg-rose-500/20 text-xs font-semibold flex items-center gap-1.5 text-rose-100"
                  >
                    <Users className="w-3.5 h-3.5 text-rose-300 shrink-0" />
                    <span className="truncate">
                      {snapshot.companionLocation === 'rv' ? 'В кабину' : 'В мини-дом'}
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={onToggleCruiseAutopilot}
                  className={`min-h-[40px] px-2.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 ${
                    snapshot.autopilotMode === 'cruise'
                      ? 'bg-emerald-500/35 border-emerald-300 text-white'
                      : 'bg-white/5 border-white/15 text-emerald-100'
                  }`}
                >
                  <Compass className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                  <span className="truncate">
                    {snapshot.autopilotMode === 'cruise' ? 'Круиз ✓' : 'Круиз'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={onToggleAutopilot}
                  className={`min-h-[40px] px-2.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 ${
                    snapshot.autopilotMode === 'quest'
                      ? 'bg-cyan-500/35 border-cyan-300 text-white'
                      : 'bg-white/5 border-white/15 text-cyan-100'
                  }`}
                >
                  <Bot className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
                  <span className="truncate">
                    {snapshot.autopilotMode === 'quest' ? 'Автопилот ✓' : 'Автопилот'}
                  </span>
                </button>

                  {!inAnySpace && (
                    <button
                      type="button"
                      onClick={onToggleFlight}
                      className={`min-h-[40px] px-2.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 ${
                        isAir
                          ? 'bg-sky-500/30 border-sky-300 text-white'
                          : 'bg-white/5 border-white/15 text-sky-100'
                      }`}
                    >
                      {isAir ? (
                        <PlaneLanding className="w-3.5 h-3.5 text-sky-300 shrink-0" />
                      ) : (
                        <PlaneTakeoff className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                      )}
                      <span className="truncate">{isAir ? 'На дорогу' : 'В облака'}</span>
                    </button>
                  )}
                </div>
              ) : (
                <div className="flex flex-col gap-3 pb-1">
                  <div className="flex items-center justify-between gap-2 text-[11px] text-slate-300">
                    <span>Внешний обзор 360° · вращайте свайпом по экрану или стиком</span>
                    <button
                      type="button"
                      onClick={onResetVehicleCustom}
                      className="px-2.5 py-1 rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 text-slate-200 text-[11px] font-medium inline-flex items-center gap-1 shrink-0"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Сбросить</span>
                    </button>
                  </div>

                  {/* Body color */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-100 inline-flex items-center gap-1.5">
                        <Paintbrush className="w-3.5 h-3.5 text-sky-300" />
                        <span>Цвет кузова</span>
                      </span>
                      <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-300 cursor-pointer">
                        <span>Свой оттенок</span>
                        <input
                          type="color"
                          value={snapshot.vehicleCustom.bodyColor}
                          onChange={(e) => onUpdateVehicleCustom({ bodyColor: e.target.value })}
                          className="w-6 h-6 rounded border border-white/25 bg-transparent cursor-pointer p-0"
                          aria-label="Выбрать произвольный цвет кузова"
                        />
                      </label>
                    </div>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {BODY_COLOR_PRESETS.map((preset) => {
                        const selected =
                          snapshot.vehicleCustom.bodyColor.toLowerCase() === preset.hex.toLowerCase();
                        return (
                          <button
                            key={preset.hex}
                            type="button"
                            onClick={() => onUpdateVehicleCustom({ bodyColor: preset.hex })}
                            title={preset.label}
                            aria-label={preset.label}
                            className={`w-8 h-8 rounded-xl border transition-transform active:scale-95 flex items-center justify-center ${
                              selected
                                ? 'border-white ring-2 ring-sky-400 scale-105'
                                : 'border-white/25 hover:border-white/60'
                            }`}
                            style={{ backgroundColor: preset.hex }}
                          >
                            {selected && <Check className="w-3.5 h-3.5 text-white drop-shadow" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Paint finish */}
                  <div className="space-y-1.5">
                    <span className="text-xs font-semibold text-slate-100 block">Покрытие кузова</span>
                    <div className="grid grid-cols-4 gap-1.5">
                      {PAINT_FINISH_OPTIONS.map((opt) => {
                        const active = snapshot.vehicleCustom.paintFinish === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => onUpdateVehicleCustom({ paintFinish: opt.id })}
                            className={`min-h-[36px] px-2 rounded-xl border text-[11px] font-semibold whitespace-nowrap transition-colors ${
                              active
                                ? 'bg-sky-500/30 border-sky-300 text-white'
                                : 'bg-white/5 border-white/15 text-slate-300 hover:text-white'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Wheels style & color */}
                  <div className="space-y-1.5">
                    <span className="text-xs font-semibold text-slate-100 inline-flex items-center gap-1.5">
                      <CircleDot className="w-3.5 h-3.5 text-amber-300" />
                      <span>Колёсные диски</span>
                    </span>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                      {WHEEL_STYLE_OPTIONS.map((opt) => {
                        const active = snapshot.vehicleCustom.wheelStyle === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => onUpdateVehicleCustom({ wheelStyle: opt.id })}
                            className={`min-h-[36px] px-2 rounded-xl border text-[11px] font-semibold whitespace-nowrap transition-colors ${
                              active
                                ? 'bg-amber-500/30 border-amber-300 text-white'
                                : 'bg-white/5 border-white/15 text-slate-300 hover:text-white'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                    <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
                      <span className="text-[11px] text-slate-400 mr-1">Цвет дисков:</span>
                      {WHEEL_COLOR_PRESETS.map((preset) => {
                        const selected =
                          snapshot.vehicleCustom.wheelColor.toLowerCase() === preset.hex.toLowerCase();
                        return (
                          <button
                            key={preset.hex}
                            type="button"
                            onClick={() => onUpdateVehicleCustom({ wheelColor: preset.hex })}
                            title={preset.label}
                            aria-label={`Цвет дисков: ${preset.label}`}
                            className={`w-7 h-7 rounded-lg border transition-transform active:scale-95 flex items-center justify-center ${
                              selected
                                ? 'border-white ring-2 ring-amber-400 scale-105'
                                : 'border-white/25 hover:border-white/60'
                            }`}
                            style={{ backgroundColor: preset.hex }}
                          >
                            {selected && <Check className="w-3 h-3 text-white drop-shadow" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Accent glow & underglow */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-100 inline-flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-cyan-300" />
                        <span>Цвет подсветки и неона</span>
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateVehicleCustom({ underglowOn: !snapshot.vehicleCustom.underglowOn })
                        }
                        className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold whitespace-nowrap ${
                          snapshot.vehicleCustom.underglowOn
                            ? 'bg-cyan-500/30 border-cyan-300 text-cyan-50'
                            : 'bg-white/5 border-white/15 text-slate-300'
                        }`}
                      >
                        {snapshot.vehicleCustom.underglowOn ? 'Днище ✓' : 'Днище выкл'}
                      </button>
                    </div>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {GLOW_COLOR_PRESETS.map((preset) => {
                        const selected =
                          (snapshot.vehicleCustom.glowColor?.toLowerCase() ?? null) ===
                          (preset.hex?.toLowerCase() ?? null);
                        return (
                          <button
                            key={preset.label}
                            type="button"
                            onClick={() => onUpdateVehicleCustom({ glowColor: preset.hex })}
                            title={preset.label}
                            className={`h-7 px-2.5 rounded-lg border text-[11px] font-medium inline-flex items-center gap-1.5 transition-colors ${
                              selected
                                ? 'border-white ring-1 ring-cyan-300 bg-white/15 text-white'
                                : 'border-white/20 bg-white/5 text-slate-200 hover:bg-white/10'
                            }`}
                          >
                            {preset.hex && (
                              <span
                                className="w-3 h-3 rounded-full border border-white/40 shrink-0"
                                style={{ backgroundColor: preset.hex }}
                              />
                            )}
                            <span>{preset.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Headlight color */}
                  <div className="space-y-1.5">
                    <span className="text-xs font-semibold text-slate-100 block">Оттенок головных фар</span>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {HEADLIGHT_COLOR_PRESETS.map((preset) => {
                        const selected =
                          snapshot.vehicleCustom.headlightColor.toLowerCase() ===
                          preset.hex.toLowerCase();
                        return (
                          <button
                            key={preset.hex}
                            type="button"
                            onClick={() => onUpdateVehicleCustom({ headlightColor: preset.hex })}
                            className={`h-7 px-2.5 rounded-lg border text-[11px] font-medium inline-flex items-center gap-1.5 transition-colors ${
                              selected
                                ? 'border-white ring-1 ring-amber-300 bg-white/15 text-white'
                                : 'border-white/20 bg-white/5 text-slate-200 hover:bg-white/10'
                            }`}
                          >
                            <span
                              className="w-3 h-3 rounded-full border border-white/40 shrink-0"
                              style={{ backgroundColor: preset.hex }}
                            />
                            <span>{preset.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Body kits & aero */}
                  <div className="space-y-1.5">
                    <span className="text-xs font-semibold text-slate-100 block">Обвес и акценты</span>
                    <div className="grid grid-cols-3 gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateVehicleCustom({ roofSpoiler: !snapshot.vehicleCustom.roofSpoiler })
                        }
                        className={`min-h-[38px] px-2 rounded-xl border text-[11px] font-semibold transition-colors ${
                          snapshot.vehicleCustom.roofSpoiler
                            ? 'bg-emerald-500/30 border-emerald-300 text-white'
                            : 'bg-white/5 border-white/15 text-slate-300 hover:text-white'
                        }`}
                      >
                        {snapshot.vehicleCustom.roofSpoiler ? 'Спойлер ✓' : 'Спойлер'}
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          onUpdateVehicleCustom({ roofRack: !snapshot.vehicleCustom.roofRack })
                        }
                        className={`min-h-[38px] px-2 rounded-xl border text-[11px] font-semibold transition-colors ${
                          snapshot.vehicleCustom.roofRack
                            ? 'bg-emerald-500/30 border-emerald-300 text-white'
                            : 'bg-white/5 border-white/15 text-slate-300 hover:text-white'
                        }`}
                      >
                        {snapshot.vehicleCustom.roofRack ? 'Багажник ✓' : 'Багажник'}
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          onUpdateVehicleCustom({ sideStripe: !snapshot.vehicleCustom.sideStripe })
                        }
                        className={`min-h-[38px] px-2 rounded-xl border text-[11px] font-semibold transition-colors ${
                          snapshot.vehicleCustom.sideStripe
                            ? 'bg-emerald-500/30 border-emerald-300 text-white'
                            : 'bg-white/5 border-white/15 text-slate-300 hover:text-white'
                        }`}
                      >
                        {snapshot.vehicleCustom.sideStripe ? 'Полосы ✓' : 'Полосы'}
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Upper Action Strip on Portrait (< 640px) — Contextual buttons only */}
          <div className="flex items-end justify-between gap-1 w-full sm:hidden min-w-0">
            <div className="pointer-events-auto flex items-center gap-1 flex-wrap min-w-0">
              {renderContextualButtons(true)}
            </div>
          </div>

          {/* When sitting or lying inside Café/Hotel, show calm look hint on landscape instead of driving pedals */}
          {isSeatedOrLying ? (
            <div
              className="pointer-events-auto hidden sm:flex items-center justify-center gap-2.5 flex-wrap w-full py-1"
              onPointerDown={(e) => e.stopPropagation()}
            >
              {renderContextualButtons(false)}
            </div>
          ) : (
            /* Main Bottom Row: Left 2D Ball Stick + Center Context on sm+ + Right Thumb Stack */
            <div className="flex items-end justify-between gap-2 sm:gap-4 w-full min-w-0">
              {/* LEFT THUMB: 2D Spherical Look/Steer Stick ("Шарик") or Gyroscope Bar */}
              <div className="pointer-events-auto flex flex-col items-start min-w-0 shrink-0">
                {steeringMode === 'touch' || isWalking || inRvCabin ? (
                  <div
                    ref={steerPadRef}
                    onPointerDown={handleSteerDown}
                    onPointerMove={handleSteerMove}
                    onPointerUp={handleSteerUp}
                    onPointerCancel={handleSteerUp}
                    onLostPointerCapture={handleSteerUp}
                    className="relative w-[88px] h-[88px] sm:w-[98px] sm:h-[98px] rounded-full bg-[#090d14]/86 border border-white/20 shadow-2xl touch-none select-none flex items-center justify-center cursor-move"
                    role="slider"
                    aria-label={
                      isWalking || inRvCabin
                        ? 'Стик обзора вверх-вниз-влево-вправо'
                        : isAir || inAnySpace
                          ? 'Стик полёта и обзора'
                          : 'Стик руля и обзора'
                    }
                    aria-valuemin={-100}
                    aria-valuemax={100}
                    aria-valuenow={Math.round(stickPos.x * 100)}
                  >
                    {/* Subtle directional crosshair guide */}
                    <div className="absolute inset-2 rounded-full border border-white/10 pointer-events-none" />
                    <div className="absolute left-1/2 top-2 bottom-2 w-px bg-white/10 -translate-x-1/2 pointer-events-none" />
                    <div className="absolute top-1/2 left-2 right-2 h-px bg-white/10 -translate-y-1/2 pointer-events-none" />
                    <ChevronUp className="w-3 h-3 text-slate-400/80 absolute top-1 left-1/2 -translate-x-1/2 pointer-events-none" />
                    <ChevronDown className="w-3 h-3 text-slate-400/80 absolute bottom-1 left-1/2 -translate-x-1/2 pointer-events-none" />
                    <ChevronLeft className="w-3 h-3 text-slate-400/80 absolute left-1 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <ChevronRight className="w-3 h-3 text-slate-400/80 absolute right-1 top-1/2 -translate-y-1/2 pointer-events-none" />

                    {/* Movable 3D Sphere Knob ("Шарик") */}
                    <div
                      className={`w-9 h-9 sm:w-10 sm:h-10 rounded-full border pointer-events-none shadow-lg transition-transform duration-75 ${
                        isAir || inAnySpace
                          ? 'bg-gradient-to-br from-sky-300/80 via-sky-500/75 to-indigo-700/85 border-sky-200/85 shadow-[0_0_16px_rgba(56,189,248,0.45)]'
                          : 'bg-gradient-to-br from-amber-300/85 via-amber-500/75 to-orange-700/85 border-amber-200/85 shadow-[0_0_16px_rgba(245,158,11,0.42)]'
                      }`}
                      style={{
                        transform: `translate3d(${stickPos.x * 24}px, ${stickPos.y * 24}px, 0)`,
                      }}
                    >
                      <div className="w-2.5 h-2.5 rounded-full bg-white/55 mt-1.5 ml-1.5" />
                    </div>
                  </div>
                ) : (
                  <div
                    className="w-[152px] sm:w-[196px] h-[64px] rounded-2xl bg-[#090d14]/84 border border-sky-400/30 shadow-xl px-3 flex flex-col justify-center gap-1.5"
                    onPointerDown={(e) => e.stopPropagation()}
                  >
                    <div className="flex items-center justify-between text-[11px] text-sky-200">
                      <span className="inline-flex items-center gap-1">
                        <Compass className="w-3.5 h-3.5" />
                        <span>Наклон</span>
                      </span>
                      <button
                        type="button"
                        onClick={onCalibrateGyro}
                        className="px-2 py-1 rounded-md bg-white/10 text-[10px] text-white"
                      >
                        Центр
                      </button>
                    </div>
                    <div className="relative h-2 rounded-full bg-white/10 overflow-hidden">
                      <div className="absolute left-1/2 top-0 bottom-0 w-px bg-white/30" />
                      <div
                        className="absolute top-0 bottom-0 w-4 -translate-x-1/2 rounded-full bg-sky-400"
                        style={{ left: `${knobPercent}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* CENTER THUMB (Landscape / Desktop sm+): Flight / Walk / Cafe / Hotel / Space Controls */}
              <div
                className="pointer-events-auto hidden sm:flex items-center justify-center flex-wrap gap-2 min-w-0"
                onPointerDown={(e) => e.stopPropagation()}
              >
                {renderContextualButtons(false)}
              </div>

              {/* RIGHT THUMB: Climb/Descend + Sprint/Boost -> Blaster/Attack directly below Sprint -> [Holster] [Back] [Go] */}
              <div className="pointer-events-auto flex flex-col items-end gap-1.5 sm:gap-2 shrink-0">
                {!insideInterior && !inRvCabin && (
                  <div className="flex items-center gap-1.5 sm:gap-2">
                    {showVerticalArrows && (
                      <>
                        <button
                          type="button"
                          onPointerDown={handleHoldStart('descend')}
                          onPointerUp={handleHoldEnd('descend')}
                          onPointerCancel={handleHoldEnd('descend')}
                          onLostPointerCapture={handleHoldEnd('descend')}
                          className={`min-h-[42px] min-w-[40px] sm:min-h-[44px] sm:min-w-[46px] px-2 rounded-xl border inline-flex items-center justify-center text-xs font-medium active:scale-95 transition-transform touch-none ${
                            pressedMap.descend
                              ? 'bg-sky-500/35 border-sky-400 text-white'
                              : 'bg-[#090d14]/84 border-white/16 text-slate-200'
                          }`}
                          aria-label={
                            snapshot.isUnderwater || (snapshot.inWaterZone && !isAir)
                              ? 'Погрузиться под воду'
                              : 'Снизиться'
                          }
                        >
                          <ArrowDown className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onPointerDown={handleHoldStart('climb')}
                          onPointerUp={handleHoldEnd('climb')}
                          onPointerCancel={handleHoldEnd('climb')}
                          onLostPointerCapture={handleHoldEnd('climb')}
                          className={`min-h-[42px] min-w-[40px] sm:min-h-[44px] sm:min-w-[46px] px-2 rounded-xl border inline-flex items-center justify-center text-xs font-medium active:scale-95 transition-transform touch-none ${
                            pressedMap.climb
                              ? 'bg-sky-500/35 border-sky-400 text-white'
                              : 'bg-[#090d14]/84 border-white/16 text-slate-200'
                          }`}
                          aria-label={
                            snapshot.isUnderwater || (snapshot.inWaterZone && !isAir)
                              ? 'Всплыть выше'
                              : 'Подняться выше'
                          }
                        >
                          <ArrowUp className="w-4 h-4" />
                        </button>
                      </>
                    )}

                    <button
                      type="button"
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        onTriggerBoost();
                      }}
                      className={`relative overflow-hidden min-h-[42px] sm:min-h-[44px] px-3 rounded-xl border inline-flex items-center justify-center gap-1.5 text-xs font-semibold active:scale-95 transition-transform touch-none whitespace-nowrap ${
                        boostActive
                          ? 'bg-amber-500/35 border-amber-300 text-white shadow-[0_0_18px_rgba(245,158,11,0.38)]'
                          : 'bg-[#090d14]/84 border-white/16 text-amber-200'
                      }`}
                      aria-label={isWalking ? 'Бег' : 'Форсаж'}
                    >
                      {boostActive && (
                        <span
                          className="absolute left-0 bottom-0 top-0 bg-amber-400/25 pointer-events-none"
                          style={{ width: `${boostPct}%` }}
                        />
                      )}
                      <Zap className="relative z-10 w-3.5 h-3.5 shrink-0" />
                      <span className="relative z-10">
                        {boostActive
                          ? `${isWalking ? 'Бег' : 'Форсаж'} ${snapshot.boostRemainingSec.toFixed(1)}с`
                          : isWalking
                            ? 'Бег 4с'
                            : 'Форсаж 4с'}
                      </span>
                    </button>
                  </div>
                )}

                {isWalking && !insideInterior && !inRvCabin && (
                  <button
                    type="button"
                    onClick={onPerformAttack}
                    onPointerDown={(e) => e.stopPropagation()}
                    className="min-h-[44px] px-3.5 rounded-xl border bg-rose-500/35 border-rose-400/70 text-rose-50 text-xs font-semibold inline-flex items-center justify-center gap-1.5 shadow-[0_0_16px_rgba(244,63,94,0.38)] active:scale-95 transition-transform touch-none whitespace-nowrap"
                    aria-label="Атаковать"
                  >
                    <Zap className="w-3.5 h-3.5 text-rose-200 shrink-0" />
                    <span>
                      {snapshot.rpg?.weaponHolstered
                        ? 'Кулаки (Удар)'
                        : snapshot.rpg?.playerStats?.weaponKind === 'lightsaber'
                          ? 'Меч (Удар)'
                          : snapshot.rpg?.playerStats?.weaponKind === 'blaster'
                            ? 'Бластер (Огонь)'
                            : 'Атака (Удар)'}
                    </span>
                  </button>
                )}

                <div className="flex items-end gap-1.5 sm:gap-2 shrink-0">
                  {isWalking && Boolean(snapshot.rpg?.playerEquipped?.weapon) && (
                    <button
                      type="button"
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        onToggleWeaponHolstered();
                      }}
                      className={`h-[58px] sm:h-[64px] w-[60px] sm:w-[76px] rounded-2xl border text-[11px] sm:text-xs font-semibold inline-flex flex-col items-center justify-center gap-1 shadow-xl active:scale-90 transition-transform touch-none shrink-0 ${
                        snapshot.rpg?.weaponHolstered
                          ? 'border-cyan-400/70 bg-cyan-600/35 text-cyan-50'
                          : 'border-amber-400/65 bg-amber-600/35 text-amber-50'
                      }`}
                      aria-label={snapshot.rpg?.weaponHolstered ? 'Достать оружие' : 'Убрать оружие'}
                    >
                      <Zap className="w-4 h-4 text-amber-200" />
                      <span>{snapshot.rpg?.weaponHolstered ? 'Достать' : 'Убрать'}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onPointerDown={handleHoldStart('brake')}
                    onPointerUp={handleHoldEnd('brake')}
                    onPointerCancel={handleHoldEnd('brake')}
                    onLostPointerCapture={handleHoldEnd('brake')}
                    className={`h-[58px] sm:h-[64px] w-[58px] sm:w-[78px] rounded-2xl border text-xs font-semibold inline-flex items-center justify-center shadow-xl active:scale-95 transition-transform touch-none shrink-0 ${
                      pressedMap.brake
                        ? 'bg-rose-500/40 border-rose-400 text-white'
                        : 'bg-[#090d14]/84 border-white/16 text-slate-200'
                    }`}
                  >
                    <span>{isWalking || inRvCabin ? 'Назад' : 'Тормоз'}</span>
                  </button>

                  <div className="flex flex-col gap-1.5 items-end shrink-0">
                    {isWalking && (
                      <button
                        type="button"
                        onPointerDown={handleHoldStart('jump')}
                        onPointerUp={handleHoldEnd('jump')}
                        onPointerCancel={handleHoldEnd('jump')}
                        onLostPointerCapture={handleHoldEnd('jump')}
                        className={`h-[42px] sm:h-[48px] w-[68px] sm:w-[92px] rounded-xl border text-xs font-semibold inline-flex items-center justify-center shadow-xl active:scale-95 transition-transform touch-none shrink-0 ${
                          pressedMap.jump
                            ? 'bg-sky-500/45 border-sky-300 text-white'
                            : 'bg-[#090d14]/84 border-white/20 text-white'
                        }`}
                      >
                        <span>Прыжок</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onPointerDown={handleHoldStart('throttle')}
                      onPointerUp={handleHoldEnd('throttle')}
                      onPointerCancel={handleHoldEnd('throttle')}
                      onLostPointerCapture={handleHoldEnd('throttle')}
                      className={`h-[58px] sm:h-[64px] w-[68px] sm:w-[92px] rounded-2xl border text-sm font-semibold inline-flex items-center justify-center shadow-xl active:scale-95 transition-transform touch-none shrink-0 ${
                        pressedMap.throttle
                          ? isWalking || inRvCabin
                            ? 'bg-emerald-500/45 border-emerald-300 text-white'
                            : inDeepSpace
                              ? 'bg-violet-500/45 border-violet-300 text-white'
                              : inOrbitMode
                                ? 'bg-cyan-500/45 border-cyan-300 text-white'
                                : isAir
                                  ? 'bg-sky-500/45 border-sky-300 text-white'
                                  : 'bg-amber-500/45 border-amber-300 text-white'
                          : 'bg-[#090d14]/84 border-white/20 text-white'
                      }`}
                    >
                      <span>{isWalking || inRvCabin ? 'Идти' : 'Газ'}</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {!isOnline && !hudHidden && (
        <div className="pointer-events-none fixed bottom-24 left-1/2 -translate-x-1/2 z-30 flex items-center gap-1.5 rounded-xl bg-amber-500/90 px-3 py-1.5 text-[11px] font-semibold text-slate-950 shadow-lg">
          <WifiOff className="w-3.5 h-3.5 shrink-0" />
          <span>Офлайн-режим · Работает из кэша</span>
        </div>
      )}
    </div>
  );
};
