import React from 'react';
import { motion } from 'framer-motion';
import { ShiftStats } from '../../types';

export const ShiftSummaryPopup = React.memo(function ShiftSummaryPopup({ 
  stats, 
  onNext, 
  day, 
  isColorSettingUnlocked 
}: { 
  stats: ShiftStats, 
  onNext: () => void, 
  day: number, 
  isColorSettingUnlocked: boolean 
}) {
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <motion.div 
        initial={{ opacity: 0, scale: 0.9, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className="w-full max-w-md terminal-border bg-[#0c0c0c] p-6 space-y-6 shadow-[0_0_50px_rgba(0,255,65,0.2)]"
      >
        <div className="text-center space-y-2">
          <h2 className="text-terminal font-bold text-lg tracking-tighter animate-pulse">
            [ SHIFT TERMINATED: DAILY SUMMARY ]
          </h2>
          <div className="h-px bg-terminal/30 w-full" />
        </div>

        <div className="space-y-3 font-mono text-sm">
          <div className="flex justify-between">
            <span className="text-terminal/60">CUSTOMERS SERVED:</span>
            <span className="text-terminal font-bold">{stats.served}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-terminal/60">FLAWLESS INTERACTIONS:</span>
            <span className="text-terminal font-bold">{stats.perfect}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-terminal/60">WASTED INGREDIENTS:</span>
            <span className="text-red-500 font-bold">{stats.trashed}</span>
          </div>
          <div className="pt-2 border-t border-terminal/10">
            <div className="flex justify-between">
              <span className="text-terminal/60">BASE REVENUE:</span>
              <span className="text-terminal font-bold">+{stats.moneyEarned}₩</span>
            </div>
            <div className="flex justify-between">
              <span className="text-terminal/60">TIP BONUS:</span>
              <span className="text-terminal font-bold">+{stats.tips}₩</span>
            </div>
            <div className="flex justify-between">
              <span className="text-terminal/60">REPUTATION SHIFT:</span>
              <span className={`${stats.repEarned >= 0 ? 'text-terminal' : 'text-red-500'} font-bold`}>
                {stats.repEarned >= 0 ? '+' : ''}{stats.repEarned}
              </span>
            </div>
          </div>
        </div>

        <div className="pt-4 border-t-2 border-terminal/30">
          <div className="flex justify-between items-center">
            <span className="text-terminal font-bold text-base">NET PROFIT:</span>
            <span className="text-terminal font-bold text-xl tracking-widest">
              {(stats.moneyEarned + stats.tips).toLocaleString()}₩
            </span>
          </div>
        </div>

        {day <= 1 && (
          <div className="bg-yellow-500/10 border border-yellow-500/50 p-3 text-[10px] text-yellow-500 font-bold space-y-1">
            <div>{"> SYS.MSG: Shift complete."}</div>
            <div>{"> To expand operations, explore [ RESEARCH & UPGRADES ] in the main menu."}</div>
          </div>
        )}

        {/* Reward Block for completing Orientation */}
        {day === 0 && isColorSettingUnlocked && (
          <div className="mt-4 p-3 border border-terminal text-terminal animate-pulse bg-terminal/5 space-y-1">
            <p className="text-[10px] font-bold tracking-tight">&gt; SYS.MSG: ORIENTATION COMPLETE.</p>
            <p className="text-[10px] font-bold tracking-tight">&gt; ADMIN PRIVILEGES ELEVATED.</p>
            <p className="font-bold text-yellow-500 text-[11px] mt-2 tracking-tighter">&gt; REWARD UNLOCKED: CRT PHOSPHOR COLOR CUSTOMIZATION</p>
          </div>
        )}

        <button 
          onClick={onNext}
          className="w-full py-3 bg-terminal text-[#0c0c0c] font-black text-sm tracking-[0.2em] hover:bg-terminal/80 transition-all active:scale-95 uppercase"
        >
          [ TRANSMIT DATA (NEXT) ]
        </button>
      </motion.div>
    </div>
  );
});
