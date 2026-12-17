# Second Look (working name)

Project brief for the Fireworks Ultra-fast Buildathon (solo, due Sun Dec 20 23:59 PST).

## Problem
Older adults lose billions to text and chat scams (FBI 2025 report: people 60+ reported $7.75B in losses). Most scams follow a script: a "wrong number" text, then friendship, then an investment app, then fake fees to withdraw. Victims and their adult children need a fast, clear second opinion before money moves.

## What it does
A user pastes a suspicious message (later also a screenshot or a link). In about 2 seconds they get:
- a verdict: Reported scam / High risk / Be careful / No scam signs found
- the evidence: exact red-flag quotes from their message, plus facts from outside checks, each with its source
- what to do now (stop paying, call the bank using the number on the card, report at ic3.gov)

## How it works
1. Read: a Fireworks open model on Ultra-fast returns JSON: scam type, script stage, red-flag quotes, money requested, payment method, URLs/domains, phone numbers.
2. Verify quotes: code checks that every quote appears word for word in the input and drops any that don't.
3. Evidence checks, in parallel: domain age via RDAP (https://rdap.org/domain/<domain>); payment-method rules (crypto ATM, gift cards, wire transfer are always red flags); California DFPI Crypto Scam Tracker (later step).
4. Decide: fixed, unit-tested rules in code produce the verdict. The model never decides the verdict.
5. Show: verdict, evidence with sources, actions, and the time taken.

## Rules (never break)
- The model reads; public records prove; code decides.
- Never say "safe". The best result is "No scam signs found. If unsure, call your bank."
- Never store or log pasted messages. No database.
- Never commit secrets. The Fireworks key lives only in .env.local (gitignored).
- Present information, not legal or financial advice.

## Stack
Next.js (App Router) + TypeScript, Vitest, zod. Fireworks through its OpenAI-compatible API (base URL https://api.fireworks.ai/inference/v1). The model ID comes from env FIREWORKS_MODEL so it can be swapped; default to the DeepSeek V4.1 Flash Ultra-fast router (confirm the exact ID).

## Plan
0 Scaffold · 1 Test set · 2 Model reading · 3 Evidence · 4 Verdict, tracker, languages, API · 5 Web page · 6 Live wiring + measurement on a held-out set · 7 Real data (Jack's messages, DFPI entries) · 8 README + deploy · 9 Video + submit

## How we work
- One step at a time. After each step: run the tests, show what changed, commit with a clear message, then stop and wait for Jack's OK.
- Keep it simple. Ask before adding any dependency not listed in the stack.
- Work only inside this folder. Don't read or change anything outside it.
