// 预加载脚本：只暴露宿主信息、显示模式与退出这三个受控能力，不向页面注入任何文件/网络能力。
const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("eplHost", {
  version: process.env.npm_package_version || "1.0.0",
  platform: process.platform,
  isDesktop: true,
  // 页面只负责告知目标状态，真正的窗口切换由主进程执行；渲染分辨率由页面自己缩放，不经主进程。
  setDisplayMode: (mode) => ipcRenderer.send("epl:display", {
    mode: mode === "windowed" ? "windowed" : "fullscreen"
  }),
  // 退出游戏（页面侧已先存档）。
  quit: () => ipcRenderer.send("epl:quit")
});
