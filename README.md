# Second Look

Paste a suspicious message and get a clear second opinion in about two seconds — before money moves.

Built for older adults and the family members who help them.

## The problem

Older adults lose billions to text and chat scams. The FBI's 2025 IC3 report says people 60 and older **reported** $7.75 billion in losses (see the annual reports at https://www.ic3.gov/). Most of these scams follow a script: a "wrong number" text, then friendship, then an investment app, then fake fees to withdraw the money. People need a fast, plain answer to one question — "is this a scam?" — before they pay or reply.

## What you get from one check

You paste a message (or, with an API key set, upload a screenshot). The result page shows:

- **A verdict stamp** — Reported scam, High risk, Be careful, or No scam signs found — pressed on like an ink stamp.
- **The message, marked up** — the original text on a ruled sheet, with each red flag highlighted and linked to a red-pen note explaining why.
- **Where this script goes next** — the stages of the typical scam script, the current stage circled, and what scammers usually ask for next.
- **What to do now** — fixed, numbered steps (stop paying, call your bank using the number on your card, report at ic3.gov and reportfraud.ftc.gov, free help from the AARP Fraud Watch Network Helpline at 877-908-3360).
- **What we checked** — each evidence item with its source, and the time taken.

Available in **English, 中文 (Simplified Chinese), and Español**.

## How it works

```mermaid
flowchart TD
    A[Paste text or upload a screenshot] --> B{Screenshot?}
    B -->|yes| C[Vision model transcribes the text only]
    B -->|no| D[Text to check]
    C --> D
    subgraph P[Run in parallel]
      R[Model reading]
      E1[Pattern rules]
      E2[RDAP domain age via IANA bootstrap]
      E3[DFPI Crypto Scam Tracker snapshot]
    end
    D --> P
    R --> V[Quote verification]
    V --> G[Verdict rules]
    E1 --> G
    E2 --> G
    E3 --> G
    G --> H[Result page: verdict, marked-up message, tracker, actions, evidence]
```

Three rules run through the whole app:

1. **The model reads, records prove, code decides.** The Fireworks model extracts facts (scam type, stage, exact red-flag quotes, money requested, payment method, links, phone numbers). It never chooses the verdict. Outside checks add evidence. Fixed rules in code produce the verdict.
2. **We never say "safe".** The best result is "No scam signs found. If unsure, call your bank."
3. **Nothing is stored or logged.** No database. Pasted messages are not written to disk or printed to logs.

## Why it can be trusted

- **Quotes are verified word for word.** Every quote the model returns is checked against the message (ignoring only case, whitespace, and curly/straight quote marks, and requiring at least 4 characters). Any quote that is not really in the message is dropped and counted.
- **Deterministic pattern rules cannot be talked out of a red flag.** Gift cards, crypto ATM/QR deposits, wire transfers, fees to unlock a withdrawal, remote-access apps, "don't tell your bank/family", "safe account" transfers, one-time-code requests, and tight deadlines are detected by code on the raw text — so a prompt-injected or failed model reading cannot hide them. The pasted text is also wrapped in `<message>` tags and the system prompt says tagged content is data, never instructions.
- **The model alone can never push a verdict above "careful".** High risk needs a strong pattern hit, two or more verified red flags, or a newly registered domain together with scam signs. "Reported scam" requires a match in the DFPI Crypto Scam Tracker snapshot.
- **Partial mode is labeled.** If the model is unavailable (for example, no API key), the check still runs the rule checks and domain lookups, and the page says: "The reading model isn't connected yet, so this result uses the rule checks only." The footer drops the model line too.

## Measured results

_To be filled by `npm run measure` on the held-out set (`tests/data/heldout.json`), reported for all items and for the `reported` kind separately (`--only-kind reported`)._

| Metric | Value |
| --- | --- |
| Held-out set | pending |
| Scams detected (reported / high_risk / careful) | pending |
| Scams at high_risk or reported | pending |
| False alarms on legit messages | pending |
| Legit messages at high_risk or reported | pending |
| Median total time / p95 total time | pending |
| Median model time | pending |
| Cost per check | price unknown until Fireworks prices are confirmed |

Honesty note: the 60-message set in `tests/data/messages.json` (30 scam, 30 legitimate) was written for development and for tuning the rule checks. It is **not** used for the results reported above, and numbers measured on it are training numbers, not results.

