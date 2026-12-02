import { useState, useCallback } from 'react';
import { Word, OrderQueueItem, Inventory, Customer, Location } from '../../../types';
import { audio } from '../../../audioManager';
import { useGameData, GrammarLessonCard } from '../../../context/DataContext';
import { useGame } from '../../../context/GameContext';
import {
  getStockCountRust,
  isStockDepletedRust,
  retrieveGrammarCardSync,
  type CoreGameState,
} from '../../../lib/coreBridge';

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
  setPatienceMultiplier,
  setLastGreetingWasPerfect,
}: UseCookingEngineProps) {
  const { data } = useGameData();
  const { dispatchAction } = useGame();
  const [slots, setSlots] = useState<(Word | null)[]>([null, null, null, null]);
  const [cogs, setCogs] = useState<(Word | null)[]>([null, null, null, null]);
  const [selectedWord, setSelectedWord] = useState<Word | null>(null);
  const [selectedCog, setSelectedCog] = useState<Word | null>(null);
  const [status, setStatus] = useState<'IDLE' | 'RUNNING' | 'SUCCESS' | 'FAILURE'>('IDLE');
  const [feedback, setFeedback] = useState<{
    message: string;
    type: 'error' | 'success';
    diagnosticCard?: GrammarLessonCard | null;
  } | null>(null);

  const [ruinedDish, setRuinedDish] = useState(false);
  const [isMachineOnFire, setIsMachineOnFire] = useState(false);

  const [sessionWrongParticles, setSessionWrongParticles] = useState(0);
  const [sessionPerfectStreak, setSessionPerfectStreak] = useState(0);
  const [currentPerfectStreak, setCurrentPerfectStreak] = useState(0);
  const [dynamicWords, setDynamicWords] = useState<Word[]>([]);
  const [shiftTutorialStep] = useState(0);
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
    const word = sovWords.find((w) => w.text === text);
    return word ? word.ingredientId || word.id : null;
  };

  const getStockCount = (word: Word | null): number => {
    return getStockCountRust(inventory, word);
  };

  const isStockDepletedForOrder = (item: OrderQueueItem): boolean => {
    return isStockDepletedRust(inventory, item, day, hasSeenShopTutorial);
  };

  const isAnyItemDepleted = orderQueue.some((item) => !item.isCompleted && isStockDepletedForOrder(item));

  const triggerSuccess = (
    earned: number,
    rep: number,
    message: string,
    isIntermediate = false,
    finalVisual?: string
  ) => {
    audio.playSFX('SUCCESS_CHIME');
    const tip = Math.floor(earned * (patience > 70 ? 0.25 : 0.1));

    totalEarned.current += earned + tip;
    totalRep.current += rep;

    setShiftStats((prev) => ({
      ...prev,
      moneyEarned: prev.moneyEarned + earned,
      repEarned: prev.repEarned + rep,
      tips: prev.tips + tip,
    }));

    setFeedback({ message, type: 'success' });

    setOrderQueue((prev) => {
      const updated = [...prev];
      if (!isIntermediate && activeQueueIndex !== null && activeQueueIndex >= 0 && updated[activeQueueIndex]) {
        updated[activeQueueIndex] = {
          ...updated[activeQueueIndex]!,
          isCompleted: true,
          completed: true,
          cookedResult: finalVisual || outputVisual || updated[activeQueueIndex]!.icon || '[🍔]',
        };
      }
      return updated;
    });

    if (!isIntermediate) {
      setCurrentProduct(null);
      setCurrentModifiers([]);
      setDynamicWords([]);
      setServingPhase('QUEUE');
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

  const handleWordTileClick = (word: Word) => {
    if (autoSOV) {
      let targetIdx = -1;
      if (word.type === 'location') targetIdx = 0;
      if (word.type === 'object') targetIdx = 2;
      if (word.type === 'verb') targetIdx = 3;
      if (targetIdx !== -1) handleWordAssign(word, targetIdx);
    } else {
      setSelectedWord((prev) => (prev?.id === word.id ? null : word));
      setSelectedCog(null);
    }
  };

  const handleCogTileClick = (cog: Word) => {
    if (autoSOV) {
      let idx = -1;
      if (cog.text === '에서') idx = 0;
      if (cog.text === '를') idx = 2;
      if (cog.text === '에') idx = 0;
      if (idx !== -1) handleCogAssign(cog, idx);
    } else {
      setSelectedCog((prev) => (prev?.id === cog.id ? null : cog));
      setSelectedWord(null);
    }
  };

  const handleSlotClick = (e: React.MouseEvent, slotIndex: number) => {
    e.stopPropagation();
    if (slotIndex === 1) return;

    if (!autoSOV && selectedWord) {
      handleWordAssign(selectedWord, slotIndex);
      return;
    }
    clearSlot(slotIndex);
  };

  const handleCogSlotClick = (e: React.MouseEvent, slotIndex: number) => {
    e.stopPropagation();
    if (slotIndex === 1) return;

    if (!autoSOV && selectedCog) {
      handleCogAssign(selectedCog, slotIndex);
      return;
    }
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

  const handleSuccess = (
    earned: number,
    rep: number,
    message: string,
    isIntermediate = false,
    finalVisual?: string
  ) => {
    triggerSuccess(earned, rep, message, isIntermediate, finalVisual);
    setIsProcessingServe(false);
    setStatus('IDLE');

    setSlots([null, null, null, null]);
    setCogs([null, null, null, null]);
    setSelectedWord(null);
    setSelectedCog(null);

    setTimeout(() => {
      setFeedback(null);
    }, 1500);
  };

  const checkAutomation = () => {
    if (isProcessingServe) {
      console.warn('checkAutomation aborted: isProcessingServe is true');
      return;
    }
    if (ruinedDish) {
      setFeedback({ message: 'ERROR: CLEAR THE TRASH FIRST!', type: 'error' });
      return;
    }

    const activeItem = activeQueueIndex !== null ? orderQueue[activeQueueIndex] : null;
    if (!activeItem) {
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
      const outcome = await dispatchAction({
        type: 'executeSovStep',
        input: {
          locationSlot: (slots[0] as unknown as CoreGameState['truckConfig'] & never) || null,
          locationCog: (cogs[0] as unknown as never) || null,
          objectSlot: (slots[2] as unknown as never) || null,
          objectCog: (cogs[2] as unknown as never) || null,
          verbSlot: (slots[3] as unknown as never) || null,
          activeItem: activeItem as unknown as never,
          currentProduct,
          currentModifiers,
          day,
          hasSeenShopTutorial,
        },
      });

      const rustRes = outcome?.sovResult;
      if (!rustRes) {
        setStatus('FAILURE');
        setFeedback({ message: 'ERROR: RUST CORE DID NOT RETURN SOV RESULT.', type: 'error' });
        setIsProcessingServe(false);
        return;
      }

      onUpdateInventory(rustRes.updatedInventory as unknown as Inventory);
      if (rustRes.sfx) {
        audio.playSFX(rustRes.sfx as Parameters<typeof audio.playSFX>[0]);
      }
      if (rustRes.status === 'FAILURE') {
        setStatus('FAILURE');
        setRuinedDish(rustRes.ruinedDish);
        const card = rustRes.diagnosticCard || retrieveGrammarCardSync(data, rustRes.errorCode);
        if (card?.category === 'SOV_PARTICLE') {
          setSessionWrongParticles((prev) => prev + 1);
        }
        setFeedback({
          message: rustRes.feedbackMessage,
          type: 'error',
          diagnosticCard: card,
        });
        setIsProcessingServe(false);
        return;
      }

      setCurrentProduct(rustRes.nextProduct);
      setCurrentModifiers(rustRes.nextModifiers);
      setDynamicWords(rustRes.dynamicWords as unknown as Word[]);
      setOutputVisual(rustRes.outputVisual);
      handleSuccess(
        rustRes.earned,
        rustRes.repDelta,
        rustRes.feedbackMessage,
        rustRes.isIntermediate,
        rustRes.outputVisual
      );
    }, processingTime);
  };

  const clearTrash = () => {
    audio.playSFX('TRASH_CRUMPLE');
    setFeedback({ message: 'TRASH CLEARED. RESTARTING ENGINE...', type: 'success' });
    setShiftStats((prev) => ({ ...prev, trashed: prev.trashed + 1 }));

    setTimeout(() => {
      try {
        setRuinedDish(false);
        setIsMachineOnFire(false);
        setStatus('IDLE');
        setFeedback(null);
        resetEngine();
        spawnCustomerRef.current();
      } catch (error) {
        console.error('Failsafe triggered: Error during trash clearance reset.', error);
        setRuinedDish(false);
        setIsMachineOnFire(false);
        setStatus('IDLE');
        setFeedback(null);
      }
    }, 1500);
  };

  return {
    slots,
    setSlots,
    cogs,
    setCogs,
    selectedWord,
    setSelectedWord,
    selectedCog,
    setSelectedCog,
    status,
    setStatus,
    feedback,
    setFeedback,
    ruinedDish,
    setRuinedDish,
    isMachineOnFire,
    setIsMachineOnFire,
    sessionWrongParticles,
    setSessionWrongParticles,
    sessionPerfectStreak,
    setSessionPerfectStreak,
    currentPerfectStreak,
    setCurrentPerfectStreak,
    dynamicWords,
    setDynamicWords,
    shiftTutorialStep,
    currentProduct,
    setCurrentProduct,
    currentModifiers,
    setCurrentModifiers,
    outputVisual,
    setOutputVisual,
    isProcessingServe,
    setIsProcessingServe,
    isAnyItemDepleted,
    resetEngine,
    getIngredientId,
    getStockCount,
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
    clearTrash,
  };
}
