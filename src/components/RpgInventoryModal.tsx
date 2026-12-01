import React, { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  ArrowRight,
  Check,
  Filter,
  Heart,
  Package,
  Shield,
  Sparkles,
  Sword,
  Trash2,
  User,
  Users,
  X,
} from 'lucide-react';
import {
  RPG_RARITY_META,
  RPG_SLOT_LABELS,
  canEquipOnTarget,
  isSharedWearable,
} from '../engine/rpgCatalog';
import type { RpgItem, RpgOwnerTarget, RpgSlot, RpgStateSnapshot } from '../types/simulation';

interface RpgInventoryModalProps {
  rpg: RpgStateSnapshot;
  onClose: () => void;
  onEquipItem: (uid: string, target: RpgOwnerTarget, slotOverride?: RpgSlot) => void;
  onUnequipSlot: (target: RpgOwnerTarget, slot: RpgSlot) => void;
  onDeleteItem: (uid: string) => void;
  onTransferItem: (uid: string, toTarget: RpgOwnerTarget) => void;
}

type BagCategoryFilter = 'all' | 'weapon' | 'armor' | 'jewelry';

const ARMOR_SLOTS = new Set<RpgSlot>(['head', 'shoulders', 'torso', 'bracers', 'gloves', 'belt', 'legs', 'boots']);
const JEWELRY_SLOTS = new Set<RpgSlot>(['amulet', 'earrings', 'ring1', 'ring2', 'gadget']);

const BAG_CATEGORY_TABS: Array<{ id: BagCategoryFilter; label: string }> = [
  { id: 'all', label: 'Все' },
  { id: 'weapon', label: 'Оружие' },
  { id: 'armor', label: 'Броня' },
  { id: 'jewelry', label: 'Украшения' },
];

function effectLabel(item: RpgItem): string | null {
  if (item.effectStyle === 'ember') return 'Эффект: Огненные искры';
  if (item.effectStyle === 'solar') return 'Эффект: Солнечный ореол';
  if (item.effectStyle === 'nova') return 'Эффект: Оранжевая сверхновая';
  return null;
}

function slotFrameClasses(item: RpgItem | null, isSelected: boolean): string {
  const selectedRing = isSelected
    ? 'ring-2 ring-amber-300 shadow-[0_0_14px_rgba(252,211,77,0.55)] z-10'
    : 'hover:brightness-110';

  if (!item) {
    return `border-[#4a351e]/85 bg-[#23180e]/65 shadow-[inset_0_2px_10px_rgba(0,0,0,0.65)] ${selectedRing}`;
  }
  if (item.rarity === 'mythic') {
    return `border-orange-400 bg-gradient-to-br from-[#521d08]/95 via-[#2e1206]/95 to-[#661909]/95 shadow-[inset_0_0_14px_rgba(251,146,60,0.5),0_0_14px_rgba(249,115,22,0.45)] ${selectedRing}`;
  }
  if (item.rarity === 'legendary') {
    return `border-amber-400/95 bg-gradient-to-br from-[#341a48]/92 to-[#1f102c]/95 shadow-[inset_0_0_12px_rgba(217,170,64,0.38)] ${selectedRing}`;
  }
  if (item.rarity === 'epic') {
    return `border-sky-400/90 bg-gradient-to-br from-[#112e4f]/92 to-[#0b1b30]/95 shadow-[inset_0_0_12px_rgba(56,189,248,0.36)] ${selectedRing}`;
  }
  return `border-[#b59c76]/75 bg-gradient-to-br from-[#2e261e]/92 to-[#1c1712]/95 shadow-[inset_0_0_8px_rgba(214,195,163,0.18)] ${selectedRing}`;
}

interface SlotItemArtProps {
  slot: RpgSlot;
  item: RpgItem | null;
  className?: string;
}

