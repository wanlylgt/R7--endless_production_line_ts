// 阶段 3A：地块访问（cellId / getTile），与 legacy makeTileView / regionAt 等价，只读不写。
import type { GameState, FacilityState } from "./state";

export interface TileView {
  id: string;
  x: number;
  y: number;
  type: string;
  region: string;
  name: string;
  unlocked: boolean;
  modifiers: Record<string, { label: string; flat: Record<string, number> }>;
  facility: FacilityState | null;
}

export function cellId(x: number, y: number): string {
  return "c" + x + "_" + y;
}

export function getTile(state: GameState, id: string): TileView | null {
  const m = /^c(\d+)_(\d+)$/.exec(id);
  if (!m) return null;
  const x = Number(m[1]);
  const y = Number(m[2]);
  const W = state.map.width;
  const H = state.map.height;
  if (x < 0 || y < 0 || x >= W || y >= H) return null;
  const idx = y * W + x;
  const region = state.map.regions[state.map.cellRegion[idx]];
  // 地形改造写入的单格覆盖优先；没有覆盖时沿用区域地形。
  const override = state.map.tileOverride ? state.map.tileOverride[idx] : null;
  return {
    id,
    x,
    y,
    type: override || region.type,
    region: region.id,
    name: region.name,
    unlocked: state.unlockedRegions.indexOf(region.id) >= 0,
    modifiers: (state.map.cellModifiers && state.map.cellModifiers[idx]) || {},
    facility: state.facilities[id] || null
  };
}

export interface FacilityTile extends TileView {
  facility: FacilityState;
}

/** 已建设施的格子列表（按存档中的顺序）。 */
export function facilityTiles(state: GameState): FacilityTile[] {
  const out: FacilityTile[] = [];
  Object.keys(state.facilities).forEach(id => {
    const t = getTile(state, id);
    if (t && t.facility) out.push(t as FacilityTile);
  });
  return out;
}
