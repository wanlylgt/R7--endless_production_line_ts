// 阶段 4：资源图片 URL（Vite 资产管线；构建后自动带哈希并随包分发）。
const modules = import.meta.glob("../../assets/*.{png,jpg}", {
  eager: true,
  query: "?url",
  import: "default"
}) as Record<string, string>;

const urls: Record<string, string> = {};
Object.keys(modules).forEach(path => {
  const file = path.split("/").pop() || "";
  const key = file.replace(/\.(png|jpg)$/i, "");
  urls[key] = modules[path];
});

export function assetUrl(key: string): string | null {
  return urls[key] || null;
}
