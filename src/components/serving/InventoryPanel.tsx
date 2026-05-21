import React from 'react';
import { Inventory } from '../../types';
import { useGameData } from '../../context/DataContext';

interface InventoryPanelProps {
  inventory: Inventory;
  usedSlots: number;
  activeMenu: string[];
}

export const InventoryPanel = React.memo(({ inventory, usedSlots, activeMenu }: InventoryPanelProps) => {
  const { data } = useGameData();
  return (
    <div className="terminal-border p-3 bg-[#0c0c0c] space-y-1 shrink-0">
      <div className="border-b border-terminal/30 pb-1 flex flex-col space-y-1">
        <div className="font-bold uppercase tracking-widest text-[10px]">
          [ INVENTORY / STACKS ] (Native)
        </div>
        <div className="flex items-center justify-between text-[9px]">
          <div className="flex items-center space-x-2 flex-1">
            <span>SLOTS USED:</span>
            <div className="flex-1 h-1.5 border border-terminal/30 bg-[#0c0c0c] max-w-[100px]">
              <div 
                className="h-full bg-terminal" 
                style={{ width: `${Math.min(100, (usedSlots / (inventory?.maxStorage || 1)) * 100)}%` }}
              />
            </div>
          </div>
          <span className="font-bold ml-2">
            {usedSlots}/{inventory?.maxStorage || 0} SLOTS
          </span>
        </div>
      </div>

      <div className="space-y-0.5 text-[10px]">
        {/* Unique ingredients from recipes relevant to active menu + onion if burgers are present */}
        {Array.from(new Set([
          ...activeMenu.flatMap(dishId => Object.keys(data?.recipes[dishId]?.requirements || {})),
          ...(activeMenu.some(id => id.includes('burger')) ? ['onion'] : [])
        ])).map(ingredientId => {
          const quantity = (inventory?.batches || [])
            .filter((b: any) => b.id === ingredientId)
            .reduce((acc: number, b: any) => acc + b.quantity, 0);

          const displayName = ingredientId === 'beef' ? '고기' 
                           : ingredientId === 'potato' ? '감자'
                           : ingredientId === 'cheese' ? '치즈'
                           : ingredientId === 'kimchi' ? '김치'
                           : ingredientId === 'onion' ? '양파'
                           : ingredientId === 'bun' ? '번'
                           : ingredientId === 'soda' ? '탄산음료'
                           : ingredientId === 'juice' ? '주스' : ingredientId;

          const isZero = quantity === 0;

          return (
            <div key={ingredientId} className={`flex justify-between ${isZero ? 'text-red-500 line-through opacity-70' : ''}`}>
              <span>&gt; {displayName}: {quantity}개</span>
              {isZero && <span className="font-bold text-[8px]">[OUT OF STOCK]</span>}
            </div>
          );
        })}
      </div>
    </div>
  );
});
