import { createHash, randomBytes } from "node:crypto";
import { escapeHtml } from "./email-templates";
import type { Preferences } from "./alert-preferences";

export function issueToken() {
  return randomBytes(32).toString("hex");
}

export function tokenDigest(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export function emailLinkMessage(origin: string, token: string, preferences: Preferences | null, zh: boolean, dream = false) {
  const subscribe = !!preferences;
  const subject = dream ? (zh ? "保存您的理想房屋" : "Save your dream home") : subscribe
    ? (zh ? "确认您的房源订阅" : "Confirm your listing alerts")
    : (zh ? "登录 April Zhao 客户中心" : "Sign in to April Zhao Realty");
  const intro = dream ? (zh ? "确认后您将登录并保存理想房屋及提醒设置。" : "Review your home and alert settings before signing in to save them.") : subscribe
    ? (zh ? "确认后将登录并使用以下城市及本次选择的条件替换原有订阅设置：" : "Confirm to sign in and replace any existing city alerts with your new filters for:")
    : (zh ? "请使用以下链接登录客户中心。" : "Use this link to sign in to your portal.");
  const footer = zh ? "链接 30 分钟内有效，仅可使用一次。若非本人操作，请忽略此邮件。"
    : "This link expires in 30 minutes and works once. If you did not request it, ignore this email.";
  // Keep the one-time value out of request URLs and access logs.
  const url = new URL((zh ? "/zh" : "") + "/signup/confirm", origin);
  url.hash = token;
  const areas = preferences?.cities.join(", ") ?? "";
  const action = dream ? (zh ? "查看并保存" : "Review and save") : subscribe ? (zh ? "查看并确认订阅" : "Review and confirm alerts") : (zh ? "继续登录" : "Continue to sign in");
  return {
    subject,
    text: [subject, intro, areas, url.href, footer].join("\n\n"),
    html: `<div style="max-width:520px;margin:auto;padding:24px;font:16px/1.6 Arial;color:#193631">
      <p>April Zhao Realty</p><h1 style="font:30px Georgia">${subject}</h1>
      <p>${intro} <strong>${escapeHtml(areas)}</strong></p>
      <p><a style="display:inline-block;padding:12px 20px;background:#193631;color:white" href="${escapeHtml(url.href)}">${action}</a></p>
      <p style="color:#555;font-size:14px">${footer}</p></div>`,
  };
}