const SlotItemArt: React.FC<SlotItemArtProps> = ({ slot, item, className = 'w-10 h-10' }) => {
  const primary = item ? item.colorHex : '#6f563a';
  const accent = item ? item.accentHex : '#4b3824';
  const outline = item ? '#140d07' : '#3a2a19';
  const opacity = item ? 1 : 0.45;

  return (
    <svg viewBox="0 0 64 64" className={`${className} drop-shadow-[0_2px_4px_rgba(0,0,0,0.7)]`} style={{ opacity }}>
      {item?.rarity === 'mythic' && (
        <circle cx="32" cy="32" r="26" fill={accent} opacity="0.16" />
      )}
      {slot === 'head' && (
        <g>
          <path
            d="M16 32 C16 14 48 14 48 32 L45 50 L36 53 L36 37 L28 37 L28 53 L19 50 Z"
            fill={primary}
            stroke={outline}
            strokeWidth="2.2"
          />
          <path d="M32 14 L32 34 M22 28 L42 28" stroke={accent} strokeWidth="2.5" strokeLinecap="round" />
          <path d="M23 39 H27 M37 39 H41 M23 44 H27 M37 44 H41" stroke={accent} strokeWidth="1.6" />
        </g>
      )}
      {slot === 'shoulders' && (
        <g>
          <path
            d="M12 20 C22 11 42 15 51 28 L44 48 C30 47 18 39 12 20 Z"
            fill={primary}
            stroke={outline}
            strokeWidth="2.2"
          />
          <path d="M17 24 C27 19 38 23 46 33" fill="none" stroke={accent} strokeWidth="2.4" strokeLinecap="round" />
          <path d="M22 33 C29 29 36 32 42 40" fill="none" stroke={accent} strokeWidth="2" strokeLinecap="round" />
          <polygon points="44,14 48,22 40,22" fill={accent} />
        </g>
      )}
      {slot === 'amulet' && (
        <g>
          <path d="M18 12 C22 25 42 25 46 12" fill="none" stroke={accent} strokeWidth="2.6" strokeLinecap="round" />
          <circle cx="32" cy="37" r="14" fill={primary} stroke={accent} strokeWidth="2.4" />
          <circle cx="32" cy="37" r="6.5" fill={accent} />
          <circle cx="32" cy="28" r="2.2" fill="#fef3c7" />
          <circle cx="23" cy="37" r="2.2" fill="#fef3c7" />
          <circle cx="41" cy="37" r="2.2" fill="#fef3c7" />
          <circle cx="32" cy="46" r="2.2" fill="#fef3c7" />
        </g>
      )}
      {slot === 'earrings' && (
        <g>
          <circle cx="21" cy="21" r="6" fill="none" stroke={accent} strokeWidth="2.4" />
          <polygon points="21,28 15,38 21,50 27,38" fill={primary} stroke={accent} strokeWidth="1.6" />
          <circle cx="43" cy="21" r="6" fill="none" stroke={accent} strokeWidth="2.4" />
          <polygon points="43,28 37,38 43,50 49,38" fill={primary} stroke={accent} strokeWidth="1.6" />
        </g>
      )}
      {slot === 'torso' && (
        <g>
          <path
            d="M17 12 L25 12 L27 20 L37 20 L39 12 L47 12 L52 24 L46 31 L48 53 L16 53 L18 31 L12 24 Z"
            fill={primary}
            stroke={outline}
            strokeWidth="2.2"
          />
          <circle cx="32" cy="30" r="6" fill={accent} stroke={outline} strokeWidth="1.5" />
          <path d="M22 40 H42 M23 45 H41 M24 50 H40" stroke={accent} strokeWidth="1.8" strokeLinecap="round" />
        </g>
      )}
      {slot === 'gloves' && (
        <g>
          <path
            d="M23 12 L27 24 L37 22 L43 34 L40 52 L22 52 L17 34 L20 20 Z"
            fill={primary}
            stroke={outline}
            strokeWidth="2.2"
          />
          <path d="M18 14 L23 26 M26 11 L29 24 M34 11 L34 24" stroke={accent} strokeWidth="2.4" strokeLinecap="round" />
          <rect x="21" y="38" width="20" height="7" rx="2" fill={accent} />
        </g>
      )}
      {slot === 'bracers' && (
        <g>
          <path
            d="M21 14 L43 16 L46 48 L18 46 Z"
            fill={primary}
            stroke={outline}
            strokeWidth="2.2"
          />
          <path d="M20 25 H44 M19 36 H45" stroke={accent} strokeWidth="2.6" strokeLinecap="round" />
          <circle cx="32" cy="30" r="3.5" fill={accent} />
        </g>
      )}
      {slot === 'belt' && (
        <g>
          <rect x="8" y="23" width="48" height="18" rx="4" fill={primary} stroke={outline} strokeWidth="2.2" />
          <rect x="25" y="20" width="14" height="24" rx="3" fill={accent} stroke={outline} strokeWidth="1.8" />
          <circle cx="32" cy="32" r="4" fill={primary} />
          <circle cx="16" cy="32" r="2.2" fill={accent} />
          <circle cx="48" cy="32" r="2.2" fill={accent} />
        </g>
      )}
      {slot === 'legs' && (
        <g>
          <path
            d="M17 12 H47 L51 44 L36 52 L32 34 L28 52 L13 44 Z"
            fill={primary}
            stroke={outline}
            strokeWidth="2.2"
          />
          <path d="M22 18 H42 M20 27 H44" stroke={accent} strokeWidth="2.2" strokeLinecap="round" />
          <line x1="32" y1="14" x2="32" y2="34" stroke={accent} strokeWidth="2" />
        </g>
      )}
      {slot === 'boots' && (
        <g>
          <path
            d="M16 14 H28 V42 L31 50 H11 L13 42 Z"
            fill={primary}
            stroke={outline}
            strokeWidth="2.1"
          />
          <path
            d="M36 14 H48 L51 42 L53 50 H33 V42 Z"
            fill={primary}
            stroke={outline}
            strokeWidth="2.1"
          />
          <path d="M16 22 H28 M36 22 H48 M14 44 H28 M35 44 H50" stroke={accent} strokeWidth="2" />
        </g>
      )}
      {(slot === 'ring1' || slot === 'ring2') && (
        <g>
          <circle cx="32" cy="35" r="15" fill="none" stroke={primary} strokeWidth="6.5" />
          <circle cx="32" cy="35" r="15" fill="none" stroke={accent} strokeWidth="2" />
          <polygon points="32,12 40,20 32,27 24,20" fill={accent} stroke={outline} strokeWidth="1.6" />
        </g>
      )}
      {slot === 'weapon' && item?.weaponKind === 'lightsaber' && (
        <g>
          <line x1="17" y1="49" x2="50" y2="14" stroke={primary} strokeWidth="7" strokeLinecap="round" opacity="0.45" />
          <line x1="17" y1="49" x2="50" y2="14" stroke="#ffffff" strokeWidth="3.2" strokeLinecap="round" />
          <line x1="12" y1="54" x2="22" y2="44" stroke="#334155" strokeWidth="6.5" strokeLinecap="round" />
          <circle cx="22" cy="44" r="3" fill={accent} />
        </g>
      )}
      {slot === 'weapon' && item?.weaponKind !== 'lightsaber' && (
        <g>
          <path
            d="M12 28 H44 L52 24 V33 L42 35 H28 L23 49 H14 L18 35 H12 Z"
            fill={primary}
            stroke={outline}
            strokeWidth="2.1"
          />
          <line x1="48" y1="27" x2="57" y2="27" stroke={accent} strokeWidth="3.2" strokeLinecap="round" />
          <rect x="24" y="29" width="12" height="4" rx="1.5" fill={accent} />
        </g>
      )}
      {slot === 'gadget' && (
        <g>
          <path
            d="M17 16 L32 10 L47 16 V34 C47 45 32 54 32 54 C32 54 17 45 17 34 Z"
            fill={primary}
            stroke={accent}
            strokeWidth="2.4"
          />
          <polygon points="32,21 39,31 32,42 25,31" fill={accent} />
        </g>
      )}
    </svg>
  );
};

