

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
export type GreetingSet = {
  formal: { ko: string; en: string };
  polite: { ko: string; en: string };
  casual: { ko: string; en: string };
};
