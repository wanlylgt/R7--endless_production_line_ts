// 阶段 3A：科技 / 天赋全局效果取值，与 legacy techEffect / talentEffect 等价。
import type { GameState } from "./state";
import type { Config } from "./config";

export function talentEffect(state: GameState, key: string): number {
  const tb = state.talentBonus as unknown as Record<string, unknown>;
  const v = tb[key];
  return typeof v === "number" ? v : 0;
}

export function techEffect(state: GameState, config: Config, key: string): number {
  return (state.unlockedTechs || []).reduce((sum, id) => {
    const t = config.techs.find(x => x.id === id);
    if (!t) return sum;
    const effects = t.effects as unknown as Record<string, unknown>;
    const v = effects[key];
    return sum + (typeof v === "number" ? v : 0);
  }, 0);
}
