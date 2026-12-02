import { useState, useCallback } from 'react';
import { Word, OrderQueueItem, Inventory, Customer, Location } from '../../../types';
import { audio } from '../../../audioManager';
import { useGameData } from '../../../context/DataContext';
import { executeSovStepBridge } from '../../../lib/coreBridge';

export interface UseCookingEngineProps {
  inventory: Inventory;
  onUpdateInventory: (inventory: Inventory) => void;
  day: number;
  hasSeenShopTutorial: boolean;
  orderQueue: OrderQueueItem[];
  setOrderQueue: React.Dispatch<React.SetStateAction<OrderQueueItem[]>>;
  activeQueueIndex: number | null;
  setActiveQueueIndex: React.Dispatch<React.SetStateAction<number | null>>;
  setServingPhase: React.Dispatch<React.SetStateAction<'GREETING' | 'QUEUE' | 'COOKING' | 'SERVE'>>;
  patience: number;
  totalEarned: React.MutableRefObject<number>;
  totalRep: React.MutableRefObject<number>;
  setShiftStats: React.Dispatch<React.SetStateAction<{
    served: number;
    perfect: number;
    trashed: number;
    moneyEarned: number;
    repEarned: number;
    tips: number;
  }>>;
  spawnCustomerRef: React.MutableRefObject<() => void>;
  autoSOV: boolean;
  customer: Customer | null;
  location: Location | null;
  setPatienceMultiplier: React.Dispatch<React.SetStateAction<number>>;
  setLastGreetingWasPerfect: React.Dispatch<React.SetStateAction<boolean>>;
}

