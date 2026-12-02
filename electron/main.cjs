// Electron 主进程（阶段 7）：窗口、本地文件加载与启动画面（splash），不含任何玩法逻辑。
const { app, BrowserWindow, shell, ipcMain } = require("electron");
const path = require("node:path");

// 开发模式：设置 EPL_DEV_URL 指向 vite 开发服务器（如 http://127.0.0.1:5173）。
const DEV_URL = process.env.EPL_DEV_URL || "";

// 启动画面最短停留时间（毫秒）：覆盖主窗口冷启动，避免白屏/黑屏一闪。
const MIN_SPLASH_MS = 2600;

function createSplash() {
  const splash = new BrowserWindow({
    width: 800,
    height: 450,
    frame: false,
    resizable: false,
    movable: true,
    alwaysOnTop: true,
    skipTaskbar: true,
    backgroundColor: "#0b1220",
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false
    }
  });
  splash.loadFile(path.join(__dirname, "splash.html"));
  return splash;
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 840,
    minWidth: 960,
    minHeight: 540,
    backgroundColor: "#0b1220",
    title: "无尽产线",
    icon: path.join(__dirname, "icon.ico"),
    autoHideMenuBar: true,
    show: false,
    // 默认全屏；页面加载后会按设置里的「显示模式」再校正一次（窗口模式会退出全屏）。
    fullscreen: true,
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false
    }
  });

  // 主窗口在 splash 之后由 whenReady 里的延迟逻辑统一显示，这里不立即 show。
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/i.test(url)) shell.openExternal(url);
    return { action: "deny" };
  });

  if (DEV_URL) {
    win.loadURL(DEV_URL);
  } else {
    win.loadFile(path.join(__dirname, "..", "dist", "index.html"));
  }
  return win;
}


app.whenReady().then(() => {
  // 设置里的「屏幕」区：只切全屏/窗口，不碰窗口尺寸——渲染分辨率由页面自己等比缩放。
  ipcMain.on("epl:display", (event, payload) => {
    const w = BrowserWindow.fromWebContents(event.sender);
    if (!w || w.isDestroyed()) return;
    const mode = typeof payload === "string" ? payload : payload && payload.mode;
    const wantFull = mode !== "windowed";
    if (wantFull !== w.isFullScreen()) w.setFullScreen(wantFull);
  });

  // 「退出游戏」/ ESC 确认退出：页面已自行存档，这里直接结束进程。
  ipcMain.on("epl:quit", () => {
    app.quit();
  });

  const startedAt = Date.now();
  const splash = createSplash();
  const win = createWindow();

  // 主窗口就绪后，再补足 splash 最短停留时间，随后切换到主窗口。
  win.once("ready-to-show", () => {
    const elapsed = Date.now() - startedAt;
    const delay = Math.max(0, MIN_SPLASH_MS - elapsed);
    setTimeout(() => {
      if (!win.isDestroyed()) win.show();
      if (!splash.isDestroyed()) splash.close();
    }, delay);
  });

  // 主窗口加载失败也不能卡在启动画面：超时兜底切换到主窗口。
  setTimeout(() => {
    if (!win.isDestroyed() && !win.isVisible()) win.show();
    if (!splash.isDestroyed()) splash.close();
  }, MIN_SPLASH_MS + 8000);

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
