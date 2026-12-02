/**
 * coreBridge.ts — One API for the UI, Two Rust Backends (Tauri v2 Native + Browser WASM)
 *
 * - Both Tauri and Browser initialize the `kbite-core` WASM module for synchronous
 *   pure helpers (`toSinoKorean`, `toNativeKorean`, `formatKoreanTime`, `calculateUsedSlots`,
 *   `getStockCount`, `isStockDepleted`) so zero Korean/game logic is duplicated in TypeScript.
 * - State mutations go through a single reducer command (`cmd_step` in Tauri, `wasm_step` on Web).
 * - Desktop persists atomically to `%APPDATA%\com.kbite.tycoon\kbite_save_data.json`.
 * - Browser persists to `localStorage` (`kbite_save_data`).
 */

import initWasm, {
  wasm_calculate_used_slots,
  wasm_format_korean_time,
  wasm_format_korean_time_with_hint,
  wasm_get_data,
  wasm_get_state,
  wasm_get_stock_count,
  wasm_init_state,
  wasm_is_stock_depleted,
  wasm_load_data,
  wasm_parse_korean_quantity,
  wasm_step,
  wasm_to_native_korean,
  wasm_to_sino_korean,
} from '../wasm-pkg/kbite_core.js';

import type { CoreGameState } from '../bindings/CoreGameState';
import type { GameAction } from '../bindings/GameAction';
import type { GameData as RustGameData } from '../bindings/GameData';
import type { GrammarLessonCard } from '../bindings/GrammarLessonCard';
import type { SimulationReport } from '../bindings/SimulationReport';
import type { StepOutcome } from '../bindings/StepOutcome';
import type { Inventory, OrderQueueItem, Word } from '../types';

export type { CoreGameState, GameAction, GrammarLessonCard, RustGameData, SimulationReport, StepOutcome };

export const LOCAL_SAVE_KEY = 'kbite_save_data';

declare global {
  interface Window {
    __TAURI_INTERNALS__?: unknown;
  }
}

export function isTauriRuntime(): boolean {
  return typeof window !== 'undefined' && window.__TAURI_INTERNALS__ !== undefined;
}

let wasmReady = false;
let wasmInitPromise: Promise<void> | null = null;

async function ensureWasmReady(): Promise<void> {
  if (wasmReady) return;
  if (!wasmInitPromise) {
    wasmInitPromise = initWasm().then(() => {
      wasmReady = true;
    });
  }
  await wasmInitPromise;
}

// ─── Synchronous Rust-WASM Helpers (No Duplicated TS Logic) ──────────────────

export function toSinoKoreanRust(num: number): string {
  if (!wasmReady) return String(num);
  return wasm_to_sino_korean(num);
}

export function toNativeKoreanRust(num: number): string {
  if (!wasmReady) return String(num);
  return wasm_to_native_korean(Math.max(0, Math.floor(num)));
}

export function parseKoreanQuantityRust(qtyStr: string, useSino: boolean): number | null {
  if (!wasmReady) return null;
  const v = wasm_parse_korean_quantity(qtyStr, useSino);
  return v > 0 ? v : null;
}

export function formatKoreanTimeRust(minutes: number): string {
  if (!wasmReady) return `${minutes}`;
  return wasm_format_korean_time(Math.max(0, Math.floor(minutes)));
}

export function formatKoreanTimeWithHintRust(minutes: number): string {
  if (!wasmReady) return `${minutes}`;
  return wasm_format_korean_time_with_hint(Math.max(0, Math.floor(minutes)));
}

export function calculateUsedSlotsRust(inventory: Inventory): number {
  if (!wasmReady) return 0;
  return wasm_calculate_used_slots(JSON.stringify(inventory));
}

export function getStockCountRust(inventory: Inventory, word: Word | null): number {
  if (!word || !wasmReady) return 0;
  const count = wasm_get_stock_count(JSON.stringify(inventory), JSON.stringify(word));
  return count < 0 ? Infinity : count;
}

export function isStockDepletedRust(
  inventory: Inventory,
  item: OrderQueueItem,
  day: number,
  hasSeenShopTutorial: boolean
): boolean {
  if (!wasmReady || !item) return true;
  return wasm_is_stock_depleted(
    JSON.stringify(inventory),
    JSON.stringify(item),
    Math.max(0, Math.floor(day)),
    hasSeenShopTutorial
  );
}

export function retrieveGrammarCardSync(
  gameData: { grammarKnowledgeBase?: Record<string, GrammarLessonCard> } | null | undefined,
  code?: string | null
): GrammarLessonCard | null {
  if (!code || !gameData?.grammarKnowledgeBase) return null;
  return gameData.grammarKnowledgeBase[code] || null;
}

