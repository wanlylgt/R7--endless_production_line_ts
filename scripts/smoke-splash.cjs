// 启动画面（splash.html）验证：视频元素加载 + 无控制台错误。
// 用法：npx electron scripts/smoke-splash.cjs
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
    width: 800, height: 450, show: false,
    webPreferences: { offscreen: true, contextIsolation: true, nodeIntegration: false, sandbox: true }
  });
  win.webContents.on("console-message", (_e, level, message) => { if (level >= 2) errors.push(message); });
  win.webContents.on("did-fail-load", (_e, code, desc) => errors.push("did-fail-load " + code + " " + desc));

  await win.loadFile(path.join(__dirname, "..", "electron", "splash.html"));
  await wait(2500);

  const probe = await win.webContents.executeJavaScript(`(() => {
    const v = document.querySelector('video');
    return {
      title: document.title,
      hasVideo: !!v,
      src: v ? v.currentSrc || v.getAttribute('src') : '',
      readyState: v ? v.readyState : -1,
      duration: v && isFinite(v.duration) ? Math.round(v.duration * 10) / 10 : 0,
      videoWidth: v ? v.videoWidth : 0,
      videoHeight: v ? v.videoHeight : 0,
      paused: v ? v.paused : null,
      ended: v ? v.ended : null,
      loadingText: (document.querySelector('.loading') || {}).textContent || ''
    };
  })()`);

  const img = await win.webContents.capturePage();
  fs.writeFileSync(path.join(outDir, "splash.png"), img.toPNG());

  const ok =
    probe.hasVideo && probe.readyState >= 2 && probe.videoWidth > 0 &&
    /无尽产线/.test(probe.loadingText) && errors.length === 0;

  console.log("[splash] probe=" + JSON.stringify(probe));
  console.log(ok ? "[splash] PASS" : "[splash] FAIL errors=" + errors.join(" | "));

  win.destroy();
  setTimeout(() => app.exit(ok ? 0 : 1), 200);
});
