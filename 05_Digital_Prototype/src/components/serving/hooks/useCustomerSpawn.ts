/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * hooks/useCustomerSpawn.ts
 * Coordinates customer spawning via `kbite-core` (`GameAction::SpawnCustomer`),
 * idle thought cycling, and the Phase-0 tutorial spawn pause gate.
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import type { Customer, Location, OrderQueueItem } from '../../../types';
import { audio } from '../../../audioManager';
import { useGameData } from '../../../context/DataContext';
import { useGame } from '../../../context/GameContext';
import { GreetingSet } from '../constants';

interface UseCustomerSpawnParams {
  location: Location | null;
  day: number;
  reputation: number;
  customer: Customer | null;
  ruinedDish: boolean;
  isMachineOnFire: boolean;
  hasSeenShopTutorial: boolean;
  activeMenu: string[];
  setCustomer: React.Dispatch<React.SetStateAction<Customer | null>>;
  setOrderQueue: React.Dispatch<React.SetStateAction<OrderQueueItem[]>>;
  setServingPhase: React.Dispatch<React.SetStateAction<'GREETING' | 'QUEUE' | 'COOKING' | 'SERVE'>>;
  setPatience: React.Dispatch<React.SetStateAction<number>>;
  setPatienceMultiplier: React.Dispatch<React.SetStateAction<number>>;
  setActiveQueueIndex: React.Dispatch<React.SetStateAction<number | null>>;
  setCurrentGreetings: React.Dispatch<React.SetStateAction<GreetingSet>>;
  servedCount: number;
}

export interface UseCustomerSpawnReturn {
  isTutorialSpawnPaused: boolean;
  setIsTutorialSpawnPaused: React.Dispatch<React.SetStateAction<boolean>>;
  idleThought: string;
  shiftTutorialStep: number;
  spawnCustomer: () => void;
}

function calculateSpawnDelay(day: number, reputation: number): number {
  if (day <= 1) return 2000 + Math.random() * 1000;
  const stars = Math.max(0, Math.min(5, Math.floor(reputation / 20)));
  const baseDelay = 8000;
  const repReduction = stars * 1000;
  const variance = Math.random() * 2000 - 1000;
  return Math.max(2000, baseDelay - repReduction + variance);
}

export function useCustomerSpawn({
  location,
  day,
  reputation,
  customer,
  ruinedDish,
  isMachineOnFire,
  hasSeenShopTutorial,
  activeMenu,
  setCustomer,
  setOrderQueue,
  setServingPhase,
  setPatience,
  setPatienceMultiplier,
  setActiveQueueIndex,
  setCurrentGreetings,
  servedCount,
}: UseCustomerSpawnParams): UseCustomerSpawnReturn {
  const { data } = useGameData();
  const { dispatchAction } = useGame();
  const [isTutorialSpawnPaused, setIsTutorialSpawnPaused] = useState(!hasSeenShopTutorial);
  const [idleThought, setIdleThought] = useState('');
  const [shiftTutorialStep, setShiftTutorialStep] = useState(0);

  // Ensure tutorial onion exists on Day 0 if missing
  useEffect(() => {
    if (day === 0 && !hasSeenShopTutorial) {
      void dispatchAction({ type: 'ensureTutorialOnion' });
    }
  }, [day, hasSeenShopTutorial, dispatchAction]);

  const spawnCustomer = useCallback(() => {
    if (!location) return;
    const seed = Date.now() + Math.floor(Math.random() * 100_000);
    void dispatchAction({
      type: 'spawnCustomer',
      params: {
        locationId: location.id,
        day,
        reputation,
        hasSeenShopTutorial,
        servedCount,
        activeMenu,
        seed,
      },
    }).then((outcome) => {
      const res = outcome?.spawnResult;
      if (!res) return;
      if (res.greetings) {
        setCurrentGreetings(res.greetings);
      }
      setCustomer(res.customer as unknown as Customer);
      setOrderQueue(res.orderQueue as unknown as OrderQueueItem[]);
      setServingPhase('GREETING');
      setPatienceMultiplier(res.patienceMultiplier);
      setPatience(res.patience);
      setShiftTutorialStep(res.shiftTutorialStep);
      setActiveQueueIndex(0);
      if (res.shiftTutorialStep === 0) {
        audio.playSFX('CUSTOMER_BELL');
      }
    });
  }, [
    location,
    day,
    reputation,
    hasSeenShopTutorial,
    servedCount,
    activeMenu,
    dispatchAction,
    setCustomer,
    setOrderQueue,
    setServingPhase,
    setPatienceMultiplier,
    setPatience,
    setActiveQueueIndex,
    setCurrentGreetings,
  ]);

  const spawnCustomerRef = useRef(spawnCustomer);
  useEffect(() => {
    spawnCustomerRef.current = spawnCustomer;
  }, [spawnCustomer]);

  useEffect(() => {
    if (customer || ruinedDish || isMachineOnFire || isTutorialSpawnPaused) return;

    const thoughts = data?.customerDialogue?.idleThoughts || [];
    if (thoughts.length > 0) {
      setIdleThought(thoughts[Math.floor(Math.random() * thoughts.length)]!);
    }
    const delay = calculateSpawnDelay(day, reputation);
    const timer = setTimeout(() => spawnCustomerRef.current(), delay);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [customer, ruinedDish, isMachineOnFire, day, reputation, isTutorialSpawnPaused, data]);

  return {
    isTutorialSpawnPaused,
    setIsTutorialSpawnPaused,
    idleThought,
    shiftTutorialStep,
    spawnCustomer,
  };
}
