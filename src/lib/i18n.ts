import { SCRIPTS } from "./scripts.ts";
import type { VerdictLevel, VerdictRule } from "./verdict.ts";

export const LANGS = ["en", "zh", "es"] as const;
export type Lang = (typeof LANGS)[number];

export function isLang(value: unknown): value is Lang {
  return typeof value === "string" && (LANGS as readonly string[]).includes(value);
}

export const LANG_NAMES: Record<Lang, string> = {
  en: "English",
  zh: "Simplified Chinese (简体中文)",
  es: "Spanish (Español)",
};

export type VerdictText = { title: string; explanation: string };
export type TrackerStageText = { label: string; next: string };

export type UiKey =
  | "messageLabel"
  | "headline"
  | "placeholder"
  | "checkButton"
  | "checking"
  | "screenshotButton"
  | "screenshotSoon"
  | "examplesLabel"
  | "exampleWithdrawal"
  | "exampleToll"
  | "exampleBank"
  | "markedHeading"
  | "notesLabel"
  | "trackerHeading"
  | "trackerNextPrefix"
  | "actionsHeading"
  | "evidenceHeading"
  | "partialNote"
  | "shareButton"
  | "copied"
  | "footer"
  | "footerPartial"
  | "modelUnknown"
  | "errorEmpty"
  | "errorTooLong"
  | "errorGeneric"
  | "errorImageTooBig"
  | "errorImageType"
  | "errorVisionFailed"
  | "sourceLabel"
  | "sourceText"
  | "sourceScreenshot"
  | "modeEmail"
  | "modeScreenshot"
  | "emailLabel"
  | "emailPlaceholder"
  | "emailHint"
  | "emailLinkLabel"
  | "optional"
  | "sentFrom"
  | "replyGoesTo"
  | "sourceEmail"
  | "screenshotIntro"
  | "screenshotApps"
  | "screenshotTip"
  | "callIntro"
  | "callWho"
  | "callWant"
  | "callHow"
  | "callPressure"
  | "callNumber"
  | "callOther"
  | "callAtLeastOne"
  | "callDictationHint"
  | "callVoicemailHint"
  | "callerIdFaked"
  | "callHangUp"
  | "callLinesHeading"
  | "sourceCall"
  | "errorCallEmpty"
  | "recapHeader"
  | "recapWho"
  | "recapWant"
  | "recapHow"
  | "recapPressure"
  | "recapNumber"
  | "recapOther"
  | "micStart"
  | "micStop"
  | "micListening"
  | "micPrivacy"
  | "micError"
  | "micHow"
  | "callIphoneRecording"
  | "listenButton"
  | "listenWhat"
  | "listenConsentIntro"
  | "listenConsentLine"
  | "listenConsentButton"
  | "listenListening"
  | "listenPaused"
  | "listenStopCheck"
  | "listenBack"
  | "listenNothingYet"
  | "listenTranscriptLabel"
  | "listenPrivacy"
  | "listenError"
  | "callLiveCaptions"
  | "sourceLiveCall"
  | "recapLiveHeader"
  | "errorHeic"
  | "installHint"
  | "errorRateLimited"
  | "errorScreenshotsPaused"
  | "actGovernment"
  | "actBank"
  | "actTechPopups"
  | "actTechShutdown"
  | "actStopSending"
  | "actTalkTrusted"
  | "actNoMoneyStrangers"
  | "actContactTrusted"
  | "live_gift_card"
  | "live_crypto_atm_qr"
  | "live_wire_transfer"
  | "live_withdrawal_fee"
  | "live_safe_account"
  | "live_remote_access_app"
  | "live_code_request"
  | "live_dont_tell_others"
  | "live_tight_deadline"
  | "liveModelNote"
  | "liveModelNoteNoQuote"
  | "liveModelOther"
  | "liveAiStatus"
  | "nextStepsHeading"
  | "nextStepsCall"
  | "nextStepsHelp"
  | "askFamily"
  | "askFamilyCopied"
  | "askFamilyText"
  | "askFamilyTextNoReasons"
  | "askFamilyIncludeMessage"
  | "askFamilyMessageLabel"
  | "askFamilyOrSend"
  | "askFamilyByText"
  | "askFamilyByWhatsapp"
  | "onlyUsTitle"
  | "onlyUsTitleOfficial"
  | "onlyUsFamilyBody"
  | "onlyUsFamilyYes"
  | "onlyUsFamilyNo"
  | "onlyUsOfficialBody"
  | "onlyUsOfficialYes"
  | "onlyUsOfficialNo"
  | "onlyUsSmall"
  | "onlyUsSmallOfficial"
  | "onlyUsFailedBanner"
  | "onlyUsGoodNote"
  | "onlyUsDodge"
  | "onlyUsTheySaid"
  | "callPlaceholder"
  | "homeHeadlineA"
  | "homeHeadlineB"
  | "homeLede"
  | "homeCall"
  | "homeCallNote"
  | "homeTell"
  | "homeTalk"
  | "homeHeadlinePost"
  | "homeLine"
  | "homeType"
  | "homeShot"
  | "homeNothingSaved"
  | "eyesLabel"
  | "backHome"
  | "checkAnother"
  | "agentListening"
  | "agentListeningHint"
  | "agentThinking"
  | "agentSpeaking"
  | "agentStop"
  | "agentTypeHere"
  | "agentSend"
  | "agentYou"
  | "agentMe"
  | "agentMicFail"
  | "agentChipCall"
  | "agentChipTalk"
  | "agentUnclear"
  | "agentError"
  | "agentOff"
  | "agentChecking"
  | "agentStatusListening"
  | "agentEnd"
  | "agentKeyboard"
  | "agentMicDenied"
  | "agentTapInstead"
  | "agentTypeInstead"
  | "agentStatusPaused"
  | "agentCallCardTitle"
  | "agentCallCardButton"
  | "agentCallCardNote"
  | "agentCallCardTalk"
  | "agentCallToldBadge"
  | "readAloud"
  | "guardTitle"
  | "guardIntro"
  | "guardMoney"
  | "guardCode"
  | "guardApp"
  | "guardSecret"
  | "guardDetails"
  | "guardHangUp"
  | "guardWhyMoney"
  | "guardWhyCode"
  | "guardWhyApp"
  | "guardWhySecret"
  | "guardWhyDetails"
  | "guardCallBack"
  | "guardHungUp"
  | "guardSummaryLead"
  | "guardSummaryAsked"
  | "guardSummaryCouldnt"
  | "kindLabel"
  | "kindText"
  | "kindCall"
  | "toolCall"
  | "callGuideSummary"
  | "whyHeading"
  | "moreDetails"
  | "moreDetailsSub"
  | "moreToDo"
  | "noFlags"
  | "statusFlag"
  | "statusOk"
  | "statusUnknown";

export type Dict = {
  verdict: Record<VerdictLevel, VerdictText>;
  reasons: Record<VerdictRule, string>;
  actions: Record<VerdictLevel, string[]>;
  tracker: { heading: string; current: string; next: string };
  scriptNames: Record<string, string>;
  trackerStages: Record<string, TrackerStageText>;
  share: { heading: string; checkedIt: string; verdict: string; quotes: string; actions: string; footer: string };
  ui: Record<UiKey, string>;
};

const EN_STAGES: Record<string, TrackerStageText> = Object.fromEntries(
  Object.values(SCRIPTS).flatMap((s) => s.stages.map((st) => [st.id, { label: st.label, next: st.next }])),
);
const EN_SCRIPT_NAMES: Record<string, string> = Object.fromEntries(
  Object.values(SCRIPTS).map((s) => [s.scam_type, s.name]),
);

