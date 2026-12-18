import { describe, expect, it } from "vitest";
import { detectPatterns } from "../src/lib/evidence/patterns.ts";
import { decide } from "../src/lib/verdict.ts";
import { scanTranscript } from "../src/lib/live-listen.ts";

// All examples are written for these tests (fictional), not taken from any held-out set.
const rules = (t: string) => detectPatterns(t).map((h) => h.check.replace("pattern:", ""));
const none = { scam_type: "none" as const, stage: null, red_flags: [] };
const verdictOf = (t: string) => decide(none, detectPatterns(t)).level;

describe("Chinese patterns", () => {
  it.each([
    ["gift_card", "请马上去超市买5张苹果礼品卡，把卡号拍照发给我。"],
    ["crypto_atm_qr", "把现金存进加油站旁边的比特币ATM就可以了。"],
    ["crypto_atm_qr", "请扫描这个二维码付款。"],
    ["wire_transfer", "今天之内必须电汇到指定账户。"],
    ["wire_transfer", "把钱汇款到这个账户上。"],
    ["withdrawal_fee", "您的账户要提现，需要先交20%的手续费。"],
    ["safe_account", "为了保护您的资金，请转到我们的安全账户。"],
    ["remote_access_app", "请下载向日葵，开启远程控制，我们帮您操作。"],
    ["code_request", "请把手机收到的验证码告诉我。"],
    ["code_request", "请提供您收到的验证码。"],
    ["dont_tell_others", "这件事不要告诉家人，要保密。"],
    ["tight_deadline", "请在30分钟内处理，否则账户冻结。"],
    ["pay_or_login_ask", "请缴纳保证金5000元。"],
    ["authority_claim", "这里是上海市公安局。"],
  ])("%s: %s", (rule, text) => {
    expect(rules(text)).toContain(rule);
  });

  it("respects negation: real bank texts that say they never ask", () => {
    expect(rules("本行绝不会要求您提供验证码，请勿泄露给他人。")).not.toContain("code_request");
    expect(rules("我们从来不要求客户购买礼品卡。")).not.toContain("gift_card");
    expect(rules("切勿向任何人转账到所谓的安全账户。")).not.toContain("safe_account");
  });

  it("does not exempt 'don't worry, just buy …' (negation must govern an ask verb)", () => {
    expect(rules("别担心，去买礼品卡就行。")).toContain("gift_card");
  });

  it("treats a code's validity as validity, not a deadline", () => {
    expect(rules("您的验证码是482913，5分钟内有效。")).not.toContain("tight_deadline");
    expect(rules("验证码有效期10分钟内")).not.toContain("tight_deadline");
  });

  it("an ordinary Chinese bank notice raises nothing", () => {
    expect(verdictOf("【示例银行】您尾号4421的账户于12月18日入账工资8,200.00元。")).toBe("no_signs");
  });
});

describe("Spanish patterns", () => {
  it.each([
    ["gift_card", "Compre tarjetas de regalo de Google y envíeme los números."],
    ["crypto_atm_qr", "Deposite el efectivo en un cajero de bitcoin hoy."],
    ["wire_transfer", "Haga una transferencia bancaria a esta cuenta."],
    ["withdrawal_fee", "Para hacer el retiro debe pagar una comisión del 15%."],
    ["safe_account", "Le vamos a pasar su dinero a una cuenta segura."],
    ["remote_access_app", "Necesito acceso remoto a su computadora."],
    ["code_request", "Por favor, dígame el código que le llegó por mensaje."],
    ["dont_tell_others", "No le diga a nadie, manténgalo en secreto."],
    ["tight_deadline", "Tiene que pagar en 2 horas."],
    ["pay_or_login_ask", "Pague la multa de $500 hoy."],
    ["authority_claim", "Le habla la policía."],
  ])("%s: %s", (rule, text) => {
    expect(rules(text)).toContain(rule);
  });

  it("respects negation", () => {
    expect(rules("Nunca le pediremos su código ni su contraseña.")).not.toContain("code_request");
    expect(rules("No aceptamos tarjetas de regalo como pago.")).not.toContain("gift_card");
  });

  it("a code's validity is not a deadline", () => {
    expect(rules("Su código vence en 10 minutos.")).not.toContain("tight_deadline");
  });
});

describe("police / embassy impersonation reaches high risk in code", () => {
  it.each([
    ["zh police + safe account", "这里是公安局，您涉嫌洗钱，请把存款转到安全账户配合调查。"],
    ["zh embassy + code", "我是中国驻美大使馆工作人员，请把短信验证码告诉我。"],
    ["zh consulate + fee", "这里是总领馆，您的护照有问题，需缴纳罚款3000元。"],
    ["zh police + bail", "我是警察，您的儿子被拘留了，请立即汇款到这个账户交保释金。"],
    ["es police + fine", "Le habla la policía: pague la multa de $900 hoy para evitar el arresto."],
    ["en sheriff + payment", "This is the sheriff's office. You missed jury duty; pay the $1,500 fine today."],
  ])("%s", (_name, text) => {
    expect(verdictOf(text)).toBe("high_risk");
  });

  it("an authority claim alone, or a pay ask alone, does not raise the verdict", () => {
    expect(verdictOf("我在派出所做笔录，一切都好，晚点给你打电话。")).toBe("no_signs");
    expect(verdictOf("Pay the electric bill of $82 by Friday.")).toBe("no_signs");
  });

  it("explains the rule when it fires", () => {
    const v = decide(none, detectPatterns("这里是公安局，请缴纳保证金5000元。"));
    expect(v.reasons[0].rule).toBe("authority_with_ask");
  });
});

describe("live warnings work in Chinese and Spanish too", () => {
  it("fires stop banners on zh/es call chunks", () => {
    expect(scanTranscript("请把验证码念给我听", new Set()).map((w) => w.rule)).toEqual(["code_request"]);
    expect(scanTranscript("vaya a un cajero de bitcoin", new Set()).map((w) => w.rule)).toEqual([
      "crypto_atm_qr",
    ]);
  });
});
