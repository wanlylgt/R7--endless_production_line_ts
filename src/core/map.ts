// 阶段 2：地图生成与输入槽基础函数（从 legacy 原样迁移，hydrate 依赖）。
// 这里不含结算逻辑，不碰 DOM。
import CONFIG from "../config/index";

export interface Region {
  id: string;
  name: string;
  type: string;
  cx: number;
  cy: number;
  exploreTech: string | null;
}

export interface MapData {
  width: number;
  height: number;
  cellSize: number;
  spawn: { x: number; y: number };
  regions: Region[];
  cellRegion: number[];
  cellModifiers: Record<string, { label: string; flat: Record<string, number> }>[];
  /** 地形改造后的单格地形覆盖（index → 地形 key，null 表示沿用区域地形）。 */
  tileOverride: (string | null)[];
  ringIds: string[];
}

export interface InputSlot {
  allowed: string[];
  resource: string | null;
}

export function exploreTechForRegion(type: string, cx: number, cy: number): string {
  const sp = CONFIG.map.spawn;
  const dx = cx - sp.x, dy = cy - sp.y;
  if (dx * dx + dy * dy > 18 * 18) return "exploreFar";
  if (type === "forest") return "exploreForest";
  if (type === "farmland" || type === "clayOre" || type === "sandOre") return "exploreFields";
  if (type === "stoneOre" || type === "ironOre" || type === "coalOre") return "exploreMines";
  return "exploreLocal";
}

export function makeCellModifiers(terrain: string): Record<string, { label: string; flat: Record<string, number> }> {
  const tf = (CONFIG.map.terrainFacility as Record<string, { facility: string; res: string; rich: string; poor: string }>)[terrain];
  if (!tf) return {};
  const r = Math.random() * 100;
  if (r < CONFIG.map.modifierRichPct) {
    const m: Record<string, { label: string; flat: Record<string, number> }> = {};
    m[tf.facility] = { label: tf.rich, flat: {} };
    m[tf.facility].flat[tf.res] = 1;
    return m;
  }
  if (r < CONFIG.map.modifierRichPct + CONFIG.map.modifierPoorPct) {
    const m: Record<string, { label: string; flat: Record<string, number> }> = {};
    m[tf.facility] = { label: tf.poor, flat: {} };
    m[tf.facility].flat[tf.res] = -1;
    return m;
  }
  return {};
}

export function generateMap(): MapData {
  const M = CONFIG.map;
  const W = M.width, H = M.height;
  const terrainKeys = Object.keys(M.terrainWeights);
  const totalW = terrainKeys.reduce((s, k) => s + (M.terrainWeights as Record<string, number>)[k], 0);
  function pickTerrain(): string {
    let r = Math.random() * totalW;
    for (let i = 0; i < terrainKeys.length; i++) {
      r -= (M.terrainWeights as Record<string, number>)[terrainKeys[i]];
      if (r < 0) return terrainKeys[i];
    }
    return terrainKeys[0];
  }
  function dist2(a: { x: number; y: number }, b: { x: number; y: number }) {
    const dx = a.x - b.x, dy = a.y - b.y;
    return dx * dx + dy * dy;
  }

  const oceanRings = M.oceanRings || 6;
  const lx0 = oceanRings, ly0 = oceanRings;
  const lx1 = W - oceanRings, ly1 = H - oceanRings;
  const OCEAN = M.regionCount;

  const seeds: { id: string; x: number; y: number; terrain: string }[] = [];
  const usedPos: Record<string, boolean> = {};
  for (let i = 0; i < M.regionCount; i++) {
    let x: number, y: number, key: string;
    do {
      x = lx0 + Math.floor(Math.random() * (lx1 - lx0));
      y = ly0 + Math.floor(Math.random() * (ly1 - ly0));
      key = x + "_" + y;
    } while (usedPos[key]);
    usedPos[key] = true;
    seeds.push({ id: "r" + i, x: x, y: y, terrain: pickTerrain() });
  }

  let spawnIdx = 0;
  for (let i = 1; i < seeds.length; i++) if (dist2(seeds[i], M.spawn) < dist2(seeds[spawnIdx], M.spawn)) spawnIdx = i;
  void spawnIdx; // 与 legacy 保持一致（legacy 中该变量未参与后续逻辑）

  const startTerrains: readonly string[] = M.startTerrains;
  const ringIds: string[] = [];
  seeds.map((s, i) => ({ s, i }))
    .sort((a, b) => dist2(a.s, M.spawn) - dist2(b.s, M.spawn))
    .slice(0, M.spawnRegions)
    .forEach((entry, k) => {
      entry.s.terrain = startTerrains[k % startTerrains.length];
      ringIds.push("r" + entry.i);
    });

  terrainKeys.forEach(tk => {
    if (!seeds.some(s => s.terrain === tk)) {
      let far = -1, fd = -1;
      for (let i = 0; i < seeds.length; i++) {
        const d = dist2(seeds[i], M.spawn);
        if (d > fd) { fd = d; far = i; }
      }
      if (far >= 0) seeds[far].terrain = tk;
    }
  });

  const cellRegion = new Array<number>(W * H);
  const cellModifiers = new Array<Record<string, { label: string; flat: Record<string, number> }>>(W * H);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const idx = y * W + x;
      if (x < lx0 || x >= lx1 || y < ly0 || y >= ly1) {
        cellRegion[idx] = OCEAN;
        cellModifiers[idx] = {};
        continue;
      }
      let best = 0, bd = Infinity;
      for (let i = 0; i < seeds.length; i++) {
        const d = dist2({ x, y }, seeds[i]);
        if (d < bd) { bd = d; best = i; }
      }
      cellRegion[idx] = best;
      cellModifiers[idx] = makeCellModifiers(seeds[best].terrain);
    }
  }

  const used: Record<string, number> = {};
  const namesMap = M.regionNames as Record<string, readonly string[]>;
  const regions: Region[] = seeds.map((s, i) => {
    const names = namesMap[s.terrain] || ["无名地"];
    // 去重计数挂在基础名上并递增（legacy 修复后的逻辑）。
    const base = names[i % names.length];
    const cnt = (used[base] || 0) + 1;
    used[base] = cnt;
    const name = cnt > 1 ? base + "·" + cnt : base;
    return { id: s.id, name: name, type: s.terrain, cx: s.x, cy: s.y, exploreTech: exploreTechForRegion(s.terrain, s.x, s.y) };
  });
  regions.push({ id: "ocean", name: "大洋", type: "ocean", cx: W / 2, cy: H / 2, exploreTech: null });

  return {
    width: W, height: H, cellSize: M.cellSize,
    spawn: { x: M.spawn.x, y: M.spawn.y },
    regions, cellRegion, cellModifiers, ringIds,
    tileOverride: new Array<string | null>(W * H).fill(null)
  };
}

export function makeInputSlots(key: string): InputSlot[] {
  const def = (CONFIG.facilities as unknown as Record<string, { inputOptions?: string[]; inputCount?: number; inputs?: Record<string, number> }>)[key];
  const slots: InputSlot[] = [];
  if (def.inputOptions) {
    const count = def.inputCount || 1;
    for (let i = 0; i < count; i++) slots.push({ allowed: def.inputOptions.slice(), resource: null });
    return slots;
  }
  Object.keys(def.inputs || {}).forEach(res => {
    const count = (def.inputs || {})[res];
    for (let i = 0; i < count; i++) slots.push({ allowed: [res], resource: null });
  });
  return slots;
}
