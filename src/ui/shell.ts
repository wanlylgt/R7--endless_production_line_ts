// 阶段 5：主界面骨架（索引层只放容器，不写规则）。
import { L } from "../i18n";

export interface ShellRefs {
  topbar: HTMLElement;
  assets: HTMLElement;
  market: HTMLElement;
  finance: HTMLElement;
  hand: HTMLElement;
  artifacts: HTMLElement;
  orders: HTMLElement;
  log: HTMLElement;
  tileDetail: HTMLElement;
  canvas: HTMLCanvasElement;
  modalRoot: HTMLElement;
  slotRoot: HTMLElement;
  techOverlay: HTMLElement;
  talentOverlay: HTMLElement;
  achOverlay: HTMLElement;
  menuOverlay: HTMLElement;
  settingsOverlay: HTMLElement;
  slotsOverlay: HTMLElement;
  quitOverlay: HTMLElement;
  zoomLabel: HTMLElement;
  labelBtn: HTMLElement;
  mapHint: HTMLElement;
}

export const SHELL = `
<div class="app">
  <header class="topbar" id="topbar"></header>
  <div class="layout">
    <aside class="col left">
      <section class="panel" id="assets"></section>
      <section class="panel" id="market"></section>
      <section class="panel" id="finance"></section>
    </aside>
    <main class="col center">
      <div class="map-wrap">
        <canvas id="mapCanvas"></canvas>
        <div class="map-hint" id="mapHint">${L("滚轮缩放 · 拖动平移 · 点击选中/建造")}</div>
        <div class="zoom-bar">
          <button class="mini" data-act="zoom-out" title="${L("缩小")}">−</button>
          <span id="zoomLabel">70%</span>
          <button class="mini" data-act="zoom-in" title="${L("放大")}">＋</button>
          <button class="mini" data-act="zoom-fit" title="${L("适应窗口，查看全图")}">${L("全")}</button>
          <button class="mini" id="labelBtn" data-act="toggle-labels" title="${L("显示/隐藏区域名称")}">${L("名")}</button>
        </div>
      </div>
      <section class="tile-detail" id="tileDetail"></section>
    </main>
    <aside class="col right">
      <section class="panel" id="handPanel"></section>
      <section class="panel" id="artifactPanel"></section>
      <section class="panel" id="orders"></section>
      <section class="panel grow" id="log"></section>
    </aside>
  </div>
</div>
<div id="modalRoot"></div>
<div id="slotRoot"></div>
`;

// 全屏覆盖层挂到 body 而不是游戏画面里：渲染分辨率只缩放画面，设置/菜单这类整屏层要按窗口原生像素排。
const OVERLAYS = `
<div id="techOverlay" class="overlay" hidden></div>
<div id="talentOverlay" class="overlay" hidden></div>
<div id="achOverlay" class="overlay" hidden></div>
<div id="settingsOverlay" class="overlay" hidden></div>
<div id="slotsOverlay" class="overlay" hidden></div>
<div id="menuOverlay" class="overlay" hidden></div>
<div id="quitOverlay" class="overlay" hidden></div>
`;

export function mountShell(root: HTMLElement): ShellRefs {
  root.innerHTML = SHELL;
  document.body.insertAdjacentHTML("beforeend", OVERLAYS);
  const $ = (id: string): HTMLElement => {
    const el = document.getElementById(id);
    if (!el) throw new Error("缺少界面元素: " + id);
    return el;
  };
  return {
    topbar: $("topbar"),
    assets: $("assets"),
    market: $("market"),
    finance: $("finance"),
    hand: $("handPanel"),
    artifacts: $("artifactPanel"),
    orders: $("orders"),
    log: $("log"),
    tileDetail: $("tileDetail"),
    canvas: $("mapCanvas") as HTMLCanvasElement,
    modalRoot: $("modalRoot"),
    slotRoot: $("slotRoot"),
    techOverlay: $("techOverlay"),
    talentOverlay: $("talentOverlay"),
    achOverlay: $("achOverlay"),
    settingsOverlay: $("settingsOverlay"),
    slotsOverlay: $("slotsOverlay"),
    menuOverlay: $("menuOverlay"),
    quitOverlay: $("quitOverlay"),
    zoomLabel: $("zoomLabel"),
    labelBtn: $("labelBtn"),
    mapHint: $("mapHint")
  };
}
