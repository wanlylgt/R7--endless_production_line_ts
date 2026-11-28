// 由 legacy CONFIG 自动抽离，数值零改动（阶段 1）。

// 类型定义见 ./types.ts；本文件只放数据。

export const decks = {
  "stone": {
    "name": "石器时代",
    "hands": [
      [
        "lumberyard",
        "quarry",
        "farm",
        "workbench"
      ],
      [
        "lumberyard",
        "hempField",
        "clayPit",
        "kitchen"
      ],
      [
        "sandPit",
        "farm",
        "workbench",
        "trade"
      ],
      [
        "hempField",
        "quarry",
        "lumberyard",
        "kitchen"
      ]
    ],
    "conditional": [
      {
        "tech": "unlockBrick",
        "eras": [
          "stone",
          "iron"
        ],
        "cards": [
          "kiln"
        ]
      },
      {
        "tech": "unlockCloth",
        "eras": [
          "stone",
          "iron"
        ],
        "cards": [
          "loom"
        ]
      },
      {
        "tech": "unlockFurniture",
        "eras": [
          "stone",
          "iron"
        ],
        "cards": [
          "furnitureShop"
        ]
      },
      {
        "tech": "unlockFurnace",
        "eras": [
          "stone"
        ],
        "cards": [
          "ironMine",
          "coalMine",
          "furnace"
        ]
      },
      {
        "tech": "unlockSteel",
        "eras": [
          "stone",
          "iron"
        ],
        "cards": [
          "steelFurnace"
        ]
      },
      {
        "tech": "unlockMachine",
        "eras": [
          "stone",
          "iron"
        ],
        "cards": [
          "machineShop"
        ]
      }
    ]
  },
  "iron": {
    "name": "铁器时代",
    "hands": [
      [
        "ironMine",
        "coalMine",
        "furnace",
        "workbench"
      ],
      [
        "furnace",
        "kitchen",
        "trade",
        "farm"
      ],
      [
        "ironMine",
        "coalMine",
        "furnace",
        "lumberyard"
      ],
      [
        "furnace",
        "trade",
        "workbench",
        "quarry"
      ]
    ],
    "conditional": [
      {
        "tech": "unlockBrick",
        "eras": [
          "stone",
          "iron"
        ],
        "cards": [
          "kiln"
        ]
      },
      {
        "tech": "unlockCloth",
        "eras": [
          "stone",
          "iron"
        ],
        "cards": [
          "loom"
        ]
      },
      {
        "tech": "unlockFurniture",
        "eras": [
          "stone",
          "iron"
        ],
        "cards": [
          "furnitureShop"
        ]
      },
      {
        "tech": "unlockSteel",
        "eras": [
          "stone",
          "iron"
        ],
        "cards": [
          "steelFurnace"
        ]
      },
      {
        "tech": "unlockArtisan",
        "eras": [
          "iron"
        ],
        "cards": [
          "artisan"
        ]
      },
      {
        "tech": "unlockMachine",
        "eras": [
          "stone",
          "iron"
        ],
        "cards": [
          "machineShop"
        ]
      }
    ]
  }
} as const;
