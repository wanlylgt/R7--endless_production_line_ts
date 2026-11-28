// 地形改造：消耗建材把已探明地块改成另一种地形（科技 terraBasic / terraDeep 解锁）。
import type { Config } from "./config";
import type { GameState } from "./state";
import { getTile } from "./tile";
import { getRes, addRes, addLog, resName } from "./util";

interface TerraformRecipe {
  tech: string;
  coin: number;
  resources?: Record<string, number>;
}

function recipeOf(config: Config, type: string): TerraformRecipe | null {
  const tt = (config.tileTypes as unknown as Record<string, { terraform?: TerraformRecipe }>)[type];
  return tt && tt.terraform ? tt.terraform : null;
}

/** 该地形是否可被改造（有配方且不是海洋）。 */
export function terraformable(config: Config, type: string): boolean {
  return !!recipeOf(config, type);
}

export function terraformTechName(config: Config, type: string): string {
  const r = recipeOf(config, type);
  if (!r) return "";
  const techs = config.techs as readonly { id: string; name: string }[];
  const t = techs.find(x => x.id === r.tech);
  return t ? t.name : r.tech;
}

/** 目标地形的完整价格（金币 + 各资源数量）。 */
export function terraformPrice(config: Config, type: string): { coin: number; resources: Record<string, number> } | null {
  const r = recipeOf(config, type);
  if (!r) return null;
  return { coin: r.coin, resources: r.resources ? Object.assign({}, r.resources) : {} };
}

/** 静默校验：返回不能改造的原因，null 表示可以。 */
export function terraformError(state: GameState, config: Config, tileId: string, targetType: string): string | null {
  if (state.phase !== "day" || state.gameOver) return "只能在建设阶段改造地形。";
  const tile = getTile(state, tileId);
  if (!tile) return "地块不存在。";
  const recipe = recipeOf(config, targetType);
  if (!recipe) return "该地形不可改造。";
  if (tile.unlocked !== true) return "地块尚未解锁（🔒）。";
  if (tile.type === "ocean") return "海洋无法改造。";
  if (tile.facility) return tile.name + " 上有设施，先拆下或搬走再改造。";
  if (tile.type === targetType) {
    const name = (config.tileTypes as unknown as Record<string, { name: string }>)[targetType]?.name || targetType;
    return "已经是" + name + "了。";
  }
  const techName = terraformTechName(config, targetType);
  if ((state.unlockedTechs || []).indexOf(recipe.tech) < 0) return "需要科技「" + techName + "」。";
  const price = terraformPrice(config, targetType)!;
  if (state.coins < price.coin) return "金币不足（需 " + price.coin + "，现有 " + state.coins + "）。";
  const lacks = Object.keys(price.resources).filter(k => getRes(state, k) < price.resources[k]);
  if (lacks.length) {
    const txt = lacks.map(k => resName(config, k) + " " + price.resources[k] + "/" + getRes(state, k)).join("，");
    return "材料不足：" + txt;
  }
  return null;
}

export function canTerraform(state: GameState, config: Config, tileId: string, targetType: string): boolean {
  return terraformError(state, config, tileId, targetType) === null;
}

/** 执行改造：扣金币与材料、写入单格覆盖、清掉旧地形的地块加成。 */
export function terraformTile(state: GameState, config: Config, tileId: string, targetType: string): boolean {
  const err = terraformError(state, config, tileId, targetType);
  if (err) {
    addLog(state, config, err, "warn");
    return false;
  }
  const tile = getTile(state, tileId)!;
  const price = terraformPrice(config, targetType)!;
  const idx = tile.y * state.map.width + tile.x;
  addRes(state, "coin", -price.coin);
  Object.keys(price.resources).forEach(k => addRes(state, k, -price.resources[k]));
  if (!state.map.tileOverride) state.map.tileOverride = new Array<string | null>(state.map.width * state.map.height).fill(null);
  state.map.tileOverride[idx] = targetType;
  // 换了地形，旧地形的 ± 加成不再适用
  state.map.cellModifiers[idx] = {};
  const targetName = (config.tileTypes as unknown as Record<string, { name: string }>)[targetType]?.name || targetType;
  const fromName = (config.tileTypes as unknown as Record<string, { name: string }>)[tile.type]?.name || tile.type;
  addLog(state, config, "把 " + tile.name + " 的一块" + fromName + "改造成" + targetName + "，耗 " + price.coin + " 金币。", "info");
  return true;
}

/** 供 UI 列表：所有可改造目标（含当前是否可行、原因、价格）。 */
export function terraformOptions(state: GameState, config: Config, tileId: string): {
  type: string; name: string; coin: number; resources: Record<string, number>;
  tech: string; ok: boolean; reason: string | null;
}[] {
  const out: { type: string; name: string; coin: number; resources: Record<string, number>; tech: string; ok: boolean; reason: string | null }[] = [];
  Object.keys(config.tileTypes).forEach(type => {
    const recipe = recipeOf(config, type);
    if (!recipe) return;
    const price = terraformPrice(config, type)!;
    const name = (config.tileTypes as unknown as Record<string, { name: string }>)[type]?.name || type;
    const reason = terraformError(state, config, tileId, type);
    out.push({ type, name, coin: price.coin, resources: price.resources, tech: recipe.tech, ok: reason === null, reason });
  });
  return out;
}
