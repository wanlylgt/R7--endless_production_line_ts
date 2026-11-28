import { defineConfig } from "vite";

export default defineConfig({
  // Electron 以 file:// 载入 dist/index.html，必须用相对路径。
  base: "./",
  server: {
    // 沙箱/Windows 下默认 localhost 会绑到 IPv6 ::1，导致 127.0.0.1 访问失败。
    host: "127.0.0.1",
    port: 5173,
    strictPort: false
  },
  build: { outDir: "dist", assetsDir: "assets" }
});
