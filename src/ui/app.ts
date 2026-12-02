// 阶段 6：交互整合。把 core 的动作与 UI 事件、存档、回合闭环接起来。
import CONFIG from "../config/index";
import type { GameState } from "../core/state";
import { saveGame, loadGame, loadFromSlot, saveToSlot, writeMeta, rawRemove, SLOT_KEYS, rawGet, NEW_SAVE_KEY, LEGACY_SAVE_KEY } from "../save/storage";
import { loadSettings, saveSettings, type GameSettings } from "../save/settings";
import { BGM } from "../audio/bgm";
import { SFX } from "../audio/sfx";
import { newGame, advanceDay, continueDay, continueEndless } from "../core/turn";
import { settleNight } from "../core/settlement";
import { takeLoan, takeMortgage, repayDebt } from "../core/economy";
import { unlockRegion } from "../core/regions";
import { unlockTech } from "../core/tech";
import { talentSpendNode } from "../core/talents";
import { checkAchievements } from "../core/achievements";
import { buyResource, sellResource } from "../core/market";
import { deliverOrder } from "../core/orders";
import { signContract, deliverContract } from "../core/contracts";
import { tryMergeUnion } from "../core/monopoly";
import { startTechProject, deliverResourceVictory, grantVictory } from "../core/victory";
import {
  buildFacility, removeFacility, discardCard, equipAttachmentCard,
  unequipAttachment, upgradeFacility, dropResource, returnSlotResource,
  fillFirstMatchingSlot, cardName, equipAttachment, equipArtifactToTile, equipArtifactAnywhere,
  moveFacility, canMoveFacilityTo
} from "../core/cards";
import { pawnFacility } from "../core/pawn";
import { eventById, chooseEventOption, previewEffect } from "../core/events";
import { getTile } from "../core/tile";
import { terraformTile } from "../core/terraform";
import { MapView } from "../render/mapCanvas";
import { mountShell, type ShellRefs } from "./shell";
import {
  renderTop, renderAssets, renderMarket, renderFinance, renderHand, renderArtifacts,
  renderOrders, renderLog, renderTileDetail, renderSlotMenu, renderTerraformMenu, renderModal,
  setEventLookup, setPreview, type PanelContext
} from "./panels";
import { renderTechOverlay, renderTalentOverlay, renderAchOverlay, renderMenuOverlay, renderSettingsOverlay, renderSlotsOverlay, renderQuitOverlay, type SettingsTab } from "./overlays";
import {
  KEY_ACTIONS, PAN_ACTIONS, assignKey, defaultKeyMap, isBindableCode, keyLabel, matchAction,
  type KeyAction
} from "./keys";
import { normalizeResolution, renderScale } from "./display";
import { L, setLang, localizeConfig, turnText, type Lang } from "../i18n";
import { TDeep } from "../i18n/phrases";

/** 方向键固定平移（不进绑定表，避免和自定义键打架）。 */
const ARROW_PAN: Record<string, KeyAction> = {
  ArrowUp: "panUp", ArrowDown: "panDown", ArrowLeft: "panLeft", ArrowRight: "panRight"
};

/** 键位动作 → 界面上对应按钮的选择器（复用按钮自带的禁用条件与音效）。 */
const KEY_SELECTOR: Partial<Record<KeyAction, string>> = {
  zoomIn: '[data-act="zoom-in"]',
  zoomOut: '[data-act="zoom-out"]',
  zoomFit: '[data-act="zoom-fit"]',
  labels: '[data-act="toggle-labels"]',
  settle: '[data-act="settle"]',
  tech: '[data-act="tech-open"]',
  menu: '[data-act="menu-open"]',
  build: '[data-act="build-here"]',
  upgrade: '[data-act="tile-upgrade"]',
  demolish: '[data-act="tile-remove"]'
};

function labelOfAction(a: KeyAction): string {
  const def = KEY_ACTIONS.find(k => k.id === a);
  return def ? def.label : a;
}

interface UiState {
  buildCardId: string | null;
  slotMenu: { cell: string; index: number; allowed: string[] } | null;
  terraformMenu: { cell: string } | null;
  techTab: string;
}

export class App {
  private config = CONFIG;
  private refs: ShellRefs;
  private state: GameState;
  private map: MapView;
  private ui: UiState = { buildCardId: null, slotMenu: null, terraformMenu: null, techTab: "agri" };
  private settings: GameSettings;
  private hasAutoSave: boolean;
  private inGame = false;
  private slotsFromGame = false;
  private saveTimer = 0;
  private hintTimer = 0;
  private drag: { kind: "facility" | "attachment" | "resource"; id: string } | null = null;
  /** 正在等待玩家按下的那个键位动作（设置面板里点「改键」后进入）。 */
  private binding: KeyAction | null = null;
  private settingsTab: SettingsTab = "audio";
  /** 键盘平移：按住的平移动作 + 每帧步进用的 rAF。 */
  private heldPans = new Set<KeyAction>();
  private panRaf = 0;
  private panLast = 0;

