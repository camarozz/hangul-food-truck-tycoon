import React, { useState, useEffect, useRef, useCallback, useLayoutEffect } from 'react';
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
import { TAG_TRANSLATION } from './serving/constants';
import { audio } from '../audioManager';
import { Clock } from 'lucide-react';
import { formatKoreanTimeWithHint, toSinoKorean, PolitenessLevel } from '../types';
import { getFrontViewAscii } from '../App';


export default function ServingStation() {
  const {
    money, day, reputation, currentLocation: location,
    inventory, truckConfig, activeMenu, gameSettings, hasSeenShopTutorial,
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
  const [isConfirmingApologize, setIsConfirmingApologize] = useState(false);
  const patienceRef = useRef(patience);
  const customerRef = useRef(customer);
  const spawnCustomerRef = useRef<() => void>(() => {});
  useLayoutEffect(() => { patienceRef.current = patience; customerRef.current = customer; spawnCustomerRef.current = spawn.spawnCustomer; });

  const abortTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const totalEarned = useRef(0);
  const totalRep = useRef(0);
  const [shiftStats, setShiftStats] = useState({ served: 0, perfect: 0, trashed: 0, moneyEarned: 0, repEarned: 0, tips: 0 });
  const [vibeCheck, setVibeCheck] = useState<{ stars: number, dialogue: string, ascii: string, tip: number, speed: 'SLOW' | 'FAST' } | null>(null);

  const greeting = useGreeting({
    customer,
    servingPhase,
    setServingPhase,
    setOrderQueue,
    setActiveQueueIndex,
    setPatience
  });

  const spawn = useCustomerSpawn({
    day,
    reputation,
    location,
    hasSeenShopTutorial,
    activeMenu,
    customer,
    ruinedDish: false,
    isMachineOnFire: false,
    setCustomer,
    setOrderQueue,
    setServingPhase,
    setPatienceMultiplier,
    setPatience,
    setActiveQueueIndex,
    setCurrentGreetings: greeting.setCurrentGreetings,
    servedCount: shiftStats.served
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
    spawnCustomerRef: spawnCustomerRef,
    autoSOV: gameSettings.autoSOV,
    customer,
    location,
    setPatienceMultiplier,
    setLastGreetingWasPerfect: greeting.setLastGreetingWasPerfect
  });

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

  const handleApologizeClick = () => {
    if (!isConfirmingApologize) {
      setIsConfirmingApologize(true);
      setTimeout(() => setIsConfirmingApologize(false), 3000);
      return;
    }
    setIsConfirmingApologize(false);
    cooking.setFeedback({ message: '죄송합니다, 재고가 부족합니다. [-1 REP]', type: 'error' });
    totalRep.current -= 1;
    setShiftStats(prev => ({ ...prev, repEarned: prev.repEarned - 1 }));
    setCustomer(null);
    setOrderQueue([]);
    cooking.resetEngine();
    setTimeout(() => cooking.setFeedback(null), 2000);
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
          description: "Assemble the foundation: [고기] [에서] [굽다]"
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
          description: "Foundation first: [고기] [에서] [굽다]"
        };
      }
      return {
        title: "PHASE 2: INFINITE GARNISH",
        message: "Place the [버거], then add Spicy Sauce (매운 소스) using [를] and [넣다].",
        description: "Build the sentence: [버거] [매운 소스를] [넣다]"
      };
    }
    return { title: "SYSTEM_IDLE", message: "Awaiting next operator input...", description: "" };
  };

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
  const usedSlots = cooking.slots.filter(s => s !== null).length;

  const showTutorialPanel = !hasSeenShopTutorial && (
    (spawn.isTutorialSpawnPaused && !customer) ||
    (customer && servingPhase === 'GREETING' && (shiftStats.served === 0 || shiftStats.served === 1 || shiftStats.served === 2)) ||
    (customer && servingPhase === 'QUEUE' && shiftStats.served === 0 && !orderQueue.every(i => i.isCompleted)) ||
    (servingPhase === 'COOKING' && (spawn.shiftTutorialStep === 1 || spawn.shiftTutorialStep === 2) && !orderQueue.every(i => i.isCompleted))
  );

  return (
    <div className="space-y-2 font-mono h-screen max-h-screen bg-[#0c0c0c] text-terminal/80 p-2 sm:p-4 overflow-hidden flex flex-col relative select-none">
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

      <div className="flex justify-between items-end border-b-2 border-terminal pb-2 shrink-0 gap-4 overflow-hidden">
        <div className="flex flex-col min-w-0">
          <span className="font-bold uppercase tracking-widest text-xs whitespace-nowrap truncate" style={{ color: 'var(--terminal-color)' }}>[ K-BITE EXPRESS ] (Open for Business)</span>
          <span className="text-[10px] opacity-60 whitespace-nowrap truncate">DAY: {day.toString().padStart(3, '0')} | FUNDS: {money.toLocaleString()}₩ ({toSinoKorean(money)}) | REP: {'★'.repeat(Math.max(0, Math.min(5, Math.floor(reputation / 20))))}{'☆'.repeat(Math.max(0, 5 - Math.floor(reputation / 20)))}</span>
        </div>
        <div className="flex flex-col items-end min-w-0 shrink-0">
          <div className="flex items-center space-x-2 whitespace-nowrap">
            <Clock size={14} className={`shrink-0 ${rushHour ? 'text-red-500 animate-pulse' : ''}`} />
            <span className={`font-bold text-xs ${rushHour ? 'text-red-500' : ''}`}>{formatKoreanTimeWithHint(gameTime)}</span>
          </div>
          <div className="text-[9px] opacity-50 uppercase">
            {rushHour ? `[ ${rushHour.label} ]` : location ? `[ STATUS: ${location.koName} LULL ]` : ''}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 shrink-0">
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
          isAnyItemDepleted={orderQueue.some(item => cooking.isStockDepletedForOrder(item))}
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
        dynamicOutputWords={cooking.dynamicWords.map(w => w.text)}
        status={cooking.status}
        isProcessingServe={cooking.isProcessingServe}
        isStockDepletedForOrder={cooking.isStockDepletedForOrder}
        handleGreeting={greeting.handleGreeting as any}
        setFeedback={cooking.setFeedback}
        setActiveQueueIndex={setActiveQueueIndex as any}
        setServingPhase={setServingPhase as any}
        unlockedRecipes={[]}
        hasFryer={true}
        hasBeverageStation={true}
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

      <div className="relative min-h-[160px] shrink-0">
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
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 20 }}
              className="grid grid-cols-1 md:grid-cols-5 gap-4 h-full"
            >
              <div className="md:col-span-3 h-full">
                {(spawn.shiftTutorialStep > 0 && orderQueue.length > 0 && orderQueue.every(i => i.isCompleted === true)) ? (
                  <div className="h-full border border-terminal/30 bg-[#0c0c0c] flex items-center justify-center font-mono">
                    <div className="text-center space-y-4">
                      <div className="text-green-500 font-bold text-xl animate-pulse uppercase tracking-widest">[ VERIFICATION CODE: SOV_APPROVED ]</div>
                      <div className="text-terminal/60 text-sm">Please hit [ SERVE ] to finalize the test.</div>
                    </div>
                  </div>
                ) : (
                  <InventoryPanel inventory={inventory} usedSlots={usedSlots} activeMenu={activeMenu} />
                )}
              </div>
              <div className="md:col-span-2 terminal-border p-3 flex flex-col bg-[#0c0c0c] h-full">
                <div className="font-bold border-b border-terminal/30 pb-1 mb-2 text-[10px] uppercase tracking-widest opacity-70">
                  [ OPERATOR PANEL ]
                </div>
                <div className="flex flex-row gap-4 h-full items-stretch">
                  <div className="flex flex-col gap-2 flex-1 justify-center">
                    {(!hasSeenShopTutorial && day === 0) ? (
                      <button
                        disabled
                        className="terminal-border border-gray-800 text-gray-600 bg-gray-900/10 px-2 py-1.5 text-xs font-bold uppercase tracking-widest cursor-not-allowed w-full h-full max-h-[3rem]"
                      >
                        ABORT LOCKED
                      </button>
                    ) : (
                      <button
                        onClick={handleAbortClick}
                        className="terminal-border border-red-900 text-red-500 bg-red-900/20 px-2 py-1.5 text-xs hover:bg-red-900/40 hover:text-red-400 font-bold uppercase tracking-widest transition-colors w-full h-full max-h-[3rem]"
                      >
                        {isConfirmingAbort ? '[ CONFIRM ABORT? ]' : 'ABORT SHIFT'}
                      </button>
                    )}
                    {customer && (
                      <button
                        onClick={handleApologizeClick}
                        className="terminal-border border-yellow-900 text-yellow-500 bg-yellow-900/20 px-1 py-1.5 text-[10px] hover:bg-yellow-900/40 hover:text-yellow-400 font-bold uppercase tracking-widest transition-colors w-full h-full max-h-[3rem] flex items-center justify-center whitespace-nowrap"
                      >
                        {isConfirmingApologize ? 'CONFIRM APOLOGY?' : 'APOLOGIZE'}
                      </button>
                    )}
                  </div>
                  <div className="flex-1 border-l border-terminal/30 pl-4 flex items-center justify-center">
                    <button
                      disabled={!customer || (servingPhase as any) !== 'SERVE'}
                      className="group relative border-2 border-terminal bg-terminal/10 p-2 text-terminal uppercase tracking-widest flex items-center justify-center font-bold text-lg hover:bg-terminal hover:text-[#0c0c0c] transition-all w-full h-full disabled:opacity-30 disabled:hover:bg-terminal/10 disabled:hover:text-terminal"
                      onClick={() => {
                    audio.playSFX('CASH_REGISTER');
                    const finalTip = Math.floor(totalEarned.current * (patience > 60 ? 0.2 : 0.08));
                    totalEarned.current += finalTip;
                    setShiftStats(prev => ({
                      ...prev,
                      tips: prev.tips + finalTip,
                      served: prev.served + 1,
                      perfect: greeting.lastGreetingWasPerfect ? prev.perfect + 1 : prev.perfect
                    }));
                    setTimeout(() => {
                      setCustomer(null);
                      setOrderQueue([]);
                      cooking.resetEngine();
                      if (!hasSeenShopTutorial) {
                         if (shiftStats.served === 2) {
                            setIsShiftSummaryOpen(true);
                         }
                      }
                    }, 800);
                  }}
                >
                  <span className="group-hover:scale-110 transition-transform">SERVE</span>
                    </button>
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
