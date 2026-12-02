import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { AlertCircle, CheckCircle2, Trash2 } from 'lucide-react';
import { Word, OrderQueueItem, Customer } from '../../types';
import { FIRE_ASCII, RUINED_DISH_ASCII } from './constants';
import { useGameData } from '../../context/DataContext';

export interface AutomationEngineProps {
  customer: Customer | null;
  servingPhase: any;
  activeQueueIndex: number | null;
  orderQueue: OrderQueueItem[];
  currentProduct: string | null;
  isMachineOnFire: boolean;
  idleThought: string;
  greetingFeedback: string | null;
  hasSeenShopTutorial: boolean;
  currentGreetings: {
    formal: { ko: string; en: string };
    polite: { ko: string; en: string };
    casual: { ko: string; en: string };
  };
  romanizationEnabled: boolean;
  slots: (Word | null)[];
  cogs: (Word | null)[];
  ruinedDish: boolean;
  dynamicOutputWords: string[];
  status: string;
  isProcessingServe: boolean;
  isStockDepletedForOrder: (item: OrderQueueItem) => boolean;
  handleGreeting: (type: string) => void;
  setFeedback: any;
  setActiveQueueIndex: any;
  setServingPhase: any;
  unlockedRecipes: string[];
  hasFryer: boolean;
  hasBeverageStation: boolean;
  shiftTutorialStep: number;
  autoSOV: boolean;
  selectedWord: Word | null;
  selectedCog: Word | null;
  dynamicWords: Word[];
  handleWordTileClick: (word: Word) => void;
  getStockCount: (word: Word) => number;
  clearTrash: () => void;
  handleSlotClick: (e: React.MouseEvent, i: number) => void;
  handleCogSlotClick: (e: React.MouseEvent, i: number) => void;
  checkAutomation: () => void;
  handleCogTileClick: (cog: Word) => void;
}

