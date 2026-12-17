/**
 * The scam script tracker: for each scam type, the ordered stages of the
 * typical script and what scammers usually ask for next. The model's stage
 * label is mapped to a stage index tolerantly; unknown → no tracker.
 */

export type ScriptStage = {
  id: string;
  /** Short English label (translations live in i18n.ts). */
  label: string;
  /** What they usually ask for next. */
  next: string;
};

type StageDef = ScriptStage & {
  /** Other stage labels the model may return for this stage. */
  aliases: string[];
};

export type ScamScript = {
  scam_type: string;
  name: string;
  stages: ScriptStage[];
};

const SCRIPT_DEFS: Record<string, { name: string; stages: StageDef[] }> = {
  pig_butchering: {
    name: "Pig butchering (investment scam)",
    stages: [
      {
        id: "wrong_number_opener",
        label: "Wrong-number opener",
        next: "Friendly chatting to build trust",
        aliases: ["wrong_number", "opener", "first_contact", "introduction"],
      },
      {
        id: "friendship",
        label: "Friendship and trust",
        next: "An investment app or crypto platform",
        aliases: ["chatting", "building_trust", "trust", "getting_to_know", "relationship"],
      },
      {
        id: "investment_app",
        label: "Investment app",
        next: "A fake withdrawal fee or tax",
        aliases: ["investment", "investment_platform", "investment_pitch", "investment_offer", "trading", "crypto_platform", "app"],
      },
      {
        id: "withdrawal_fee",
        label: "Withdrawal fee or tax",
        next: "More fees, or a fake 'recovery' service",
        aliases: ["fee_request", "withdrawal_tax", "tax", "fake_fee", "release_fee", "payout_fee"],
      },
      {
        id: "more_fees_or_recovery",
        label: "More fees or fake 'recovery'",
        next: "Stop paying — paying more won't get the money back",
        aliases: ["more_fees", "recovery", "recovery_offer", "additional_fees", "second_fee"],
      },
    ],
  },
  fake_toll_delivery: {
    name: "Fake toll or delivery fee",
    stages: [
      {
        id: "text",
        label: "Urgent fee text",
        next: "A link to pay",
        aliases: ["fee_request", "alert", "notification", "demand", "payment_request", "unpaid_toll", "delivery_notice", "toll_notice"],
      },
      {
        id: "link",
        label: "Link to pay",
        next: "Your card details on a fake page",
        aliases: ["url", "phishing_link", "payment_link"],
      },
      {
        id: "card_details",
        label: "Card details requested",
        next: "Never enter card details from a link — call the company yourself",
        aliases: ["payment_details", "checkout", "card_info", "card_payment"],
      },
    ],
  },
  bank_impersonation: {
    name: "Bank impersonation",
    stages: [
      {
        id: "alert",
        label: "Fraud alert",
        next: "A request for your one-time code",
        aliases: ["impersonation", "fraud_alert", "suspicious_activity", "account_locked"],
      },
      {
        id: "code",
        label: "One-time code request",
        next: "Moving money to a different account",
        aliases: ["code_request", "one_time_code", "otp", "verification_code"],
      },
      {
        id: "account_transfer",
        label: "Account transfer request",
        next: "Hang up and call your bank using the number on your card",
        aliases: ["safe_account", "transfer", "money_transfer", "zelle", "payment_request"],
      },
    ],
  },
  tech_support: {
    name: "Tech support",
    stages: [
      {
        id: "popup_call",
        label: "Pop-up or call about a virus",
        next: "Remote access to your computer",
        aliases: ["pop_up", "popup", "call", "support_scam", "virus_alert", "alert", "phone_call"],
      },
      {
        id: "remote_access",
        label: "Remote access",
        next: "Your bank login or a payment",
        aliases: ["remote_support", "installation", "software"],
      },
      {
        id: "bank_login",
        label: "Bank login or payment",
        next: "Disconnect and call the company yourself",
        aliases: ["login", "credentials", "payment", "bank_access"],
      },
    ],
  },
  romance: {
    name: "Romance",
    stages: [
      {
        id: "affection",
        label: "Affection and trust",
        next: "An emergency or travel cost",
        aliases: ["courtship", "love_bombing", "friendship", "chatting", "romance"],
      },
      {
        id: "emergency",
        label: "Emergency or money request",
        next: "More money requests",
        aliases: ["crisis", "money_request", "medical_bill", "travel_fee", "travel_fees", "fee_request"],
      },
      {
        id: "money",
        label: "Money requests",
        next: "Stop paying and talk to someone you trust",
        aliases: ["payment", "payment_request", "wire_request"],
      },
    ],
  },
  crypto_recovery: {
    name: "Crypto 'recovery' service",
    stages: [
      {
        id: "promise",
        label: "Promise to recover your funds",
        next: "An upfront fee",
        aliases: ["recovery_offer", "offer", "recovery", "recovery_service", "recovery_pitch"],
      },
      {
        id: "upfront_fee",
        label: "Upfront fee",
        next: "Stop paying — real recovery doesn't ask for an upfront fee",
        aliases: ["fee_request", "processing_fee", "recovery_fee", "payment_request", "advance_fee"],
      },
    ],
  },
  gift_card: {
    name: "Gift-card request",
    stages: [
      {
        id: "urgent_favor",
        label: "Urgent favor from someone you know",
        next: "Buying gift cards and sharing the codes",
        aliases: ["favor", "impersonation", "family_emergency", "emergency", "payment_request"],
      },
      {
        id: "codes",
        label: "Gift-card codes",
        next: "Stop — gift-card codes can't be reversed",
        aliases: ["gift_card_codes", "card_codes", "code_request"],
      },
    ],
  },
  crypto_atm: {
    name: "Crypto ATM",
    stages: [
      {
        id: "instructions",
        label: "Instructions to deposit",
        next: "More deposits",
        aliases: ["payment_instructions", "atm_instructions", "deposit_instructions", "fee_request", "refund"],
      },
      {
        id: "more_deposits",
        label: "More deposits requested",
        next: "Stop and call your bank",
        aliases: ["additional_deposits", "second_deposit", "top_up"],
      },
    ],
  },
};

