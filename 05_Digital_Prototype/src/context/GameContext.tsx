/**
 * GameContext.tsx
 *
 * Thin React state mirror over the authoritative Rust Core (`kbite-core`).
 * Every rule mutation (economy, market, SOV cooking, shift completion, upgrades,
 * loans, spoilage, save persistence) executes inside Rust via `core.step(action)`.
 */

import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useRef,
  ReactNode,
} from 'react';

import {
  GameState,
  Upgrade,
  Location,
  Inventory,
  TruckConfig,
  Loan,
  DayHistory,
  CalendarEvent,
  UnlockNotification,
  Customer,
  OrderQueueItem,
  MarketItem,
  ThemeColor,
} from '../types';

import {
  DEFAULT_TRUCK_CONFIG,
  DEFAULT_INVENTORY,
} from '../constants';

import { useGameData } from './DataContext';
import { audio } from '../audioManager';
import type { CoreGameState, GameAction, StepOutcome } from '../lib/coreBridge';

// ─── Settings & Stats shapes ──────────────────────────────────────────────────
export interface GameSettings {
  romanization: boolean;
  crtEffects: boolean;
  phosphorFlash: boolean;
  bgmVolume: number;
  sfxVolume: number;
  themeColor: ThemeColor;
  isColorSettingUnlocked: boolean;
  unlockedThemes: ThemeColor[];
  autoSOV: boolean;
}

const DEFAULT_SETTINGS: GameSettings = {
  romanization: true,
  crtEffects: true,
  phosphorFlash: true,
  bgmVolume: 50,
  sfxVolume: 70,
  themeColor: 'GREEN',
  isColorSettingUnlocked: false,
  unlockedThemes: ['GREEN', 'AMBER', 'CYAN', 'MONOCHROME'],
  autoSOV: true,
};

export interface GameStats {
  wrongParticles: number;
  loanSharkPaid: boolean;
  maxDailyProfit: number;
  universityPerfectStreak: number;
  lifetimeRevenue: number;
  daysPlayed: number;
}

const DEFAULT_STATS: GameStats = {
  wrongParticles: 0,
  loanSharkPaid: false,
  maxDailyProfit: 0,
  universityPerfectStreak: 0,
  lifetimeRevenue: 0,
  daysPlayed: 0,
};

// ─── Context Type ─────────────────────────────────────────────────────────────
interface GameContextType {
  // Core action dispatcher
  dispatchAction: (action: GameAction) => Promise<StepOutcome | null>;
  importSaveData: (json: string) => Promise<void>;
  exportSaveData: () => Promise<string>;
  coreKind: 'tauri' | 'wasm' | null;

  // Game screen
  gameScreen: GameState;
  setGameScreen: (s: GameState) => void;

  // Economy
  money: number;
  setMoney: React.Dispatch<React.SetStateAction<number>>;
  reputation: number;
  setReputation: React.Dispatch<React.SetStateAction<number>>;
  day: number;
  gas: number;
  setGas: React.Dispatch<React.SetStateAction<number>>;

  // Inventory
  inventory: Inventory;
  setInventory: React.Dispatch<React.SetStateAction<Inventory>>;

  // Truck & Location
  truckConfig: TruckConfig;
  setTruckConfig: React.Dispatch<React.SetStateAction<TruckConfig>>;
  currentLocation: Location | null;
  setCurrentLocation: React.Dispatch<React.SetStateAction<Location | null>>;

  // Upgrades & Unlocks
  permits: string[];
  unlockedUpgrades: string[];
  hasFryer: boolean;
  hasBeverageStation: boolean;
  isExtendedBeltUnlocked: boolean;
  unlockedRecipes: string[];
  setUnlockedRecipes: React.Dispatch<React.SetStateAction<string[]>>;
  activeMenu: string[];
  setActiveMenu: React.Dispatch<React.SetStateAction<string[]>>;
  dishesMastered: number;

  // Settings
  gameSettings: GameSettings;
  setGameSettings: React.Dispatch<React.SetStateAction<GameSettings>>;

  // Loans
  activeLoan: Loan | null;
  loanStrike: number;

