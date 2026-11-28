// 阶段 5：全屏覆盖层（科技树 / 天赋 / 成就 / 菜单 / 设置 / 存档槽 / 退出确认）。
import type { GameState } from "../core/state";
import type { Config } from "../core/config";
import { techById, techStatus, branchTechIds, techBranchOf, techName } from "../core/tech";
import { talentBranches, talentLimbs, talentRank, talentMaxRank, talentAvailable, talentCanSpend } from "../core/talents";
import { achievementDef, achievementUnlocked, achStore } from "../core/achievements";
import { esc, fmtCost } from "../ui/format";
import { assetUrl } from "../render/assets";
import { SLOT_KEYS, readMeta, rawGet } from "../save/storage";
import type { GameSettings } from "../save/settings";
import { BGM } from "../audio/bgm";
import { L, turnText, isEn } from "../i18n";

export function renderTechOverlay(state: GameState, config: Config, tab: string): string {
  const branches = config.techTree.branches as unknown as { id: string; name: string; short: string; desc: string }[];
  const tabs = branches.map(b => {
    const ids = branchTechIds(config, b.id);
    const done = ids.filter(id => state.unlockedTechs.indexOf(id) >= 0).length;
    return `<button class="tech-tab ${tab === b.id ? "active" : ""}" data-act="tech-tab" data-tab="${esc(b.id)}">
      <b>${esc(b.short)} · ${esc(b.name)}</b><small>${done}/${ids.length}</small></button>`;
  }).join("");

  const tiers = (config.techTree.tiers as unknown as Record<string, readonly (readonly string[])[]>)[tab] || [];
  const eraNames = (config.techTree as unknown as { eraNames?: readonly string[] }).eraNames || [];
  const cols = tiers.map((ids, tierIdx) => {
    const nodes = ids.map(id => {
      const t = techById(config, id);
      if (!t) return "";
      const st = techStatus(state, t);
      const missing = t.requires.filter(r => state.unlockedTechs.indexOf(r) < 0);
      const cross = missing.map(r => {
        const b = techBranchOf(config, r);
        return (b ? b.short + "·" : "") + techName(config, r);
      });
      return `<button class="tech-node ${st.cls}" data-act="tech-unlock" data-id="${esc(id)}" ${st.cls === "available" ? "" : "disabled"}>
        <div class="tn-name">${esc(t.name)}</div>
        <div class="tn-cost">${esc(fmtCost(config, t.cost))}</div>
        <div class="tn-desc">${esc(t.desc)}</div>
        <div class="tn-state">${esc(L(st.text))}${cross.length ? " · " + L("需") + " " + esc(cross.join("/")) : ""}</div>
      </button>`;
    }).join("");
    const era = eraNames[tierIdx] || (isEn() ? `Stage ${tierIdx + 1}` : `第 ${tierIdx + 1} 阶段`);
    return `<div class="tech-col"><div class="tech-era">${esc(era)}</div>${nodes}</div>`;
  }).join("");

  return `<div class="overlay-head"><h2>${L("科技树")}</h2>
    <button class="btn ghost" data-act="tech-close">${L("关闭")}</button></div>
    <div class="tech-tabs">${tabs}</div>
    <div class="tech-scroll"><div class="tech-cols">${cols || `<div class="hint">${L("该分支暂无科技")}</div>`}</div></div>`;
}

export function renderTalentOverlay(config: Config): string {
  const branches = talentBranches(config);
  const available = talentAvailable(config);
  const cols = branches.map(branch => {
    const limbs = talentLimbs(config, branch.id);
    const limbsHtml = limbs.map((nodes, li) => {
      const nodesHtml = nodes.map(node => {
        const rank = talentRank(node.id);
        const max = talentMaxRank(node);
        const can = talentCanSpend(config, node.id);
        const cls = rank >= max ? "maxed" : (can ? "available" : "locked");
        return `<button class="talent-node ${cls}" data-act="talent-spend" data-id="${esc(node.id)}" ${can ? "" : "disabled"}>
          <span class="tal-icon">${esc(node.icon)}</span>
          <span class="tal-name">${esc(node.name)}</span>
          <span class="tal-rank">${rank}/${max}</span>
          <span class="tal-desc">${esc(node.desc)}</span>
        </button>`;
      }).join("");
      return `<div class="talent-limb"><div class="talent-limb-title">${L("分支")} ${li + 1}</div>${nodesHtml}</div>`;
    }).join("");
    return `<div class="talent-branch" style="--branch:${esc(branch.color)}">
      <div class="talent-branch-head">${esc(branch.icon)} ${esc(branch.name)}</div>
      <div class="talent-limbs">${limbsHtml}</div>
    </div>`;
  }).join("");
  const store = achStore();
  return `<div class="overlay-head"><h2>${L("天赋")}</h2>
    <button class="btn ghost" data-act="talent-close">${L("关闭")}</button></div>
    <div class="talent-top">${L("可用点数")} <b>${available}</b> · ${L("累计胜利")} ${store.victories} ${L("次")} · ${L("最高回合")} ${store.bestDay}
      <small>${L("（胜利结算获得点数；大成就额外 +1，总上限")} ${config.talents.maxEarn}）</small></div>
    <div class="talent-wrap">${cols}</div>`;
}

