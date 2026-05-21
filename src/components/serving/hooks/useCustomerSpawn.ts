/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * hooks/useCustomerSpawn.ts
 * Manages the customer-spawn simulation loop:
 *   - Idle thought flavour text while waiting
 *   - Spawn-delay calculation (reputation-scaled)
 *   - Tutorial scripted customer sequence (shifts 0–2)
 *   - Normal random customer generation for Day 1+
 *   - The isTutorialSpawnPaused gate that shows the Phase-0 instructor panel
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import type { Customer, Location, OrderQueueItem } from '../../../types';
import { audio } from '../../../audioManager';
import { useGameData } from '../../../context/DataContext';
import { useTutorial } from '../../../context/TutorialContext';
import {
  IDLE_THOUGHTS,
  CUSTOMER_TYPES,
  FORMAL_GREETINGS,
  POLITE_GREETINGS,
  CASUAL_GREETINGS,
  type GreetingSet,
} from '../constants';

// ─── Public interface ────────────────────────────────────────────────────────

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
  setServingPhase: React.Dispatch<React.SetStateAction<'GREETING' | 'QUEUE' | 'COOKING'>>;
  setPatience: React.Dispatch<React.SetStateAction<number>>;
  setPatienceMultiplier: React.Dispatch<React.SetStateAction<number>>;
  setActiveQueueIndex: React.Dispatch<React.SetStateAction<number | null>>;
  /** Owned by useGreeting; called here to randomise greeting phrases per customer */
  setCurrentGreetings: React.Dispatch<React.SetStateAction<GreetingSet>>;
}

