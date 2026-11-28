// UI 格式化工具（纯字符串，不读写游戏状态）。
import type { Config } from "../core/config";
import { resName } from "../core/util";
import { assetUrl } from "../render/assets";
import { L, isEn } from "../i18n";

export function esc(value: unknown): string {
  return String(value === null || value === undefined ? "" : value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

const SEP = () => (isEn() ? ", " : "、");

function coinWord(): string {
  return isEn() ? "gold" : "金币";
}

export function fmtCost(config: Config, cost: Record<string, number> | null | undefined): string {
  if (!cost) return L("免费");
  const keys = Object.keys(cost);
  if (!keys.length) return L("免费");
  const parts: string[] = [];
  keys.forEach(k => {
    const n = cost[k];
    if (!n) return;
    parts.push(n + " " + (k === "coin" ? coinWord() : resName(config, k)));
  });
  return parts.length ? parts.join(SEP()) : L("免费");
}

export function fmtAmounts(config: Config, obj: Record<string, number> | null | undefined): string {
  if (!obj) return L("无");
  const keys = Object.keys(obj).filter(k => (obj[k] || 0) > 0);
  if (!keys.length) return L("无");
  return keys.map(k => obj[k] + " " + (k === "coin" ? coinWord() : resName(config, k))).join(" + ");
}

export function fmtDelta(config: Config, obj: Record<string, number> | null | undefined): string {
  if (!obj) return L("无");
  const keys = Object.keys(obj);
  const pos = keys.filter(k => obj[k] > 0);
  if (pos.length) return pos.map(k => "+" + obj[k] + " " + (k === "coin" ? coinWord() : resName(config, k))).join(SEP());
  const zero = keys.filter(k => obj[k] === 0);
  if (zero.length) return zero.map(k => "0 " + resName(config, k)).join(SEP());
  return L("无");
}

/** 资源图标（assets 里是 r_*.png；金币是 r_coin）。 */
export function resIcon(key: string): string {
  const url = assetUrl("r_" + (key === "coin" ? "coin" : key));
  if (!url) return "";
  return '<img class="ico" src="' + url + '" alt="" loading="lazy">';
}

export function tileImg(type: string, config: Config): string {
  const meta = (config.tileTypes as unknown as Record<string, { img?: string }>)[type];
  const url = meta && meta.img ? assetUrl(meta.img) : null;
  if (!url) return "";
  return '<img class="tile-thumb" src="' + url + '" alt="">';
}

export function money(n: number): string {
  return (n >= 0 ? "+" : "") + n;
}
