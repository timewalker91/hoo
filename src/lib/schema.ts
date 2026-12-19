import { z } from "zod";

/**
 * The model's reading of a message. The model only reads and extracts —
 * it never decides the verdict (code does that, in later steps).
 */
/** Who the message claims to be from (10a). Drives the "ask something only the real one would know" card. */
export const CLAIMED_IDENTITIES = [
  "family_or_friend",
  "bank_or_card",
  "government_or_police",
  "company_or_tech",
  "none",
] as const;
export type ClaimedIdentity = (typeof CLAIMED_IDENTITIES)[number];

export const ReadingSchema = z.object({
  scam_type: z.enum([
    "pig_butchering",
    "fake_toll_delivery",
    "bank_impersonation",
    "tech_support",
    "romance",
    "crypto_recovery",
    "gift_card",
    "crypto_atm",
    "other",
    "none",
  ]),
  /** Where in a scam script this message sits, e.g. "withdrawal_fee". Null if unknown. */
  stage: z.string().nullable(),
  /** Red flags. `quote` must be copied exactly from the message. */
  red_flags: z.array(
    z.object({
      quote: z.string(),
      why: z.string(),
    }),
  ),
  /** e.g. "$8,640". Null if no money is requested. */
  money_requested: z.string().nullable(),
  payment_method: z.enum([
    "crypto",
    "crypto_atm",
    "gift_card",
    "wire",
    "zelle_or_p2p",
    "bank_transfer",
    "other",
    "none",
  ]),
  urls: z.array(z.string()),
  phones: z.array(z.string()),
  /**
   * Who the message claims to be from. Optional in the TypeScript type (older
   * fixtures omit it) but always required in the JSON schema sent to the model.
   * `identity_quote` must be copied word for word from the message; check-flow
   * drops the identity to "none" if the quote is not really there.
   */
  claimed_identity: z.enum(CLAIMED_IDENTITIES).optional(),
  identity_quote: z.string().nullable().optional(),
  /**
   * Only meaningful when the person has asked a question only the real one
   * would know (Listen mode): did the caller dodge it? `dodge_quote` is the
   * exact words showing it. Always false / null otherwise.
   */
  dodged_question: z.boolean().optional(),
  dodge_quote: z.string().nullable().optional(),
});

export type Reading = z.infer<typeof ReadingSchema>;
export type RedFlag = z.infer<typeof ReadingSchema>["red_flags"][number];
