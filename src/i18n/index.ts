// 极简 i18n：只有中文 / 英文两套。界面文案用 L("中文原文") 取词，
// 配置里的名字（资源/地形/设施/科技/订单/成就）在渲染前用 localizeConfig() 克隆一份翻译。
// 词表查不到时原样返回中文，所以漏译不会崩，只会显示中文。
import { ZH_EN } from "./dict";

export type Lang = "zh" | "en";

let current: Lang = "zh";

export function getLang(): Lang {
  return current;
}

export function setLang(lang: Lang): void {
  current = lang === "en" ? "en" : "zh";
}

export function isEn(): boolean {
  return current === "en";
}

/** 取一条界面文案：英文模式下查词表，缺失则回落中文。 */
export function L(zh: string): string {
  if (current !== "en") return zh;
  return ZH_EN[zh] ?? zh;
}

/** 「第 N 回合」/「Turn N」 */
export function turnText(n: number): string {
  return current === "en" ? `Turn ${n}` : `第 ${n} 回合`;
}

/** 「第 N 天」/「Day N」 */
export function dayText(n: number): string {
  return current === "en" ? `Day ${n}` : `第 ${n} 天`;
}

/** 地名：支持「基础名·序号」后缀（同名区域会带 ·2 / ·3 去重标记）。 */
export function placeName(name: string): string {
  if (current !== "en" || !name) return name;
  const idx = name.lastIndexOf("·");
  if (idx > 0) {
    const base = name.slice(0, idx);
    const suffix = name.slice(idx);
    return (ZH_EN[base] ?? base) + suffix;
  }
  return ZH_EN[name] ?? name;
}

/** 顶栏用的加粗版本：中文「第 <b>N</b> 回合」，英文「Turn <b>N</b>」 */
export function turnHtml(n: number): string {
  return current === "en" ? `Turn <b>${n}</b>` : `第 <b>${n}</b> 回合`;
}

/** 顶栏日期加粗版 */
export function dayHtml(n: number): string {
  return current === "en" ? `Day <b>${n}</b>` : `第 <b>${n}</b> 天`;
}

/** 只有这些字段才翻译（名字/说明类），其余保持原文。 */
const NAME_KEYS = new Set(["name", "short", "title", "label", "desc", "mark", "eraNames"]);

function walk(value: unknown, key: string | undefined, force = false): unknown {
  if (typeof value === "string") {
    if (force || (key && NAME_KEYS.has(key))) return ZH_EN[value] ?? value;
    return value;
  }
  if (Array.isArray(value)) return value.map(v => walk(v, key, force));
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    Object.keys(value as Record<string, unknown>).forEach(k => {
      out[k] = walk((value as Record<string, unknown>)[k], k, force || k === "regionNames");
    });
    return out;
  }
  return value;
}

/**
 * 渲染用的配置：英文模式返回一份「名字已译」的深拷贝；中文模式直接返回原对象（零开销）。
 * 只用于渲染，不参与任何规则计算（数值、id 都不变）。
 */
export function localizeConfig<T>(config: T, lang: Lang = current): T {
  if (lang !== "en") return config;
  return walk(config, undefined) as T;
}
