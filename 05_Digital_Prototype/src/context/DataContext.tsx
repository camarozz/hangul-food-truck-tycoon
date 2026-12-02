import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { CalendarEvent, Word, Recipe, MarketCatalogEntry } from '../types';
import { connectCore, type CoreBackend, type GrammarLessonCard } from '../lib/coreBridge';

export type { GrammarLessonCard };

export interface UnifiedRecipe extends Recipe {
  requirements: Record<string, number>;
  label: string;
  enName: string;
  icon: string;
}

export interface IngredientConfig {
  icon: string;
  name: string;
  infinite?: boolean;
}

export interface CustomerDialogueConfig {
  idleThoughts: string[];
  greetings: {
    formal: { ko: string; en: string }[];
    polite: { ko: string; en: string }[];
    casual: { ko: string; en: string }[];
  };
  customerTypes: { type: 'STUDENT' | 'STANDARD' | 'VIP'; politeness: 'CASUAL' | 'POLITE' | 'FORMAL'; label: string }[];
}

export interface GameData {
  recipes: Record<string, UnifiedRecipe>;
  ingredients: Record<string, IngredientConfig>;
  marketCatalog: MarketCatalogEntry[];
  customerDialogue: CustomerDialogueConfig;
  calendarEvents: CalendarEvent[];
  sovWords: Word[];
  grammarKnowledgeBase?: Record<string, GrammarLessonCard>;
}

interface DataContextType {
  data: GameData | null;
  core: CoreBackend | null;
  loading: boolean;
  error: Error | null;
  reloadData: () => Promise<void>;
}

const DataContext = createContext<DataContextType>({
  data: null,
  core: null,
  loading: true,
  error: null,
  reloadData: async () => {},
});

export const useGameData = () => useContext(DataContext);

export const DataProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [data, setData] = useState<GameData | null>(null);
  const [core, setCore] = useState<CoreBackend | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    let active = true;
    connectCore()
      .then((backend) => {
        if (!active) return;
        setCore(backend);
        setData(backend.initialData as unknown as GameData);
      })
      .catch((err) => {
        if (!active) return;
        console.error('Error initializing Rust core:', err);
        setError(err instanceof Error ? err : new Error(String(err)));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const reloadData = useCallback(async () => {
    if (!core) return;
    const fresh = await core.reloadData();
    setData(fresh as unknown as GameData);
  }, [core]);

  return (
    <DataContext.Provider value={{ data, core, loading, error, reloadData }}>
      {children}
    </DataContext.Provider>
  );
};
