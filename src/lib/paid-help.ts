import type { Lang } from "./i18n.ts";

/**
 * "Already paid or shared something?" — what to do by payment method.
 *
 * Source: FTC, "What To Do if You Were Scammed",
 * https://consumer.ftc.gov/articles/what-do-if-you-were-scammed
 * (page dated June 2026; read 2026-12-18). Paraphrased in plain words; no
 * steps, organizations or phone numbers added beyond what that page says.
 * Note: the FTC page covers passwords / account information but does not
 * mention one-time codes; the "password or code" group uses its account
 * steps (new password, two-factor authentication) because a shared code
 * gives the same access to the account.
 */
export const PAID_HELP_SOURCE_URL = "https://consumer.ftc.gov/articles/what-do-if-you-were-scammed";

export const PAID_METHODS = ["gift_card", "wire_bank", "crypto", "password_code", "remote"] as const;
export type PaidMethod = (typeof PAID_METHODS)[number];

export type PaidHelp = {
  heading: string;
  intro: string;
  methods: Record<PaidMethod, { label: string; steps: string[] }>;
  report: string;
  sourceLabel: string;
};

const EN: PaidHelp = {
  heading: "Already paid or shared something?",
  intro: "Act quickly. Find how you paid or what you shared:",
  methods: {
    gift_card: {
      label: "Gift card",
      steps: [
        "Call the company that issued the gift card right away, using the number on the back of the card.",
        "Tell them a scammer tricked you into giving them the card number and PIN, and ask for your money back.",
        "Keep the card and the receipt if you have it.",
      ],
    },
    wire_bank: {
      label: "Wire or bank transfer (Western Union, MoneyGram, Zelle)",
      steps: [
        "Wire transfer company (like Western Union or MoneyGram): report it to them right away, say a scammer tricked you into sending money, and ask for a refund.",
        "Zelle or a bank transfer: report it to your bank or credit union right away and ask them to reverse the payment and refund you.",
      ],
    },
    crypto: {
      label: "Cryptocurrency or a Bitcoin machine",
      steps: [
        "Contact the crypto exchange or the ATM company right away.",
        "Tell them it was a fraudulent transaction and ask them to reverse it and refund you.",
        "Crypto payments don't have the same legal protections as credit and debit cards, but some states have laws that might help.",
      ],
    },
    password_code: {
      label: "A password, login or code",
      steps: [
        "If you can still sign in: make a new, strong password for that account, and change it anywhere else you used the same one.",
        "Turn on two-factor authentication for the account.",
        "If you can't sign in anymore, use the company's account-recovery steps to get back in.",
      ],
    },
    remote: {
      label: "Access to your computer",
      steps: [
        "Update your security software (or install it, using recommendations from independent reviews, friends or family).",
        "Run a scan and delete anything it finds.",
        "Change your passwords and turn on two-factor authentication.",
      ],
    },
  },
  report: "Then report it to the FTC at ReportFraud.ftc.gov.",
  sourceLabel: "Source: FTC, “What To Do if You Were Scammed”",
};

const ZH: PaidHelp = {
  heading: "已经付了钱或给了信息？",
  intro: "请尽快处理。找到您付款或泄露信息的方式：",
  methods: {
    gift_card: {
      label: "礼品卡",
      steps: [
        "马上打电话给发行这张礼品卡的公司，用卡背面的号码。",
        "告诉他们您被骗子骗走了卡号和 PIN 码，请他们退款。",
        "保留这张卡，如果有收据也一并保留。",
      ],
    },
    wire_bank: {
      label: "电汇或银行转账（西联、速汇金、Zelle）",
      steps: [
        "电汇公司（如西联、速汇金）：马上向他们报告，说明您被骗子骗了汇款，并要求退款。",
        "Zelle 或银行转账：马上向您的银行或信用社报告，请他们撤回这笔付款并退款。",
      ],
    },
    crypto: {
      label: "加密货币或比特币机",
      steps: [
        "马上联系加密货币交易所或那台 ATM 的运营公司。",
        "告诉他们这是一笔欺诈交易，请他们撤回交易并退款。",
        "加密货币付款没有信用卡和借记卡那样的法律保护，但有些州的法律可能有帮助。",
      ],
    },
    password_code: {
      label: "密码、登录信息或验证码",
      steps: [
        "如果还能登录：给这个账户设一个新的强密码；其他地方用了同一个密码的，也要改掉。",
        "为这个账户开启双重验证。",
        "如果已经登录不了，按该公司的账户找回步骤重新登录。",
      ],
    },
    remote: {
      label: "让对方进了您的电脑",
      steps: [
        "更新您的安全软件（没有的话就安装一个，参考独立评测或亲友的推荐）。",
        "运行一次扫描，删除它发现的所有问题。",
        "修改密码，并开启双重验证。",
      ],
    },
  },
  report: "然后到 ReportFraud.ftc.gov 向美国联邦贸易委员会（FTC）举报。",
  sourceLabel: "来源：FTC《What To Do if You Were Scammed》",
};

const ES: PaidHelp = {
  heading: "¿Ya pagó o compartió algo?",
  intro: "Actúe rápido. Busque cómo pagó o qué compartió:",
  methods: {
    gift_card: {
      label: "Tarjeta de regalo",
      steps: [
        "Llame de inmediato a la empresa que emitió la tarjeta, al número que está al reverso.",
        "Dígales que un estafador lo engañó para que le diera el número y el PIN de la tarjeta, y pida que le devuelvan su dinero.",
        "Guarde la tarjeta y el recibo, si lo tiene.",
      ],
    },
    wire_bank: {
      label: "Giro o transferencia bancaria (Western Union, MoneyGram, Zelle)",
      steps: [
        "Empresa de giros (como Western Union o MoneyGram): repórtelo de inmediato, diga que un estafador lo engañó para enviar dinero y pida un reembolso.",
        "Zelle o transferencia bancaria: repórtelo de inmediato a su banco o cooperativa de crédito y pida que reviertan el pago y le devuelvan el dinero.",
      ],
    },
    crypto: {
      label: "Criptomonedas o un cajero de Bitcoin",
      steps: [
        "Comuníquese de inmediato con la plataforma de criptomonedas o con la empresa del cajero.",
        "Dígales que fue una transacción fraudulenta y pida que la reviertan y le devuelvan el dinero.",
        "Los pagos con criptomonedas no tienen las mismas protecciones legales que las tarjetas de crédito y débito, pero algunos estados tienen leyes que podrían ayudar.",
      ],
    },
    password_code: {
      label: "Una contraseña, datos de acceso o un código",
      steps: [
        "Si todavía puede entrar: cree una contraseña nueva y segura para esa cuenta, y cámbiela en cualquier otro lugar donde usó la misma.",
        "Active la verificación en dos pasos en esa cuenta.",
        "Si ya no puede entrar, siga los pasos de recuperación de cuenta de la empresa.",
      ],
    },
    remote: {
      label: "Acceso a su computadora",
      steps: [
        "Actualice su programa de seguridad (o instálelo, con recomendaciones de reseñas independientes, amigos o familiares).",
        "Haga un análisis y borre todo lo que encuentre.",
        "Cambie sus contraseñas y active la verificación en dos pasos.",
      ],
    },
  },
  report: "Después, repórtelo a la FTC en ReportFraud.ftc.gov.",
  sourceLabel: "Fuente: FTC, “What To Do if You Were Scammed”",
};

const ALL: Record<Lang, PaidHelp> = { en: EN, zh: ZH, es: ES };

export function paidHelp(lang: Lang): PaidHelp {
  return ALL[lang];
}
