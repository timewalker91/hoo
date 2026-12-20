import type { EvidenceResult } from "./types.ts";

/**
 * Deterministic detectors on the raw text. They do not depend on the model, so
 * a manipulated or failed model reading can't hide these red flags.
 *
 * Each hit returns the exact matched substring from the input (so it is a
 * verified quote) and the rule name as the source.
 *
 * Negation guard: legitimate notices say things like "We will NEVER ask for
 * your PIN" or "We never ask for payment by gift card". A match is ignored
 * only when a negation governs an asking/accepting verb in the SAME sentence
 * before the match — not merely because "don't" or "never" appears nearby.
 * ("Don't worry, just buy the gift cards" and "Don't tell your bank. Go to
 * the Bitcoin ATM" must still flag.)
 */

// --- Negation guard, in English, Chinese and Spanish -----------------------

const NEGATED_ASK_RE =
  /\b(never|will not|won'?t|do not|don'?t|would never)\s+(?:\w+\s+){0,3}(ask|asks|request|requests|require|requires|accept|accepts|contact|call|text|email|send)\b/i;
/** "我们不会索要…", "切勿/请勿/不要 … 提供/告诉", "绝不会要求…" */
const NEGATED_ASK_ZH_RE =
  /(不会|绝不|从不|决不|切勿|请勿|不要|勿|不得|从来不)[^。！？!?\n]{0,12}(要求|索要|索取|询问|提供|告诉|透露|泄露|发送|转账|汇款|购买|接受|联系)/;
/** "nunca le pediremos…", "no solicitamos…", "jamás …" */
const NEGATED_ASK_ES_RE =
  /(?:^|[^a-záéíóúñ])(nunca|jam[aá]s|no)\s+(?:[a-záéíóúñ]+\s+){0,3}(pedir\w*|pedimos|pide\w*|pediremos|solicit\w*|llam\w*|envi\w*|acept\w*|requier\w*|exig\w*)/i;

/** The text of the current sentence before `index` (stops at . ! ? 。！？). */
function sentenceBefore(text: string, index: number): string {
  const before = text.slice(Math.max(0, index - 120), index);
  let boundary = -1;
  for (const ch of [".", "!", "?", "。", "！", "？", "\n"]) {
    boundary = Math.max(boundary, before.lastIndexOf(ch));
  }
  return before.slice(boundary + 1);
}

function negatedNear(text: string, index: number): boolean {
  const s = sentenceBefore(text, index);
  // English also catches a negation that sits right before the matched verb
  // itself: "don't send money", "never pay the fee" (the match starts at the verb).
  if (NEGATED_ASK_RE.test(s) || NEGATED_ASK_RE.test(s + text.slice(index, index + 20))) return true;
  return NEGATED_ASK_ES_RE.test(s) || NEGATED_ASK_ZH_RE.test(s);
}

/**
 * True when the time limit is a code's validity, not pressure:
 * "expires in 10 minutes", "vence en 10 minutos", "5分钟内有效", "有效期10分钟".
 */
function expiresNear(text: string, index: number): boolean {
  const before = text.slice(Math.max(0, index - 40), index);
  if (/\bexpir\w*\s*$/i.test(before)) return true;
  if (/(?:expira|vence|caduca)\w*\s*$/i.test(before)) return true;
  if (/有效期\s*(?:为|是)?\s*$/.test(before)) return true;
  const after = text.slice(index, index + 20);
  return /^[^。！？\n]{0,12}有效/.test(after);
}

type Detector = {
  /** Rule name, also used as the evidence source. */
  rule: string;
  pattern: RegExp; // must have the g flag
  why: string;
  exempt?: (text: string, index: number) => boolean;
};

/** One rule, several languages: join the alternatives into one global regex. */
function anyOf(...parts: RegExp[]): RegExp {
  return new RegExp(parts.map((p) => `(?:${p.source})`).join("|"), "gi");
}

