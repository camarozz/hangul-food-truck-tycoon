import React, { useState, useEffect, useRef, useMemo, useCallback, useLayoutEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useGame } from '../context/GameContext';
import { ShiftSummaryPopup } from './serving/ShiftSummaryPopup';
import SceneStage from './serving/SceneStage';
import OrderTicket from './serving/OrderTicket';
import { AutomationEngine } from './serving/AutomationEngine';
import TutorialPanel from './serving/TutorialPanel';
import { InventoryPanel } from './serving/InventoryPanel';
import { useGreeting } from './serving/hooks/useGreeting';
import { useCustomerSpawn } from './serving/hooks/useCustomerSpawn';
import { useCookingEngine } from './serving/hooks/useCookingEngine';
import { audio } from '../audioManager';
import { AlertCircle, Clock } from 'lucide-react';
import { formatKoreanTimeWithHint, toSinoKorean } from '../types';
import { getFrontViewAscii } from '../App';
import { calculateUsedSlotsRust } from '../lib/coreBridge';

export default function ServingStation() {
  const {
    money, day, reputation, currentLocation: location,
    inventory, truckConfig, hasFryer, hasBeverageStation, unlockedRecipes,
    activeMenu, gameSettings, hasSeenShopTutorial,
    customer, setCustomer,
    orderQueue, setOrderQueue,
    servingPhase, setServingPhase,
    activeQueueIndex, setActiveQueueIndex,
    setInventory: onUpdateInventory,
    handleServingComplete: onComplete
  } = useGame();

  const isColorSettingUnlocked = gameSettings.isColorSettingUnlocked;

  const [patience, setPatience] = useState(100);
  const [patienceMultiplier, setPatienceMultiplier] = useState(1.0);
  const [gameTime, setGameTime] = useState(location?.openTime || 660);
  const [isShiftSummaryOpen, setIsShiftSummaryOpen] = useState(false);
  const [isConfirmingAbort, setIsConfirmingAbort] = useState(false);
  const patienceRef = useRef(patience);
  const customerRef = useRef(customer);
  const spawnCustomerRef = useRef<() => void>(() => {});

  const abortTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const totalEarned = useRef(0);
  const totalRep = useRef(0);
  const [shiftStats, setShiftStats] = useState({ served: 0, perfect: 0, trashed: 0, moneyEarned: 0, repEarned: 0, tips: 0 });
  const [vibeCheck] = useState<{ stars: number, dialogue: string, ascii: string, tip: number, speed: 'SLOW' | 'FAST' } | null>(null);

  const greeting = useGreeting({
    customer,
    servingPhase,
    setServingPhase,
    setOrderQueue,
    setActiveQueueIndex,
    setPatience
  });

  const cooking = useCookingEngine({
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
    autoSOV: gameSettings.autoSOV,
    customer,
    location,
    setPatienceMultiplier,
    setLastGreetingWasPerfect: greeting.setLastGreetingWasPerfect
  });

  const spawn = useCustomerSpawn({
    day,
    reputation,
    location,
    hasSeenShopTutorial,
    activeMenu,
    customer,
    ruinedDish: cooking.ruinedDish,
    isMachineOnFire: cooking.isMachineOnFire,
    setCustomer,
    setOrderQueue,
    setServingPhase,
    setPatienceMultiplier,
    setPatience,
    setActiveQueueIndex,
    setCurrentGreetings: greeting.setCurrentGreetings,
    servedCount: shiftStats.served
  });

  useLayoutEffect(() => {
    patienceRef.current = patience;
    customerRef.current = customer;
    spawnCustomerRef.current = spawn.spawnCustomer;
  });

  const handleCustomerLeave = useCallback(() => {
    audio.playSFX('CUSTOMER_ANGRY');
    cooking.setFeedback({ message: 'CUSTOMER LEFT ANGRY! Reputation -5', type: 'error' });
    totalRep.current -= 5;
    setShiftStats(prev => ({ ...prev, repEarned: prev.repEarned - 5 }));
    setCustomer(null);
    setOrderQueue([]);
    cooking.resetEngine();
    cooking.setIsProcessingServe(false);
    setTimeout(() => cooking.setFeedback(null), 2000);
  }, [cooking.resetEngine, cooking.setFeedback, cooking.setIsProcessingServe, setCustomer, setOrderQueue]);

  // Patience Timer (Restored from v1.5.1b)
  useEffect(() => {
    if (customer && !vibeCheck) {
      const timer = setInterval(() => {
        let isPatienceOut = false;
        setPatience(prev => {
          if (prev <= 0) {
            isPatienceOut = true;
            return 0;
          }
          return prev - 1;
        });

        if (isPatienceOut) {
          clearInterval(timer);
          handleCustomerLeave();
        }
      }, 1000 / patienceMultiplier);
      return () => clearInterval(timer);
    }
  }, [customer, vibeCheck, patienceMultiplier, handleCustomerLeave]);

  // Dev Mode Shortcuts (Restored from v1.5.1b)
  useEffect(() => {
    const handleAutoCook = () => {
      try {
        if (!customer) return;

        let finalVisual = '[🍔]';
        cooking.setCurrentProduct('burger');
        cooking.setCurrentModifiers([]);

        if (customer.order === 'cheeseburger') finalVisual = '[🍔 (Cheese)]';
        if (customer.order === 'fries') cooking.setCurrentProduct('fries');

        if (customer.modifiers.some(m => m.includes('매운 소스'))) {
          finalVisual = '[🍔 (Spicy)]';
          cooking.setCurrentModifiers(['spicy']);
        } else if (customer.modifiers.some(m => m.includes('양파'))) {
          finalVisual = '[🍔 (Onion)]';
          cooking.setCurrentModifiers(['onion']);
        }

        cooking.setOutputVisual(finalVisual);
        cooking.setStatus('SUCCESS');
        cooking.setFeedback({ message: 'DEV: AUTO-COOK SUCCESS!', type: 'success' });
        setOrderQueue(prev => prev.map(item => ({
          ...item,
          isCompleted: true,
          completed: true,
          cookedResult: finalVisual
        })));
        setServingPhase('QUEUE');

        setTimeout(() => {
          cooking.setFeedback(null);
          cooking.setStatus('IDLE');
        }, 1000);
      } catch (error) {
        console.error("DEV: Auto-cook failed", error);
        cooking.setFeedback({ message: 'DEV: AUTO-COOK FAILED!', type: 'error' });
        setTimeout(() => {
          cooking.setFeedback(null);
          cooking.setStatus('IDLE');
        }, 1000);
      }
    };

    const handleEndShift = () => {
      setGameTime(location?.closeTime || 1320);
    };

    window.addEventListener('dev-auto-cook', handleAutoCook);
    window.addEventListener('dev-end-shift', handleEndShift);
    return () => {
      window.removeEventListener('dev-auto-cook', handleAutoCook);
      window.removeEventListener('dev-end-shift', handleEndShift);
    };
  }, [customer, location]);

  const handleTransmitData = () => {
    setIsShiftSummaryOpen(false);
    onComplete(
      totalEarned.current,
      totalRep.current,
      {
        wrongParticles: cooking.sessionWrongParticles,
        perfectStreak: cooking.sessionPerfectStreak
      }
    );
    totalEarned.current = 0;
    totalRep.current = 0;
    setShiftStats({ served: 0, perfect: 0, trashed: 0, moneyEarned: 0, repEarned: 0, tips: 0 });
    cooking.setSessionWrongParticles(0);
    cooking.setSessionPerfectStreak(0);
    cooking.resetEngine();
    setCustomer(null);
    setOrderQueue([]);
    setActiveQueueIndex(0);
  };

  const handleAbortClick = () => {
    if (!isConfirmingAbort) {
      setIsConfirmingAbort(true);
      abortTimeoutRef.current = setTimeout(() => {
        setIsConfirmingAbort(false);
      }, 3000);
    } else {
      if (abortTimeoutRef.current) clearTimeout(abortTimeoutRef.current);
      setIsShiftSummaryOpen(true);
      setIsConfirmingAbort(false);
      setCustomer(null);
      setOrderQueue([]);
    }
  };

  const handleApologize = () => {
    cooking.setFeedback({ message: '죄송합니다, 재료가 없습니다 (Sorry, out of stock)', type: 'error' });
    totalRep.current -= 1;
    setShiftStats(prev => ({ ...prev, repEarned: prev.repEarned - 1 }));
    setCustomer(null);
    setOrderQueue([]);
    cooking.resetEngine();
    cooking.setIsProcessingServe(false);
    setTimeout(() => cooking.setFeedback(null), 2000);
  };

  const handleFinalServe = () => {
    if (!customer) return;
    if (!orderQueue.every(item => item.isCompleted)) {
      audio.playSFX('UI_ERROR');
      cooking.setFeedback({ message: 'ERROR: FINISH ALL ITEMS IN QUEUE FIRST!', type: 'error' });
      return;
    }

    audio.playSFX('CASH_REGISTER');
    cooking.setIsProcessingServe(true);

    // Final tip based on overall patience
    const finalTip = Math.floor(totalEarned.current * (patience > 60 ? 0.2 : 0.08));

    totalEarned.current += finalTip;
    setShiftStats(prev => ({
      ...prev,
      tips: prev.tips + finalTip,
      served: prev.served + 1,
      perfect: greeting.lastGreetingWasPerfect ? prev.perfect + 1 : prev.perfect
    }));

    setTimeout(() => {
      const newServedCount = shiftStats.served + 1;
      if (!hasSeenShopTutorial && newServedCount >= 3) {
        // End tutorial shift exactly after 3rd serve
        setIsShiftSummaryOpen(true);
        cooking.setIsProcessingServe(false);
      } else {
        setCustomer(null);
        setOrderQueue([]);
        cooking.resetEngine();
        cooking.setIsProcessingServe(false);
      }
    }, 800);
  };

  const getInstructorContent = () => {
    const isCooked = cooking.currentProduct === 'burger';
    if (spawn.shiftTutorialStep === 1) {
      return {
        title: "PHASE 1: BASIC SOV",
        message: "고기를 그릴에 굽다",
        description: "Follow the highlighted words exactly. The machine requires specific particles to function."
      };
    }
    if (spawn.shiftTutorialStep === 2) {
      if (!isCooked) {
        return {
          title: "PHASE 1: BASE ASSEMBLY",
          message: "Multi-step orders require a base first. Grill the meat.",
          description: "Assemble the foundation: [고기를] [그릴에서] [굽다]"
        };
      }
      return {
        title: "PHASE 2: FINITE GARNISH",
        message: "Place the [버거] in the first slot. Then add Onion using the particle [를] and the verb 'To Add' [넣다].",
        description: "Build the sentence: [버거] [양파를] [넣다]"
      };
    }
    if (spawn.shiftTutorialStep === 3) {
      if (!isCooked) {
        return {
          title: "PHASE 1: BASE ASSEMBLY",
          message: "Start by grilling the base meat.",
          description: "Foundation first: [고기를] [그릴에서] [굽다]"
        };
      }
      return {
        title: "PHASE 2: INFINITE GARNISH",
        message: "Place the [버거], then add Spicy Sauce (∞) using [를] and [넣다].",
        description: "Build the sentence: [버거] [매운 소스를] [넣다]"
      };
    }
    return { title: "SYSTEM_IDLE", message: "Awaiting next operator input...", description: "" };
  };

  const dynamicOutputWords = useMemo(() => {
    if (cooking.ruinedDish) return ['[', '🗑️', ']'];
    if (!cooking.currentProduct && cooking.status !== 'SUCCESS') return ['[', ' ', ']'];

    if (cooking.outputVisual && cooking.outputVisual !== '[🍔]' && !cooking.currentProduct) {
      return cooking.outputVisual.split(' ').filter(Boolean);
    }

    let icon = "🍔";
    if (cooking.currentProduct === 'fries') icon = "🍟";
    else if (cooking.currentProduct === 'soda') icon = "🥤";
    else if (cooking.currentProduct === 'juice') icon = "🧃";
    else if (cooking.currentProduct === 'cheeseburger') icon = "🧀🍔";
    else if (cooking.currentProduct === 'kimchiburger') icon = "🥬🍔";

    if (cooking.currentModifiers.includes('onion')) icon += "🧅";
    if (cooking.currentModifiers.includes('spicy')) icon += "🌶️";

    return [`[`, icon, `]`];
  }, [cooking.ruinedDish, cooking.currentProduct, cooking.status, cooking.currentModifiers, cooking.outputVisual]);

  useEffect(() => {
    if (isShiftSummaryOpen) return;
    if (!hasSeenShopTutorial && day === 0) return;

    const timer = setInterval(() => {
      let isClosing = false;
      setGameTime(prev => {
        const next = (prev + 1) % 1440;
        if (location && next === location.closeTime) {
          isClosing = true;
        }
        return next;
      });

      if (isClosing) {
        clearInterval(timer);
        setIsShiftSummaryOpen(true);
      }
    }, 300);

    return () => clearInterval(timer);
  }, [location, isShiftSummaryOpen, hasSeenShopTutorial, day]);

  const rushHour = location?.rushHours?.find(rh => gameTime >= rh.start && gameTime <= rh.end);
  const usedSlots = calculateUsedSlotsRust(inventory);
  const isAnyItemDepleted = cooking.isAnyItemDepleted;

  const showTutorialPanel = !hasSeenShopTutorial && (
    (spawn.isTutorialSpawnPaused && !customer) ||
    (customer && servingPhase === 'GREETING' && (shiftStats.served === 0 || shiftStats.served === 1 || shiftStats.served === 2)) ||
    (customer && servingPhase === 'QUEUE' && shiftStats.served === 0 && !orderQueue.every(i => i.isCompleted)) ||
    (servingPhase === 'COOKING' && (spawn.shiftTutorialStep === 1 || spawn.shiftTutorialStep === 2) && !orderQueue.every(i => i.isCompleted))
  );

  return (
    <div className="space-y-2 font-mono text-sm min-h-screen h-auto flex flex-col pb-8 relative">
      <AnimatePresence>
        {isShiftSummaryOpen && (
          <ShiftSummaryPopup 
            stats={shiftStats} 
            onNext={handleTransmitData} 
            day={day} 
            isColorSettingUnlocked={isColorSettingUnlocked} 
          />
        )}
      </AnimatePresence>

      {/* Header */}
      <div className="border-y-2 border-terminal py-1 flex justify-between items-center px-4 bg-[#0c0c0c] shrink-0" style={{ color: 'var(--terminal-color)' }}>
        <div className="flex flex-col">
          <span className="font-bold uppercase tracking-widest text-xs">[ K-BITE EXPRESS ] (Open for Business)</span>
          <span className="text-[10px] opacity-60">DAY: {day.toString().padStart(3, '0')} | FUNDS: {money.toLocaleString()}₩ ({toSinoKorean(money)}) | REP: {'★'.repeat(Math.max(0, Math.min(5, Math.floor(reputation / 20))))}{'☆'.repeat(Math.max(0, 5 - Math.floor(reputation / 20)))}</span>
        </div>
        <div className="flex flex-col items-end">
          <div className="flex items-center space-x-2">
            <Clock size={14} className={rushHour ? 'text-red-500 animate-pulse' : ''} />
            <span className={`font-bold ${rushHour ? 'text-red-500' : ''}`}>{formatKoreanTimeWithHint(gameTime)}</span>
          </div>
          <div className="text-[9px] opacity-50 uppercase">
            {rushHour ? `[ ${rushHour.label} ]` : location ? `[ STATUS: ${location.koName} LULL ]` : ''}
          </div>
        </div>
      </div>

      {/* Main Area */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <SceneStage 
          location={location}
          truckConfig={truckConfig}
          truckAscii={getFrontViewAscii(truckConfig).replace(/^\n/, '').trimEnd().split('\n')}
          customer={customer}
          activeMenu={activeMenu}
          servingPhase={servingPhase as any}
        />
        <OrderTicket 
          customer={customer}
          servingPhase={servingPhase as any}
          patience={patience}
          shiftTutorialStep={spawn.shiftTutorialStep}
          isAnyItemDepleted={isAnyItemDepleted}
          feedback={cooking.feedback}
        />
      </div>

      <AutomationEngine 
        customer={customer}
        servingPhase={servingPhase as any}
        activeQueueIndex={activeQueueIndex}
        orderQueue={orderQueue}
        currentProduct={cooking.currentProduct}
        isMachineOnFire={cooking.isMachineOnFire}
        idleThought={spawn.idleThought}
        greetingFeedback={greeting.greetingFeedback}
        hasSeenShopTutorial={hasSeenShopTutorial}
        currentGreetings={greeting.currentGreetings}
        romanizationEnabled={gameSettings.romanization}
        slots={cooking.slots}
        cogs={cooking.cogs}
        ruinedDish={cooking.ruinedDish}
        dynamicOutputWords={dynamicOutputWords}
        status={cooking.status}
        isProcessingServe={cooking.isProcessingServe}
        isStockDepletedForOrder={cooking.isStockDepletedForOrder}
        handleGreeting={greeting.handleGreeting as any}
        setFeedback={cooking.setFeedback}
        setActiveQueueIndex={setActiveQueueIndex as any}
        setServingPhase={setServingPhase as any}
        unlockedRecipes={unlockedRecipes}
        hasFryer={hasFryer}
        hasBeverageStation={hasBeverageStation}
        shiftTutorialStep={spawn.shiftTutorialStep}
        autoSOV={gameSettings.autoSOV}
        selectedWord={cooking.selectedWord}
        selectedCog={cooking.selectedCog}
        dynamicWords={cooking.dynamicWords}
        handleWordTileClick={cooking.handleWordTileClick}
        getStockCount={cooking.getStockCount}
        clearTrash={cooking.clearTrash}
        handleSlotClick={cooking.handleSlotClick}
        handleCogSlotClick={cooking.handleCogSlotClick}
        checkAutomation={cooking.checkAutomation}
        handleCogTileClick={cooking.handleCogTileClick}
      />

      {/* Bottom Panels - Synchronized with Tutorial Mode (Restored to v1.5.1b) */}
      <div className="relative">
        <AnimatePresence mode="wait">
          {showTutorialPanel ? (
            <TutorialPanel 
              shiftTutorialStep={spawn.shiftTutorialStep}
              servingPhase={servingPhase as any}
              hasSeenShopTutorial={hasSeenShopTutorial}
              getInstructorContent={getInstructorContent}
              customer={customer}
              isTutorialSpawnPaused={spawn.isTutorialSpawnPaused}
              setIsTutorialSpawnPaused={spawn.setIsTutorialSpawnPaused}
              spawnCustomer={() => spawn.spawnCustomer()}
              shiftStats={shiftStats}
              location={location}
              orderQueue={orderQueue}
              currentProduct={cooking.currentProduct || ''}
            />
          ) : (
            <motion.div 
              key="bottom-panels"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="grid grid-cols-1 md:grid-cols-2 gap-4"
            >
              {/* Inventory / Prep */}
              {spawn.shiftTutorialStep > 0 && orderQueue.length > 0 && orderQueue.every(i => i.isCompleted) ? (
                <div className="bg-yellow-500 text-black p-3 border-2 border-black font-bold shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] flex flex-col justify-center bg-[linear-gradient(rgba(0,0,0,0.05)_50%,transparent_50%)] bg-[length:100%_2px]">
                  <div className="flex items-center gap-2 border-b-2 border-black/20 pb-1 mb-2">
                    <AlertCircle size={16} className="shrink-0" />
                    <div className="uppercase tracking-[0.2em] text-xs">[ VERIFICATION ]</div>
                  </div>
                  <div className="text-[10px] leading-tight space-y-1">
                    <p>Items <span className="text-green-800 font-black">[ READY ]</span>.</p>
                    <p>Click <span className="font-black animate-pulse">[ SERVE (제공) ]</span> to complete transaction.</p>
                    <p className="opacity-70 text-[8px] italic mt-1">*Missing items? Use APOLOGIZE.*</p>
                  </div>
                </div>
              ) : (
                <InventoryPanel inventory={inventory} usedSlots={usedSlots} activeMenu={activeMenu} />
              )}

              {/* Operator Panel */}
              <div className="terminal-border p-3 bg-[#0c0c0c] space-y-1 shrink-0">
                <div className="font-bold border-b border-terminal/30 pb-1 uppercase tracking-widest text-[10px]">
                  [ OPERATOR PANEL ]
                </div>
                <div className="space-y-4 py-2">
                  <div className="flex justify-center space-x-4 pt-2">
                    {(!hasSeenShopTutorial && day === 0) ? (
                      <button 
                        disabled
                        className="px-4 py-1 border text-[10px] uppercase font-bold border-gray-800 text-gray-600 cursor-not-allowed"
                      >
                        [ ABORT LOCKED ]
                      </button>
                    ) : (
                      <button 
                        onClick={handleAbortClick}
                        className={`px-4 py-1 border text-[10px] uppercase font-bold transition-all ${
                          isConfirmingAbort 
                            ? 'border-red-500 bg-red-600 text-white animate-pulse scale-110 shadow-[0_0_15px_rgba(255,0,0,0.5)]' 
                            : isAnyItemDepleted 
                              ? 'border-red-500 bg-red-900/40 text-red-400 animate-pulse' 
                              : 'border-red-500/30 text-red-500 hover:bg-red-500/10'
                        }`}
                      >
                        {isConfirmingAbort ? '[ CONFIRM ABORT? ]' : '[ ABORT SHIFT ]'}
                      </button>
                    )}
                    {isAnyItemDepleted ? (
                      <button 
                        onClick={handleApologize}
                        className="px-8 py-1 font-bold text-[10px] tracking-widest bg-yellow-600 text-black hover:bg-yellow-500 transition-all uppercase"
                      >
                        [ APOLOGIZE (죄송합니다) ]
                      </button>
                    ) : (
                      <button 
                        onClick={handleFinalServe}
                        disabled={!customer || cooking.isProcessingServe || !orderQueue.every(i => i.isCompleted === true)}
                        className={`px-8 py-1 font-bold text-[10px] tracking-widest transition-all ${!customer || cooking.isProcessingServe || !orderQueue.every(i => i.isCompleted === true) ? 'bg-gray-800 text-gray-500' : 'bg-terminal text-[#0c0c0c] hover:scale-105 animate-pulse'}`}
                      >
                        {cooking.isProcessingServe ? '[ PROCESSING... ]' : '[ SERVE (제공) ]'}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
