import { Word, PolitenessLevel } from '../../types';

export const ENGINE_WORDS: Word[] = [
  { id: 'o1', text: '고기', meaning: 'Meat', type: 'object', icon: '🥩' },
  { id: 'o2', text: '감자', meaning: 'Potato', type: 'object', icon: '🥔' },
  { id: 'o3', text: '치즈', meaning: 'Cheese', type: 'object', icon: '🧀' },
  { id: 'o4', text: '김치', meaning: 'Kimchi', type: 'object', icon: '🥬' },
  { id: 'l1', text: '튀김기', meaning: 'Fryer', type: 'location', icon: '🍟' },
  { id: 'l2', text: '그릴', meaning: 'Grill', type: 'location', icon: '♨️' },
  { id: 'v1', text: '굽다', meaning: 'To Grill', type: 'verb', icon: '🔥' },
  { id: 'v2', text: '튀기다', meaning: 'To Fry', type: 'verb', icon: '⚡' },
  { id: 'p2', text: '를', meaning: 'Object Cog', type: 'particle' },
  { id: 'p3', text: '에서', meaning: 'Location Cog', type: 'particle' },
  { id: 'p4', text: '요', meaning: 'Polite Cog', type: 'particle' },
  { id: 'p5', text: '습니다', meaning: 'Formal Cog', type: 'particle' },
  { id: 'p6', text: '에', meaning: 'In/To Cog', type: 'particle' },
  { id: 'o5', text: '양파', meaning: 'Onion', type: 'object', icon: '🧅' },
  { id: 'o6', text: '매운 소스', meaning: 'Spicy Sauce', type: 'object', icon: '🌶️' },
  { id: 'v3', text: '넣다', meaning: 'To Add', type: 'verb', icon: '➕' },
  { id: 'o8', text: '탄산음료', meaning: 'Soda', type: 'object', icon: '🧪' },
  { id: 'o9', text: '주스', meaning: 'Juice', type: 'object', icon: '🧃' },
  { id: 'v4', text: '따르다', meaning: 'Pour', type: 'verb', icon: '💧' },
  { id: 'l3', text: '컵', meaning: 'Cup', type: 'location', icon: '🥛' },
];

export const MENU_CATALOG: Record<string, { name: string, icon: string }> = {
  burger: { name: '버거', icon: '🍔' },
  cheeseburger: { name: '치즈버거', icon: '🧀' },
  fries: { name: '감자튀김', icon: '🍟' },
  kimchiburger: { name: '김치버거', icon: '🥬' },
  soda: { name: '음료수', icon: '🥤' },
  juice: { name: '주스', icon: '🧃' }
};

export const RUINED_DISH_ASCII = `
   ( )   (
    )  (  )
  | #### |
  | #### |
  |______|
 [ RUINED ]
`;

export const TAG_TRANSLATION: Record<string, string> = {
  "Negative": "NEG_REQ",
  "Native Cntr": "NATIVE_QTY",
  "Positive": "POS_REQ",
  "Sino Cntr": "SINO_QTY"
};

export const IDLE_THOUGHTS = [
  "> It's quiet... too quiet.",
  "> I hope the rent doesn't go up again next week.",
  "> The weather is terrible today. Bad for business.",
  "> Did I leave the fryer on? No, I'm just paranoid.",
  "> If I get a 5-star rating, maybe I can finally upgrade this rust bucket.",
  "> I wonder if the cat is okay at home.",
  "> That last customer looked like someone I knew from school.",
  "> My feet are killing me. I need new boots.",
];

export const FIRE_ASCII = `
     (  )   (  )
    (  ) (  ) ( )
   (  ) (  ) (  )
  (  ) (  ) (  )
`;

export const LOCATION_BACKGROUNDS: Record<string, { bg: string, ground: string }> = {
  residence: {
    bg: `
   [^^^]     [^^^]                 [^^^]     [^^^]
   |___|     |___|                 |___|     |___|
 -------------------------------------------------
    `,
    ground: "============================================================="
  },
  univ: {
    bg: `
    [ CAMPUS ]
     |  |  |
     |  |  |
     |__|__|
    `,
    ground: "============================================================="
  },
  business: {
    bg: `
   _||_  _||_  _||_  _||_  _||_
   |  |  |  |  |  |  |  |  |  |
    `,
    ground: "============================================================="
  },
  park: {
    bg: `
      _  _  _
     ( )( )( )
      |  |  |
    `,
    ground: "..................................................."
  }
};

export const FORMAL_GREETINGS = [
  { ko: "안녕하십니까", en: "Hello" },
  { ko: "어서 오십시오", en: "Welcome" },
  { ko: "무엇을 준비해 드릴까요?", en: "What shall I prepare?" },
  { ko: "주문하시겠습니까?", en: "Would you like to order?" }
];

export const POLITE_GREETINGS = [
  { ko: "어서오세요", en: "Welcome" },
  { ko: "안녕하세요, 뭐 드릴까요?", en: "Hello, what can I get you?" },
  { ko: "주문 도와드릴까요?", en: "Can I help with your order?" },
  { ko: "반갑습니다!", en: "Nice to see you!" }
];

export const CASUAL_GREETINGS = [
  { ko: "안녕! 뭐 줄까?", en: "Hi! What should I give you?" },
  { ko: "왔어? 뭐 먹을래?", en: "You're here? What do you wanna eat?" },
  { ko: "배고프지? 주문해!", en: "Hungry, right? Order up!" },
  { ko: "빨리 만들어 줄게!", en: "I'll make it fast!" }
];

export const CUSTOMER_TYPES: { type: 'STUDENT' | 'STANDARD' | 'VIP', politeness: PolitenessLevel, label: string }[] = [
  { type: 'STUDENT', politeness: 'CASUAL', label: 'Student (Casual)' },
  { type: 'STANDARD', politeness: 'POLITE', label: 'Citizen (Polite)' },
  { type: 'VIP', politeness: 'FORMAL', label: 'Inspector (Formal)' },
];

export type GreetingSet = {
  formal: { ko: string; en: string };
  polite: { ko: string; en: string };
  casual: { ko: string; en: string };
};
