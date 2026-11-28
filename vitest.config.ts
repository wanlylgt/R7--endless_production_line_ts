import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // 只跑工程自己的测试，不扫描 skills/ 与 legacy/ 下的历史脚本。
    include: ["src/tests/**/*.test.ts"],
    environment: "node"
  }
});