// ─── Unified Backend Interface (`tauri` | `wasm`) ────────────────────────────

export interface CoreBackend {
  kind: 'tauri' | 'wasm';
  initialData: RustGameData;
  initialState: CoreGameState;
  reloadData(): Promise<RustGameData>;
  step(action: GameAction): Promise<StepOutcome>;
  importSave(saveJson: string): Promise<CoreGameState>;
  exportSave(): Promise<string>;
  runSimulation?(runsPerArchetype: number, maxDays: number): Promise<SimulationReport[]>;
}

function readLocalStorageSave(): string | null {
  try {
    return localStorage.getItem(LOCAL_SAVE_KEY);
  } catch {
    return null;
  }
}

function writeLocalStorageSave(state: CoreGameState): void {
  try {
    localStorage.setItem(LOCAL_SAVE_KEY, JSON.stringify(state));
  } catch {
    /* ignore storage quota/private mode errors */
  }
}

async function tauriBackend(): Promise<CoreBackend> {
  await ensureWasmReady();
  const { invoke } = await import('@tauri-apps/api/core');

  const initialData = await invoke<RustGameData>('cmd_get_data');
  wasm_load_data(JSON.stringify(initialData));

  const legacySaveJson = readLocalStorageSave();
  const initialState = await invoke<CoreGameState>('cmd_init_state', {
    legacySaveJson,
  });
  writeLocalStorageSave(initialState);

  return {
    kind: 'tauri',
    initialData,
    initialState,
    reloadData: async () => {
      const fresh = await invoke<RustGameData>('cmd_reload_data');
      wasm_load_data(JSON.stringify(fresh));
      return fresh;
    },
    step: async (action) => {
      const outcome = await invoke<StepOutcome>('cmd_step', { action });
      writeLocalStorageSave(outcome.state);
      return outcome;
    },
    importSave: async (saveJson) => {
      const next = await invoke<CoreGameState>('cmd_import_save', { saveJson });
      writeLocalStorageSave(next);
      return next;
    },
    exportSave: () => invoke<string>('cmd_export_save'),
    runSimulation: (runsPerArchetype, maxDays) =>
      invoke<SimulationReport[]>('cmd_run_economy_simulation', {
        runsPerArchetype,
        maxDays,
      }),
  };
}

const DATA_URL = '/data/gamedata.json';

async function wasmBackend(): Promise<CoreBackend> {
  await ensureWasmReady();

  const loadDataFromFetch = async (): Promise<RustGameData> => {
    const resp = await fetch(`${DATA_URL}?t=${Date.now()}`);
    if (!resp.ok) {
      throw new Error(`Failed to fetch ${DATA_URL} (${resp.status})`);
    }
    const text = await resp.text();
    wasm_load_data(text);
    return JSON.parse(wasm_get_data()) as RustGameData;
  };

  const initialData = await loadDataFromFetch();
  const savedRaw = readLocalStorageSave();
  let initialState: CoreGameState;
  try {
    initialState = JSON.parse(wasm_init_state(savedRaw ?? undefined)) as CoreGameState;
  } catch {
    // If localStorage had corrupt JSON, start cleanly without crashing boot
    initialState = JSON.parse(wasm_init_state(undefined)) as CoreGameState;
  }
  writeLocalStorageSave(initialState);

  return {
    kind: 'wasm',
    initialData,
    initialState,
    reloadData: loadDataFromFetch,
    step: async (action) => {
      const outcome = JSON.parse(wasm_step(JSON.stringify(action))) as StepOutcome;
      writeLocalStorageSave(outcome.state);
      return outcome;
    },
    importSave: async (saveJson) => {
      const next = JSON.parse(wasm_init_state(saveJson)) as CoreGameState;
      writeLocalStorageSave(next);
      return next;
    },
    exportSave: async () => {
      const raw = wasm_get_state();
      return JSON.stringify(JSON.parse(raw), null, 2);
    },
  };
}

let cachedBackendPromise: Promise<CoreBackend> | null = null;

export function connectCore(): Promise<CoreBackend> {
  if (!cachedBackendPromise) {
    cachedBackendPromise = isTauriRuntime() ? tauriBackend() : wasmBackend();
  }
  return cachedBackendPromise;
}

export function errorText(e: unknown): string {
  if (typeof e === 'string') return e;
  if (e instanceof Error) return e.message;
  return JSON.stringify(e);
}
