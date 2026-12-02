// 渲染分辨率：画面按选定逻辑分辨率布局，再等比缩放贴合窗口——只改渲染，不动窗口尺寸，也不冒充修改显示器物理分辨率。

/** 跟随窗口：不缩放，UI 用真实窗口像素布局（默认）。 */
export const RESOLUTION_AUTO = "auto";
export const DEFAULT_RESOLUTION = RESOLUTION_AUTO;

export interface Resolution {
  width: number;
  height: number;
}

const PRESETS: readonly Resolution[] = [
  { width: 960, height: 540 },
  { width: 1280, height: 720 },
  { width: 1366, height: 768 },
  { width: 1600, height: 900 },
  { width: 1920, height: 1080 },
  { width: 2560, height: 1440 },
  { width: 3840, height: 2160 }
];

function parse(value: unknown): Resolution | null {
  if (typeof value !== "string") return null;
  const m = /^(\d{3,4})x(\d{3,4})$/.exec(value.trim());
  if (!m) return null;
  const width = Number(m[1]);
  const height = Number(m[2]);
  if (width < 960 || width > 7680 || height < 540 || height > 4320) return null;
  return { width, height };
}

export function normalizeResolution(value: unknown): string {
  if (value === RESOLUTION_AUTO) return RESOLUTION_AUTO;
  const r = parse(value);
  return r ? `${r.width}x${r.height}` : RESOLUTION_AUTO;
}

/** 固定档位返回逻辑分辨率；跟随窗口（auto）返回 null。 */
export function parseResolution(value: unknown): Resolution | null {
  return parse(normalizeResolution(value));
}

/**
 * 固定档位下的等比缩放：逻辑分辨率 → 当前窗口，取短边比，保证整屏可见、居中、不变形。
 * auto 返回 null，表示按窗口原生像素渲染。
 */
export function renderScale(
  value: unknown,
  viewWidth: number,
  viewHeight: number
): { width: number; height: number; scale: number } | null {
  const r = parseResolution(value);
  if (!r) return null;
  const vw = Number.isFinite(viewWidth) && viewWidth > 0 ? viewWidth : r.width;
  const vh = Number.isFinite(viewHeight) && viewHeight > 0 ? viewHeight : r.height;
  // 保留 4 位小数，避免浮点噪声写进 style 造成每帧抖动。
  const scale = Math.max(0.05, Math.round(Math.min(vw / r.width, vh / r.height) * 1e4) / 1e4);
  return { width: r.width, height: r.height, scale };
}

/** 只列出不超过当前显示器逻辑尺寸的档位；存档里的合法自定义档位始终保留。 */
export function resolutionOptions(current: unknown, screenWidth: number, screenHeight: number): Resolution[] {
  const selected = parseResolution(current);
  const sw = Number.isFinite(screenWidth) && screenWidth > 0 ? screenWidth : 1920;
  const sh = Number.isFinite(screenHeight) && screenHeight > 0 ? screenHeight : 1080;
  const list = PRESETS.filter(r => r.width <= sw && r.height <= sh);
  if (selected && !list.some(r => r.width === selected.width && r.height === selected.height)) list.push(selected);
  if (list.length === 0 && selected) list.push(selected);
  return list.sort((a, b) => a.width * a.height - b.width * b.height);
}