export const SCRIPTS: Record<string, ScamScript> = Object.fromEntries(
  Object.entries(SCRIPT_DEFS).map(([scam_type, def]) => [
    scam_type,
    {
      scam_type,
      name: def.name,
      stages: def.stages.map(({ id, label, next }) => ({ id, label, next })),
    },
  ]),
);

/** All stage ids across all scripts (used by i18n tests). */
export const ALL_STAGE_IDS: string[] = Object.values(SCRIPTS).flatMap((s) =>
  s.stages.map((st) => st.id),
);

function normalizeStage(stage: string): string {
  return stage.trim().toLowerCase().replace(/[\s-]+/g, "_");
}

/** Map the model's stage label to a stage index for this scam type. Null if unknown. */
export function findStageIndex(scam_type: string, stage: string | null): number | null {
  const def = SCRIPT_DEFS[scam_type];
  if (!def || !stage) return null;
  const normalized = normalizeStage(stage);
  if (!normalized) return null;

  // 1. Exact match on a stage id or one of its aliases.
  const exact = def.stages.findIndex(
    (s) => s.id === normalized || s.aliases.includes(normalized),
  );
  if (exact >= 0) return exact;

  // 2. Tolerant: the stage label contains a stage id or a long alias
  //    (e.g. "withdrawal_fee_request" contains "withdrawal_fee").
  for (let i = 0; i < def.stages.length; i++) {
    const keys = [def.stages[i].id, ...def.stages[i].aliases];
    if (keys.some((k) => k.length >= 5 && normalized.includes(k))) return i;
  }
  return null;
}

export type Tracker = {
  scam_type: string;
  name: string;
  currentIndex: number;
  stages: ScriptStage[];
};

/** Look up the tracker for a reading. Unknown scam_type or unmapped stage → null. */
export function getTracker(scam_type: string | null, stage: string | null): Tracker | null {
  if (!scam_type) return null;
  const script = SCRIPTS[scam_type];
  if (!script) return null;
  const currentIndex = findStageIndex(scam_type, stage);
  if (currentIndex === null) return null;
  return {
    scam_type,
    name: script.name,
    currentIndex,
    stages: script.stages,
  };
}