export interface UseCustomerSpawnReturn {
  isTutorialSpawnPaused: boolean;
  setIsTutorialSpawnPaused: React.Dispatch<React.SetStateAction<boolean>>;
  idleThought: string;
  shiftTutorialStep: number;
  spawnCustomer: () => void;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function calculateSpawnDelay(day: number, reputation: number): number {
  if (day <= 1) return 2000 + Math.random() * 1000;
  const stars       = Math.max(0, Math.min(5, Math.floor(reputation / 20)));
  const baseDelay   = 8000;
  const repReduction = stars * 1000;
  const variance    = Math.random() * 2000 - 1000;
  return Math.max(2000, baseDelay - repReduction + variance);
}

// ─── Hook ────────────────────────────────────────────────────────────────────

export function useCustomerSpawn({
  location,
  day,
  reputation,
  customer,
  ruinedDish,
  isMachineOnFire,
  hasSeenShopTutorial,
  activeMenu,
  servedCount,
  setCustomer,
  setOrderQueue,
  setServingPhase,
  setPatience,
  setPatienceMultiplier,
  setActiveQueueIndex,
  setCurrentGreetings,
}: UseCustomerSpawnParams): UseCustomerSpawnReturn {
  const { data } = useGameData();
  const { state: { state }, dispatch } = useTutorial();
  // Gate that shows the Phase-0 instructor card before the first customer
  const [isTutorialSpawnPaused, setIsTutorialSpawnPaused] = useState(!hasSeenShopTutorial);
  const [idleThought, setIdleThought]       = useState('');
  const [shiftTutorialStep, setShiftTutorialStep] = useState(0);

  // ── Spawn function ────────────────────────────────────────────────────────

  const spawnCustomer = useCallback(() => {
    if (!location) return;

    // ── Tutorial scripted sequence (Day 0, customers 0–2) ─────────────────
    if (!hasSeenShopTutorial && (state === 'PHASE_1_GREETING_VIBE_CHECK' || state === 'PHASE_2_NEW_DEMOGRAPHIC' || state === 'PHASE_3_VIP_DEMOGRAPHIC')) {
      const tutorialStages = [
        {
          id: 'burger',
          type: CUSTOMER_TYPES[0]!,
          rawOrder: '버거 하나 주세요',
          modifiers: [] as string[],
          modifierLabel: '',
        },
        {
          id: 'burger',
          type: CUSTOMER_TYPES[1]!,
          rawOrder: '양파 추가해주세요. 버거 하나 주세요',
          modifiers: ['+ 양파'],
          modifierLabel: '양파 추가',
        },
        {
          id: 'burger',
          type: CUSTOMER_TYPES[2]!,
          rawOrder: '매운 소스 추가해주세요. 버거 하나 주세요',
          modifiers: ['+ 매운 소스'],
          modifierLabel: '매운 소스 추가',
        },
      ];

      let stageIndex = 0;
      if (state === 'PHASE_2_NEW_DEMOGRAPHIC') stageIndex = 1;
      if (state === 'PHASE_3_VIP_DEMOGRAPHIC') stageIndex = 2;

      const stage    = tutorialStages[stageIndex]!;
      const typeInfo = stage.type;

      const targetItems = [{
        type:         stage.id,
        name:         '버거',
        icon:         '🍔',
        visual:       '[🍔]',
        recipe:       data?.recipes[stage.id]?.requirements || {},
        completed:    false,
        isCompleted:  false,
        cookedResult: null,
        modifier:     stage.modifierLabel,
      }];

      const freshQueue = targetItems.map((item, index) => ({
        ...item,
        instanceId:  `${item.type}-${Date.now()}-${index}`,
        isCompleted: false,
        cookedResult: null,
      }));

      const newCustomer: Customer = {
        id:                `tutorial-${stageIndex}`,
        name:              typeInfo.label,
        type:              typeInfo.type,
        order:             stage.id,
        targetItems:       freshQueue as any,
        count:             1,
        picky:             stage.modifiers.length > 0,
        modifiers:         stage.modifiers,
        negatedModifiers:  [],
        rawOrder:          stage.rawOrder,
        politenessRequired: typeInfo.politeness,
        ticketId:          100 + stageIndex,
      };

      setCustomer(newCustomer);
      setOrderQueue(freshQueue as any);
      setServingPhase('GREETING');
      setPatienceMultiplier(0.5); // slower drain so learners have time
      setPatience(100);
      setShiftTutorialStep(stageIndex + 1);
      return;
    }

    // ── Normal random spawn ───────────────────────────────────────────────

    const possibleTypes = CUSTOMER_TYPES.filter(t => {
      if (location?.id === 'univ')     return t.type === 'STUDENT';
      if (location?.id === 'business') return t.type === 'VIP' || t.type === 'STANDARD';
      return true;
    });
    const typeInfo = possibleTypes[Math.floor(Math.random() * possibleTypes.length)]!;

    // Map menu IDs → display labels
    const menuItems = activeMenu.map(id => {
      if (id === 'burger')       return { id: 'burger',       name: '버거',     en: 'Burger' };
      if (id === 'cheeseburger') return { id: 'cheeseburger', name: '치즈버거', en: 'Cheese Burger' };
      if (id === 'fries')        return { id: 'fries',        name: '감자튀김', en: 'French Fries' };
      if (id === 'kimchiburger') return { id: 'kimchiburger', name: '김치버거', en: 'Kimchi Burger' };
      if (id === 'soda')         return { id: 'soda',         name: '음료수',   en: 'Soda' };
      if (id === 'juice')        return { id: 'juice',        name: '주스',     en: 'Juice' };
      return { id, name: id, en: id };
    });

    // Pick 1–2 items
    const numItems     = Math.min(menuItems.length, Math.random() > 0.7 ? 2 : 1);
    const shuffled     = [...menuItems].sort(() => 0.5 - Math.random());
    const selectedItems = shuffled.slice(0, numItems);

    const targetItems = selectedItems.map(item => ({
      type:         item.id,
      name:         item.name,
      icon:         item.id === 'fries' ? '🍟' : item.id === 'soda' ? '🥤' : item.id === 'juice' ? '🧃' : '🍔',
      visual:       item.id === 'fries' ? '[🍟]' : item.id === 'soda' ? '[🥤]' : item.id === 'juice' ? '[🧃]' : '[🍔]',
      recipe:       data?.recipes[item.id]?.requirements || {},
      completed:    false,
      isCompleted:  false,
      cookedResult: null,
      modifier:     '',
    }));

    // Picky modifier logic (additions only, no removals)
    let isPicky  = Math.random() > 0.4;
    if (location?.id === 'business') isPicky = true;

    let rawOrder = selectedItems.map(item => `${item.name} 하나`).join(', ') + ' 주세요';

    if (isPicky && selectedItems[0]!.id.includes('burger')) {
      if (Math.random() > 0.5) {
        rawOrder = `양파 추가해주세요. ${rawOrder}`;
        targetItems[0]!.modifier = '양파 추가';
      } else {
        rawOrder = `매운 소스 추가해주세요. ${rawOrder}`;
        targetItems[0]!.modifier = '매운 소스 추가';
      }
    }

    // Parse modifiers from the rawOrder string
    const parseModifiers = (str: string) => {
      const mods: string[] = [];
      const negs: string[] = [];

      if (str.includes('양파')) {
        if (str.includes('없이') || str.includes('빼주세요')) negs.push('- 양파');
        else if (str.includes('추가')) mods.push('+ 양파');
      }
      if (str.includes('매운 소스') || str.includes('맵게') || str.includes('맵지 않게')) {
        if (str.includes('맵지 않게') || str.includes('없이') || str.includes('빼주세요'))
          negs.push('- 매운 소스');
        else if (str.includes('추가') || str.includes('맵게'))
          mods.push('+ 매운 소스');
      }
      return { mods, negs };
    };

    const { mods, negs } = parseModifiers(rawOrder);

    // Build a 100% fresh queue — prevent any carry-over from a previous customer
    const freshQueue = targetItems.map((item, index) => ({
      ...item,
      instanceId:   `${item.type}-${Date.now()}-${index}`,
      isCompleted:  false,
      cookedResult: null,
    }));

    // Randomise greeting phrases for this customer
    setCurrentGreetings({
      formal: FORMAL_GREETINGS[Math.floor(Math.random() * FORMAL_GREETINGS.length)]!,
      polite: POLITE_GREETINGS[Math.floor(Math.random() * POLITE_GREETINGS.length)]!,
      casual: CASUAL_GREETINGS[Math.floor(Math.random() * CASUAL_GREETINGS.length)]!,
    });

    const newCustomer: Customer = {
      id:                 Math.random().toString(),
      name:               typeInfo.label,
      type:               typeInfo.type,
      order:              selectedItems[0]!.id,
      targetItems:        freshQueue as any,
      count:              numItems,
      picky:              isPicky,
      modifiers:          mods,
      negatedModifiers:   negs,
      rawOrder,
      politenessRequired: typeInfo.politeness,
      ticketId:           Math.floor(Math.random() * 100),
    };

    setCustomer(newCustomer);
    setOrderQueue(freshQueue as any);
    setServingPhase('GREETING');
    setPatienceMultiplier(1.0);
    setPatience(100);
    audio.playSFX('CUSTOMER_BELL');
  }, [
    location, hasSeenShopTutorial, state, activeMenu, data,
    setCustomer, setOrderQueue, setServingPhase,
    setPatienceMultiplier, setPatience, setActiveQueueIndex, setCurrentGreetings,
  ]);

  // ── Spawn timer effect ────────────────────────────────────────────────────
  //
  // PERF: spawnCustomer is NOT in the dep array even though it's called inside.
  // It is instead kept current via spawnCustomerRef so that a new servedCount
  // (which rebuilds spawnCustomer via useCallback) does NOT cancel the running
  // countdown. The correct version is always called at fire time.

  const spawnCustomerRef = useRef(spawnCustomer);
  useEffect(() => { spawnCustomerRef.current = spawnCustomer; }, [spawnCustomer]);

  useEffect(() => {
    if (customer || ruinedDish || isMachineOnFire || isTutorialSpawnPaused) return;

    setIdleThought(IDLE_THOUGHTS[Math.floor(Math.random() * IDLE_THOUGHTS.length)]!);
    const delay = calculateSpawnDelay(day, reputation);
    const timer = setTimeout(() => spawnCustomerRef.current(), delay);
    return () => clearTimeout(timer);
    // spawnCustomer intentionally omitted — ref keeps it current without resetting the timer
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [customer, ruinedDish, isMachineOnFire, day, reputation, isTutorialSpawnPaused]);

  // ─────────────────────────────────────────────────────────────────────────

  return {
    isTutorialSpawnPaused,
    setIsTutorialSpawnPaused,
    idleThought,
    shiftTutorialStep,
    spawnCustomer,
  };
}
