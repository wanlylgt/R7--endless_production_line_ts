// 由 legacy CONFIG 自动抽离，数值零改动（阶段 1）。

// 类型定义见 ./types.ts；本文件只放数据。

export const tileTypes = {
  "forest": {
    "name": "森林",
    "color": "#22c55e",
    "img": "t_forest",
    "terraform": { "tech": "terraBasic", "coin": 5, "resources": { "wood": 6 } }
  },
  "stoneOre": {
    "name": "石矿",
    "color": "#9ca3af",
    "img": "t_stoneOre",
    "terraform": { "tech": "terraBasic", "coin": 10, "resources": { "stone": 5 } }
  },
  "ironOre": {
    "name": "铁矿脉",
    "color": "#f97316",
    "img": "t_ironOre",
    "terraform": { "tech": "terraDeep", "coin": 30, "resources": { "plank": 10, "ironIngot": 5 } }
  },
  "coalOre": {
    "name": "煤矿脉",
    "color": "#4b5563",
    "img": "t_coalOre",
    "terraform": { "tech": "terraDeep", "coin": 22, "resources": { "plank": 8, "ironIngot": 3 } }
  },
  "farmland": {
    "name": "农田",
    "color": "#eab308",
    "img": "t_farmland",
    "terraform": { "tech": "terraBasic", "coin": 6, "resources": { "wood": 3, "grain": 2 } }
  },
  "clayOre": {
    "name": "黏土矿",
    "color": "#b45309",
    "img": "t_clayOre",
    "terraform": { "tech": "terraDeep", "coin": 14, "resources": { "plank": 5, "brick": 2 } }
  },
  "sandOre": {
    "name": "沙地",
    "color": "#e7d5b0",
    "img": "t_sandOre",
    "terraform": { "tech": "terraDeep", "coin": 12, "resources": { "plank": 6 } }
  },
  "empty": {
    "name": "空地",
    "color": "#a78bfa",
    "img": "t_empty",
    "terraform": { "tech": "terraBasic", "coin": 4, "resources": { "wood": 2 } }
  },
  "ocean": {
    "name": "海洋",
    "color": "#155e75"
  }
} as const;

export const map = {
  "width": 62,
  "height": 49,
  "cellSize": 52,
  "regionCount": 64,
  "oceanRings": 5,
  "spawn": {
    "x": 31,
    "y": 24
  },
  "defaultZoom": 0.7,
  "spawnRegions": 10,
  "startTerrains": [
    "empty",
    "forest",
    "farmland",
    "stoneOre",
    "clayOre",
    "sandOre",
    "ironOre",
    "coalOre",
    "farmland",
    "forest"
  ],
  "unlockBaseCost": 6,
  "unlockCostStep": 3,
  "unlockCostStepSize": 6,
  "terrainWeights": {
    "forest": 13,
    "farmland": 14,
    "empty": 15,
    "stoneOre": 8,
    "ironOre": 6,
    "coalOre": 6,
    "clayOre": 6,
    "sandOre": 6
  },
  "regionNames": {
    "forest": [
      "苍翠林海",
      "北岭林场",
      "松涛谷",
      "青崖林地",
      "密林深处",
      "云杉岭",
      "墨松原",
      "鹿鸣林",
      "柏影坡",
      "樵歌谷"
    ],
    "farmland": [
      "沃野平原",
      "东岸农田",
      "金穗川",
      "南坡田畴",
      "河谷粮仓",
      "阡陌原",
      "麦浪坡",
      "稻香圩",
      "桑麻坞",
      "丰禾甸"
    ],
    "empty": [
      "平川旷野",
      "新垦荒原",
      "风息草地",
      "向阳坡地",
      "河畔原野",
      "青草甸",
      "白露原",
      "云影台",
      "石径滩",
      "远汀洲"
    ],
    "stoneOre": [
      "灰岩坡",
      "石岭岗",
      "磊石丘",
      "白石崖",
      "采石峪",
      "岩砾滩",
      "断碑岭",
      "青石坞",
      "砾石川",
      "磐石岗"
    ],
    "ironOre": [
      "赤铁矿脉",
      "铁岭矿场",
      "赤崖矿区",
      "磁石山",
      "赭石岗",
      "铁砂湾",
      "赤锈坡",
      "玄铁谷",
      "矿灯岭",
      "朱崖坞"
    ],
    "coalOre": [
      "黑煤田",
      "乌金沟",
      "墨炭峪",
      "煤窑岭",
      "黑岗炭场",
      "炭影坡",
      "玄石坳",
      "焦土岗",
      "墨脉川",
      "乌薪谷"
    ],
    "clayOre": [
      "黏土坑",
      "黄泥湾",
      "陶土坡",
      "红黏岭",
      "胶泥滩",
      "窑前坞",
      "赤土台",
      "抟泥川",
      "陶砂洲",
      "赭泥坡"
    ],
    "sandOre": [
      "河滩沙地",
      "白沙洲",
      "细沙湾",
      "流沙坡",
      "金沙滩",
      "银砾汀",
      "沙嘴屿",
      "漱石滩",
      "明沙川",
      "风砂岗"
    ]
  },
  "terrainFacility": {
    "forest": {
      "facility": "lumberyard",
      "res": "wood",
      "rich": "林木茂盛",
      "poor": "林木稀疏"
    },
    "farmland": {
      "facility": "farm",
      "res": "grain",
      "rich": "沃土良田",
      "poor": "地力贫瘠"
    },
    "stoneOre": {
      "facility": "quarry",
      "res": "stone",
      "rich": "高纯度灰岩",
      "poor": "岩层贫瘠"
    },
    "ironOre": {
      "facility": "ironMine",
      "res": "ironOre",
      "rich": "富铁矿层",
      "poor": "矿脉贫瘠"
    },
    "coalOre": {
      "facility": "coalMine",
      "res": "coal",
      "rich": "厚煤层",
      "poor": "煤层贫瘠"
    },
    "clayOre": {
      "facility": "clayPit",
      "res": "clay",
      "rich": "富黏土层",
      "poor": "土质贫瘠"
    },
    "sandOre": {
      "facility": "sandPit",
      "res": "sand",
      "rich": "洁净河砂",
      "poor": "含泥砂"
    }
  },
  "modifierRichPct": 6,
  "modifierPoorPct": 4
} as const;
