// 阶段 2：GameState 单一接口与初始状态。字段覆盖 legacy defaultState 的全部键。
import CONFIG from "../config/index";
import { generateMap, type MapData, type InputSlot } from "./map";

export interface FacilityState {
  key: string;
  card: { id: string; key: string; day: number };
  slots: InputSlot[];
  level: number;
  equipped: string[];
  equippedCards: string[];
  lastOutput: string | null;
  disabledOnDay: number | null;
  fatigue: number;
  fatigueRes: string | null;
  union: number;
}

export interface ContractState {
  res: string;
  per: number;
  reward: number;
  prepaid: number;
  deliveries: number;
  done: number;
  startDay: number;
  dueDay: number;
}

export interface TalentBonus {
  res: Record<string, number>;
  coin: number;
  unlockDiscount: number;
  freeRegions: number;
  fatigueThreshold: number;
  orderBonus: number;
  sellBonus: number;
  upkeepReduce: number;
  loanInterestReduce: number;
  contractBonus: number;
}

export interface OrderInstance {
  id: string;
  name: string;
  res: string;
  need: Record<string, number>;
  reward: number;
  baseReward: number;
  tier: number;
  instanceId: string;
  cycle: number;
  rush: boolean;
  blocked: boolean;
  deadline: number;
}

/** 一笔信用贷款：principal 是本金的**剩余值**（部分还款按比例缩减），day 是放款日。 */
export interface CreditLoan {
  principal: number;
  day: number;
  /** normal 普通信用贷（5%/回合、10 回合）/ mortgage 抵押贷（10%/回合、15 回合，仅黑暗时代）。 */
  kind?: "normal" | "mortgage";
}

export interface DayOrderEntry {
  name: string;
  status: string;
  reward: number;
  need: Record<string, number>;
}

export interface GameState {
  version: number;
  day: number;
  coins: number;
  era: string;
  resources: Record<string, number>;
  debt: number;
  unpaidDays: number;
  loansToday: number;
  /** 发牌序号：保证同一回合二次发牌时卡牌 id 不重复（弃牌只删一张）。 */
  cardSeq?: number;
  /** 首次建成贸易站时提示过联合体玩法。 */
  unionHintShown?: boolean;
  /** 结算结局标识（大业功成 / 工业帝国 / 无债巨富），胜利弹窗按它出标题。 */
  ending?: string;
  hand: { id: string; key: string; day: number; type?: string }[];
  map: MapData;
  unlockedRegions: string[];
  facilities: Record<string, FacilityState>;
  selectedCellId: string | null;
  buildModeCardId: string | null;
  mapZoom: number;
  showRegionLabels: boolean;
  unlockedTechs: string[];
  unlockedAttachments: string[];
  completedOrderIds: string[];
  orderCounts: Record<string, number>;
  orderCycle: number;
  orderList: OrderInstance[];
  orderDailyCounts: Record<string, number>;
  dayOrders: DayOrderEntry[];
  rushExpired: Record<string, number>;
  rushBlocked: Record<string, number>;
  fatigueNoticeShown: boolean;
  eventStreak: number;
  eventEraCounts: Record<string, number>;
  eventSeenIds: string[];
  eventLog: unknown[];
  pendingEvent: unknown | null;
  contract: ContractState | null;
  contractOffer: ContractState | null;
  contractDoneCount: number;
  reportHistory: { day: number; change: number }[];
  loansTotal: number;
  runAchievements: string[];
  victory: boolean;
  victoryRewarded: boolean;
  victoryPts: number;
  /** 经营评分：累计到 CONFIG.victoryScore 即结算胜利。 */
  score: number;
  /** 已经提示过的评分节点（25/50/75%），避免日志刷屏。 */
  scoreNotice?: number;
  /** 已计过建造分的格子 id：同一格拆了重建不再加分（防刷分）。 */
  scoredTiles: string[];
  /** 科技胜利引导项目（装配总厂）：开工后每晚推进 1 格，断供则清零。 */
  techProject: { turnsDone: number; turnsNeed: number } | null;
  /** 时代政策：进入成长期 / 扩张期 / 垄断期时三选一，只保留最近一次选择。 */
  eraPolicy: { era: string; id: string } | null;
  /** 时代兴衰：dark 黑暗（新得分 ×75%）/ normal 普通 ×100% / light 光明 ×125%。 */
  eraAge: "dark" | "normal" | "light";
  /** 信用贷款：逐笔记录本金与放款日；余额按日复利，10 回合内还清。 */
  creditLoans: CreditLoan[];
  /** 贷款结清后的冷却截止回合（state.day 小于它时不能再借）。 */
  loanCooldownUntil: number;

  endlessMode: boolean;
  talentBonus: TalentBonus;
  drought: { key: string; until: number } | null;
  /** 商人资助：每回合结算时自动追加的金币（由献上宝石换取，可累加）。 */
  merchantStipend: number;
  /** 器物栏：已获得、未装备的器物 / 书籍 id（可重复，表示同时持有多份；不占手牌上限）。 */
  artifacts: string[];
  logs: unknown[];
  phase: string;
  lastSummary: unknown | null;
  gameOver: boolean;
}

export function defaultState(): GameState {
  return {
    version: CONFIG.version,
    day: CONFIG.start.day,
    coins: CONFIG.start.coins,
    era: CONFIG.start.era,
    resources: { ...CONFIG.start.resources },
    debt: 0,
    unpaidDays: 0,
    loansToday: 0,
    cardSeq: 0,
    hand: [],
    map: generateMap(),
    unlockedRegions: [],
    facilities: {},
    selectedCellId: null,
    buildModeCardId: null,
    mapZoom: CONFIG.map.defaultZoom,
    showRegionLabels: true,
    unlockedTechs: [],
    unlockedAttachments: [],
    completedOrderIds: [],
    orderCounts: {},
    orderCycle: -1,
    orderList: [],
    orderDailyCounts: {},
    dayOrders: [],
    rushExpired: {},
    rushBlocked: {},
    fatigueNoticeShown: false,
    eventStreak: 0,
    eventEraCounts: {},
    eventSeenIds: [],
    eventLog: [],
    pendingEvent: null,
    contract: null,
    contractOffer: null,
    contractDoneCount: 0,
    reportHistory: [],
    loansTotal: 0,
    runAchievements: [],
    victory: false,
    victoryRewarded: false,
    victoryPts: 0,
    score: 0,
    scoreNotice: 0,
    scoredTiles: [],
    techProject: null,
    eraPolicy: null,
    eraAge: "normal",
    creditLoans: [],
    loanCooldownUntil: 0,
    endlessMode: false,
    talentBonus: {
      res: {}, coin: 0, unlockDiscount: 0, freeRegions: 0, fatigueThreshold: 0,
      orderBonus: 0, sellBonus: 0, upkeepReduce: 0, loanInterestReduce: 0, contractBonus: 0
    },
    drought: null,
    merchantStipend: 0,
    artifacts: [],
    logs: [],
    phase: "day",
    lastSummary: null,
    gameOver: false
  };
}