const EN: Dict = {
  verdict: {
    reported: {
      title: "Reported scam",
      explanation: "This matches a site listed in a state scam tracker — do not pay or reply.",
    },
    high_risk: {
      title: "High risk",
      explanation: "Strong signs of a scam — stop now and check before you pay anything.",
    },
    careful: {
      title: "Be careful",
      explanation: "Some warning signs — don't click, call or pay until you check another way.",
    },
    no_signs: {
      title: "No scam signs found",
      explanation: "No scam signs found. If unsure, call the company on a number you trust.",
    },
  },
  reasons: {
    dfpi_match: "Listed in California DFPI's Crypto Scam Tracker (from consumer complaints).",
    "pattern:gift_card": "The message asks for gift cards.",
    "pattern:crypto_atm_qr": "The message points to a Bitcoin or crypto ATM, or a QR-code deposit.",
    "pattern:wire_transfer": "The message asks for a wire transfer.",
    "pattern:withdrawal_fee": "The message asks for a fee or tax before you can withdraw money.",
    "pattern:safe_account": "The message asks you to move money to another account.",
    "pattern:remote_access_app": "The message asks you to install remote-access software.",
    "pattern:code_request": "The message asks for a one-time or verification code.",
    "pattern:dont_tell_others": "The message asks you not to tell your bank or family.",
    "pattern:tight_deadline": "The message uses a tight deadline to rush you.",
    two_or_more_red_flags:
      "The message has 2 or more warning signs, quoted exactly above.",
    flags_with_ask:
      "The message has 2 or more warning signs and asks you to pay, send money, or give login or card details.",
    email_sender_with_scam_type:
      "The sender's address doesn't fit who the email claims to be, and the message shows scam signs.",
    "email:reply_to_mismatch": "Replies would go to a different domain than the one the email came from.",
    "email:free_mail_claims_org":
      "It claims to be a company, bank or agency but was sent from a free personal email account.",
    "pattern:pay_or_login_ask": "Asks you to pay or send money, or to give login or card details.",
    "pattern:authority_claim": "Claims to be the police, an embassy or immigration.",
    failed_only_us_check:
      "You asked something only the real one would know, and they couldn't answer or pushed back.",
    call_guard_red_flag:
      "During the call you tapped what they asked for: money, a code, an app, secrecy or personal details.",
    authority_with_ask:
      "It claims to be the police, an embassy or immigration and asks for money or login details. They never do that by phone or text.",
    new_domain_with_scam_type:
      "A website in the message was registered in the last 90 days, and the message shows scam signs.",
    model_claim_only: "The message shows possible scam signs, but there is no strong proof yet.",
    new_domain_only: "A website in the message was registered in the last 90 days.",
    wrong_number_opener:
      "This looks like the opening of a 'wrong number' scam — a friendly stranger trying to start a conversation.",
    no_signs: "No scam signs found. If unsure, call your bank.",
  },
  actions: {
    reported: [
      "Stop all payments and replies.",
      "Call your bank using the number on the back of your card.",
      "Report it at ic3.gov and reportfraud.ftc.gov.",
      "Free help: AARP Fraud Watch Network Helpline, 877-908-3360 (also for non-members).",
    ],
    high_risk: [
      "Stop all payments and replies.",
      "Call your bank using the number on the back of your card.",
      "Report it at ic3.gov and reportfraud.ftc.gov.",
      "Free help: AARP Fraud Watch Network Helpline, 877-908-3360 (also for non-members).",
    ],
    careful: [
      "Don't click links or call numbers in the message.",
      "Contact the company yourself using a number you already trust.",
      "Ask someone you trust before you pay or reply.",
    ],
    no_signs: ["No scam signs found. If unsure, call the company on a number you trust."],
  },
  tracker: {
    heading: "Scam script progress",
    current: "This message",
    next: "What they usually ask for next",
  },
  scriptNames: EN_SCRIPT_NAMES,
  trackerStages: EN_STAGES,
  share: {
    heading: "Hoo summary",
    checkedIt: "I checked it with Hoo",
    verdict: "Verdict",
    quotes: "Red flags found in the message",
    actions: "What to do now",
    footer: "Checked with Hoo. This is information, not legal or financial advice.",
  },
  ui: {
    messageLabel: "Message to check",
    headline: "Got a message or call that feels off? Let's look at it together.",
    placeholder:
      "Paste a text, chat or email. Or add a screenshot, or tell us what a caller said.",
    callPlaceholder:
      "Tell us what the caller said: who they said they were, what they wanted, how they wanted to be paid, and anything they told you to keep secret.",
    homeHeadlineA: "Scam",
    homeHeadlineB: "or not?",
    homeHeadlinePost: "",
    homeLine: "Hoo tells you in seconds.",
    homeLede: "A call, a text or an email you're not sure about. I'll help you look at it before any money moves.",
    homeCall: "I'm on a call right now",
    homeCallNote: "Put it on speaker. I'll stay quiet and warn you on screen.",
    homeTell: "Tell me what happened",
    homeTalk: "Check with Hoo",
    homeType: "Type or paste",
    homeShot: "Add a screenshot",
    homeNothingSaved: "Nothing is saved.",
    eyesLabel: "Hoo the owl",
    backHome: "Back",
    checkAnother: "Check another",
    agentListening: "Hoo is listening.",
    agentListeningHint: "Tell me what happened, or put your call on speaker.",
    agentThinking: "Thinking…",
    agentSpeaking: "Speaking…",
    agentStop: "Stop",
    agentTypeHere: "or type here",
    agentSend: "Send",
    agentYou: "You",
    agentMe: "Hoo",
    agentMicFail: "Looks like your phone is on a call. Tap what they're asking for.",
    agentChipCall: "I'm on a call",
    agentChipTalk: "Talk to me",
    agentUnclear: "Is this a call, or are you talking to me?",
    agentError: "I couldn't reach the assistant just now. You can type instead.",
    agentOff: "Voice help is paused right now. Type what happened instead.",
    agentChecking: "Checking what you told me…",
    agentStatusListening: "Listening",
    agentEnd: "End",
    agentKeyboard: "Type instead",
    agentMicDenied: "Hoo needs your microphone. Allow it in your browser settings, or tap instead / type instead.",
    agentTapInstead: "Tap instead",
    agentTypeInstead: "Type instead",
    agentStatusPaused: "Paused",
    agentCallCardTitle: "Sounds like you're on a call.",
    agentCallCardButton: "I'm on a call — let Hoo listen",
    agentCallCardNote:
      "When you tap this, Hoo will say out loud: 'An AI assistant is listening and writing down this call.' Put your call on speaker so the other person hears it.",
    agentCallCardTalk: "No, I'm talking to Hoo",
    agentCallToldBadge: "Hoo is listening · the call was told.",
    readAloud: "Read aloud",
    guardTitle: "What are they asking for?",
    guardIntro: "Your phone's microphone is busy with the call, so this screen works by tapping. Tap anything they asked for.",
    guardMoney: "Money · gift cards · crypto",
    guardCode: "A code or password",
    guardApp: "Install an app · control your computer",
    guardSecret: "Keep it secret · don't hang up",
    guardDetails: "Personal details",
    guardHangUp: "Hang up now",
    guardWhyMoney: "Real banks, agencies and family never need gift cards, crypto or a wire right now.",
    guardWhyCode: "A code or password lets them into your account. Nobody real asks for it.",
    guardWhyApp: "An app that controls your computer or phone hands them your bank.",
    guardWhySecret: "Being told to keep it secret or stay on the line is how they stop you checking.",
    guardWhyDetails: "Your Social Security number, card or bank details are exactly what they're after.",
    guardCallBack: "Call them back on a number you trust.",
    guardHungUp: "I hung up",
    guardSummaryLead: "During a phone call I tapped what the caller was asking for (Call Guard).",
    guardSummaryAsked: "They asked for:",
    guardSummaryCouldnt: "I asked something only the real person would know, and they couldn't answer.",
    kindLabel: "Checking as:",
    kindText: "Text or chat",
    kindCall: "Phone call I had",
    toolCall: "I'm on a call right now",
    callGuideSummary: "What to include",
    whyHeading: "Why we think so",
    moreDetails: "More details",
    moreDetailsSub: "where this goes next · already paid? · sources",
    moreToDo: "More to do",
    checkButton: "Check it",
    checking: "Checking…",
    screenshotButton: "Add a screenshot",
    screenshotSoon: "coming soon",
    examplesLabel: "Try an example",
    exampleWithdrawal: "Fake withdrawal fee",
    exampleToll: "Fake toll text",
    exampleBank: "Bank fraud alert",
    markedHeading: "The message, marked up",
    notesLabel: "Red-pen notes",
    trackerHeading: "Where this script goes next",
    trackerNextPrefix: "Next they'll ask for:",
    actionsHeading: "What to do now",
    evidenceHeading: "What we checked",
    partialNote:
      "The reading model isn't connected yet, so this result uses the rule checks only.",
    shareButton: "Send to family",
    copied: "Copied",
    footer:
      "Checked in {seconds} s · read by {model} via Fireworks Nexus · nothing you paste is stored",
    modelUnknown: "the model router",
    footerPartial:
      "Checked in {seconds} s · rule checks only — the reading model isn't connected · nothing you paste is stored",
    errorEmpty: "Paste a message first.",
    errorTooLong: "That message is too long (max 8,000 characters).",
    errorGeneric: "Something went wrong. Please try again.",
    errorImageTooBig: "That image is too big (max 5 MB).",
    errorImageType: "Please use a PNG or JPEG screenshot.",
    errorVisionFailed:
      "We couldn't read the text in that screenshot, so there's no result yet. Try a clearer screenshot, or copy the message text and paste it in the box.",
    sourceLabel: "What we checked",
    sourceText: "Pasted text",
    sourceScreenshot: "Screenshot (the text we read from it is shown below)",
    modeEmail: "Email",
    modeScreenshot: "Screenshot",
    emailLabel: "Paste the whole email, including the From line",
    emailPlaceholder: "From: Valley Bank <alerts@valleybank-help.example>\nSubject: Your account is on hold\n\nDear customer, …",
    emailHint: "On a phone, tap the sender's name to see the real address.",
    emailLinkLabel: "Paste a link from the email (press and hold the button, then Copy Link)",
    optional: "optional",
    sentFrom: "Sent from",
    replyGoesTo: "Replies go to",
    sourceEmail: "Email",
    screenshotIntro: "Take a screenshot of the message and choose it here. Chats and emails both work:",
    screenshotApps: "WhatsApp · WeChat · iMessage / Messages · Facebook Messenger · email",
    screenshotTip:
      "Include the sender's name or number at the top if you can. PNG or JPEG, up to 5 MB. We read the words from the picture, then check them; the picture isn't kept.",
    callIntro:
      "No recording needed. Answer what you remember; every box is optional, but fill in at least one.",
    callWho: "1. Who did they say they were?",
    callWant: "2. What did they want you to do?",
    callHow:
      "3. How did they want money or information? (gift cards, wire, crypto or a Bitcoin machine, a code sent to your phone, installing an app, moving money to a \u201csecure\u201d or \u201cprotected\u201d account)",
    callPressure: "4. Did they tell you to hurry, stay on the line, or keep it secret?",
    callNumber: "5. What number showed on your phone?",
    callOther: "6. Anything else they said",
    callAtLeastOne: "Fill in at least one box.",
    callDictationHint: "You can tap the microphone on your phone's keyboard and speak instead of typing.",
    callVoicemailHint:
      "If they left a voicemail, many phones show a written version. Copy it here, or use the Screenshot option.",
    callerIdFaked: "Caller ID can be faked. A real bank or government number on your screen proves nothing.",
    callHangUp: "Hang up and call the number on the back of your card or on the agency's official website.",
    callLinesHeading: "About phone calls",
    sourceCall: "Phone call (your own account, from memory)",
    errorCallEmpty: "Fill in at least one box about the call.",
    recapHeader: "My own account of a phone call, written from memory (not a recording).",
    recapWho: "Who they said they were",
    recapWant: "What they wanted me to do",
    recapHow: "How they wanted money or information",
    recapPressure: "Pressure during the call",
    recapNumber: "Number shown on my phone",
    recapOther: "Other things they said",
    micStart: "Speak",
    micStop: "Stop listening",
    micListening: "Listening…",
    micPrivacy:
      "Your browser turns speech into text. On Chrome this goes through Google, on Safari through Apple. Hoo never receives your voice, only the text.",
    micHow: "How voice works",
    micError: "The microphone didn't work here. You can type instead, or use your keyboard's microphone.",
    callIphoneRecording:
      "If your iPhone recorded the call (it announces this to everyone on the call), copy the transcript from Notes and paste it here.",
    listenButton: "Listen to a call (use a second device)",
    listenWhat:
      "Put the call on speaker and keep this page open on another phone, tablet or laptop next to it. It writes down what it hears and warns you the moment a danger sign comes up.",
    listenConsentIntro: "First, read this line out loud so everyone on the call hears it:",
    listenConsentLine: "I'm using an app that writes down this call.",
    listenConsentButton: "I said it. Start listening.",
    listenListening: "Listening to the call…",
    listenPaused: "Not listening.",
    listenStopCheck: "Stop and check this call",
    listenBack: "Back to the questions",
    listenNothingYet: "Nothing written down yet. Make sure the call is on speaker, close to this device.",
    listenTranscriptLabel: "What was said",
    listenPrivacy:
      "No audio is saved or uploaded. The written words stay on this page until you tap Check, and are cleared when you leave. Your browser turns speech into text (Chrome through Google, Safari through Apple); Hoo only gets the text.",
    listenError: "The microphone isn't available. Allow microphone access for this page, or use the questions instead.",
    callLiveCaptions:
      "Your phone may already turn calls into text: iPhone Live Captions or call-recording transcripts, Android Live Caption. Copy it or take a screenshot and bring it here.",
    sourceLiveCall: "Phone call (written down live by your browser)",
    actGovernment:
      "Contact the agency yourself, using the number on your card or letter or on its official .gov website.",
    actBank: "Call your bank using the number on the back of your card.",
    actTechPopups: "Don't call numbers that appear in pop-ups or messages. Close the window.",
    actTechShutdown: "If someone has remote access to your computer, shut it down now.",
    actStopSending: "Stop all payments and replies, even if they say it's the last payment.",
    actTalkTrusted: "Talk to someone you trust before you do anything else.",
    actNoMoneyStrangers: "Don't send money to someone you've only met online or by text.",
    actContactTrusted: "Contact the company yourself using a number you already trust.",
    errorHeic:
      "That's an iPhone camera photo (HEIC), which we can't read. Take a screenshot of the message instead (press the side button and volume up together); screenshots are PNG.",
    errorRateLimited: "Too many checks right now. Try again in a few minutes.",
    errorScreenshotsPaused: "Screenshots are paused right now. Paste the message text instead.",
    installHint:
      "Keep Hoo one tap away: in your browser's menu, choose \u201cAdd to Home Screen\u201d (iPhone: the Share button) or \u201cInstall app\u201d.",
    recapLiveHeader:
      "Live transcript of a phone call, written down by the browser on a second device (speech recognition, may contain mistakes).",
    live_gift_card: "Stop. They asked about gift cards. Real companies and agencies never ask for payment by gift card. Hang up.",
    live_crypto_atm_qr: "Stop. They want money put into a Bitcoin or crypto machine. Real agencies never ask for that. Hang up.",
    live_wire_transfer: "Stop. They want a wire transfer. Money sent by wire is very hard to get back. Hang up.",
    live_withdrawal_fee: "Stop. A fee to get your own money out is a classic scam. Hang up.",
    live_safe_account: "Stop. Real banks never ask you to move money to another account to protect it. Hang up.",
    live_remote_access_app: "Stop. Don't install anything or let them into your computer or phone. Hang up.",
    live_code_request: "Stop. Never read out a code sent to your phone. That's how they get into your account. Hang up.",
    live_dont_tell_others: "Careful: being told to keep it secret is a warning sign.",
    live_tight_deadline: "Careful: pressure to act within minutes or hours is a warning sign.",
    liveModelNote: "Possible {name}: {quotes}",
    liveModelNoteNoQuote: "Possible {name} (the AI's reading of the call)",
    liveModelOther: "scam signs",
    liveAiStatus: "AI read the call {ago} s ago · answered in {sec} s by {model} via Fireworks Nexus",
    nextStepsHeading: "Before you reply or pay",
    nextStepsCall:
      "Call the company or agency yourself, using the number on your card, bill or its official website.",
    nextStepsHelp: "Free help: AARP Fraud Watch Network Helpline 877-908-3360",
    askFamily: "Ask my family",
    askFamilyCopied: "Summary copied. Paste it in a text to someone you trust.",
    askFamilyText:
      "I got a message and checked it with Hoo. Result: {result}. Warning signs: {reasons}. Can you call me? {link}",
    askFamilyTextNoReasons:
      "I got a message and checked it with Hoo. Result: {result}. Can you call me? {link}",
    askFamilyIncludeMessage: "Include the message itself",
    askFamilyMessageLabel: "The message I got:",
    askFamilyOrSend: "Or send the summary:",
    askFamilyByText: "by text message",
    askFamilyByWhatsapp: "on WhatsApp",
    onlyUsTitle: "Ask something only the real one would know",
    onlyUsTitleOfficial: "Check through their official website or number",
    onlyUsFamilyBody:
      "They say they're a relative or a friend. Ask about something only the two of you know, that isn't online. For example: \u201cWhat did we eat the last time you visited?\u201d Don't say their name first; let them say it.",
    onlyUsFamilyYes: "They answered",
    onlyUsFamilyNo: "They couldn't, or changed the subject",
    onlyUsOfficialBody:
      "Say: \u201cI'll call you back at the number on my card\u201d (or the number on the bill, letter or official website). A real bank, agency or company says yes. A scammer pushes you to stay on the line.",
    onlyUsOfficialYes: "They agreed",
    onlyUsOfficialNo: "They pushed back",
    onlyUsSmall: "AI can copy a voice. It can't copy what only you two know.",
    onlyUsSmallOfficial: "Scammers can copy a name or a number. Use the official number or website.",
    onlyUsFailedBanner: "Hang up. Call them back on the number you already have.",
    onlyUsGoodNote: "Good. Still don't send money or codes until you've called back on a number you trust.",
    onlyUsDodge: "It sounds like they didn't answer your question",
    onlyUsTheySaid: "They said:",
    noFlags: "No red flags were found in the message text.",
    statusFlag: "Flag",
    statusOk: "Checked",
    statusUnknown: "Couldn't verify",
  },
};