  // History / Events / Stats
  history: DayHistory[];
  events: CalendarEvent[];
  stats: GameStats;

  // Serving session (lifted for dev panel)
  customer: Customer | null;
  setCustomer: React.Dispatch<React.SetStateAction<Customer | null>>;
  orderQueue: OrderQueueItem[];
  setOrderQueue: React.Dispatch<React.SetStateAction<OrderQueueItem[]>>;
  servingPhase: 'GREETING' | 'QUEUE' | 'COOKING' | 'SERVE';
  setServingPhase: React.Dispatch<React.SetStateAction<'GREETING' | 'QUEUE' | 'COOKING' | 'SERVE'>>;
  activeQueueIndex: number | null;
  setActiveQueueIndex: React.Dispatch<React.SetStateAction<number | null>>;

  // Tutorial flags
  hasSeenResearchTutorial: boolean;
  setHasSeenResearchTutorial: (v: boolean) => void;
  hasSeenKitchenTutorial: boolean;
  setHasSeenKitchenTutorial: (v: boolean) => void;
  hasSeenMarketTutorial: boolean;
  setHasSeenMarketTutorial: (v: boolean) => void;
  hasSeenShopTutorial: boolean;
  setHasSeenShopTutorial: (v: boolean) => void;

  // Misc
  logs: string[];
  lastUnlock: UnlockNotification | null;
  marketCache: { day: number; catalog: MarketItem[] };
  setMarketCache: React.Dispatch<React.SetStateAction<{ day: number; catalog: MarketItem[] }>>;
  isSaving: boolean;
  isInitialized: boolean;

  // Actions & Handlers
  addLog: (message: string) => void;
  advanceDay: () => void;
  saveProgress: () => void;
  restartGame: () => void;
  spawnTestCustomer: (type: string) => void;
  handleServingComplete: (
    earned: number,
    repBonus: number,
    sessionStats?: { wrongParticles: number; perfectStreak: number }
  ) => void;
  handleResearchComplete: (upgrade: Upgrade) => void;
  handleUnlockRecipe: (recipeId: string) => void;
  handleCustomizeComplete: (newConfig: TruckConfig, cost: number) => void;
  handleBailoutAccept: () => void;
  handleAlbaComplete: (earned: number) => void;
  handleRestockComplete: (
    newMoney: number,
    newInventory: Inventory,
    newGas: number,
    repChange?: number
  ) => void;
  handleLocationSelect: (location: Location) => void;
}

const GameContext = createContext<GameContextType | null>(null);

const INITIAL_BOOT_LOGS = [
  '> SYSTEM INITIALIZED: Inherited Truck "K-BITE" detected.',
  '> STARTUP GRANT: 100,000₩ (십만 원) deposited by Small Business Bureau.',
  '> INVENTORY CHECK: Inherited stock found (12 Buns, 10 Beefs, 5 Cheese, 5 Onions).',
  '> MARKET ADVISORY: Premium Meats (Beef) restricted until Day 4 or 3-Star Rep.',
  '> LINGUISTICS: Particle Cogs [이/가] [을/를] unlocked.',
  '> TIPS: Native numbers are for items and hours. Sino are for money and minutes.',
];

const THEME_PALETTES: Record<ThemeColor, { hex: string; rgb: string; scanlineOpacity?: number }> = {
  GREEN: { hex: '#00ff41', rgb: '0, 255, 65' },
  AMBER: { hex: '#ffb000', rgb: '255, 176, 0' },
  CYAN: { hex: '#00ffff', rgb: '0, 255, 255' },
  MONOCHROME: { hex: '#ffffff', rgb: '255, 255, 255' },
  CRIMSON: { hex: '#FF0000', rgb: '255, 0, 0' },
  NEON_PINK: { hex: '#FF00FF', rgb: '255, 0, 255' },
  GOLD: { hex: '#FFD700', rgb: '255, 215, 0' },
  GLITCH: { hex: '#A9A9A9', rgb: '169, 169, 169', scanlineOpacity: 0.4 },
};

