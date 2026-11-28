// i18n 回归：词表回落、名字翻译不影响数值/id、设置默认中文。
import { describe, expect, it } from "vitest";
import CONFIG from "../config/index";
import { L, setLang, getLang, localizeConfig, turnText } from "../i18n";
import { loadSettings } from "../save/settings";

describe("i18n", () => {
  it("中文模式下 L() 原样返回，英文模式查表", () => {
    setLang("zh");
    expect(L("资源")).toBe("资源");
    setLang("en");
    expect(L("资源")).toBe("Resources");
    // 词表里没有的，回落中文而不是空白/undefined
    expect(L("这条文案没翻译")).toBe("这条文案没翻译");
    setLang("zh");
    expect(getLang()).toBe("zh");
  });

  it("回合文本按语言切换", () => {
    setLang("zh");
    expect(turnText(12)).toBe("第 12 回合");
    setLang("en");
    expect(turnText(12)).toBe("Turn 12");
    setLang("zh");
  });

  it("localizeConfig 只翻名字，数值与 id 不变，且不动原对象", () => {
    setLang("en");
    const en = localizeConfig(CONFIG);
    expect(en.resources.wood.name as string).toBe("Wood");
    expect(en.resources.wood.img).toBe(CONFIG.resources.wood.img);
    expect(en.facilities.lumberyard.name).toBe("Lumberyard");
    expect(en.facilities.lumberyard.outputs.wood).toBe(CONFIG.facilities.lumberyard.outputs.wood);
    expect(en.facilities.lumberyard.tileTypes).toEqual(CONFIG.facilities.lumberyard.tileTypes);
    expect(en.balance).toEqual(CONFIG.balance);
    // 原配置不能被污染
    expect(CONFIG.resources.wood.name).toBe("木材");
    setLang("zh");
    expect(localizeConfig(CONFIG)).toBe(CONFIG);
  });

  it("设置默认中文，存了 en 才认英文", () => {
    expect(loadSettings().lang).toBe("zh");
  });
});