const ZH: Dict = {
  verdict: {
    reported: {
      title: "已举报的骗局",
      explanation: "这与州诈骗追踪名单上的网站相符。不要付款，也不要回复。",
    },
    high_risk: {
      title: "高风险",
      explanation: "有明显的诈骗迹象。请立即停下，付款前先核实。",
    },
    careful: {
      title: "请小心",
      explanation: "有一些可疑迹象。在换一种方式核实之前，不要点击链接、打电话或付款。",
    },
    no_signs: {
      title: "未发现诈骗迹象",
      explanation: "未发现诈骗迹象。如果不确定，请用您信得过的号码打电话给这家公司。",
    },
  },
  reasons: {
    dfpi_match: "列在加州 DFPI 加密货币诈骗追踪名单上（来自消费者投诉）。",
    "pattern:gift_card": "消息要求用礼品卡付款。",
    "pattern:crypto_atm_qr": "消息让您去比特币或加密货币 ATM，或扫码存款。",
    "pattern:wire_transfer": "消息要求您电汇转账。",
    "pattern:withdrawal_fee": "消息要求先交手续费或税费才能提现。",
    "pattern:safe_account": "消息要求您把钱转到另一个账户。",
    "pattern:remote_access_app": "消息要求您安装远程控制软件。",
    "pattern:code_request": "消息索要一次性验证码或验证码。",
    "pattern:dont_tell_others": "消息让您不要告诉银行或家人。",
    "pattern:tight_deadline": "消息用很紧的期限催促您。",
    two_or_more_red_flags: "消息中有 2 个或以上警示信号（上面原文标出）。",
    flags_with_ask: "消息中有 2 个或以上警示信号，而且要求您付款、汇钱，或提供登录或银行卡信息。",
    email_sender_with_scam_type: "发件人地址与邮件自称的身份不符，而且邮件有诈骗迹象。",
    "email:reply_to_mismatch": "回复会发到另一个域名，而不是发件的那个域名。",
    "email:free_mail_claims_org": "自称是公司、银行或政府机构，却是用免费的个人邮箱发出的。",
    "pattern:pay_or_login_ask": "要求您付款或汇钱，或提供登录或银行卡信息。",
    "pattern:authority_claim": "自称是公安、大使馆或移民局。",
    failed_only_us_check: "您问了只有本人知道的事，对方答不上来或推脱了。",
    call_guard_red_flag: "通话中，您点按了对方要的东西：钱、验证码、应用、保密或个人信息。",
    authority_with_ask: "自称是公安、大使馆或移民局，并且要钱或要登录信息。这些机构从不通过电话或短信这样要求。",
    new_domain_with_scam_type: "消息中的网站在最近 90 天内注册，而且消息有诈骗迹象。",
    model_claim_only: "消息显示出可能的诈骗迹象，但还没有强有力的证据。",
    new_domain_only: "消息中的网站在最近 90 天内注册。",
    wrong_number_opener: "这看起来是“发错号码”骗局的开场——一个友好的陌生人想和您聊天。",
    no_signs: "未发现诈骗迹象。如果不确定，请打电话给您的银行。",
  },
  actions: {
    reported: [
      "停止一切付款和回复。",
      "拨打您银行卡背面的电话号码，联系您的银行。",
      "在 ic3.gov 和 reportfraud.ftc.gov 上举报。",
      "免费求助：AARP 反诈骗观察网络热线 877-908-3360（非会员也可拨打）。",
    ],
    high_risk: [
      "停止一切付款和回复。",
      "拨打您银行卡背面的电话号码，联系您的银行。",
      "在 ic3.gov 和 reportfraud.ftc.gov 上举报。",
      "免费求助：AARP 反诈骗观察网络热线 877-908-3360（非会员也可拨打）。",
    ],
    careful: [
      "不要点击消息中的链接，也不要拨打其中的电话。",
      "请用您自己信任的号码，主动联系那家公司。",
      "在付款或回复之前，先问问您信任的人。",
    ],
    no_signs: ["未发现诈骗迹象。如果不确定，请用您信得过的号码打电话给这家公司。"],
  },
  tracker: {
    heading: "骗局剧本进度",
    current: "这条消息",
    next: "他们接下来通常会要什么",
  },
  scriptNames: {
    pig_butchering: "杀猪盘（投资骗局）",
    fake_toll_delivery: "虚假过路费或快递费",
    bank_impersonation: "冒充银行",
    tech_support: "技术支持诈骗",
    romance: "恋爱诈骗",
    crypto_recovery: "加密货币“追回”服务",
    gift_card: "礼品卡请求",
    crypto_atm: "加密货币 ATM",
  },
  trackerStages: {
    wrong_number_opener: { label: "发错号码开场", next: "友好聊天，建立信任" },
    friendship: { label: "建立友谊与信任", next: "投资应用或加密货币平台" },
    investment_app: { label: "投资应用", next: "虚假的提现手续费或税费" },
    withdrawal_fee: { label: "提现手续费或税费", next: "更多费用，或虚假的“追回”服务" },
    more_fees_or_recovery: { label: "更多费用或虚假“追回”", next: "停止付款——再付钱也拿不回本金" },
    text: { label: "紧急收费短信", next: "一个付款链接" },
    link: { label: "付款链接", next: "在假网站上填写银行卡信息" },
    card_details: { label: "索要银行卡信息", next: "不要从链接填写银行卡信息——请自己打电话给公司核实" },
    alert: { label: "欺诈警报", next: "索要您的一次性验证码" },
    code: { label: "索要一次性验证码", next: "让您把钱转到另一个账户" },
    account_transfer: { label: "要求转账", next: "挂断电话，拨打银行卡背面的号码联系银行" },
    popup_call: { label: "弹窗或电话称电脑有病毒", next: "远程控制您的电脑" },
    remote_access: { label: "远程控制", next: "您的网银登录信息或付款" },
    bank_login: { label: "网银登录或付款", next: "断开连接，自己打电话给公司核实" },
    affection: { label: "表达爱意、建立信任", next: "借口遇到急事或需要路费" },
    emergency: { label: "急事或要钱", next: "继续要钱" },
    money: { label: "要钱", next: "停止付款，和您信任的人谈谈" },
    promise: { label: "承诺追回损失", next: "先付一笔手续费" },
    upfront_fee: { label: "预付手续费", next: "停止付款——真正的追回不会先收费" },
    urgent_favor: { label: "熟人紧急求助", next: "让您买礼品卡并把卡号发过去" },
    codes: { label: "索要礼品卡卡号", next: "停止——礼品卡卡号无法追回" },
    instructions: { label: "指示您去存款", next: "要求更多存款" },
    more_deposits: { label: "要求更多存款", next: "停止，并打电话给您的银行" },
  },
  share: {
    heading: "Hoo 检查结果",
    checkedIt: "我用 Hoo 查过了",
    verdict: "结论",
    quotes: "消息中发现的危险信号",
    actions: "现在该怎么做",
    footer: "由 Hoo 检查。以上是信息参考，不是法律或财务建议。",
  },
  ui: {
    messageLabel: "要检查的消息",
    headline: "收到一条消息或电话，觉得不对劲？我们一起来看看。",
    placeholder: "粘贴短信、聊天记录或邮件。也可以添加截图，或者告诉我们来电的人说了什么。",
    callPlaceholder:
      "告诉我们来电的人说了什么：他说自己是谁、想让您做什么、想让您怎么付款，以及有没有让您保密。",
    homeHeadlineA: "是不是",
    homeHeadlineB: "诈骗",
    homeHeadlinePost: "？",
    homeLine: "Hoo 几秒钟告诉你。",
    homeLede: "一通电话、一条短信或一封邮件，您拿不准？在钱转出去之前，我陪您一起看看。",
    homeCall: "我正在通话",
    homeCallNote: "把电话开免提。我不出声，有问题会在屏幕上提醒您。",
    homeTell: "告诉我发生了什么",
    homeTalk: "问问 Hoo",
    homeType: "打字或粘贴",
    homeShot: "添加截图",
    homeNothingSaved: "不保存任何内容。",
    eyesLabel: "猫头鹰 Hoo",
    backHome: "返回",
    checkAnother: "再查一条",
    agentListening: "Hoo 在听。",
    agentListeningHint: "告诉我发生了什么，或者把电话开成免提。",
    agentThinking: "正在想…",
    agentSpeaking: "正在说…",
    agentStop: "停止",
    agentTypeHere: "或者在这里打字",
    agentSend: "发送",
    agentYou: "您",
    agentMe: "Hoo",
    agentMicFail: "看起来您的手机正在通话。点一下对方在要什么。",
    agentChipCall: "我在通话",
    agentChipTalk: "跟我说",
    agentUnclear: "这是一通电话，还是您在跟我说话？",
    agentError: "暂时连不上助手。您可以改为打字。",
    agentOff: "语音帮助暂时停用。请改为打字说明发生了什么。",
    agentChecking: "正在检查您说的情况…",
    agentStatusListening: "正在听",
    agentEnd: "结束",
    agentKeyboard: "改为打字",
    agentMicDenied: "Hoo 需要使用麦克风。请在浏览器设置里允许，或者改用点按，或者改为打字。",
    agentTapInstead: "改用点按",
    agentTypeInstead: "改为打字",
    agentStatusPaused: "已暂停",
    agentCallCardTitle: "听起来您正在通话。",
    agentCallCardButton: "我在通话——让 Hoo 听",
    agentCallCardNote: "点按后，Hoo 会大声说：“AI 助手正在收听并记录这通电话。”请把电话开成免提，让对方也能听到。",
    agentCallCardTalk: "不，我在跟 Hoo 说话",
    agentCallToldBadge: "Hoo 正在听 · 已告知对方。",
    readAloud: "朗读",
    guardTitle: "对方在要什么？",
    guardIntro: "手机的麦克风正在通话中使用，所以这个页面靠点按。对方要了什么，就点什么。",
    guardMoney: "钱 · 礼品卡 · 加密货币",
    guardCode: "验证码或密码",
    guardApp: "安装应用 · 控制您的电脑",
    guardSecret: "要您保密 · 别挂电话",
    guardDetails: "个人信息",
    guardHangUp: "马上挂断",
    guardWhyMoney: "真正的银行、机构和家人，从来不会要您马上用礼品卡、加密货币或电汇付钱。",
    guardWhyCode: "验证码或密码能让他们进入您的账户。真正的人从不会要。",
    guardWhyApp: "能控制您电脑或手机的应用，等于把银行账户交给他们。",
    guardWhySecret: "让您保密或别挂电话，就是为了不让您去核实。",
    guardWhyDetails: "您的社会安全号码、银行卡或银行信息，正是他们想要的。",
    guardCallBack: "用您信得过的号码打回去。",
    guardHungUp: "我已经挂断了",
    guardSummaryLead: "通话中，我点按了来电的人在要什么（通话守护）。",
    guardSummaryAsked: "对方要的是：",
    guardSummaryCouldnt: "我问了只有真人才知道的事，对方答不上来。",
    kindLabel: "按以下类型检查：",
    kindText: "短信或聊天",
    kindCall: "我接到的电话",
    toolCall: "我正在通话",
    callGuideSummary: "可以说些什么",
    whyHeading: "我们为什么这样判断",
    moreDetails: "更多细节",
    moreDetailsSub: "接下来会怎样 · 已经付了钱？ · 来源",
    moreToDo: "还可以做",
    checkButton: "检查",
    checking: "正在检查…",
    screenshotButton: "添加截图",
    screenshotSoon: "即将推出",
    examplesLabel: "试试示例",
    exampleWithdrawal: "虚假提现手续费",
    exampleToll: "虚假过路费短信",
    exampleBank: "银行欺诈警报",
    markedHeading: "消息原文与批注",
    notesLabel: "红笔批注",
    trackerHeading: "这个剧本接下来会怎么走",
    trackerNextPrefix: "他们接下来通常会要：",
    actionsHeading: "现在该怎么做",
    evidenceHeading: "我们核查了什么",
    partialNote: "阅读模型尚未连接，因此本次结果只使用了规则检查。",
    shareButton: "发给家人",
    copied: "已复制",
    footer: "用时 {seconds} 秒 · 由 {model} 通过 Fireworks Nexus 阅读 · 您粘贴的内容不会被保存",
    modelUnknown: "模型路由",
    footerPartial: "用时 {seconds} 秒 · 仅使用规则检查——阅读模型尚未连接 · 您粘贴的内容不会被保存",
    errorEmpty: "请先粘贴一条消息。",
    errorTooLong: "消息太长了（最多 8,000 个字符）。",
    errorGeneric: "出了点问题，请再试一次。",
    errorImageTooBig: "图片太大了（最大 5 MB）。",
    errorImageType: "请使用 PNG 或 JPEG 格式的截图。",
    errorVisionFailed: "我们没能读出这张截图里的文字，所以还没有结果。请换一张更清晰的截图，或者把消息文字复制后粘贴到框里。",
    sourceLabel: "检查的内容",
    sourceText: "粘贴的文字",
    sourceScreenshot: "截图（下面显示的是从截图中读出的文字）",
    modeEmail: "电子邮件",
    modeScreenshot: "截图",
    emailLabel: "粘贴整封邮件，包括“发件人”（From）那一行",
    emailPlaceholder: "From: Valley Bank <alerts@valleybank-help.example>\nSubject: 您的账户已被冻结\n\n尊敬的客户，……",
    emailHint: "在手机上，点一下发件人的名字就能看到真实的邮箱地址。",
    emailLinkLabel: "粘贴邮件里的链接（长按按钮，然后选“拷贝链接”）",
    optional: "可选",
    sentFrom: "发件域名",
    replyGoesTo: "回复会发到",
    sourceEmail: "电子邮件",
    screenshotIntro: "把消息截个图，然后在这里选择。聊天记录和邮件都可以：",
    screenshotApps: "微信 · WhatsApp · iMessage / 信息 · Facebook Messenger · 电子邮件",
    screenshotTip: "尽量把顶部的发件人名字或号码也截进去。PNG 或 JPEG，最大 5 MB。我们会读出图里的文字再检查；图片不会被保存。",
    callIntro: "不需要录音。凭记忆填写即可；每一项都可以不填，但至少要填一项。",
    callWho: "1. 对方说自己是谁？",
    callWant: "2. 对方要您做什么？",
    callHow:
      "3. 对方要您用什么方式给钱或提供信息？（礼品卡、电汇、加密货币或比特币机、发到您手机上的验证码、安装某个应用、把钱转到所谓“安全”或“受保护”的账户）",
    callPressure: "4. 对方有没有催您快点、让您别挂电话，或者让您保密？",
    callNumber: "5. 您手机上显示的是什么号码？",
    callOther: "6. 对方还说了什么",
    callAtLeastOne: "请至少填写一项。",
    callDictationHint: "您可以点手机键盘上的麦克风，用说话代替打字。",
    callVoicemailHint: "如果对方留了语音信箱，很多手机会显示文字版。把它复制到这里，或者用“截图”选项。",
    callerIdFaked: "来电显示可以伪造。屏幕上显示真的银行或政府号码，什么也证明不了。",
    callHangUp: "挂断电话，然后拨打您银行卡背面的号码，或政府机构官方网站上的号码。",
    callLinesHeading: "关于电话",
    sourceCall: "电话（您凭记忆写下的经过）",
    errorCallEmpty: "请至少填写一项关于这通电话的内容。",
    recapHeader: "我凭记忆写下的一通电话的经过（不是录音）。",
    recapWho: "对方自称",
    recapWant: "对方要我做的事",
    recapHow: "对方要的付款或信息方式",
    recapPressure: "通话中的催促",
    recapNumber: "我手机上显示的号码",
    recapOther: "对方说的其他内容",
    micStart: "说话",
    micStop: "停止听写",
    micListening: "正在听…",
    micPrivacy: "是您的浏览器把语音转成文字。在 Chrome 上会经过 Google，在 Safari 上会经过 Apple。Hoo 收不到您的声音，只收到文字。",
    micHow: "语音是怎么工作的",
    micError: "这里的麦克风用不了。您可以打字，或者用键盘上的麦克风。",
    callIphoneRecording: "如果您的 iPhone 录下了这通电话（录音时会向通话双方播报提示），可以从“备忘录”里复制文字记录，粘贴到这里。",
    listenButton: "旁听一通电话（用另一台设备）",
    listenWhat: "把电话开免提，在旁边的另一部手机、平板或电脑上打开这个页面。它会写下听到的话，一出现危险信号就马上提醒您。",
    listenConsentIntro: "先大声念出下面这句话，让通话的每个人都听到：",
    listenConsentLine: "我在用一个应用记录这通电话的文字。",
    listenConsentButton: "我已经说了，开始听。",
    listenListening: "正在听这通电话…",
    listenPaused: "没有在听。",
    listenStopCheck: "停止并检查这通电话",
    listenBack: "回到问题页",
    listenNothingYet: "还没有记下任何内容。请确认电话开了免提，并且离这台设备够近。",
    listenTranscriptLabel: "通话内容",
    listenPrivacy:
      "不会保存或上传任何声音。记下的文字只留在这个页面上，直到您点“检查”；离开页面就会清除。是您的浏览器把语音转成文字（Chrome 经过 Google，Safari 经过 Apple）；Hoo 只收到文字。",
    listenError: "麦克风用不了。请允许这个页面使用麦克风，或者改用问题页。",
    callLiveCaptions:
      "您的手机可能已经能把通话转成文字：iPhone 的“实时字幕”或通话录音的文字记录，安卓的“实时字幕”。把文字复制过来，或者截图后带到这里。",
    sourceLiveCall: "电话（由浏览器实时记下）",
    actGovernment: "自己联系该机构，用您卡上、信件上或其官方 .gov 网站上的号码。",
    actBank: "拨打您银行卡背面的电话号码，联系您的银行。",
    actTechPopups: "不要拨打弹窗或消息里出现的号码。关掉那个窗口。",
    actTechShutdown: "如果有人能远程控制您的电脑，现在就关机。",
    actStopSending: "停止一切付款和回复，即使对方说这是最后一笔。",
    actTalkTrusted: "在做任何事之前，先跟您信任的人谈一谈。",
    actNoMoneyStrangers: "不要给只在网上或短信里认识的人汇钱。",
    actContactTrusted: "自己用一个您本来就信得过的号码联系这家公司。",
    errorHeic: "这是 iPhone 相机拍的照片（HEIC 格式），我们读不了。请改为给消息截图（同时按侧边按钮和音量加键）；截图是 PNG 格式。",
    errorRateLimited: "现在检查的人太多了。请过几分钟再试。",
    errorScreenshotsPaused: "截图功能暂时停用。请改为粘贴消息文字。",
    installHint: "把 Hoo 放到主屏幕上，一点就开：在浏览器菜单里选“添加到主屏幕”（iPhone 在“分享”按钮里）或“安装应用”。",
    recapLiveHeader: "一通电话的实时文字记录，由另一台设备上的浏览器记下（语音识别，可能有错）。",
    live_gift_card: "停！对方提到礼品卡。正规公司和政府机构从不要求用礼品卡付款。请挂断电话。",
    live_crypto_atm_qr: "停！对方要您把钱放进比特币或加密货币机器。正规机构从不这样要求。请挂断电话。",
    live_wire_transfer: "停！对方要您电汇。电汇出去的钱很难追回。请挂断电话。",
    live_withdrawal_fee: "停！要先交费才能取出自己的钱，这是典型的诈骗。请挂断电话。",
    live_safe_account: "停！真正的银行从不让您把钱转到另一个账户来“保护”它。请挂断电话。",
    live_remote_access_app: "停！不要安装任何东西，也不要让对方进入您的电脑或手机。请挂断电话。",
    live_code_request: "停！绝不要念出发到您手机上的验证码，对方就是靠它进入您的账户。请挂断电话。",
    live_dont_tell_others: "小心：让您保密是一个警示信号。",
    live_tight_deadline: "小心：催您在几分钟或几小时内行动是一个警示信号。",
    liveModelNote: "可能是{name}：{quotes}",
    liveModelNoteNoQuote: "可能是{name}（AI 对通话的解读）",
    liveModelOther: "诈骗迹象",
    liveAiStatus: "AI 在 {ago} 秒前读过这通电话 · {sec} 秒内由 {model} 回答，经由 Fireworks Nexus",
    nextStepsHeading: "在回复或付款之前",
    nextStepsCall: "自己打电话给这家公司或机构，号码用您卡上、账单上或其官方网站上的。",
    nextStepsHelp: "免费求助：AARP 反诈骗观察网络热线 877-908-3360",
    askFamily: "问问家人",
    askFamilyCopied: "摘要已复制。请把它粘贴到短信里，发给您信任的人。",
    askFamilyText: "我收到一条消息，用 Hoo 查了一下。结果：{result}。警示信号：{reasons}。你能给我打个电话吗？{link}",
    askFamilyTextNoReasons: "我收到一条消息，用 Hoo 查了一下。结果：{result}。你能给我打个电话吗？{link}",
    askFamilyIncludeMessage: "附上这条消息的原文",
    askFamilyMessageLabel: "我收到的消息：",
    askFamilyOrSend: "或者只发摘要：",
    askFamilyByText: "用短信发送",
    askFamilyByWhatsapp: "用 WhatsApp 发送",
    onlyUsTitle: "问一件只有你们知道、骗子不知道的事",
    onlyUsTitleOfficial: "通过官网或官方电话核实",
    onlyUsFamilyBody:
      "对方自称是您的亲戚或朋友。问一件只有你们两个人知道、网上查不到的事。比如：“我上次去看你的时候，咱们吃的是什么？”先别说对方的名字，让对方自己说出来。",
    onlyUsFamilyYes: "对方答上来了",
    onlyUsFamilyNo: "对方答不上来，或者岔开了话题",
    onlyUsOfficialBody:
      "您可以说：“我打您卡上（或账单、信件、官方网站上）的号码给您回过去。”真正的银行、机构或公司会同意；骗子会催您别挂电话。",
    onlyUsOfficialYes: "对方同意了",
    onlyUsOfficialNo: "对方推脱了",
    onlyUsSmall: "AI 可以模仿声音，但模仿不了只有你们俩知道的事。",
    onlyUsSmallOfficial: "骗子能冒用名字和号码，请用官方电话或官网。",
    onlyUsFailedBanner: "请挂断。用您本来就有的号码打回去。",
    onlyUsGoodNote: "很好。在您用信得过的号码打回去核实之前，还是不要汇钱，也不要给验证码。",
    onlyUsDodge: "听起来对方没有回答您的问题",
    onlyUsTheySaid: "对方说：",
    noFlags: "消息原文中没有发现危险信号。",
    statusFlag: "可疑",
    statusOk: "已核查",
    statusUnknown: "无法核实",
  },
};

