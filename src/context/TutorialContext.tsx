import React, { createContext, useContext, useReducer, useEffect } from 'react';

export type TutorialState = 
  | 'IDLE' 
  | 'PHASE_0_AWAITING' 
  | 'PHASE_1_GREETING_VIBE_CHECK' 
  | 'PHASE_2_NEW_DEMOGRAPHIC' 
  | 'PHASE_3_VIP_DEMOGRAPHIC' 
  | 'PHASE_4_QUEUE_EXPLANATION' 
  | 'PHASE_5_COOKING_BASIC' 
  | 'PHASE_6_COOKING_MULTI_STEP'
  | 'COMPLETED';

interface TutorialStateContext {
  state: TutorialState;
  hasSeenShopTutorial: boolean;
}

type TutorialAction = 
  | { type: 'START_TUTORIAL' }
  | { type: 'ADVANCE' }
  | { type: 'SET_STATE'; payload: TutorialState }
  | { type: 'SKIP_TUTORIAL' };

interface TutorialDispatchContext {
  dispatch: React.Dispatch<TutorialAction>;
}

const TutorialContext = createContext<{ state: TutorialStateContext; dispatch: React.Dispatch<TutorialAction> } | null>(null);

const initialState: TutorialStateContext = {
  state: 'IDLE',
  hasSeenShopTutorial: false
};

function tutorialReducer(state: TutorialStateContext, action: TutorialAction): TutorialStateContext {
  switch (action.type) {
    case 'START_TUTORIAL':
      return { ...state, state: 'PHASE_0_AWAITING' };
    case 'SET_STATE':
      return { ...state, state: action.payload };
    case 'ADVANCE':
      switch (state.state) {
        case 'PHASE_0_AWAITING': return { ...state, state: 'PHASE_1_GREETING_VIBE_CHECK' };
        case 'PHASE_1_GREETING_VIBE_CHECK': return { ...state, state: 'PHASE_4_QUEUE_EXPLANATION' }; // Follows first customer
        case 'PHASE_4_QUEUE_EXPLANATION': return { ...state, state: 'PHASE_5_COOKING_BASIC' };
        case 'PHASE_5_COOKING_BASIC': return { ...state, state: 'PHASE_2_NEW_DEMOGRAPHIC' };
        case 'PHASE_2_NEW_DEMOGRAPHIC': return { ...state, state: 'PHASE_6_COOKING_MULTI_STEP' };
        case 'PHASE_6_COOKING_MULTI_STEP': return { ...state, state: 'PHASE_3_VIP_DEMOGRAPHIC' };
        case 'PHASE_3_VIP_DEMOGRAPHIC': return { ...state, state: 'COMPLETED', hasSeenShopTutorial: true };
        default: return state;
      }
    case 'SKIP_TUTORIAL':
      return { ...state, state: 'COMPLETED', hasSeenShopTutorial: true };
    default:
      return state;
  }
}

export const TutorialProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, dispatch] = useReducer(tutorialReducer, initialState);

  // Sync with local storage or game save if needed, for now just basic
  return (
    <TutorialContext.Provider value={{ state, dispatch }}>
      {children}
    </TutorialContext.Provider>
  );
};

export const useTutorial = () => {
  const context = useContext(TutorialContext);
  if (!context) {
    throw new Error('useTutorial must be used within a TutorialProvider');
  }
  return context;
};
