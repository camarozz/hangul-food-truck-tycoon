import React, { memo } from 'react';
import { motion } from 'framer-motion';
import { AlertCircle } from 'lucide-react';
import { Customer, Location, OrderQueueItem } from '../../types';
import { useTutorial } from '../../context/TutorialContext';

export interface TutorialPanelProps {
  isTutorialSpawnPaused: boolean;
  setIsTutorialSpawnPaused: React.Dispatch<React.SetStateAction<boolean>>;
  spawnCustomer: () => void;
  hasSeenShopTutorial: boolean;
  shiftStats: { served: number };
  customer: Customer | null;
  servingPhase: string;
  location: Location | null;
  orderQueue: OrderQueueItem[];
  shiftTutorialStep: number;
  currentProduct: string;
  getInstructorContent: () => { message: string; description: string };
}

export const TutorialPanel = memo(({
  isTutorialSpawnPaused,
  setIsTutorialSpawnPaused,
  spawnCustomer,
  hasSeenShopTutorial,
  shiftStats,
  customer,
  servingPhase,
  location,
  orderQueue,
  shiftTutorialStep,
  currentProduct,
  getInstructorContent
}: TutorialPanelProps) => {
  const { state: { state } } = useTutorial();

  if (isTutorialSpawnPaused && !customer) {
    return (
      <motion.div 
        key="tutorial-phase-0"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -10 }}
        className="bg-yellow-500 text-black p-4 border-2 border-black font-bold text-xs shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] w-full space-y-3 bg-[linear-gradient(rgba(0,0,0,0.05)_50%,transparent_50%)] bg-[length:100%_2px]"
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-4">
            <div className="flex items-center gap-4 border-b-2 border-black/20 pb-2">
              <AlertCircle size={32} className="shrink-0" />
              <div className="uppercase tracking-[0.2em] text-base">[ INSTRUCTOR PROTOCOL ]</div>
            </div>
            <div className="text-xs tracking-widest opacity-80 underline decoration-black/30 underline-offset-4 uppercase">
              PHASE 0: AWAITING CUSTOMERS
            </div>
            <div className="space-y-3 text-[11px] leading-relaxed">
              <p>
                The truck is deployed. Customers approach based on your <span className="underline decoration-2 font-black">REPUTATION (REP)</span> and Location popularity.
              </p>
              <p>
                REP is earned by providing <span className="font-black">Perfect Serves</span> and matching greetings. High REP unlocks faster spawns and better tips.
              </p>
            </div>
          </div>

          <div className="space-y-4">
            <div className="bg-black/10 p-4 border-l-4 border-black space-y-2">
              <div className="text-[10px] font-mono opacity-60 uppercase mb-2">// CURRENT_ENVIRONMENT_SCAN</div>
              <p className="font-mono text-[10px]">
                {">"} LOCATION: {location?.name?.toUpperCase()}
              </p>
              <p className="font-mono text-[10px]">
                {">"} POPULARITY: {location?.id === 'business' ? 'HIGH' : 'MODERATE'}
              </p>
              <p className="font-mono text-[10px]">
                {">"} STATUS: {location?.koName} LULL
              </p>
            </div>
            <button 
              onClick={() => {
                setIsTutorialSpawnPaused(false);
                spawnCustomer();
              }}
              className="w-full py-4 bg-black text-yellow-500 hover:bg-black/90 transition-all font-mono text-xs tracking-[0.3em] border-2 border-black shadow-[4px_4px_0px_0px_rgba(0,0,0,0.3)] uppercase"
            >
              [ OK, INITIALIZE SCAN ]
            </button>
          </div>
        </div>
      </motion.div>
    );
  }

  if (state === 'PHASE_1_GREETING_VIBE_CHECK' && customer && servingPhase === 'GREETING') {
    return (
      <motion.div 
        key="tutorial-vibe-check"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -10 }}
        className="bg-yellow-500 text-black p-4 border-2 border-black font-bold text-xs shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] w-full space-y-3 bg-[linear-gradient(rgba(0,0,0,0.05)_50%,transparent_50%)] bg-[length:100%_2px]"
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-4">
            <div className="flex items-center gap-4 border-b-2 border-black/20 pb-2">
              <AlertCircle size={32} className="shrink-0" />
              <div className="uppercase tracking-[0.2em] text-base">[ INSTRUCTOR PROTOCOL ]</div>
            </div>
            <div className="text-xs tracking-widest opacity-80 underline decoration-black/30 underline-offset-4 uppercase">
              TEACHING VIBE CHECK:
            </div>
            <div className="space-y-3 text-[11px] leading-relaxed">
              <p>
                Match greeting formality to the Customer's <span className="underline decoration-2 font-black">Demographic</span>. 
              </p>
              <p>
                Using <span className="font-black">Casual</span> greetings with elders or <span className="font-black">Formal</span> greetings with friends will offend them, causing immediate patience loss.
              </p>
            </div>
          </div>

          <div className="space-y-4">
            <div className="bg-black/10 p-4 border-l-4 border-black space-y-2">
              <div className="text-[10px] font-mono opacity-60 uppercase mb-2">// TARGET_INTEL_SCAN</div>
              <p className="font-mono text-[10px]">
                {">"} TARGET: {customer.name.toUpperCase()}
              </p>
              <p className="font-mono text-[10px]">
                {">"} DEMOGRAPHIC: {customer.type}
              </p>
              <p className="font-mono text-[10px]">
                {">"} RULE: University Students = Casual or Polite
              </p>
            </div>
            <div className="text-center text-[10px] animate-pulse opacity-60 font-mono py-4 border border-black/20">
              [ SELECT A GREETING IN THE ORDER TICKET TO CONTINUE ]
            </div>
          </div>
        </div>
      </motion.div>
    );
  }

  if (state === 'PHASE_2_NEW_DEMOGRAPHIC' && customer && servingPhase === 'GREETING') {
    return (
      <motion.div 
        key="tutorial-vibe-check-2"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -10 }}
        className="bg-yellow-500 text-black p-4 border-2 border-black font-bold text-xs shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] w-full space-y-4 bg-[linear-gradient(rgba(0,0,0,0.05)_50%,transparent_50%)] bg-[length:100%_2px]"
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-3">
            <div className="flex items-center gap-4 border-b-2 border-black/20 pb-2">
              <AlertCircle size={24} className="shrink-0" />
              <div className="uppercase tracking-[0.2em] text-base">[ INSTRUCTOR PROTOCOL ]</div>
            </div>
            <div className="text-xs tracking-widest opacity-80 underline decoration-black/30 underline-offset-4 uppercase">
              NEW DEMOGRAPHIC DETECTED
            </div>
            <div className="space-y-2 text-[11px] leading-relaxed">
              <p>
                You have a new customer type: <span className="underline decoration-2 font-black">CITIZEN (Standard)</span>.
              </p>
              <p>
                Citizens represent the general public. They expect standard <span className="font-black">Polite (해요체)</span> greetings. Using Casual speech will be considered rude.
              </p>
            </div>
          </div>

          <div className="space-y-3">
            <div className="bg-black/10 p-3 border-l-4 border-black space-y-2">
              <div className="text-[10px] font-mono opacity-60 uppercase mb-1">// TARGET_INTEL_SCAN</div>
              <p className="font-mono text-[10px]">
                {">"} TARGET: {customer.name.toUpperCase()}
              </p>
              <p className="font-mono text-[10px]">
                {">"} DEMOGRAPHIC: CITIZEN
              </p>
              <p className="font-mono text-[10px] font-black">
                {">"} RULE: Citizen = Polite [ Option 2 ]
              </p>
            </div>
          </div>
        </div>
      </motion.div>
    );
  }

  if (state === 'PHASE_3_VIP_DEMOGRAPHIC' && customer && servingPhase === 'GREETING') {
    return (
      <motion.div 
        key="tutorial-vibe-check-3"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -10 }}
        className="bg-yellow-500 text-black p-4 border-2 border-black font-bold text-xs shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] w-full space-y-4 bg-[linear-gradient(rgba(0,0,0,0.05)_50%,transparent_50%)] bg-[length:100%_2px]"
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-3">
            <div className="flex items-center gap-4 border-b-2 border-black/20 pb-2">
              <AlertCircle size={24} className="shrink-0" />
              <div className="uppercase tracking-[0.2em] text-base">[ INSTRUCTOR PROTOCOL ]</div>
            </div>
            <div className="text-xs tracking-widest opacity-80 underline decoration-black/30 underline-offset-4 uppercase">
              FINAL DEMOGRAPHIC DETECTED
            </div>
            <div className="space-y-2 text-[11px] leading-relaxed">
              <p>
                You have encountered a <span className="underline decoration-2 font-black">VIP (Business)</span> customer.
              </p>
              <p>
                Executives, officials, and VIPs demand the highest level of respect. You must use <span className="font-black">Formal (하십시오체)</span> speech. Using anything lower will severely damage your reputation.
              </p>
            </div>
          </div>

          <div className="space-y-3">
            <div className="bg-black/10 p-3 border-l-4 border-black space-y-2">
              <div className="text-[10px] font-mono opacity-60 uppercase mb-1">// TARGET_INTEL_SCAN</div>
              <p className="font-mono text-[10px]">
                {">"} TARGET: {customer.name.toUpperCase()}
              </p>
              <p className="font-mono text-[10px]">
                {">"} DEMOGRAPHIC: VIP / BUSINESS
              </p>
              <p className="font-mono text-[10px] font-black">
                {">"} RULE: VIP = Formal [ Option 1 ]
              </p>
            </div>
          </div>
        </div>
      </motion.div>
    );
  }

  if (state === 'PHASE_4_QUEUE_EXPLANATION' && customer && servingPhase === 'QUEUE' && !orderQueue.every(i => i.isCompleted)) {
    return (
      <motion.div 
        key="tutorial-queue"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -10 }}
        className="bg-yellow-500 text-black p-4 border-2 border-black font-bold text-xs shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] w-full space-y-3 bg-[linear-gradient(rgba(0,0,0,0.05)_50%,transparent_50%)] bg-[length:100%_2px]"
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-3">
            <div className="flex items-center gap-4 border-b-2 border-black/20 pb-2">
              <AlertCircle size={24} className="shrink-0" />
              <div className="uppercase tracking-[0.2em] text-base">[ INSTRUCTOR PROTOCOL ]</div>
            </div>
            <div className="text-xs tracking-widest opacity-80 underline decoration-black/30 underline-offset-4 uppercase">
              TEACHING ORDER QUEUE:
            </div>
            <div className="space-y-2 text-[11px] leading-relaxed">
              <p>
                These are your <span className="underline decoration-2 font-black">Active Orders</span>. Customers can order multiple items at once, ranging from plain to highly modified.
              </p>
              <p>
                For now, this is just a standard, plain Burger. 
              </p>
            </div>
          </div>

          <div className="space-y-3">
            <div className="bg-black text-yellow-500 p-3 border border-black space-y-2 shadow-lg">
              <div className="text-[10px] font-mono opacity-60 uppercase mb-1">// CRITICAL_WARNING</div>
              <p className="font-mono text-[10px] text-red-400 animate-pulse">
                {">"} PAY ATTENTION TO THE PATIENCE BAR.
              </p>
              <p className="font-mono text-[10px]">
                {">"} If it hits 0%, the customer will leave, heavily damaging your Reputation (REP).
              </p>
            </div>
            <div className="text-center text-[10px] animate-pulse opacity-80 font-mono py-2 border border-black/20 bg-black/5">
              [ CLICK THE PENDING BURGER IN THE QUEUE TO PREPARE IT ]
            </div>
          </div>
        </div>
      </motion.div>
    );
  }

  if ((state === 'PHASE_5_COOKING_BASIC' || state === 'PHASE_6_COOKING_MULTI_STEP') && servingPhase === 'COOKING' && !orderQueue.every(i => i.isCompleted)) {
    return (
      <motion.div 
        key="tutorial-cooking"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -10 }}
        className="bg-yellow-500 text-black p-4 border-2 border-black font-bold text-xs shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] w-full space-y-3 bg-[linear-gradient(rgba(0,0,0,0.05)_50%,transparent_50%)] bg-[length:100%_2px]"
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-4">
            <div className="flex items-center gap-4 border-b-2 border-black/20 pb-2">
              <AlertCircle size={32} className="shrink-0" />
              <div className="uppercase tracking-[0.2em] text-base">[ INSTRUCTOR PROTOCOL ]</div>
            </div>
            <div className="text-xs tracking-widest opacity-80 underline decoration-black/30 underline-offset-4 uppercase">
              {shiftTutorialStep === 1 ? "PHASE 1: BASIC SOV" : currentProduct !== 'burger' ? "PHASE 1: BASE ASSEMBLY" : "PHASE 2: FINITE GARNISH"}
            </div>
            <div className="space-y-3 text-[11px] leading-relaxed">
              <p>
                {shiftTutorialStep === 1 
                  ? "The machine follows SOV (Subject-Object-Verb) logic." 
                  : currentProduct !== 'burger' 
                    ? "Multi-step orders require a base first. Grill the meat from memory."
                    : "Onion is a finite ingredient. Add it using the correct object particle (를) and the verb 'To Add' (넣다)."}
              </p>
            </div>
          </div>

          <div className="space-y-4">
            <div className="bg-black text-yellow-500 p-4 text-center font-mono text-xs border-2 border-black shadow-lg">
              <div className="opacity-60 text-[9px] mb-2 uppercase tracking-widest">// ACTIVE_RECIPE_TARGET</div>
              {getInstructorContent().message}
            </div>
            <div className="text-[10px] leading-relaxed opacity-90 italic p-2 border-l-2 border-black">
              {getInstructorContent().description}
            </div>
          </div>
        </div>
      </motion.div>
    );
  }

  // Verification step included inside the tutorial extraction as per lines 1902-2187
  if (shiftTutorialStep > 0 && orderQueue.length > 0 && orderQueue.every(i => i.isCompleted)) {
    return (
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
    );
  }

  return null;
});

export default TutorialPanel;
