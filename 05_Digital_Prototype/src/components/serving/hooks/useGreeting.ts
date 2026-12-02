import { useState, useCallback, useEffect, useLayoutEffect, useRef, Dispatch, SetStateAction } from 'react';
import { Customer, PolitenessLevel, OrderQueueItem } from '../../../types';
import { useGameData } from '../../../context/DataContext';
import { useGame } from '../../../context/GameContext';

interface UseGreetingProps {
  customer: Customer | null;
  servingPhase: string;
  setServingPhase: Dispatch<SetStateAction<any>>;
  setOrderQueue: Dispatch<SetStateAction<OrderQueueItem[]>>;
  setActiveQueueIndex: Dispatch<SetStateAction<number | null>>;
  setPatience: Dispatch<SetStateAction<number>>;
}

export function useGreeting({
  customer,
  servingPhase,
  setServingPhase,
  setOrderQueue,
  setActiveQueueIndex,
  setPatience
}: UseGreetingProps) {
  const { data: gameData } = useGameData();
  const { dispatchAction } = useGame();
  const greetings = gameData?.customerDialogue?.greetings;

  const [greetingFeedback, setGreetingFeedback] = useState<string | null>(null);
  const [currentGreetings, setCurrentGreetings] = useState<{
    formal: { ko: string, en: string },
    polite: { ko: string, en: string },
    casual: { ko: string, en: string }
  }>({
    formal: { ko: '', en: '' },
    polite: { ko: '', en: '' },
    casual: { ko: '', en: '' }
  });

  useEffect(() => {
    if (greetings) {
      setCurrentGreetings({
        formal: greetings.formal[0] || { ko: '', en: '' },
        polite: greetings.polite[0] || { ko: '', en: '' },
        casual: greetings.casual[0] || { ko: '', en: '' }
      });
    }
  }, [greetings]);

  const [lastGreetingWasPerfect, setLastGreetingWasPerfect] = useState(false);

  // Mutable refs for stable callbacks
  const customerRef = useRef(customer);
  const servingPhaseRef = useRef(servingPhase);
  const greetingFeedbackRef = useRef(greetingFeedback);

  useLayoutEffect(() => {
    customerRef.current = customer;
    servingPhaseRef.current = servingPhase;
    greetingFeedbackRef.current = greetingFeedback;
  });

  const handleGreeting = useCallback(async (level: PolitenessLevel) => {
    const currentCustomer = customerRef.current;
    if (!currentCustomer) return;

    const outcome = await dispatchAction({
      type: 'submitGreeting',
      chosen: level,
      required: currentCustomer.politenessRequired,
      currentPatience: 100,
    });
    const evalRes = outcome?.greetingEval;
    if (!evalRes) return;
    setLastGreetingWasPerfect(evalRes.isPerfect);

    if (evalRes.isPerfect) {
      setPatience(prev => Math.min(100, prev + 25));
    } else if (evalRes.isGoodEnough) {
      setPatience(prev => Math.min(100, prev + 10));
    } else {
      setPatience(prev => Math.max(10, prev - 30));
    }
    setGreetingFeedback(evalRes.feedbackMessage);

    // Transition to queue after a short delay
    setTimeout(() => {
      setGreetingFeedback(null);
      setServingPhase('QUEUE');
      
      // Initialize queue if not already done using functional update
      setOrderQueue(prevQueue => {
        if (prevQueue.length === 0) {
          setActiveQueueIndex(0);
          return currentCustomer.targetItems.map(item => ({
            ...item,
            isCompleted: false,
            completed: false
          }));
        }
        return prevQueue;
      });
    }, 1200);
  }, [dispatchAction, setPatience, setServingPhase, setOrderQueue, setActiveQueueIndex]);

  // Keyboard Shortcuts for Greeting Phase
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (servingPhaseRef.current !== 'GREETING' || !customerRef.current || greetingFeedbackRef.current) return;
      
      if (e.key === '1') handleGreeting('FORMAL');
      if (e.key === '2') handleGreeting('POLITE');
      if (e.key === '3') handleGreeting('CASUAL');
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleGreeting]);

  return {
    greetingFeedback,
    setGreetingFeedback,
    currentGreetings,
    setCurrentGreetings,
    lastGreetingWasPerfect,
    setLastGreetingWasPerfect,
    handleGreeting
  };
}
