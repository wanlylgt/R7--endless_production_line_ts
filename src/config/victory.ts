// 多路线胜利（阶段：Civ 式多胜利）。数值全部在此集中，方便一轮校准。
export const victoryPaths = {
  // 科技胜利：完成「工业」分支最高阶全部科技后，可开工「装配总厂」。
  tech: {
    branchId: "industry",
    // 需要解锁的最高阶（工业分支第 4 阶）科技
    requiredTechs: ["unlockArtisan", "unlockMachine", "woodMachine", "miningMachine", "terraDeep"],
    name: "装配总厂",
    turns: 3,
    perTurn: { ironIngot: 6, steel: 3, machine: 2 },
    // 成功登场的结局名
    ending: "工业标准化"
  },
  // 资源胜利：一次性交割一批成品库存 —— 不扣金币、不占联合体格数、无期限。
  // 量按市价折算约 1500 金币（钢 8 / 家具 6 / 布料 6），与原先的现金门槛等值，
  // 但必须真的把重工业 + 加工链跑起来，而不是攒钱。
  resource: {
    name: "产业交割",
    needs: { steel: 100, furniture: 60, cloth: 60 },
    ending: "产业巨擘"
  }
} as const;
