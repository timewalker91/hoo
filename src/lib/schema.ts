import { z } from "zod";

/**
 * The model's reading of a message. The model only reads and extracts —
 * it never decides the verdict (code does that, in later steps).
 */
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
});

export type Reading = z.infer<typeof ReadingSchema>;
export type RedFlag = z.infer<typeof ReadingSchema>["red_flags"][number];
