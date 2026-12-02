import { describe, expect, it } from "vitest";
import { loadSettings } from "../save/settings";
import { renderMenuOverlay, renderSettingsOverlay } from "../ui/overlays";
import { ABOUT } from "../ui/about";
import { setLang } from "../i18n";

describe("设置·详情页", () => {
  const html = renderSettingsOverlay(loadSettings(), null, "about");

  it("六项信息齐全，发行商署名为 WanlyLGT", () => {
    for (const label of ["更新时间", "游戏大小", "发行商", "最低配置", "权限说明", "适龄提醒"]) {
      expect(html).toContain(label);
    }
    expect(html).toContain("WanlyLGT");
    expect(html).toContain(ABOUT.version);
  });

  it("每个条目都有独立图标，适龄提醒用 12+ 评级徽标", () => {
    const icons = html.match(/class="det-ico [a-z]+"/g) ?? [];
    expect(icons).toHaveLength(6);
    expect(html).toContain('<span class="age-badge"');
    expect(html).toContain("12+");
  });

  it("标签栏里详情页是独立入口，且默认可被点亮切换", () => {
    expect(html).toContain('data-tab="about"');
    expect(html).toContain('settings-tab active" data-act="settings-tab" data-tab="about"');
  });

  it("英文模式整页无中文残留", () => {
    setLang("en");
    const en = renderSettingsOverlay(loadSettings(), null, "about");
    expect(en).toContain("Details");
    expect(en).toContain("Publisher");
    expect(en).toContain("Recommended for ages 12+");
    expect(en).not.toMatch(/[一-龥]/);
    setLang("zh");
  });
});

describe("版本号", () => {
  it("主菜单页脚显示 v1.0，不再出现 0.0.1", () => {
    const menu = renderMenuOverlay(null, false);
    expect(menu).toContain("v1.0");
    expect(menu).not.toContain("0.0.1");
  });
});