const ES: Dict = {
  verdict: {
    reported: {
      title: "Estafa reportada",
      explanation: "Coincide con un sitio de la lista de estafas de un estado: no pague ni responda.",
    },
    high_risk: {
      title: "Riesgo alto",
      explanation: "Hay señales claras de estafa: deténgase ahora y verifique antes de pagar.",
    },
    careful: {
      title: "Tenga cuidado",
      explanation: "Hay algunas señales de alerta: no haga clic, no llame ni pague hasta verificarlo de otra manera.",
    },
    no_signs: {
      title: "No se encontraron señales de estafa",
      explanation: "No se encontraron señales de estafa. Si tiene dudas, llame a la empresa a un número de confianza.",
    },
  },
  reasons: {
    dfpi_match: "Aparece en la lista Crypto Scam Tracker del DFPI de California (según quejas de consumidores).",
    "pattern:gift_card": "El mensaje pide tarjetas de regalo.",
    "pattern:crypto_atm_qr": "El mensaje lo dirige a un cajero de Bitcoin o criptomonedas, o a un depósito con código QR.",
    "pattern:wire_transfer": "El mensaje pide una transferencia bancaria (wire).",
    "pattern:withdrawal_fee": "El mensaje pide una comisión o impuesto antes de poder retirar.",
    "pattern:safe_account": "El mensaje le pide mover dinero a otra cuenta.",
    "pattern:remote_access_app": "El mensaje le pide instalar software de acceso remoto.",
    "pattern:code_request": "El mensaje pide un código de un solo uso o de verificación.",
    "pattern:dont_tell_others": "El mensaje le pide no contarle a su banco ni a su familia.",
    "pattern:tight_deadline": "El mensaje usa un plazo muy corto para apurarlo.",
    two_or_more_red_flags:
      "El mensaje tiene 2 o más señales de alerta, citadas arriba tal cual.",
    flags_with_ask:
      "El mensaje tiene 2 o más señales de alerta y le pide pagar, enviar dinero o dar datos de acceso o de su tarjeta.",
    email_sender_with_scam_type:
      "La dirección del remitente no coincide con quien dice ser el correo, y el mensaje muestra señales de estafa.",
    "email:reply_to_mismatch": "Las respuestas irían a un dominio distinto del que envió el correo.",
    "email:free_mail_claims_org":
      "Dice ser una empresa, banco o agencia, pero se envió desde una cuenta de correo personal gratuita.",
    "pattern:pay_or_login_ask": "Le pide pagar o enviar dinero, o dar datos de acceso o de su tarjeta.",
    "pattern:authority_claim": "Dice ser la policía, una embajada o inmigración.",
    failed_only_us_check:
      "Preguntó algo que solo la persona real sabría, y no supo responder o se puso a la defensiva.",
    call_guard_red_flag:
      "Durante la llamada tocó lo que le pedían: dinero, un código, una app, guardar el secreto o datos personales.",
    authority_with_ask:
      "Dice ser la policía, una embajada o inmigración y pide dinero o datos de acceso. Nunca lo hacen por teléfono o mensaje.",
    new_domain_with_scam_type:
      "Un sitio web del mensaje se registró en los últimos 90 días y el mensaje muestra señales de estafa.",
    model_claim_only: "El mensaje muestra posibles señales de estafa, pero aún no hay prueba fuerte.",
    new_domain_only: "Un sitio web del mensaje se registró en los últimos 90 días.",
    wrong_number_opener:
      "Parece el inicio de una estafa de 'número equivocado': un desconocido amable intenta entablar conversación.",
    no_signs: "No se encontraron señales de estafa. Si tiene dudas, llame a su banco.",
  },
  actions: {
    reported: [
      "Detenga todos los pagos y no responda.",
      "Llame a su banco usando el número que aparece al reverso de su tarjeta.",
      "Repórtelo en ic3.gov y reportfraud.ftc.gov.",
      "Ayuda gratuita: línea de ayuda de AARP Fraud Watch Network, 877-908-3360 (también para no socios).",
    ],
    high_risk: [
      "Detenga todos los pagos y no responda.",
      "Llame a su banco usando el número que aparece al reverso de su tarjeta.",
      "Repórtelo en ic3.gov y reportfraud.ftc.gov.",
      "Ayuda gratuita: línea de ayuda de AARP Fraud Watch Network, 877-908-3360 (también para no socios).",
    ],
    careful: [
      "No haga clic en enlaces ni llame a los números del mensaje.",
      "Comuníquese con la empresa usted mismo usando un número de confianza.",
      "Pregunte a alguien de confianza antes de pagar o responder.",
    ],
    no_signs: ["No se encontraron señales de estafa. Si tiene dudas, llame a la empresa a un número de confianza."],
  },
  tracker: {
    heading: "Progreso del guion de la estafa",
    current: "Este mensaje",
    next: "Lo que suelen pedir después",
  },
  scriptNames: {
    pig_butchering: "Estafa de inversión (pig butchering)",
    fake_toll_delivery: "Falsa comisión de peaje o entrega",
    bank_impersonation: "Suplantación de banco",
    tech_support: "Soporte técnico falso",
    romance: "Estafa romántica",
    crypto_recovery: "Falso servicio de 'recuperación' de criptomonedas",
    gift_card: "Petición de tarjetas de regalo",
    crypto_atm: "Cajero de criptomonedas",
  },
  trackerStages: {
    wrong_number_opener: { label: "Mensaje de número equivocado", next: "Charlar amablemente para ganar confianza" },
    friendship: { label: "Amistad y confianza", next: "Una app de inversión o plataforma de criptomonedas" },
    investment_app: { label: "App de inversión", next: "Una falsa comisión o impuesto para retirar" },
    withdrawal_fee: { label: "Comisión o impuesto para retirar", next: "Más comisiones, o un falso servicio de 'recuperación'" },
    more_fees_or_recovery: { label: "Más comisiones o falsa 'recuperación'", next: "Deje de pagar: pagar más no recuperará el dinero" },
    text: { label: "Mensaje urgente de una comisión", next: "Un enlace para pagar" },
    link: { label: "Enlace para pagar", next: "Los datos de su tarjeta en una página falsa" },
    card_details: { label: "Piden datos de la tarjeta", next: "Nunca escriba datos de tarjeta desde un enlace: llame a la empresa usted mismo" },
    alert: { label: "Alerta de fraude", next: "Una petición de su código de un solo uso" },
    code: { label: "Piden código de un solo uso", next: "Mover dinero a otra cuenta" },
    account_transfer: { label: "Piden una transferencia", next: "Cuelgue y llame a su banco al número de su tarjeta" },
    popup_call: { label: "Aviso o llamada sobre un virus", next: "Acceso remoto a su computadora" },
    remote_access: { label: "Acceso remoto", next: "Su clave bancaria o un pago" },
    bank_login: { label: "Clave bancaria o pago", next: "Desconecte y llame a la empresa usted mismo" },
    affection: { label: "Afecto y confianza", next: "Una emergencia o un gasto de viaje" },
    emergency: { label: "Emergencia o petición de dinero", next: "Más peticiones de dinero" },
    money: { label: "Peticiones de dinero", next: "Deje de pagar y hable con alguien de confianza" },
    promise: { label: "Promesa de recuperar su dinero", next: "Una tarifa por adelantado" },
    upfront_fee: { label: "Tarifa por adelantado", next: "Deje de pagar: la recuperación real no cobra por adelantado" },
    urgent_favor: { label: "Favor urgente de alguien conocido", next: "Comprar tarjetas de regalo y compartir los códigos" },
    codes: { label: "Códigos de tarjetas de regalo", next: "Alto: los códigos de tarjetas de regalo no se pueden revertir" },
    instructions: { label: "Instrucciones para depositar", next: "Más depósitos" },
    more_deposits: { label: "Piden más depósitos", next: "Deténgase y llame a su banco" },
  },
  share: {
    heading: "Resumen de Hoo",
    checkedIt: "Lo revisé con Hoo",
    verdict: "Veredicto",
    quotes: "Señales de alerta encontradas en el mensaje",
    actions: "Qué hacer ahora",
    footer: "Revisado con Hoo. Esta es información, no asesoría legal ni financiera.",
  },
  ui: {
    messageLabel: "Mensaje para revisar",
    headline: "¿Recibió un mensaje o una llamada que no le cuadra? Vamos a verlo juntos.",
    placeholder:
      "Pegue un mensaje de texto, chat o correo. O agregue una captura de pantalla, o cuéntenos qué le dijo quien llamó.",
    callPlaceholder:
      "Cuéntenos qué le dijo quien llamó: quién dijo ser, qué quería, cómo quería que le pagara y si le pidió guardar algo en secreto.",
    homeHeadlineA: "¿Estafa",
    homeHeadlineB: "o no?",
    homeHeadlinePost: "",
    homeLine: "Hoo te lo dice en segundos.",
    homeLede: "Una llamada, un mensaje o un correo que le genera dudas. Lo vemos juntos antes de que se mueva el dinero.",
    homeCall: "Estoy en una llamada ahora",
    homeCallNote: "Ponga el altavoz. Me quedo en silencio y le aviso en la pantalla.",
    homeTell: "Cuénteme qué pasó",
    homeTalk: "Consulta a Hoo",
    homeType: "Escribir o pegar",
    homeShot: "Agregar una captura",
    homeNothingSaved: "No se guarda nada.",
    eyesLabel: "Hoo, el búho",
    backHome: "Volver",
    checkAnother: "Revisar otro",
    agentListening: "Hoo le escucha.",
    agentListeningHint: "Cuénteme qué pasó, o ponga su llamada en altavoz.",
    agentThinking: "Pensando…",
    agentSpeaking: "Hablando…",
    agentStop: "Parar",
    agentTypeHere: "o escriba aquí",
    agentSend: "Enviar",
    agentYou: "Usted",
    agentMe: "Hoo",
    agentMicFail: "Parece que su teléfono está en una llamada. Toque lo que le están pidiendo.",
    agentChipCall: "Estoy en una llamada",
    agentChipTalk: "Hábleme",
    agentUnclear: "¿Es una llamada o me está hablando a mí?",
    agentError: "No pude conectar con el asistente. Puede escribir en su lugar.",
    agentOff: "La ayuda por voz está en pausa. Escriba lo que pasó.",
    agentChecking: "Revisando lo que me contó…",
    agentStatusListening: "Escuchando",
    agentEnd: "Terminar",
    agentKeyboard: "Escribir",
    agentMicDenied: "Hoo necesita su micrófono. Permítalo en la configuración del navegador, o use la pantalla táctil, o escriba.",
    agentTapInstead: "Usar la pantalla",
    agentTypeInstead: "Escribir",
    agentStatusPaused: "En pausa",
    agentCallCardTitle: "Parece que está en una llamada.",
    agentCallCardButton: "Estoy en una llamada — que Hoo escuche",
    agentCallCardNote: "Al tocar esto, Hoo dirá en voz alta: «Un asistente de IA está escuchando y anotando esta llamada.» Ponga su llamada en altavoz para que la otra persona lo escuche.",
    agentCallCardTalk: "No, le estoy hablando a Hoo",
    agentCallToldBadge: "Hoo está escuchando · se avisó en la llamada.",
    readAloud: "Leer en voz alta",
    guardTitle: "¿Qué le están pidiendo?",
    guardIntro: "El micrófono del teléfono está ocupado con la llamada, así que esta pantalla funciona tocando. Toque lo que le pidieron.",
    guardMoney: "Dinero · tarjetas de regalo · cripto",
    guardCode: "Un código o una contraseña",
    guardApp: "Instalar una app · controlar su computadora",
    guardSecret: "Guardar el secreto · no colgar",
    guardDetails: "Datos personales",
    guardHangUp: "Cuelgue ahora",
    guardWhyMoney: "Ningún banco, agencia o familiar de verdad necesita tarjetas de regalo, cripto o una transferencia ahora mismo.",
    guardWhyCode: "Un código o una contraseña les da acceso a su cuenta. Nadie de verdad se lo pide.",
    guardWhyApp: "Una app que controla su computadora o teléfono les entrega su banco.",
    guardWhySecret: "Pedirle que guarde el secreto o que no cuelgue es la forma de impedir que lo verifique.",
    guardWhyDetails: "Su número de Seguro Social, su tarjeta o sus datos bancarios son justo lo que buscan.",
    guardCallBack: "Llame de vuelta a un número de confianza.",
    guardHungUp: "Ya colgué",
    guardSummaryLead: "Durante una llamada toqué lo que me pedía quien llamaba (Guardián de llamadas).",
    guardSummaryAsked: "Me pidieron:",
    guardSummaryCouldnt: "Pregunté algo que solo la persona real sabría, y no supo responder.",
    kindLabel: "Revisando como:",
    kindText: "Texto o chat",
    kindCall: "Llamada que recibí",
    toolCall: "Estoy en una llamada ahora",
    callGuideSummary: "Qué incluir",
    whyHeading: "Por qué lo creemos",
    moreDetails: "Más detalles",
    moreDetailsSub: "qué sigue · ¿ya pagó? · fuentes",
    moreToDo: "También puede",
    checkButton: "Revísalo",
    checking: "Revisando…",
    screenshotButton: "Agregar una captura",
    screenshotSoon: "próximamente",
    examplesLabel: "Pruebe un ejemplo",
    exampleWithdrawal: "Falsa comisión de retiro",
    exampleToll: "Falso mensaje de peaje",
    exampleBank: "Alerta de fraude bancario",
    markedHeading: "El mensaje, marcado",
    notesLabel: "Notas en rojo",
    trackerHeading: "A dónde va este guion",
    trackerNextPrefix: "Lo siguiente que pedirán:",
    actionsHeading: "Qué hacer ahora",
    evidenceHeading: "Qué revisamos",
    partialNote:
      "El modelo de lectura aún no está conectado, así que este resultado usa solo las comprobaciones por reglas.",
    shareButton: "Enviar a la familia",
    copied: "Copiado",
    footer:
      "Revisado en {seconds} s · leído por {model} a través de Fireworks Nexus · nada de lo que escribe se guarda",
    modelUnknown: "el enrutador de modelos",
    footerPartial:
      "Revisado en {seconds} s · solo comprobaciones por reglas — el modelo de lectura no está conectado · nada de lo que escribe se guarda",
    errorEmpty: "Primero pegue un mensaje.",
    errorTooLong: "El mensaje es demasiado largo (máximo 8,000 caracteres).",
    errorGeneric: "Algo salió mal. Inténtelo de nuevo.",
    errorImageTooBig: "La imagen es demasiado grande (máximo 5 MB).",
    errorImageType: "Use una captura de pantalla PNG o JPEG.",
    errorVisionFailed:
      "No pudimos leer el texto de esa captura, así que todavía no hay resultado. Pruebe con una captura más clara, o copie el texto del mensaje y péguelo en el cuadro.",
    sourceLabel: "Lo que revisamos",
    sourceText: "Texto pegado",
    sourceScreenshot: "Captura de pantalla (abajo se muestra el texto que leímos)",
    modeEmail: "Correo electrónico",
    modeScreenshot: "Captura de pantalla",
    emailLabel: "Pegue el correo completo, incluida la línea «De» (From)",
    emailPlaceholder: "From: Valley Bank <alerts@valleybank-help.example>\nSubject: Su cuenta está retenida\n\nEstimado cliente, …",
    emailHint: "En el teléfono, toque el nombre del remitente para ver la dirección real.",
    emailLinkLabel: "Pegue un enlace del correo (mantenga pulsado el botón y luego Copiar enlace)",
    optional: "opcional",
    sentFrom: "Enviado desde",
    replyGoesTo: "Las respuestas van a",
    sourceEmail: "Correo electrónico",
    screenshotIntro: "Haga una captura del mensaje y elíjala aquí. Sirven chats y correos:",
    screenshotApps: "WhatsApp · WeChat · iMessage / Mensajes · Facebook Messenger · correo",
    screenshotTip:
      "Si puede, incluya arriba el nombre o número de quien lo envía. PNG o JPEG, hasta 5 MB. Leemos las palabras de la imagen y luego las revisamos; la imagen no se guarda.",
    callIntro:
      "No hace falta grabar. Responda lo que recuerde; cada casilla es opcional, pero llene al menos una.",
    callWho: "1. ¿Quién dijeron que eran?",
    callWant: "2. ¿Qué querían que hiciera?",
    callHow:
      "3. ¿Cómo querían el dinero o la información? (tarjetas de regalo, transferencia bancaria, cripto o un cajero de Bitcoin, un código enviado a su teléfono, instalar una aplicación, mover dinero a una cuenta \u201cprotegida\u201d o \u201csegura\u201d)",
    callPressure: "4. ¿Le dijeron que se apurara, que no colgara o que lo mantuviera en secreto?",
    callNumber: "5. ¿Qué número apareció en su teléfono?",
    callOther: "6. Cualquier otra cosa que dijeron",
    callAtLeastOne: "Llene al menos una casilla.",
    callDictationHint: "Puede tocar el micrófono del teclado de su teléfono y hablar en vez de escribir.",
    callVoicemailHint:
      "Si dejaron un mensaje de voz, muchos teléfonos muestran una versión escrita. Cópiela aquí o use la opción de captura de pantalla.",
    callerIdFaked:
      "El identificador de llamadas se puede falsificar. Ver en la pantalla el número real de un banco o del gobierno no prueba nada.",
    callHangUp: "Cuelgue y llame al número que está al reverso de su tarjeta o en el sitio web oficial de la agencia.",
    callLinesHeading: "Sobre las llamadas",
    sourceCall: "Llamada (su propio relato, de memoria)",
    errorCallEmpty: "Llene al menos una casilla sobre la llamada.",
    recapHeader: "Mi propio relato de una llamada, escrito de memoria (no es una grabación).",
    recapWho: "Quién dijeron que eran",
    recapWant: "Qué querían que hiciera",
    recapHow: "Cómo querían el dinero o la información",
    recapPressure: "Presión durante la llamada",
    recapNumber: "Número que apareció en mi teléfono",
    recapOther: "Otras cosas que dijeron",
    micStart: "Hablar",
    micStop: "Dejar de escuchar",
    micListening: "Escuchando…",
    micPrivacy:
      "Su navegador convierte la voz en texto. En Chrome pasa por Google y en Safari por Apple. Hoo nunca recibe su voz, solo el texto.",
    micHow: "Cómo funciona la voz",
    micError: "El micrófono no funcionó aquí. Puede escribir, o usar el micrófono del teclado.",
    callIphoneRecording:
      "Si su iPhone grabó la llamada (lo anuncia a todos en la llamada), copie la transcripción desde Notas y péguela aquí.",
    listenButton: "Escuchar una llamada (con otro dispositivo)",
    listenWhat:
      "Ponga la llamada en altavoz y deje esta página abierta en otro teléfono, tableta o computadora al lado. Escribe lo que oye y le avisa en cuanto aparece una señal de peligro.",
    listenConsentIntro: "Primero, lea esta frase en voz alta para que todos en la llamada la oigan:",
    listenConsentLine: "Estoy usando una aplicación que escribe esta llamada.",
    listenConsentButton: "Ya lo dije. Empezar a escuchar.",
    listenListening: "Escuchando la llamada…",
    listenPaused: "No está escuchando.",
    listenStopCheck: "Parar y revisar esta llamada",
    listenBack: "Volver a las preguntas",
    listenNothingYet: "Todavía no hay nada escrito. Asegúrese de que la llamada esté en altavoz y cerca de este dispositivo.",
    listenTranscriptLabel: "Lo que se dijo",
    listenPrivacy:
      "No se guarda ni se sube ningún audio. Las palabras escritas se quedan en esta página hasta que toque Revisar y se borran al salir. Su navegador convierte la voz en texto (Chrome por Google, Safari por Apple); Hoo solo recibe el texto.",
    listenError: "El micrófono no está disponible. Permita el micrófono para esta página o use las preguntas.",
    callLiveCaptions:
      "Puede que su teléfono ya convierta las llamadas en texto: Subtítulos en vivo o transcripciones de grabación en iPhone, Subtítulos instantáneos en Android. Cópielo o haga una captura y tráigalo aquí.",
    sourceLiveCall: "Llamada (escrita en vivo por su navegador)",
    actGovernment:
      "Comuníquese usted mismo con la agencia, al número de su tarjeta o carta, o al de su sitio web oficial .gov.",
    actBank: "Llame a su banco al número que está al reverso de su tarjeta.",
    actTechPopups: "No llame a números que aparecen en ventanas emergentes o mensajes. Cierre la ventana.",
    actTechShutdown: "Si alguien tiene acceso remoto a su computadora, apáguela ahora.",
    actStopSending: "Deje de pagar y de responder, aunque le digan que es el último pago.",
    actTalkTrusted: "Hable con alguien de su confianza antes de hacer cualquier otra cosa.",
    actNoMoneyStrangers: "No envíe dinero a alguien que solo conoce por internet o por mensajes.",
    actContactTrusted: "Comuníquese usted mismo con la empresa, a un número en el que ya confía.",
    errorHeic:
      "Esa es una foto de la cámara del iPhone (HEIC), que no podemos leer. Mejor haga una captura de pantalla del mensaje (botón lateral y subir volumen a la vez); las capturas son PNG.",
    errorRateLimited: "Hay demasiadas revisiones en este momento. Inténtelo de nuevo en unos minutos.",
    errorScreenshotsPaused: "Las capturas de pantalla están en pausa. Pegue el texto del mensaje.",
    installHint:
      "Tenga Hoo a un toque: en el menú del navegador elija \u201cAgregar a pantalla de inicio\u201d (iPhone: botón Compartir) o \u201cInstalar aplicación\u201d.",
    recapLiveHeader:
      "Transcripción en vivo de una llamada, escrita por el navegador en un segundo dispositivo (reconocimiento de voz, puede tener errores).",
    live_gift_card: "Pare. Mencionaron tarjetas de regalo. Ninguna empresa ni agencia real pide pagos con tarjetas de regalo. Cuelgue.",
    live_crypto_atm_qr: "Pare. Quieren que ponga dinero en un cajero de Bitcoin o cripto. Ninguna agencia real pide eso. Cuelgue.",
    live_wire_transfer: "Pare. Quieren una transferencia bancaria. El dinero enviado así es muy difícil de recuperar. Cuelgue.",
    live_withdrawal_fee: "Pare. Pagar una tarifa para sacar su propio dinero es una estafa clásica. Cuelgue.",
    live_safe_account: "Pare. Ningún banco real le pide mover su dinero a otra cuenta para protegerlo. Cuelgue.",
    live_remote_access_app: "Pare. No instale nada ni les deje entrar a su computadora o teléfono. Cuelgue.",
    live_code_request: "Pare. Nunca lea en voz alta un código enviado a su teléfono; así entran a su cuenta. Cuelgue.",
    live_dont_tell_others: "Cuidado: que le pidan guardar el secreto es una señal de alerta.",
    live_tight_deadline: "Cuidado: la presión para actuar en minutos u horas es una señal de alerta.",
    liveModelNote: "Posible {name}: {quotes}",
    liveModelNoteNoQuote: "Posible {name} (lectura de la IA de la llamada)",
    liveModelOther: "señales de estafa",
    liveAiStatus: "La IA leyó la llamada hace {ago} s · respondió en {sec} s por {model} vía Fireworks Nexus",
    nextStepsHeading: "Antes de responder o pagar",
    nextStepsCall:
      "Llame usted mismo a la empresa o agencia, al número que aparece en su tarjeta, factura o sitio web oficial.",
    nextStepsHelp: "Ayuda gratuita: línea de ayuda de AARP Fraud Watch Network 877-908-3360",
    askFamily: "Preguntar a mi familia",
    askFamilyCopied: "Resumen copiado. Péguelo en un mensaje a alguien de confianza.",
    askFamilyText:
      "Recibí un mensaje y lo revisé con Hoo. Resultado: {result}. Señales de alerta: {reasons}. ¿Me puedes llamar? {link}",
    askFamilyTextNoReasons:
      "Recibí un mensaje y lo revisé con Hoo. Resultado: {result}. ¿Me puedes llamar? {link}",
    askFamilyIncludeMessage: "Incluir el mensaje original",
    askFamilyMessageLabel: "El mensaje que recibí:",
    askFamilyOrSend: "O envíe el resumen:",
    askFamilyByText: "por mensaje de texto",
    askFamilyByWhatsapp: "por WhatsApp",
    onlyUsTitle: "Pregunte algo que solo la persona real sabría",
    onlyUsTitleOfficial: "Verifica en su web o número oficial",
    onlyUsFamilyBody:
      "Dice ser un familiar o un amigo. Pregúntele algo que solo ustedes dos sepan y que no esté en internet. Por ejemplo: «¿Qué comimos la última vez que nos vimos?». No diga su nombre primero; deje que lo diga la otra persona.",
    onlyUsFamilyYes: "Respondió",
    onlyUsFamilyNo: "No supo responder o cambió de tema",
    onlyUsOfficialBody:
      "Diga: «Lo llamo de vuelta al número que aparece en mi tarjeta» (o en la factura, la carta o el sitio web oficial). Un banco, una agencia o una empresa de verdad dicen que sí. Un estafador insiste en que no cuelgue.",
    onlyUsOfficialYes: "Aceptó",
    onlyUsOfficialNo: "Se puso a la defensiva",
    onlyUsSmall: "La IA puede imitar una voz, pero no puede imitar lo que solo ustedes dos saben.",
    onlyUsSmallOfficial: "Los estafadores pueden copiar un nombre o un número. Usa el número o la web oficial.",
    onlyUsFailedBanner: "Cuelgue. Llame de vuelta al número que ya tiene.",
    onlyUsGoodNote: "Bien. Aun así, no envíe dinero ni códigos hasta haber llamado de vuelta a un número de confianza.",
    onlyUsDodge: "Parece que no respondió su pregunta",
    onlyUsTheySaid: "Dijeron:",
    noFlags: "No se encontraron señales de alerta en el texto del mensaje.",
    statusFlag: "Alerta",
    statusOk: "Verificado",
    statusUnknown: "No se pudo verificar",
  },
};

export const DICTS: Record<Lang, Dict> = { en: EN, zh: ZH, es: ES };

export function getDict(lang: Lang): Dict {
  return DICTS[lang] ?? EN;
}

export function verdictText(lang: Lang, level: VerdictLevel): VerdictText {
  return getDict(lang).verdict[level];
}

export function reasonText(lang: Lang, rule: VerdictRule): string {
  return getDict(lang).reasons[rule];
}

export function actionsFor(lang: Lang, level: VerdictLevel): string[] {
  return getDict(lang).actions[level];
}
