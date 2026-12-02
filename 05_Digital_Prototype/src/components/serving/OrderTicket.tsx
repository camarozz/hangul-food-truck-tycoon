import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { AlertCircle, CheckCircle2, Clock } from 'lucide-react';
import { Customer } from '../../types';
import { TAG_TRANSLATION } from './constants';
import { useGameData, GrammarLessonCard } from '../../context/DataContext';

interface OrderTicketProps {
  feedback: { message: string, type: 'error' | 'success', diagnosticCard?: GrammarLessonCard | null } | null;
  customer: Customer | null;
  isAnyItemDepleted: boolean;
  servingPhase: 'GREETING' | 'QUEUE' | 'COOKING';
  patience: number;
  shiftTutorialStep: number;
}

const OrderTicket = React.memo(({
  feedback,
  customer,
  isAnyItemDepleted,
  servingPhase,
  patience,
  shiftTutorialStep
}: OrderTicketProps) => {
  const { data: gameData } = useGameData();
  return (
    <div className="terminal-border p-4 bg-[#0c0c0c] space-y-3 relative overflow-hidden">
      <AnimatePresence>
        {feedback && (
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            className={`absolute inset-0 z-50 flex flex-col items-center justify-center p-3 text-center backdrop-blur-sm overflow-y-auto ${feedback.type === 'error' ? 'bg-red-900/95 text-red-100' : 'bg-green-900/90 text-green-100'}`}
          >
            {feedback.type === 'error' ? <AlertCircle size={24} className="mb-1 shrink-0 animate-bounce" /> : <CheckCircle2 size={32} className="mb-2 animate-pulse" />}
            <span className="font-bold text-xs uppercase tracking-widest leading-tight">{feedback.message}</span>
            {feedback.diagnosticCard ? (
              <div className="mt-2 w-full max-w-md border border-yellow-400/60 bg-black/80 p-2 text-left font-mono text-[9px] space-y-1 shadow-lg">
                <div className="text-yellow-400 font-bold uppercase tracking-wider flex justify-between items-center border-b border-yellow-400/30 pb-0.5">
                  <span>&gt; [ GRAMMAR DIAGNOSTIC: {feedback.diagnosticCard.title} ]</span>
                  <span className="text-[8px] opacity-70">[{feedback.diagnosticCard.code}]</span>
                </div>
                <div className="text-yellow-100/90 leading-snug">{feedback.diagnosticCard.enHint}</div>
                <div className="text-yellow-200/70 text-[8px] leading-snug">{feedback.diagnosticCard.koRule}</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1 pt-1 border-t border-white/10 text-[8px]">
                  <span className="text-red-300 truncate">{feedback.diagnosticCard.wrongExample}</span>
                  <span className="text-green-300 font-bold truncate">{feedback.diagnosticCard.correctExample}</span>
                </div>
              </div>
            ) : (
              <div className="mt-4 text-[8px] opacity-70 animate-pulse">-- PROCESSING --</div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
      {customer ? (
        <>
          <div className="flex justify-between items-center border-b border-terminal/30 pb-1 w-full pr-2">
            <div className="font-bold text-xs whitespace-nowrap shrink-0">[ ORDER TICKET #{customer.ticketId} ]</div>
            <div className="text-[7px] opacity-20 uppercase tracking-widest font-bold truncate ml-4">
              SYS.LOG // ORDER_METADATA :: FLAGS: 
              {["Native Cntr", customer.negatedModifiers.length > 0 ? "Negative" : null, customer.modifiers.length > 0 ? "Positive" : null]
                .filter(Boolean)
                .map((tag, i) => <span key={`${tag}-${i}`}> [ {TAG_TRANSLATION[tag!] || tag} ]</span>)}
            </div>
          </div>
          {isAnyItemDepleted && (
            <div className="bg-red-900/40 border border-red-500 p-1 mb-2 text-center animate-pulse">
              <span className="text-[10px] font-bold text-red-400 uppercase tracking-tighter">
                [ WARNING: REQUIRED STOCK DEPLETED FOR 1 OR MORE ITEMS ]
              </span>
            </div>
          )}
          <div className="space-y-3">
            {servingPhase === 'GREETING' ? (
              <div className="flex flex-row items-center gap-4 py-2 border-y border-terminal/10 w-full mb-1">
                <div className="opacity-60 min-w-[60px] flex justify-center">
                  <pre className="font-mono" style={{ fontSize: '0.85rem', lineHeight: '1' }}>
{customer.type === 'VIP' ? `   ___
  /   \\
 | - - |
  \\ = /
  --V--` : customer.type === 'STUDENT' ? `   _^_
  /   \\
 d o o b
  \\ - /
  --|--` : `   ___
  /   \\
 | o o |
  \\ _ /
  --|--`}
                  </pre>
                </div>
                <div className="text-[10px] space-y-0.5 font-bold text-terminal/80 bg-terminal/5 p-1.5 border border-terminal/10 flex-grow">
                  <div>&gt; DEMOGRAPHIC: {customer.type === 'STUDENT' ? 'UNIVERSITY' : customer.type === 'VIP' ? 'BUSINESS' : 'CITIZEN'}</div>
                  <div>&gt; MOOD: {patience > 70 ? 'CALM' : 'IMPATIENT'}</div>
                  <div>&gt; STATUS: AWAITING GREETING...</div>
                </div>
              </div>
            ) : (
              <>
                <div className="text-lg font-bold leading-tight">"{customer.rawOrder}"</div>
                
                <div className="order-items-list border-y border-terminal/10 py-2 flex flex-col gap-1.5" style={{ lineHeight: '1.4' }}>
                  {customer.targetItems.map((item: any, index: number) => {
                    const catalogItem = gameData?.recipes[item.type];
                    const itemName = catalogItem ? catalogItem.koName : item.type;
                    
                    return (
                      <div key={item.instanceId || `${item.type}-${index}-${customer.id}`} className="flex flex-col">
                        {/* CORE ITEM (Base + Core Upgrade) */}
                        <div className="text-[11px] font-bold flex items-center gap-2" style={{ color: 'var(--terminal-color)' }}>
                          <span>[{item.icon || '🍔'}]</span>
                          <span>{itemName} x1</span>
                        </div>
                        
                        {/* GARNISH (Secondary Step) */}
                        {item.modifier && (
                          <div className="text-[9px] font-bold text-yellow-500 pl-6 mt-0.5 flex items-center gap-1 opacity-90">
                            <span className="opacity-50">↳</span>
                            <span className="bg-yellow-500/10 px-1.5 py-0.5 border border-yellow-500/30 uppercase tracking-widest">
                              GARNISH: {item.modifier}
                            </span>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </>
            )}

            <div className="space-y-1">
              <div className="flex justify-between text-[9px] uppercase font-bold">
                {servingPhase === 'COOKING' && <span>[ VIBE CHECK ] : {customer.politenessRequired}</span>}
                <span className={servingPhase === 'GREETING' ? 'w-full text-right' : ''}>PATIENCE: {patience}%</span>
              </div>
              <div className="h-2 border border-terminal/30 bg-[#0c0c0c] overflow-hidden">
                <motion.div 
                  initial={{ width: '100%' }}
                  animate={{ width: `${patience}%` }}
                  className={`h-full ${patience < 30 ? 'bg-red-500' : 'bg-terminal'}`}
                />
              </div>

              {shiftTutorialStep === 3 && servingPhase === 'COOKING' && (
                <div className="mt-4 p-2 border border-terminal/20 bg-terminal/5 text-[9px] font-mono space-y-1">
                  <div className="text-yellow-500 font-bold animate-pulse">
                    &gt; SYS.NOTE: RESOURCE DETECTED (∞)
                  </div>
                  <div className="opacity-80 leading-relaxed text-terminal">
                    '매운 소스' (Spicy Sauce) is an infinite liquid garnish. It does not deplete your active inventory stock upon execution.
                  </div>
                </div>
              )}
            </div>
          </div>
        </>
      ) : (
        <div className="h-full flex flex-col items-center justify-center space-y-4 opacity-40">
          <div className="text-center space-y-3">
            <div className="font-bold uppercase tracking-widest text-[10px] animate-pulse">[ SIGNAL LOST ]</div>
            <div className="text-[9px] font-mono border border-terminal/20 p-2 bg-terminal/5">
              {`> WAITING FOR TICKET...
  [ . . . . . . ]`}
            </div>
            <div className="flex justify-center">
              <Clock size={20} className="opacity-20" />
            </div>
          </div>
        </div>
      )}
    </div>
  );
});

export default OrderTicket;
