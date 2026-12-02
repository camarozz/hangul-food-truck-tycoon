import React from 'react';
import { motion } from 'framer-motion';
import { Location, TruckConfig, Customer } from '../../types';
import { LOCATION_BACKGROUNDS } from './constants';
import { useGameData } from '../../context/DataContext';

interface SceneStageProps {
  location: Location | null;
  activeMenu: string[];
  truckConfig: TruckConfig;
  truckAscii: string[];
  customer: Customer | null;
  servingPhase: string;
}

const SceneStage: React.FC<SceneStageProps> = React.memo(({
  location,
  activeMenu,
  truckConfig,
  truckAscii,
  customer,
  servingPhase
}) => {
  const { data: gameData } = useGameData();
  return (
    <div className="terminal-border p-0 bg-[#0c0c0c] relative min-h-[160px] flex flex-col">
      <div className="bg-terminal/10 px-2 py-0.5 text-[10px] font-bold border-b border-terminal/30 flex items-center">
        <span>[ LOCATION: {location?.name.toUpperCase()} ({location?.koName}) ]</span>
      </div>
      
      <div className="flex-1 relative flex flex-col items-center justify-end pb-2 overflow-hidden">
        {/* Background Layer */}
        <pre className="ascii-art text-[8px] sm:text-[10px] leading-tight absolute top-4 select-none pointer-events-none opacity-20" style={{ color: 'var(--terminal-color)' }}>
          {location ? LOCATION_BACKGROUNDS[location.id]?.bg : LOCATION_BACKGROUNDS.residence!.bg}
        </pre>
        
        {/* Street Scene Container - Grounded Baseline */}
        <div className="flex items-end justify-center gap-8 relative z-20 w-full px-4">
          
          {/* Menu Board */}
          <div 
            className="ascii-menu-board shrink-0" 
            style={{ 
              width: '19ch', 
              display: 'flex', 
              flexDirection: 'column', 
              alignSelf: 'flex-end', 
              fontFamily: "monospace, 'Courier New', Courier", 
              whiteSpace: 'pre',
              lineHeight: '1.2',
              fontSize: '9px',
              color: 'inherit'
            }}
          >
            {/* Header */}
            <div>|=================|</div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>|</span><span> K-BITE 메뉴 </span><span>|</span>
            </div>
            <div>|-----------------|</div>

            {/* Dynamic Menu Loop */}
            {activeMenu.map((id, idx) => {
              const recipe = gameData?.recipes[id];
              const item = recipe ? { name: recipe.koName, icon: recipe.icon } : { name: id, icon: '?' };
              return (
                <div key={`${id}-${idx}`} style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>| &gt; [{item.icon}] {item.name}</span>
                  <span>|</span>
                </div>
              );
            })}

            {/* Footer & Legs */}
            <div>|=================|</div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>||</span>
              <span>||</span>
            </div>
          </div>

          {/* Truck Layer */}
          <div className="mb-0 flex flex-col items-center" style={{ alignSelf: 'flex-end' }}>
            <pre 
              className="ascii-art text-[10px] m-0" 
              style={{ 
                color: truckConfig.color.hex,
                lineHeight: '1.2',
                fontFamily: "monospace, 'Courier New', Courier"
              }}
            >
              {truckAscii.map((line, i) => (
                <div key={`truck-line-${i}`}>
                  {line.includes('{{CHASSIS}}') ? (
                    <React.Fragment>
                      {'  =|'}
                      <span style={(truckConfig.underglow && truckConfig.underglow.id !== 'none') ? { color: truckConfig.underglow.hex, textShadow: `0 0 8px ${truckConfig.underglow.hex}` } : {}}>
                        {(truckConfig.underglow && truckConfig.underglow.id !== 'none') ? '==' : '__'}
                      </span>
                      {'/ \\'}
                      <span style={(truckConfig.underglow && truckConfig.underglow.id !== 'none') ? { color: truckConfig.underglow.hex, textShadow: `0 0 8px ${truckConfig.underglow.hex}` } : {}}>
                        {truckConfig.underglow?.ascii || '_____________'}
                      </span>
                      {'|__/ \\_'}
                      {truckConfig.grill?.ascii || '=='}
                    </React.Fragment>
                  ) : (
                    line
                  )}
                </div>
              ))}
            </pre>
          </div>

          {/* Characters Container */}
          <div className="flex items-end gap-4 relative">
            {customer && servingPhase !== 'GREETING' && (
              <div className="flex flex-col items-center relative">
                {/* Vibe Check Thought Bubble */}
                <div className="absolute -top-10 left-1/2 -translate-x-1/2 w-max z-30">
                  <motion.div 
                    initial={{ scale: 0, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    className="bg-white text-black text-[8px] px-2 py-1 rounded-full mb-1 relative font-bold shadow-lg"
                  >
                    {customer.politenessRequired === 'CASUAL' ? 'AWKWARD. (Dropping "요")?' : 'HMM...'}
                    <div className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-2 h-2 bg-white rotate-45" />
                  </motion.div>
                </div>
                
                <pre 
                  className="text-[10px] select-none text-center w-full font-mono m-0" 
                  style={{ 
                    color: 'var(--terminal-color)',
                    lineHeight: '1.2'
                  }}
                >
{`(O_O)
|[=]|
 | | `}
                </pre>
              </div>
            )}
          </div>
        </div>

        {/* Ground Layer */}
        <div className="w-full z-10 pointer-events-none" style={{ marginTop: '-11px' }}>
          <pre className="ascii-art text-[10px] opacity-40 leading-none w-full text-center m-0" style={{ color: 'var(--terminal-color)' }}>
            {location ? LOCATION_BACKGROUNDS[location.id]?.ground : LOCATION_BACKGROUNDS.residence!.ground}
          </pre>
        </div>
      </div>
    </div>
  );
});

export default SceneStage;
