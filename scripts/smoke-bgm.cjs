// BGM 音乐引擎端到端验证（需 vite dev 服务器，EPL_DEV_URL）。
// 用法：$env:EPL_DEV_URL="http://127.0.0.1:5180/"; npx electron scripts/smoke-bgm.cjs
const { app, BrowserWindow } = require("electron");
const path = require("node:path");
const fs = require("node:fs");

const URL = process.env.EPL_DEV_URL || "";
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

  await win.loadURL(URL);
  await wait(1500);

  const before = await win.webContents.executeJavaScript(`(() => {
    const b = window.__bgm;
    return { hasBgm: !!b, enabled: b ? b.isEnabled() : null, running: b ? b.isRunning() : null, state: b ? b.audioState() : null };
  })()`);

  // 模拟用户点击“开始新游戏”进入游戏，触发 BGM.setEnabled(true)。
  await win.webContents.executeJavaScript(`(() => { window.confirm = () => true; document.querySelector('#menuOverlay [data-act="new-game"]').click(); })()`);
  await wait(900);

  const after = await win.webContents.executeJavaScript(`(() => {
    const b = window.__bgm;
    return { enabled: b.isEnabled(), running: b.isRunning(), state: b.audioState(), inGame: window.__epl ? window.__epl.state.day : -1 };
  })()`);
  const img = await win.webContents.capturePage();
  fs.writeFileSync(path.join(outDir, "bgm-running.png"), img.toPNG());

  const ok = before.hasBgm && after.enabled && after.running && after.state === "running" && errors.length === 0;
  console.log("[bgm] before=" + JSON.stringify(before));
  console.log("[bgm] after=" + JSON.stringify(after));
  console.log(ok ? "[bgm] PASS" : "[bgm] FAIL errors=" + errors.join(" | "));

  win.destroy();
  setTimeout(() => app.exit(ok ? 0 : 1), 200);
});