export function renderAchOverlay(config: Config): string {
  const store = achStore();
  const list = (config.achievements as unknown as { id: string; name: string; icon: string; desc: string; big: boolean }[]).map(a => {
    const on = achievementUnlocked(a.id);
    const def = achievementDef(config, a.id);
    return `<div class="ach ${on ? "on" : ""} ${def && def.big ? "big" : ""}">
      <span class="ach-icon">${esc(a.icon)}</span>
      <span class="ach-main"><b>${esc(a.name)}</b><small>${esc(a.desc)}</small></span>
      <span class="ach-state">${on ? L("已达成") : L("未达成")}</span>
    </div>`;
  }).join("");
  return `<div class="overlay-head"><h2>${L("成就")}</h2>
    <button class="btn ghost" data-act="ach-close">${L("关闭")}</button></div>
    <div class="ach-top">${L("已解锁")} ${Object.keys(store.unlocked).length}/${(config.achievements as unknown as unknown[]).length} · ${L("胜利")} ${store.victories} ${L("次")} · ${L("最高回合")} ${store.bestDay}</div>
    <div class="ach-list">${list}</div>`;
}

export function renderMenuOverlay(state: GameState | null, hasAutoSave: boolean): string {
  const continueMeta = state
    ? `${turnText(state.day)} · ${state.coins} ${L("金币")} · ${Object.keys(state.facilities).length} ${L("座设施")}`
    : L("暂无自动存档");
  const bg = assetUrl("menu_bg");
  return `${bg ? `<img class="menu-bg" src="${bg}" alt="">` : ""}
    <div class="menu-hero">
      <div class="menu-kicker">${L("卡牌生产线 · 长期沙盒经营")}</div>
      <div class="menu-title-main">${L("无尽产线")}</div>
      <div class="menu-sub">ENDLESS PRODUCTION LINE</div>
    </div>
    <div class="menu-panel">
      <button class="menu-btn primary" data-act="menu-continue" ${hasAutoSave ? "" : "disabled"}>${L("继续游戏")}<small>${esc(continueMeta)}</small></button>
      <button class="menu-btn" data-act="new-game">${L("开始新游戏")}<small>${L("随机生成新地图，从头经营")}</small></button>
      <button class="menu-btn" data-act="slots-open-load">${L("读取存档")}<small>${L("最多三个存档槽")}</small></button>
      <button class="menu-btn" data-act="ach-open">${L("成就")}<small>${L("记录你的经营里程碑")}</small></button>
      <button class="menu-btn" data-act="talent-open">${L("天赋")}<small>${L("胜利赢得升级点 · 分叉升级图")}</small></button>
      <button class="menu-btn" data-act="settings-open">${L("设置")}<small>${L("音乐 · 音效 · 存档管理")}</small></button>
      <button class="menu-btn danger" data-act="quit-game">${L("退出游戏")}<small>${L("关闭程序 · 最近的进度会自动存档")}</small></button>
    </div>
    <div class="menu-foot">v0.0.1 · ${L("本地存档 · 无需联网")}</div>`;
}

export function renderSlotsOverlay(state: GameState | null): string {
  const slots = SLOT_KEYS.map((key, i) => {
    const meta = readMeta(key) as { day?: number; coins?: number; facilities?: number; savedAt?: number } | null;
    const info = meta
      ? `${turnText(meta.day ?? 0)} · ${meta.coins ?? 0} ${L("金币")} · ${meta.facilities ?? 0} ${L("座设施")} · ${formatTime(meta.savedAt)}`
      : (rawGet(key) ? L("有存档（无元数据）") : L("空槽位"));
    return `<div class="menu-slot">
      <div class="menu-slot-info"><b>${L("存档槽")} ${i + 1}</b><small>${esc(info)}</small></div>
      <div class="menu-slot-btns">
        <button class="mini" data-act="slot-save" data-slot="${i + 1}" ${state ? "" : "disabled"}>${L("存入")}</button>
        <button class="mini" data-act="slot-load" data-slot="${i + 1}" ${rawGet(key) ? "" : "disabled"}>${L("读取")}</button>
        <button class="mini ghost" data-act="slot-clear" data-slot="${i + 1}" ${rawGet(key) ? "" : "disabled"}>${L("清空")}</button>
      </div>
    </div>`;
  }).join("");
  return `<div class="overlay-head"><h2>${L("存档槽")}</h2>
    <button class="btn ghost" data-act="slots-close">${L("返回")}</button></div>
    <div class="menu-panel">
      <div class="menu-sub">${L("选择一个存档槽存入 / 读取 / 清空")}</div>
      ${slots}
      <div class="menu-meta">${state ? `${L("当前")}：${turnText(state.day)} · ${Object.keys(state.facilities).length} ${L("座设施")} · ${state.coins} ${L("金币")}` : ""}</div>
    </div>`;
}

