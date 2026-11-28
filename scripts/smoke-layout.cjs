// 界面拆分 + 地图缩放按钮 验证（生产 dist，离屏）。
// 用法：npx electron scripts/smoke-layout.cjs
const { app, BrowserWindow } = require("electron");
const path = require("node:path");
const fs = require("node:fs");

app.disableHardwareAcceleration();
const wait = ms => new Promise(r => setTimeout(r, ms));

app.whenReady().then(async () => {
  const outDir = path.join(__dirname, "..", ".screenshots");
  fs.mkdirSync(outDir, { recursive: true });
  const errors = [];
  const win = new BrowserWindow({
    width: 1280, height: 840, show: false,
    webPreferences: { offscreen: true, contextIsolation: true, nodeIntegration: false, sandbox: true }
  });
  win.webContents.on("console-message", (_e, level, message) => { if (level >= 2) errors.push(message); });

  await win.loadFile(path.join(__dirname, "..", "dist", "index.html"));
  await wait(1500);

  // 1) 主菜单按钮应精简为 6 项，无内嵌存档槽。
  const menu = await win.webContents.executeJavaScript(`(() => {
    const m = document.querySelector('#menuOverlay');
    return {
      shown: !m.hidden,
      hasContinue: !!m.querySelector('[data-act="menu-continue"]'),
      hasNew: !!m.querySelector('[data-act="new-game"]'),
      hasLoad: !!m.querySelector('[data-act="slots-open-load"]'),
      hasAch: !!m.querySelector('[data-act="ach-open"]'),
      hasTalent: !!m.querySelector('[data-act="talent-open"]'),
      hasSettings: !!m.querySelector('[data-act="settings-open"]'),
      slotCount: m.querySelectorAll('.menu-slot').length,
      btnCount: m.querySelectorAll('.menu-btn').length
    };
  })()`);
  const menuImg = await win.webContents.capturePage();
  fs.writeFileSync(path.join(outDir, "layout-menu.png"), menuImg.toPNG());

  // 2) 点“读取存档” → 独立存档槽界面。
  await win.webContents.executeJavaScript(`document.querySelector('#menuOverlay [data-act="slots-open-load"]').click()`);
  await wait(300);
  const slots = await win.webContents.executeJavaScript(`(() => {
    const s = document.querySelector('#slotsOverlay');
    return {
      menuHidden: document.querySelector('#menuOverlay').hidden,
      shown: !s.hidden,
      slotCount: s.querySelectorAll('.menu-slot').length,
      hasBack: !!s.querySelector('[data-act="slots-close"]'),
      hasTitle: /存档槽/.test(s.textContent)
    };
  })()`);
  const slotsImg = await win.webContents.capturePage();
  fs.writeFileSync(path.join(outDir, "layout-slots.png"), slotsImg.toPNG());

  // 3) 返回 → 主菜单。
  await win.webContents.executeJavaScript(`document.querySelector('#slotsOverlay [data-act="slots-close"]').click()`);
  await wait(300);
  const backMenu = await win.webContents.executeJavaScript(`!document.querySelector('#menuOverlay').hidden && document.querySelector('#slotsOverlay').hidden`);

  // 4) 开始新游戏 → 进入游戏，验证地图右下角 +/− 缩放按钮。
  await win.webContents.executeJavaScript(`(() => { window.confirm = () => true; document.querySelector('#menuOverlay [data-act="new-game"]').click(); })()`);
  await wait(900);
  const layout = await win.webContents.executeJavaScript(`(() => {
    const zb = document.querySelector('.zoom-bar');
    const r = zb ? zb.getBoundingClientRect() : null;
    const zoomIn = document.querySelector('[data-act="zoom-in"]');
    const zoomOut = document.querySelector('[data-act="zoom-out"]');
    return {
      menuHidden: document.querySelector('#menuOverlay').hidden,
      hasZoomIn: !!zoomIn,
      hasZoomOut: !!zoomOut,
      zoomBarRight: r ? Math.round(window.innerWidth - r.right) : -1,
      zoomBarBottom: r ? Math.round(window.innerHeight - r.bottom) : -1,
      zoomBtns: zb ? zb.querySelectorAll('button').length : 0,
      topActions: document.querySelector('.top-actions') ? document.querySelector('.top-actions').textContent.replace(/\\s+/g, ' ').trim() : ''
    };
  })()`);
  const gameImg = await win.webContents.capturePage();
  fs.writeFileSync(path.join(outDir, "layout-game.png"), gameImg.toPNG());

  const ok =
    menu.shown && menu.hasContinue && menu.hasNew && menu.hasLoad && menu.hasAch && menu.hasTalent && menu.hasSettings &&
    menu.slotCount === 0 && menu.btnCount === 6 &&
    slots.menuHidden && slots.shown && slots.slotCount === 3 && slots.hasBack && slots.hasTitle &&
    backMenu &&
    layout.menuHidden && layout.hasZoomIn && layout.hasZoomOut && layout.zoomBtns >= 4 &&
    layout.zoomBarRight <= 60 && layout.zoomBarBottom >= 100 && layout.zoomBarBottom <= 220 &&
    !/天赋|成就/.test(layout.topActions) && /保存|科技树/.test(layout.topActions) &&
    errors.length === 0;

  console.log("[layout] menu=" + JSON.stringify(menu));
  console.log("[layout] slots=" + JSON.stringify(slots));
  console.log("[layout] backMenu=" + backMenu);
  console.log("[layout] game=" + JSON.stringify(layout));
  console.log(ok ? "[layout] PASS" : "[layout] FAIL errors=" + errors.join(" | "));

  win.destroy();
  setTimeout(() => app.exit(ok ? 0 : 1), 200);
});