  constructor(root: HTMLElement) {
    setPreview((config, effect) => previewEffect(config, effect));
    setEventLookup(id => eventById(this.config, id));

    this.settings = loadSettings();
    setLang(this.settings.lang);
    document.documentElement.dataset.lang = this.settings.lang;
    // 渲染用的 config：英文模式下是「名字已译」的副本，规则计算仍用原始 CONFIG。
    this.config = localizeConfig(CONFIG, this.settings.lang);
    BGM.setVolume(this.settings.volume / 100);
    BGM.setTrack(this.settings.track);
    SFX.setEnabled(this.settings.sfx);
    SFX.setVolume(this.settings.sfxVolume / 100);
    // 启动即按设置校正窗口（Electron 默认全屏；改过窗口模式的会在这里退出全屏）。
    void this.applyDisplayMode();

    this.refs = mountShell(root);
    this.applyRenderResolution();
    this.refreshStaticChrome();
    const loaded = loadGame();
    this.hasAutoSave = !!(rawGet(NEW_SAVE_KEY) || rawGet(LEGACY_SAVE_KEY));
    this.state = loaded || newGame(CONFIG);
    this.map = new MapView(this.refs.canvas, this.config, {
      onSelect: id => this.onSelect(id),
      canPlaceFacility: (from, to) => canMoveFacilityTo(this.state, CONFIG, from, to),
      isOverHandZone: (x, y) => {
        const el = document.elementFromPoint(x, y) as HTMLElement | null;
        return !!el && !!el.closest("#handPanel");
      },
      onFacilityDragHover: zone => {
        const panel = this.refs.hand as HTMLElement | null;
        if (!panel) return;
        panel.classList.toggle("drop-hover", zone === "hand");
      },
      onFacilityDrop: (from, to) => {
        if (to === null) {
          if (removeFacility(this.state, CONFIG, from)) {
            SFX.play("card");
            this.toast("已取下，放回手牌");
            this.state.selectedCellId = null;
            this.afterAction();
          } else {
            SFX.play("error");
            this.render();
          }
          return;
        }
        if (moveFacility(this.state, CONFIG, from, to)) {
          SFX.play("build");
          this.state.selectedCellId = to;
          this.toast("已移动设施");
          this.afterAction();
        } else {
          SFX.play("error");
          this.render();
        }
      }
    });
    this.map.setState(this.state);
    this.state.mapZoom = this.map.getZoom();

    document.addEventListener("click", this.onClick);
    document.addEventListener("change", this.onChange);
    document.addEventListener("input", this.onInput);
    // 首次用户手势：解锁音频上下文（自动播放策略），并尝试恢复已启用的 BGM。
    const unlockAudio = (): void => {
      SFX.unlock();
      BGM.resumeIfEnabled();
      window.removeEventListener("pointerdown", unlockAudio);
      window.removeEventListener("keydown", unlockAudio);
    };
    window.addEventListener("pointerdown", unlockAudio);
    window.addEventListener("keydown", unlockAudio);
    document.addEventListener("dragstart", this.onDragStart);
    document.addEventListener("dragend", this.onDragEnd);
    document.addEventListener("dragover", this.onDragOver);
    document.addEventListener("dragleave", this.onDragLeave);
    document.addEventListener("drop", this.onDrop);
    this.refs.canvas.addEventListener("dragover", this.onCanvasDragOver);
    this.refs.canvas.addEventListener("dragleave", this.onCanvasDragLeave);
    this.refs.canvas.addEventListener("drop", this.onCanvasDrop);
    window.addEventListener("beforeunload", this.onUnload);
    // ESC：回退一层覆盖层 / 弹出退出确认（详见 onKeydown）。
    window.addEventListener("keydown", this.onKeydown);
    window.addEventListener("keyup", this.onKeyup);
    window.addEventListener("blur", this.onBlur);
    // 窗口尺寸变了要重算渲染缩放（渲染分辨率与窗口脱钩，缩放比得跟着窗口走）。
    window.addEventListener("resize", this.onViewportResize);

    // 启动时显示主菜单（标题屏），不自动进入游戏、不写自动存档。
    this.refs.menuOverlay.hidden = false;
    this.render();
    // 仅开发模式暴露实例，便于本地调试 / 自动化冒烟（生产构建不包含）。
    if (import.meta.env.DEV) {
      (window as unknown as { __epl: App }).__epl = this;
      (window as unknown as { __bgm: typeof BGM }).__bgm = BGM;
      (window as unknown as { __sfx: typeof SFX }).__sfx = SFX;
    }
  }

  private ctx(): PanelContext {
    return {
      state: this.state,
      config: this.config,
      buildCardId: this.ui.buildCardId,
      slotMenu: this.ui.slotMenu,
      terraformMenu: this.ui.terraformMenu
    };
  }

  /** 非游戏界面（主菜单/天赋/成就/科技树/设置/存档槽）显示时，隐藏整个游戏层，保证完全不透出地图。 */
  private syncGameLayer(): void {
    const anyMenu = !this.refs.menuOverlay.hidden
      || !this.refs.talentOverlay.hidden
      || !this.refs.achOverlay.hidden
      || !this.refs.settingsOverlay.hidden
      || !this.refs.slotsOverlay.hidden;
    const app = this.refs.canvas.closest(".app") as HTMLElement | null;
    if (app) app.hidden = anyMenu;
    document.body.classList.toggle("in-menu", anyMenu);
  }

  private render(): void {
    const ctx = this.ctx();
    this.syncGameLayer();
    this.refs.topbar.innerHTML = renderTop(ctx);
    this.refs.assets.innerHTML = renderAssets(ctx);
    this.refs.market.innerHTML = renderMarket(ctx);
    this.refs.finance.innerHTML = renderFinance(ctx);
    this.refs.hand.innerHTML = renderHand(ctx);
    this.refs.artifacts.innerHTML = renderArtifacts(ctx);
    this.refs.orders.innerHTML = renderOrders(ctx);
    this.refs.log.innerHTML = renderLog(ctx);
    this.refs.tileDetail.innerHTML = renderTileDetail(ctx);
    this.refs.slotRoot.innerHTML = renderSlotMenu(ctx) + renderTerraformMenu(ctx);
    this.refs.modalRoot.innerHTML = renderModal(ctx);

    if (!this.refs.techOverlay.hidden) {
      this.refs.techOverlay.innerHTML = renderTechOverlay(this.state, this.config, this.ui.techTab);
    }
    if (!this.refs.talentOverlay.hidden) {
      this.refs.talentOverlay.innerHTML = renderTalentOverlay(this.config);
    }
    if (!this.refs.achOverlay.hidden) {
      this.refs.achOverlay.innerHTML = renderAchOverlay(this.config);
    }
    if (!this.refs.settingsOverlay.hidden) {
      this.refs.settingsOverlay.innerHTML = renderSettingsOverlay(this.settings, this.binding, this.settingsTab);
    }
    if (!this.refs.slotsOverlay.hidden) {
      this.refs.slotsOverlay.innerHTML = renderSlotsOverlay(this.state);
    }
    if (!this.refs.menuOverlay.hidden) {
      this.refs.menuOverlay.innerHTML = renderMenuOverlay(this.state, this.hasAutoSave);
    }
    if (!this.refs.quitOverlay.hidden) {
      this.refs.quitOverlay.innerHTML = renderQuitOverlay();
    }

    this.labelBtnState();
    this.zoomLabelState();
    this.map.setState(this.state);
    this.endgameSfx();
  }

