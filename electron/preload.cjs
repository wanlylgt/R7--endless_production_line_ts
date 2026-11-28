// 预加载脚本：只暴露宿主信息与「显示模式」这一个受控动作，不向页面注入任何文件/网络能力。
const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("eplHost", {
  version: process.env.npm_package_version || "0.0.1",
  platform: process.platform,
  isDesktop: true,
  // 页面只负责告知"要哪种模式"，真正的窗口切换由主进程执行。
  setDisplayMode: (mode) => ipcRenderer.send("epl:display", mode === "windowed" ? "windowed" : "fullscreen"),
  // 退出游戏（页面侧已先存档）。
  quit: () => ipcRenderer.send("epl:quit")
});
