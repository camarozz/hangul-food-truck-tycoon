/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  formatKoreanTimeRust,
  formatKoreanTimeWithHintRust,
  toNativeKoreanRust,
  toSinoKoreanRust,
} from './lib/coreBridge';

export type ThemeColor = 'GREEN' | 'AMBER' | 'CYAN' | 'MONOCHROME' | 'CRIMSON' | 'NEON_PINK' | 'GOLD' | 'GLITCH';

export type GameState = 'BOOT' | 'MENU' | 'MAP' | 'SERVING' | 'KITCHEN' | 'RESEARCH' | 'CUSTOMIZE' | 'RESTOCK' | 'BAILOUT' | 'GAME_OVER' | 'CALENDAR' | 'ALBA';

export type LoanType = 'BANK' | 'SHARK';

export interface CalendarEvent {
  day: number;
  title: string;
  koTitle: string;
  description: string;
  type: 'WEATHER' | 'FESTIVAL' | 'RENT' | 'CUSTOM';
  impact: string;
  // === NEW: Flexible demand modifiers for future events ===
  demandModifiers?: Record<string, number>; // recipeId → multiplier (1.0 = normal)
}

export interface DayHistory {
  day: number;
  earnings: number;
  isAlba: boolean;
  clear: boolean;
}

/**
 * Shape of the JSON blob written to / read from localStorage.
 * All fields are optional — a save may be partial or from an older version.
 */
export interface SaveData {
  money?: number;
  reputation?: number;
  day?: number;
  gas?: number;
  dishesMastered?: number;
  permits?: string[];
  unlockedUpgrades?: string[];
  inventory?: {
    batches: InventoryBatch[];
    maxStorage: number;
    shelfLifeModifier: number;
  };
  truckConfig?: {
    adjective?: TruckAdjective;
    color?: TruckColor;
    signboard?: string;
    prop?: TruckProp;
    window?: TruckWindow;
    wheel?: TruckWheel;
    grill?: TruckGrill;
    underglow?: TruckUnderglow;
    hasDoubleTires?: boolean;
  };
  activeLoan?: Loan | null;
  loanStrike?: number;
  history?: DayHistory[];
  unlockedRecipes?: string[];
  activeMenu?: string[];
  /** Stored as a plain object; spread over default settings on load */
  gameSettings?: {
    romanization?: boolean;
    crtEffects?: boolean;
    phosphorFlash?: boolean;
    bgmVolume?: number;
    sfxVolume?: number;
    themeColor?: ThemeColor;
    isColorSettingUnlocked?: boolean;
    unlockedThemes?: ThemeColor[];
    autoSOV?: boolean;
  };
  stats?: {
    wrongParticles?: number;
    loanSharkPaid?: boolean;
    maxDailyProfit?: number;
    universityPerfectStreak?: number;
    lifetimeRevenue?: number;
    daysPlayed?: number;
  };
  hasSeenResearchTutorial?: boolean;
  hasSeenKitchenTutorial?: boolean;
  hasSeenMarketTutorial?: boolean;
  hasSeenShopTutorial?: boolean;
  lastUpdated?: string;
}

export interface UnlockNotification {
  milestone: string;
  reward: string;
  theme: ThemeColor;
}

export interface Loan {
  id: string;
  type: LoanType;
  principal: number;
  interestRate: number;
  totalDue: number;
  daysRemaining: number; // Native Korean
  isPaid: boolean;
}

export type PolitenessLevel = 'CASUAL' | 'POLITE' | 'FORMAL';

export interface Location {
  id: string;
  name: string;
  koName: string;
  icon?: string;
  description: string;
  demographic: string;
  politeness: PolitenessLevel;
  focus: string;
  trending: string[];
  incomeLevel: 'Low' | 'Medium' | 'High';
  orderComplexity: 'Simple' | 'Medium' | 'Complex';
  distanceKm: number;
  fuelCost: number;
  openTime: number; // Minutes from 00:00
  closeTime: number; // Minutes from 00:00
  rushHours: { start: number, end: number, label: string }[];
}

export interface Word {
  id: string;
  text: string;
  meaning: string;
  icon?: string;
  type: 'subject' | 'object' | 'verb' | 'particle' | 'location';
  politeness?: PolitenessLevel;
  ingredientId?: string;
}

export interface Customer {
  id: string;
  name: string;
  type: 'STUDENT' | 'STANDARD' | 'VIP';
  order: string;
  targetItems: OrderQueueItem[];
  count: number;
  picky: boolean;
  modifiers: string[];
  negatedModifiers: string[]; // e.g., "not spicy"
  rawOrder: string;
  politenessRequired: PolitenessLevel;
  ticketId: number;
}

