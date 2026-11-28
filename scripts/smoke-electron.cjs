// 阶段 8：Electron 端到端冒烟（离屏渲染，无需人工看窗）。
// 用法：npx electron scripts/smoke-electron.cjs
const { app, BrowserWindow } = require("electron");
const path = require("node:path");
const fs = require("node:fs");

app.disableHardwareAcceleration();

app.whenReady().then(async () => {
  const outDir = path.join(__dirname, "..", ".screenshots");
  fs.mkdirSync(outDir, { recursive: true });
  const errors = [];

  const win = new BrowserWindow({
    width: 1280,
    height: 840,
    show: false,
    webPreferences: { offscreen: true, contextIsolation: true, nodeIntegration: false, sandbox: true }
  });

  win.webContents.on("console-message", (_e, level, message) => {
    if (level >= 2) errors.push(message);
  });
  win.webContents.on("did-fail-load", (_e, code, desc) => errors.push("did-fail-load " + code + " " + desc));

  await win.loadFile(path.join(__dirname, "..", "dist", "index.html"));
  await new Promise(r => setTimeout(r, 1800));

  const probe = await win.webContents.executeJavaScript(`(() => {
    const top = document.querySelector('.top-day');
    const canvas = document.querySelector('#mapCanvas');
    return {
      title: document.title,
      day: top ? top.textContent.replace(/\\s+/g, ' ').trim() : '',
      assetCount: document.querySelectorAll('.asset').length,
      cardCount: document.querySelectorAll('.card').length,
      buttonCount: document.querySelectorAll('[data-act]').length,
      canvasW: canvas ? canvas.width : 0,
      canvasH: canvas ? canvas.height : 0,
      empty: !document.querySelector('#app').children.length
    };
  })()`);

  const img = await win.webContents.capturePage();
  fs.writeFileSync(path.join(outDir, "electron-smoke.png"), img.toPNG());

  const problems = [];
  if (probe.empty) problems.push("根容器为空（界面未挂载）");
  if (!probe.day.includes("第")) problems.push("顶栏未渲染回合信息");
  if (probe.assetCount < 15) problems.push("资源条目不足: " + probe.assetCount);
  if (probe.cardCount < 1) problems.push("手牌未渲染");
  if (probe.canvasW < 400) problems.push("地图画布尺寸异常: " + probe.canvasW);
  if (errors.length) problems.push("控制台错误: " + errors.join(" | "));

  console.log("[smoke] probe=" + JSON.stringify(probe));
  console.log("[smoke] shot=" + path.join(outDir, "electron-smoke.png"));
  console.log(problems.length ? "[smoke] FAIL " + problems.join("; ") : "[smoke] PASS");

  const code = problems.length ? 1 : 0;
  win.destroy();
  setTimeout(() => app.exit(code), 200);
});
