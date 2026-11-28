// 退出与语言冒烟：主菜单有退出按钮 / ESC 弹退出确认 / 设置里有语言分组且切换后界面变英文。
const { app, BrowserWindow } = require("electron");
const path = require("node:path");
const fs = require("node:fs");

process.on("uncaughtException", (e) => { console.error("[exit] UNCAUGHT", e); app.exit(2); });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const DEV = process.env.EPL_DEV_URL || "http://127.0.0.1:5180/";

app.whenReady().then(async () => {
  const outDir = path.join(__dirname, "..", ".screenshots");
  fs.mkdirSync(outDir, { recursive: true });
  const win = new BrowserWindow({
    width: 1440, height: 900, show: false,
    webPreferences: { offscreen: true, contextIsolation: true, nodeIntegration: false, sandbox: true }
  });
  await win.loadURL(DEV);
  await wait(900);
  await win.webContents.executeJavaScript("localStorage.clear(); true");
  await win.loadURL(DEV);
  await wait(1300);

  // 1) 主菜单有「退出游戏」按钮
  const menu = await win.webContents.executeJavaScript(`(() => {
    const el = document.querySelector('#menuOverlay');
    const btn = el && el.querySelector('[data-act="quit-game"]');
    return { visible: !!(el && !el.hidden), text: btn ? btn.textContent.trim() : null };
  })()`);

  // 2) ESC 弹出退出确认
  const escPanel = await win.webContents.executeJavaScript(`(() => {
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    const q = document.querySelector('#quitOverlay');
    return { shown: !!(q && !q.hidden), hasConfirm: !!(q && q.querySelector('[data-act="quit-confirm"]')) };
  })()`);
  await wait(300);
  const shot1 = await win.webContents.capturePage();
  fs.writeFileSync(path.join(outDir, "quit-confirm.png"), shot1.toPNG());

  // 3) 再按 ESC 应该取消（不退出）
  const escCancel = await win.webContents.executeJavaScript(`(() => {
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    const q = document.querySelector('#quitOverlay');
    return { hidden: !!(q && q.hidden) };
  })()`);

  // 4) 设置里有语言分组，点 English 后界面文案变英文
  await win.webContents.executeJavaScript(`(() => { document.querySelector('[data-act="settings-open"]').click(); return true; })()`);
  await wait(400);
  const settings = await win.webContents.executeJavaScript(`(() => {
    const groups = [...document.querySelectorAll('.settings-group')].map(g => g.textContent.trim());
    const btns = [...document.querySelectorAll('[data-act="settings-lang"]')].map(b => ({ lang: b.dataset.lang, on: b.classList.contains('active') }));
    return { groups, btns };
  })()`);
  const clicked = await win.webContents.executeJavaScript(`(() => {
    document.querySelector('[data-act="settings-lang"][data-lang="en"]').click();
    const raw = JSON.parse(localStorage.getItem('epl.settings') || '{}');
    return { lang: raw.lang };
  })()`);
  await wait(500);
  const shot2 = await win.webContents.capturePage();
  fs.writeFileSync(path.join(outDir, "settings-en.png"), shot2.toPNG());
  const en = await win.webContents.executeJavaScript(`(() => {
    const groups = [...document.querySelectorAll('.settings-group')].map(g => g.textContent.trim());
    const btns = [...document.querySelectorAll('[data-act="settings-lang"]')].map(b => ({ lang: b.dataset.lang, on: b.classList.contains('active') }));
    return { groups, btns };
  })()`);

  // 回到游戏看 HUD 是否英文
  await win.webContents.executeJavaScript(`(() => { document.querySelector('[data-act="settings-close"]').click(); document.querySelector('[data-act="new-game"]').click(); return true; })()`);
  await wait(900);
  const hud = await win.webContents.executeJavaScript(`(() => {
    const t = (el) => el ? el.textContent.replace(/\\s+/g, ' ').trim() : null;
    return {
      panelHeads: [...document.querySelectorAll('.panel-head h3')].map(h => h.textContent.replace(/\\s+/g, ' ').trim()),
      topDay: t(document.querySelector('.top-day')),
      topStats: t(document.querySelector('.top-stats')),
      settleBtn: t(document.querySelector('[data-act="settle"]')),
      hint: t(document.querySelector('#mapHint'))
    };
  })()`);
  const shot3 = await win.webContents.capturePage();
  fs.writeFileSync(path.join(outDir, "hud-en.png"), shot3.toPNG());

  // 切回中文
  const back = await win.webContents.executeJavaScript(`(() => {
    window.__epl['settings'].lang = 'zh';
    localStorage.setItem('epl.settings', JSON.stringify(Object.assign(JSON.parse(localStorage.getItem('epl.settings') || '{}'), { lang: 'zh' })));
    return true;
  })()`);

  const ok =
    menu.visible && !!menu.text &&
    escPanel.shown && escPanel.hasConfirm &&
    escCancel.hidden &&
    settings.groups.join(",") === "屏幕,语言,音乐,音效,存档" &&
    settings.btns.length === 2 && settings.btns.find(b => b.lang === "zh").on === true &&
    clicked.lang === "en" &&
    en.groups.join(",") === "Display,Language,Music,Sound Effects,Saves" &&
    en.btns.find(b => b.lang === "en").on === true &&
    hud.panelHeads.join("|").indexOf("Resources") >= 0 && hud.panelHeads.join("|").indexOf("Market") >= 0 &&
    /Turn\s+\d+/.test(hud.topDay || "") && (hud.settleBtn || "").indexOf("Settle") >= 0;

  console.log("[exit] menu=" + JSON.stringify(menu));
  console.log("[exit] escShown=" + JSON.stringify(escPanel) + " escCancel=" + JSON.stringify(escCancel));
  console.log("[exit] settings=" + JSON.stringify(settings) + " clicked=" + JSON.stringify(clicked));
  console.log("[exit] settingsEn=" + JSON.stringify(en));
  console.log("[exit] hud=" + JSON.stringify(hud));
  console.log(ok ? "[exit] PASS" : "[exit] FAIL");

  win.destroy();
  setTimeout(() => app.exit(ok ? 0 : 1), 200);
});

setTimeout(() => { console.log("[exit] TIMEOUT"); app.exit(3); }, 40000);