  /** 终局音效：仅在首次进入胜利/破产状态时播放一次。 */
  private endgameAnnounced = false;
  private endgameSfx(): void {
    if (this.state.gameOver && !this.endgameAnnounced) {
      this.endgameAnnounced = true;
      SFX.play(this.state.victory ? "victory" : "gameover");
    } else if (!this.state.gameOver && this.endgameAnnounced) {
      this.endgameAnnounced = false;
    }
  }

  private labelBtnState(): void {
    this.refs.labelBtn.classList.toggle("active", this.state.showRegionLabels);
  }

  private zoomLabelState(): void {
    this.refs.zoomLabel.textContent = Math.round(this.map.getZoom() * 100) + "%";
  }

  private scheduleSave(): void {
    if (this.saveTimer) window.clearTimeout(this.saveTimer);
    this.saveTimer = window.setTimeout(() => {
      this.saveTimer = 0;
      saveGame(this.state);
    }, 400);
  }

  private afterAction(save = true): void {
    if (save) this.scheduleSave();
    this.render();
  }

  private toast(text: string): void {
    this.refs.mapHint.textContent = TDeep(text);
    if (this.hintTimer) window.clearTimeout(this.hintTimer);
    this.hintTimer = window.setTimeout(() => {
      this.refs.mapHint.textContent = L("滚轮缩放 · 拖动平移 · 点击选中/建造");
    }, 1800);
  }

  private onUnload = (): void => {
    if (this.inGame) saveGame(this.state);
  };

  private onSelect(id: string | null): void {
    this.state.selectedCellId = id;
    if (id && this.ui.buildCardId) {
      const cardId = this.ui.buildCardId;
      if (this.buildAt(id, cardId)) {
        this.ui.buildCardId = null;
        this.state.buildModeCardId = null;
      }
      this.afterAction();
      return;
    }
    this.render();
  }

  /** 统一的建造入口：点击选址与拖拽落点共用。 */
  private buildAt(cell: string | null, cardId: string): boolean {
    if (!cell) {
      this.toast("没有可用的落点");
      return false;
    }
    const card = this.state.hand.find(c => c.id === cardId);
    if (!card) return false;
    if (buildFacility(this.state, CONFIG, cell, cardId)) {
      checkAchievements(this.state, CONFIG);
      SFX.play("build");
      this.toast(L("已建成") + "：" + cardName(this.config, card));
      return true;
    }
    SFX.play("error");
    this.toast("此格无法建造该设施");
    return false;
  }

  private clearDropHover(): void {
    document.querySelectorAll(".drop-hover").forEach(el => el.classList.remove("drop-hover"));
    this.refs.canvas.classList.remove("drop-active");
  }

  private onDragStart = (e: DragEvent): void => {
    const target = e.target as HTMLElement | null;
    const cardEl = target?.closest("[data-drag-card]") as HTMLElement | null;
    const attEl = target?.closest("[data-drag-att]") as HTMLElement | null;
    const resEl = target?.closest("[data-drag-res]") as HTMLElement | null;
    if (attEl) {
      // 器物栏 chip（不占手牌），拖到建筑器物槽或地图上的建筑
      this.drag = { kind: "attachment", id: attEl.dataset.dragAtt || "" };
      attEl.classList.add("dragging");
    } else if (cardEl) {
      this.drag = {
        kind: cardEl.dataset.dragKind === "attachment" ? "attachment" : "facility",
        id: cardEl.dataset.dragCard || ""
      };
      cardEl.classList.add("dragging");
    } else if (resEl) {
      this.drag = { kind: "resource", id: resEl.dataset.dragRes || "" };
      resEl.classList.add("dragging");
    } else {
      return;
    }
    if (!this.drag.id) {
      this.drag = null;
      return;
    }
    if (e.dataTransfer) {
      e.dataTransfer.setData("text/plain", this.drag.id);
      e.dataTransfer.effectAllowed = "move";
    }
  };

  private onDragEnd = (): void => {
    this.drag = null;
    document.querySelectorAll(".dragging").forEach(el => el.classList.remove("dragging"));
    this.clearDropHover();
  };

  private onDragOver = (e: DragEvent): void => {
    if (!this.drag) return;
    const el = (e.target as HTMLElement | null)?.closest("[data-drop-slot],[data-drop-equip]") as HTMLElement | null;
    if (!el) return;
    if (el.hasAttribute("data-drop-slot") && this.drag.kind !== "resource") return;
    if (el.hasAttribute("data-drop-equip") && this.drag.kind !== "attachment") return;
    e.preventDefault();
    if (e.dataTransfer) e.dataTransfer.dropEffect = "move";
    this.clearDropHover();
    el.classList.add("drop-hover");
  };

  private onDragLeave = (e: DragEvent): void => {
    const el = (e.target as HTMLElement | null)?.closest("[data-drop-slot],[data-drop-equip]") as HTMLElement | null;
    if (el) el.classList.remove("drop-hover");
  };

  private onDrop = (e: DragEvent): void => {
    if (!this.drag) return;
    const drag = this.drag;
    const el = (e.target as HTMLElement | null)?.closest("[data-drop-slot],[data-drop-equip]") as HTMLElement | null;
    if (!el) return;
    e.preventDefault();
    e.stopPropagation();
    this.clearDropHover();
    const cell = el.dataset.cell || "";
    const index = Number(el.dataset.index || 0);
    if (el.hasAttribute("data-drop-slot") && drag.kind === "resource") {
      if (dropResource(this.state, CONFIG, cell, index, drag.id)) { SFX.play("equip"); this.toast("已投料"); }
      else SFX.play("error");
      this.drag = null;
      this.afterAction();
      return;
    }
    if (el.hasAttribute("data-drop-equip") && drag.kind === "attachment") {
      if (equipAttachment(this.state, CONFIG, cell, drag.id)) {
        SFX.play("equip");
        this.toast("已装备");
      } else {
        SFX.play("error");
      }
      this.drag = null;
      this.afterAction();
    }
  };

  private onCanvasDragOver = (e: DragEvent): void => {
    if (!this.drag) return;
    if (this.drag.kind === "facility" || this.drag.kind === "attachment") {
      e.preventDefault();
      if (e.dataTransfer) e.dataTransfer.dropEffect = "move";
      this.refs.canvas.classList.add("drop-active");
    }
  };

