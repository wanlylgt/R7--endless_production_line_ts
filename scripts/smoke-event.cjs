// 阶段 8 补测：事件弹窗端到端（需先启动 vite 开发服务器）。
// 用法：$env:EPL_DEV_URL="http://127.0.0.1:5180/"; npx electron scripts/smoke-event.cjs
const { app, BrowserWindow } = require("electron");
const path = require("node:path");
const fs = require("node:fs");

const URL = process.env.EPL_DEV_URL || "";
app.disableHardwareAcceleration();

if (!URL) {
  console.error("[event] 缺少 EPL_DEV_URL");
  app.exit(2);
}

const wait = ms => new Promise(r => setTimeout(r, ms));

app.whenReady().then(async () => {
  const outDir = path.join(__dirname, "..", ".screenshots");
  fs.mkdirSync(outDir, { recursive: true });
  const win = new BrowserWindow({
    width: 1280, height: 840, show: false,
    webPreferences: { offscreen: true, contextIsolation: true, nodeIntegration: false, sandbox: true }
  });
  const errors = [];
  win.webContents.on("console-message", (_e, level, message) => { if (level >= 2) errors.push(message); });

  await win.loadURL(URL);
  await wait(1800);

  const hook = await win.webContents.executeJavaScript("!!window.__epl");
  if (!hook) {
    console.log("[event] FAIL 未找到 window.__epl（确认用 dev 模式启动 vite）");
    win.destroy();
    return app.exit(1);
  }

  // 造一个必触发事件的局面：第 22 回合 + 连空 10 次 + 足够金币。
  await win.webContents.executeJavaScript(`(() => {
    const s = window.__epl.state;
    s.day = 22; s.coins = 60; s.eventStreak = 10; s.phase = "day"; s.lastSummary = null; s.gameOver = false;
    window.__epl.render();
    return s.day;
  })()`);
  await wait(300);

  await win.webContents.executeJavaScript(`document.querySelector('[data-act="settle"]').click()`);
  await wait(500);
  await win.webContents.executeJavaScript(`document.querySelector('[data-act="continue"]').click()`);
  await wait(600);

  const modal = await win.webContents.executeJavaScript(`(() => {
    const root = document.querySelector('#modalRoot');
    const opts = root.querySelectorAll('[data-act="event-option"]');
    return { text: root.textContent.replace(/\\s+/g, ' ').trim().slice(0, 220), options: opts.length, phase: window.__epl.state.phase };
  })()`);

  if (modal.options < 1) {
    console.log("[event] FAIL 未出现事件选项 modal=" + JSON.stringify(modal));
    win.destroy();
    return app.exit(1);
  }

  const img1 = await win.webContents.capturePage();
  fs.writeFileSync(path.join(outDir, "event-modal.png"), img1.toPNG());

  await win.webContents.executeJavaScript(`(() => {
    const btns = Array.from(document.querySelectorAll('#modalRoot .evt-opt'));
    const free = btns.find(b => !b.disabled) || btns[0];
    if (free) free.click();
    return btns.length;
  })()`);
  await wait(700);

  const after = await win.webContents.executeJavaScript(`(() => {
    const s = window.__epl.state;
    return { phase: s.phase, day: s.day, coins: s.coins, modalText: document.querySelector('#modalRoot').textContent.replace(/\\s+/g, ' ').trim().slice(0, 160) };
  })()`);
  const img2 = await win.webContents.capturePage();
  fs.writeFileSync(path.join(outDir, "event-after.png"), img2.toPNG());

  const ok = modal.options >= 1 && modal.phase === "event" && after.phase !== "event" && errors.length === 0;
  console.log("[event] modal=" + JSON.stringify(modal));
  console.log("[event] after=" + JSON.stringify(after));
  console.log("[event] screenshots=.screenshots/event-modal.png,event-after.png");
  console.log(ok ? "[event] PASS" : "[event] FAIL errors=" + errors.join(" | "));

  win.destroy();
  setTimeout(() => app.exit(ok ? 0 : 1), 200);
});
