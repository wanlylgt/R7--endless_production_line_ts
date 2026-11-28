// 由 legacy CONFIG 自动抽离，数值零改动（阶段 1）。

// 类型定义见 ./types.ts；本文件只放数据。

export const resources = {
  "wood": {
    "name": "木材",
    "color": "#8b5a2b",
    "img": "r_wood"
  },
  "stone": {
    "name": "石头",
    "color": "#6b7280",
    "img": "r_stone"
  },
  "ironOre": {
    "name": "铁矿",
    "color": "#b45309",
    "img": "r_ironOre"
  },
  "coal": {
    "name": "煤",
    "color": "#374151",
    "img": "r_coal"
  },
  "grain": {
    "name": "粮食",
    "color": "#ca8a04",
    "img": "r_grain"
  },
  "fiber": {
    "name": "纤维",
    "color": "#84cc16",
    "img": "r_fiber"
  },
  "clay": {
    "name": "黏土",
    "color": "#a16207",
    "img": "r_clay"
  },
  "sand": {
    "name": "砂",
    "color": "#e7d5b0",
    "img": "r_sand"
  },
  "plank": {
    "name": "木板",
    "color": "#a16207",
    "img": "r_plank"
  },
  "brick": {
    "name": "砖",
    "color": "#c2410c",
    "img": "r_brick"
  },
  "cloth": {
    "name": "布料",
    "color": "#db2777",
    "img": "r_cloth"
  },
  "ironIngot": {
    "name": "铁锭",
    "color": "#64748b",
    "img": "r_ironIngot"
  },
  "steel": {
    "name": "钢锭",
    "color": "#94a3b8",
    "img": "r_steel"
  },
  "food": {
    "name": "食物",
    "color": "#dc2626",
    "img": "r_food"
  },
  "tool": {
    "name": "工具",
    "color": "#0891b2",
    "img": "r_tool"
  },
  "furniture": {
    "name": "家具",
    "color": "#7c3aed",
    "img": "r_furniture"
  },
  "machine": {
    "name": "机械",
    "color": "#0f766e",
    "img": "r_machine"
  },
  "gem": {
    "name": "宝石",
    "color": "#a855f7",
    "img": "r_gem"
  },
  "coin": {
    "name": "金币",
    "color": "#d97706",
    "img": "r_coin"
  }
} as const;

export const resCategories = {
  "raw": {
    "name": "原料",
    "res": [
      "wood",
      "stone",
      "ironOre",
      "coal",
      "grain",
      "fiber",
      "clay",
      "sand"
    ]
  },
  "processed": {
    "name": "加工品",
    "res": [
      "plank",
      "brick",
      "cloth",
      "ironIngot",
      "steel"
    ]
  },
  "goods": {
    "name": "商品",
    "res": [
      "food",
      "tool",
      "furniture",
      "machine"
    ]
  },
  "luxury": {
    "name": "奢侈品",
    "res": [
      "gem"
    ]
  }
} as const;