/** A single item in the active order queue / Customer.targetItems */
export interface OrderQueueItem {
  type: string;          // recipe id: 'burger', 'fries', 'soda', etc.
  name: string;          // display name (Korean)
  icon: string;          // emoji icon
  visual: string;        // ascii visual e.g. [🍔]
  recipe: Record<string, number>; // ingredient id → quantity required
  completed: boolean;
  isCompleted: boolean;
  cookedResult: string | null;
  modifier: string;      // e.g. '양파 추가', '매운 소스 추가', ''
  instanceId: string;    // unique per item per spawn
  itemId?: string;       // legacy alias kept for backwards compatibility
}

/** Stats accumulated during a single serving shift */
export interface ShiftStats {
  served: number;
  perfect: number;
  trashed: number;
  moneyEarned: number;
  repEarned: number;
  tips: number;
}

/** A raw entry from the MARKET_CATALOG constant (no currentPrice yet) */
export interface MarketCatalogEntry {
  id: string;
  name: string;
  koName: string;
  unit: string;
  counter: string;
  basePrice: number;
  type: 'DRY' | 'FRESH';
  shelfLife: number;
}

/** A catalog entry with a runtime price applied */
export interface MarketItem extends MarketCatalogEntry {
  currentPrice: number;
}

export interface Upgrade {
  id: string;
  name: string;
  description: string;
  cost: number;
  durationDays: number; // Native Korean
  profitBoostPercent: number; // Sino-Korean
  unlocked: boolean;
  tier: 1 | 2 | 3;
  category: 'EQUIPMENT' | 'GEAR' | 'AUTOMATION' | 'PERMIT';
}

export const SINO_NUMBERS: Record<number, string> = {
  0: '영', 1: '일', 2: '이', 3: '삼', 4: '사', 5: '오', 6: '육', 7: '칠', 8: '팔', 9: '구', 10: '십',
  20: '이십', 30: '삼십', 40: '사십', 50: '오십', 100: '백', 1000: '천', 10000: '만', 100000: '십만', 1000000: '백만'
};

export const NATIVE_NUMBERS: Record<number, string> = {
  0: '영', 1: '하나', 2: '둘', 3: '셋', 4: '넷', 5: '다섯', 6: '여섯', 7: '일곱', 8: '여덟', 9: '아홉', 10: '열',
  20: '스물', 30: '서른', 40: '마흔', 50: '쉰', 60: '예순', 70: '일흔', 80: '여든', 90: '아흔', 100: '백'
};

export const COUNTERS: Record<string, string> = {
  items: '개',
  people: '명',
  hours: '시',
  minutes: '분',
  money: '원',
  days: '일',
  percent: '퍼센트',
  bottles: '병',
  meat: '근',
  liters: '리터'
};

export interface TruckAdjective {
  id: string;
  text: string;
  meaning: string;
  attraction: Record<string, number>; // Location ID -> Bonus
}

export interface TruckColor {
  id: string;
  text: string;
  meaning: string;
  hex: string;
}

export interface TruckProp {
  id: string;
  text: string;
  meaning: string;
  ascii: string;
}

export interface TruckWindow {
  id: string;
  text: string;
  meaning: string;
  ascii: string;
}

export interface TruckWheel {
  id: string;
  text: string;
  meaning: string;
  ascii: string;
}

export interface TruckGrill {
  id: string;
  text: string;
  meaning: string;
  ascii: string;
}

export interface TruckUnderglow {
  id: string;
  text: string;
  meaning: string;
  ascii: string;
  hex: string;
}

export interface TruckConfig {
  adjective: TruckAdjective;
  color: TruckColor;
  signboard: string;
  prop: TruckProp;
  wheel: TruckWheel;
  grill: TruckGrill;
  underglow: TruckUnderglow;
  window: TruckWindow;
  hasDoubleTires: boolean;
}

export interface InventoryBatch {
  id: string;
  quantity: number;
  daysLeft: number; // -1 for non-perishable
}

export interface Inventory {
  batches: InventoryBatch[];
  maxStorage: number;
  shelfLifeModifier: number; // Extra days from fridge
}

export interface Recipe {
  id: string;
  name: string;
  koName: string;
  icon?: string;
  description: string;
  ingredients: { id: string, koName: string, qwertyHint: string }[];
  methods: { id: string, koName: string, qwertyHint: string }[];
  complexity: number;
  unlocked: boolean;
  profitBonus: number;
}

export function toSinoKorean(num: number): string {
  return toSinoKoreanRust(num);
}

export function toNativeKorean(num: number): string {
  return toNativeKoreanRust(num);
}

export function formatKoreanTime(minutes: number): string {
  return formatKoreanTimeRust(minutes);
}

export function formatKoreanTimeWithHint(minutes: number): string {
  return formatKoreanTimeWithHintRust(minutes);
}
