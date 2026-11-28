// 由 legacy CONFIG 自动抽离，数值零改动（阶段 1）。

// 类型定义见 ./types.ts；本文件只放数据。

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
    "machine": 22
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
    "tool": 7,
    "furniture": 7,
    "machine": 13
  },
  "batch": 1
} as const;