function renderDiffStat(label: string, oldVal: number, newVal: number, suffix = '') {
  const diff = newVal - oldVal;
  if (oldVal === 0 && newVal === 0) return null;
  const diffColor =
    diff > 0 ? 'text-emerald-300' : diff < 0 ? 'text-rose-300' : 'text-slate-400';
  const diffText = diff > 0 ? `+${diff}` : `${diff}`;
  return (
    <div className="flex items-center justify-between text-xs py-1 border-b border-white/10 last:border-b-0">
      <span className="text-slate-300">{label}</span>
      <div className="font-mono flex items-center gap-2">
        <span className="text-slate-400">
          {oldVal}
          {suffix}
        </span>
        <ArrowRight className="w-3 h-3 text-slate-500" />
        <span className="text-white font-semibold">
          {newVal}
          {suffix}
        </span>
        <span className={`font-semibold min-w-[40px] text-right ${diffColor}`}>
          ({diffText})
        </span>
      </div>
    </div>
  );
}

export const RpgInventoryModal: React.FC<RpgInventoryModalProps> = ({
  rpg,
  onClose,
  onEquipItem,
  onUnequipSlot,
  onDeleteItem,
  onTransferItem,
}) => {
  const [activeTarget, setActiveTarget] = useState<RpgOwnerTarget>('player');
  const [selectedSlot, setSelectedSlot] = useState<RpgSlot | null>(null);
  const [bagCategory, setBagCategory] = useState<BagCategoryFilter>('all');
  const [filterBySelectedSlot, setFilterBySelectedSlot] = useState(false);
  const [comparePending, setComparePending] = useState<{
    item: RpgItem;
    targetSlot: RpgSlot;
  } | null>(null);

  const stats = activeTarget === 'player' ? rpg.playerStats : rpg.companionStats;
  const equipped = activeTarget === 'player' ? rpg.playerEquipped : rpg.companionEquipped;
  const rawActiveBag = activeTarget === 'player' ? rpg.playerInventory : rpg.companionInventory;
  const hasMythic = Object.values(equipped).some((it) => it?.rarity === 'mythic');
  const hpPercent = Math.round((rpg.hp / rpg.maxHp) * 100);

  // Equipped items must NEVER appear inside the backpack list
  const equippedUidSet = useMemo(() => {
    const set = new Set<string>();
    for (const it of Object.values(rpg.playerEquipped)) {
      if (it) set.add(it.uid);
    }
    for (const it of Object.values(rpg.companionEquipped)) {
      if (it) set.add(it.uid);
    }
    return set;
  }, [rpg.playerEquipped, rpg.companionEquipped]);

  const activeBag = useMemo(
    () => rawActiveBag.filter((it) => !equippedUidSet.has(it.uid)),
    [rawActiveBag, equippedUidSet],
  );

  const effectiveSelectedSlot: RpgSlot | null =
    activeTarget === 'player' && selectedSlot === 'earrings' ? null : selectedSlot;
  const inspectedItem = effectiveSelectedSlot ? equipped[effectiveSelectedSlot] : null;

  const filteredBag = useMemo(() => {
    return activeBag.filter((item) => {
      if (filterBySelectedSlot && effectiveSelectedSlot) {
        if (effectiveSelectedSlot === 'ring1' || effectiveSelectedSlot === 'ring2') {
          if (item.slot !== 'ring1' && item.slot !== 'ring2') return false;
        } else if (item.slot !== effectiveSelectedSlot) {
          return false;
        }
      }
      if (bagCategory === 'weapon') return item.slot === 'weapon';
      if (bagCategory === 'armor') return ARMOR_SLOTS.has(item.slot);
      if (bagCategory === 'jewelry') return JEWELRY_SLOTS.has(item.slot);
      return true;
    });
  }, [activeBag, bagCategory, effectiveSelectedSlot, filterBySelectedSlot]);

  const handleRequestEquip = (item: RpgItem) => {
    let targetSlot: RpgSlot = item.slot;
    if (targetSlot === 'ring1' || targetSlot === 'ring2') {
      if (!equipped.ring1) {
        targetSlot = 'ring1';
      } else if (!equipped.ring2) {
        targetSlot = 'ring2';
      }
    }
    const existing = equipped[targetSlot];
    if (existing) {
      setComparePending({ item, targetSlot });
      return;
    }
    onEquipItem(item.uid, activeTarget, targetSlot);
  };

  const renderPaperSlot = (
    slot: RpgSlot,
    sizeCls: string,
    compact = false,
  ) => {
    const item = equipped[slot];
    const isSelected = effectiveSelectedSlot === slot;
    return (
      <button
        key={slot}
        type="button"
        onClick={() => {
          setSelectedSlot((prev) => {
            const next = prev === slot ? null : slot;
            if (next === null) setFilterBySelectedSlot(false);
            return next;
          });
        }}
        title={`${RPG_SLOT_LABELS[slot]}${item ? `: ${item.name}` : ' (пусто)'}`}
        className={`relative rounded-xl border-2 transition-all flex flex-col items-center justify-center p-1 overflow-hidden ${sizeCls} ${slotFrameClasses(
          item,
          isSelected,
        )}`}
      >
        <SlotItemArt
          slot={slot}
          item={item}
          className={compact ? 'w-7 h-7 sm:w-8 sm:h-8' : 'w-9 h-9 sm:w-11 sm:h-11'}
        />
        <span
          className={`mt-0.5 leading-none font-semibold truncate max-w-full px-1 ${
            compact ? 'text-[8px] sm:text-[9px]' : 'text-[9px] sm:text-[10px]'
          } ${item ? 'text-amber-100' : 'text-[#c9ab80]/70'}`}
        >
          {RPG_SLOT_LABELS[slot]}
        </span>
        {item?.isUnique && (
          <span
            className="absolute top-1 right-1 w-2 h-2 rounded-full bg-amber-300 shadow-[0_0_6px_rgba(252,211,77,0.9)]"
            aria-hidden="true"
          />
        )}
      </button>
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 pointer-events-auto bg-black/84 flex items-center justify-center p-2.5 sm:p-5"
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div className="relative w-[min(860px,97vw)] max-h-[91dvh] overflow-y-auto rounded-3xl bg-[#110d09]/98 border border-amber-700/45 shadow-[0_24px_80px_rgba(0,0,0,0.85)] p-3.5 sm:p-5 flex flex-col gap-3.5 text-amber-50">
        {/* Header */}
        <div className="shrink-0 flex items-center justify-between gap-3 pb-2.5 border-b border-amber-800/35">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-2xl bg-amber-600/20 border border-amber-500/45 flex items-center justify-center text-amber-300 shrink-0">
              <Shield className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-base sm:text-lg font-semibold text-amber-100 truncate">
                Снаряжение и Инвентарь
              </h2>
              <p className="text-[11px] text-amber-200/65 truncate">
                Нажмите на слот для просмотра карты предмета · экипированные вещи не занимают рюкзак
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть инвентарь"
            className="w-10 h-10 rounded-xl bg-amber-950/50 hover:bg-amber-900/60 border border-amber-700/40 text-amber-200 hover:text-white flex items-center justify-center transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Target Switcher */}
        <div className="shrink-0 grid grid-cols-2 gap-2 p-1 rounded-2xl bg-[#1a130c] border border-amber-800/40">
          <button
            type="button"
            onClick={() => {
              setActiveTarget('player');
              setSelectedSlot(null);
              setFilterBySelectedSlot(false);
              setComparePending(null);
            }}
            className={`min-h-[40px] px-3 rounded-xl text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 transition-all ${
              activeTarget === 'player'
                ? 'bg-gradient-to-b from-amber-700/45 to-amber-900/50 border border-amber-400/60 text-amber-50 shadow'
                : 'text-amber-200/70 hover:text-amber-50'
            }`}
          >
            <User className="w-4 h-4 text-amber-300" />
            <span>Игрок ({rpg.playerInventory.filter((i) => !equippedUidSet.has(i.uid)).length})</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTarget('companion');
              setSelectedSlot(null);
              setFilterBySelectedSlot(false);
              setComparePending(null);
            }}
            className={`min-h-[40px] px-3 rounded-xl text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 transition-all ${
              activeTarget === 'companion'
                ? 'bg-gradient-to-b from-rose-700/40 to-amber-900/45 border border-rose-400/55 text-rose-50 shadow'
                : 'text-amber-200/70 hover:text-amber-50'
            }`}
          >
            <Users className="w-4 h-4 text-rose-300" />
            <span>Спутница ({rpg.companionInventory.filter((i) => !equippedUidSet.has(i.uid)).length})</span>
          </button>
        </div>

        {/* Aged Parchment Paper-Doll Board */}
        <div
          className={`shrink-0 relative rounded-2xl border-2 p-3 sm:p-4 overflow-hidden select-none ${
            hasMythic
              ? 'border-orange-400/80 shadow-[0_0_26px_rgba(249,115,22,0.35)]'
              : 'border-[#7c5c36]'
          }`}
          style={{
            background:
              'radial-gradient(circle at 50% 44%, #cbb082 0%, #b08d58 55%, #7a582f 100%)',
          }}
        >
          <div
            className="pointer-events-none absolute inset-0 opacity-45"
            style={{
              background:
                'radial-gradient(circle at center, transparent 48%, rgba(28,18,9,0.72) 100%)',
            }}
          />

          <svg
            viewBox="0 0 260 360"
            className="pointer-events-none absolute inset-0 w-full h-full opacity-35"
            preserveAspectRatio="xMidYMid meet"
          >
            {activeTarget === 'companion' ? (
              <>
                <circle cx="130" cy="46" r="20" fill="#46311d" />
                <path d="M112 36 Q104 68 98 112 Q110 88 122 70 Z" fill="#46311d" />
                <path d="M148 36 Q156 68 162 112 Q150 88 138 70 Z" fill="#46311d" />
                <rect x="122" y="64" width="16" height="16" fill="#46311d" />
                <path d="M84 88 Q130 76 176 88 Q182 116 158 148 Q152 168 176 202 Q130 214 84 202 Q108 168 102 148 Q78 116 84 88 Z" fill="#46311d" />
                <path d="M84 90 L58 158 L54 242 L70 245 L75 166 L94 118 Z" fill="#46311d" />
                <path d="M176 90 L202 158 L206 242 L190 245 L185 166 L166 118 Z" fill="#46311d" />
                <path d="M86 202 L126 206 L121 334 L94 334 Z" fill="#46311d" />
                <path d="M134 206 L174 202 L166 334 L139 334 Z" fill="#46311d" />
              </>
            ) : (
              <>
                <circle cx="130" cy="46" r="22" fill="#46311d" />
                <rect x="120" y="64" width="20" height="16" fill="#46311d" />
                <path d="M72 86 Q130 72 188 86 L194 128 L170 198 L90 198 L66 128 Z" fill="#46311d" />
                <path d="M72 90 L42 158 L40 245 L62 248 L66 168 L84 122 Z" fill="#46311d" />
                <path d="M188 90 L218 158 L220 245 L198 248 L194 168 L176 122 Z" fill="#46311d" />
                <path d="M90 198 L126 198 L122 332 L84 332 Z" fill="#46311d" />
                <path d="M134 198 L170 198 L176 332 L138 332 Z" fill="#46311d" />
              </>
            )}
          </svg>

          <div className="relative z-10 flex items-center justify-between mb-2">
            <span className="px-2 py-0.5 rounded bg-[#23170d]/85 border border-[#8b683e]/80 text-[10px] font-semibold tracking-wide text-amber-100">
              {activeTarget === 'player'
                ? 'Игрок · 13 слотов'
                : !equipped.torso && !equipped.legs
                  ? 'Спутница · В купальнике'
                  : 'Спутница · 14 слотов'}
            </span>
            {hasMythic && (
              <span className="px-2 py-0.5 rounded bg-orange-900/90 border border-orange-400 text-[10px] font-semibold text-orange-100">
                Оранжевая аура
              </span>
            )}
          </div>

          <div className="relative z-10 grid grid-cols-[1fr_1.15fr_1fr] gap-2 items-center justify-items-center">
            <div className="w-full flex justify-center">
              {renderPaperSlot('shoulders', 'w-full max-w-[92px] h-[66px] sm:h-[72px]')}
            </div>
            <div className="w-full flex justify-center">
              {renderPaperSlot('head', 'w-full max-w-[92px] h-[70px] sm:h-[76px]')}
            </div>
            <div className="w-full flex items-center justify-center gap-1.5">
              {renderPaperSlot(
                'amulet',
                activeTarget === 'companion'
                  ? 'w-1/2 max-w-[54px] h-[64px] sm:h-[70px]'
                  : 'w-full max-w-[78px] h-[64px] sm:h-[70px]',
                activeTarget === 'companion',
              )}
              {activeTarget === 'companion' &&
                renderPaperSlot('earrings', 'w-1/2 max-w-[54px] h-[64px] sm:h-[70px]', true)}
            </div>

            <div className="w-full flex justify-center">
              {renderPaperSlot('gloves', 'w-full max-w-[84px] h-[84px] sm:h-[92px]')}
            </div>
            <div className="w-full flex justify-center">
              {renderPaperSlot('torso', 'w-full max-w-[104px] h-[90px] sm:h-[100px]')}
            </div>
            <div className="w-full flex justify-center">
              {renderPaperSlot('bracers', 'w-full max-w-[84px] h-[84px] sm:h-[92px]')}
            </div>

            <div className="w-full flex justify-center">
              {renderPaperSlot('ring1', 'w-[64px] sm:w-[70px] h-[52px] sm:h-[56px]', true)}
            </div>
            <div className="w-full flex justify-center">
              {renderPaperSlot('belt', 'w-full max-w-[104px] h-[46px] sm:h-[50px]', true)}
            </div>
            <div className="w-full flex justify-center">
              {renderPaperSlot('ring2', 'w-[64px] sm:w-[70px] h-[52px] sm:h-[56px]', true)}
            </div>

            <div className="w-full flex justify-center">
              {renderPaperSlot('weapon', 'w-full max-w-[88px] h-[90px] sm:h-[98px]')}
            </div>
            <div className="w-full flex justify-center">
              {renderPaperSlot('legs', 'w-full max-w-[96px] h-[80px] sm:h-[86px]')}
            </div>
            <div className="w-full flex justify-center">
              {renderPaperSlot('gadget', 'w-full max-w-[88px] h-[90px] sm:h-[98px]')}
            </div>

            <div />
            <div className="w-full flex justify-center">
              {renderPaperSlot('boots', 'w-full max-w-[96px] h-[68px] sm:h-[74px]')}
            </div>
            <div />
          </div>
        </div>

        {/* Compact Stats Bar */}
        <div className="shrink-0 rounded-2xl bg-[#19120b] border border-amber-800/45 p-3 flex flex-col gap-2">
          <div className="flex items-center justify-between text-xs">
            <span className="text-amber-100/85 flex items-center gap-1.5 font-medium">
              <Heart className="w-4 h-4 text-rose-400 fill-rose-500" />
              <span>Здоровье отряда</span>
            </span>
            <span className="font-mono font-semibold text-rose-200">
              {Math.round(rpg.hp)} / {rpg.maxHp} ({hpPercent}%)
            </span>
          </div>
          <div className="w-full h-2 rounded-full bg-black/60 border border-white/10 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-rose-600 to-rose-400 transition-all"
              style={{ width: `${hpPercent}%` }}
            />
          </div>
          <div className="grid grid-cols-3 gap-2 text-[11px]">
            <div className="px-2.5 py-1.5 rounded-xl bg-black/40 border border-amber-800/35 flex items-center justify-between">
              <span className="text-amber-200/60">Броня</span>
              <span className="font-mono font-semibold text-cyan-300">{stats.armorPct}%</span>
            </div>
            <div className="px-2.5 py-1.5 rounded-xl bg-black/40 border border-amber-800/35 flex items-center justify-between">
              <span className="text-amber-200/60">Урон</span>
              <span className="font-mono font-semibold text-amber-300">{stats.attackDmg}</span>
            </div>
            <div className="px-2.5 py-1.5 rounded-xl bg-black/40 border border-amber-800/35 flex items-center justify-between">
              <span className="text-amber-200/60">Лечение</span>
              <span className="font-mono font-semibold text-emerald-300">+{stats.healPower}</span>
            </div>
          </div>
        </div>

        {/* Selected Slot Item Card — ONLY shown below paper-doll when the user taps a slot */}
        {effectiveSelectedSlot ? (
          <div
            className={`shrink-0 rounded-2xl border p-3.5 flex flex-col gap-2.5 ${
              inspectedItem
                ? `${RPG_RARITY_META[inspectedItem.rarity].bgCls} ${
                    RPG_RARITY_META[inspectedItem.rarity].borderCls
                  }`
                : 'bg-[#19120b] border-amber-500/45'
            }`}
          >
            <div className="flex items-start justify-between gap-2.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-12 h-12 rounded-xl bg-black/45 border border-amber-700/40 flex items-center justify-center shrink-0">
                  <SlotItemArt slot={effectiveSelectedSlot} item={inspectedItem} className="w-10 h-10" />
                </div>
                <div className="min-w-0">
                  <span className="text-[10px] uppercase tracking-wider text-amber-300/80 font-semibold block">
                    Карта предмета · {RPG_SLOT_LABELS[effectiveSelectedSlot]}
                  </span>
                  <h3 className="text-sm font-semibold text-white truncate">
                    {inspectedItem ? inspectedItem.name : 'Пустой слот'}
                  </h3>
                  {inspectedItem && (
                    <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                      <span
                        className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border ${
                          RPG_RARITY_META[inspectedItem.rarity].borderCls
                        } ${RPG_RARITY_META[inspectedItem.rarity].textCls}`}
                      >
                        {RPG_RARITY_META[inspectedItem.rarity].label}
                      </span>
                      {inspectedItem.isUnique && (
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded border border-amber-300/70 bg-amber-500/20 text-amber-200">
                          Уникальный
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {inspectedItem && (
                  <button
                    type="button"
                    onClick={() => onUnequipSlot(activeTarget, effectiveSelectedSlot)}
                    className="px-3 py-1.5 rounded-xl bg-black/45 hover:bg-black/65 border border-white/15 text-xs font-medium text-amber-100 transition-colors"
                  >
                    Снять
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setSelectedSlot(null);
                    setFilterBySelectedSlot(false);
                  }}
                  aria-label="Скрыть карту предмета"
                  className="w-8 h-8 rounded-xl bg-black/35 hover:bg-black/60 border border-white/15 text-amber-200/80 hover:text-white flex items-center justify-center"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {inspectedItem ? (
              <>
                <p className="text-xs text-slate-200 leading-relaxed">{inspectedItem.desc}</p>
                {effectLabel(inspectedItem) && (
                  <div className="text-[11px] font-medium text-orange-300 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 shrink-0" />
                    <span>{effectLabel(inspectedItem)}</span>
                  </div>
                )}
                <div className="flex flex-wrap gap-2.5 pt-1.5 border-t border-white/10 text-[11px] font-mono">
                  {inspectedItem.hpBonus > 0 && (
                    <span className="text-rose-300">+{inspectedItem.hpBonus} HP</span>
                  )}
                  {inspectedItem.armorBonus > 0 && (
                    <span className="text-cyan-300">+{inspectedItem.armorBonus} Броня</span>
                  )}
                  {inspectedItem.damageBonus > 0 && (
                    <span className="text-amber-300">+{inspectedItem.damageBonus} Урон</span>
                  )}
                  {(inspectedItem.healBonus ?? 0) > 0 && (
                    <span className="text-emerald-300">+{inspectedItem.healBonus} Лечение</span>
                  )}
                </div>
              </>
            ) : (
              <p className="text-xs text-amber-200/65">
                Слот «{RPG_SLOT_LABELS[effectiveSelectedSlot]}» пуст. Нажмите ниже, чтобы отфильтровать вещи из рюкзака для этого слота.
              </p>
            )}

            <button
              type="button"
              onClick={() => setFilterBySelectedSlot((prev) => !prev)}
              className={`w-full min-h-[36px] px-3 rounded-xl border text-xs font-medium flex items-center justify-center gap-1.5 transition-colors ${
                filterBySelectedSlot
                  ? 'bg-amber-500/25 border-amber-400/65 text-amber-100'
                  : 'bg-black/35 hover:bg-black/50 border-white/15 text-amber-200/85'
              }`}
            >
              <Filter className="w-3.5 h-3.5" />
              <span>
                {filterBySelectedSlot
                  ? `Сбросить фильтр (${RPG_SLOT_LABELS[effectiveSelectedSlot]})`
                  : `Показать вещи для слота «${RPG_SLOT_LABELS[effectiveSelectedSlot]}»`}
              </span>
            </button>
          </div>
        ) : (
          <div className="shrink-0 rounded-xl bg-[#19120b]/80 border border-amber-900/40 px-3 py-2 text-center text-[11px] text-amber-200/65">
            Нажмите пальцем на любой слот на персонаже выше, чтобы открыть карту надетого предмета
          </div>
        )}

        {/* Bag Section with Category Filters */}
        <div className="shrink-0 flex flex-col gap-2.5 pt-3 border-t border-amber-800/35">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs sm:text-sm font-semibold text-amber-100 flex items-center gap-1.5">
              <Package className="w-4 h-4 text-amber-300" />
              <span>
                {activeTarget === 'player' ? 'Ваш рюкзак' : 'Сумка спутницы'} ({filteredBag.length} / {activeBag.length})
              </span>
            </h3>

            <div className="flex items-center gap-1 flex-wrap">
              {BAG_CATEGORY_TABS.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setBagCategory(tab.id)}
                  className={`px-2.5 py-1 rounded-xl text-[11px] font-medium border transition-colors ${
                    bagCategory === tab.id
                      ? 'bg-amber-600/30 border-amber-400/70 text-amber-50'
                      : 'bg-black/35 border-amber-900/45 text-amber-200/70 hover:text-amber-50'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {filteredBag.length === 0 ? (
            <div className="rounded-2xl bg-[#19120b] border border-amber-800/35 p-5 text-center text-xs text-amber-200/65">
              {activeBag.length === 0
                ? 'В этой сумке пока пусто. Побеждайте боссов, монстров планеты или выполняйте особые квесты!'
                : 'Нет вещей под выбранный фильтр. Нажмите «Все» или сбросьте фильтр слота.'}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[260px] overflow-y-auto pr-1">
              {filteredBag.map((item) => {
                const rarityMeta = RPG_RARITY_META[item.rarity];
                const fxText = effectLabel(item);
                const otherTarget: RpgOwnerTarget = activeTarget === 'player' ? 'companion' : 'player';
                const canWearHere = canEquipOnTarget(item, activeTarget);
                const transferable = isSharedWearable(item) || canEquipOnTarget(item, otherTarget);
                return (
                  <div
                    key={item.uid}
                    className={`rounded-2xl border p-3 flex flex-col justify-between gap-2 ${rarityMeta.bgCls} ${rarityMeta.borderCls}`}
                  >
                    <div className="flex items-start gap-2.5">
                      <div className="w-10 h-10 rounded-xl bg-black/45 border border-white/10 flex items-center justify-center shrink-0">
                        <SlotItemArt slot={item.slot} item={item} className="w-8 h-8" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-xs font-semibold text-white truncate">{item.name}</span>
                          {item.isUnique && (
                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded border border-amber-300/70 bg-amber-500/20 text-amber-200 shrink-0">
                              Уник
                            </span>
                          )}
                          <span
                            className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border ${rarityMeta.borderCls} ${rarityMeta.textCls} shrink-0`}
                          >
                            {rarityMeta.label}
                          </span>
                        </div>
                        <span className="text-[10px] text-amber-200/70 block">
                          {RPG_SLOT_LABELS[item.slot]}
                        </span>
                        <p className="text-[11px] text-slate-200/85 mt-0.5 line-clamp-2">{item.desc}</p>
                        {fxText && (
                          <div className="text-[10px] font-medium text-orange-300 mt-1 flex items-center gap-1">
                            <Sparkles className="w-3 h-3 shrink-0" />
                            <span>{fxText}</span>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/10">
                      <div className="text-[10px] font-mono text-slate-200 flex flex-wrap gap-x-2">
                        {item.hpBonus > 0 && <span className="text-rose-300">+{item.hpBonus} HP</span>}
                        {item.armorBonus > 0 && <span className="text-cyan-300">+{item.armorBonus} Бр</span>}
                        {item.damageBonus > 0 && <span className="text-amber-300">+{item.damageBonus} Ур</span>}
                        {(item.healBonus ?? 0) > 0 && <span className="text-emerald-300">+{item.healBonus} Леч</span>}
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {canWearHere ? (
                          <button
                            type="button"
                            onClick={() => handleRequestEquip(item)}
                            className={`px-2.5 py-1 rounded-xl text-[11px] font-semibold transition-all inline-flex items-center gap-1 ${
                              item.rarity === 'mythic'
                                ? 'bg-orange-500/35 hover:bg-orange-500/45 border border-orange-400/70 text-orange-50'
                                : activeTarget === 'player'
                                  ? 'bg-amber-600/35 hover:bg-amber-600/45 border border-amber-400/60 text-amber-50'
                                  : 'bg-rose-500/35 hover:bg-rose-500/45 border border-rose-400/55 text-rose-50'
                            }`}
                          >
                            {item.slot === 'weapon' && <Sword className="w-3 h-3" />}
                            <span>Надеть</span>
                          </button>
                        ) : (
                          <span className="px-2 py-1 rounded-xl bg-black/35 border border-white/10 text-[10px] text-slate-400">
                            {otherTarget === 'companion' ? 'Только ей' : 'Только вам'}
                          </span>
                        )}

                        {transferable && (
                          <button
                            type="button"
                            onClick={() => onTransferItem(item.uid, otherTarget)}
                            title={otherTarget === 'companion' ? 'Передать спутнице' : 'Передать себе'}
                            className="px-2 py-1 rounded-xl bg-black/35 hover:bg-white/15 border border-white/15 text-[10px] font-medium text-slate-200 inline-flex items-center gap-1 transition-colors"
                          >
                            <ArrowLeftRight className="w-3 h-3 text-cyan-300" />
                            <span>{otherTarget === 'companion' ? 'Ей' : 'Себе'}</span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => onDeleteItem(item.uid)}
                          className="w-8 h-8 rounded-xl bg-black/35 hover:bg-rose-500/25 border border-white/10 text-slate-400 hover:text-rose-200 flex items-center justify-center transition-colors"
                          aria-label="Удалить вещь"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Comparison & Replacement Confirmation Modal */}
        {comparePending && (
          <div
            className="fixed inset-0 z-[60] bg-black/82 flex items-center justify-center p-3"
            onPointerDown={(e) => e.stopPropagation()}
          >
            {(() => {
              const { item: newItem, targetSlot } = comparePending;
              const currentItem = equipped[targetSlot];
              const isRing = newItem.slot === 'ring1' || newItem.slot === 'ring2';
              const newRarity = RPG_RARITY_META[newItem.rarity];
              const curRarity = currentItem ? RPG_RARITY_META[currentItem.rarity] : null;
              return (
                <div className="w-[min(560px,95vw)] max-h-[88dvh] overflow-y-auto rounded-3xl bg-[#16100a]/98 border-2 border-amber-500/60 shadow-2xl p-4 sm:p-5 flex flex-col gap-3.5">
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-amber-800/40">
                    <div>
                      <h3 className="font-display text-sm sm:text-base font-semibold text-amber-100">
                        Сравнение снаряжения · {RPG_SLOT_LABELS[targetSlot]}
                      </h3>
                      <p className="text-[11px] text-amber-200/70">
                        Слот уже занят. Подтвердить замену на новую вещь?
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setComparePending(null)}
                      aria-label="Закрыть сравнение"
                      className="w-9 h-9 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 flex items-center justify-center shrink-0"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {isRing && (
                    <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-black/45 border border-white/10">
                      {(['ring1', 'ring2'] as const).map((rSlot) => (
                        <button
                          key={rSlot}
                          type="button"
                          onClick={() => setComparePending({ item: newItem, targetSlot: rSlot })}
                          className={`py-1.5 px-2 rounded-lg text-xs font-semibold transition-colors ${
                            targetSlot === rSlot
                              ? 'bg-amber-500/30 border border-amber-400/65 text-amber-50'
                              : 'text-slate-300 hover:text-white'
                          }`}
                        >
                          Заменить: {RPG_SLOT_LABELS[rSlot]}
                        </button>
                      ))}
                    </div>
                  )}

                  {/* Side-by-Side Item Cards */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {/* Currently Equipped */}
                    <div
                      className={`rounded-2xl border p-3 flex flex-col gap-2 ${
                        currentItem && curRarity
                          ? `${curRarity.bgCls} ${curRarity.borderCls}`
                          : 'bg-black/40 border-white/10'
                      }`}
                    >
                      <span className="text-[10px] uppercase tracking-wider font-semibold text-slate-300">
                        Сейчас надето
                      </span>
                      {currentItem && curRarity ? (
                        <>
                          <div className="flex items-center gap-2.5">
                            <div className="w-10 h-10 rounded-xl bg-black/45 border border-white/10 flex items-center justify-center shrink-0">
                              <SlotItemArt slot={targetSlot} item={currentItem} className="w-8 h-8" />
                            </div>
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-white truncate">
                                {currentItem.name}
                              </div>
                              <span className={`text-[10px] font-semibold ${curRarity.textCls}`}>
                                {curRarity.label}
                              </span>
                            </div>
                          </div>
                          <p className="text-[11px] text-slate-300 leading-snug">{currentItem.desc}</p>
                        </>
                      ) : (
                        <span className="text-xs text-slate-400">Пустой слот</span>
                      )}
                    </div>

                    {/* New Item */}
                    <div className={`rounded-2xl border p-3 flex flex-col gap-2 ${newRarity.bgCls} ${newRarity.borderCls}`}>
                      <span className="text-[10px] uppercase tracking-wider font-semibold text-emerald-300">
                        Новая вещь (из рюкзака)
                      </span>
                      <div className="flex items-center gap-2.5">
                        <div className="w-10 h-10 rounded-xl bg-black/45 border border-white/10 flex items-center justify-center shrink-0">
                          <SlotItemArt slot={targetSlot} item={newItem} className="w-8 h-8" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-white truncate">
                            {newItem.name}
                          </div>
                          <span className={`text-[10px] font-semibold ${newRarity.textCls}`}>
                            {newRarity.label}
                          </span>
                        </div>
                      </div>
                      <p className="text-[11px] text-slate-200 leading-snug">{newItem.desc}</p>
                    </div>
                  </div>

                  {/* Stat Comparison Table */}
                  {currentItem && (
                    <div className="rounded-2xl bg-black/50 border border-white/10 px-3.5 py-2.5 flex flex-col">
                      {renderDiffStat('Здоровье (HP)', currentItem.hpBonus, newItem.hpBonus)}
                      {renderDiffStat('Броня', currentItem.armorBonus, newItem.armorBonus, '%')}
                      {renderDiffStat('Урон', currentItem.damageBonus, newItem.damageBonus)}
                      {renderDiffStat('Лечение', currentItem.healBonus ?? 0, newItem.healBonus ?? 0)}
                    </div>
                  )}

                  {/* Confirm / Cancel Buttons */}
                  <div className="grid grid-cols-2 gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={() => setComparePending(null)}
                      className="min-h-[42px] px-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-xs sm:text-sm font-semibold text-slate-200 transition-colors"
                    >
                      Отмена
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onEquipItem(newItem.uid, activeTarget, targetSlot);
                        setComparePending(null);
                      }}
                      className="min-h-[42px] px-3 rounded-xl bg-emerald-500/35 hover:bg-emerald-500/45 border border-emerald-400/75 text-xs sm:text-sm font-semibold text-white inline-flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <Check className="w-4 h-4 text-emerald-200" />
                      <span>Подтвердить замену</span>
                    </button>
                  </div>
                </div>
              );
            })()}
          </div>
        )}
      </div>
    </div>
  );
};