export function GameProvider({ children }: { children: ReactNode }) {
  const { data: gameData, core } = useGameData();

  // Authoritative state mirror (updated from Rust CoreGameState)
  const [gameScreen, setGameScreenLocal] = useState<GameState>('BOOT');
  const [money, setMoneyLocal] = useState(100000);
  const [reputation, setReputationLocal] = useState(0);
  const [day, setDayLocal] = useState(0);
  const [gas, setGasLocal] = useState(100);
  const [inventory, setInventoryLocal] = useState<Inventory>(DEFAULT_INVENTORY);
  const [truckConfig, setTruckConfigLocal] = useState<TruckConfig>(DEFAULT_TRUCK_CONFIG);
  const [currentLocation, setCurrentLocationLocal] = useState<Location | null>(null);
  const [permits, setPermitsLocal] = useState<string[]>([]);
  const [unlockedUpgrades, setUnlockedUpgradesLocal] = useState<string[]>([]);
  const [hasFryer, setHasFryerLocal] = useState(false);
  const [hasBeverageStation, setHasBeverageStationLocal] = useState(false);
  const [isExtendedBeltUnlocked, setIsExtendedBeltUnlockedLocal] = useState(false);
  const [unlockedRecipes, setUnlockedRecipesLocal] = useState<string[]>(['burger']);
  const [activeMenu, setActiveMenuLocal] = useState<string[]>(['burger']);
  const [dishesMastered, setDishesMasteredLocal] = useState(0);
  const [gameSettings, setGameSettingsLocal] = useState<GameSettings>(DEFAULT_SETTINGS);
  const [activeLoan, setActiveLoanLocal] = useState<Loan | null>(null);
  const [loanStrike, setLoanStrikeLocal] = useState(0);
  const [history, setHistoryLocal] = useState<DayHistory[]>([]);
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [stats, setStatsLocal] = useState<GameStats>(DEFAULT_STATS);
  const [marketCache, setMarketCacheLocal] = useState<{ day: number; catalog: MarketItem[] }>({
    day: -1,
    catalog: [],
  });

  // Tutorials
  const [hasSeenResearchTutorial, setHasSeenResearchLocal] = useState(false);
  const [hasSeenKitchenTutorial, setHasSeenKitchenLocal] = useState(false);
  const [hasSeenMarketTutorial, setHasSeenMarketLocal] = useState(false);
  const [hasSeenShopTutorial, setHasSeenShopLocal] = useState(false);

  // Serving session (lifted for dev panel access)
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [orderQueue, setOrderQueue] = useState<OrderQueueItem[]>([]);
  const [servingPhase, setServingPhase] = useState<'GREETING' | 'QUEUE' | 'COOKING' | 'SERVE'>('GREETING');
  const [activeQueueIndex, setActiveQueueIndex] = useState<number | null>(null);

  // Logs & status
  const [logs, setLogs] = useState<string[]>(INITIAL_BOOT_LOGS);
  const [lastUnlock, setLastUnlock] = useState<UnlockNotification | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isInitialized, setIsInitialized] = useState(false);

  // Refs for sequential Rust step execution
  const coreStateRef = useRef<CoreGameState | null>(null);
  const stepQueueRef = useRef<Promise<StepOutcome | null>>(Promise.resolve(null));

  const addLog = useCallback((message: string) => {
    const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    setLogs((prev) => [`[${time}] ${message}`, ...prev.slice(0, 19)]);
  }, []);

  const applyCoreState = useCallback((cs: CoreGameState, alwaysRestoreMenuScreen = false) => {
    coreStateRef.current = cs;
    if (alwaysRestoreMenuScreen) {
      setGameScreenLocal(cs.gameScreen === 'BOOT' ? 'BOOT' : cs.gameScreen);
    } else if (cs.gameScreen) {
      setGameScreenLocal(cs.gameScreen);
    }
    setMoneyLocal(cs.money);
    setReputationLocal(cs.reputation);
    setDayLocal(cs.day);
    setGasLocal(cs.gas);
    setDishesMasteredLocal(cs.dishesMastered);
    setPermitsLocal(cs.permits || []);
    setUnlockedUpgradesLocal(cs.unlockedUpgrades || []);
    setHasFryerLocal(Boolean(cs.hasFryer));
    setHasBeverageStationLocal(Boolean(cs.hasBeverageStation));
    setIsExtendedBeltUnlockedLocal(Boolean(cs.isExtendedBeltUnlocked));
    setInventoryLocal(cs.inventory as unknown as Inventory);
    setTruckConfigLocal(cs.truckConfig as unknown as TruckConfig);
    setCurrentLocationLocal((cs.currentLocation as unknown as Location) ?? null);
    setMarketCacheLocal({
      day: cs.marketCache?.day ?? -1,
      catalog: (cs.marketCache?.catalog as unknown as MarketItem[]) ?? [],
    });
    setActiveLoanLocal((cs.activeLoan as unknown as Loan) ?? null);
    setLoanStrikeLocal(cs.loanStrike ?? 0);
    setHistoryLocal((cs.history as unknown as DayHistory[]) ?? []);
    setUnlockedRecipesLocal(cs.unlockedRecipes || ['burger']);
    setActiveMenuLocal(cs.activeMenu || ['burger']);
    setGameSettingsLocal({ ...DEFAULT_SETTINGS, ...(cs.gameSettings as unknown as GameSettings) });
    setStatsLocal({ ...DEFAULT_STATS, ...(cs.stats as unknown as GameStats) });
    setHasSeenResearchLocal(Boolean(cs.hasSeenResearchTutorial));
    setHasSeenKitchenLocal(Boolean(cs.hasSeenKitchenTutorial));
    setHasSeenMarketLocal(Boolean(cs.hasSeenMarketTutorial));
    setHasSeenShopLocal(Boolean(cs.hasSeenShopTutorial));
  }, []);

  // Hydrate initial state from Rust backend (Tauri disk or WASM localStorage)
  useEffect(() => {
    if (!core) return;
    applyCoreState(core.initialState, true);
    // Keep BOOT screen on initial launch like the original web flow
    setGameScreenLocal('BOOT');
    addLog(`CORE ONLINE: ${core.kind.toUpperCase()} backend active (kbite-core v1.5.2).`);
    setIsInitialized(true);
  }, [core, applyCoreState, addLog]);

  useEffect(() => {
    if (gameData?.calendarEvents) {
      setEvents(gameData.calendarEvents);
    }
  }, [gameData]);

  // Theme CSS vars sync
  useEffect(() => {
    const palette = THEME_PALETTES[gameSettings.themeColor] || THEME_PALETTES.GREEN;
    if (palette) {
      document.documentElement.style.setProperty('--terminal-color', palette.hex);
      document.documentElement.style.setProperty('--terminal-color-rgb', palette.rgb);
      document.documentElement.style.setProperty(
        '--scanline-opacity',
        (palette.scanlineOpacity || 0.1).toString()
      );
    }
  }, [gameSettings.themeColor]);

  // Audio sync
  useEffect(() => {
    audio.setVolumes(gameSettings.sfxVolume, gameSettings.bgmVolume);
  }, [gameSettings.sfxVolume, gameSettings.bgmVolume]);

  useEffect(() => {
    if (gameScreen === 'MENU' || gameScreen === 'CUSTOMIZE' || gameScreen === 'RESEARCH')
      audio.playBGM('BGM_MAIN_MENU');
    else if (gameScreen === 'SERVING') audio.playBGM('BGM_SHIFT_NORMAL');
    else if (gameScreen === 'ALBA') audio.playBGM('BGM_ALBA_MINIGAME');
    else if (gameScreen === 'BOOT') audio.playBGM('BGM_BOOT');
    else audio.stopBGM();
  }, [gameScreen]);

  // Serialized Rust reducer dispatcher
  const dispatchAction = useCallback(
    (action: GameAction): Promise<StepOutcome | null> => {
      if (!core) return Promise.resolve(null);
      const nextPromise = stepQueueRef.current.then(async () => {
        setIsSaving(true);
        try {
          const outcome = await core.step(action);
          applyCoreState(outcome.state);
          if (outcome.screenOverride) {
            setGameScreenLocal(outcome.screenOverride);
          }
          if (outcome.logs && outcome.logs.length > 0) {
            outcome.logs.forEach((l) => addLog(l));
          }
          if (outcome.unlockedThemes && outcome.unlockedThemes.length > 0) {
            setLastUnlock(outcome.unlockedThemes[outcome.unlockedThemes.length - 1] ?? null);
          }
          return outcome;
        } catch (err) {
          console.error('[GameContext] Rust step error:', err);
          addLog(`ERROR: ${err instanceof Error ? err.message : String(err)}`);
          return null;
        } finally {
          setTimeout(() => setIsSaving(false), 300);
        }
      });
      stepQueueRef.current = nextPromise.catch(() => null);
      return nextPromise;
    },
    [core, applyCoreState, addLog]
  );

  // Market unlock log cue
  useEffect(() => {
    if (day === 4 || reputation === 60) {
      addLog('MARKET UPDATE: Wholesale Market now offering Premium Meats (Beef)!');
    }
  }, [day, reputation, addLog]);

  // ── Compatibility Setters forwarding through Rust Core ─────────────────────
  const setGameScreen = useCallback(
    (screen: GameState) => {
      setGameScreenLocal(screen);
      void dispatchAction({ type: 'setScreen', screen });
    },
    [dispatchAction]
  );

  const setMoney: React.Dispatch<React.SetStateAction<number>> = useCallback(
    (valOrFn) => {
      setMoneyLocal((prev) => {
        const next = typeof valOrFn === 'function' ? valOrFn(prev) : valOrFn;
        const delta = Math.round(next - prev);
        if (delta !== 0) {
          void dispatchAction({ type: 'devGrant', moneyDelta: delta, repDelta: 0 });
        }
        return next;
      });
    },
    [dispatchAction]
  );

  const setReputation: React.Dispatch<React.SetStateAction<number>> = useCallback(
    (valOrFn) => {
      setReputationLocal((prev) => {
        const next = typeof valOrFn === 'function' ? valOrFn(prev) : valOrFn;
        const delta = Math.round(next - prev);
        if (delta !== 0) {
          void dispatchAction({ type: 'devGrant', moneyDelta: 0, repDelta: delta });
        }
        return next;
      });
    },
    [dispatchAction]
  );

  const setGas: React.Dispatch<React.SetStateAction<number>> = useCallback((valOrFn) => {
    setGasLocal(valOrFn);
  }, []);

  const setInventory: React.Dispatch<React.SetStateAction<Inventory>> = useCallback((valOrFn) => {
    setInventoryLocal(valOrFn);
  }, []);

  const setTruckConfig: React.Dispatch<React.SetStateAction<TruckConfig>> = useCallback((valOrFn) => {
    setTruckConfigLocal(valOrFn);
  }, []);

  const setCurrentLocation: React.Dispatch<React.SetStateAction<Location | null>> = useCallback(
    (valOrFn) => {
      setCurrentLocationLocal((prev) => {
        const next = typeof valOrFn === 'function' ? valOrFn(prev) : valOrFn;
        void dispatchAction({
          type: 'setCurrentLocation',
          location: (next as unknown as CoreGameState['currentLocation']) ?? null,
        });
        return next;
      });
    },
    [dispatchAction]
  );

  const setUnlockedRecipes: React.Dispatch<React.SetStateAction<string[]>> = useCallback(
    (valOrFn) => {
      setUnlockedRecipesLocal((prev) => {
        const next = typeof valOrFn === 'function' ? valOrFn(prev) : valOrFn;
        void dispatchAction({ type: 'devSetRecipes', recipes: next });
        return next;
      });
    },
    [dispatchAction]
  );

  const setActiveMenu: React.Dispatch<React.SetStateAction<string[]>> = useCallback(
    (valOrFn) => {
      setActiveMenuLocal((prev) => {
        const next = typeof valOrFn === 'function' ? valOrFn(prev) : valOrFn;
        void dispatchAction({ type: 'setActiveMenu', menu: next });
        return next;
      });
    },
    [dispatchAction]
  );

  const setGameSettings: React.Dispatch<React.SetStateAction<GameSettings>> = useCallback(
    (valOrFn) => {
      setGameSettingsLocal((prev) => {
        const next = typeof valOrFn === 'function' ? valOrFn(prev) : valOrFn;
        void dispatchAction({
          type: 'updateSettings',
          settings: next as unknown as CoreGameState['gameSettings'],
        });
        return next;
      });
    },
    [dispatchAction]
  );

  const setHasSeenResearchTutorial = useCallback(
    (seen: boolean) => {
      setHasSeenResearchLocal(seen);
      void dispatchAction({ type: 'setTutorialFlag', flag: 'research', seen });
    },
    [dispatchAction]
  );

  const setHasSeenKitchenTutorial = useCallback(
    (seen: boolean) => {
      setHasSeenKitchenLocal(seen);
      void dispatchAction({ type: 'setTutorialFlag', flag: 'kitchen', seen });
    },
    [dispatchAction]
  );

  const setHasSeenMarketTutorial = useCallback(
    (seen: boolean) => {
      setHasSeenMarketLocal(seen);
      void dispatchAction({ type: 'setTutorialFlag', flag: 'market', seen });
    },
    [dispatchAction]
  );

  const setHasSeenShopTutorial = useCallback(
    (seen: boolean) => {
      setHasSeenShopLocal(seen);
      void dispatchAction({ type: 'setTutorialFlag', flag: 'shop', seen });
    },
    [dispatchAction]
  );

  // ── Business Handlers (delegated 100% to kbite-core) ──────────────────────

  const advanceDay = useCallback(() => {
    void dispatchAction({ type: 'advanceDay' });
  }, [dispatchAction]);

  const saveProgress = useCallback(() => {
    // Persistence is automatic & atomic on every Rust step()
  }, []);

  const handleServingComplete = useCallback(
    (
      totalEarned: number,
      totalRepBonus: number,
      sessionStats?: { wrongParticles: number; perfectStreak: number }
    ) => {
      void dispatchAction({
        type: 'completeShift',
        totalEarned: Math.round(totalEarned),
        totalRepBonus: Math.round(totalRepBonus),
        wrongParticles: sessionStats?.wrongParticles ?? 0,
        perfectStreak: sessionStats?.perfectStreak ?? 0,
        locationId: currentLocation?.id ?? null,
      });
    },
    [dispatchAction, currentLocation]
  );

  const handleUnlockRecipe = useCallback(
    (recipeId: string) => {
      void dispatchAction({ type: 'unlockRecipe', recipeId });
    },
    [dispatchAction]
  );

  const handleResearchComplete = useCallback(
    (upgrade: Upgrade) => {
      void dispatchAction({
        type: 'purchaseUpgrade',
        upgradeId: upgrade.id,
        name: upgrade.name,
        cost: upgrade.cost,
        tier: upgrade.tier,
      });
    },
    [dispatchAction]
  );

  const handleCustomizeComplete = useCallback(
    (newConfig: TruckConfig, cost: number) => {
      void dispatchAction({
        type: 'customizeTruck',
        config: newConfig as unknown as CoreGameState['truckConfig'],
        cost: Math.round(cost),
      });
    },
    [dispatchAction]
  );

  const handleBailoutAccept = useCallback(() => {
    void dispatchAction({ type: 'acceptBailout' });
  }, [dispatchAction]);

  const handleAlbaComplete = useCallback(
    (earned: number) => {
      void dispatchAction({ type: 'completeAlba', earned: Math.round(earned) });
    },
    [dispatchAction]
  );

  const handleRestockComplete = useCallback(
    (_newMoney: number, _newInventory: Inventory, _newGas: number, _repChange = 0) => {
      setGameScreen('MENU');
    },
    [setGameScreen]
  );

  const handleLocationSelect = useCallback(
    (location: Location) => {
      void dispatchAction({
        type: 'selectLocation',
        location: location as unknown as NonNullable<CoreGameState['currentLocation']>,
      });
    },
    [dispatchAction]
  );

  const spawnTestCustomer = useCallback(
    (type: string) => {
      const uniqueId = `dev-${Date.now()}-${Math.random().toString(36).slice(2)}`;
      const icon = type === 'fries' ? '🍟' : type === 'soda' ? '🥤' : type === 'juice' ? '🧃' : '🍔';
      const queueItem: OrderQueueItem = {
        type,
        name: type,
        icon,
        visual: `[${icon}]`,
        recipe: {},
        completed: false,
        isCompleted: false,
        cookedResult: null,
        modifier: '',
        instanceId: uniqueId,
      };
      const testCustomer: Customer = {
        id: uniqueId,
        name: 'Test Customer',
        type: 'STANDARD',
        order: type,
        targetItems: [queueItem],
        count: 1,
        picky: false,
        modifiers: type === 'spicy' ? ['매운 소스'] : type === 'onion' ? ['양파'] : [],
        negatedModifiers: [],
        rawOrder:
          type === 'burger'
            ? '버거 하나 주세요'
            : type === 'cheeseburger'
              ? '치즈버거 주세요'
              : type === 'fries'
                ? '감자튀김 주세요'
                : type === 'kimchiburger'
                  ? '김치버거 주세요'
                  : type === 'spicy'
                    ? '매운 소스 넣은 버거'
                    : '양파 넣은 버거',
        politenessRequired: 'POLITE',
        ticketId: 999,
      };
      setCustomer(testCustomer);
      setServingPhase('GREETING');
      setOrderQueue([queueItem]);
      setActiveQueueIndex(0);
      addLog(`DEV: Spawned test customer - ${type}`);
    },
    [addLog]
  );

  const restartGame = useCallback(async () => {
    setLogs([]);
    await dispatchAction({ type: 'restartGame' });
  }, [dispatchAction]);

  const importSaveData = useCallback(
    async (json: string) => {
      if (!core) return;
      const imported = await core.importSave(json);
      applyCoreState(imported, true);
      addLog('Save data imported via Rust Core.');
    },
    [core, applyCoreState, addLog]
  );

  const exportSaveData = useCallback(async () => {
    if (!core) {
      return JSON.stringify(coreStateRef.current ?? {}, null, 2);
    }
    return core.exportSave();
  }, [core]);

  const value: GameContextType = {
    dispatchAction,
    importSaveData,
    exportSaveData,
    coreKind: core?.kind ?? null,
    gameScreen,
    setGameScreen,
    money,
    setMoney,
    reputation,
    setReputation,
    day,
    gas,
    setGas,
    inventory,
    setInventory,
    truckConfig,
    setTruckConfig,
    currentLocation,
    setCurrentLocation,
    permits,
    unlockedUpgrades,
    hasFryer,
    hasBeverageStation,
    isExtendedBeltUnlocked,
    unlockedRecipes,
    setUnlockedRecipes,
    activeMenu,
    setActiveMenu,
    dishesMastered,
    gameSettings,
    setGameSettings,
    activeLoan,
    loanStrike,
    history,
    events,
    stats,
    customer,
    setCustomer,
    orderQueue,
    setOrderQueue,
    servingPhase,
    setServingPhase,
    activeQueueIndex,
    setActiveQueueIndex,
    hasSeenResearchTutorial,
    setHasSeenResearchTutorial,
    hasSeenKitchenTutorial,
    setHasSeenKitchenTutorial,
    hasSeenMarketTutorial,
    setHasSeenMarketTutorial,
    hasSeenShopTutorial,
    setHasSeenShopTutorial,
    logs,
    lastUnlock,
    marketCache,
    setMarketCache: setMarketCacheLocal,
    isSaving,
    isInitialized,
    addLog,
    advanceDay,
    saveProgress,
    restartGame,
    spawnTestCustomer,
    handleServingComplete,
    handleResearchComplete,
    handleUnlockRecipe,
    handleCustomizeComplete,
    handleBailoutAccept,
    handleAlbaComplete,
    handleRestockComplete,
    handleLocationSelect,
  };

  return <GameContext.Provider value={value}>{children}</GameContext.Provider>;
}

export function useGame(): GameContextType {
  const ctx = useContext(GameContext);
  if (!ctx) throw new Error('useGame() must be called inside <GameProvider>');
  return ctx;
}
