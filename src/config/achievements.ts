// 由 legacy CONFIG 自动抽离，数值零改动（阶段 1）。

// 类型定义见 ./types.ts；本文件只放数据。

export const achievements = [
  {
    "id": "firstBuild",
    "name": "初露锋芒",
    "icon": "🔨",
    "desc": "建成第一座设施。",
    "big": false
  },
  {
    "id": "facilities10",
    "name": "初具规模",
    "icon": "🏘️",
    "desc": "同时运营 10 座设施。",
    "big": false
  },
  {
    "id": "ironAge",
    "name": "铁器时代",
    "icon": "⚔️",
    "desc": "研究「进入铁器时代」。",
    "big": false
  },
  {
    "id": "union4",
    "name": "强强联合",
    "icon": "🤝",
    "desc": "完成第一次 2×2 联合体合并。",
    "big": false
  },
  {
    "id": "union9",
    "name": "托拉斯帝国",
    "icon": "🏛️",
    "desc": "完成 3×3 托拉斯合并。",
    "big": true
  },
  {
    "id": "wonders4",
    "name": "四大奇观",
    "icon": "🏗️",
    "desc": "建成大粮仓、钢铁枢纽、中央交易所、远疆铁路。",
    "big": true
  },
  {
    "id": "coins200",
    "name": "小有积蓄",
    "icon": "💰",
    "desc": "持有金币达到 200。",
    "big": false
  },
  {
    "id": "coins500",
    "name": "富甲一方",
    "icon": "👑",
    "desc": "持有金币达到 500。",
    "big": true
  },
  {
    "id": "orders10",
    "name": "信誉商家",
    "icon": "📦",
    "desc": "累计完成 10 次订单交付。",
    "big": false
  },
  {
    "id": "orders50",
    "name": "业界翘楚",
    "icon": "🚚",
    "desc": "累计完成 50 次订单交付。",
    "big": true
  },
  {
    "id": "contract1",
    "name": "长约在手",
    "icon": "📜",
    "desc": "履行完一份长期供货协议。",
    "big": false
  },
  {
    "id": "rep30",
    "name": "名声远扬",
    "icon": "🌟",
    "desc": "声望达到 30。",
    "big": false
  },
  {
    "id": "farFrontier",
    "name": "远疆尽头的铁路",
    "icon": "🗺️",
    "desc": "研究「远疆开拓」。",
    "big": false
  },
  {
    "id": "maxed3",
    "name": "极致工艺",
    "icon": "⚙️",
    "desc": "拥有 3 座满级（最高阶段）设施。",
    "big": false
  },
  {
    "id": "debtFree60",
    "name": "自力更生",
    "icon": "🧾",
    "desc": "不贷款经营到第 60 回合且无债务。",
    "big": false
  },
  {
    "id": "day120",
    "name": "百年基业",
    "icon": "📆",
    "desc": "经营满 120 回合。",
    "big": false
  },
  {
    "id": "victory",
    "name": "大业功成",
    "icon": "🏆",
    "desc": "存活到第 360 回合，达成胜利结算。",
    "big": true
  }
] as const;
