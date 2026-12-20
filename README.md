# Hoo

**Scam or not? Hoo tells you in seconds.**

**Try it: https://askhoo.vercel.app**

Hoo is a phone-first helper for older adults and the family members who look out for them. Tap one button and ask Hoo, or type, paste or add a screenshot. In about a second you see what's wrong and what to do — before money moves. Hoo the owl is the agent; the verdict always comes from fixed rules in code.

## How to use it

Tap **Check with Hoo**. The call screen opens — a big owl, "Hoo", and "Listening · 0:12" — and Hoo listens silently. It fills the screen and the page never scrolls: once captions appear the owl shrinks to a compact header, the captions scroll in the middle (newest at the bottom), and the red End button stays at the bottom. **Hoo never speaks on its own**: it only talks out loud when you tap a Read aloud button. There is no mode menu — detection is automatic.

1. **Talking to Hoo** — Hoo's questions and replies appear as text captions, each with a small **Read aloud** button (the mic pauses while it reads, then listens again). It asks a few short questions (who they said they were, what they wanted, how they wanted to be paid, any rush or secrecy), never more than about four, then checks your account and shows the result. If you say you're about to call a number from an email, text or pop-up, Hoo tells you to call the number on your card or the official website instead. The result screen has one **Read aloud** button that reads the verdict word, the one sentence and step 1.
2. **A call on this phone** — the call button appears only when a call is detected. If the microphone hears a two-person conversation, Hoo stops sending anything, discards what it heard before the detection, pauses the mic and shows a card: **"Sounds like you're on a call."** with one big button, [I'm on a call — let Hoo listen], and the note: "When you tap this, Hoo will say out loud: 'An AI assistant is listening and writing down this call.' Put your call on speaker so the other person hears it." Only when you tap it does Hoo say that notice — once, in the page language and then in English if the page isn't English. Then it listens silently in on-a-call mode (a small badge says "Hoo is listening · the call was told."): red banners for code-checked danger signs (gift cards, a Bitcoin machine, "read me the code"…), amber notes from the AI reading, the "Ask something only the real one would know" card, and a red alarm that vibrates where the phone supports it. Nothing is spoken during the call. The card also offers [No, I'm talking to Hoo] in case detection got it wrong.
3. **Type, paste or add a screenshot** — the "Type or paste" and "Add a screenshot" links open one box for texts, chats and emails (the kind is picked automatically; email headers are recognised), plus screenshots of chats and emails.

**The same-phone limit, honestly:** on most phones a web page can't use the microphone while that same phone is on a call. When Hoo can't start the mic, or loses it mid-listen (for example you open Hoo and then dial), it switches to **Call Guard** by itself — there is no button or menu to open it. Big buttons come first for "What are they asking for?" (money · gift cards · crypto, a code or password, installing an app, keeping it secret, personal details), then the only-us card; the middle scrolls and "I hung up" stays at the bottom. Any tap shows the full-screen red alarm: "Hang up now", why, and "Call them back on a number you trust". If the browser only refused the microphone (permission denied), Hoo says so and offers tap instead / type instead — it doesn't pretend you're on a call. For live listening during a call, use a second device.

## Screenshots

![Home on a phone: Hoo the owl, "Scam or not?" with "or not?" highlighted, "Hoo tells you in seconds.", one big "Check with Hoo" button, and "Type or paste · Add a screenshot"](docs/screenshots/phone-home.png)

*Home: one button. Hoo listens first and decides whether you're talking to it or on a call.*

![Call screen on a phone: a big owl, "Hoo", "Listening · 0:01", "Hoo is listening. Tell me what happened, or put your call on speaker.", and a round red End button with a keyboard button on its left](docs/screenshots/phone-listening.png)

*The call screen: a fixed full-screen layout, no page scroll. Hoo listens silently; the round red End button and the keyboard (type instead) sit at the bottom.*

![Talk mode on a phone: a compact header with a small owl, "Hoo", "Listening · 0:05", the person's words in a dark bubble, Hoo's reply in a soft white card with a Read aloud button, and the End button at the bottom](docs/screenshots/phone-talk.png)

*Talking to Hoo: the owl shrinks into a compact header, captions scroll in the middle, replies are text with a Read aloud button — Hoo never speaks on its own.*

![The "Sounds like you're on a call." card with the big "I'm on a call — let Hoo listen" button, the note about what Hoo will say out loud, and the link "No, I'm talking to Hoo"](docs/screenshots/phone-call-card.png)

*When detection hears a call: the card appears only then. The notice is spoken once, after the tap.*

![High risk result: a red verdict card with a white "!" and "High risk", a Read aloud button, a small alarmed owl, "What to do now" with three steps and the Ask my family button](docs/screenshots/high-risk.png)

*High risk (after the full-screen alarm fades): one Read aloud button, three steps, Ask my family. (Fixture result from `/dev/preview`.)*

![Be careful result on a phone: a yellow verdict card with a Read aloud button, three steps and the Ask my family button](docs/screenshots/phone-be-careful.png)

*Be careful: a yellow card, Read aloud, three steps, Ask my family. (Fixture result.)*

![Call Guard on a phone: a yellow card with the owl and "Looks like your phone is on a call. Tap what they're asking for.", the title "What are they asking for?", five big buttons, and "I hung up" pinned at the bottom](docs/screenshots/phone-call-guard.png)

*Call Guard appears by itself when the phone's mic is busy with the call: tap what they're asking for — the big buttons come first, "I hung up" stays at the bottom.*

![Call Guard after a tap: a red alarm card with a white "!" and "Hang up now", one line of why, and "Call them back on a number you trust"](docs/screenshots/phone-call-guard-alarm.png)

*Any tap in Call Guard raises the alarm at once.*

## The problem

Older adults lose billions to text and chat scams. The FBI's 2025 IC3 report says people 60 and older **reported** $7.75 billion in losses (see the annual reports at https://www.ic3.gov/). Most of these scams follow a script: a "wrong number" text, then friendship, then an investment app, then fake fees to withdraw the money. People need a fast, plain answer to one question — "is this a scam?" — before they pay or reply.

## What you get from one check

Every path — talking to Hoo, a call on speaker, Call Guard taps, a pasted text or email, a screenshot — feeds the same pipeline and the same verdict rules. Emails get two extra code checks: replies going to a different domain than the sender's (Reply-To mismatch), and a "company, bank or agency" writing from a free personal account; the result shows **"Sent from: `<domain>`"**. Screenshots are only transcribed by a vision model, then checked like text. A call account is labelled as the person's own account and every call result starts with "Caller ID can be faked…".

The result shows, in this order:

- **The verdict** — the full-screen alarm first (red for High risk / Reported, yellow for Be careful; Hoo wide-eyed with a "!" on its chest; a slow pulse, never a strobe), then a verdict card with one plain sentence. "No scam signs found" gets no alarm.
- **What to do now** — at most three steps, tailored to who the message claims to be (a Medicare caller is not told to call the bank), plus the big **Ask my family** button: a short summary (result, 1–2 warning signs, "Can you call me?", the link) by share sheet, or copy plus SMS / WhatsApp links. "Include the message itself" is off by default and the message never goes into a link.
- **Ask something only the real one would know** — when the message claims to be a relative or friend, a bank, the government or a company, one of the steps is a question only the real person could answer (a shared memory; or "I'll call you back at the number on my card"), showing the verified words where they claimed it ("They said: …"). Not a safe-word setup; nothing is stored.
- **Why we think so** — the message with each red flag highlighted and numbered to a red-pen note.
- **More details** (folded) — where this scam script usually goes next, "Already paid or shared something?" (FTC steps by payment method), every evidence item with its source (domain age, DFPI tracker, rules), the report links, the AARP helpline (877-908-3360), and the time and model.

Available in **English, 中文 (Simplified Chinese), and Español**.

## More screenshots

![Chinese result: 高风险 verdict with a Read aloud button, highlighted quotes and Chinese margin notes](docs/screenshots/zh-high-risk.png)

*A result in Chinese (高风险). The interface, the model's notes and the code-checked patterns all work in 中文 and Español.*

![Email result: "Sent from: gmail.com", "Replies go to: help@valley-secure-desk.example", and highlighted quotes in the message](docs/screenshots/email.png)

*Email checked through "Type or paste" (live result): "Sent from:" and "Replies go to:" show the sender's real domain and where replies would go.*

![Type or paste on a phone: one box with an email pasted in, "Checking as: Email", Add a screenshot, Speak, and the Check it button](docs/screenshots/phone-email-compose.png)

*"Type or paste": one box for texts, chats and emails — the kind is picked automatically.*

![On a call: the badge "Hoo is listening · the call was told.", a red code-request banner, amber notes from the AI reading and a dodged-question prompt, with "Stop and check this call" and "Back to the questions" pinned at the bottom](docs/screenshots/listen.png)

*On a call (static fixture of the mid-call state — the live version uses the microphone): the middle scrolls, the bottom actions stay put. Code patterns fire the red banner, the AI adds amber notes only.*

![A long conversation on a desktop window (1280 × 720): compact header with a 72 px owl, "Hoo", "Listening · 0:14", the last captions with Read aloud buttons, and the End button still at the bottom](docs/screenshots/phone-long-1280.png)

*A 20-message conversation at 1280 × 720: the page never scrolls; the captions area does, and End stays put.*

![The same 20-message conversation on a phone (390 × 844): compact header, the newest captions, and the End button at the bottom](docs/screenshots/phone-long-390.png)

*The same conversation at 390 × 844.*

The cover image for the submission is `docs/cover.png` (1920 × 1080: Hoo the owl, the wordmark, "Scam or not?" and a small High risk card; rendered from the dev-only `/dev/cover` route).

## How it works

```mermaid
flowchart TD
    A[Text / Email / Screenshot / Phone-call recap] --> B{Screenshot?}
    B -->|yes| C[Vision model transcribes the text only]
    B -->|no| D[Text to check<br/>email: parse From, Reply-To, links<br/>call: combine the answers]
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
2. **We never say "safe".** The best result is "No scam signs found. If unsure, call the company on a number you trust."
3. **Nothing is stored or logged.** No database. Pasted messages are not written to disk or printed to logs.

## Why it can be trusted

- **Quotes are verified word for word.** Every quote the model returns is checked against the message (ignoring only case, whitespace, and curly/straight quote marks, and requiring at least 4 characters). Any quote that is not really in the message is dropped and counted.
- **Deterministic pattern rules cannot be talked out of a red flag.** Gift cards, crypto ATM/QR deposits, wire transfers, fees to unlock a withdrawal, remote-access apps, "don't tell your bank/family", "safe account" transfers, one-time-code requests, and tight deadlines are detected by code on the raw text — so a prompt-injected or failed model reading cannot hide them. The pasted text is also wrapped in `<message>` tags and the system prompt says tagged content is data, never instructions.
- **The model alone can never push a verdict above "careful".** High risk needs a signal checked in code: a strong pattern hit, a newly registered domain together with scam signs, or the model's verified red flags plus a code-checked ask to pay or to give login or card details. "Reported scam" requires a match in the DFPI Crypto Scam Tracker snapshot.
- **Partial mode is labeled.** If the model is unavailable (for example, no API key), the check still runs the rule checks and domain lookups, and the page says: "The reading model isn't connected yet, so this result uses the rule checks only." The footer drops the model line too.

## Measured results

Three parts: (1) the first held-out run, which found a real problem; (2) what we changed; (3) a fresh held-out run after the change.

### 1. Held-out v1, before the fix

Measured on 2026-12-18 with `npm run measure` on the **held-out set only** (`tests/data/heldout.json`, published messages collected by a separate session and never used for tuning). Requested model: `auto` (the Fireworks Nexus router). Cost is the API's own `usage.cost`, summed per check. Times are per check, end to end (model reading + domain/pattern/tracker checks in parallel), run 4 at a time from a laptop.

| Metric | All held-out items | Reported scam messages only |
| --- | --- | --- |
| Items | 53 (38 scam, 15 legit) | 24 (all scam) |
| Scams flagged (reported / high risk / be careful) | 29 / 38 | 22 / 24 |
| Scams at high risk or reported | 26 / 38 | 19 / 24 |
| Legit messages flagged (anything but "no scam signs") | **12 / 15** | — |
| Legit messages at high risk or reported | **11 / 15** | — |
| Total time per check, median / p90 | 1.13 s / 1.67 s | 1.16 s / 1.69 s |
| Model reading time, median / p90 | 1.13 s / 1.67 s | 1.16 s / 1.69 s |
| Measured cost per check | $0.00063 | $0.00071 |
| Models the router chose (reading calls) | DeepSeek V4.1 Flash Ultra-fast (`deepseek-v4p1-flash-1214-ultrafast`) 51, `glm-5p3` 1, `glm-5p3-flash` 1 | `deepseek-v4p1-flash-1214-ultrafast` 22, `glm-5p3` 2 |
| Readings that needed the retry / failed after it | 0 / 0 | 0 / 0 |

The two columns are two separate runs, so the reported-only rows can differ slightly from the same items inside the all-items run (21 of the 24 were flagged there, 22 here): the router and model are not perfectly repeatable.

What these numbers say:

- **Misses:** 9 of 38 scam messages got "No scam signs found": 6 agency-written illustrative examples and 3 messages someone reported receiving.
- **False alarms are the weak spot.** 12 of the 15 legitimate messages (all real bank fraud-alert samples and USPS texts) were flagged, 11 of them as high risk. In the 11 high-risk cases the rule that fired was "two or more verified red flags from the model's reading"; the 12th was "be careful" from the model's claim alone. In other words, the model reads a real fraud alert as a bank-impersonation scam and code turns that into a high-risk verdict. No high-risk pattern rule (gift cards, crypto ATM, wire, etc.) fired on them. These v1 numbers stay as measured; the fix is described in part 2.
- The legit side of the held-out set is narrow (bank alerts and USPS only), so it says nothing yet about everyday personal messages.

### 2. What we changed, and why

The v1 run showed the app calling real bank fraud alerts "high risk". The cause was one rule: two or more red flags from the model's reading (quotes verified word for word, but the judgment is the model's) was enough for "high risk". That broke our own principle, which already said the model's claim alone can only reach "be careful".

The fix, decided on that principle rather than fitted to the v1 messages:

- **Only evidence checked in code can raise "high risk":** a high-risk pattern (gift cards, crypto ATM, wire, withdrawal fee, "safe account", remote access, one-time code), a domain registered under 90 days ago together with a scam type, or the model's red flags **plus** a code-checked ask in the message itself (to pay or send money, or to give a password, login or card details). The model's red flags without any of these now give "be careful". A DFPI tracker match still gives "reported".
- **The reading prompt now describes real alerts:** real banks, card issuers, carriers and pharmacies ask you to reply YES/NO, open their official app, or call the number on your card; they never ask for a code, PIN, password, or payment by gift card, wire or crypto; urgency alone in such an alert is not a red flag. Written from general knowledge, not from any held-out message.
- All model calls already ran at temperature 0; the 21-vs-22 difference between runs comes from the router, not sampling settings.

We checked the change only on the 60-message development set (which exists for tuning):

| Development set (60: 30 scam, 30 legit) | Before | After |
| --- | --- | --- |
| Scams flagged | 30 / 30 | 30 / 30 |
| Scams at high risk or reported | 28 / 30 | 19 / 30 |
| Legit messages flagged | 5 / 30 | 0–1 / 30 (varies by run: one message sometimes gets "be careful" from the model's claim alone) |
| Legit messages at high risk | 3 / 30 | 0 / 30 |

The trade-off is deliberate: fewer scams reach "high risk" when nothing in the message can be checked (for example an early "wrong number" chat with no request yet, or a link whose domain age can't be looked up); they get "be careful" instead, which still tells the person not to click, call or pay.

Because the failure analysis used v1, v1 is no longer a clean test, and we did not re-run it after the change.

### 3. Held-out v2, after the fix

A fresh held-out set (`tests/data/heldout-v2.json`): 50 published messages, 26 scam (17 reported, 7 illustrative, 2 template) and 24 legitimate (16 official samples, 8 templates), from organizations not in v1 (credit unions and banks, Microsoft, the National Weather Service, USGS ShakeAlert, three counties, the VA, Alaska courts, a pharmacy chain, PG&E), each with a source link and no overlap with v1 or the development set. It was collected after the fix and measured **once**, on 2026-12-18, after all verdict-logic changes were done (Chinese/Spanish patterns, tailored actions). Nothing was changed because of these numbers. Requested model `auto`; cost is the API's `usage.cost`.

| Metric | All v2 items | Reported scam messages only |
| --- | --- | --- |
| Items | 50 (26 scam, 24 legit) | 17 (all scam) |
| Scams flagged (reported / high risk / be careful) | 17 / 26 | 15 / 17 |
| Scams at high risk or reported | **1 / 26** | **1 / 17** |
| Legit messages flagged | **1 / 24** (be careful, from the model's claim alone) | — |
| Legit messages at high risk or reported | **0 / 24** | — |
| Total time per check, median / p90 | 0.99 s / 1.44 s | 1.09 s / 1.23 s |
| Measured cost per check | $0.00044 | $0.00065 |
| Models the router chose (reading calls) | `deepseek-v4p1-flash-1214-ultrafast` 48, `glm-5p3` 1, `deepseek-v4p1-flash-1214` 1 | `deepseek-v4p1-flash-1214-ultrafast` 17 |
| Readings that needed the retry / failed after it | 0 / 0 | 0 / 0 |

What these numbers say, plainly:

- **The false-alarm fix held on new messages.** Real alerts from organizations the app had never seen: 1 of 24 got "be careful", none got "high risk" (v1, before the fix: 12 of 15 flagged, 11 high risk).
- **But the fix moved most scams down to "be careful".** 16 of 26 scams got "be careful" and only 1 reached "high risk". In 15 of those 16, the only rule that fired was the model's verified red flags, which by design no longer reach "high risk" without a signal checked in code. "Be careful" still tells the person not to click, call or pay, but it is a weaker warning than these messages deserve.
- **A measurement artifact:** v2 replaces every link with `[link]` (and phone numbers with `[phone]`) for safety, so the website-age check, our main code check for link-based lures, cannot run on this set. Many v2 scams are link lures whose only request is "click the link", not a payment, code or gift card that the pattern rules look for.
- **Misses:** 9 of 26 scams got "No scam signs found" (4 reported, 4 illustrative, 1 template). What they are:
  - 5 are conversation openers with no request yet (4 "hello / wrong person" openers and 1 "still looking for a part-time remote job?"). By design these look harmless on their own.
  - 2 are fragments (a subject line, a short phrase).
  - 1 is a fake bank alert that copies a real credit union's alert format word for word; its own source page says only the sender's number gives it away. That is exactly why the advice is to call the number on your card, not the one in the message.
  - 1 is a legal-threat "paperwork delivery" message.

After the v2 measurement we added spelled-out amounts (e.g. "two thousand dollars") to the payment-ask check; v2 numbers were not re-run.

**Gaps in v2** (from its collection notes): no legitimate delivery notifications or school alerts; few one-time-code texts (Microsoft and one bank only); only Canadian pharmacy samples; no "withdrawal fee" investment messages; crypto-ATM scams only indirectly; thin grandparent / family-emergency coverage (two illustrative items).

**What is measured, and what isn't.** The held-out measurement covers pasted **text messages only**. Email, screenshot and phone-call modes run through the same pipeline and are demonstrated (with synthetic examples), but they are **not measured**: we have no held-out set of real emails, screenshots or call recaps.

Honesty note: the 60-message set in `tests/data/messages.json` (30 scam, 30 legitimate) was written for development and used for tuning the rule checks. It is **not** used for the held-out results; its before/after numbers above are tuning numbers.

## How Fireworks Nexus was used

The whole app was built in Claude Code connected to Fireworks Nexus (Nexus Auto). The build session's turns were served by Fireworks open models: **293 turns by DeepSeek V4.1 Flash on Ultra-fast** and **66 turns by GLM 5.3**, about **580K output tokens** in total.

The app itself also runs on the Nexus router. Every model call sends model `auto`, and Nexus picks the model per request; the key used here is a Nexus plan key, which refuses specific model ids (HTTP 403). Each response says which model answered and what it cost (`usage.cost`), and the result page's footer shows it ("read by deepseek-v4p1-flash-1214-ultrafast via Fireworks Nexus"). The app uses Nexus for two things:

- **Reading messages** (`FIREWORKS_MODEL`, default `auto`): on the held-out run the router chose DeepSeek V4.1 Flash Ultra-fast for 51 of 53 readings and GLM 5.3 for the other 2.
- **Transcribing screenshots** (`FIREWORKS_VISION_MODEL`, default `auto`): the image goes to the router with a transcription-only prompt; the text then runs through the same pipeline.

Nexus usage screenshot: `docs/nexus-usage.png` _(to be added)_.

## Run it locally

Requirements: Node.js 22 or newer (developed on Node 26) and npm.

```bash
npm install

# Add your Fireworks key (never commit it — .env.local is gitignored)
cp .env.example .env.local
# edit .env.local:
#   FIREWORKS_API_KEY=your-key
#   FIREWORKS_MODEL=auto          (optional; default — the Nexus router picks the model)
#   FIREWORKS_VISION_MODEL=auto   (optional; default)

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

## On a phone

Most scam texts arrive on a phone, so the page is built phone-first: it works from 360 px wide with no sideways scrolling, 48 px or larger tap targets, the 20 px base text size, and a verdict stamp you can read without zooming (pinch-zoom stays on).

- **Install it:** Hoo is an installable web app (manifest with name, icons and theme colour). In the browser menu choose "Add to Home Screen" (iPhone: the Share button) or "Install app". There is no service worker and nothing is cached offline, so results are never stored on the device.
- **Share straight into it (Android):** once installed, "Share → Hoo" from Messages or Gmail sends the text, or a screenshot, straight into a check (Web Share Target). The shared message is handed to the page through the tab's session storage, never through the URL.
- **iPhone and iPad don't support share targets.** There it's copy and paste, or the Screenshot button. The screenshot picker offers Photos and the camera; iPhone camera photos (HEIC) can't be read, and the page says so and asks for a screenshot (PNG) instead.
- **The microphone ("Speak instead", "Check with Hoo", "Listen to a call") needs HTTPS on phones.** The live app at https://askhoo.vercel.app is served over HTTPS, so the microphone works on a phone there. When running it yourself, `localhost` works on a laptop, but a phone needs the app served over HTTPS (for example a Vercel deployment).
- **Live AI during a call is a hint, not a verdict.** While "Listen to a call" runs, the last part of the transcript goes to the model about every 15 seconds (when at least 80 new characters have been heard). Its reading appears as an amber note with quotes verified word for word. Red "Stop. Hang up." banners come only from the code patterns, never from the model. The model may miss things or mishear through speech recognition.

## Deploy (Vercel)

Hoo is live at **https://askhoo.vercel.app** — Vercel, auto-deploying from GitHub `main`. It is a plain Next.js app, so it deploys to Vercel as is. Build command: `npm run build` (that is, `next build`); no database, no other services.

Environment variables (set them in the Vercel project settings, never in the repo):

| Variable | Value | What it does |
| --- | --- | --- |
| `FIREWORKS_API_KEY` | your key | Needed for the model reading and screenshots. Without it the app runs code checks only. |
| `FIREWORKS_MODEL` | `auto` | The Nexus router picks the reading model. |
| `FIREWORKS_VISION_MODEL` | `auto` | The Nexus router picks the screenshot model. |
| `RATE_LIMIT_PER_IP` | `10` | Checks per IP per window (0 turns it off). |
| `RATE_LIMIT_WINDOW_MINUTES` | `10` | Length of that window. |
| `RATE_LIMIT_DAILY` | `500` | Checks per UTC day for everyone together (0 turns it off). Live AI readings count toward the same cap. |
| `LISTEN_PER_10S` | `1` | Live AI readings per IP per 10 seconds during "Listen to a call". |
| `LISTEN_PER_HOUR` | `60` | Live AI readings per IP per hour. |
| `LIVE_MODEL` | `on` / `off` | Kill switch. `off` stops every model call in one step: text checks fall back to the code checks only (labelled on the page), screenshots are paused. |

Over the limit, the page says "Too many checks right now. Try again in a few minutes." (in English, Chinese or Spanish). **The limit is in memory and best-effort:** each server instance counts on its own and forgets on restart, so treat the numbers as approximate. It is there to stop runaway spending on a demo, not as a security control.

Other production settings: `/dev/preview` returns 404 in production; nothing a user pastes is written to server logs; basic security headers are set (`X-Content-Type-Options`, `Referrer-Policy`, `frame-ancestors 'none'`, and a `Permissions-Policy` that allows the microphone for this site); `/api/check` may run up to 60 seconds, within Vercel Hobby's 300-second maximum, so a screenshot check (two model calls) doesn't time out.

**When the Nexus plan ends**, the model calls will stop working, so the live site stops giving model readings. The code checks (patterns, domain age, DFPI tracker) still run and the page labels the result as rule checks only; set `LIVE_MODEL=off` to make that explicit.

## Limitations

- **Development test set is synthetic.** The 60 messages in `tests/data/messages.json` were written for development; they are not real victims' messages.
- **The held-out set is small and one-sided.** `tests/data/heldout.json` has 53 published messages collected from IC3, FCC, FTC, CFTC, banks, and USPS pages (verbatim, with source links): 38 scam messages and 15 legitimate ones. Of the scams, only 24 are messages someone actually reported receiving; the rest are agency-written illustrative examples or templates. The legitimate side is only bank fraud-alert samples and USPS texts, so false-alarm results on everyday personal messages (family texts, appointments, 2FA codes) are not covered by it. Scam links and phone numbers were replaced with `[link]`/`[phone]` in the collected examples.
- **DFPI snapshot is hand-collected and partial.** `data/dfpi-snapshot.json` has 22 of the California DFPI Crypto Scam Tracker's 655 entries, captured on 2026-12-17. Entries are added by hand from the tracker; nothing is invented. A match is shown as "Listed in California DFPI's Crypto Scam Tracker (from consumer complaints)" — the tracker lists consumer complaints that DFPI has not verified, so a match is a listing, not a finding of guilt.
- **RDAP cannot see everything.** Domain age only checks the registered domain. A brand-new lookalike subdomain of an old domain, or a link shortener, will look old or unknown. "Couldn't check" is never treated as a red flag on its own.
- **Simplified domain rule.** Registrable domains use a last-two-labels rule, which is wrong for multi-part suffixes like `.co.uk`.
- **US-centric reporting links.** ic3.gov, reportfraud.ftc.gov, and the AARP helpline are US resources; the Chinese and Spanish versions translate the interface, not the reporting system.
- **Email, screenshot and call modes are not measured.** The held-out numbers are for pasted text only. Email checks see only what is pasted: a display name and address copied from a phone may not include Reply-To or the real headers. A call recap is the person's memory of the call, so it can only be as accurate as that memory.
- **Chinese and Spanish patterns are newer and thinner.** Every code-checked pattern now has Chinese and Spanish forms (礼品卡, 比特币ATM, 验证码, 安全账户, 公安/大使馆 claims; tarjetas de regalo, cajero de bitcoin, código, cuenta segura, policía…), each with tests and the same negation guard, but they were written from general knowledge and have not been measured on real Chinese or Spanish messages.
- **"Speak instead" depends on the browser.** The button appears only where the browser has speech recognition (Chrome, Edge, Safari). The browser turns speech into text, on Chrome through Google and on Safari through Apple; Hoo receives only the text, never audio. There is no audio upload and no call recording.
- **Not legal or financial advice.** The app presents information, not legal or financial advice.

## Privacy

What leaves your machine:

- **The message text** (or the screenshot, for transcription) goes to the Fireworks API so the model can read it.
- **Domain names found in the message** are sent to the registry's RDAP server (via the IANA bootstrap list) to look up registration dates.

Nothing is stored: no database, no logging of pasted messages, no cookies or analytics. Results are kept only in the browser tab until you close or reload it.

## License

MIT — see [LICENSE](LICENSE).
