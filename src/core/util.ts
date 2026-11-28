// 阶段 3A：资源/日志纯辅助，与 legacy resName / getRes / addRes / addTo / fmtDelta / addLog 等价。
import type { GameState } from "./state";
import type { Config } from "./config";
import { isEn } from "../i18n";

const sep = (): string => (isEn() ? ", " : "、");
const none = (): string => (isEn() ? "None" : "无");

export function resName(config: Config, key: string): string {
  const meta = (config.resources as unknown as Record<string, { name?: string }>)[key];
  return meta && meta.name ? meta.name : key;
}

export function getRes(state: GameState, key: string): number {
  return key === "coin" ? state.coins : (state.resources[key] || 0);
}

export function addRes(state: GameState, key: string, amount: number): void {
  if (key === "coin") state.coins += amount;
  else state.resources[key] = (state.resources[key] || 0) + amount;
}

export function addTo(obj: Record<string, number>, key: string, amount: number): void {
  obj[key] = (obj[key] || 0) + amount;
}

export function fmtDelta(config: Config, obj: Record<string, number>): string {
  const keys = Object.keys(obj || {});
  const positives = keys.filter(k => obj[k] > 0);
  if (positives.length) {
    return positives.map(k => "+" + obj[k] + " " + resName(config, k)).join(sep());
  }
  const zeros = keys.filter(k => obj[k] === 0);
  if (zeros.length) return zeros.map(k => "0 " + resName(config, k)).join(sep());
  return none();
}

export function canAfford(state: GameState, cost: Record<string, number>): boolean {
  return Object.keys(cost || {}).every(k => getRes(state, k) >= cost[k]);
}

export function spendCost(state: GameState, cost: Record<string, number>): void {
  Object.keys(cost || {}).forEach(k => addRes(state, k, -cost[k]));
}

export function fmtAmounts(config: Config, obj: Record<string, number>): string {
  const entries = Object.keys(obj || {}).filter(k => (obj[k] || 0) > 0);
  if (!entries.length) return none();
  return entries.map(k => obj[k] + " " + resName(config, k)).join(" + ");
}

export function addLog(state: GameState, config: Config, text: string, type = "info"): void {
  state.logs.push({ day: state.day, text, type }); // 原文入库，渲染时按语言翻译（见 panels.renderLog）
  if (state.logs.length > config.logLimit) {
    state.logs.splice(0, state.logs.length - config.logLimit);
  }
}