  private onCanvasDragLeave = (): void => {
    this.refs.canvas.classList.remove("drop-active");
  };

  private onCanvasDrop = (e: DragEvent): void => {
    if (!this.drag) return;
    e.preventDefault();
    this.refs.canvas.classList.remove("drop-active");
    const drag = this.drag;
    const cell = this.map.cellAt(e.clientX, e.clientY);
    this.drag = null;
    if (!cell) return;
    if (drag.kind === "facility") {
      const card = this.state.hand.find(c => c.id === drag.id);
      if (card && this.buildAt(cell, drag.id)) {
        this.ui.buildCardId = null;
        this.state.buildModeCardId = null;
        this.state.selectedCellId = cell;
        this.afterAction();
      } else {
        this.render();
      }
      return;
    }
    if (drag.kind === "attachment") {
      const tile = getTile(this.state, cell);
      if (tile && tile.facility) {
        if (equipAttachment(this.state, CONFIG, cell, drag.id)) { SFX.play("equip"); this.toast("已装备器物"); }
        else { SFX.play("error"); this.toast("该设施无法装备这件器物"); }
      } else {
        SFX.play("error");
        this.toast("请把器物拖到已有设施的地块");
      }
      this.afterAction();
    }
  };

  private onClick = (e: MouseEvent): void => {
    const target = e.target as HTMLElement | null;
    if (!target) return;
    const el = target.closest("[data-act]") as HTMLElement | null;
    if (!el) return;
    const act = el.dataset.act;
    if (!act) return;
    // 统一按钮点击音（禁用按钮不响）
    if (!el.hasAttribute("disabled")) SFX.play("click");
    this.act(act, el.dataset);
  };

  private onChange = (e: Event): void => {
    const target = e.target as HTMLElement | null;
    if (!target) return;
    const el = target.closest("[data-act]") as HTMLElement | null;
    if (!el) return;
    const act = el.dataset.act;
    if (act === "settings-music") {
      this.settings.music = (el as HTMLInputElement).checked;
      saveSettings(this.settings);
      BGM.setEnabled(this.settings.music);
      this.render();
    } else if (act === "settings-track") {
      this.settings.track = (el as HTMLSelectElement).value || this.settings.track;
      saveSettings(this.settings);
      BGM.setTrack(this.settings.track);
      this.render();
    } else if (act === "settings-sfx") {
      this.settings.sfx = (el as HTMLInputElement).checked;
      saveSettings(this.settings);
      SFX.setEnabled(this.settings.sfx);
      if (this.settings.sfx) SFX.play("equip");
      this.render();
    } else if (act === "settings-resolution") {
      const next = normalizeResolution((el as HTMLSelectElement).value);
      if (next === this.settings.resolution) return;
      this.settings.resolution = next;
      saveSettings(this.settings);
      // 只改渲染缩放，不碰窗口尺寸。
      this.applyRenderResolution();
      this.render();
    }
  };

  private onInput = (e: Event): void => {
    const target = e.target as HTMLElement | null;
    if (!target) return;
    const el = target.closest("[data-act]") as HTMLElement | null;
    if (!el) return;
    if (el.dataset.act === "settings-volume") {
      this.settings.volume = Number((el as HTMLInputElement).value) || 0;
      saveSettings(this.settings);
      BGM.setVolume(this.settings.volume / 100);
    } else if (el.dataset.act === "settings-sfx-volume") {
      this.settings.sfxVolume = Number((el as HTMLInputElement).value) || 0;
      saveSettings(this.settings);
      SFX.setVolume(this.settings.sfxVolume / 100);
    }
  };

  /**
   * 应用显示模式：桌面版交给主进程切窗口（preload 的 setDisplayMode）；
   * 浏览器版退化为 Fullscreen API —— 只有用户点按钮（带手势）才会真的全屏，启动时不强行弹。
   */
  private async applyDisplayMode(userGesture = false): Promise<void> {
    const wantFull = this.settings.display === "fullscreen";
    const host = (window as unknown as { eplHost?: { setDisplayMode?: (mode: string) => void } }).eplHost;
    if (host && typeof host.setDisplayMode === "function") {
      host.setDisplayMode(wantFull ? "fullscreen" : "windowed");
      return;
    }
    try {
      if (wantFull) {
        if (userGesture && !document.fullscreenElement) await document.documentElement.requestFullscreen();
      } else if (document.fullscreenElement) {
        await document.exitFullscreen();
      }
    } catch {
      /* 浏览器拒绝（无手势/策略拦截）时静默，不当成错误 */
    }
  }

  /**
   * 应用渲染分辨率：固定档位时把画面按该逻辑分辨率布局，再等比缩放贴合窗口；
   * 「跟随窗口」则清掉内联样式，按窗口原生像素布局。窗口尺寸由显示模式决定，这里不改。
   */
  private applyRenderResolution(): void {
    const stage = document.querySelector<HTMLElement>(".app");
    if (!stage) return;
    const scaled = renderScale(this.settings.resolution, window.innerWidth, window.innerHeight);
    if (!scaled) {
      stage.style.width = "";
      stage.style.height = "";
      stage.style.removeProperty("zoom");
      return;
    }
    stage.style.width = `${scaled.width}px`;
    stage.style.height = `${scaled.height}px`;
    // zoom 而非 transform：文字随缩放重排，不会被位图拉伸糊掉。
    stage.style.setProperty("zoom", String(scaled.scale));
  }