export function renderSettingsOverlay(settings: GameSettings): string {
  const tracks = BGM.tracks().map(t =>
    `<option value="${esc(t.id)}" ${settings.track === t.id ? "selected" : ""}>${esc(L(t.name))} · ${esc(L(t.desc))}</option>`
  ).join("");
  return `<div class="overlay-head"><h2>${L("设置")}</h2>
    <button class="btn ghost" data-act="settings-close">${L("返回菜单")}</button></div>
    <div class="settings-panel">
      <div class="settings-group">${L("屏幕")}</div>
      <div class="settings-row">
        <div><div class="settings-label">${L("显示模式")}</div><div class="settings-desc">${L("窗口模式可拖动/缩放 · 全屏模式铺满屏幕")}</div></div>
        <div class="seg-btns">
          <button class="mini ${settings.display === "windowed" ? "active" : ""}" data-act="settings-display" data-mode="windowed">${L("窗口模式")}</button>
          <button class="mini ${settings.display === "fullscreen" ? "active" : ""}" data-act="settings-display" data-mode="fullscreen">${L("全屏模式")}</button>
        </div>
      </div>
      <div class="settings-group">${L("语言")}</div>
      <div class="settings-row">
        <div><div class="settings-label">${L("界面语言 · 切换后立即生效")}</div><div class="settings-desc">中文 / English</div></div>
        <div class="seg-btns">
          <button class="mini ${settings.lang === "zh" ? "active" : ""}" data-act="settings-lang" data-lang="zh">${L("简体中文")}</button>
          <button class="mini ${settings.lang === "en" ? "active" : ""}" data-act="settings-lang" data-lang="en">English</button>
        </div>
      </div>
      <div class="settings-group">${L("音乐")}</div>
      <div class="settings-row">
        <div><div class="settings-label">${L("背景音乐")}</div><div class="settings-desc">${L("四首 AI 生成完整编曲 · 循环播放")}</div></div>
        <label class="switch"><input type="checkbox" data-act="settings-music" ${settings.music ? "checked" : ""}><span class="track"></span></label>
      </div>
      <div class="settings-row">
        <div><div class="settings-label">${L("音乐风格")}</div><div class="settings-desc">${L("随时切换，淡入淡出")}</div></div>
        <select class="menu-select" data-act="settings-track">${tracks}</select>
      </div>
      <div class="settings-row">
        <div><div class="settings-label">${L("音乐音量")}</div><div class="settings-desc">0 - 100</div></div>
        <input type="range" class="menu-slider" data-act="settings-volume" min="0" max="100" value="${Math.round(settings.volume)}">
      </div>
      <div class="settings-group">${L("音效")}</div>
      <div class="settings-row">
        <div><div class="settings-label">${L("游戏音效")}</div><div class="settings-desc">${L("建造 · 金币 · 解锁 · 结算 · 错误提示")}</div></div>
        <label class="switch"><input type="checkbox" data-act="settings-sfx" ${settings.sfx ? "checked" : ""}><span class="track"></span></label>
      </div>
      <div class="settings-row">
        <div><div class="settings-label">${L("音效音量")}</div><div class="settings-desc">0 - 100</div></div>
        <input type="range" class="menu-slider" data-act="settings-sfx-volume" min="0" max="100" value="${Math.round(settings.sfxVolume)}">
      </div>
      <div class="settings-group">${L("存档")}</div>
      <div class="settings-row">
        <div><div class="settings-label">${L("清空所有存档")}</div><div class="settings-desc">${L("删除自动存档与三个存档槽")}</div></div>
        <button class="menu-btn danger" data-act="settings-clear-saves">${L("清空")}</button>
      </div>
    </div>`;
}

/** 退出确认（ESC 或主菜单「退出游戏」触发）。 */
export function renderQuitOverlay(): string {
  return `<div class="quit-panel">
    <h2>${L("确认退出")}</h2>
    <p>${L("确定要退出《无尽产线》吗？")}</p>
    <p class="quit-note">${L("当前进度已自动存档；退出后可从主菜单「继续游戏」回来。")}</p>
    <div class="quit-btns">
      <button class="menu-btn danger" data-act="quit-confirm">${L("退出")}</button>
      <button class="menu-btn" data-act="quit-cancel">${L("取消")}</button>
    </div>
    <div class="quit-hint">Esc ${L("取消")}</div>
  </div>`;
}

function formatTime(ts?: number): string {
  if (!ts) return "—";
  try {
    return new Date(ts).toLocaleString("zh-CN", { hour12: false });
  } catch {
    return "—";
  }
}