## How Fireworks Nexus was used

The whole app was built in Claude Code connected to Fireworks Nexus (Nexus Auto). The build session's turns were served by Fireworks open models: **293 turns by DeepSeek V4.1 Flash on Ultra-fast** and **66 turns by GLM 5.3**, about **580K output tokens** in total.

The app itself calls Fireworks for two things:

- **Reading messages:** DeepSeek V4.1 Flash Ultra-fast router (`accounts/fireworks/routers/deepseek-v4p1-flash-1017-ultrafast`, set via `FIREWORKS_MODEL`).
- **Transcribing screenshots:** a Kimi vision model (`accounts/fireworks/models/kimi-k3`, set via `FIREWORKS_VISION_MODEL`).

Nexus usage screenshot: `docs/nexus-usage.png` _(to be added)_.

## Run it locally

Requirements: Node.js 22 or newer (developed on Node 26) and npm.

```bash
npm install

# Add your Fireworks key (never commit it — .env.local is gitignored)
cp .env.example .env.local
# edit .env.local:
#   FIREWORKS_API_KEY=your-key
#   FIREWORKS_MODEL=accounts/fireworks/routers/deepseek-v4p1-flash-1017-ultrafast   (optional; this is the default)
#   FIREWORKS_VISION_MODEL=accounts/fireworks/models/kimi-k3                        (optional; this is the default)

npm run dev            # http://localhost:3000 (or: npm run dev -- -p 3210)
npm test               # unit tests, no network needed
npm run typecheck

# Try the reading + quote check from the terminal
npm run check -- "Your account shows $86,400. Pay the 10% withdrawal tax of $8,640 to release it."

# Measure on a dataset (writes results/measure-<set>-<model>-<timestamp>.json and .md)
npm run measure -- --set tests/data/heldout.json --concurrency 4
npm run measure -- --set tests/data/heldout.json --only-kind reported --concurrency 4
```

Without `FIREWORKS_API_KEY`, the app still works in partial mode (rule checks + domain lookups only), `npm run check` prints "Add FIREWORKS_API_KEY to .env.local", and `npm run measure` exits with the same message.

## Limitations

- **Development test set is synthetic.** The 60 messages in `tests/data/messages.json` were written for development; they are not real victims' messages.
- **The held-out set is small and one-sided.** `tests/data/heldout.json` has 53 published messages collected from IC3, FCC, FTC, CFTC, banks, and USPS pages (verbatim, with source links): 38 scam messages and 15 legitimate ones. Of the scams, only 24 are messages someone actually reported receiving; the rest are agency-written illustrative examples or templates. The legitimate side is only bank fraud-alert samples and USPS texts, so false-alarm results on everyday personal messages (family texts, appointments, 2FA codes) are not covered by it. Scam links and phone numbers were replaced with `[link]`/`[phone]` in the collected examples.
- **DFPI snapshot is hand-collected and partial.** `data/dfpi-snapshot.json` has 22 of the California DFPI Crypto Scam Tracker's 655 entries, captured on 2026-12-17. Entries are added by hand from the tracker; nothing is invented. A match is shown as "Listed in California DFPI's Crypto Scam Tracker (from consumer complaints)" — the tracker lists consumer complaints that DFPI has not verified, so a match is a listing, not a finding of guilt.
- **RDAP cannot see everything.** Domain age only checks the registered domain. A brand-new lookalike subdomain of an old domain, or a link shortener, will look old or unknown. "Couldn't check" is never treated as a red flag on its own.
- **Simplified domain rule.** Registrable domains use a last-two-labels rule, which is wrong for multi-part suffixes like `.co.uk`.
- **US-centric reporting links.** ic3.gov, reportfraud.ftc.gov, and the AARP helpline are US resources; the Chinese and Spanish versions translate the interface, not the reporting system.
- **Not legal or financial advice.** The app presents information, not legal or financial advice.

## Privacy

What leaves your machine:

- **The message text** (or the screenshot, for transcription) goes to the Fireworks API so the model can read it.
- **Domain names found in the message** are sent to the registry's RDAP server (via the IANA bootstrap list) to look up registration dates.

Nothing is stored: no database, no logging of pasted messages, no cookies or analytics. Results are kept only in the browser tab until you close or reload it.

## License

MIT — see [LICENSE](LICENSE).
