// 阶段 1：CONFIG 汇总入口，结构与 legacy 的 CONFIG 完全一致。
import { version } from "./core";
import { saveKey } from "./core";
import { handLimit } from "./core";
import { logLimit } from "./core";
import { cards } from "./core";
import { start } from "./core";
import { balance } from "./core";
import { resources } from "./resources";
import { tileTypes } from "./map";
import { map } from "./map";
import { facilities } from "./facilities";
import { attachments } from "./facilities";
import { decks } from "./decks";
import { techs } from "./tech";
import { techTree } from "./tech";
import { market } from "./market";
import { orders } from "./orders";
import { monopoly } from "./monopoly";
import { victoryScore, scoreValues, scoreBonus } from "./core";
import { victoryPaths } from "./victory";
import { endless, ages } from "./core";
import { contracts } from "./orders";
import { resCategories } from "./resources";
import { achievements } from "./achievements";
import { talents } from "./talents";
import { eras } from "./events";
import { fatigue } from "./events";
import { events } from "./events";

export const CONFIG = {
  version,
  saveKey,
  handLimit,
  logLimit,
  cards,
  start,
  balance,
  resources,
  tileTypes,
  map,
  facilities,
  attachments,
  decks,
  techs,
  techTree,
  market,
  orders,
  monopoly,
  victoryScore,
  ages,
  scoreValues,
  scoreBonus,
  victoryPaths,
  endless,
  contracts,
  resCategories,
  achievements,
  talents,
  eras,
  fatigue,
  events,
} as const;

export default CONFIG;



