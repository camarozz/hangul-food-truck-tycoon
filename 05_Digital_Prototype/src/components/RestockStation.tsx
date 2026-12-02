/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ShoppingCart, Truck, CheckCircle2, XCircle, Info, Trash2, AlertCircle } from 'lucide-react';
import {
  toSinoKorean,
  InventoryBatch,
  MarketItem,
} from '../types';
import { audio } from '../audioManager';
import { useGame } from '../context/GameContext';
import { useGameData, GrammarLessonCard } from '../context/DataContext';
import { calculateUsedSlotsRust, retrieveGrammarCardSync } from '../lib/coreBridge';

interface CartItem {
  item: MarketItem;
  quantity: number;
  cost: number;
}

export default function RestockStation({ onCancel }: { onCancel: () => void }) {
  const {
    money,
    inventory,
    gas,
    day,
    reputation,
    hasSeenMarketTutorial,
    setHasSeenMarketTutorial,
    marketCache: cachedCatalog,
    dispatchAction,
  } = useGame();
  const hasSeenTutorial = hasSeenMarketTutorial;
  const onCompleteTutorial = () => setHasSeenMarketTutorial(true);
  const { data: gameData } = useGameData();
  const MARKET_CATALOG = useMemo(() => gameData?.marketCatalog || [], [gameData]);

  const [cart, setCart] = useState<CartItem[]>([]);
  const [input, setInput] = useState('');
  const [feedback, setFeedback] = useState<{ message: string, type: 'error' | 'success', diagnosticCard?: GrammarLessonCard | null } | null>(null);
  const [deliveryType, setDeliveryType] = useState<'STANDARD' | 'BAEDAL'>('STANDARD');
  const [catalog, setCatalog] = useState<MarketItem[]>([]);
  const [showTutorialModal, setShowTutorialModal] = useState(!hasSeenTutorial);
  const [isTutorialActive, setIsTutorialActive] = useState(false);
  const [tutorialStep, setTutorialStep] = useState(0);

  const getSpoilageWarning = (batch: InventoryBatch) => {
    if (batch.daysLeft === 0) return { text: 'SPOILED', color: 'text-red-500 font-bold animate-pulse' };
    if (batch.daysLeft === 1) return { text: 'Expires tomorrow', color: 'text-yellow-500 font-bold' };
    if (batch.daysLeft === 2) return { text: 'Expires in 2 days', color: 'text-yellow-400' };
    return { text: `Fresh (${batch.daysLeft} days left)`, color: 'text-terminal/70' };
  };

  const handleStartTutorial = () => {
    setShowTutorialModal(false);
    setIsTutorialActive(true);
    setTutorialStep(1);
  };

  const handleSkipTutorial = () => {
    setShowTutorialModal(false);
    onCompleteTutorial();
  };

  useEffect(() => {
    if (cachedCatalog.day === day && cachedCatalog.catalog.length > 0) {
      setCatalog(cachedCatalog.catalog);
      return;
    }
    const seed = Date.now() + day * 997;
    void dispatchAction({ type: 'ensureDailyMarket', seed }).then((outcome) => {
      const generated = (outcome?.state.marketCache?.catalog as unknown as MarketItem[]) || [];
      if (generated.length > 0) {
        setCatalog(generated);
      }
    });
  }, [day, cachedCatalog.day, cachedCatalog.catalog, dispatchAction]);

  const parseOrder = async (str: string) => {
    const cartTotals: Record<string, number> = {};
    cart.forEach(c => {
      if (c.item.id !== 'gas') cartTotals[c.item.id] = (cartTotals[c.item.id] || 0) + c.quantity;
    });

    const outcome = await dispatchAction({
      type: 'parseMarketOrder',
      orderStr: str,
      cartTotals,
      isTutorialStep1: isTutorialActive && tutorialStep === 1,
    });

    const rustParsed = outcome?.marketParse;
    if (!rustParsed) {
      audio.playSFX('UI_ERROR');
      setFeedback({ message: 'ERROR: MARKET CORE UNAVAILABLE.', type: 'error' });
      return;
    }

    if (!rustParsed.ok || !rustParsed.item) {
      audio.playSFX('UI_ERROR');
      setFeedback({
        message: rustParsed.message,
        type: 'error',
        diagnosticCard: retrieveGrammarCardSync(gameData, rustParsed.errorCode)
      });
      return;
    }

    audio.playSFX('UI_CLICK');
    setCart([...cart, { item: rustParsed.item as unknown as MarketItem, quantity: rustParsed.quantity, cost: rustParsed.cost }]);
    setInput('');
    setFeedback({ message: rustParsed.message, type: 'success' });
    if (rustParsed.advanceTutorialStep) {
      setTutorialStep(2);
    }
  };

  const totalCost = cart.reduce((a, b) => a + b.cost, 0) + (deliveryType === 'BAEDAL' ? 5000 : 0);

  const handleCheckout = async () => {
    if (totalCost > money) {
      audio.playSFX('UI_ERROR');
      setFeedback({ message: 'INSUFFICIENT FUNDS!', type: 'error' });
      return;
    }
    audio.playSFX('CASH_REGISTER');
    await dispatchAction({
      type: 'checkoutMarket',
      cart: cart.map(c => ({
        item: c.item as unknown as never,
        quantity: c.quantity,
        cost: c.cost,
      })),
      deliveryType,
    });
  };

  const handleTrash = async () => {
    const spoiledCount = (inventory.batches || []).filter(b => b.daysLeft === 0).length;
    if (spoiledCount === 0) {
      audio.playSFX('UI_ERROR');
      setFeedback({ message: 'NO SPOILED ITEMS TO TRASH.', type: 'error' });
      return;
    }
    audio.playSFX('TRASH_CRUMPLE');
    const outcome = await dispatchAction({ type: 'trashSpoiled' });
    if (outcome?.feedback) {
      setFeedback({ message: outcome.feedback, type: 'success' });
    }
  };

  const currentTotalSlots = useMemo(() => calculateUsedSlotsRust(inventory), [inventory]);

  return (
    <div className="flex flex-col h-full bg-black font-mono p-4 border-2 border-terminal shadow-[0_0_20px_rgba(var(--terminal-color-rgb),0.2)] overflow-hidden relative" style={{ color: 'var(--terminal-color)' }}>
      {/* Tutorial Modals */}
      <AnimatePresence>
        {showTutorialModal && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
            <motion.div 
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              className="w-full max-w-sm terminal-border bg-[#0c0c0c] p-6 space-y-6 text-center shadow-[0_0_50px_rgba(0,255,65,0.2)]"
            >
              <div className="space-y-2">
                <ShoppingCart size={40} className="mx-auto text-terminal animate-pulse" />
                <h2 className="font-bold text-lg tracking-tighter uppercase">[ Initiate Logistics Protocol? ]</h2>
                <p className="text-xs opacity-60">Market guidance recommended for new operators.</p>
              </div>
              <div className="flex flex-col gap-2">
                <button 
                  onClick={handleStartTutorial}
                  className="w-full py-2 bg-terminal text-black font-bold text-xs uppercase tracking-widest hover:bg-terminal/80 transition-all active:scale-95"
                >
                  [ YES, GUIDE ME ]
                </button>
                <button 
                  onClick={handleSkipTutorial}
                  className="w-full py-2 border border-terminal/30 text-terminal/60 font-bold text-xs uppercase tracking-widest hover:bg-terminal/10 transition-all active:scale-95"
                >
                  [ NO, I KNOW WHAT I'M DOING ]
                </button>
              </div>
            </motion.div>
          </div>
        )}

        {isTutorialActive && (
          <div />
        )}
      </AnimatePresence>

      <div className="border-y-2 border-terminal py-1 px-4 flex justify-between items-center bg-terminal/5 mb-4">
        <span className="font-bold tracking-widest">[ WHOLESALE MARKET ]</span>
        <div className="flex gap-6 text-xs">
          <div>FUNDS: <span className="text-white">{money.toLocaleString()}₩</span> ({toSinoKorean(money)} 원)</div>
          <div>GAS: <span className="text-white">{gas}%</span></div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 flex-1 overflow-hidden">
        {/* Left Column: Inventory */}
        <div className="flex flex-col gap-4 overflow-hidden">
          <section className="border border-terminal p-3 bg-[#001a00] flex-1 flex flex-col overflow-hidden">
            <h3 className="text-xs font-bold mb-2 flex justify-between items-center border-b border-terminal/30 pb-1">
              <span className="flex items-center gap-2">[ CURRENT INVENTORY: {currentTotalSlots}/{inventory.maxStorage} SLOTS ]</span>
            </h3>
            
            <div className="flex-1 overflow-y-auto space-y-4 pr-2">
              {/* DRY GOODS */}
              <div>
                <div className="text-[10px] opacity-60 mb-1">-- DRY GOODS (No Expiration) --</div>
                <div className="space-y-1">
                  {(inventory.batches || []).filter(b => b.daysLeft === -1 && b.id !== 'gas').length === 0 ? (
                    <div className="text-[10px] opacity-30 italic pl-4">None</div>
                  ) : (
                    (inventory.batches || []).filter(b => b.daysLeft === -1 && b.id !== 'gas').map((b, i) => {
                      const item = MARKET_CATALOG.find(cat => cat.id === b.id);
                      return (
                        <div key={`dry-${b.id}-${i}`} className="text-[10px] flex justify-between">
                          <span>{item?.koName || b.id}: {b.quantity}{item?.counter || '개'}</span>
                          <span className="text-terminal">STABLE</span>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              {/* FRESH GOODS with warning */}
              <div>
                <div className="text-[10px] opacity-60 mb-1">-- FRESH GOODS (Spoilage Risk) --</div>
                <div className="space-y-1">
                  {(inventory.batches || []).filter(b => b.daysLeft !== -1).length === 0 ? (
                    <div className="text-[10px] opacity-30 italic pl-4">None</div>
                  ) : (
                    (inventory.batches || []).filter(b => b.daysLeft !== -1).map((b, i) => {
                      const item = MARKET_CATALOG.find(cat => cat.id === b.id);
                      const status = getSpoilageWarning(b);
                      const isSpoiled = b.daysLeft === 0;
                      return (
                        <div key={`fresh-${b.id}-${i}`} className={`text-[10px] flex justify-between ${isSpoiled ? 'text-red-400' : ''}`}>
                          <span>{item?.koName || b.id}: {b.quantity}{item?.counter || '개'}</span>
                          <span className={`text-[9px] ${status.color}`}>
                            {status.text}
                          </span>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </div>

            <button
              onClick={handleTrash}
              className="mt-4 border border-red-500 text-red-500 py-1 text-[10px] hover:bg-red-500/10 transition-colors flex items-center justify-center gap-2"
            >
              <Trash2 size={12} /> TRASH SPOILED
            </button>
          </section>

          <section className={`border p-3 ${isTutorialActive && tutorialStep === 2 ? 'border-yellow-500 bg-yellow-500/10 shadow-[0_0_15px_rgba(234,179,8,0.2)]' : 'border-terminal bg-[#001a00]'}`}>
            <h3 className="text-xs font-bold mb-2 flex items-center gap-2"><Truck size={14} /> DELIVERY OPTIONS</h3>
            {isTutorialActive && tutorialStep === 2 && (
              <div className="mb-3 text-[10px] text-yellow-500 bg-black p-2 border border-yellow-500/30">
                {"> Standard delivery is free but arrives tomorrow. 'Baedal' is instant but costs extra. Click one to proceed."}
              </div>
            )}
            <div className="flex gap-2">
              <button
                onClick={() => {
                  setDeliveryType('STANDARD');
                  if (isTutorialActive && tutorialStep === 2) setTutorialStep(3);
                }}
                className={`flex-1 p-2 border text-[10px] flex flex-col items-center gap-1 transition-colors ${
                  deliveryType === 'STANDARD' 
                    ? 'bg-terminal text-black' 
                    : isTutorialActive && tutorialStep === 2
                      ? 'border-yellow-500 bg-yellow-500/10 animate-pulse'
                      : 'border-terminal hover:bg-terminal/10'
                }`}
              >
                <span className="font-bold">STANDARD</span>
                <span>Next Morning (FREE)</span>
              </button>
              <button
                onClick={() => {
                  setDeliveryType('BAEDAL');
                  if (isTutorialActive && tutorialStep === 2) setTutorialStep(3);
                }}
                className={`flex-1 p-2 border text-[10px] flex flex-col items-center gap-1 transition-colors ${
                  deliveryType === 'BAEDAL' 
                    ? 'bg-terminal text-black' 
                    : isTutorialActive && tutorialStep === 2
                      ? 'border-yellow-500 bg-yellow-500/10 animate-pulse'
                      : 'border-terminal hover:bg-terminal/10'
                }`}
              >
                <span className="font-bold">QUICK "BAEDAL"</span>
                <span>Instant (+5,000₩)</span>
              </button>
            </div>
          </section>
        </div>

        {/* Right Column: Catalog & Order */}
        <div className="flex flex-col gap-4 overflow-hidden">
          <section className="border border-terminal p-3 flex-1 flex flex-col overflow-hidden">
            <h3 className="text-xs font-bold mb-2 flex items-center gap-2 border-b border-terminal/30 pb-1">
              <Info size={14} /> [ DAILY CATALOG - MARKET PRICES ] 
              <span className="text-[9px] text-terminal/60 ml-auto">
                {reputation >= 60 ? `★ REP DISCOUNT ACTIVE (-${Math.round((reputation/100)*25)}%)` : 'REP DISCOUNT AVAILABLE AT 60+'}
              </span>
            </h3>
            <div className="flex-1 overflow-y-auto space-y-1 pr-2">
              {catalog.map((item, i) => (
                <div key={item.id} className="flex justify-between items-center text-[10px] py-1 border-b border-terminal/10">
                  <span>[{i + 1}] {item.koName} ({item.name})</span>
                  <span className="text-white">{item.currentPrice.toLocaleString()}₩ / 1{item.counter} ({item.id === 'gas' ? 'Sino' : item.counter})</span>
                </div>
              ))}
            </div>
          </section>

          {isTutorialActive && tutorialStep === 1 ? (
            <section className="border-2 border-yellow-500 bg-yellow-500/10 p-3 shadow-[0_0_15px_rgba(234,179,8,0.2)]">
              <div className="flex items-start gap-2 text-yellow-500">
                <AlertCircle size={14} className="shrink-0 mt-0.5" />
                <div className="space-y-2 w-full">
                  <h3 className="text-xs font-bold uppercase tracking-widest border-b border-yellow-500/30 pb-1">-- SYSTEM MESSAGE --</h3>
                  <div className="text-[10px] leading-relaxed">
                    {"> Let's restock Meat. Enter the Korean phrase for '10 Meat' in the Order Input box below."}
                    <div className="mt-2 bg-black text-yellow-500 px-2 py-1 font-mono text-center font-bold border border-yellow-500/50">고기 열 개</div>
                    <div className="mt-2 text-center text-[9px] font-bold animate-pulse">PRESS [ENTER] AFTER TYPING</div>
                  </div>
                </div>
              </div>
            </section>
          ) : (
            <section className="border border-terminal p-3 bg-[#001a00]">
              <h3 className="text-xs font-bold mb-2 flex items-center gap-2">
                <ShoppingCart size={14} /> SHOPPING CART
              </h3>
              <div className="max-h-[100px] overflow-y-auto space-y-1 mb-2">
                {cart.length === 0 ? (
                  <div className="text-[10px] opacity-40 italic text-center py-2">Cart is empty.</div>
                ) : (
                  cart.map((c, i) => (
                    <div key={`${c.item.id}-${i}`} className="flex justify-between text-[10px] border-b border-terminal/5 py-0.5">
                      <span>{c.item.koName} x {c.quantity}{c.item.counter}</span>
                      <span className="text-white">{c.cost.toLocaleString()}₩</span>
                    </div>
                  ))
                )}
              </div>
              <div className="border-t border-terminal/30 pt-1 flex justify-between text-xs font-bold">
                <span>TOTAL:</span>
                <span className="text-white">{totalCost.toLocaleString()}₩</span>
              </div>
            </section>
          )}

          <section className="border border-terminal p-3">
            <div className="flex justify-between items-center mb-2">
              <h3 className="text-xs font-bold uppercase tracking-tighter">ORDER INPUT</h3>
              <div className="text-[8px] opacity-60 italic">Ex: "음료수 세 병"</div>
            </div>
            <div className="relative">
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && parseOrder(input)}
                placeholder="[ITEM] [QTY] [COUNTER]"
                className={`w-full bg-black border p-2 text-xs focus:outline-none transition-all ${
                  isTutorialActive && tutorialStep === 1
                    ? 'border-yellow-500 ring-2 ring-yellow-500/50'
                    : 'border-terminal focus:ring-1 focus:ring-terminal'
                }`}
              />
            </div>
            {feedback && (
              <motion.div initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} className="mt-2 space-y-1.5">
                <div className={`text-[9px] flex items-center gap-2 ${feedback.type === 'error' ? 'text-red-400' : 'text-terminal'}`}>
                  {feedback.type === 'error' ? <XCircle size={10} /> : <CheckCircle2 size={10} />}
                  {feedback.message}
                </div>
                {feedback.diagnosticCard && (
                  <div className="border border-yellow-500/50 bg-yellow-500/5 p-2 text-[9px] space-y-1">
                    <div className="text-yellow-400 font-bold uppercase tracking-wider flex justify-between">
                      <span>&gt; [ GRAMMAR DIAGNOSTIC: {feedback.diagnosticCard.title} ]</span>
                      <span className="opacity-70 text-[8px]">[{feedback.diagnosticCard.code}]</span>
                    </div>
                    <div className="text-terminal/90 leading-snug">{feedback.diagnosticCard.enHint}</div>
                    <div className="flex justify-between text-[8px] pt-1 border-t border-yellow-500/20">
                      <span className="text-red-400">{feedback.diagnosticCard.wrongExample}</span>
                      <span className="text-terminal font-bold">{feedback.diagnosticCard.correctExample}</span>
                    </div>
                  </div>
                )}
              </motion.div>
            )}
          </section>

          <div className="flex flex-col gap-2">
            {isTutorialActive && tutorialStep === 3 && (
              <div className="text-[10px] text-yellow-500 bg-black p-2 border border-yellow-500/30 shadow-[0_0_15px_rgba(234,179,8,0.2)]">
                {"> Logistics complete. Proceed to [ CHECKOUT SYSTEM ] to finalize your order and end the tutorial."}
              </div>
            )}
            <div className="flex gap-2">
              <button onClick={onCancel} className="flex-1 border border-terminal py-2 text-xs hover:bg-red-900/20 transition-colors">CANCEL</button>
              <button 
                onClick={() => {
                  if (isTutorialActive) {
                    setIsTutorialActive(false);
                    onCompleteTutorial();
                  }
                  handleCheckout();
                }} 
                disabled={cart.length === 0} 
                className={`flex-[2] py-2 text-xs font-bold transition-colors disabled:opacity-50 ${isTutorialActive && tutorialStep === 3 ? 'bg-yellow-500 text-black animate-pulse hover:bg-white' : 'bg-terminal text-black hover:bg-white'}`}
              >
                CHECKOUT SYSTEM
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
