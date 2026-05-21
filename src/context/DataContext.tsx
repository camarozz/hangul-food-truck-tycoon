import React, { createContext, useContext, useState, useEffect } from 'react';

export interface RecipeConfig {
  requirements: Record<string, number>;
  label: string;
  koName: string;
  enName: string;
}

export interface IngredientConfig {
  icon: string;
  name: string;
}

export interface GameData {
  recipes: Record<string, RecipeConfig>;
  ingredients: Record<string, IngredientConfig>;
}

interface DataContextType {
  data: GameData | null;
  loading: boolean;
  error: Error | null;
}

const DataContext = createContext<DataContextType>({
  data: null,
  loading: true,
  error: null
});

export const useGameData = () => useContext(DataContext);

export const DataProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [data, setData] = useState<GameData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    const loadData = async () => {
      try {
        const response = await fetch('/data/recipes.json');
        if (!response.ok) {
          throw new Error('Failed to fetch game data');
        }
        const json = await response.json();
        setData(json);
      } catch (err) {
        console.error('Error loading game data:', err);
        setError(err instanceof Error ? err : new Error(String(err)));
      } finally {
        setLoading(false);
      }
    };
    
    loadData();
  }, []);

  return (
    <DataContext.Provider value={{ data, loading, error }}>
      {children}
    </DataContext.Provider>
  );
};
