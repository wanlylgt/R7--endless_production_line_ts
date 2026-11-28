// 阶段 3A：共享的 CONFIG 类型（不引入运行时代码）。
import type CONFIG from "../config/index";

export type Config = typeof CONFIG;