export const AutomationEngine = React.memo(({
  customer,
  servingPhase,
  activeQueueIndex,
  orderQueue,
  currentProduct,
  isMachineOnFire,
  idleThought,
  greetingFeedback,
  hasSeenShopTutorial,
  currentGreetings,
  romanizationEnabled,
  slots,
  cogs,
  ruinedDish,
  dynamicOutputWords,
  status,
  isProcessingServe,
  isStockDepletedForOrder,
  handleGreeting,
  setFeedback,
  setActiveQueueIndex,
  setServingPhase,
  unlockedRecipes,
  hasFryer,
  hasBeverageStation,
  shiftTutorialStep,
  autoSOV,
  selectedWord,
  selectedCog,
  dynamicWords,
  handleWordTileClick,
  getStockCount,
  clearTrash,
  handleSlotClick,
  handleCogSlotClick,
  checkAutomation,
  handleCogTileClick
}: AutomationEngineProps) => {
  const { data: gameData } = useGameData();
  const ENGINE_WORDS = gameData?.sovWords || [];

  return (
    <div className="terminal-border p-3 bg-[#0c0c0c] space-y-2 h-auto flex flex-col shrink-0">
      <div className="font-bold border-b border-terminal/30 pb-1 uppercase tracking-widest text-[10px] flex justify-between shrink-0">
        <span>
          {!customer 
            ? '[ SYSTEM IDLE ] (AWAITING NEXT TARGET)'
            : servingPhase === 'GREETING' 
              ? '[ CUSTOMER INTERACTION ] (GREETING REQUIRED)' 
              : (servingPhase === 'QUEUE' || servingPhase === 'SERVE')
                ? '[ ORDER QUEUE ] (SELECT ITEM TO PREPARE)'
                : (activeQueueIndex !== null && (orderQueue[activeQueueIndex]?.type === 'soda' || orderQueue[activeQueueIndex]?.type === 'juice'))
                ? '[ BEVERAGE STATION - SOV ]'
                : (activeQueueIndex !== null && orderQueue[activeQueueIndex]?.type === 'fries')
                ? '[ FRY STATION - SOV ]'
                : currentProduct === 'burger'
                ? '[ PREP STATION - SOV ]'
                : '[ GRILL STATION - SOV ]'}
        </span>
        {isMachineOnFire && <span className="text-red-500 animate-bounce">🔥 MACHINE ON FIRE! 🔥</span>}
      </div>

      {/* SELECT COMPONENT Section */}
      <div className="space-y-1 shrink-0">
        {!customer ? (
          <div className="flex flex-col items-center justify-center h-32 border border-terminal/10 bg-terminal/5">
            <div className="text-[10px] opacity-40 uppercase tracking-widest animate-pulse">Scanning for incoming signals...</div>
            <div className="text-[9px] font-mono text-terminal/60 mt-4 max-w-[250px] text-center italic">
              {idleThought}
            </div>
          </div>
        ) : servingPhase === 'GREETING' ? (
          <div className="space-y-2">
            <div className="text-[9px] opacity-50 uppercase">[ GREETING PHRASEBOOK ] :</div>
            
            {greetingFeedback ? (
              <motion.div 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="h-12 border border-terminal/20 bg-terminal/5 flex items-center justify-center font-bold text-xs"
              >
                {greetingFeedback}
              </motion.div>
            ) : (
              <div className="flex flex-col gap-2">
                <button 
                  onClick={() => handleGreeting('FORMAL')} 
                  className={`px-4 py-2 border text-sm font-bold transition-all text-left flex items-center gap-3 ${
                    !hasSeenShopTutorial && customer?.type === 'VIP'
                      ? 'border-yellow-500 bg-yellow-500/20 text-yellow-500 animate-pulse shadow-[0_0_15px_rgba(234,179,8,0.3)] z-10'
                      : 'border-terminal/50 hover:bg-terminal/20'
                  }`}
                >
                  <span className={`px-2 py-0.5 border text-[10px] ${!hasSeenShopTutorial && customer?.type === 'VIP' ? 'bg-yellow-500/20 border-yellow-500/50 text-yellow-500' : 'bg-terminal/20 border-terminal/30'}`}>[ 1 ]</span>
                  <span>[ {currentGreetings.formal.ko} ]{romanizationEnabled ? ` (${currentGreetings.formal.en})` : ''}</span>
                </button>
                <button 
                  onClick={() => handleGreeting('POLITE')} 
                  className={`px-4 py-2 border text-sm font-bold transition-all text-left flex items-center gap-3 ${
                    !hasSeenShopTutorial && (customer?.type === 'STUDENT' || customer?.type === 'STANDARD')
                      ? 'border-yellow-500 bg-yellow-500/20 text-yellow-500 animate-pulse shadow-[0_0_15px_rgba(234,179,8,0.3)] z-10'
                      : 'border-terminal/50 hover:bg-terminal/20'
                  }`}
                >
                  <span className={`px-2 py-0.5 border text-[10px] ${!hasSeenShopTutorial && (customer?.type === 'STUDENT' || customer?.type === 'STANDARD') ? 'bg-yellow-500/20 border-yellow-500/50 text-yellow-500' : 'bg-terminal/20 border-terminal/30'}`}>[ 2 ]</span>
                  <span>[ {currentGreetings.polite.ko} ]{romanizationEnabled ? ` (${currentGreetings.polite.en})` : ''}</span>
                </button>
                <button 
                  onClick={() => handleGreeting('CASUAL')} 
                  className={`px-4 py-2 border text-sm font-bold transition-all text-left flex items-center gap-3 ${
                    !hasSeenShopTutorial && customer?.type === 'STUDENT'
                      ? 'border-yellow-500 bg-yellow-500/20 text-yellow-500 animate-pulse shadow-[0_0_15px_rgba(234,179,8,0.3)] z-10'
                      : 'border-terminal/50 hover:bg-terminal/20'
                  }`}
                >
                  <span className={`px-2 py-0.5 border text-[10px] ${!hasSeenShopTutorial && customer?.type === 'STUDENT' ? 'bg-yellow-500/20 border-yellow-500/50 text-yellow-500' : 'bg-terminal/20 border-terminal/30'}`}>[ 3 ]</span>
                  <span>[ {currentGreetings.casual.ko} ]{romanizationEnabled ? ` (${currentGreetings.casual.en})` : ''}</span>
                </button>
              </div>
            )}
          </div>
        ) : (servingPhase === 'QUEUE' || servingPhase === 'SERVE') ? (
          <div className="space-y-3 py-2">
            <div className="text-[9px] opacity-50 uppercase">[ ACTIVE ORDERS ] :</div>
            <div className="flex gap-4">
              {orderQueue.map((item, idx) => (
                <button
                  key={item.instanceId || `queue-item-${idx}-${item.type}`}
                  onClick={() => {
                    const itemDepleted = isStockDepletedForOrder(item);
                    if (itemDepleted && !item.isCompleted) {
                      setFeedback({ message: 'ERR: INSUFFICIENT INGREDIENTS FOR THIS ITEM.', type: 'error' });
                      setTimeout(() => setFeedback(null), 2000);
                    } else if (!item.isCompleted) {
                      setActiveQueueIndex(idx);
                      setServingPhase('COOKING');
                    }
                  }}
                  className={`w-24 h-24 border-2 flex flex-col items-center justify-center space-y-2 transition-all relative ${
                    item.isCompleted
                      ? 'border-terminal bg-terminal/20 cursor-default' 
                      : (!item.isCompleted && isStockDepletedForOrder(item))
                        ? 'border-red-500/80 bg-red-900/20 text-red-500'
                        : (shiftTutorialStep === 1 || shiftTutorialStep === 2)
                          ? 'border-yellow-500 bg-yellow-500/20 animate-pulse shadow-[0_0_15px_rgba(234,179,8,0.3)] z-10'
                          : 'border-terminal/30 hover:border-terminal hover:bg-terminal/10'
                  }`}
                >
                  {item.isCompleted ? (
                    <>
                      <CheckCircle2 className="text-terminal" size={32} />
                      <div className="flex justify-center items-center gap-[0.2rem] text-xl">
                        <span className="text-terminal">[</span>
                        <span>{(item.cookedResult || item.icon || '').replace(/[\[\]]/g, '').trim()}</span>
                        <span className="text-terminal">]</span>
                      </div>
                      <span className="text-[10px] font-bold">[ READY ]</span>
                    </>
                  ) : (
                    <>
                      <div className="flex justify-center items-center gap-[0.2rem] text-2xl" style={{ marginBottom: '-13px' }}>
                        <span className="text-terminal">[</span>
                        <span style={{ filter: 'opacity(0.35) grayscale(0.8)' }}>
                          {item.icon || '🍔'}
                        </span>
                        <span className="text-terminal">]</span>
                      </div>
                      <span className="text-center font-bold px-1 my-2" style={{ fontSize: '1.4rem', letterSpacing: '2px', marginBottom: '-2px' }}>
                        {item.name ? item.name.split(' ')[0] : item.itemId}
                      </span>
                      <span className="text-[8px] opacity-40">[ PENDING ]</span>
                    </>
                  )}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <>
            <div className="text-[9px] opacity-50 uppercase">[ SELECT COMPONENT ] {"->"} [ ASSIGN TO SLOT ]:</div>
            <div className="flex flex-wrap gap-1">
              {[...ENGINE_WORDS, ...dynamicWords].filter(w => {
                if (w.type === 'particle') return false;
                
                // Rule A: Only render if unlocked
                if ((w.text === '튀김기' || w.text === '감자' || w.text === '튀기다') && !hasFryer) return false;
                if ((w.text === '탄산음료' || w.text === '주스' || w.text === '컵' || w.text === '따르다') && !hasBeverageStation) return false;
                if (w.text === '치즈' && !unlockedRecipes.includes('cheeseburger')) return false;
                if (w.text === '김치' && !unlockedRecipes.includes('kimchiburger')) return false;
                
                // Phase Filtering
                const activeItem = activeQueueIndex !== null ? orderQueue[activeQueueIndex] : undefined;
                const itemType = activeItem?.type || activeItem?.itemId;
                const isAnyBurgerPhase2 = currentProduct === 'burger' || currentProduct === 'cheeseburger' || currentProduct === 'kimchiburger';
                
                let allowedWords: string[] = [];

                if (itemType === 'soda') {
                  allowedWords = ['컵', '탄산음료', '따르다'];
                } else if (itemType === 'juice') {
                  allowedWords = ['컵', '주스', '따르다'];
                } else if (itemType === 'fries') {
                  allowedWords = ['감자', '튀김기', '튀기다'];
                } else if (isAnyBurgerPhase2) {
                  allowedWords = ['버거', '양파', '매운 소스', '넣다'];
                  if (itemType === 'cheeseburger' && currentProduct === 'burger') allowedWords.push('치즈');
                  if (itemType === 'kimchiburger' && currentProduct === 'burger') allowedWords.push('김치');
                } else {
                  // Phase 1 for ALL burgers
                  allowedWords = ['고기', '그릴', '굽다'];
                }

                return allowedWords.includes(w.text);
              }).map(word => {
                const stock = word.type === 'object' ? getStockCount(word) : Infinity;
                const isEmpty = stock === 0;
                
                const isTutorialHighlight = shiftTutorialStep > 0 && (
                  (shiftTutorialStep === 1 && (word.text === '고기' || word.text === '그릴' || word.text === '굽다')) ||
                  (shiftTutorialStep === 2 && currentProduct === 'burger' && (word.text === '버거' || word.text === '양파' || word.text === '넣다'))
                );
                
                return (
                  <button
                    key={`word-${word.id}`}
                    disabled={isEmpty}
                    onClick={(e) => { e.stopPropagation(); handleWordTileClick(word); }}
                    className={`px-3 py-2 border text-base flex items-center space-x-2 transition-colors ${
                      isEmpty 
                        ? 'border-red-900 text-red-700 cursor-not-allowed pointer-events-none' 
                        : !autoSOV && selectedWord?.id === word.id
                          ? 'border-terminal bg-terminal/30 shadow-[0_0_10px_rgba(var(--terminal-color-rgb),0.4)]'
                          : isTutorialHighlight
                            ? 'border-yellow-500 bg-yellow-500/20 animate-pulse shadow-[0_0_10px_rgba(234,179,8,0.3)] z-10'
                            : 'border-terminal/30 hover:bg-terminal/10'
                    }`}
                  >
                    <span className="font-bold">
                      {word.icon && <span className="mr-1">[{word.icon}]</span>}
                      {word.text}
                    </span>
                    {romanizationEnabled && <span className="opacity-60 text-xs">({word.meaning})</span>}
                  </button>
                );
              })}
            </div>
          </>
        )}
      </div>

      {servingPhase === 'COOKING' && (
        <>
          <div className="flex-1 flex items-center justify-center py-2 bg-[#1a1a1a]/50 rounded border border-terminal/10 min-h-0">
            {ruinedDish ? (
              <div className="flex flex-col items-center space-y-2">
                <pre className="text-red-500 text-[10px] leading-tight animate-pulse">
                  {isMachineOnFire ? FIRE_ASCII : RUINED_DISH_ASCII}
                </pre>
                <button 
                  onClick={clearTrash}
                  className="flex items-center space-x-3 px-4 py-2 bg-red-600 text-white font-bold hover:bg-red-700 transition-all text-xs"
                >
                  <Trash2 size={14} />
                  <span>CLICK TO CLEAR TRASH</span>
                </button>
              </div>
            ) : (
              <div className="flex items-start justify-center gap-2 sm:gap-4 flex-wrap md:flex-nowrap w-full px-2">
                {[0, 2, 3].map((i) => (
                  <div key={`slot-${i}`} className="flex-1 min-w-[100px] max-w-[180px]">
                    <div className="flex flex-col items-center w-full">
                      <div 
                        className={`w-full h-20 border-[3px] bg-[#0c0c0c] flex flex-col items-center justify-center relative transition-all cursor-pointer shadow-[0_0_15px_rgba(var(--terminal-color-rgb),0.05)] ${
                          !autoSOV && selectedWord && !slots[i]
                            ? 'border-terminal animate-pulse shadow-[0_0_12px_rgba(var(--terminal-color-rgb),0.3)]'
                            : !autoSOV && selectedCog && slots[i] && !cogs[i]
                              ? 'border-yellow-400/60'
                              : 'border-terminal/30 hover:border-terminal/60'
                        }`}
                        onClick={(e) => handleSlotClick(e, i)}
                      >
                        {slots[i] ? (
                          <div className="flex flex-col items-center justify-center">
                            {slots[i]?.icon && <span className="text-xl sm:text-3xl mb-1">[{slots[i]?.icon}]</span>}
                            <span className="font-bold text-lg sm:text-2xl tracking-tight" style={{ color: 'var(--terminal-color)' }}>{slots[i]?.text}</span>
                          </div>
                        ) : (
                          <div className="flex flex-col items-center justify-center opacity-40">
                            <span className="text-[8px] sm:text-[10px] font-bold animate-pulse text-center px-1" style={{ color: 'var(--terminal-color)' }}>
                              {i === 3 ? '[ SELECT VERB ]' : i === 1 ? '[ SELECT LOC ]' : '[ SELECT NOUN ]'}
                            </span>
                          </div>
                        )}
                        
                        {/* Snap Point for Cog - 3-State Logic */}
                        {slots[i] && (
                          <div className="absolute -bottom-5 left-1/2 -translate-x-1/2 flex flex-col items-center">
                            <div className="h-3 w-0.5 bg-terminal/40" />
                            <div 
                              className={`w-12 h-6 border-2 bg-[#0c0c0c] rounded-sm flex items-center justify-center cursor-pointer shadow-lg transition-colors ${
                                !autoSOV && selectedCog && !cogs[i]
                                  ? 'border-yellow-400 shadow-[0_0_8px_rgba(250,204,21,0.4)]'
                                  : 'border-yellow-500/40 hover:border-yellow-500'
                              }`}
                              onClick={(e) => handleCogSlotClick(e, i)}
                            >
                              {cogs[i] ? (
                                <span className="text-[9px] font-bold text-yellow-500">{cogs[i]?.text}</span>
                              ) : (
                                <span className="text-[14px] text-yellow-500/30">+</span>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
                
                {/* Output Section - Fixed Width to prevent crushing */}
                <div className="flex-shrink-0 flex items-center justify-center min-w-[100px] self-center">
                  <div className="font-bold text-xl sm:text-2xl animate-pulse flex gap-1" style={{ color: 'var(--terminal-color)' }}>
                    <span>{"->"}</span>
                    {dynamicOutputWords.map((word, i) => (
                      <span key={i}>{word}</span>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="flex flex-col items-center py-2 space-y-2">
            <button
              onClick={checkAutomation}
              disabled={status === 'RUNNING' || ruinedDish || isProcessingServe}
              className={`px-6 py-2 border-2 font-bold text-xs tracking-widest transition-all ${
                status === 'RUNNING' || ruinedDish || isProcessingServe
                  ? 'border-gray-800 text-gray-500 cursor-not-allowed'
                  : 'border-terminal bg-terminal/10 text-terminal hover:bg-terminal hover:text-black shadow-[0_0_15px_rgba(var(--terminal-color-rgb),0.2)]'
              }`}
            >
              {status === 'RUNNING' ? '[ PROCESSING... ]' : '[ EXECUTE RECIPE (조리) ]'}
            </button>
          </div>

          <div className="flex justify-between items-center shrink-0">
            <div className="space-y-1">
              <div className="text-[8px] opacity-50 uppercase">
                {autoSOV ? 'SYSTEM INPUT (CLICK TO ASSIGN):' : `SYSTEM INPUT (${selectedWord ? `[${selectedWord.text}] SELECTED — CLICK A SLOT` : selectedCog ? `[${selectedCog.text}] SELECTED — CLICK A COG` : 'SELECT WORD, THEN CLICK SLOT'}):`}
              </div>
              <div className="flex flex-wrap gap-2">
                {ENGINE_WORDS.filter(w => {
                  if (w.type !== 'particle') return false;
                  if (w.text === '요' || w.text === '습니다') return false;
                  
                  const activeItem = activeQueueIndex !== null ? orderQueue[activeQueueIndex] : undefined;
                  const isSoda = activeItem?.type === 'soda' || activeItem?.type === 'juice';
                  
                  if (isSoda) return w.text === '에' || w.text === '를';
                  return w.text === '에서' || w.text === '를' || w.text === '에';
                }).map(cog => {
                  const isTutorialHighlight = shiftTutorialStep > 0 && (
                    (shiftTutorialStep === 1 && (cog.text === '를' || cog.text === '에서')) ||
                    (shiftTutorialStep === 2 && currentProduct === 'burger' && cog.text === '를')
                  );
                  
                  return (
                    <button
                      key={`cog-${cog.id}`}
                      onClick={(e) => { e.stopPropagation(); handleCogTileClick(cog); }}
                      className={`px-3 py-1.5 border text-base font-bold transition-all ${
                        !autoSOV && selectedCog?.id === cog.id
                          ? 'border-yellow-400 bg-yellow-400/20 text-yellow-400 shadow-[0_0_10px_rgba(250,204,21,0.4)]'
                          : isTutorialHighlight
                            ? 'border-yellow-500 bg-yellow-500 text-black animate-pulse shadow-[0_0_10px_rgba(234,179,8,0.5)] z-10'
                            : 'border-yellow-500/30 text-yellow-500 hover:bg-yellow-500/10'
                      }`}
                    >
                      [{cog.text}]
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
});