export function useCookingEngine({
  inventory,
  onUpdateInventory,
  day,
  hasSeenShopTutorial,
  orderQueue,
  setOrderQueue,
  activeQueueIndex,
  setActiveQueueIndex,
  setServingPhase,
  patience,
  totalEarned,
  totalRep,
  setShiftStats,
  spawnCustomerRef,
  autoSOV,
  customer,
  location,
  setPatienceMultiplier,
  setLastGreetingWasPerfect
}: UseCookingEngineProps) {
  const { data } = useGameData();
  const [slots, setSlots] = useState<(Word | null)[]>([null, null, null, null]);
  const [cogs, setCogs] = useState<(Word | null)[]>([null, null, null, null]);
  const [selectedWord, setSelectedWord] = useState<Word | null>(null);
  const [selectedCog, setSelectedCog] = useState<Word | null>(null);
  const [status, setStatus] = useState<'IDLE' | 'RUNNING' | 'SUCCESS' | 'FAILURE'>('IDLE');
  const [feedback, setFeedback] = useState<{ message: string, type: 'error' | 'success' } | null>(null);

  const [ruinedDish, setRuinedDish] = useState(false);
  const [isMachineOnFire, setIsMachineOnFire] = useState(false);
  
  const [sessionWrongParticles, setSessionWrongParticles] = useState(0);
  const [sessionPerfectStreak, setSessionPerfectStreak] = useState(0);
  const [currentPerfectStreak, setCurrentPerfectStreak] = useState(0);
  const [dynamicWords, setDynamicWords] = useState<Word[]>([]);
  const [shiftTutorialStep, setShiftTutorialStep] = useState(0);
  const [currentProduct, setCurrentProduct] = useState<string | null>(null);
  const [currentModifiers, setCurrentModifiers] = useState<string[]>([]);
  const [outputVisual, setOutputVisual] = useState<string>('[🍔]');
  const [isProcessingServe, setIsProcessingServe] = useState(false);

  const resetEngine = useCallback(() => {
    setSlots([null, null, null, null]);
    setCogs([null, null, null, null]);
    setSelectedWord(null);
    setSelectedCog(null);
    setStatus('IDLE');
    setFeedback(null);
    setRuinedDish(false);
    setIsMachineOnFire(false);
    setDynamicWords([]);
    setCurrentProduct(null);
    setCurrentModifiers([]);
    setOutputVisual('');
    setServingPhase('GREETING');
    setPatienceMultiplier(1.0);
    setLastGreetingWasPerfect(false);
  }, [setServingPhase, setPatienceMultiplier, setLastGreetingWasPerfect]);

  const getIngredientId = (text: string): string | null => {
    const sovWords = data?.sovWords || [];
    const word = sovWords.find(w => w.text === text);
    return word ? (word.ingredientId || word.id) : null;
  };

  const getStockCount = (word: Word | null): number => {
    if (!word) return 0;

    const sovWords = data?.sovWords || [];
    const wordInfo = sovWords.find(w => w.id === word.id);
    const ingredientId = word.ingredientId || (wordInfo ? (wordInfo.ingredientId || wordInfo.id) : word.id);
    if (!ingredientId) return 0;

    // Infinite garnish/ingredient check (data-driven via gamedata.json -> ingredients[id].infinite)
    if (data?.ingredients?.[ingredientId]?.infinite) return Infinity;

    return inventory.batches
      .filter((batch: any) => batch.id === ingredientId && batch.daysLeft !== 0) // Exclude spoiled items
      .reduce((total: number, batch: any) => total + batch.quantity, 0);
  };

  const deductIngredients = (requirements: Record<string, number>) => {
    if (!requirements) return;

    const newBatches = [...inventory.batches].map(b => ({ ...b }));

    Object.entries(requirements).forEach(([id, qty]) => {
      let remaining = qty;

      for (let i = newBatches.length - 1; i >= 0 && remaining > 0; i--) {
        // Only deduct from fresh batches!
        if (newBatches[i]!.id === id && newBatches[i]!.daysLeft !== 0) {
          const deductAmount = Math.min(remaining, newBatches[i]!.quantity);
          newBatches[i]!.quantity -= deductAmount;
          remaining -= deductAmount;

          if (newBatches[i]!.quantity <= 0) {
            newBatches.splice(i, 1);
          }
        }
      }
    });

    onUpdateInventory({ ...inventory, batches: newBatches });
  };

  const isStockDepletedForOrder = (item: OrderQueueItem): boolean => {
    if (!hasSeenShopTutorial && day === 0) return false;
    if (!item) return true;
    if (!data) return true;
    const req = data.recipes[(item.type || item.itemId || '') as string]?.requirements || {};
    for (const [ingredientId, requiredQty] of Object.entries(req as Record<string, number>)) {
      const available = inventory.batches
        .filter((batch: any) => batch.id === ingredientId && batch.daysLeft !== 0) // Exclude spoiled items
        .reduce((total: number, batch: any) => total + batch.quantity, 0);
      
      if (available < requiredQty) {
        return true;
      }
    }
    return false;
  };

  const isAnyItemDepleted = orderQueue.some(item => !item.isCompleted && isStockDepletedForOrder(item));

  // === CENTRALIZED SUCCESS HANDLER (Fix #7) ===
  const triggerSuccess = (earned: number, rep: number, message: string, isIntermediate = false) => {
    audio.playSFX('SUCCESS_CHIME');
    const tip = Math.floor(earned * (patience > 70 ? 0.25 : 0.1));

    totalEarned.current += earned + tip;
    totalRep.current += rep;

    setShiftStats((prev: any) => ({
      ...prev,
      // Removed 'served' and 'perfect' increments to prevent double-counting
      moneyEarned: prev.moneyEarned + earned,
      repEarned: prev.repEarned + rep,
      tips: prev.tips + tip
    }));

    setFeedback({ message, type: 'success' });

    // === QUEUE LOGIC (Preserved from Fix #7 Refactor) ===
    const updatedQueue = orderQueue.map((item, idx) => {
      if (!isIntermediate && activeQueueIndex !== null && activeQueueIndex === idx) {
        return { ...item, isCompleted: true, completed: true };
      }
      return item;
    });

    setOrderQueue(updatedQueue);

    const allCompleted = updatedQueue.every(item => item.isCompleted);

    if (isIntermediate) {
      setActiveQueueIndex(prev => {
        if (prev === null) return 0;
        let nextIndex = prev + 1;
        while (nextIndex < updatedQueue.length && updatedQueue[nextIndex]?.isCompleted) {
          nextIndex++;
        }
        return nextIndex < updatedQueue.length ? nextIndex : prev;
      });
    } else {
      if (allCompleted) {
        setServingPhase('SERVE');
      } else {
        setServingPhase('QUEUE');
      }
    }
  };

  const handleWordAssign = (word: Word, index: number) => {
    if (index === 1) return;
    const newSlots = [...slots];
    newSlots[index] = word;
    setSlots(newSlots);
    setSelectedWord(null);
  };

  const handleCogAssign = (cog: Word, index: number) => {
    if (index === 1) return;
    if (!slots[index]) {
      setFeedback({ message: 'ERROR: CANNOT ATTACH COG TO EMPTY SLOT!', type: 'error' });
      return;
    }
    const newCogs = [...cogs];
    newCogs[index] = cog;
    setCogs(newCogs);
    setSelectedCog(null);
  };

  // Called when a word tile in the palette is clicked
  const handleWordTileClick = (word: Word) => {
    if (autoSOV) {
      // Original behaviour: auto-route to the correct slot
      let targetIdx = -1;
      if (word.type === 'location') targetIdx = 0;
      if (word.type === 'object')   targetIdx = 2;
      if (word.type === 'verb')     targetIdx = 3;
      if (targetIdx !== -1) handleWordAssign(word, targetIdx);
    } else {
      // Manual mode: select/deselect the word; slot boxes handle placement
      setSelectedWord(prev => (prev?.id === word.id ? null : word));
      setSelectedCog(null); // deselect any cog when a word is picked
    }
  };

  // Called when a cog tile in the particle palette is clicked
  const handleCogTileClick = (cog: Word) => {
    if (autoSOV) {
      let idx = -1;
      if (cog.text === '에서') idx = 0;
      if (cog.text === '를')  idx = 2;
      if (cog.text === '에')  idx = 0;
      if (idx !== -1) handleCogAssign(cog, idx);
    } else {
      setSelectedCog(prev => (prev?.id === cog.id ? null : cog));
      setSelectedWord(null); // deselect any word when a cog is picked
    }
  };

  // Called when a main slot box is clicked
  const handleSlotClick = (e: React.MouseEvent, slotIndex: number) => {
    e.stopPropagation();
    if (slotIndex === 1) return;

    if (!autoSOV && selectedWord) {
      // Manual mode: place the selected word into whichever slot was clicked
      handleWordAssign(selectedWord, slotIndex);
      return;
    }
    // Default (auto mode, or manual with nothing selected): clicking clears the slot
    clearSlot(slotIndex);
  };

  // Called when a cog snap-point is clicked
  const handleCogSlotClick = (e: React.MouseEvent, slotIndex: number) => {
    e.stopPropagation();
    if (slotIndex === 1) return;

    if (!autoSOV && selectedCog) {
      handleCogAssign(selectedCog, slotIndex);
      return;
    }
    // Default: clicking clears the cog
    const n = [...cogs];
    n[slotIndex] = null;
    setCogs(n);
  };

  const clearSlot = (index: number) => {
    const newSlots = [...slots];
    const newCogs = [...cogs];
    newSlots[index] = null;
    newCogs[index] = null;
    setSlots(newSlots);
    setCogs(newCogs);
  };

  const handleSuccess = (earned: number, rep: number, message: string, isIntermediate = false) => {
    triggerSuccess(earned, rep, message, isIntermediate);
    setIsProcessingServe(false);
    setStatus('IDLE');
    
    // ALWAYS clear slots on success so the next item starts fresh
    setSlots([null, null, null, null]);
    setCogs([null, null, null, null]);
    setSelectedWord(null);
    setSelectedCog(null);

    // Clear the success overlay so the player can see the ticket and patience bar again
    setTimeout(() => {
      setFeedback(null);
    }, 1500);
  };

  const checkAutomation = () => {
    if (isProcessingServe) {
      console.warn("checkAutomation aborted: isProcessingServe is true");
      return;
    }
    if (ruinedDish) {
      setFeedback({ message: 'ERROR: CLEAR THE TRASH FIRST!', type: 'error' });
      return;
    }

    const activeItem = activeQueueIndex !== null ? orderQueue[activeQueueIndex] : null;
    if (!activeItem) {
      console.warn("checkAutomation aborted: activeItem is null. activeQueueIndex =", activeQueueIndex, "orderQueue =", orderQueue);
      setFeedback({ message: 'ERROR: NO ACTIVE ORDER SELECTED!', type: 'error' });
      return;
    }

    if (isStockDepletedForOrder(activeItem)) {
      setFeedback({ message: 'ERROR: INSUFFICIENT STOCK FOR TOTAL ORDER!', type: 'error' });
      return;
    }

    setIsProcessingServe(true);
    setStatus('RUNNING');
    setFeedback(null);

    const processingTime = 1800;

    setTimeout(async () => {
      const rustRes = await executeSovStepBridge(data, inventory, {
        locationSlot: slots[0] || null,
        locationCog: cogs[0] || null,
        objectSlot: slots[2] || null,
        objectCog: cogs[2] || null,
        verbSlot: slots[3] || null,
        activeItem,
        currentProduct,
        currentModifiers,
        day,
        hasSeenShopTutorial,
      });

      if (rustRes) {
        onUpdateInventory(rustRes.updatedInventory);
        if (rustRes.sfx) {
          audio.playSFX(rustRes.sfx as any);
        }
        if (rustRes.status === 'FAILURE') {
          setStatus('FAILURE');
          setRuinedDish(rustRes.ruinedDish);
          setFeedback({ message: rustRes.feedbackMessage, type: 'error' });
          setIsProcessingServe(false);
          return;
        }
        setCurrentProduct(rustRes.nextProduct);
        setCurrentModifiers(rustRes.nextModifiers);
        setDynamicWords(rustRes.dynamicWords);
        setOutputVisual(rustRes.outputVisual);
        handleSuccess(rustRes.earned, rustRes.repDelta, rustRes.feedbackMessage, rustRes.isIntermediate);
        return;
      }

      const isAnyBurgerPhase2 = currentProduct === 'burger' || currentProduct === 'cheeseburger' || currentProduct === 'kimchiburger';
      const locationSlot = slots[0];
      const object = slots[2];
      
      // Deduct ingredients only after validation starts (data-driven via ingredientId)
      const isTutorialMode = !hasSeenShopTutorial && day === 0;
      if (object && !isTutorialMode && data) {
        const ingId = object.ingredientId;
        if (ingId && !data.ingredients[ingId]?.infinite) {
          if (ingId === 'beef') {
            deductIngredients(data.recipes['burger']?.requirements || { beef: 1, bun: 1 });
          } else {
            deductIngredients({ [ingId]: 1 });
          }
        }
      }
      const verb = slots[3];
      const lCog = cogs[0];
      const oCog = cogs[2];

      if (verb) {
        if (verb.id === 'v1') audio.playSFX('GRILL_HISS');
        else if (verb.id === 'v2') audio.playSFX('FRYER_BUBBLE');
        else if (verb.id === 'v4') audio.playSFX('POUR_DRINK');
      }

      // ====================== PHASE 2 FIX ======================
      // In Phase 2 (garnish stage), location particle is OPTIONAL
      if (isAnyBurgerPhase2 && lCog?.id === 'p3') { // '에서'
        setStatus('FAILURE');
        setRuinedDish(true);
        setFeedback({ message: 'ERR: [에서] not allowed in garnish stage. Use [에] or nothing.', type: 'error' });
        setIsProcessingServe(false);
        return;
      }

      // Basic validation (location particle is optional in Phase 2)
      if (!locationSlot || (!lCog && !isAnyBurgerPhase2) || !object || !verb || !oCog) {
        setStatus('FAILURE');
        setRuinedDish(true);
        setFeedback({ message: 'ERR: RECIPE INVALID OR MISMATCHED PARTICLES', type: 'error' });
        setIsProcessingServe(false);
        return;
      }

      const isGarnishAction = verb.id === 'v3' && (isAnyBurgerPhase2 || lCog?.id === 'p6'); // 넣다 + 에
      const isCookingAction = (verb.id === 'v1' || verb.id === 'v2') && lCog?.id === 'p3'; // 굽다/튀기다 + 에서
      const isPouringAction = verb.id === 'v4' && lCog?.id === 'p6'; // 따르다 + 에

      if (!isGarnishAction && !isCookingAction && !isPouringAction) {
        setStatus('FAILURE');
        setRuinedDish(true);
        setFeedback({ message: 'ERR: RECIPE INVALID OR MISMATCHED PARTICLES', type: 'error' });
        setIsProcessingServe(false);
        return;
      }

      if (isCookingAction) {
        const isGrillCombo = locationSlot.id === 'l2' && verb.id === 'v1';
        const isFryerCombo = locationSlot.id === 'l1' && verb.id === 'v2';
        if (!isGrillCombo && !isFryerCombo) {
          setStatus('FAILURE');
          setRuinedDish(true);
          setFeedback({ message: 'CATASTROPHIC FAILURE: COOKING METHOD MISMATCH!', type: 'error' });
          setIsProcessingServe(false);
          return;
        }
      }

      // ====================== CLEAN SUCCESS LOGIC ======================
      const itemType = activeItem.type || activeItem.itemId;

      // Base cooking actions (Phase 1 for ALL Burgers)
      if ((itemType === 'burger' || itemType === 'cheeseburger' || itemType === 'kimchiburger') && object.id === 'o1' && verb.id === 'v1') {
        const needsPhase2 = itemType !== 'burger' || (activeItem.modifier && activeItem.modifier.length > 0);
        
        if (needsPhase2) {
          setCurrentProduct('burger');
          setCurrentModifiers([]);
          setDynamicWords([{ id: 'intermediate_burger', text: '버거', meaning: 'Burger', type: 'location', icon: '🍔' }]);
          setOutputVisual('[🍔]');
          handleSuccess(1000, 5, 'SUCCESS: BASE BURGER READY. ADD INGREDIENTS!', true);
        } else {
          setCurrentProduct('burger');
          setCurrentModifiers([]);
          setOutputVisual('[🍔]');
          handleSuccess(1500, 10, 'SUCCESS: PLAIN BURGER COMPLETED!', false);
        }
        return;
      }

      // Fries
      if (itemType === 'fries' && object.id === 'o2' && verb.id === 'v2') {
        setCurrentProduct('fries');
        setCurrentModifiers([]);
        handleSuccess(1200, 6, 'SUCCESS: FRENCH FRIES PRODUCED!', false);
        return;
      }

      // Beverages
      if ((itemType === 'soda' || itemType === 'juice') && locationSlot?.id === 'l3' && verb.id === 'v4') {
        const correctObjectId = itemType === 'soda' ? 'o8' : 'o9';
        
        if (object.id !== correctObjectId) {
          setStatus('FAILURE');
          setRuinedDish(true);
          setFeedback({ message: `ERR: INCORRECT INGREDIENT. EXPECTED ${itemType.toUpperCase()}.`, type: 'error' });
          setIsProcessingServe(false);
          return;
        }

        const isSoda = itemType === 'soda';
        setCurrentProduct(itemType);
        setCurrentModifiers([]);
        setOutputVisual(isSoda ? '[🥤]' : '[🧃]');
        handleSuccess(isSoda ? 1200 : 1800, isSoda ? 5 : 8, `SUCCESS: ${itemType.toUpperCase()} PRODUCED!`, false);
        return;
      }

      // Phase 2: Add core ingredients or modifiers
      if (isAnyBurgerPhase2 && verb.id === 'v3' && oCog?.id === 'p2') { // 넣다 + 를
        const hasModifiers = activeItem.modifier && activeItem.modifier.length > 0;
        const isCoreIngredientMissing = (itemType === 'cheeseburger' || itemType === 'kimchiburger') && currentProduct === 'burger';
        
        // Core Ingredients (Cheese / Kimchi)
        if (object.id === 'o3' && itemType === 'cheeseburger' && currentProduct === 'burger') {
          setCurrentProduct('cheeseburger');
          setOutputVisual('[🧀🍔]');
          if (hasModifiers) {
            handleSuccess(2500, 8, 'SUCCESS: CHEESE ADDED. ADD GARNISH!', true);
          } else {
            handleSuccess(2500, 8, 'SUCCESS: CHEESEBURGER COMPLETED!', false);
          }
          return;
        }
        
        if (object.id === 'o4' && itemType === 'kimchiburger' && currentProduct === 'burger') {
          setCurrentProduct('kimchiburger');
          setOutputVisual('[🥬🍔]');
          if (hasModifiers) {
            handleSuccess(3500, 10, 'SUCCESS: KIMCHI ADDED. ADD GARNISH!', true);
          } else {
            handleSuccess(3500, 10, 'SUCCESS: KIMCHIBURGER COMPLETED!', false);
          }
          return;
        }

        // Modifiers (Block them if the core ingredient is missing)
        if (object.id === 'o5' || object.id === 'o6') {
          if (isCoreIngredientMissing) {
             setStatus('FAILURE');
             setRuinedDish(true);
             setFeedback({ message: `ERR: MUST ADD ${itemType === 'cheeseburger' ? 'CHEESE' : 'KIMCHI'} BEFORE GARNISH!`, type: 'error' });
             setIsProcessingServe(false);
             return;
          }

          if (object.id === 'o5' && activeItem.modifier?.includes('양파')) {
            setCurrentModifiers(prev => [...prev, 'onion']);
            setOutputVisual(currentProduct === 'cheeseburger' ? '[🧀🍔🧅]' : currentProduct === 'kimchiburger' ? '[🥬🍔🧅]' : '[🍔🧅]');
            handleSuccess(1500, 7, 'SUCCESS: ONION GARNISH ADDED!', false);
            return;
          }
          
          if (object.id === 'o6' && activeItem.modifier?.includes('매운 소스')) {
            setCurrentModifiers(prev => [...prev, 'spicy']);
            setOutputVisual(currentProduct === 'cheeseburger' ? '[🧀🍔🌶️]' : currentProduct === 'kimchiburger' ? '[🥬🍔🌶️]' : '[🍔🌶️]');
            handleSuccess(1500, 7, 'SUCCESS: SPICY GARNISH ADDED!', false);
            return;
          }
        }
      }

      // Catch-all failure
      setStatus('FAILURE');
      setRuinedDish(true);
      setFeedback({ message: 'ENGINE GRIND: INVALID GRAMMAR COG SEQUENCE.', type: 'error' });
      setIsProcessingServe(false);
    }, processingTime);
  };

  const clearTrash = () => {
    audio.playSFX('TRASH_CRUMPLE');
    setFeedback({ message: 'TRASH CLEARED. RESTARTING ENGINE...', type: 'success' });
    setShiftStats((prev: any) => ({ ...prev, trashed: prev.trashed + 1 }));
    
    setTimeout(() => {
      try {
        setRuinedDish(false);
        setIsMachineOnFire(false);
        setStatus('IDLE');
        setFeedback(null);
        resetEngine();
        spawnCustomerRef.current(); // Use ref to always call latest version
      } catch (error) {
        console.error("Failsafe triggered: Error during trash clearance reset.", error);
        // Ensure UI is usable even if spawn fails
        setRuinedDish(false);
        setIsMachineOnFire(false);
        setStatus('IDLE');
        setFeedback(null);
      }
    }, 1500);
  };

  return {
    slots, setSlots,
    cogs, setCogs,
    selectedWord, setSelectedWord,
    selectedCog, setSelectedCog,
    status, setStatus,
    feedback, setFeedback,
    ruinedDish, setRuinedDish,
    isMachineOnFire, setIsMachineOnFire,
    sessionWrongParticles, setSessionWrongParticles,
    sessionPerfectStreak, setSessionPerfectStreak,
    currentPerfectStreak, setCurrentPerfectStreak,
    dynamicWords, setDynamicWords,
    shiftTutorialStep, setShiftTutorialStep,
    currentProduct, setCurrentProduct,
    currentModifiers, setCurrentModifiers,
    outputVisual, setOutputVisual,
    isProcessingServe, setIsProcessingServe,
    isAnyItemDepleted,
    
    resetEngine,
    getIngredientId,
    getStockCount,
    deductIngredients,
    isStockDepletedForOrder,
    triggerSuccess,
    handleWordAssign,
    handleCogAssign,
    handleWordTileClick,
    handleCogTileClick,
    handleSlotClick,
    handleCogSlotClick,
    clearSlot,
    handleSuccess,
    checkAutomation,
    clearTrash
  };
}


