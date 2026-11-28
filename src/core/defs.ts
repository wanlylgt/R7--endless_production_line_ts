// 阶段 3B/3C 共享的设施定义与读取，避免 facility ↔ monopoly 循环依赖。
import type { Config } from "./config";

export interface FacilityDef {
  name: string;
  mark?: string;
  color?: string;
  tileTypes?: readonly string[] | null;
  inputs?: Record<string, number>;
  outputs?: Record<string, number>;
  inputOptions?: readonly string[];
  inputCount?: number;
  outputsByOption?: Record<string, number>;
  sellGoods?: readonly string[];
  premium?: number;
  upkeep?: number;
  /** 联合体/托拉斯专属配方：key "1" = 2×2、key "2" = 3×3。命中时覆盖普通产出与自动投料。 */
  unionTiers?: Record<string, { outputs: Record<string, number>; inputs?: Record<string, number> }>;
  equipSlots?: number;
  unlockedBy?: string;
  desc?: string;
  upgrades?: readonly {
    name: string;
    outputs: Record<string, number>;
    cost: Record<string, number> | null;
    requiresTech?: string;
  }[];
}

export interface AttachmentDef {
  id: string;
  name: string;
  kind: string;
  target: readonly string[];
  effect: { flat?: Record<string, number>; allOutputs?: number; upkeep?: number };
}

export interface TileModifier {
  label?: string;
  flat?: Record<string, number>;
  mult?: number;
}

export function facilityDef(config: Config, key: string): FacilityDef | undefined {
  return (config.facilities as unknown as Record<string, FacilityDef>)[key];
}

export function attachmentList(config: Config): AttachmentDef[] {
  return config.attachments as unknown as AttachmentDef[];
}

export function facilityOutputs(def: FacilityDef, level: number): Record<string, number> {
  if (def.upgrades && def.upgrades.length) {
    const idx = Math.max(0, Math.min(level || 1, def.upgrades.length) - 1);
    const stage = def.upgrades[idx];
    if (stage && stage.outputs) return stage.outputs;
  }
  return def.outputs || {};
}
