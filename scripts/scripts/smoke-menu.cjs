// 主菜单 / 设置 / 音乐 交互冒烟（生产 dist，离屏）。
// 用法：npx electron scripts/smoke-menu.cjs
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

  const probe = await win.webContents.executeJavaScript(`(() => {
    const menu = document.querySelector('#menuOverlay');
    const ach = document.querySelector('#achOverlay');
    const settings = document.querySelector('#settingsOverlay');
    const talent = document.querySelector('#talentOverlay');
    return {
      menuShown: menu && !menu.hidden,
      achHidden: ach && ach.hidden,
      settingsHidden: settings && settings.hidden,
      talentHidden: talent && talent.hidden,
      title: (document.querySelector('.menu-title-main') || {}).textContent || ''
    };
  })()`);

  // 1) 点成就 → 菜单应关闭、成就应打开。
  await win.webContents.executeJavaScript(`document.querySelector('#menuOverlay [data-act="ach-open"]').click()`);
  await wait(300);
  const achState = await win.webContents.executeJavaScript(`(() => ({
    menuHidden: document.querySelector('#menuOverlay').hidden,
    achShown: !document.querySelector('#achOverlay').hidden,
    hasTitle: /成就/.test(document.querySelector('#achOverlay').textContent)
  }))()`);
  const achImg = await win.webContents.capturePage();
  fs.writeFileSync(path.join(outDir, "menu-ach.png"), achImg.toPNG());

  // 2) 从成就返回菜单（点设置入口，先回菜单）。成就面板无“返回菜单”，直接重开菜单。
  await win.webContents.executeJavaScript(`document.querySelector('#achOverlay [data-act="ach-close"]').click()`);
  await win.webContents.executeJavaScript(`document.querySelector('#topbar [data-act="menu-open"]').click()`);
  await wait(300);

  // 3) 点设置 → 设置面板应打开。
  await win.webContents.executeJavaScript(`document.querySelector('#menuOverlay [data-act="settings-open"]').click()`);
  await wait(300);
  const settingsState = await win.webContents.executeJavaScript(`(() => {
    const s = document.querySelector('#settingsOverlay');
    return {
      menuHidden: document.querySelector('#menuOverlay').hidden,
      shown: !s.hidden,
      hasMusic: !!s.querySelector('[data-act="settings-music"]'),
      hasTrack: !!s.querySelector('[data-act="settings-track"]'),
      hasVolume: !!s.querySelector('[data-act="settings-volume"]'),
      hasClear: !!s.querySelector('[data-act="settings-clear-saves"]'),
      text: s.textContent.replace(/\\s+/g, ' ').trim().slice(0, 160)
    };
  })()`);
  const settingsImg = await win.webContents.capturePage();
  fs.writeFileSync(path.join(outDir, "menu-settings.png"), settingsImg.toPNG());

  // 4) 切音乐开关 / 曲风 / 音量，验证持久化。
  const musicBefore = await win.webContents.executeJavaScript(`!!(JSON.parse(localStorage.getItem('epl.settings') || '{}').music !== false)`);
  await win.webContents.executeJavaScript(`document.querySelector('#settingsOverlay [data-act="settings-music"]').click()`);
  await wait(200);
  await win.webContents.executeJavaScript(`(() => {
    const sel = document.querySelector('#settingsOverlay [data-act="settings-track"]');
    sel.value = 'industrial';
    sel.dispatchEvent(new Event('change', { bubbles: true }));
    const vol = document.querySelector('#settingsOverlay [data-act="settings-volume"]');
    vol.value = '72';
    vol.dispatchEvent(new Event('input', { bubbles: true }));
  })()`);
  await wait(300);
  const persisted = await win.webContents.executeJavaScript(`JSON.parse(localStorage.getItem('epl.settings') || 'null')`);

  // 5) 返回菜单 → 主菜单应重新显示。
  await win.webContents.executeJavaScript(`document.querySelector('#settingsOverlay [data-act="settings-close"]').click()`);
  await wait(300);
  const backMenu = await win.webContents.executeJavaScript(`!document.querySelector('#menuOverlay').hidden && document.querySelector('#settingsOverlay').hidden`);

  // 6) 点天赋 → 天赋应直接打开（不再需要先关菜单）。
  await win.webContents.executeJavaScript(`document.querySelector('#menuOverlay [data-act="talent-open"]').click()`);
  await wait(300);
  const talentState = await win.webContents.executeJavaScript(`(() => ({
    menuHidden: document.querySelector('#menuOverlay').hidden,
    talentShown: !document.querySelector('#talentOverlay').hidden,
    hasTitle: /天赋/.test(document.querySelector('#talentOverlay').textContent)
  }))()`);
  const talentImg = await win.webContents.capturePage();
  fs.writeFileSync(path.join(outDir, "menu-talent.png"), talentImg.toPNG());

  const ok =
    probe.menuShown && probe.title === "无尽产线" &&
    achState.menuHidden && achState.achShown && achState.hasTitle &&
    settingsState.menuHidden && settingsState.shown && settingsState.hasMusic && settingsState.hasTrack && settingsState.hasVolume && settingsState.hasClear &&
    persisted && persisted.music === !musicBefore && persisted.track === "industrial" && persisted.volume === 72 &&
    backMenu &&
    talentState.menuHidden && talentState.talentShown && talentState.hasTitle &&
    errors.length === 0;

  console.log("[menu] probe=" + JSON.stringify(probe));
  console.log("[menu] ach=" + JSON.stringify(achState));
  console.log("[menu] settings=" + JSON.stringify(settingsState));
  console.log("[menu] persisted=" + JSON.stringify(persisted));
  console.log("[menu] backMenu=" + backMenu);
  console.log("[menu] talent=" + JSON.stringify(talentState));
  console.log(ok ? "[menu] PASS" : "[menu] FAIL errors=" + errors.join(" | "));

  win.destroy();
  setTimeout(() => app.exit(ok ? 0 : 1), 200);
});