  private onViewportResize = (): void => {
    this.applyRenderResolution();
  };
  private act(act: string, d: DOMStringMap): void {
    switch (act) {
      case "settle": {
        const sum = settleNight(this.state, CONFIG);
        if (sum) {
          SFX.play(sum.coinChange >= 0 ? "settle" : "error");
          this.toast(L("结算完成") + "：" + L("金币") + " " + (sum.coinChange >= 0 ? "+" : "") + sum.coinChange);
        }
        this.afterAction();
        break;
      }
      case "continue": {
        const r = continueDay(this.state, CONFIG);
        SFX.play("card");
        this.afterAction();
        if (r === "next") this.toast(turnText(this.state.day));
        break;
      }
      case "endless": {
        if (continueEndless(this.state, CONFIG)) this.toast("进入无尽经营");
        this.afterAction();
        break;
      }
      case "new-game": {
        if (this.hasAutoSave && !window.confirm("确定要重开一局吗？当前进度会被覆盖（天赋与成就保留）。")) return;
        this.startNew();
        break;
      }
      case "save-now": {
        saveGame(this.state);
        this.toast("已保存");
        break;
      }
      case "slot-save": {
        const n = Number(d.slot || 0);
        const key = SLOT_KEYS[n - 1];
        if (!key) return;
        if (saveToSlot(n, this.state) && writeMeta(key, this.state)) {
          this.toast(L("已存入存档槽") + " " + n);
        } else {
          this.toast("存档槽写入失败");
        }
        this.render();
        break;
      }
      case "slot-load": {
        const n = Number(d.slot || 0);
        const loaded = loadFromSlot(n);
        if (!loaded) {
          this.toast("该存档槽为空");
          break;
        }
        // 先把内存状态换成槽位内容，再刷新；卸载钩子会把读到的状态写回自动存档。
        this.state = loaded;
        saveGame(loaded);
        location.reload();
        break;
      }
      case "slot-clear": {
        const n = Number(d.slot || 0);
        const key = SLOT_KEYS[n - 1];
        if (!key) return;
        rawRemove(key);
        rawRemove(key + ".meta");
        this.toast(L("已清空存档槽") + " " + n);
        this.render();
        break;
      }
      case "card-build": {
        const id = d.card || null;
        this.ui.buildCardId = this.ui.buildCardId === id ? null : id;
        this.state.buildModeCardId = this.ui.buildCardId;
        if (this.ui.buildCardId) { SFX.play("card"); this.toast("选址中：点击地块建造"); }
        this.render();
        break;
      }
      case "card-discard": {
        discardCard(this.state, CONFIG, d.card || "");
        SFX.play("card");
        this.afterAction();
        break;
      }
      case "card-equip": {
        // 旧入口（手牌里不再有器物卡），保留兼容：按卡牌 key 去器物栏找。
        if (equipAttachmentCard(this.state, CONFIG, d.card || "")) SFX.play("equip");
        else SFX.play("error");
        this.afterAction();
        break;
      }
      case "artifact-equip": {
        const attId = d.att || "";
        // 优先装到当前选中的建筑，没有选中就自动找第一座可装的。
        const sel = this.state.selectedCellId;
        let ok = false;
        if (sel) {
          const tile = getTile(this.state, sel);
          if (tile && tile.facility) ok = equipArtifactToTile(this.state, CONFIG, attId, sel);
        }
        if (!ok) ok = equipArtifactAnywhere(this.state, CONFIG, attId);
        if (ok) SFX.play("equip");
        else SFX.play("error");
        this.afterAction();
        break;
      }
      case "build-here": {
        const cardId = this.ui.buildCardId;
        if (!cardId) return;
        if (buildFacility(this.state, CONFIG, d.cell || "", cardId)) {
          checkAchievements(this.state, CONFIG);
          SFX.play("build");
          this.ui.buildCardId = null;
          this.state.buildModeCardId = null;
          this.toast("建造完成");
        } else {
          SFX.play("error");
        }
        this.afterAction();
        break;
      }
      case "tile-upgrade": {
        if (upgradeFacility(this.state, CONFIG, d.cell || "")) SFX.play("build");
        else SFX.play("error");
        this.afterAction();
        break;
      }
      case "tile-remove": {
        removeFacility(this.state, CONFIG, d.cell || "");
        SFX.play("card");
        this.afterAction();
        break;
      }
      case "tile-pawn": {
        const gold = pawnFacility(this.state, CONFIG, d.cell || "");
        if (gold > 0) SFX.play("coin"); else SFX.play("error");
        this.afterAction();
        break;
      }
      case "merge": {
        const size = Number(d.size || 2);
        if (tryMergeUnion(this.state, CONFIG, d.cell || "", size)) {
          checkAchievements(this.state, CONFIG);
          SFX.play("unlock");
          this.toast("联合体合并完成");
        } else {
          SFX.play("error");
        }
        this.afterAction();
        break;
      }
      case "unlock-region": {
        if (unlockRegion(this.state, CONFIG, d.region || "", false)) {
          checkAchievements(this.state, CONFIG);
          SFX.play("unlock");
          this.toast("区域已解锁");
        } else {
          SFX.play("error");
        }
        this.afterAction();
        break;
      }
      case "slot": {
        const cell = d.cell || "";
        const idx = Number(d.index || 0);
        const tile = getTile(this.state, cell);
        if (!tile || !tile.facility) return;
        const slot = tile.facility.slots[idx];
        if (!slot) return;
        if (slot.resource) {
          returnSlotResource(this.state, CONFIG, cell, idx);
          this.afterAction();
          return;
        }
        if (slot.allowed.length === 1) {
          dropResource(this.state, CONFIG, cell, idx, slot.allowed[0]);
          this.afterAction();
          return;
        }
        this.ui.slotMenu = { cell, index: idx, allowed: slot.allowed.slice() };
        this.render();
        break;
      }
      case "slot-put": {
        const m = this.ui.slotMenu;
        if (!m) return;
        dropResource(this.state, CONFIG, m.cell, m.index, d.res || "");
        this.ui.slotMenu = null;
        this.afterAction();
        break;
      }
      case "slot-cancel": {
        this.ui.slotMenu = null;
        this.render();
        break;
      }
      case "terraform-open": {
        this.ui.terraformMenu = { cell: d.cell || "" };
        this.render();
        break;
      }
      case "terraform-apply": {
        const m = this.ui.terraformMenu;
        if (!m) return;
        if (terraformTile(this.state, CONFIG, m.cell, d.type || "")) {
          this.ui.terraformMenu = null;
          SFX.play("build");
          this.toast("地形改造完成");
        } else {
          SFX.play("error");
        }
        this.afterAction();
        break;
      }
      case "terraform-cancel": {
        this.ui.terraformMenu = null;
        this.render();
        break;
      }
      case "unequip": {
        unequipAttachment(this.state, CONFIG, d.cell || "", Number(d.index || 0));
        this.afterAction();
        break;
      }
      case "res-click": {
        fillFirstMatchingSlot(this.state, CONFIG, d.res || "");
        this.afterAction();
        break;
      }
      case "market-buy": {
        if (buyResource(this.state, CONFIG, d.res || "", 1)) SFX.play("coin");
        else SFX.play("error");
        this.afterAction();
        break;
      }
      case "market-sell": {
        if (sellResource(this.state, CONFIG, d.res || "", 1)) SFX.play("coin");
        else SFX.play("error");
        this.afterAction();
        break;
      }
      case "loan": {
        const box = document.querySelector(".loan-amt") as HTMLInputElement | null;
        const want = Math.max(1, Math.floor(Number(box?.value) || 0));
        const got = takeLoan(this.state, CONFIG, false, null, want);
        if (got > 0) SFX.play("coin"); else SFX.play("error");
        this.afterAction();
        break;
      }
      case "mortgage": {
        const mBox = document.querySelector(".loan-amt") as HTMLInputElement | null;
        const mWant = Math.max(1, Math.floor(Number(mBox?.value) || 0));
        const mGot = takeMortgage(this.state, CONFIG, mWant);
        if (mGot > 0) SFX.play("coin"); else SFX.play("error");
        this.afterAction();
        break;
      }
      case "repay": {
        // 一键还款：用现有金币把债务结清（按最早到期的先还），还不起就部分还。
        repayDebt(this.state, CONFIG, this.state.coins, false);
        SFX.play("coin");
        this.afterAction();
        break;
      }
      case "order-deliver": {
        if (deliverOrder(this.state, CONFIG, d.id || "")) {
          checkAchievements(this.state, CONFIG);
          SFX.play("coin");
          this.toast("订单已交付");
        } else {
          SFX.play("error");
        }
        this.afterAction();
        break;
      }
      case "contract-sign": {
        signContract(this.state, CONFIG);
        SFX.play("coin");
        this.afterAction();
        break;
      }
      case "contract-deliver": {
        if (deliverContract(this.state, CONFIG)) {
          checkAchievements(this.state, CONFIG);
          SFX.play("coin");
          this.toast("协议交付完成");
        } else {
          SFX.play("error");
        }
        this.afterAction();
        break;
      }
      case "project-start": {
        if (startTechProject(this.state, CONFIG)) {
          SFX.play("build");
          this.toast("装配总厂已开工");
        } else {
          SFX.play("error");
        }
        this.afterAction();
        break;
      }
      case "resource-win": {
        if (deliverResourceVictory(this.state, CONFIG)) {
          grantVictory(
            this.state, CONFIG, "monopoly", CONFIG.victoryPaths.resource.ending,
            "🏆 第 " + this.state.day + " 回合：完成「" + CONFIG.victoryPaths.resource.name +
              "」，达成资源胜利，结局「" + CONFIG.victoryPaths.resource.ending + "」！"
          );
          checkAchievements(this.state, CONFIG);
          SFX.play("coin");
          saveGame(this.state);
        } else {
          SFX.play("error");
        }
        this.afterAction();
        break;
      }
      case "tech-open": {
        this.refs.menuOverlay.hidden = true;
        this.refs.settingsOverlay.hidden = true;
        this.refs.slotsOverlay.hidden = true;
        this.refs.talentOverlay.hidden = true;
        this.refs.achOverlay.hidden = true;
        this.refs.techOverlay.hidden = false;
        this.render();
        break;
      }
      case "tech-close": {
        this.refs.techOverlay.hidden = true;
        this.render();
        break;
      }
      case "tech-tab": {
        this.ui.techTab = d.tab || this.ui.techTab;
        this.render();
        break;
      }
      case "tech-unlock": {
        if (unlockTech(this.state, CONFIG, d.id || "")) {
          checkAchievements(this.state, CONFIG);
          SFX.play("unlock");
          this.toast("科技已解锁");
        }
        this.afterAction();
        break;
      }
      case "talent-open": {
        this.refs.menuOverlay.hidden = true;
        this.refs.settingsOverlay.hidden = true;
        this.refs.slotsOverlay.hidden = true;
        this.refs.achOverlay.hidden = true;
        this.refs.techOverlay.hidden = true;
        this.refs.talentOverlay.hidden = false;
        this.render();
        break;
      }
      case "talent-close": {
        this.refs.talentOverlay.hidden = true;
        this.refs.menuOverlay.hidden = false;
        this.render();
        break;
      }
      case "talent-spend": {
        if (talentSpendNode(CONFIG, d.id || "")) {
          SFX.play("unlock");
          this.toast("天赋已升级（下局生效）");
        }
        this.render();
        break;
      }
      case "ach-open": {
        this.refs.menuOverlay.hidden = true;
        this.refs.settingsOverlay.hidden = true;
        this.refs.slotsOverlay.hidden = true;
        this.refs.talentOverlay.hidden = true;
        this.refs.techOverlay.hidden = true;
        this.refs.achOverlay.hidden = false;
        this.render();
        break;
      }
      case "ach-close": {
        this.refs.achOverlay.hidden = true;
        this.refs.menuOverlay.hidden = false;
        this.render();
        break;
      }
      case "menu-open": {
        this.refs.techOverlay.hidden = true;
        this.refs.talentOverlay.hidden = true;
        this.refs.achOverlay.hidden = true;
        this.refs.settingsOverlay.hidden = true;
        this.refs.slotsOverlay.hidden = true;
        this.refs.menuOverlay.hidden = false;
        this.render();
        break;
      }
      case "menu-continue": {
        this.enterGame();
        break;
      }
      case "menu-close": {
        this.refs.menuOverlay.hidden = true;
        this.enterGame();
        break;
      }
      case "slots-open-load": {
        this.slotsFromGame = false;
        this.refs.menuOverlay.hidden = true;
        this.refs.settingsOverlay.hidden = true;
        this.refs.slotsOverlay.hidden = false;
        this.render();
        break;
      }
      case "slots-open-save": {
        this.slotsFromGame = true;
        this.refs.menuOverlay.hidden = true;
        this.refs.settingsOverlay.hidden = true;
        this.refs.techOverlay.hidden = true;
        this.refs.talentOverlay.hidden = true;
        this.refs.achOverlay.hidden = true;
        this.refs.slotsOverlay.hidden = false;
        this.render();
        break;
      }
      case "slots-close": {
        this.refs.slotsOverlay.hidden = true;
        if (this.slotsFromGame) {
          this.enterGame();
        } else {
          this.refs.menuOverlay.hidden = false;
          this.render();
        }
        break;
      }
      case "settings-open": {
        this.refs.menuOverlay.hidden = true;
        this.refs.slotsOverlay.hidden = true;
        this.refs.settingsOverlay.hidden = false;
        this.render();
        break;
      }
      case "settings-close": {
        this.refs.settingsOverlay.hidden = true;
        this.refs.menuOverlay.hidden = false;
        this.render();
        break;
      }
      case "settings-tab": {
        const next = d.tab;
        if (next === "display" || next === "audio" || next === "game" || next === "keys" || next === "about") {
          if (this.settingsTab !== next) {
            this.settingsTab = next;
            this.binding = null;
            this.render();
          }
        }
        break;
      }
      case "key-bind": {
        const key = d.key as KeyAction | undefined;
        if (!key) break;
        // 同一个键帽再点一次 = 取消等待。
        this.binding = this.binding === key ? null : key;
        this.render();
        break;
      }
      case "key-reset": {
        this.settings.keys = defaultKeyMap();
        this.binding = null;
        saveSettings(this.settings);
        this.render();
        this.toast(L("键位已恢复默认"));
        break;
      }
      case "settings-display": {
        const mode = d.mode === "windowed" ? "windowed" : "fullscreen";
        if (this.settings.display === mode) break;
        this.settings.display = mode;
        saveSettings(this.settings);
        void this.applyDisplayMode(true);
        this.render();
        break;
      }
      case "settings-lang": {
        const lang: Lang = d.lang === "en" ? "en" : "zh";
        if (this.settings.lang === lang) break;
        this.applyLang(lang);
        break;
      }
      case "quit-game": {
        SFX.play("card");
        this.refs.quitOverlay.hidden = false;
        this.render();
        break;
      }
      case "quit-confirm": {
        this.quitNow();
        break;
      }
      case "quit-cancel": {
        this.refs.quitOverlay.hidden = true;
        this.render();
        break;
      }
      case "settings-clear-saves": {
        if (!window.confirm(L("确定清空所有存档（含自动存档与三个存档槽）？此操作不可撤销。"))) return;
        rawRemove(NEW_SAVE_KEY);
        rawRemove(LEGACY_SAVE_KEY);
        SLOT_KEYS.forEach(k => { rawRemove(k); rawRemove(k + ".meta"); });
        this.hasAutoSave = false;
        this.toast("已清空所有存档");
        this.render();
        break;
      }
      case "event-option": {
        const idx = Number(d.index || 0);
        if (chooseEventOption(this.state, CONFIG, idx)) {
          advanceDay(this.state, CONFIG);
          SFX.play("card");
          this.afterAction();
        }
        break;
      }
      case "event-skip": {
        this.state.pendingEvent = null;
        advanceDay(this.state, CONFIG);
        this.afterAction();
        break;
      }
      case "zoom-in": {
        this.map.zoomBy(1.2);
        this.zoomLabelState();
        this.scheduleSave();
        break;
      }
      case "zoom-out": {
        this.map.zoomBy(1 / 1.2);
        this.zoomLabelState();
        this.scheduleSave();
        break;
      }
      case "zoom-fit": {
        this.map.zoomFit();
        this.state.mapZoom = this.map.getZoom();
        this.zoomLabelState();
        this.scheduleSave();
        break;
      }
      case "toggle-labels": {
        this.state.showRegionLabels = !this.state.showRegionLabels;
        this.map.setLabels(this.state.showRegionLabels);
        this.labelBtnState();
        this.scheduleSave();
        break;
      }
      default:
        break;
    }
  }

