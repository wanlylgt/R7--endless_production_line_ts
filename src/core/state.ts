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
  reputation: number;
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
    reputation: 0,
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