// Chinese and Spanish alternatives sit next to the English ones under the
// same rule names, so the verdict rules don't change. Chinese has no word
// boundaries, so those alternatives don't use \b.
export const DETECTORS: Detector[] = [
  {
    rule: "gift_card",
    pattern: anyOf(
      /\bgift\s*cards?\b/,
      /礼品卡|购物卡|充值卡|游戏点卡|苹果卡|iTunes\s*卡|谷歌卡|亚马逊卡|Steam\s*卡/,
      /\btarjetas?\s+de\s+regalo\b/,
    ),
    why: "Gift cards are a favorite scam payment — once codes are shared, the money is gone.",
    exempt: negatedNear,
  },
  {
    rule: "crypto_atm_qr",
    pattern: anyOf(
      /\b(?:bitcoin|btc|crypto|coin)\s*(?:atm|machine|kiosk)s?\b|\bqr\s*code\b[^.!?]{0,40}\b(?:deposit|atm|wallet|payment)\b|\b(?:scan|deposit)\b[^.!?]{0,40}\bqr\s*code\b/,
      /(?:比特币|加密货币|虚拟货币|数字货币|BTC)\s*(?:ATM|取款机|提款机|自动柜员机|机器|机)|扫(?:描)?[^。！？]{0,10}二维码[^。！？]{0,15}(?:付款|转账|充值|存|交)/,
      /\bcajeros?\s+(?:autom[aá]ticos?\s+)?(?:de\s+)?(?:bitcoin|btc|cripto\w*)|\bm[aá]quinas?\s+(?:de\s+)?(?:bitcoin|cripto\w*)/,
    ),
    why: "Bitcoin/crypto ATM or QR-code deposits send cash to a scammer and it can't be reversed.",
    exempt: negatedNear,
  },
  {
    rule: "wire_transfer",
    pattern: anyOf(
      /\bwire\s+(?:transfer|money|funds|it|fee)\b|\bsend\b[^.!?]{0,30}\bby\s+wire\b/,
      /电汇|西联汇款|速汇金|(?:汇款|转账|汇)到[^。！？]{0,12}(?:账户|账号|卡)/,
      /\btransferencia\s+(?:bancaria|electr[oó]nica|internacional)|\bgiro\s+(?:bancario|telegr[aá]fico)|\bwestern\s+union\b|\bmoneygram\b/,
    ),
    why: "Wire transfers are hard to reverse and a common way scammers take money.",
    exempt: negatedNear,
  },
  {
    rule: "withdrawal_fee",
    pattern: anyOf(
      /\b(?:withdraw(?:al)?|payout|cash\s*out)\b[^.!?]{0,80}?\b(?:fee|tax|deposit)\b|\b(?:fee|tax|deposit)\b[^.!?]{0,80}?\b(?:withdraw(?:al)?|payout|cash\s*out)\b/,
      /(?:提现|提款|出金|解冻)[^。！？]{0,30}?(?:手续费|保证金|税|费用|押金)|(?:手续费|保证金|税|押金)[^。！？]{0,30}?(?:提现|提款|出金|解冻)/,
      /\b(?:retiro|retirar|sacar)\b[^.!?]{0,80}?\b(?:comisi[oó]n|tarifa|impuesto|dep[oó]sito)|\b(?:comisi[oó]n|tarifa|impuesto)\b[^.!?]{0,80}?\b(?:retiro|retirar|sacar)\b/,
    ),
    why: "A fee or tax demanded before you can withdraw is a classic fake-fee scam — real investments never charge you to get your own money.",
  },
  {
    rule: "remote_access_app",
    pattern: anyOf(
      /\b(?:anydesk|teamviewer|rustdesk|supremo|logmein|gotomypc|any\s+desk|team\s+viewer)\b|\bremote\s+(?:access|desktop|support|control)\b/,
      /远程控制|远程协助|远程操作|屏幕共享|共享屏幕|向日葵|ToDesk/,
      /\b(?:acceso|control|asistencia)\s+remot[oa]\b|\bcompartir\s+(?:la\s+|su\s+)?pantalla\b/,
    ),
    why: "Remote-access software lets someone else see and control your computer or bank account.",
  },
  {
    rule: "dont_tell_others",
    pattern: anyOf(
      /\b(?:don'?t|do\s+not|never|not(?:\s+to)?)\s+tell\s+(?:your\s+|the\s+|my\s+)?(?:bank|family|mom|mum|dad|anyone|anybody|wife|husband|children|kids|son|daughter|parents|police)\b/,
      /(?:不要|别|不能|不许|不准)(?:告诉|跟|和|对)[^。！？]{0,6}(?:家人|家里|子女|儿子|女儿|孩子|老伴|任何人|别人|银行|警察)|(?:要|必须|务必)保密/,
      /\bno\s+(?:le\s+)?(?:diga|cuente|comente)s?\s+(?:nada\s+)?a\s+(?:nadie|su\s+(?:familia|banco|esposa?|hij[oa]s?)|sus\s+hij[oa]s)|\bmant[eé]ng[ao](?:lo)?\s+en\s+secreto\b/,
    ),
    why: "Asking you to keep it secret from your bank or family is a way to stop someone catching the scam.",
  },
  {
    rule: "safe_account",
    pattern: anyOf(
      /\bsafe\s+account\b|\bmove\s+(?:your\s+)?(?:money|funds)\b[^.!?]{0,40}?\b(?:to|into)\b/,
      /安全账户|安全帐户|保护账户|监管账户|清查账户|(?:资金|钱|存款)[^。！？]{0,10}(?:转移|转到|转入|移到)/,
      /\bcuenta\s+(?:segura|protegida|de\s+seguridad)\b|\bmover\s+(?:su|el|sus)\s+(?:dinero|fondos|ahorros)\s+a\b/,
    ),
    why: "Banks never ask you to move money to a 'safe account' — that is a scammer's account.",
    exempt: negatedNear,
  },
  {
    rule: "code_request",
    pattern: anyOf(
      /\b(?:send|reply\s+with|text|read|give|provide|enter|confirm|tell)\b[^.!?]{0,50}?\b(?:one[- ]time\s+code|verification\s+code|code|pin|otp|passcode)\b/,
      /(?:发|告诉|提供|报|念|读|输入|转发|说出)[^。！？]{0,10}?(?:验证码|动态码|校验码|短信码|密码)|把[^。！？]{0,10}?(?:验证码|动态码|校验码|短信码|密码)[^。！？]{0,6}?(?:告诉|发|给|念|读|报|转发|说)/,
      /\b(?:env[ií]e\w*|d[eé]me|d[ií]game|comparta\w*|proporcione\w*|lea\w*|dicte\w*|confirme\w*)\b[^.!?]{0,40}?\b(?:c[oó]digo|clave|pin|contrase[nñ]a)/,
    ),
    why: "Nobody legitimate asks you to send or read back a one-time code — it gives them access to your account.",
    exempt: negatedNear,
  },
  {
    // Corroborating only (see verdict.ts): on its own this never raises the
    // verdict — "can you send me $20 for pizza" is not a scam. It turns the
    // model's verified red flags into "high risk" only together with them.
    // English also reads spelled-out amounts that speech recognition writes
    // ("wire two thousand dollars", "send five hundred dollars") and bail /
    // court costs / lawyer fees as money words.
    rule: "pay_or_login_ask",
    pattern: anyOf(
      /\b(?:pay|send|wire|settle|give|need|help\s+(?:me\s+)?with)\b[^.!?\n]{0,40}?(?:\$\s?\d[\d,]*(?:\.\d+)?|\b\d[\d,]*(?:\.\d+)?\s?(?:usd|usdt|dollars)\b|\b(?:(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|a\s+few|a)\s+)(?:hundred|thousand)\s+(?:dollars|bucks)\b|\b(?:fees?|tax(?:es)?|balance|money|funds|payment|toll|charges?|bail(?:\s+money)?|court\s+costs?|lawyer(?:'s)?\s+fees?|usdt|usdc|bitcoin|btc|ethereum|eth|crypto)\b)|\b(?:fee|charge|tax)\s+(?:is|are)\s+(?:required|due|needed)\b|\b(?:enter|confirm|verify|send|provide|update)\b[^.!?\n]{0,30}?\b(?:password|login|log-in|sign-in|card number|card details|ssn|social security number)\b/,
      /(?:支付|付款|缴纳|缴费|交纳|交钱|上交|转账|汇款|打款)[^。！？\n]{0,15}?(?:元|块|美元|费|款|税|保证金|罚款|罚金|押金|USDT)|(?:输入|提供|填写|确认|更新)[^。！？\n]{0,10}?(?:登录密码|密码|银行卡号|卡号|身份证号|社安号|社会安全号)/,
      /\b(?:pague|pagar|env[ií]e|enviar|deposite|depositar)\b[^.!?\n]{0,40}?(?:\$\s?\d|\b(?:d[oó]lares|tarifa|cargo|multa|impuesto|saldo|dinero|fianza|usdt|bitcoin)\b)|\b(?:ingrese|confirme|verifique|proporcione|actualice)\b[^.!?\n]{0,30}?(?:contrase[nñ]a|n[uú]mero\s+de\s+(?:la\s+|su\s+)?tarjeta|datos\s+de\s+(?:la\s+|su\s+)?tarjeta|seguro\s+social)/,
    ),
    why: "The message asks you to pay or send money, or to give login or card details.",
    exempt: negatedNear,
  },
  {
    // Corroborating only: a claim to be police, an embassy or immigration.
    // These never ask for money or codes by phone or text, so together with a
    // pay/login ask it means high risk (see verdict.ts). Courts and tax
    // offices are left out: they do send real payment reminders.
    rule: "authority_claim",
    pattern: anyOf(
      /\b(?:police|sheriff'?s?|u\.?s\.?\s+marshals?|embassy|consulate|immigration|fbi|federal\s+agent)\b/,
      /公安|警察|警方|派出所|刑警|大使馆|领事馆|总领馆|移民局|检察院|国际刑警/,
      /\b(?:polic[ií]a|embajada|consulado|inmigraci[oó]n|alguacil)\b/,
    ),
    why: "The message claims to come from the police, an embassy or immigration.",
  },
  {
    rule: "tight_deadline",
    pattern: anyOf(
      /\b(?:within|in)\s+\d+\s*(?:minutes?|mins?|hours?|hrs?)\b/,
      /(?:\d+|一|两|二|三|半)\s*(?:个)?\s*(?:分钟|小时)(?:之内|内)/,
      /\b(?:en|dentro\s+de)\s+(?:las\s+pr[oó]ximas\s+)?\d+\s*(?:minutos?|horas?)\b/,
    ),
    why: "A tight deadline is used to rush you into paying before you can check.",
    exempt: expiresNear,
  },
];

/** Run all pattern detectors on the raw text. Returns only hits (all status "flag"). */
export function detectPatterns(text: string): EvidenceResult[] {
  const results: EvidenceResult[] = [];
  const seen = new Set<string>();
  for (const detector of DETECTORS) {
    for (const match of text.matchAll(detector.pattern)) {
      const matched = match[0];
      const index = match.index ?? 0;
      if (detector.exempt?.(text, index)) continue;
      const key = `${detector.rule}:${matched.toLowerCase()}`;
      if (seen.has(key)) continue;
      seen.add(key);
      results.push({
        check: `pattern:${detector.rule}`,
        status: "flag",
        detail: `Matched "${matched}": ${detector.why}`,
        source: `Rule: ${detector.rule}`,
        ms: 0,
        matched,
      });
    }
  }
  return results;
}