  private enterGame(): void {
    this.inGame = true;
    this.refs.menuOverlay.hidden = true;
    this.refs.settingsOverlay.hidden = true;
    this.refs.slotsOverlay.hidden = true;
    this.refs.techOverlay.hidden = true;
    this.refs.talentOverlay.hidden = true;
    this.refs.achOverlay.hidden = true;
    if (!this.hasAutoSave) this.scheduleSave();
    BGM.setEnabled(this.settings.music);
    this.render();
  }

  private startNew(): void {
    this.state = newGame(CONFIG);
    this.ui.buildCardId = null;
    this.ui.slotMenu = null;
    this.inGame = true;
    this.refs.techOverlay.hidden = true;
    this.refs.talentOverlay.hidden = true;
    this.refs.achOverlay.hidden = true;
    this.refs.settingsOverlay.hidden = true;
    this.refs.slotsOverlay.hidden = true;
    this.refs.menuOverlay.hidden = true;
    this.map.setState(this.state);
    this.map.zoomTo(this.config.map.defaultZoom);
    this.map.centerOnCell("c" + this.state.map.spawn.x + "_" + this.state.map.spawn.y);
    this.state.mapZoom = this.map.getZoom();
    this.hasAutoSave = true;
    saveGame(this.state);
    BGM.setEnabled(this.settings.music);
    this.toast(L("新的一局开始了"));
    this.render();
  }

