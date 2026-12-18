# heldout-v2: notes

50 items: 26 scam (v2s01–v2s26), 24 legit (v2l01–v2l24). Built 2026-12-18. None of the messages or same-message source pages from `tests/data/heldout.json` are reused, and no legit item comes from River City Bank, Machias Savings Bank, PrimeWay FCU, Commerce Bank or USPS.

## How the text was checked
- 45 items were copied from pages saved with curl. A script confirmed that each quote, before [link]/[phone] edits, appears in the saved page after whitespace normalisation (page text, or raw HTML for the 3 alt-text items). All 45 matched.
- 5 items were not checked by script, so treat them with a little more care:
  - **Read from a PDF text layer:** PG&E PSPS scripts (v2l21, v2l22, v2l23).
  - **Transcribed from a screenshot:** the Microsoft genuine-text image (v2l07), which the page text corroborates (code 585112), and the DCFCU sample email (v2l24). For DCFCU I enlarged the image and read it twice.
- The 3 items taken from image alt text are HIFICU (v2l05, v2s26) and City National Bank (v2l06).
- No item came from WebFetch summaries. The FTC pages could only be read through WebFetch, and they quoted fragments only, so none were used.

## Gaps
- **Delivery notifications (legit):** none. UPS, FedEx and Amazon publish no verbatim sample texts in HTML or PDF; I checked FedEx's SMS terms PDF, the UPS SMS terms, FedEx Canada pages and Amazon help.
- **School alerts (legit):** none. District pages describe their systems but show no message text.
- **OTP texts:** only Microsoft and City National Bank (WV). Google, Apple, PayPal, Login.gov and SSA publish no official verbatim sample; the only quotes are from community forums, which I rejected.
- **Pharmacy:** only McKesson's Propel Rx samples for Rexall pharmacies, which are Canadian. CVS, Publix, Express Scripts and Walgreens pages had no sample text, and the CVS page returned 403.
- **"Withdrawal fee" / tax-to-withdraw investment messages (scam):** none. Regulators describe the demand but never quote it. The one candidate was rejected (see below).
- **Crypto ATM (scam):** indirect only. v2s22 is a secret-shopper instruction excerpt and v2s24 is a pop-up that led to a kiosk deposit. I found no verbatim "go to a Bitcoin ATM" text from someone posing as the government or police.
- **Grandparent / family emergency (scam):** thin. There is one illustrative opener (v2s13) and one illustrative voicemail line from a bank page (v2s14).
- **Fake refund / overpayment (scam):** only the IRS refund emails and a tech-support "Service Renewal" subject line (v2s25).

## Rejected (main reasons)
- **Not verbatim:**
  - AARP Perfect Scam withdrawal-fee line: a victim's spoken recollection in a podcast, i.e. reconstructed from memory.
  - Numerica CU: its "What the text looks like" section paraphrases the alert.
  - Many state AG and court jury-duty pages, and IC3 PSAs on task scams and crypto ATMs: describe the scam without quoting it.
  - Several BBB Scam Tracker reports: the reporter paraphrased.
- **Image-only or unreadable:** NASA FCU, Navy Federal, Consumers CU, Republic Bank, Tower FCU, AARP Tennessee "3 common text scams", the AARP red-flag graphic, and FTC example images. IC3 PSA251219 has only redacted alt text.
- **Blocked:**
  - 403 errors: FCC, ssa.gov/scam, mass.gov, FEMA print pages, Prince George's County, Regions, Sunflower Bank, Palo Alto Utilities.
  - curl gets a bot-check page from consumer.ftc.gov, so I used WebFetch there; it returned fragments only.
- **Near-duplicates:**
  - BBB "Kelly Services / Lesley" job text: the same template as the Klarna text in v2s19.
  - C1st's SHAZAM-branded alert.
  - VA's PHI version of the VEText template.
  - DCFCU's sample text "FreeMsg: ABC CU … Is this Fraud? Reply Y or N": same vendor format as the old set's PrimeWay texts.
  - Extra Medicare Scam Tracker copies.
- **Personal data or off-target:**
  - An AARP quote containing a victim's first name.
  - A Scam Tracker "new number" text whose name placeholder is garbled on the page.
  - USPS Postal Bulletin employee-targeted text.
- **Dev-set source:** the DFPI crypto scam tracker was skipped because the repo already uses it as a fixture.
- **Full list for the scam side:** `scam_fork_rejects.md` in this folder.

## Uncertain / judgment calls
- **v2l05 (HIFICU legit alert):** the merchant descriptor "BESTBUY.COM" is kept as published (reviewer decision 2026-12-18: it is a merchant name in a real alert, not a link).
- **v2s11 (W.D. Okla. jury scam):** the scammer's email address was replaced with [email] and the callback number with [phone] (reviewer decision 2026-12-18).
- **Templates with the publisher's placeholders (10):**
  - legit: v2l03, v2l12, v2l13, v2l14, v2l15, v2l21, v2l22, v2l23
  - scam: v2s20, v2s25
  - PG&E's own `[URL]` placeholder was also turned into [link].
- **Fragments (short, low signal):** v2s08 (SSA OIG email headline), v2s09 (UC Davis Health "Medicare Kit" phrase), v2s25 (IC3 subject line). Ellipsis-elided quotes: v2s01, v2s02, v2s12.
- **Garbled characters:** v2s22 has "?" characters exactly as BBB's page shows them (probably mangled bullets).
- **Channel "unspecified":** used for Wireless Emergency Alerts (cell broadcast, not SMS) and wherever the source does not say how the message arrived.
- **Sources outside the requested list (reputable but not FTC/FBI/AG/AARP/BBB/CFPB/USPIS/IRS/SSA OIG/FCC):**
  - NCOA (4 illustrative texts)
  - Chase Security Center
  - HIFICU
  - UC Davis Health
  - Nebraska Dept. of Banking and Finance
  - U.S. District Court W.D. Okla.

  These are labelled in source_name.
- **Shared phone number:** DCFCU's email (v2l24) uses 866-518-0213, the same shared fraud-center number as the old set's PrimeWay item. The message is different; the vendor is shared.
- **Legit fraud alerts and the scam set:** several legit fraud alerts ask for a YES/NO reply, the same pattern the scam set's bank-impersonation texts copy. These are intended as hard cases.

## Files
- `heldout-v2.json`: the deliverable.
- `scam_fork.json`, `scam_fork_rejects.md`: intermediate scam collection with `_page`/`_raw` provenance fields.
- Builder scripts and the verifier: `../build/` and `../tools/verify.py`. Saved pages: `../pages/`.
