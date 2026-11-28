// 显示模式冒烟：设置面板有「屏幕」分组与两个模式按钮，点窗口模式后 display 落盘、按钮 active 跟着换。
const { app, BrowserWindow } = require("electron");
const path = require("node:path");
const fs = require("node:fs");

process.on("uncaughtException", (e) => { console.error("[disp] UNCAUGHT", e); app.exit(2); });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const DEV = process.env.EPL_DEV_URL || "http://127.0.0.1:5180/";

app.whenReady().then(async () => {
  const outDir = path.join(__dirname, "..", ".screenshots");
  fs.mkdirSync(outDir, { recursive: true });
  const win = new BrowserWindow({
    width: 1280, height: 840, show: false,
    webPreferences: { offscreen: true, contextIsolation: true, nodeIntegration: false, sandbox: true }
  });
  await win.loadURL(DEV);
  await wait(900);
  await win.webContents.executeJavaScript("localStorage.clear(); true");
  await win.loadURL(DEV);
  await wait(1200);

  // 进设置面板
  await win.webContents.executeJavaScript(`(() => {
    document.querySelector('[data-act="settings-open"]').click ? null : null;
    const b = document.querySelector('[data-act="settings-open"]');
    if (b) b.click();
    return true;
  })()`);
  await wait(500);

  const panel = await win.webContents.executeJavaScript(`(() => {
    const s = document.querySelector('[data-act="settings-overlay"]') || document.querySelector('.settings-panel').closest('.overlay') || document.querySelector('.settings-panel').parentElement;
    const groups = [...document.querySelectorAll('.settings-group')].map(g => g.textContent.trim());
    const btns = [...document.querySelectorAll('[data-act="settings-display"]')].map(b => ({
      mode: b.dataset.mode, text: b.textContent.trim(), active: b.classList.contains('active')
    }));
    return { groups, btns };
  })()`);

  const img1 = await win.webContents.capturePage();
  fs.writeFileSync(path.join(outDir, "settings-screen.png"), img1.toPNG());

  // 点「窗口模式」→ settings.display 落盘，两按钮 active 互换
  const clicked = await win.webContents.executeJavaScript(`(() => {
    const b = document.querySelector('[data-act="settings-display"][data-mode="windowed"]');
    if (!b) return { ok: false, err: 'no-btn' };
    b.click();
    const raw = JSON.parse(localStorage.getItem('epl.settings') || '{}');
    return { ok: true, display: raw.display };
  })()`);
  await wait(400);
  const after = await win.webContents.executeJavaScript(`(() => {
    const raw = JSON.parse(localStorage.getItem('epl.settings') || '{}');
    const btns = [...document.querySelectorAll('[data-act="settings-display"]')].map(b => ({
      mode: b.dataset.mode, active: b.classList.contains('active')
    }));
    return { display: raw.display, btns };
  })()`);

  const groupsOk = panel.groups.join(",") === "屏幕,语言,音乐,音效,存档";
  const btnOk = panel.btns.length === 2 && panel.btns.some(b => b.mode === "windowed") && panel.btns.some(b => b.mode === "fullscreen");
  const defaultFull = panel.btns.find(b => b.mode === "fullscreen").active === true;
  const persistOk = clicked.ok && clicked.display === "windowed" && after.display === "windowed";
  const toggleOk = after.btns.find(b => b.mode === "windowed").active === true && after.btns.find(b => b.mode === "fullscreen").active === false;
  const ok = groupsOk && btnOk && defaultFull && persistOk && toggleOk;

  console.log("[disp] groups=" + JSON.stringify(panel.groups) + " ok=" + groupsOk);
  console.log("[disp] btns=" + JSON.stringify(panel.btns));
  console.log("[disp] click=" + JSON.stringify(clicked) + " after=" + JSON.stringify(after));
  console.log(ok ? "[disp] PASS" : "[disp] FAIL");

  win.destroy();
  setTimeout(() => app.exit(ok ? 0 : 1), 200);
});

setTimeout(() => { console.log("[disp] TIMEOUT"); app.exit(3); }, 30000);