  /** 切换界面语言：落盘 + 重建渲染用 config + 刷新静态文案 + 重绘。 */
  private applyLang(lang: Lang): void {
    this.settings.lang = lang;
    saveSettings(this.settings);
    setLang(lang);
    document.documentElement.dataset.lang = lang;
    this.config = localizeConfig(CONFIG, lang);
    this.map.setConfig(this.config);
    this.refreshStaticChrome();
    this.render();
  }

  /** 骨架里写死的中文（地图提示条、缩放按钮 tooltip）随语言刷新。 */
  private refreshStaticChrome(): void {
    this.refs.mapHint.textContent = L("滚轮缩放 · 拖动平移 · 点击选中/建造");
    const bar = this.refs.canvas.parentElement;
    if (!bar) return;
    const btn = (act: string) => bar.querySelector(`[data-act="${act}"]`) as HTMLElement | null;
    const set = (act: string, title: string, text?: string) => {
      const el = btn(act);
      if (!el) return;
      el.title = title;
      if (text !== undefined) el.textContent = text;
    };
    set("zoom-out", L("缩小"));
    set("zoom-in", L("放大"));
    set("zoom-fit", L("适应窗口，查看全图"), L("全"));
    set("toggle-labels", L("显示/隐藏区域名称"), L("名"));
  }

