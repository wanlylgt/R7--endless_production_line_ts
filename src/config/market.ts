// 由 legacy CONFIG 自动抽离，数值零改动（阶段 1）。

// 类型定义见 ./types.ts；本文件只放数据。

// tool / machine 是深加工链的终点：卖给市场必须能覆盖上游投入，否则重工业只能靠订单活着。
// 工匠台 4 铁锭(20) → 2 工具(22)；机械厂 4 钢(32) + 2 工具(22) → 2 机械(52)，扣维护后仍小亏，
// 留一点缺口逼玩家走订单 / 科技项目，但不再是「越加工越亏」的负收益。
export const market = {
  "prices": {
    "wood": 2,
    "stone": 2,
    "ironOre": 3,
    "coal": 3,
    "grain": 2,
    "fiber": 2,
    "clay": 2,
    "sand": 2,
    "plank": 5,
    "brick": 5,
    "cloth": 6,
    "ironIngot": 8,
    "steel": 13,
    "food": 5,
    "tool": 12,
    "furniture": 11,
    "machine": 34
  },
  "sellPrices": {
    "wood": 1,
    "stone": 1,
    "ironOre": 2,
    "coal": 2,
    "grain": 1,
    "fiber": 1,
    "clay": 1,
    "sand": 1,
    "plank": 3,
    "brick": 3,
    "cloth": 4,
    "ironIngot": 5,
    "steel": 8,
    "food": 3,
    "tool": 11,
    "furniture": 7,
    "machine": 26
  },
  "batch": 1
} as const;
