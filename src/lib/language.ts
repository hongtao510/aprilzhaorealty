import type { Listing } from "./types";

export function isChinese(path: string) {
  return path === "/zh" || path.startsWith("/zh/");
}

export function englishPath(path: string) {
  return isChinese(path) ? path.slice(3) || "/" : path;
}

export function localPath(path: string, zh: boolean) {
  return zh ? (path === "/" ? "/zh" : "/zh" + path) : path;
}

export function translator(zh: boolean) {
  return (english: string, chinese: string) => zh ? chinese : english;
}

export function statusLabel(status: Listing["status"], zh: boolean) {
  return zh
    ? { active: "在售", contingent: "附条件签约", pending: "待过户", sold: "已成交" }[status]
    : status === "active" ? "For sale" : status;
}

export function roleLabel(role: Listing["represented"], zh: boolean) {
  if (!role) return "";
  return zh ? (role === "Buyer" ? "代理买方" : "代理卖方") : role + " represented";
}

const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function saleDate(date: string | undefined, zh: boolean) {
  if (!zh || !date) return date;
  // Some older records only have a month and year.
  const match = date.match(/^(\w+) (?:(\d+), )?(\d{4})$/);
  if (!match || !months.includes(match[1])) return date;
  return match[3] + "年" + (months.indexOf(match[1]) + 1) + "月" + (match[2] ? match[2] + "日" : "");
}
