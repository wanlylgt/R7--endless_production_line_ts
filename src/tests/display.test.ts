import { describe, expect, it } from "vitest";
import {
  DEFAULT_RESOLUTION, RESOLUTION_AUTO, normalizeResolution, parseResolution,
  renderScale, resolutionOptions
} from "../ui/display";
import { loadSettings } from "../save/settings";
import { renderSettingsOverlay } from "../ui/overlays";
import { setLang } from "../i18n";

describe("屏幕：渲染分辨率档位", () => {
  it("默认跟随窗口，老存档的窗口尺寸语义会被迁移掉", () => {
    expect(DEFAULT_RESOLUTION).toBe(RESOLUTION_AUTO);
    expect(loadSettings().resolution).toBe(RESOLUTION_AUTO);
    expect(normalizeResolution(undefined)).toBe(RESOLUTION_AUTO);
    expect(normalizeResolution("1920×1080")).toBe(RESOLUTION_AUTO);
    expect(normalizeResolution("800x600")).toBe(RESOLUTION_AUTO);
    expect(normalizeResolution("99999x10")).toBe(RESOLUTION_AUTO);
    // 旧语义（没有 resolutionVersion）里的 1280x720 是「窗口尺寸」，读进来要变回跟随窗口。
    expect(loadSettings().resolutionVersion).toBe(2);
  });

  it("合法档位保留，auto 与固定档位能区分开", () => {
    expect(normalizeResolution("1920x1080")).toBe("1920x1080");
    expect(normalizeResolution(" 1600x900 ")).toBe("1600x900");
    expect(normalizeResolution(RESOLUTION_AUTO)).toBe(RESOLUTION_AUTO);
    expect(parseResolution("1920x1080")).toEqual({ width: 1920, height: 1080 });
    expect(parseResolution(RESOLUTION_AUTO)).toBeNull();
  });

  it("等比缩放取短边比，保证整屏可见不变形", () => {
    // 16:9 画面放进 16:9 窗口 → 刚好铺满
    expect(renderScale("1920x1080", 2560, 1440)).toEqual({ width: 1920, height: 1080, scale: 1.3333 });
    // 窗口比画面小 → 缩小
    expect(renderScale("1920x1080", 1280, 720)).toEqual({ width: 1920, height: 1080, scale: 0.6667 });
    // 4:3 窗口里按短边缩，左右留边
    expect(renderScale("1920x1080", 1600, 1200)).toEqual({ width: 1920, height: 1080, scale: 0.8333 });
    // 跟随窗口不缩放
    expect(renderScale(RESOLUTION_AUTO, 2560, 1440)).toBeNull();
    expect(renderScale("乱写", 2560, 1440)).toBeNull();
  });

  it("只列出不超过显示器的档位，并保留合法的已选值", () => {
    expect(resolutionOptions(RESOLUTION_AUTO, 1920, 1080).map(r => `${r.width}x${r.height}`)).toEqual([
      "960x540", "1280x720", "1366x768", "1600x900", "1920x1080"
    ]);
    expect(resolutionOptions("2560x1440", 1920, 1080).at(-1)).toEqual({ width: 2560, height: 1440 });
    expect(resolutionOptions("1280x720", 1280, 720).some(r => r.width > 1280 || r.height > 720)).toBe(false);
  });
});

describe("屏幕：设置行", () => {
  it("渲染分辨率与窗口大小无关，全屏时也不该被禁用", () => {
    const html = renderSettingsOverlay({ ...loadSettings(), display: "fullscreen", resolution: "1280x720" }, null, "display");
    expect(html).toContain("渲染分辨率");
    expect(html).toContain('data-act="settings-resolution"');
    expect(html).not.toContain('data-act="settings-resolution" disabled');
    expect(html).toContain('value="1280x720" selected');
    expect(html).toContain('value="auto"');
  });

  it("跟随窗口时选中 auto 档", () => {
    const html = renderSettingsOverlay({ ...loadSettings(), display: "windowed", resolution: RESOLUTION_AUTO }, null, "display");
    expect(html).toContain('value="auto" selected');
    expect(html).toContain("跟随窗口");
  });

  it("英文模式使用 Render resolution 与 Match window", () => {
    setLang("en");
    const html = renderSettingsOverlay({ ...loadSettings(), display: "fullscreen" }, null, "display");
    expect(html).toContain("Render resolution");
    expect(html).toContain("Match window");
    setLang("zh");
  });
});