  /** 真正退出：先存档，再走 Electron 主进程；浏览器里退化为关闭标签页。 */
  private quitNow(): void {
    if (this.inGame) saveGame(this.state);
    const host = (window as unknown as { eplHost?: { quit?: () => void } }).eplHost;
    this.refs.quitOverlay.hidden = true;
    if (host && typeof host.quit === "function") {
      host.quit();
      return;
    }
    window.close();
    window.setTimeout(() => {
      this.toast(L("浏览器不允许脚本关闭标签页，请直接关掉这个网页"));
    }, 260);
  }

  /** 键位总入口：改键捕获 → Esc 回退 → 游戏内动作。 */
  private onKeydown = (e: KeyboardEvent): void => {
    // 1) 设置面板正在等新键：这一下按键就是绑定结果。
    if (this.binding) {
      e.preventDefault();
      e.stopPropagation();
      if (e.key === "Escape") {
        this.binding = null;
        this.render();
        return;
      }
      const code = e.code || "";
      if (!isBindableCode(code)) {
        this.toast(L("该键不可用"));
        return;
      }
      const action = this.binding;
      this.binding = null;
      this.settings.keys = assignKey(this.settings.keys, action, code);
      saveSettings(this.settings);
      this.render();
      this.toast(L("已绑定") + "：" + L(labelOfAction(action)) + " → " + keyLabel(code));
      return;
    }

    // 2) Esc：回退一层覆盖层 / 弹出退出确认。
    if (e.key === "Escape") {
      this.onEscape(e);
      return;
    }

    // 3) 输入框里打字不抢键（贷款金额、存档名等）。
    if (this.isTypingTarget(e.target)) return;
    // 带修饰键的组合留给系统（Ctrl+S / Alt+Tab 之类）。
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (!this.keysActive()) return;

    const code = e.code || "";
    const arrow = ARROW_PAN[code];
    if (arrow) {
      e.preventDefault();
      this.startPan(arrow);
      return;
    }
    const action = matchAction(this.settings.keys, code);
    if (!action) return;
    e.preventDefault();
    if (PAN_ACTIONS.indexOf(action) >= 0) {
      this.startPan(action);
      return;
    }
    this.runKeyAction(action);
  };

  private onKeyup = (e: KeyboardEvent): void => {
    const code = e.code || "";
    const action = ARROW_PAN[code] || matchAction(this.settings.keys, code);
    if (action) this.heldPans.delete(action);
  };

  /** 窗口失焦时松开所有平移键，避免「切出去回来还在飘」。 */
  private onBlur = (): void => {
    this.heldPans.clear();
  };

  /** 覆盖层 / 弹窗打开时不抢游戏键，只保留 Esc。 */
  private keysActive(): boolean {
    const r = this.refs;
    if (!r.menuOverlay.hidden || !r.settingsOverlay.hidden || !r.slotsOverlay.hidden) return false;
    if (!r.techOverlay.hidden || !r.talentOverlay.hidden || !r.achOverlay.hidden || !r.quitOverlay.hidden) return false;
    if (!this.inGame) return false;
    if (document.querySelector(".modal-back, .popover-mask")) return false;
    return true;
  }

  private isTypingTarget(t: EventTarget | null): boolean {
    const el = t as HTMLElement | null;
    if (!el || !el.tagName) return false;
    const tag = el.tagName.toLowerCase();
    if (tag === "input" || tag === "textarea" || tag === "select") return true;
    return el.isContentEditable === true;
  }

  /** 键盘平移：按住持续走，按帧步进（不依赖按键重复速率）。 */
  private startPan(action: KeyAction): void {
    this.heldPans.add(action);
    if (this.panRaf) return;
    this.panLast = performance.now();
    this.panRaf = requestAnimationFrame(this.stepPan);
  }

  private stepPan = (ts: number): void => {
    const dt = Math.max(0, Math.min(64, ts - this.panLast));
    this.panLast = ts;
    let dx = 0;
    let dy = 0;
    if (this.heldPans.has("panLeft")) dx -= 1;
    if (this.heldPans.has("panRight")) dx += 1;
    if (this.heldPans.has("panUp")) dy -= 1;
    if (this.heldPans.has("panDown")) dy += 1;
    if (!dx && !dy) { this.panRaf = 0; return; }
    const speed = 0.62; // 屏幕像素 / 毫秒 → 约 620px/s
    if (dx && dy) { dx *= 0.7071; dy *= 0.7071; } // 斜向不加速
    this.map.panBy(dx * speed * dt, dy * speed * dt);
    this.panRaf = requestAnimationFrame(this.stepPan);
  };

  /** 非平移类动作：复用界面上同名的按钮（按钮自带禁用条件与音效）。 */
  private runKeyAction(action: KeyAction): void {
    const sel = KEY_SELECTOR[action];
    if (!sel) return;
    const btn = document.querySelector(sel) as HTMLButtonElement | null;
    if (!btn || btn.disabled) {
      SFX.play("error");
      return;
    }
    btn.click();
  }

  private onEscape(e: KeyboardEvent): void {
    if (!this.refs.quitOverlay.hidden) {
      e.preventDefault();
      this.refs.quitOverlay.hidden = true;
      this.render();
      return;
    }
    if (this.state.phase === "event" && this.state.pendingEvent) return;
    const empty = {} as DOMStringMap;
    if (!this.refs.settingsOverlay.hidden) {
      e.preventDefault();
      this.act("settings-close", empty);
      return;
    }
    if (!this.refs.slotsOverlay.hidden) {
      e.preventDefault();
      this.act("slots-close", empty);
      return;
    }
    if (!this.refs.techOverlay.hidden) {
      e.preventDefault();
      this.act("tech-close", empty);
      return;
    }
    if (!this.refs.talentOverlay.hidden) {
      e.preventDefault();
      this.act("talent-close", empty);
      return;
    }
    if (!this.refs.achOverlay.hidden) {
      e.preventDefault();
      this.act("ach-close", empty);
      return;
    }
    e.preventDefault();
    this.refs.quitOverlay.hidden = false;
    this.render();
  }
}



