import { useState, useCallback, useEffect, useLayoutEffect, useRef, Dispatch, SetStateAction } from 'react';
import { Customer, PolitenessLevel, OrderQueueItem } from '../../../types';
import { FORMAL_GREETINGS, POLITE_GREETINGS, CASUAL_GREETINGS } from '../constants';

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
  const [greetingFeedback, setGreetingFeedback] = useState<string | null>(null);
  const [currentGreetings, setCurrentGreetings] = useState<{
    formal: { ko: string, en: string },
    polite: { ko: string, en: string },
    casual: { ko: string, en: string }
  }>({
    formal: FORMAL_GREETINGS[0]!,
    polite: POLITE_GREETINGS[0]!,
    casual: CASUAL_GREETINGS[0]!
  });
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

  const handleGreeting = useCallback((level: PolitenessLevel) => {
    const currentCustomer = customerRef.current;
    if (!currentCustomer) return;

    const isPerfect = level === currentCustomer.politenessRequired;
    const isGoodEnough = !isPerfect && level === 'POLITE';

    setLastGreetingWasPerfect(isPerfect); // for stats

    if (isPerfect) {
      setPatience(prev => Math.min(100, prev + 25));
      setGreetingFeedback('PERFECT GREETING! +25% PATIENCE');
    } else if (isGoodEnough) {
      setPatience(prev => Math.min(100, prev + 10));
      setGreetingFeedback('GOOD ENOUGH. +10% PATIENCE');
    } else {
      setPatience(prev => Math.max(10, prev - 30));
      setGreetingFeedback('TOO CASUAL / TOO FORMAL. PATIENCE -30%');
    }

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
  }, [setPatience, setServingPhase, setOrderQueue, setActiveQueueIndex]);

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
