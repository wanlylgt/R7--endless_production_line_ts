// 阶段 1：配置类型定义。只描述结构，不含任何数值。
// 配置值用 as const 导出，类型推断已足够精确；此处提供对外暴露的语义类型。

export type ResourceKey =
  | "wood" | "stone" | "ironOre" | "coal" | "grain" | "fiber" | "clay" | "sand"
  | "plank" | "brick" | "cloth" | "ironIngot" | "steel"
  | "food" | "tool" | "furniture" | "machine" | "coin";

export type TerrainKey =
  | "forest" | "stoneOre" | "ironOre" | "coalOre" | "farmland"
  | "clayOre" | "sandOre" | "empty" | "ocean";

export type EraKey = "stone" | "iron";

export interface CostMap {
  coin?: number;
  [resource: string]: number | undefined;
}

export interface FacilityUpgrade {
  name: string;
  outputs: Record<string, number>;
  cost: CostMap | null;
  requiresTech?: string;
}

export interface FacilityDef {
  name: string;
  mark: string;
  color: string;
  tileTypes: TerrainKey[] | null;
  inputs?: Record<string, number>;
  outputs?: Record<string, number>;
  inputOptions?: string[];
  inputCount?: number;
  outputsByOption?: Record<string, number>;
  sellGoods?: string[];
  premium?: number;
  upkeep: number;
  equipSlots?: number;
  unlockedBy?: string;
  desc: string;
  upgrades?: FacilityUpgrade[];
}

export interface AttachmentDef {
  id: string;
  name: string;
  kind: "artifact" | "book";
  target: string[];
  effect: { flat?: Record<string, number>; allOutputs?: number };
}

export interface TechDef {
  id: string;
  name: string;
  desc: string;
  cost: CostMap;
  requires: string[];
  effects: Record<string, number | string[]>;
}

export interface OrderTemplate {
  id: string;
  name: string;
  res: string;
  need: Record<string, number>;
  reward: number;
  tier: number;
}

export interface ContractGoods {
  res: string;
  per: number;
  reward: number;
  prepaid: number;
}

export interface TalentNodeDef {
  id: string;
  name: string;
  icon: string;
  core?: boolean;
  effect: Record<string, number | Record<string, number>>;
  desc: string;
}

export interface AchievementDef {
  id: string;
  name: string;
  icon: string;
  desc: string;
  big: boolean;
}

export interface EventOption {
  label: string;
  require?: Record<string, number>;
  effect: {
    coins?: number;
    rep?: number;
    res?: Record<string, number>;
    droughtDays?: number;
    loseMaxStock?: number;
    random?: { pct: number; effect: EventOption["effect"] }[];
  };
}

export interface GameEvent {
  id: string;
  title: string;
  icon: string;
  kind: string;
  desc: string;
  options: EventOption[];
}
