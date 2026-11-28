// 阶段 3C：地力疲劳（信息 / 是否生效 / 恢复），与 legacy fatigueInfo / fatigueActive / fatigueRecover 等价。
import type { GameState, FacilityState } from "./state";
import type { Config } from "./config";
import type { TileView } from "./tile";
import { talentEffect } from "./effects";

export interface FatigueInfo {
  res: string;
  threshold: number;
}

export function fatigueInfo(state: GameState, config: Config, tile: TileView | null, facility: FacilityState): FatigueInfo | null {
  if (!tile) return null;
  const tf = (config.map.terrainFacility as unknown as Record<string, { facility: string; res: string }>)[tile.type];
  if (!tf || tf.facility !== facility.key) return null;
  const mod = tile.modifiers && tile.modifiers[facility.key];
  const rich = !!(mod && mod.flat && (mod.flat[tf.res] || 0) > 0);
  const base = rich ? config.fatigue.richThreshold : config.fatigue.threshold;
  return { res: tf.res, threshold: base + talentEffect(state, "fatigueThreshold") };
}

export function fatigueActive(state: GameState, config: Config, tile: TileView | null, facility: FacilityState): boolean {
  const info = fatigueInfo(state, config, tile, facility);
  if (!info) return false;
  return facility.fatigueRes === info.res && (facility.fatigue || 0) >= info.threshold;
}

export function fatigueRecover(config: Config, facility: FacilityState): void {
  facility.fatigue = Math.max(0, (facility.fatigue || 0) - config.fatigue.recoverPerNight);
}
